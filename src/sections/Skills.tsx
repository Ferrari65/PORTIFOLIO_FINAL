import { skills } from '../content/site'
import { shade } from '../lib/color'
import { dropArt, Painted, washArt } from '../materials/Painted'
import { gsap } from '../motion/scroll'
import { useReveal } from './useReveal'
import styles from './Skills.module.css'

/** Três tons de sálvia: um por composição. */
const tones: Record<string, string> = { work: '#4d6b50', other: '#6f8f72', study: '#a9bda6' }

export function Skills() {
  const ref = useReveal<HTMLElement>((el) => {
    el.querySelectorAll('[data-board]').forEach((board) => {
      const trigger = { trigger: board, start: 'top 80%', toggleActions: 'play none none reverse' }
      // as gotas caem, achatam ao tocar o papel e os nomes aparecem
      gsap.fromTo(board.querySelectorAll('[data-drop]'), { y: -60, scaleX: 0.5, scaleY: 1.4, opacity: 0 }, {
        y: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        duration: 0.7,
        ease: 'back.out(2.2)',
        stagger: 0.055,
        scrollTrigger: trigger,
      })
      gsap.fromTo(board.querySelectorAll('[data-label]'), { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.4, delay: 0.2, stagger: 0.055, scrollTrigger: trigger })
    })
  })

  return (
    <section ref={ref} id="competencias" className={styles.skills} aria-labelledby="comp-t">
      <div className={styles.inner}>
        <h2 id="comp-t">Competências</h2>
        {skills.map((group, g) => (
          <div key={group.id} className={`${styles.board} ${styles[group.id]}`} data-board>
            <h3>{group.title}</h3>
            <ul>
              {group.items.map((item, i) => (
                <li key={item}>
                  <span className={styles.drop} data-drop>
                    <Painted className={styles.paint} art={dropArt(shade(tones[group.id], ((i % 3) - 1) * 0.12), g * 40 + i + 2)} />
                  </span>
                  <span data-label>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className={styles.wash}>
          <Painted className={styles.paint} art={washArt('#6f8f72', 52, 380)} />
        </div>
      </div>
    </section>
  )
}
