import { useEffect, useRef, useState } from 'react'
import { profile } from '../content/site'
import { prefersReducedMotion } from '../motion/prefs'
import { goTo, gsap } from '../motion/scroll'
import { titleChars } from '../motion/split'
import { useSnapshot } from '../paint/PaintSurface'
import { savePng } from '../paint/store'
import { paints } from '../styles/palette'
import { useReveal } from './useReveal'
import { sfx } from '../audio/sfx'
import styles from './Contact.module.css'

const arrow = (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 18 18 6M8.5 6H18v9.5" />
  </svg>
)

/**
 * O ponteiro pinta com luz sobre a parede escura. Enquanto ninguém se mexe, um pincel
 * invisível desenha sozinho, devagar. Com "reduzir movimento", a parede fica quieta.
 */
function LightPaint() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (prefersReducedMotion()) return
    const canvas = ref.current!
    const g = canvas.getContext('2d')!
    const area = canvas.parentElement!
    const colors = [paints.action, paints.title, paints.sun, paints.fresh]
    let frame = 0
    let visible = false
    let hand: [number, number] | null = null
    let touched = 0
    let at: [number, number] = [0, 0]
    let travelled = 0

    const resize = new ResizeObserver(() => {
      canvas.width = Math.round(canvas.clientWidth / 2)
      canvas.height = Math.round(canvas.clientHeight / 2)
    })
    resize.observe(canvas)

    const step = (time: number) => {
      const { width: w, height: h } = canvas
      // o rastro se apaga devagar
      g.globalCompositeOperation = 'destination-out'
      g.fillStyle = 'rgba(0,0,0,0.016)'
      g.fillRect(0, 0, w, h)
      g.globalCompositeOperation = 'lighter'
      const idle = !hand || time - touched > 2200
      const goal: [number, number] = idle ? [w * (0.5 + 0.42 * Math.sin(time / 2900)), h * (0.5 + 0.36 * Math.sin(time / 1700 + 1))] : hand!
      const next: [number, number] = at[0] ? [at[0] + (goal[0] - at[0]) * 0.18, at[1] + (goal[1] - at[1]) * 0.18] : goal
      const d = Math.hypot(next[0] - at[0], next[1] - at[1])
      if (at[0] && d > 0.4 && d < 200) {
        travelled += d
        const color = colors[Math.floor(travelled / 260) % colors.length]
        const width = Math.max(3, 26 - d * 0.7) * (idle ? 0.7 : 1)
        g.lineCap = 'round'
        g.strokeStyle = color
        for (const [off, size, alpha] of [[0, width * 1.25, 0.38], [width * 0.35, width * 0.24, 0.6], [-width * 0.4, width * 0.13, 0.75]]) {
          g.globalAlpha = alpha
          g.lineWidth = size
          g.beginPath()
          g.moveTo(at[0] + off * 0.4, at[1] + off)
          g.lineTo(next[0] + off * 0.4, next[1] + off)
          g.stroke()
        }
        g.globalAlpha = 1
      }
      at = next
      frame = visible ? requestAnimationFrame(step) : 0
    }
    const watch = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting
      if (visible) frame ||= requestAnimationFrame(step)
    })
    watch.observe(canvas)
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      hand = [((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height]
      touched = performance.now()
    }
    area.addEventListener('pointermove', move, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      watch.disconnect()
      area.removeEventListener('pointermove', move)
    }
  }, [])

  return <canvas ref={ref} className={styles.light} aria-hidden="true" />
}

const icons: Record<string, React.ReactNode> = {
  LinkedIn: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="currentColor">
      <path d="M5.2 8.6h3.1V19H5.2zM6.8 3.8a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM10.4 8.6h3v1.4c.5-.9 1.6-1.7 3.2-1.7 3.3 0 3.9 2.1 3.9 4.9V19h-3.1v-5.2c0-1.3 0-2.9-1.8-2.9s-2.1 1.4-2.1 2.8V19h-3.1z" />
    </svg>
  ),
  GitHub: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />
    </svg>
  ),
  Currículo: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4" />
    </svg>
  ),
}

/**
 * A última sala, compacta: um convite à esquerda e, à direita, um cartão-postal preso na
 * parede com o e-mail (escrever ou copiar) e os outros caminhos. Cabe numa tela só.
 */
export function Contact() {
  const { github, linkedin, email, cv } = profile.links
  const strokes = useSnapshot().count
  const [copied, setCopied] = useState(false)

  const ref = useReveal<HTMLElement>((el) => {
    const title = el.querySelector('h2')!
    gsap.from(titleChars(title), { yPercent: 130, rotate: 18, duration: 1, ease: 'back.out(1.8)', stagger: 0.035, scrollTrigger: { trigger: title, start: 'top 85%', toggleActions: 'play none none reverse' } })
    el.querySelectorAll('[data-rise]').forEach((node) => {
      gsap.fromTo(node, { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: node, start: 'top 92%', toggleActions: 'play none none reverse' } })
    })
  })

  const links = [
    linkedin && { href: linkedin, label: 'LinkedIn', detail: 'Perfil profissional', tone: paints.action },
    github && { href: github, label: 'GitHub', detail: github.replace('https://github.com/', '@'), tone: paints.fresh },
    cv && { href: cv, label: 'Currículo', detail: 'Abrir o PDF', tone: paints.sun },
  ].filter(Boolean) as { href: string; label: string; detail: string; tone: string }[]

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email)
      sfx.motif([4, 7, 9], 0.09)
      window.dispatchEvent(new CustomEvent('guache', { detail: 'copied' }))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2400)
    } catch {}
  }

  const from = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`)
  }

  return (
    <footer ref={ref} className={styles.contact} data-seam="9">
      <LightPaint />
      <section id="contato" className={styles.inner} aria-labelledby="contato-t">
        <div className={styles.invite}>
          <p className={styles.eyebrow} data-rise>
            Contato
          </p>
          <h2 id="contato-t">
            <span>Vamos</span> <span>conversar?</span>
          </h2>
          <p className={styles.lead} data-rise>
            Um projeto, uma vaga ou uma ideia em {profile.areas.toLowerCase().replace(' e ', ' ou ')}? Me escreva.
          </p>
          {strokes > 0 && (
            <p className={styles.keep} data-rise>
              Sua pintura continua na tela.{' '}
              <button type="button" onClick={savePng}>
                Salvar como imagem
              </button>
            </p>
          )}
        </div>

        <div className={styles.card} data-rise>
          <span className={styles.stamp} aria-hidden="true">
            <span>Ateliê</span>
            <span>Vivo</span>
          </span>
          {email && (
            <div className={styles.mail}>
              <span className={styles.label}>E-mail</span>
              <a href={`mailto:${email}`} className={styles.address} aria-label={`Escrever para ${email}`}>
                {email}
              </a>
              <div className={styles.actions}>
                <a href={`mailto:${email}`} className={styles.primary}>
                  Escrever
                </a>
                <button type="button" onClick={copy} className={styles.ghost} data-done={copied || undefined}>
                  {copied ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
              <span className={styles.status} role="status">
                {copied ? 'E-mail copiado' : ''}
              </span>
            </div>
          )}
          <ul className={styles.ways}>
            {links.map((l) => (
              <li key={l.label}>
                <a href={l.href} target="_blank" rel="noreferrer" style={{ '--tone': l.tone } as React.CSSProperties} onPointerEnter={from} onPointerLeave={from}>
                  <span className={styles.icon}>{icons[l.label]}</span>
                  <span className={styles.name}>{l.label}</span>
                  <span className={styles.detail}>{l.detail}</span>
                  <span className={styles.go}>{arrow}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <div className={styles.bar}>
        <span>
          © {new Date().getFullYear()} {profile.firstName} {profile.lastName} · Ateliê Vivo
        </span>
        <a
          href="#inicio"
          className={styles.back}
          onClick={(e) => {
            e.preventDefault()
            goTo('inicio')
          }}
        >
          Voltar ao cavalete <span aria-hidden="true">↑</span>
        </a>
      </div>
    </footer>
  )
}
