import { useLayoutEffect, useRef } from 'react'
import { paints } from '../styles/palette'
import { ribbon } from '../content/site'
import { dropArt, Painted } from '../materials/Painted'
import { gsap, ScrollTrigger } from '../motion/scroll'
import styles from './Ribbon.module.css'

const dabs = [paints.title, paints.action, paints.sun, paints.fresh]

function Row({ words, seed }: { words: string[]; seed: number }) {
  return (
    <div className={styles.row} data-row>
      {[0, 1, 2].map((copy) =>
        words.map((w, i) => (
          <span key={`${copy}-${w}`} className={styles.word}>
            {w}
            <span className={styles.dab}>
              <Painted className={styles.paint} art={dropArt(dabs[(i + seed) % dabs.length], seed * 10 + i)} />
            </span>
          </span>
        )),
      )}
    </div>
  )
}

/**
 * Faixa tipográfica entre a história e os projetos: as duas linhas correm em sentidos
 * opostos conforme o scroll e se inclinam com a velocidade. Decorativa (o conteúdo já está no texto).
 */
export function Ribbon() {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current!
    const mm = gsap.matchMedia(el)
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const rows = el.querySelectorAll<HTMLElement>('[data-row]')
      const scrub = { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.8 }
      gsap.fromTo(rows[0], { xPercent: -2 }, { xPercent: -30, ease: 'none', scrollTrigger: scrub })
      gsap.fromTo(rows[1], { xPercent: -30 }, { xPercent: -4, ease: 'none', scrollTrigger: scrub })
      const skew = gsap.quickTo(rows, 'skewX', { duration: 0.5, ease: 'power3.out' })
      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (st) => {
          skew(gsap.utils.clamp(-9, 9, st.getVelocity() / -260))
          gsap.delayedCall(0.18, () => skew(0))
        },
      })
    })
    return () => mm.revert()
  }, [])

  return (
    <div ref={ref} className={styles.ribbon} data-seam="4" aria-hidden="true">
      <Row words={ribbon[0]} seed={0} />
      <Row words={ribbon[1]} seed={2} />
    </div>
  )
}
