import { useEffect, useRef, useState } from 'react'
import { certificates, journey } from '../content/site'
import { Painted, dropArt } from '../materials/Painted'
import { gsap } from '../motion/scroll'
import { useReveal } from './useReveal'
import styles from './Journey.module.css'

/** Caminho que serpenteia passando pelo ponto de cada marco. */
function route(points: [number, number][]) {
  return points.reduce((d, [x, y], i) => {
    if (!i) return `M${x} ${y}`
    const [px, py] = points[i - 1]
    const bend = i % 2 ? 34 : -34
    return `${d} C${px + bend} ${py + (y - py) * 0.4} ${x + bend} ${y - (y - py) * 0.4} ${x} ${y}`
  }, '')
}

export function Journey() {
  const list = useRef<HTMLOListElement>(null)
  const [path, setPath] = useState({ d: '', w: 100, h: 100 })

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const el = list.current!
      const box = el.getBoundingClientRect()
      const points = [...el.querySelectorAll('[data-mark]')].map((m): [number, number] => {
        const r = m.getBoundingClientRect()
        return [Math.round(r.left - box.left + r.width / 2), Math.round(r.top - box.top + r.height / 2)]
      })
      setPath({ d: route(points), w: Math.round(box.width), h: Math.round(box.height) })
    })
    ro.observe(list.current!)
    return () => ro.disconnect()
  }, [])

  const ref = useReveal<HTMLElement>((el) => {
    gsap.fromTo(el.querySelectorAll('[data-line]'), { strokeDashoffset: 1000 }, {
      strokeDashoffset: 0,
      ease: 'none',
      scrollTrigger: { trigger: el.querySelector('ol'), start: 'top 65%', end: 'bottom 65%', scrub: 0.4 },
    })
    el.querySelectorAll('[data-step]').forEach((step) => {
      const trigger = { trigger: step, start: 'top 68%', toggleActions: 'play none none reverse' }
      gsap.fromTo(step.querySelector('[data-mark]'), { scale: 0.6, rotate: -60, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: 0.55, ease: 'back.out(2)', scrollTrigger: trigger })
      gsap.fromTo(step.querySelector('[data-body]'), { x: 28, opacity: 0.15 }, { x: 0, opacity: 1, duration: 0.6, ease: 'power3.out', scrollTrigger: trigger })
    })
  })

  return (
    <section ref={ref} id="trajetoria" className={styles.journey} aria-labelledby="traj-t">
      <div className={styles.inner}>
        <h2 id="traj-t">Trajetória</h2>
        <div className={styles.route}>
          <svg viewBox={`0 0 ${path.w} ${path.h}`} width={path.w} height={path.h} aria-hidden="true">
            {/* três traços sobrepostos imitam as cerdas */}
            <path d={path.d} pathLength={1000} data-line className={styles.body} />
            <path d={path.d} pathLength={1000} data-line className={styles.groove} />
            <path d={path.d} pathLength={1000} data-line className={styles.light} />
            <path d={path.d} pathLength={1000} data-line className={styles.hairA} />
            <path d={path.d} pathLength={1000} data-line className={styles.hairB} />
          </svg>
          <ol ref={list}>
            {journey.map((m, i) => (
              <li key={m.title} data-step>
                <span className={styles.mark} data-mark>
                  <Painted className={styles.paint} art={dropArt('#d99a2b', 80 + i)} />
                </span>
                <div data-body>
                  <h3>{m.title}</h3>
                  <p>{m.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {certificates.length > 0 && (
          <div className={styles.certificates}>
            <h3>Certificados</h3>
            <ul>
              {certificates.map((c) => (
                <li key={c.title}>
                  {c.url ? (
                    <a href={c.url} target="_blank" rel="noreferrer">
                      {c.title}
                    </a>
                  ) : (
                    c.title
                  )}
                  {`, ${[c.issuer, c.year].filter(Boolean).join(', ')}`}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
