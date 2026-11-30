/**
 * Os instrumentos desenhados como objetos: o mesmo desenho serve ao pote,
 * ao suporte do cavalete e ao cursor. Cada um nasce na base (0, 0) e cresce para cima.
 */
import { paints } from '../styles/palette'
import { mulberry32 } from '../lib/rng'

type G = CanvasRenderingContext2D
export type Pt = [number, number]

export function path(g: G, pts: Pt[]) {
  g.beginPath()
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
}

/** Sombra projetada para baixo e para a direita (a luz vem da esquerda). */
export function castShadow(g: G, k: number, dx: number, dy: number, blur: number, alpha: number) {
  g.shadowColor = `rgba(62,45,28,${alpha})`
  g.shadowOffsetX = dx * k
  g.shadowOffsetY = dy * k
  g.shadowBlur = blur * k
}

export type BrushKind = 'flat' | 'round' | 'filbert' | 'mop'

export interface BrushSpec {
  len: number
  handle: string
  paint: string
  kind: BrushKind
  w: number
}

const FERRULE = 34
const tipLength: Record<BrushKind, number> = { flat: 36, filbert: 36, round: 44, mop: 58 }

/** Comprimento total, da base à ponta das cerdas. */
export const brushLength = (s: BrushSpec) => s.len + (s.kind === 'mop' ? 22 : FERRULE) + tipLength[s.kind]

/**
 * Um pincel. Com `onlyTip`, desenha só a tinta nas cerdas (usado para manter a cor
 * enquanto o resto do ateliê ainda está em tons de grisalha).
 */
export function drawBrush(g: G, k: number, s: BrushSpec, shadow = true, onlyTip = false) {
  const { len, handle, paint, kind, w } = s
  const ferrule = kind === 'mop' ? 22 : FERRULE
  const fw = kind === 'round' ? w * 0.62 : kind === 'mop' ? w * 0.86 : w * 1.05
  const y = -len - ferrule
  const tip = tipLength[kind]

  const outline = () => {
    g.beginPath()
    g.moveTo(-fw / 2, y)
    if (kind === 'round') {
      g.bezierCurveTo(-fw * 0.85, y - tip * 0.45, -fw * 0.2, y - tip * 0.7, 0, y - tip)
      g.bezierCurveTo(fw * 0.2, y - tip * 0.7, fw * 0.85, y - tip * 0.45, fw / 2, y)
    } else if (kind === 'filbert') {
      g.bezierCurveTo(-fw * 0.62, y - tip * 1.15, fw * 0.62, y - tip * 1.15, fw / 2, y)
    } else if (kind === 'mop') {
      // um bojo macio que afina numa ponta
      g.bezierCurveTo(-fw * 1.7, y - tip * 0.28, -fw * 0.75, y - tip * 0.72, 0, y - tip)
      g.bezierCurveTo(fw * 0.75, y - tip * 0.72, fw * 1.7, y - tip * 0.28, fw / 2, y)
    } else {
      g.lineTo(-fw * 0.56, y - tip)
      g.quadraticCurveTo(0, y - tip - 5, fw * 0.56, y - tip)
      g.lineTo(fw / 2, y)
    }
    g.closePath()
  }

  g.save()
  if (!onlyTip) {
    if (shadow) castShadow(g, k, 7, 4, 8, 0.25)
    // cabo envernizado, levemente cinturado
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
    const metal = g.createLinearGradient(-fw / 2, 0, fw / 2, 0)
    metal.addColorStop(0, '#8d8a84')
    metal.addColorStop(0.3, '#f4f2ec')
    metal.addColorStop(0.6, '#b3afa6')
    metal.addColorStop(1, '#5d5a54')
    g.fillStyle = metal
    path(g, [[-w * 0.3, -len], [w * 0.3, -len], [fw / 2, y], [-fw / 2, y]])
    g.fill()
    g.shadowColor = 'transparent'
    g.fillStyle = 'rgba(60,56,50,0.5)'
    for (const dy of [5, 9]) g.fillRect(-w * 0.34, -len - dy, w * 0.68, 1.2)
  }

  // cerdas: base de pelo, ponta carregada de tinta
  outline()
  const hair = g.createLinearGradient(0, y, 0, y - tip)
  hair.addColorStop(0, onlyTip ? 'rgba(0,0,0,0)' : '#6e5133')
  hair.addColorStop(0.42, onlyTip ? 'rgba(0,0,0,0)' : '#b79a70')
  hair.addColorStop(0.62, paint)
  hair.addColorStop(1, paint)
  g.fillStyle = hair
  g.fill()
  outline()
  g.clip()
  const rng = mulberry32(Math.round(len * 7 + w))
  g.lineWidth = 0.7
  const hairs = onlyTip ? 0 : fw * (kind === 'mop' ? 2.2 : 1.4)
  for (let i = 0; i < hairs; i++) {
    const x = -fw + rng() * fw * 2
    g.strokeStyle = rng() > 0.5 ? 'rgba(255,240,215,0.35)' : 'rgba(35,20,8,0.35)'
    g.beginPath()
    g.moveTo(x * 0.5, y)
    g.lineTo(x * (kind === 'mop' ? 1.1 : 0.72), y - tip - 6)
    g.stroke()
  }
  // brilho úmido
  if (kind === 'mop' || kind === 'round') {
    const gloss = g.createRadialGradient(-fw * 0.2, y - tip * 0.5, 1, -fw * 0.2, y - tip * 0.5, fw * 0.55)
    gloss.addColorStop(0, 'rgba(255,255,255,0.45)')
    gloss.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gloss
    g.fillRect(-fw * 1.5, y - tip, fw * 3, tip)
  }
  g.restore()
}

export const PENCIL = { len: 150, point: 38, w: 17 }

/** Lápis sextavado; a ponta tem a cor escolhida. */
export function drawPencil(g: G, k: number, paint: string, shadow = true) {
  const { len, point, w } = PENCIL
  const wood = point - 11
  g.save()
  if (shadow) castShadow(g, k, 7, 4, 8, 0.25)
  g.fillStyle = paints.action
  path(g, [[-w / 2, 0], [-w / 2, -len], [w / 2, -len], [w / 2, 0]])
  g.fill()
  g.shadowColor = 'transparent'
  // três faces do sextavado
  g.fillStyle = 'rgba(255,255,255,0.28)'
  g.fillRect(-w / 2 + 1, -len, w * 0.26, len)
  g.fillStyle = 'rgba(0,0,0,0.28)'
  g.fillRect(w * 0.18, -len, w * 0.32, len)
  g.fillStyle = '#d9b463'
  g.fillRect(-w / 2, -26, w, 8)
  // madeira apontada, com as ondas do apontador
  g.fillStyle = '#d6ad7c'
  g.beginPath()
  g.moveTo(-w / 2, -len)
  g.quadraticCurveTo(-w / 4, -len - 5, 0, -len - 1)
  g.quadraticCurveTo(w / 4, -len - 5, w / 2, -len)
  g.lineTo(w * 0.13, -len - wood)
  g.lineTo(-w * 0.13, -len - wood)
  g.closePath()
  g.fill()
  g.fillStyle = 'rgba(80,50,22,0.3)'
  path(g, [[w * 0.12, -len - 3], [w / 2, -len], [w * 0.13, -len - wood], [0, -len - wood]])
  g.fill()
  g.fillStyle = paint
  path(g, [[-w * 0.13, -len - wood], [w * 0.13, -len - wood], [0, -len - point]])
  g.fill()
  g.restore()
}

export const ERASER = { w: 34, h: 74 }

/** Borracha em pé, com a cinta de papel. */
export function drawEraser(g: G, k: number, shadow = true) {
  const { w, h } = ERASER
  const body = () => {
    g.beginPath()
    g.moveTo(-w / 2, 0)
    g.lineTo(-w / 2, -h + 9)
    g.quadraticCurveTo(-w / 2, -h, -w / 2 + 11, -h - 1)
    g.lineTo(w / 2 - 6, -h + 3)
    g.quadraticCurveTo(w / 2, -h + 5, w / 2, -h + 12)
    g.lineTo(w / 2, 0)
    g.closePath()
  }
  g.save()
  if (shadow) castShadow(g, k, 7, 4, 8, 0.28)
  g.fillStyle = '#efe7da'
  body()
  g.fill()
  g.restore()
  g.save()
  body()
  g.clip()
  g.fillStyle = paints.title
  g.fillRect(-w / 2, -h * 0.58, w, h * 0.58)
  g.fillStyle = '#f7f3ec'
  g.fillRect(-w / 2, -h * 0.58 + 7, w, 3)
  const round = g.createLinearGradient(-w / 2, 0, w / 2, 0)
  round.addColorStop(0, 'rgba(0,0,0,0.2)')
  round.addColorStop(0.2, 'rgba(255,255,255,0.35)')
  round.addColorStop(0.65, 'rgba(0,0,0,0)')
  round.addColorStop(1, 'rgba(0,0,0,0.35)')
  g.fillStyle = round
  g.fillRect(-w / 2, -h - 4, w, h + 4)
  g.restore()
}

export type RackTool = 'brush' | 'oil' | 'watercolor' | 'pencil' | 'eraser'

/** Cada ferramenta do site como objeto, com o comprimento até a ponta. */
export const toolObjects: Record<RackTool, { length: number; draw: (g: G, k: number, paint: string, shadow?: boolean) => void }> = {
  brush: (() => {
    const spec = { len: 150, handle: '#7a2f1d', kind: 'round' as const, w: 17 }
    return { length: brushLength({ ...spec, paint: '' }), draw: (g, k, paint, shadow) => drawBrush(g, k, { ...spec, paint }, shadow) }
  })(),
  oil: (() => {
    const spec = { len: 140, handle: '#b08457', kind: 'flat' as const, w: 26 }
    return { length: brushLength({ ...spec, paint: '' }), draw: (g, k, paint, shadow) => drawBrush(g, k, { ...spec, paint }, shadow) }
  })(),
  watercolor: (() => {
    const spec = { len: 130, handle: '#23211f', kind: 'mop' as const, w: 22 }
    return { length: brushLength({ ...spec, paint: '' }), draw: (g, k, paint, shadow) => drawBrush(g, k, { ...spec, paint }, shadow) }
  })(),
  pencil: { length: PENCIL.len + PENCIL.point, draw: (g, k, paint, shadow) => drawPencil(g, k, paint, shadow) },
  eraser: { length: ERASER.h, draw: (g, k, _paint, shadow) => drawEraser(g, k, shadow) },
}
