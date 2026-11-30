import { useEffect, useRef, type RefObject } from 'react'
import { mulberry32 } from '../lib/rng'
import { shade } from '../lib/color'
import { onReveal, willSplash } from '../splash/signal'
import { paints, palette } from '../styles/palette'
import { bristleStroke, impasto, wash, type Bezier } from './paint'
import { linenTexture, makeCanvas, woodTexture } from './texture'

const queue: (() => void)[] = []
const later: (() => void)[] = []
let running = false
let released = false
function next() {
  queue.shift()?.()
  if (queue.length) window.setTimeout(next)
  else running = false
}
function run() {
  if (running || !queue.length) return
  running = true
  window.setTimeout(next)
}
/** Solta o que ficou para depois da abertura: ao fim dela ou assim que o visitante agir. */
function release() {
  if (released) return
  released = true
  queue.push(...later.splice(0))
  run()
}
if (typeof window !== 'undefined') {
  onReveal(() => window.setTimeout(release, willSplash ? 1500 : 200))
  for (const event of ['scroll', 'wheel', 'touchstart', 'keydown'] as const) window.addEventListener(event, release, { once: true, passive: true })
}
/**
 * Um desenho por tarefa, para a página continuar respondendo. Só o que aparece na primeira
 * tela (`now`) é pintado de imediato; o resto espera a abertura terminar.
 */
export function schedule(job: () => void, now = false) {
  ;(now || released ? queue : later).push(job)
  run()
}

interface PaintedProps {
  art: () => HTMLCanvasElement
  className?: string
  /** recebe uma cópia do mesmo desenho (ex.: a versão em grisalha) */
  mirror?: RefObject<HTMLCanvasElement | null>
  /** aparece na primeira tela: pinta antes da abertura */
  eager?: boolean
}

/** Canvas desenhado uma única vez, só quando está perto de aparecer. */
export function Painted({ art, className = '', mirror, eager = false }: PaintedProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const artRef = useRef(art)
  useEffect(() => {
    const c = ref.current!
    let alive = true
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        schedule(() => {
          if (!alive) return
          const result = artRef.current()
          for (const target of [c, mirror?.current]) {
            if (!target) continue
            target.width = result.width
            target.height = result.height
            target.getContext('2d')!.drawImage(result, 0, 0)
          }
        }, eager)
      },
      { rootMargin: '600px' },
    )
    io.observe(c)
    return () => {
      alive = false
      io.disconnect()
    }
  }, [])
  return <canvas ref={ref} className={className} aria-hidden="true" />
}

export const strokeArt = (color: string, w: number, h: number, curve: Bezier, width: number, seed: number, relief = 5) => () =>
  impasto(w, h, color, (g) => bristleStroke(g, curve, width, seed), relief)

/** Gota de tinta: corpo irregular, redemoinho do pincel e um ou dois respingos. */
export const dropArt = (color: string, seed: number) => () =>
  impasto(
    96,
    96,
    color,
    (g) => {
      const rng = mulberry32(seed * 31 + 7)
      const glow = g.createRadialGradient(44, 44, 4, 48, 48, 38)
      glow.addColorStop(0, 'rgba(255,255,255,0.95)')
      glow.addColorStop(0.75, 'rgba(255,255,255,0.78)')
      glow.addColorStop(1, 'rgba(255,255,255,0.35)')
      g.fillStyle = glow
      g.beginPath()
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2
        const r = 33 + Math.sin(a * 3 + seed) * 4.2 + Math.sin(a * 5 + seed * 2.3) * 2.6 + (rng() - 0.5) * 2.4
        g.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r * 0.93)
      }
      g.fill()
      g.lineCap = 'round'
      for (let i = 0; i < 5; i++) {
        const from = rng() * Math.PI * 2
        g.strokeStyle = `rgba(255,255,255,${0.25 + rng() * 0.45})`
        g.lineWidth = 2 + rng() * 3
        g.beginPath()
        g.arc(48 + (rng() - 0.5) * 8, 48 + (rng() - 0.5) * 8, 6 + i * 5, from, from + 1.4 + rng() * 2)
        g.stroke()
      }
      g.fillStyle = 'rgba(255,255,255,0.85)'
      for (let i = 0; i < 2; i++) {
        const a = rng() * Math.PI * 2
        g.beginPath()
        g.arc(48 + Math.cos(a) * 43, 48 + Math.sin(a) * 42, 1.4 + rng() * 2.6, 0, Math.PI * 2)
        g.fill()
      }
    },
    7,
  )

export const washArt = (color: string, seed: number, size = 420) => () => wash(size, color, seed)

/** Respingos soltos. */
export function spatterArt(color: string, seed: number) {
  return () => {
    const c = makeCanvas(500, 500)
    const g = c.getContext('2d')!
    g.fillStyle = color
    let s = seed
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 60; i++) {
      g.globalAlpha = 0.35 + rnd() * 0.45
      g.beginPath()
      g.arc(20 + rnd() * 460, 40 + rnd() * 440, 0.6 + rnd() ** 6 * 4.5, 0, Math.PI * 2)
      g.fill()
    }
    return c
  }
}

let woodUrl = ''
/** Veios de madeira como imagem de fundo CSS (molduras). */
export function woodBackground() {
  woodUrl ||= woodTexture(11, 192, 640).toDataURL('image/jpeg', 0.85)
  return `url(${woodUrl})`
}

let linenUrl = ''
export function linenBackground() {
  linenUrl ||= linenTexture(384, 384, 3).toDataURL('image/jpeg', 0.9)
  // um véu de papel disfarça a repetição da trama
  const veil = `color-mix(in srgb, ${palette.paper} 62%, transparent)`
  return `linear-gradient(${veil}, ${veil}), url(${linenUrl})`
}

/** Gota ainda molhada: translúcida e com um brilho forte. */
export const wetDropArt = (color: string, seed: number) => () => {
  const solid = dropArt(color, seed)()
  const c = makeCanvas(96, 96)
  const g = c.getContext('2d')!
  g.globalAlpha = 0.55
  g.drawImage(solid, 0, 0)
  g.globalAlpha = 1
  const gloss = g.createRadialGradient(36, 34, 1, 36, 34, 14)
  gloss.addColorStop(0, 'rgba(255,255,255,0.95)')
  gloss.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gloss
  g.fillRect(0, 0, 96, 96)
  return c
}

let markerUrl = ''
/** Traço de marcador de tinta ocre, para grifar palavras. */
export function markerBackground() {
  if (!markerUrl) {
    const c = makeCanvas(420, 40)
    const g = c.getContext('2d')!
    g.globalAlpha = 0.5
    g.drawImage(impasto(420, 40, shade(paints.sun, 0.12), (m) => bristleStroke(m, [8, 24, 120, 16, 290, 28, 412, 18], 24, 66), 2), 0, 0)
    markerUrl = c.toDataURL()
  }
  return `url(${markerUrl})`
}

let brushMask = ''
/** Máscara de pincelada, recolorida por CSS no cabeçalho. */
export function brushMaskUrl() {
  if (!brushMask) {
    const c = makeCanvas(200, 20)
    const g = c.getContext('2d')!
    bristleStroke(g, [6, 12, 60, 8, 130, 13, 194, 8], 11, 12)
    brushMask = c.toDataURL()
  }
  return `url(${brushMask})`
}
