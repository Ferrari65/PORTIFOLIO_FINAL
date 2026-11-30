import { useEffect, useRef } from 'react'
import { hasFinePointer, prefersReducedMotion } from '../motion/prefs'
import { paints } from '../styles/palette'
import { usePaint } from '../paint/store'

const colors = [paints.action, paints.title, paints.sun, paints.fresh]
/** lugares onde o ponteiro já tem o seu próprio papel */
const BUSY = 'dialog, canvas, input, textarea, [data-strokes], iframe, #vitrola'

interface Mark {
  x: number
  y: number
  r: number
  color: string
  born: number
  life: number
}

/**
 * Marcas passageiras: o ponteiro deixa um rastro de tinta que logo seca, e cada clique
 * respinga. Só com mouse, e nunca com "reduzir movimento".
 */
export function PaintTrail() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!hasFinePointer() || prefersReducedMotion()) return
    const canvas = ref.current!
    const g = canvas.getContext('2d')!
    const marks: Mark[] = []
    let frame = 0
    let color = 0
    let last: [number, number] | null = null

    const resize = () => {
      canvas.width = innerWidth
      canvas.height = innerHeight
    }
    const draw = (now: number) => {
      g.clearRect(0, 0, canvas.width, canvas.height)
      for (let i = marks.length - 1; i >= 0; i--) {
        const m = marks[i]
        const k = (now - m.born) / m.life
        if (k >= 1) {
          marks.splice(i, 1)
          continue
        }
        g.globalAlpha = 0.5 * (1 - Math.max(0, k))
        g.fillStyle = m.color
        g.beginPath()
        g.arc(m.x, m.y, m.r * (1 - k * 0.4), 0, Math.PI * 2)
        g.fill()
      }
      frame = marks.length ? requestAnimationFrame(draw) : 0
    }
    const add = (x: number, y: number, r: number, life: number) => {
      marks.push({ x, y, r, color: colors[color % colors.length], born: performance.now(), life })
      frame ||= requestAnimationFrame(draw)
    }
    const quiet = (e: PointerEvent) => usePaint.getState().open || (e.target as Element).closest?.(BUSY)
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || quiet(e)) return (last = null)
      const [x, y] = [e.clientX, e.clientY]
      if (last) {
        const d = Math.hypot(x - last[0], y - last[1])
        for (let s = 0; s < d; s += 5) add(last[0] + ((x - last[0]) * s) / d, last[1] + ((y - last[1]) * s) / d, Math.max(2, 7 - d * 0.05), 650)
      }
      last = [x, y]
    }
    const splash = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || quiet(e)) return
      color++
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2
        const far = 14 + Math.random() * 38
        add(e.clientX + Math.cos(a) * far, e.clientY + Math.sin(a) * far, 2 + Math.random() * 6, 900)
      }
    }

    resize()
    addEventListener('resize', resize)
    addEventListener('pointermove', move, { passive: true })
    addEventListener('pointerdown', splash, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', resize)
      removeEventListener('pointermove', move)
      removeEventListener('pointerdown', splash)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 40, pointerEvents: 'none', mixBlendMode: 'multiply' }} />
}
