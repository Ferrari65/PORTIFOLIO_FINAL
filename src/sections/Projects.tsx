import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { projects, type Project } from '../content/site'
import { Painted, paintingArt, woodBackground } from '../materials/Painted'
import { gsap, lockScroll, scrollToY } from '../motion/scroll'
import styles from './Projects.module.css'

const palettes: [string, string, string][] = [
  ['#6f8f72', '#2b4c9b', '#d99a2b'],
  ['#2b4c9b', '#c4552d', '#23211f'],
  ['#2b4c9b', '#6f8f72', '#f2eee4'],
  ['#d99a2b', '#c4552d', '#2b4c9b'],
]
const featured = projects.filter((p) => p.featured)
const others = projects.filter((p) => !p.featured)
const art = (i: number) => paintingArt(palettes[i % palettes.length], 5 + i * 9)

const details = [
  ['problem', 'Problema'],
  ['solution', 'Solução'],
  ['contribution', 'Minha contribuição'],
  ['status', 'Status'],
  ['result', 'Resultado'],
] as const

export function Projects() {
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLUListElement>(null)
  const trigger = useRef<globalThis.ScrollTrigger | null>(null)
  const [open, setOpen] = useState<Project | null>(null)
  const [wood, setWood] = useState('')

  useEffect(() => setWood(woodBackground()), [])

  useLayoutEffect(() => {
    const el = section.current!
    const mm = gsap.matchMedia(el)
    const frames = () => [...el.querySelectorAll<HTMLElement>('[data-frame]')]

    // computador: galeria horizontal fixada; o quadro no centro ganha cor
    mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
      el.dataset.mode = 'gallery'
      const distance = () => track.current!.scrollWidth - document.documentElement.clientWidth
      const light = () => {
        const mid = window.innerWidth / 2
        const list = frames()
        const dist = list.map((f) => Math.abs(f.getBoundingClientRect().left + f.offsetWidth / 2 - mid))
        const best = dist.indexOf(Math.min(...dist))
        list.forEach((f, i) => f.toggleAttribute('data-lit', i === best))
      }
      const tween = gsap.to(track.current, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: stage.current,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: stage.current,
          scrub: 0.5,
          invalidateOnRefresh: true,
          onUpdate: light,
          onRefresh: light,
        },
      })
      trigger.current = tween.scrollTrigger!
      light()
      return () => {
        trigger.current = null
        delete el.dataset.mode
        frames().forEach((f) => f.removeAttribute('data-lit'))
      }
    })

    // celular e tablet: coluna; ganha cor ao passar pelo meio
    mm.add('(max-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      el.dataset.mode = 'column'
      const io = new IntersectionObserver((entries) => entries.forEach((e) => e.target.toggleAttribute('data-lit', e.isIntersecting)), { rootMargin: '-25% 0px -25% 0px' })
      frames().forEach((f) => io.observe(f))
      return () => {
        io.disconnect()
        delete el.dataset.mode
      }
    })
    return () => mm.revert()
  }, [])

  /** com teclado, a galeria rola até o quadro focado */
  const reveal = (index: number, target: HTMLElement) => {
    const st = trigger.current
    if (!st || !target.matches(':focus-visible')) return
    scrollToY(st.start + (index / (featured.length - 1)) * (st.end - st.start))
  }

  return (
    <section ref={section} id="projetos" className={styles.projects} aria-labelledby="projetos-t">
      <div ref={stage} className={styles.stage}>
      <h2 id="projetos-t" className={styles.title}>
        Projetos
      </h2>

      <ul ref={track} className={styles.track}>
        {featured.map((p, i) => (
          <li key={p.id} className={styles.item} data-frame>
            <button className={styles.frameButton} onClick={() => setOpen(p)} onFocus={(e) => reveal(i, e.currentTarget)} aria-haspopup="dialog">
              <motion.span layoutId={`frame-${p.id}`} className={styles.frame} style={{ backgroundImage: wood }}>
                <span className={styles.mat}>
                  <Painted className={styles.art} art={art(i)} />
                </span>
              </motion.span>
              <span className={styles.plate}>
                <span className={styles.name}>{p.title}</span>
                <span className={styles.summary}>{p.summary}</span>
                <span className={styles.stack}>{p.stack.join(', ')}</span>
                <span className={styles.more}>Ver detalhes</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      </div>

      <div className={styles.others}>
        <h3>Outros projetos</h3>
        <ul>
          {others.map((p) => (
            <li key={p.id}>
              <strong>{p.title}</strong>
              <span>{p.summary}</span>
              <span className={styles.stack}>{p.stack.join(', ')}</span>
            </li>
          ))}
        </ul>
      </div>

      {createPortal(
        <AnimatePresence>{open && <Detail key={open.id} project={open} wood={wood} onClose={() => setOpen(null)} />}</AnimatePresence>,
        document.body,
      )}
    </section>
  )
}

function Detail({ project, wood, onClose }: { project: Project; wood: string; onClose: () => void }) {
  const index = featured.indexOf(project)
  const close = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const root = document.getElementById('root')!
    root.inert = true
    lockScroll(true)
    close.current!.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => {
      root.inert = false
      lockScroll(false)
      window.removeEventListener('keydown', esc)
      previous?.focus({ preventScroll: true })
    }
  }, [onClose])

  return (
    <motion.div className={styles.overlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} onClick={onClose} data-lenis-prevent>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="detail-t" onClick={(e) => e.stopPropagation()}>
        <motion.div layoutId={`frame-${project.id}`} className={styles.frame} style={{ backgroundImage: wood }} transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}>
          <div className={styles.mat}>
            <Painted className={styles.art} art={art(index)} />
          </div>
        </motion.div>
        <motion.div className={styles.info} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.45 }}>
          <button ref={close} className={styles.close} onClick={onClose}>
            Fechar
          </button>
          <h3 id="detail-t">{project.title}</h3>
          <p>{project.summary}</p>
          <dl>
            {details.map(
              ([key, label]) =>
                project[key] && (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{project[key]}</dd>
                  </div>
                ),
            )}
            <div>
              <dt>Tecnologias</dt>
              <dd>{project.stack.join(', ')}</dd>
            </div>
          </dl>
          {project.images?.map((img) => <img key={img.src} src={img.src} alt={img.alt} loading="lazy" />)}
          <p className={styles.note}>A pintura é uma ilustração abstrata, não uma tela do sistema.</p>
        </motion.div>
      </div>
    </motion.div>
  )
}
