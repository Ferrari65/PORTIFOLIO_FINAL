/**
 * Revela a cor do ateliê com pinceladas largas: desenha a máscara que o cenário 3D usa.
 * O progresso é o maior entre o do scroll e o da primeira pincelada do visitante.
 */
import { gsap } from '../motion/scroll'
import { paints } from '../styles/palette'
import { TELA } from '../studio/layout'
import { mulberry32 } from '../lib/rng'
import { makeCanvas } from './texture'

const M = 256
// zigue-zague de pinceladas (início, controle, fim) que cobre o quadrado inteiro
const SWEEPS: [number, number, number, number, number, number][] = [
  [-30, 70, 80, -10, 290, 22],
  [290, 60, 150, 105, -30, 78],
  [-30, 128, 120, 72, 290, 116],
  [290, 150, 140, 190, -30, 160],
  [-30, 212, 130, 160, 290, 204],
  [290, 232, 150, 272, -30, 238],
]
const SWEEP_PAINT = [paints.action, paints.title, paints.sun, paints.fresh, paints.title, paints.action]
const G = 512

function sweep(g: CanvasRenderingContext2D, [x0, y0, cx, cy, x1, y1]: (typeof SWEEPS)[number], upTo: number, seed: number, from = 0, color = '#000', textured = false) {
  const rng = mulberry32(seed)
  const width = textured ? 54 : 78
  const bristles = textured ? 34 : 18
  g.lineCap = 'round'
  for (let b = 0; b < bristles; b++) {
    const off = (b / (bristles - 1) - 0.5) * width
    const lead = Math.min(1, upTo * (1.04 + rng() * 0.2) - rng() * 0.06 * (1 - upTo))
    g.lineWidth = (width / bristles) * (textured ? 0.7 + rng() * 1.6 : 2 + rng())
    g.strokeStyle = color
    const alpha = g.globalAlpha
    g.globalAlpha = alpha * (textured ? 0.25 + rng() * 0.75 : b % 5 === 0 ? 0.7 : 1)
    const tail = from * (0.9 + rng() * 0.2)
    if (lead <= tail) {
      g.globalAlpha = alpha
      continue
    }
    g.beginPath()
    for (let s = 0; s <= 24; s++) {
      const t = tail + (s / 24) * (lead - tail)
      const u = 1 - t
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1
      const y = u * u * y0 + 2 * u * t * cy + t * t * y1
      const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx)
      const dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy)
      const len = Math.hypot(dx, dy) || 1
      const px = x - (dy / len) * off
      const py = y + (dx / len) * off
      if (s) g.lineTo(px, py)
      else g.moveTo(px, py)
    }
    g.stroke()
    g.globalAlpha = alpha
  }
}

export function createReveal() {
  const mask = makeCanvas(M, M)
  const mg = mask.getContext('2d')!
  /** a tinta fresca que se vê passar, desenhada por cima (nunca sobre a tela) */
  let glaze: HTMLCanvasElement | null = null
  const wet = makeCanvas(G, G)
  const wg = wet.getContext('2d')!
  let scroll = 0
  let painted = 0
  let shown = -1
  let squeezed = 0
  let frame = 0
  let tween: gsap.core.Tween | null = null
  const listeners = new Set<(p: number) => void>()
  const squeezers = new Set<(k: number) => void>()

  const value = () => Math.max(scroll, painted)

  const drawMask = (p: number) => {
    mg.clearRect(0, 0, M, M)
    const n = SWEEPS.length
    SWEEPS.forEach((s, i) => {
      const start = (i / n) * 0.72
      const u = Math.min(1, Math.max(0, (p - start) / 0.28))
      if (u > 0) sweep(mg, s, u, 40 + i)
    })
    if (p > 0.86) {
      mg.globalAlpha = Math.min(1, (p - 0.86) / 0.13)
      mg.fillRect(0, 0, M, M)
      mg.globalAlpha = 1
    }
  }

  const drawGlaze = (p: number) => {
    const n = SWEEPS.length
    wg.clearRect(0, 0, G, G)
    wg.save()
    wg.scale(G / M, G / M)
    // recuadas, para as pontas das cerdas aparecerem em vez de um corte na borda
    wg.translate(M / 2, M / 2)
    wg.scale(0.72, 0.84)
    wg.translate(-M / 2, -M / 2)
    SWEEPS.forEach((s, i) => {
      const start = (i / n) * 0.72
      const u = (p - start) / 0.28
      if (u <= 0 || u >= 1.35) return
      // surge com a pincelada e some depois que ela passa
      wg.globalAlpha = 0.85 * Math.min(1, u * 5) * Math.min(1, (1.35 - u) / 0.45)
      sweep(wg, s, Math.min(1, u), 40 + i, Math.max(0, Math.min(1, u) - 0.5), SWEEP_PAINT[i], true)
      wg.globalAlpha = 1
    })
    wg.restore()
    // esmaece nas bordas da cena
    const fade = wg.createRadialGradient(G / 2, G / 2, G * 0.34, G / 2, G / 2, G * 0.56)
    fade.addColorStop(0, '#000')
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    wg.globalCompositeOperation = 'destination-in'
    wg.fillStyle = fade
    wg.fillRect(0, 0, G, G)
    wg.globalCompositeOperation = 'source-over'
    // o desenho do visitante fica sempre limpo
    const k = G / 1000
    wg.clearRect(TELA.x * k, TELA.y * k, TELA.w * k, TELA.h * k)
  }

  const render = () => {
    frame = 0
    const p = value()
    if (Math.abs(p - shown) < 0.002 && p > 0 && p < 1) return
    shown = p
    drawMask(p)
    if (glaze) {
      const g = glaze.getContext('2d')!
      g.clearRect(0, 0, glaze.width, glaze.height)
      if (p > 0.002 && p < 0.995) {
        drawGlaze(p)
        g.drawImage(wet, 0, 0, glaze.width, glaze.height)
      }
    }
    listeners.forEach((fn) => fn(p))
  }
  const request = () => (frame ||= requestAnimationFrame(render))

  return {
    mask,
    /** O canvas onde as pinceladas coloridas passam por cima da cena. */
    attachGlaze(overlay: HTMLCanvasElement) {
      overlay.width = overlay.height = 900
      glaze = overlay
      shown = -1
      request()
    },
    /** Quanto de tinta saiu dos tubos (0 a 1). */
    setSqueeze(k: number) {
      squeezed = k
      squeezers.forEach((fn) => fn(k))
    },
    onSqueeze(fn: (k: number) => void) {
      squeezers.add(fn)
      fn(squeezed)
      return () => void squeezers.delete(fn)
    },
    setScroll(p: number) {
      scroll = Math.min(1, Math.max(0, p))
      request()
    },
    /** A recompensa pela primeira pincelada: o ateliê se pinta sozinho. */
    paint(duration = 2.4) {
      if (painted >= 1 || tween) return
      const state = { v: value() }
      tween = gsap.to(state, {
        v: 1,
        duration,
        ease: 'power1.inOut',
        onUpdate: () => {
          painted = state.v
          request()
        },
      })
    },
    /** Quem volta com um desenho salvo já encontra o ateliê colorido. */
    complete() {
      painted = 1
      request()
    },
    onChange(fn: (p: number) => void) {
      listeners.add(fn)
      drawMask(value())
      fn(value())
      return () => {
        listeners.delete(fn)
      }
    },
    destroy() {
      cancelAnimationFrame(frame)
      frame = 0
      tween?.kill()
      tween = null
    },
  }
}

export type Reveal = ReturnType<typeof createReveal>
