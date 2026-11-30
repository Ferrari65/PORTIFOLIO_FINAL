/** Texturas geradas por código: madeira com veios e linho com trama. */
import { createNoise2D, fbm } from '../lib/noise'

export function makeCanvas(w: number, h: number) {
  // num Web Worker não há DOM: a tela é um OffscreenCanvas, com o mesmo contexto 2D
  if (typeof document === 'undefined') return new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))) as unknown as HTMLCanvasElement
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)

/** Veios correndo na vertical. */
export function woodTexture(seed = 3, w = 192, h = 768) {
  const c = makeCanvas(w, h)
  const g = c.getContext('2d')!
  const img = g.createImageData(w, h)
  const n = createNoise2D(seed)
  const light = [196, 152, 103]
  const base = [176, 132, 87]
  const dark = [122, 84, 50]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const warp = fbm(n, x * 0.012, y * 0.0022, 3) * 26
      const ring = Math.pow(0.5 + 0.5 * Math.sin((x + warp) * 0.19 + fbm(n, x * 0.03, y * 0.001, 2) * 5), 5)
      const fiber = n(x * 0.9, y * 0.035)
      const tone = fbm(n, x * 0.018 + 40, y * 0.003, 3)
      let col = mix(base, tone > 0 ? light : dark, Math.min(1, Math.abs(tone) * 1.1))
      col = mix(col, dark, ring * 0.55 + Math.max(0, fiber - 0.45) * 0.8)
      const i = (y * w + x) * 4
      img.data[i] = col[0] + fiber * 6
      img.data[i + 1] = col[1] + fiber * 5
      img.data[i + 2] = col[2] + fiber * 4
      img.data[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

/** Trama de linho preparado. `thread` é a largura de um fio em pixels do canvas. */
export function linenTexture(w: number, h: number, thread: number, seed = 9) {
  const c = makeCanvas(w, h)
  const g = c.getContext('2d')!
  const img = g.createImageData(c.width, c.height)
  const n = createNoise2D(seed)
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const u = x / thread
      const v = y / thread
      const col = Math.floor(u)
      const row = Math.floor(v)
      const over = (col + row) & 1
      // cada fio é um pequeno cilindro iluminado pela esquerda
      const across = over ? u - col : v - row
      const round = Math.sin(across * Math.PI)
      const slope = Math.cos(across * Math.PI)
      const irregular = over ? n(col * 0.7, row * 0.045) : n(row * 0.7 + 31, col * 0.045)
      const shade = (round - 0.65) * 10 + slope * 5 + irregular * 5 + fbm(n, x * 0.006, y * 0.006, 3) * 5
      const i = (y * c.width + x) * 4
      img.data[i] = 240 + shade
      img.data[i + 1] = 235 + shade
      img.data[i + 2] = 224 + shade
      img.data[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return c
}
