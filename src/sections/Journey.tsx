import { useEffect, useRef } from 'react'
import { Toy, type ToyHandle } from '../components/Toy'
import { certificates, journey } from '../content/site'
import { gsap, ScrollTrigger } from '../motion/scroll'
import { prefersReducedMotion } from '../motion/prefs'
import { revealTitle } from '../motion/split'
import { useReveal } from './useReveal'
import styles from './Journey.module.css'

const LABEL = 'Estrada amarela em 3D sendo pintada por um pincel, passando por uma usina, uma faculdade, um pódio com medalha de prata, livros e um globo'

export function Journey() {
  const list = useRef<HTMLOListElement>(null)
  const road = useRef<ToyHandle>(null)

  // o pincel acompanha a leitura; sem animação, mostra a estrada inteira
  useEffect(() => {
    if (prefersReducedMotion()) {
      road.current?.signal('overview', 1)
      return
    }
    const drive = (progress: number) => {
      const at = gsap.utils.clamp(0, journey.length - 1, progress * journey.length - 0.5)
      road.current?.signal('at', at)
    }
    const trigger = ScrollTrigger.create({
      trigger: list.current,
      start: 'top center',
      end: 'bottom center',
      onUpdate: (st) => drive(st.progress),
      onRefresh: (st) => drive(st.progress),
    })
    return () => trigger.kill()
  }, [])

  const ref = useReveal<HTMLElement>((el) => {
    revealTitle(el.querySelector('h2')!)
    el.querySelectorAll('[data-card]').forEach((card) => {
      gsap.fromTo(
        card,
        { y: 46, rotate: -2.5, autoAlpha: 0.2 },
        { y: 0, rotate: 0, autoAlpha: 1, duration: 0.65, ease: 'back.out(1.6)', scrollTrigger: { trigger: card, start: 'top 96%', toggleActions: 'play none none reverse' } },
      )
    })
  })

  return (
    <section ref={ref} id="trajetoria" className={styles.journey} data-seam="6" aria-labelledby="traj-t">
      <h2 id="traj-t">Trajetória</h2>
      <div className={styles.route}>
        <div className={styles.stage}>
          <Toy ref={road} model="road" label={LABEL} />
        </div>
        <ol ref={list} className={styles.stops}>
          {journey.map((m) => (
            <li key={m.title}>
              <div data-card className={`${styles.card} ${m.award ? styles.award : ''}`}>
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
    </section>
  )
}
