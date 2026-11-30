import { useEffect, useState } from 'react'
import { about } from '../content/site'
import { linenBackground, markerBackground, Painted, schedule, strokeArt, washArt } from '../materials/Painted'
import { gsap } from '../motion/scroll'
import { revealLines, revealTitle } from '../motion/split'
import { paintFront } from '../motion/wipe'
import { paints } from '../styles/palette'
import { useReveal } from './useReveal'
import { Vinyl } from './Vinyl'
import styles from './About.module.css'

/** O parágrafo com os trechos que levam o marca-texto de tinta. */
function Marked({ text, marker }: { text: string; marker: string }) {
  const terms = new RegExp(`(${about.highlights.join('|')})`, 'g')
  return (
    <>
      {text.split(terms).map((part, i) =>
        about.highlights.includes(part) ? (
          <span key={i} data-mark className={styles.mark} style={{ backgroundImage: marker }}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  )
}

/**
 * "Sobre" como uma página de catálogo de exposição: a abertura em letras grandes, o texto
 * ao lado da placa da obra e, por fim, a frase ao lado do gramofone.
 */
export function About() {
  const [marker, setMarker] = useState('')
  const [linen, setLinen] = useState('')
  useEffect(() => schedule(() => setMarker(markerBackground())), [])
  useEffect(() => schedule(() => setLinen(linenBackground())), [])
  const [lede, ...rest] = about.paragraphs

  const ref = useReveal<HTMLElement>((el) => {
    revealTitle(el.querySelector('h2')!)
    revealLines(el.querySelector('blockquote p')!)
    el.querySelectorAll('[data-rise]').forEach((node) => {
      gsap.fromTo(node, { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: node, start: 'top 86%', toggleActions: 'play none none reverse' } })
    })
    // cada grifo é passado quando o trecho chega à altura da leitura
    el.querySelectorAll('[data-mark]').forEach((mark) => {
      gsap.fromTo(mark, { backgroundSize: '0% 64%' }, { backgroundSize: '100% 64%', duration: 0.7, ease: 'power2.inOut', scrollTrigger: { trigger: mark, start: 'top 72%', toggleActions: 'play none none reverse' } })
    })
    // a placa é pendurada
    gsap.fromTo(el.querySelector('[data-plaque]'), { rotate: -7, y: -40, opacity: 0 }, { rotate: 0, y: 0, opacity: 1, duration: 1.4, ease: 'elastic.out(1, 0.55)', transformOrigin: '50% 0', scrollTrigger: { trigger: el.querySelector('[data-plaque]'), start: 'top 82%', toggleActions: 'play none none reverse' } })
    gsap.fromTo(el.querySelector('[data-underline]'), paintFront(-8), {
      ...paintFront(108),
      ease: 'none',
      scrollTrigger: { trigger: el.querySelector('blockquote'), start: 'top 75%', end: 'bottom 55%', scrub: 0.4 },
    })
    // as manchas de aquarela passam em velocidades diferentes atrás do texto
    el.querySelectorAll<HTMLElement>('[data-wash]').forEach((wash) => {
      const depth = Number(wash.dataset.wash)
      gsap.fromTo(wash, { yPercent: depth, rotate: -depth / 3 }, { yPercent: -depth, rotate: depth / 3, ease: 'none', scrollTrigger: { trigger: wash, start: 'top bottom', end: 'bottom top', scrub: 0.8 } })
    })
    gsap.fromTo(el.querySelector('[data-listen]'), { y: 80, rotate: 3 }, { y: 0, rotate: 0, ease: 'none', scrollTrigger: { trigger: el.querySelector('[data-listen]'), start: 'top bottom', end: 'top 45%', scrub: 0.5 } })
  })

  return (
    <section ref={ref} id="sobre" className={`${styles.about} paper-surface`} data-seam="3" aria-labelledby="sobre-t">
      <div className={styles.inner}>
        <header className={styles.head}>
          <div className={`${styles.wash} ${styles.first}`} data-wash="18">
            <Painted className={styles.fill} art={washArt(paints.title, 71, 360)} />
          </div>
          <h2 id="sobre-t">Sobre</h2>
        </header>

        <p className={styles.lede} data-rise>
          <Marked text={lede} marker={marker} />
        </p>

        <div className={styles.text}>
          {rest.map((p) => (
            <p key={p} data-rise>
              <Marked text={p} marker={marker} />
            </p>
          ))}
        </div>

        <dl className={styles.plaque} data-plaque style={linen ? ({ '--plaque-paper': linen } as React.CSSProperties) : undefined}>
          {about.facts.map((f, i) => (
            <div key={f.label}>
              <dt>
                <i style={{ background: [paints.fresh, paints.action, paints.sun][i] }} aria-hidden="true" />
                {f.label}
              </dt>
              <dd>
                <strong>{f.value}</strong>
                {f.detail}
              </dd>
            </div>
          ))}
        </dl>

        <div className={styles.listen}>
          <blockquote className={styles.quote}>
            <div className={`${styles.wash} ${styles.second}`} data-wash="30">
              <Painted className={styles.fill} art={washArt(paints.action, 33, 360)} />
            </div>
            <div className={`${styles.wash} ${styles.third}`} data-wash="45">
              <Painted className={styles.fill} art={washArt(paints.sun, 12, 360)} />
            </div>
            <p>{about.quote}</p>
            <div className={styles.underline} data-underline>
              <Painted className={styles.fill} art={strokeArt(paints.title, 900, 90, [20, 56, 240, 30, 560, 70, 880, 34], 34, 14, 5)} />
            </div>
          </blockquote>
          <div data-listen>
            <Vinyl />
          </div>
        </div>
      </div>
    </section>
  )
}
