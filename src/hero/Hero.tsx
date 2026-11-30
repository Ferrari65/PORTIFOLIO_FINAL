import { useEffect, useRef, useState } from 'react'
import { paints } from '../styles/palette'
import { Button } from '../components/Button'
import { profile } from '../content/site'
import { Painted, strokeArt } from '../materials/Painted'
import { createReveal } from '../materials/reveal'
import { hasFinePointer, prefersReducedMotion } from '../motion/prefs'
import { goTo, scrollToY } from '../motion/scroll'
import { usePaint } from '../paint/store'
import { stage } from '../studio/stage'
import { AtelierScene } from './AtelierScene'
import { useChoreography } from './useChoreography'
import styles from './Hero.module.css'

export function Hero() {
  const root = useRef<HTMLElement>(null)
  const [reveal] = useState(createReveal)
  const [scrolled, setScrolled] = useState(false)
  useChoreography(root, reveal)
  useEffect(() => () => reveal.destroy(), [reveal])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const { cv } = profile.links

  // profundidade: as camadas de tinta se movem com o mouse (nunca a tela de pintura)
  const depth = (e: React.PointerEvent) => {
    if (!hasFinePointer() || prefersReducedMotion() || (e.target as Element).closest('#tela')) return
    const r = e.currentTarget.getBoundingClientRect()
    const el = root.current!
    const nx = (e.clientX - r.left) / r.width - 0.5
    const ny = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--px', nx.toFixed(3))
    el.style.setProperty('--py', ny.toFixed(3))
    stage.scene?.look(nx, ny)
  }

  const paintNow = () => {
    if (window.matchMedia('(max-width: 900px), (hover: none)').matches) return usePaint.getState().setOpen(true)
    scrollToY(0)
    stage.scene?.wiggle()
    root.current!.querySelector<HTMLButtonElement>('[data-rack] button')!.focus({ preventScroll: true })
  }

  return (
    <section ref={root} id="inicio" className={styles.hero} aria-labelledby="nome" onPointerMove={depth}>
      <div className={styles.aura} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>

      <div className={styles.identity}>
        <h1 id="nome" className={styles.name} data-enter="name">
          <span>{profile.firstName}</span> <span>{profile.lastName}</span>
        </h1>
        <div className={styles.underline} data-enter="underline">
          <Painted className={styles.fill} eager art={strokeArt(paints.title, 920, 110, [22, 66, 250, 34, 560, 82, 900, 40], 46, 5, 6)} />
        </div>
        <p className={styles.title} data-enter="text">
          {profile.title}
        </p>
        <p className={styles.areas} data-enter="text">
          {profile.areas}
        </p>
      </div>

      <div className={styles.action}>
        <p className={styles.intro} data-enter="text">
          {profile.intro}
        </p>
        <div className={styles.buttons} data-enter="text">
          <Button
            href="#projetos"
            onClick={(e) => {
              e.preventDefault()
              goTo('projetos')
            }}
          >
            Ver projetos
          </Button>
          <Button variant="outline" icon="brush" onClick={paintNow}>
            Pintar na tela
          </Button>
          {cv && (
            <a className="link-draw" href={cv} download>
              Baixar currículo
            </a>
          )}
        </div>
      </div>

      <div className={styles.visual}>
        <AtelierScene reveal={reveal} />
      </div>

      <p className={`${styles.cue} ${scrolled ? styles.gone : ''}`} aria-hidden="true">
        <span />
        Role para ver as tintas
      </p>

      <div className={styles.bridge} data-fx="bridge">
        <Painted className={styles.fill} art={strokeArt(paints.title, 1600, 200, [1570, 50, 1100, 190, 560, 40, 20, 130], 104, 63, 7)} />
      </div>
    </section>
  )
}
