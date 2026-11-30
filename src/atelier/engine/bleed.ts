/**
 * A água da aquarela: depois do traço, o pigmento avança pelas fibras do papel.
 *
 * Numa grade reduzida, mede-se a "distância molhada" de cada ponto até a pincelada, com um
 * custo que varia conforme o papel (daí a borda irregular). Animar é só avançar a frente;
 * o resultado depende apenas do traço e da semente, então desfazer e refazer repetem tudo igual.
 */
import { createNoise2D } from '../../lib/noise'
import { DOC_H, DOC_W } from './types'

/** pixels do documento por célula da grade */
const CELL = 4

export interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/**
 * @param reach até onde a água avança, em pixels do documento
 * @returns pinta o espalhamento no ponto `k` (0 a 1), por baixo do traço
 */
export function bleed(g: CanvasRenderingContext2D, box: Box, reach: number, seed: number): ((k: number) => void) | null {
  const x = Math.max(0, Math.floor(box.minX - reach * 1.9))
  const y = Math.max(0, Math.floor(box.minY - reach * 1.9))
  const w = Math.min(DOC_W, Math.ceil(box.maxX + reach * 1.9)) - x
  const h = Math.min(DOC_H, Math.ceil(box.maxY + reach * 1.9)) - y
  const cols = Math.ceil(w / CELL)
  const rows = Math.ceil(h / CELL)
  if (w <= 0 || h <= 0 || reach < CELL) return null

  const make = (width: number, height: number) => {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    return c
  }
  // o traço como estava, para redesenhar a cada quadro
  const original = make(w, h)
  original.getContext('2d')!.drawImage(g.canvas, x, y, w, h, 0, 0, w, h)
  const small = make(cols, rows)
  const s = small.getContext('2d', { willReadFrequently: true })!
  s.drawImage(original, 0, 0, w / CELL, h / CELL)
  const source = s.getImageData(0, 0, cols, rows).data

  const total = cols * rows
  const distance = new Float32Array(total).fill(Infinity)
  const from = new Int32Array(total)
  const cost = new Float32Array(total)
  const fibres = createNoise2D(Math.floor(seed * 1e6) + 7)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const n = j * cols + i
      const px = x + i * CELL
      const py = y + j * CELL
      const wander = fibres(px * 0.018, py * 0.018) * 0.7 + fibres(px * 0.07, py * 0.07) * 0.45
      cost[n] = Math.max(0.55, 1 + wander * 1.5)
      from[n] = n
      if (source[n * 4 + 3] > 22) distance[n] = 0
    }

  const relax = (n: number, m: number, step: number) => {
    const d = distance[m] + cost[n] * step
    if (d < distance[n]) {
      distance[n] = d
      from[n] = from[m]
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const n = j * cols + i
        if (i) relax(n, n - 1, 1)
        if (j) relax(n, n - cols, 1)
        if (i && j) relax(n, n - cols - 1, 1.414)
        if (j && i < cols - 1) relax(n, n - cols + 1, 1.414)
      }
    for (let j = rows - 1; j >= 0; j--)
      for (let i = cols - 1; i >= 0; i--) {
        const n = j * cols + i
        if (i < cols - 1) relax(n, n + 1, 1)
        if (j < rows - 1) relax(n, n + cols, 1)
        if (i < cols - 1 && j < rows - 1) relax(n, n + cols + 1, 1.414)
        if (i && j < rows - 1) relax(n, n + cols - 1, 1.414)
      }
  }

  const wet = make(cols, rows)
  const wg = wet.getContext('2d')!
  const image = wg.createImageData(cols, rows)
  const limit = reach / CELL

  return (k: number) => {
    const front = limit * k
    const out = image.data
    for (let n = 0; n < total; n++) {
      const d = distance[n]
      const at = n * 4
      if (d > front) {
        out[at + 3] = 0
        continue
      }
      const m = from[n] * 4
      // o pigmento rareia ao longe e se acumula na beirada, onde a água para
      const thin = 0.62 - 0.34 * (d / (front || 1))
      const rim = front - d < 1.6 && d > 1 ? 0.26 : 0
      out[at] = source[m]
      out[at + 1] = source[m + 1]
      out[at + 2] = source[m + 2]
      out[at + 3] = Math.min(255, Math.max(source[m + 3], 90) * (thin + rim))
    }
    wg.putImageData(image, 0, 0)
    g.save()
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    g.clearRect(x, y, w, h)
    g.drawImage(original, x, y)
    g.globalCompositeOperation = 'destination-over'
    g.imageSmoothingEnabled = true
    g.filter = 'blur(2.5px)'
    g.drawImage(wet, x, y, cols * CELL, rows * CELL)
    g.restore()
  }
}
