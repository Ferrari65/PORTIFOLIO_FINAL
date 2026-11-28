import { profile } from '../content/site'
import { Painted, strokeArt } from '../materials/Painted'
import { gsap } from '../motion/scroll'
import { useReveal } from './useReveal'
import styles from './Contact.module.css'

export function Contact() {
  const { github, linkedin, email, cv } = profile.links
  const ref = useReveal<HTMLElement>((el) => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 60%', toggleActions: 'play none none reverse' } })
    tl.fromTo(el.querySelector('[data-top]'), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'power2.inOut' })
      .fromTo(el.querySelector('h2'), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }, 0.3)
      .fromTo(el.querySelector('[data-bottom]'), { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'power2.inOut' }, 0.55)
      .fromTo(el.querySelector('[data-links]'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45 }, 0.9)
  })

  const links = [
    email && { href: `mailto:${email}`, label: email },
    linkedin && { href: linkedin, label: 'LinkedIn' },
    github && { href: github, label: 'GitHub' },
    cv && { href: cv, label: 'Currículo em PDF' },
  ].filter(Boolean) as { href: string; label: string }[]

  return (
    <footer ref={ref} className={styles.contact}>
      <section id="contato" className={styles.inner} aria-labelledby="contato-t">
        <div className={styles.stroke} data-top>
          <Painted className={styles.paint} art={strokeArt('#c4552d', 1200, 150, [30, 112, 280, 18, 820, 20, 1170, 84], 66, 51, 6)} />
        </div>
        <h2 id="contato-t">Vamos conversar?</h2>
        <div className={styles.stroke} data-bottom>
          <Painted className={styles.paint} art={strokeArt('#c4552d', 1200, 150, [1170, 40, 900, 128, 380, 134, 40, 70], 48, 58, 6)} />
        </div>
        <ul className={styles.links} data-links>
          {links.map((l) => (
            <li key={l.label}>
              <a href={l.href} {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <p className={styles.foot}>
        {profile.firstName} {profile.lastName}, {new Date().getFullYear()}
      </p>
    </footer>
  )
}
