/**
 * O desenho da máscara de uma emenda pintada. Sem DOM nem animação: roda tanto na página
 * quanto num Web Worker (com OffscreenCanvas), onde não atrapalha a rolagem.
 */
import { bristleStroke } from '../materials/paint'
import { makeCanvas } from '../materials/texture'
import { mulberry32 } from '../lib/rng'

/** A máscara cobre 1,25 larguras: o último quarto é a ponta da pincelada, que fica fora da tela. */
const W = 2000
const H = 180
const FULL = 1600
/** desenhada em escala menor: a borda fica macia ao ampliar e o desenho custa um terço */
const SCALE = 0.55

export function drawSeam(seed: number) {
  const c = makeCanvas(W * SCALE, H * SCALE)
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.scale(SCALE, SCALE)
  const r = mulberry32(seed * 97 + 11)
  // o corpo: opaco na parte de baixo, terminando antes da ponta
  g.fillStyle = '#fff'
  g.fillRect(0, H * 0.58, FULL, H)
  // passadas sobrepostas, cada uma numa altura e com o pulso subindo ou descendo:
  // é isso que faz a borda ondular como mão, e não como régua
  const y = () => H * (0.3 + r() * 0.3)
  let x = -160
  while (x < FULL + 120) {
    const len = 380 + r() * 360
    const end = Math.min(x + len, 1960)
    const third = (end - x) / 3
    const width = H * (0.4 + r() * 0.22)
    const seedA = Math.floor(r() * 1e5)
    const curve: [number, number, number, number, number, number, number, number] = [x, y(), x + third, y(), x + third * 2, y(), end, y()]
    bristleStroke(g, curve, width, seedA)
    bristleStroke(g, curve, width * 0.9, seedA + 1)
    x += len * (0.55 + r() * 0.2)
  }
  // a borda direita da tela fica no meio desta passada, nunca no fim seco de uma pincelada
  bristleStroke(g, [1080, H * 0.55, 1350, H * 0.5, 1650, H * 0.58, 1980, H * 0.52], H * 0.5, seed * 13 + 4)
  // a passada de baixo leva a ponta até a borda inferior
  bristleStroke(g, [-80, H * 0.86, 600, H * 0.8, 1300, H * 0.9, 1900, H * 0.84], H * 0.42, seed * 13 + 5)
  bristleStroke(g, [-80, H * 0.86, 600, H * 0.8, 1300, H * 0.9, 1900, H * 0.84], H * 0.42, seed * 13 + 6)
  // respingos acima da borda
  for (let i = 0; i < 34; i++) {
    g.globalAlpha = 0.5 + r() * 0.5
    g.beginPath()
    g.arc(r() * FULL, H * (0.04 + r() * 0.24), 0.8 + r() ** 5 * 7, 0, Math.PI * 2)
    g.fill()
  }
  // tinta, não névoa: as cerdas translúcidas viram corpo opaco, e só as falhas secas
  // e as pontas continuam abertas
  g.globalAlpha = 1
  const img = g.getImageData(0, 0, c.width, c.height)
  const d = img.data
  for (let i = 3; i < d.length; i += 4) {
    const t = Math.min(1, Math.max(0, (d[i] / 255 - 0.06) / 0.3))
    d[i] = 255 * t * t * (3 - 2 * t)
  }
  g.putImageData(img, 0, 0)
  return c
}

