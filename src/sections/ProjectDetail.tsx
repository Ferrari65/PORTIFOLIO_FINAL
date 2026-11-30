import { useEffect, useRef, useState } from 'react'
import * as m from 'motion/react-m'
import type { Variants } from 'motion/react'
import { Button } from '../components/Button'
import type { Project } from '../content/site'
import { prefersReducedMotion } from '../motion/prefs'
import { lockScroll } from '../motion/scroll'
import { paintFront } from '../motion/wipe'
import { ProjectVisual } from './ProjectVisual'
import styles from './ProjectDetail.module.css'

const details = [
  ['problem', 'Problema'],
  ['solution', 'Solução'],
  ['contribution', 'Minha contribuição'],
  ['status', 'Status'],
  ['result', 'Resultado'],
] as const

/** A sala abre como uma pincelada larga cruzando a tela; com menos movimento, só aparece. */
const calm = () => prefersReducedMotion()
const enter = () =>
  calm()
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, transition: { duration: 0.2 } }, transition: { duration: 0.25 } }
    : {
        initial: paintFront(-8, 'right'),
        animate: paintFront(112, 'right'),
        // ao fechar, a tinta volta para onde veio
        exit: { ...paintFront(-8, 'right'), transition: { duration: 0.45, ease: [0.7, 0, 0.84, 0] as const } },
        transition: { duration: 0.7, ease: [0.65, 0, 0.25, 1] as const },
      }

const stagger: Variants = { show: { transition: { staggerChildren: 0.07, delayChildren: 0.22 } } }
const rise: Variants = {
  hidden: { opacity: 0, y: 34 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] } },
}

interface Props {
  projects: Project[]
  origin: Project
  /** recebe o projeto que estava aberto, para a vitrine acompanhar */
  onClose: (last: Project) => void
}

/** A ficha completa do projeto, em tela cheia. */
export function ProjectDetail({ projects, origin, onClose }: Props) {
  const [index, setIndex] = useState(projects.indexOf(origin))
  const project = projects[index]
  const previous = projects[(index - 1 + projects.length) % projects.length]
  const next = projects[(index + 1) % projects.length]
  const close = useRef<HTMLDivElement>(null)
  const closeRef = useRef(() => {})
  closeRef.current = () => onClose(project)
  const step = (d: number) => setIndex((i) => (i + d + projects.length) % projects.length)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const root = document.getElementById('root')!
    root.inert = true
    lockScroll(true)
    close.current!.querySelector('button')!.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
      else if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      root.inert = false
      lockScroll(false)
      window.removeEventListener('keydown', onKey)
      before?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <m.div
      className={styles.room}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-t"
      {...enter()}
      data-lenis-prevent
    >
      <div ref={close} className={styles.close}>
        <Button size="sm" icon="none" onClick={() => closeRef.current()}>
          Fechar
        </Button>
      </div>

      <div className={styles.stage}>
        <m.div key={project.id} className={styles.scene} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
          <ProjectVisual project={project} />
        </m.div>
      </div>

      <m.div key={project.id} className={styles.info} variants={stagger} initial="hidden" animate="show">
        <m.h3 id="detail-t" variants={rise}>
          {project.title}
        </m.h3>
        <m.p className={styles.lead} variants={rise}>
          {project.summary}
        </m.p>
        <m.dl variants={rise}>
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
        </m.dl>
        {project.images?.slice(1).map((img) => <img key={img.src} src={img.src} alt={img.alt} loading="lazy" />)}
        {!project.images?.length && project.id !== 'eitriz' && (
          <m.p className={styles.note} variants={rise}>
            O visual é uma demonstração com dados fictícios; não é uma tela do sistema.
          </m.p>
        )}
      </m.div>

      <nav className={styles.switch} aria-label="Outros projetos">
        <button onClick={() => step(-1)}>
          <span>Projeto anterior</span>
          <strong>{previous.title}</strong>
        </button>
        <button onClick={() => step(1)}>
          <span>Próximo projeto</span>
          <strong>{next.title}</strong>
        </button>
      </nav>
    </m.div>
  )
}
