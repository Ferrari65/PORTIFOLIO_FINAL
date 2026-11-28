import { useRef } from 'react'
import { profile } from '../content/site'
import { Painted, strokeArt } from '../materials/Painted'
import { goTo, scrollToY } from '../motion/scroll'
import { usePaint } from '../paint/store'
import { AtelierScene } from './AtelierScene'
import { useChoreography } from './useChoreography'
import styles from './Hero.module.css'

export function Hero() {
  const root = useRef<HTMLElement>(null)
  useChoreography(root)
  const { cv } = profile.links

  const paintNow = () => {
    if (window.matchMedia('(max-width: 900px), (hover: none)').matches) return usePaint.getState().setOpen(true)
    scrollToY(0)
    root.current!.querySelector('[role="toolbar"]')!.animate(
      [{ transform: 'none' }, { transform: 'translateY(-12px) scale(1.04)' }, { transform: 'none' }],
      { duration: 700, easing: 'ease-out' },
    )
    root.current!.querySelector<HTMLButtonElement>('[role="toolbar"] button')!.focus({ preventScroll: true })
  }

  return (
    <section ref={root} id="inicio" className={styles.hero} aria-labelledby="nome">
      <div className={styles.identity}>
        <h1 id="nome" className={styles.name} data-enter="name">
          <span>{profile.firstName}</span> <span>{profile.lastName}</span>
        </h1>
        <div className={styles.underline} data-enter="underline">
          <Painted className={styles.fill} art={strokeArt('#c4552d', 920, 110, [22, 66, 250, 34, 560, 82, 900, 40], 46, 5, 6)} />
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
          <a
            className={styles.primary}
            href="#projetos"
            onClick={(e) => {
              e.preventDefault()
              goTo('projetos')
            }}
          >
            Ver projetos
          </a>
          <button className={styles.secondary} onClick={paintNow}>
            Pintar na tela
          </button>
          {cv && (
            <a className={styles.tertiary} href={cv} download>
              Baixar currículo
            </a>
          )}
        </div>
      </div>

      <div className={styles.visual}>
        <AtelierScene />
      </div>

      <div className={styles.bridge} data-fx="bridge">
        <Painted className={styles.fill} art={strokeArt('#c4552d', 1600, 200, [1570, 50, 1100, 190, 560, 40, 20, 130], 104, 63, 7)} />
      </div>
    </section>
  )
}
