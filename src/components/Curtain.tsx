import { useEffect, useRef } from 'react'
import { shade } from '../lib/color'
import { mulberry32 } from '../lib/rng'
import { useCurtain } from '../motion/curtain'
import styles from './Curtain.module.css'

const STRIPS = 5
const EASE = 'cubic-bezier(0.76, 0, 0.24, 1)'

/** Uma faixa larga de tinta, com sulcos de cerdas e pontas irregulares. */
function paintStrip(c: HTMLCanvasElement, color: string, seed: number) {
  c.width = 1300
  c.height = 220
  const g = c.getContext('2d')!
  const rng = mulberry32(seed)
  g.fillStyle = color
  g.fillRect(130, 0, 1040, 220)
  g.lineCap = 'round'
  for (let i = 0; i < 150; i++) {
    const y = rng() * 220
    const x0 = 130 - rng() ** 2 * 118
    const x1 = 1170 + rng() ** 2 * 118
    g.strokeStyle = shade(color, (rng() - 0.5) * 0.3)
    g.globalAlpha = 0.35 + rng() * 0.65
    g.lineWidth = 1.5 + rng() * 7
    g.beginPath()
    g.moveTo(x0, y)
    g.bezierCurveTo(430, y + (rng() - 0.5) * 12, 860, y + (rng() - 0.5) * 12, x1, y + (rng() - 0.5) * 6)
    g.stroke()
  }
  g.globalAlpha = 1
}

/** A cortina que leva de uma seção a outra. Nunca bloqueia cliques. */
export function Curtain() {
  const root = useRef<HTMLDivElement>(null)
  const strips = useRef<(HTMLCanvasElement | null)[]>([])
  const label = useRef<HTMLParagraphElement>(null)
  const job = useCurtain((s) => s.job)

  const prepare = (color: string, text: string) => {
    strips.current.forEach((c, i) => paintStrip(c!, color, 7 + i * 13))
    label.current!.textContent = text
    root.current!.style.visibility = 'visible'
  }

  /** `from`/`to` em larguras da faixa; faixas alternadas vêm de lados opostos */
  const move = (from: number, to: number) =>
    strips.current.map((c, i) => {
      const side = i % 2 ? 1 : -1
      return c!.animate([{ transform: `translateX(${from * side * 100}%)` }, { transform: `translateX(${to * side * 100}%)` }], {
        duration: 430,
        delay: i * 38,
        easing: EASE,
        fill: 'both',
      })
    })

  const words = (show: boolean, delay = 0) =>
    label.current!.animate(
      show ? [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-24px)' }],
      { duration: show ? 380 : 220, delay, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' },
    )

  const uncover = async () => {
    words(false)
    const out = move(0, -1.04)
    await Promise.all(out.map((a) => a.finished.catch(() => {})))
    root.current!.style.visibility = 'hidden'
  }

  useEffect(() => {
    if (!job) return
    let alive = true
    const go = async () => {
      prepare(job.color, job.label)
      words(true, 200)
      const covering = move(1.04, 0)
      await Promise.all(covering.map((a) => a.finished.catch(() => {})))
      if (!alive) return
      try {
        job.run()
        await new Promise((r) => window.setTimeout(r, 160))
      } finally {
        covering.forEach((a) => a.cancel())
        await uncover()
        useCurtain.getState().end()
      }
    }
    go()
    return () => {
      alive = false
    }
  }, [job])

  return (
    <div ref={root} className={styles.curtain} aria-hidden="true">
      {Array.from({ length: STRIPS }, (_, i) => (
        <canvas key={i} ref={(c) => void (strips.current[i] = c)} className={styles.strip} style={{ top: `calc(${(i * 100) / STRIPS}% - 3vh)` }} />
      ))}
      <p ref={label} className={styles.label} />
    </div>
  )
}
