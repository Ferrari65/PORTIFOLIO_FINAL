import { about } from '../content/site'
import { Painted, strokeArt, washArt } from '../materials/Painted'
import { gsap } from '../motion/scroll'
import { useReveal } from './useReveal'
import styles from './About.module.css'

/** Divide em trechos de poucas palavras, que acendem na ordem da leitura. */
const chunks = (text: string) => text.match(/(?:\S+\s*){1,4}/g) ?? [text]

export function About() {
  const ref = useReveal<HTMLElement>((el) => {
    gsap.fromTo(el.querySelectorAll('[data-chunk]'), { opacity: 0.12 }, {
      opacity: 1,
      stagger: 0.1,
      ease: 'none',
      scrollTrigger: { trigger: el.querySelector('[data-text]'), start: 'top 82%', end: 'bottom 55%', scrub: 0.4 },
    })
    gsap.fromTo(el.querySelectorAll('[data-underline]'), { clipPath: 'inset(0% 100% 0% 0%)' }, {
      clipPath: 'inset(0% 0% 0% 0%)',
      stagger: 0.5,
      ease: 'none',
      scrollTrigger: { trigger: el.querySelector('blockquote'), start: 'top 78%', end: 'bottom 52%', scrub: 0.4 },
    })
    gsap.fromTo(el.querySelector('[data-wash]'), { scale: 0.4, rotate: -40, opacity: 0 }, {
      scale: 1,
      rotate: 0,
      opacity: 0.85,
      ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'top 20%', scrub: 0.6 },
    })
  })

  return (
    <section ref={ref} id="sobre" className={styles.about} aria-labelledby="sobre-t">
      <div className={styles.inner}>
        <div className={styles.head}>
          <div className={styles.wash} data-wash>
            <Painted className={styles.fill} art={washArt('#c4552d', 71, 360)} />
          </div>
          <h2 id="sobre-t">Sobre</h2>
        </div>

        <div className={styles.text} data-text>
          {about.paragraphs.map((p) => (
            <p key={p}>
              {chunks(p).map((c, i) => (
                <span key={i} data-chunk>
                  {c}
                </span>
              ))}
            </p>
          ))}
        </div>

        <blockquote className={styles.quote}>
          <p>{about.quote}</p>
          <div className={styles.underline} data-underline>
            <Painted className={styles.fill} art={strokeArt('#c4552d', 900, 90, [20, 56, 240, 30, 560, 70, 880, 34], 34, 14, 5)} />
          </div>
          <div className={`${styles.underline} ${styles.second}`} data-underline>
            <Painted className={styles.fill} art={strokeArt('#c4552d', 900, 90, [20, 40, 300, 66, 600, 28, 880, 50], 20, 27, 4)} />
          </div>
        </blockquote>
      </div>
    </section>
  )
}
