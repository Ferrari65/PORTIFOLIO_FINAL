import { useEffect, useRef } from 'react'
import { bristleStroke, dab, impasto, wash, type Bezier } from './paint'
import { linenTexture, makeCanvas, woodTexture } from './texture'

/** Canvas desenhado uma única vez, só quando está perto de aparecer. */
export function Painted({ art, className = '' }: { art: () => HTMLCanvasElement; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const artRef = useRef(art)
  useEffect(() => {
    const c = ref.current!
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        const result = artRef.current()
        c.width = result.width
        c.height = result.height
        c.getContext('2d')!.drawImage(result, 0, 0)
      },
      { rootMargin: '600px' },
    )
    io.observe(c)
    return () => io.disconnect()
  }, [])
  return <canvas ref={ref} className={className} aria-hidden="true" />
}

export const strokeArt = (color: string, w: number, h: number, curve: Bezier, width: number, seed: number, relief = 5) => () =>
  impasto(w, h, color, (g) => bristleStroke(g, curve, width, seed), relief)

/** Gota de tinta: redonda, abaulada, com a borda levemente irregular. */
export const dropArt = (color: string, seed: number) => () =>
  impasto(
    96,
    96,
    color,
    (g) => {
      const glow = g.createRadialGradient(48, 48, 6, 48, 48, 40)
      glow.addColorStop(0, 'rgba(255,255,255,1)')
      glow.addColorStop(0.72, 'rgba(255,255,255,0.86)')
      glow.addColorStop(1, 'rgba(255,255,255,0.1)')
      g.fillStyle = glow
      g.beginPath()
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2
        const r = 38 + Math.sin(a * 3 + seed) * 2.2 + Math.sin(a * 5 + seed * 2.3) * 1.4
        g.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r * 0.94)
      }
      g.fill()
    },
    9,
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

/** A pequena pintura de cada quadro: aguada, duas pinceladas e uma porção de tinta. */
export function paintingArt(colors: [string, string, string], seed: number) {
  return () => {
    const W = 520
    const H = 380
    const c = makeCanvas(W, H)
    const g = c.getContext('2d')!
    g.fillStyle = '#eee8db'
    g.fillRect(0, 0, W, H)
    const side = seed % 2 ? 1 : 0
    g.drawImage(wash(420, colors[0], seed), side ? 150 : -60, -70)
    g.drawImage(strokeArt(colors[1], W, H, [30, 270 - side * 90, 170, 150, 320, 330, 500, 170 + side * 90], 62, seed + 3)(), 0, 0)
    g.drawImage(strokeArt(colors[2], W, H, [80, 90 + side * 60, 200, 60, 280, 130, 430, 80 + side * 40], 28, seed + 8)(), 0, 0)
    g.drawImage(impasto(110, 110, colors[1], (m) => dab(m, 55, 55, 38, seed + 1), 7), side ? 60 : 360, 40)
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
  return `url(${linenUrl})`
}
