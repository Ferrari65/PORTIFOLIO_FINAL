/**
 * Desenha o ateliê num plano de 1000×1000 unidades: cavalete, tela, paleta,
 * pote de pincéis e tubos. A luz vem sempre da esquerda.
 */
import { mulberry32 } from '../lib/rng'
import { bristleStroke, dab, impasto } from './paint'
import { linenTexture, makeCanvas, woodTexture } from './texture'

/** Área pintável da tela, nas mesmas unidades. Proporção 2000×1300. */
export const TELA = { x: 135, y: 150, w: 730, h: 474.5 }

const C = {
  ultramarine: '#2b4c9b',
  terracotta: '#c4552d',
  ochre: '#d99a2b',
  sage: '#6f8f72',
  graphite: '#23211f',
  white: '#f2eee4',
}

type G = CanvasRenderingContext2D
type Pt = [number, number]

let wood: HTMLCanvasElement | null = null
const getWood = () => (wood ??= woodTexture())

function path(g: G, pts: Pt[]) {
  g.beginPath()
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
}

function castShadow(g: G, k: number, dx: number, dy: number, blur: number, alpha: number) {
  g.shadowColor = `rgba(62,45,28,${alpha})`
  g.shadowOffsetX = dx * k
  g.shadowOffsetY = dy * k
  g.shadowBlur = blur * k
}

/** Uma ripa de madeira entre dois pontos, com veios no sentido do comprimento. */
function plank(g: G, k: number, a: Pt, b: Pt, wa: number, wb: number, offset: number, shade = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const max = Math.max(wa, wb)
  const outline: Pt[] = [[-wa / 2, 0], [wa / 2, 0], [wb / 2, len], [-wb / 2, len]]
  g.save()
  g.translate(a[0], a[1])
  g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2)
  g.save()
  castShadow(g, k, 12, 8, 14, 0.28)
  g.fillStyle = '#8f6740'
  path(g, outline)
  g.fill()
  g.restore()
  path(g, outline)
  g.clip()
  const tex = getWood()
  const sh = Math.min(tex.height, len * 1.4)
  g.drawImage(tex, offset % (tex.width - 70), (offset * 3) % (tex.height - sh + 1), 70, sh, -max / 2, 0, max, len)
  const light = g.createLinearGradient(-max / 2, 0, max / 2, 0)
  light.addColorStop(0, 'rgba(60,36,16,0.18)')
  light.addColorStop(0.16, 'rgba(255,236,204,0.42)')
  light.addColorStop(0.5, 'rgba(255,236,204,0)')
  light.addColorStop(1, 'rgba(50,28,10,0.5)')
  g.fillStyle = light
  g.fillRect(-max / 2, 0, max, len)
  if (shade) {
    g.fillStyle = `rgba(48,30,14,${shade})`
    g.fillRect(-max / 2, 0, max, len)
  }
  g.restore()
}

function brassKnob(g: G, k: number, x: number, y: number, r: number) {
  g.save()
  castShadow(g, k, 3, 3, 4, 0.4)
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
  grad.addColorStop(0, '#f6e7bd')
  grad.addColorStop(0.45, '#b9975a')
  grad.addColorStop(1, '#5f4a24')
  g.fillStyle = grad
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
  g.restore()
}

function easelBack(g: G, k: number) {
  plank(g, k, [500, 210], [530, 940], 30, 34, 90, 0.35) // perna traseira
  plank(g, k, [452, 62], [205, 982], 30, 44, 10)
  plank(g, k, [548, 62], [795, 982], 30, 44, 130)
  plank(g, k, [262, 770], [738, 770], 30, 30, 60, 0.12)
  plank(g, k, [500, 22], [500, 800], 38, 38, 170)
  for (const x of [292, 708]) brassKnob(g, k, x, 770, 7)
}

function canvasOnEasel(g: G, k: number) {
  const { x, y, w, h } = TELA
  const side = 17
  g.save()
  castShadow(g, k, 34, 18, 46, 0.34)
  g.fillStyle = '#e4ddcc'
  g.fillRect(x, y, w, h)
  g.restore()
  // laterais do chassi: o tecido dobrado sobre a madeira
  const flank = g.createLinearGradient(x + w, 0, x + w + side, 0)
  flank.addColorStop(0, '#d3cab5')
  flank.addColorStop(1, '#a99f89')
  g.fillStyle = flank
  path(g, [[x + w, y], [x + w + side, y + 11], [x + w + side, y + h + 4], [x + w, y + h]])
  g.fill()
  const staples = mulberry32(4)
  g.fillStyle = 'rgba(90,86,80,0.7)'
  for (let sy = y + 40; sy < y + h - 20; sy += 58) g.fillRect(x + w + 6 + staples() * 2, sy, 2.4, 11)

  const linen = linenTexture(w * k, h * k, Math.max(2, 2.6 * k))
  g.drawImage(linen, x, y, w, h)
  const light = g.createLinearGradient(x, y, x + w, y + h)
  light.addColorStop(0, 'rgba(255,252,242,0.5)')
  light.addColorStop(0.45, 'rgba(255,252,242,0)')
  light.addColorStop(1, 'rgba(96,80,52,0.1)')
  g.fillStyle = light
  g.fillRect(x, y, w, h)
  g.strokeStyle = 'rgba(255,255,255,0.85)'
  g.lineWidth = 1.6
  g.beginPath()
  g.moveTo(x, y + h)
  g.lineTo(x, y)
  g.lineTo(x + w, y)
  g.stroke()
}

function easelFront(g: G, k: number) {
  const bottom = TELA.y + TELA.h
  plank(g, k, [422, TELA.y - 6], [578, TELA.y - 6], 38, 38, 40) // garra superior
  brassKnob(g, k, 500, TELA.y - 8, 12)
  plank(g, k, [92, bottom + 12], [910, bottom + 12], 27, 27, 20) // calha
  plank(g, k, [100, bottom + 37], [902, bottom + 37], 24, 24, 150, 0.3)
  brassKnob(g, k, 500, bottom + 37, 9)
}

/** Paleta de madeira apoiada no cavalete, com porções de tinta. */
function palette(g: G, k: number) {
  const S = 400
  const off = makeCanvas(S * k, S * k)
  const p = off.getContext('2d')!
  p.scale(k, k)
  const shape = () => {
    p.beginPath()
    p.moveTo(60, 190)
    p.bezierCurveTo(40, 90, 160, 62, 245, 84)
    p.bezierCurveTo(345, 108, 385, 190, 340, 246)
    p.bezierCurveTo(312, 282, 262, 238, 238, 272)
    p.bezierCurveTo(214, 310, 238, 328, 180, 330)
    p.bezierCurveTo(100, 332, 74, 268, 60, 190)
    p.closePath()
  }
  p.save()
  p.translate(7, 9)
  shape()
  p.fillStyle = '#7d5933'
  p.fill()
  p.restore()
  p.save()
  shape()
  p.clip()
  p.drawImage(getWood(), 20, 100, 230, 620, 30, 50, 360, 300)
  p.fillStyle = 'rgba(244,222,184,0.3)'
  p.fillRect(0, 0, S, S)
  const sheen = p.createLinearGradient(60, 80, 340, 320)
  sheen.addColorStop(0, 'rgba(255,245,222,0.45)')
  sheen.addColorStop(1, 'rgba(60,36,14,0.28)')
  p.fillStyle = sheen
  p.fillRect(0, 0, S, S)
  p.restore()
  // furo do polegar
  p.globalCompositeOperation = 'destination-out'
  p.beginPath()
  p.ellipse(190, 282, 25, 20, -0.4, 0, Math.PI * 2)
  p.fill()
  p.globalCompositeOperation = 'source-over'
  p.strokeStyle = 'rgba(74,48,22,0.65)'
  p.lineWidth = 4
  p.beginPath()
  p.ellipse(190, 282, 26, 21, -0.4, Math.PI * 0.8, Math.PI * 1.9)
  p.stroke()

  const paints: [string, number, number][] = [
    [C.ultramarine, 108, 146],
    [C.terracotta, 166, 118],
    [C.ochre, 232, 118],
    [C.sage, 292, 152],
    [C.white, 316, 214],
    [C.graphite, 104, 220],
  ]
  paints.forEach(([color, x, y], i) => {
    const d = impasto(90 * k, 90 * k, color, (m) => {
      m.scale(k, k)
      dab(m, 45, 45, 30, i + 3)
    }, 7 * k)
    p.drawImage(d, x - 45, y - 45, 90, 90)
  })
  // um canto de mistura já usado
  const mixed = impasto(180 * k, 90 * k, '#6d7f96', (m) => {
    m.scale(k, k)
    bristleStroke(m, [20, 50, 60, 10, 100, 80, 160, 36], 24, 12)
  }, 3 * k)
  p.globalAlpha = 0.85
  p.drawImage(mixed, 100, 165, 180, 90)

  g.save()
  g.translate(196, 852)
  g.rotate(-0.16)
  castShadow(g, k, 16, 14, 18, 0.34)
  g.drawImage(off, -S * 0.45, -S * 0.45, S * 0.9, S * 0.9)
  g.restore()
}

function brush(g: G, k: number, base: Pt, angle: number, len: number, handle: string, paint: string, kind: 'flat' | 'round' | 'filbert', w: number) {
  g.save()
  g.translate(base[0], base[1])
  g.rotate(angle)
  castShadow(g, k, 7, 4, 8, 0.25)
  const grad = g.createLinearGradient(-w / 2, 0, w / 2, 0)
  grad.addColorStop(0, handle)
  grad.addColorStop(0.28, '#fff6e6')
  grad.addColorStop(0.42, handle)
  grad.addColorStop(1, '#1c1510')
  g.fillStyle = grad
  g.beginPath()
  g.moveTo(-w * 0.2, 0)
  g.bezierCurveTo(-w * 0.3, -len * 0.3, -w * 0.62, -len * 0.45, -w * 0.28, -len)
  g.lineTo(w * 0.28, -len)
  g.bezierCurveTo(w * 0.62, -len * 0.45, w * 0.3, -len * 0.3, w * 0.2, 0)
  g.fill()
  // virola metálica
  const fw = kind === 'round' ? w * 0.62 : w * 1.05
  const metal = g.createLinearGradient(-fw / 2, 0, fw / 2, 0)
  metal.addColorStop(0, '#8d8a84')
  metal.addColorStop(0.3, '#f4f2ec')
  metal.addColorStop(0.6, '#b3afa6')
  metal.addColorStop(1, '#5d5a54')
  g.fillStyle = metal
  path(g, [[-w * 0.3, -len], [w * 0.3, -len], [fw / 2, -len - 34], [-fw / 2, -len - 34]])
  g.fill()
  g.shadowColor = 'transparent'
  g.fillStyle = 'rgba(60,56,50,0.5)'
  for (const dy of [5, 9]) g.fillRect(-w * 0.34, -len - dy, w * 0.68, 1.2)
  // cerdas
  const y = -len - 34
  const tip = kind === 'round' ? 44 : 36
  const outline = () => {
    g.beginPath()
    g.moveTo(-fw / 2, y)
    if (kind === 'round') {
      g.bezierCurveTo(-fw * 0.85, y - tip * 0.45, -fw * 0.2, y - tip * 0.7, 0, y - tip)
      g.bezierCurveTo(fw * 0.2, y - tip * 0.7, fw * 0.85, y - tip * 0.45, fw / 2, y)
    } else if (kind === 'filbert') {
      g.bezierCurveTo(-fw * 0.62, y - tip * 1.15, fw * 0.62, y - tip * 1.15, fw / 2, y)
    } else {
      g.lineTo(-fw * 0.56, y - tip)
      g.quadraticCurveTo(0, y - tip - 5, fw * 0.56, y - tip)
      g.lineTo(fw / 2, y)
    }
    g.closePath()
  }
  outline()
  const hair = g.createLinearGradient(0, y, 0, y - tip)
  hair.addColorStop(0, '#6e5133')
  hair.addColorStop(0.42, '#b79a70')
  hair.addColorStop(0.62, paint)
  hair.addColorStop(1, paint)
  g.fillStyle = hair
  g.fill()
  outline()
  g.clip()
  const rng = mulberry32(Math.round(len * 7 + w))
  g.lineWidth = 0.7
  for (let i = 0; i < fw * 1.4; i++) {
    const x = -fw * 0.6 + rng() * fw * 1.2
    g.strokeStyle = rng() > 0.5 ? 'rgba(255,240,215,0.35)' : 'rgba(35,20,8,0.35)'
    g.beginPath()
    g.moveTo(x * 0.7, y)
    g.lineTo(x, y - tip - 6)
    g.stroke()
  }
  g.restore()
}

/** Banco de madeira com um pote de cerâmica cheio de pincéis. */
function brushPot(g: G, k: number) {
  plank(g, k, [800, 920], [782, 986], 17, 15, 30, 0.2)
  plank(g, k, [944, 920], [962, 986], 17, 15, 110, 0.3)
  plank(g, k, [760, 912], [984, 912], 28, 28, 80)
  g.save()
  g.translate(0, 40)

  const x = 872
  const top = 760
  const bottom = 858
  const rx = 52
  g.fillStyle = '#4d463c'
  g.beginPath()
  g.ellipse(x, top, rx, 13, 0, 0, Math.PI * 2)
  g.fill()

  brush(g, k, [848, 842], -0.34, 148, '#23211f', C.ochre, 'filbert', 15)
  brush(g, k, [892, 842], 0.3, 140, '#b08457', C.sage, 'flat', 17)
  brush(g, k, [868, 846], -0.1, 186, '#2b4c9b', C.ultramarine, 'round', 15)
  brush(g, k, [884, 846], 0.09, 166, '#8c3a22', C.terracotta, 'flat', 20)
  brush(g, k, [856, 848], -0.2, 112, '#b08457', '#4a4a48', 'round', 11)

  const jar = () => {
    g.beginPath()
    g.moveTo(x - rx, top)
    g.bezierCurveTo(x - rx - 7, top + 40, x - rx - 4, bottom - 20, x - rx + 8, bottom)
    g.quadraticCurveTo(x, bottom + 15, x + rx - 8, bottom)
    g.bezierCurveTo(x + rx + 4, bottom - 20, x + rx + 7, top + 40, x + rx, top)
    g.ellipse(x, top, rx, 13, 0, 0, Math.PI)
    g.closePath()
  }
  g.save()
  castShadow(g, k, 14, 6, 14, 0.32)
  const glaze = g.createLinearGradient(x - rx, 0, x + rx, 0)
  glaze.addColorStop(0, '#b9b2a2')
  glaze.addColorStop(0.24, '#f3efe4')
  glaze.addColorStop(0.55, '#cfc8b8')
  glaze.addColorStop(1, '#766f62')
  g.fillStyle = glaze
  jar()
  g.fill()
  g.restore()
  g.save()
  jar()
  g.clip()
  const speck = mulberry32(8)
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(70,56,40,${speck() * 0.35})`
    g.fillRect(x - rx - 6 + speck() * (rx * 2 + 12), top + speck() * 110, 1.4, 1.4)
  }
  // faixa esmaltada
  g.strokeStyle = 'rgba(43,76,155,0.75)'
  g.lineWidth = 7
  g.beginPath()
  g.moveTo(x - rx - 8, bottom - 30)
  g.quadraticCurveTo(x, bottom - 16, x + rx + 8, bottom - 30)
  g.stroke()
  g.restore()
  g.strokeStyle = '#ece7da'
  g.lineWidth = 4.5
  g.beginPath()
  g.ellipse(x, top, rx, 13, 0, 0, Math.PI)
  g.stroke()
  g.restore()
}

/** Tubo de alumínio amassado, com rótulo na cor da tinta. */
function tube(g: G, k: number, x: number, y: number, angle: number, color: string, open: boolean) {
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  const body = () => {
    g.beginPath()
    g.moveTo(-62, -20)
    g.bezierCurveTo(-30, -17, 10, -19, 42, -16)
    g.quadraticCurveTo(54, -12, 56, -7)
    g.lineTo(56, 7)
    g.quadraticCurveTo(54, 12, 42, 16)
    g.bezierCurveTo(10, 19, -30, 15, -62, 20)
    g.closePath()
  }
  const metal = g.createLinearGradient(0, -20, 0, 20)
  metal.addColorStop(0, '#8b8880')
  metal.addColorStop(0.22, '#f6f4ee')
  metal.addColorStop(0.5, '#bdb9b0')
  metal.addColorStop(0.82, '#8e8a82')
  metal.addColorStop(1, '#5c5952')
  g.save()
  castShadow(g, k, 8, 9, 10, 0.34)
  g.fillStyle = metal
  body()
  g.fill()
  g.restore()
  g.save()
  body()
  g.clip()
  g.fillStyle = color
  g.fillRect(-36, -22, 56, 44)
  g.fillStyle = 'rgba(247,243,236,0.9)'
  g.fillRect(-36, 4, 56, 3)
  const round = g.createLinearGradient(0, -20, 0, 20)
  round.addColorStop(0, 'rgba(0,0,0,0.3)')
  round.addColorStop(0.24, 'rgba(255,255,255,0.5)')
  round.addColorStop(0.55, 'rgba(0,0,0,0)')
  round.addColorStop(1, 'rgba(0,0,0,0.42)')
  g.fillStyle = round
  g.fillRect(-70, -22, 140, 44)
  const rng = mulberry32(Math.round(x))
  for (let i = 0; i < 9; i++) {
    const cx = -58 + rng() * 100
    g.strokeStyle = rng() > 0.5 ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)'
    g.lineWidth = 0.8
    g.beginPath()
    g.moveTo(cx, -18 + rng() * 14)
    g.lineTo(cx + rng() * 16 - 8, rng() * 18)
    g.stroke()
  }
  g.restore()
  g.fillStyle = '#a9a59c'
  g.fillRect(-72, -21, 11, 42) // dobra
  g.fillStyle = 'rgba(0,0,0,0.25)'
  for (let i = -18; i < 20; i += 5) g.fillRect(-72, i, 11, 1.4)
  g.fillStyle = metal
  g.fillRect(55, -7, 9, 14)
  if (!open) {
    g.fillStyle = '#2d2a27'
    g.fillRect(63, -10, 17, 20)
    g.fillStyle = 'rgba(255,255,255,0.18)'
    for (let i = -8; i < 10; i += 4) g.fillRect(63, i, 17, 1.2)
  }
  g.restore()
}

function floor(g: G, k: number) {
  const shadow = g.createRadialGradient(520, 976, 20, 520, 976, 420)
  shadow.addColorStop(0, 'rgba(70,52,32,0.2)')
  shadow.addColorStop(1, 'rgba(70,52,32,0)')
  g.save()
  g.translate(0, 976)
  g.scale(1, 0.05)
  g.translate(0, -976)
  g.fillStyle = shadow
  g.fillRect(0, 400, 1000, 1100)
  g.restore()

  // tubos no chão; a tinta que sai deles é uma camada à parte, animada
  tube(g, k, 430, 950, -0.05, C.ultramarine, true)
  tube(g, k, 372, 915, 0.5, C.terracotta, true)
  tube(g, k, 688, 962, -0.32, C.ochre, true)
}

export type Layer = 'back' | 'front' | 'props'

const layers: Record<Layer, ((g: G, k: number) => void)[]> = {
  back: [floor, easelBack, canvasOnEasel],
  front: [easelFront],
  props: [brushPot, palette],
}

/** Renderiza uma camada; `k` é quantos pixels reais há por unidade. */
export function drawLayer(canvas: HTMLCanvasElement, layer: Layer, k: number) {
  // 30 unidades de folga para as sombras não serem cortadas na borda
  canvas.width = canvas.height = Math.round(1030 * k)
  const g = canvas.getContext('2d')!
  g.scale(k, k)
  layers[layer].forEach((draw) => draw(g, k))
}

/** Centro de cada porção de tinta da paleta desenhada, em unidades da cena. */
export const PALETTE_WELLS = (
  [
    ['Ultramar', C.ultramarine, 108, 146],
    ['Terracota', C.terracotta, 166, 118],
    ['Ocre', C.ochre, 232, 118],
    ['Sálvia', C.sage, 292, 152],
    ['Branco', C.white, 316, 214],
    ['Grafite', C.graphite, 104, 220],
  ] as const
).map(([name, color, px, py]) => {
  const lx = px * 0.9 - 180
  const ly = py * 0.9 - 180
  const c = Math.cos(-0.16)
  const s = Math.sin(-0.16)
  return { name, color, x: 196 + lx * c - ly * s, y: 852 + lx * s + ly * c }
})

/** Fios de tinta que saem dos tubos: caixa na cena e curva dentro dela. */
export const SQUEEZES = [
  { color: C.ultramarine, x: 492, y: 912, w: 190, h: 80, curve: [10, 34, 54, 6, 96, 74, 176, 44], seed: 31 },
  { color: C.terracotta, x: 424, y: 930, w: 130, h: 70, curve: [10, 20, 40, 44, 60, 62, 118, 50], seed: 12 },
  { color: C.ochre, x: 742, y: 900, w: 150, h: 80, curve: [12, 40, 44, 8, 92, 70, 138, 40], seed: 7 },
] as const
