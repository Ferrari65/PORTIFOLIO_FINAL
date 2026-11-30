import { useEffect, useRef, useState } from 'react'
import { Painted, spatterArt, strokeArt, washArt } from '../materials/Painted'
import type { Reveal } from '../materials/reveal'
import { PaintSurface, useSnapshot } from '../paint/PaintSurface'
import { getStudio, usePaint } from '../paint/store'
import { profile } from '../content/site'
import { hasFinePointer } from '../motion/prefs'
import { paints } from '../styles/palette'
import { Easel } from '../studio/Easel'
import { percent, TELA, WELLS } from '../studio/layout'
import { stage } from '../studio/stage'
import { ToolRack } from './ToolRack'
import styles from './Hero.module.css'

const tela = { left: percent(TELA.x), top: percent(TELA.y), width: percent(TELA.w), height: percent(TELA.h) }

/** Demonstração única: um pincelzinho traça uma linha e sai. */
function Gesture() {
  const d = 'M14 56C62 16 104 74 150 44S236 14 286 34'
  return (
    <svg className={styles.gesture} viewBox="0 0 300 80" aria-hidden="true">
      <path d={d} pathLength={100} />
      <g>
        <path d="M0 0C2 -7 6 -11 10 -12L15 -8C13 -4 8 -1 0 0Z" fill={paints.action} />
        <path d="M10 -12L14 -17L20 -12L15 -8Z" fill="#d4d6df" />
        <path d="M14 -17L46 -50C49 -52 53 -48 50 -45L20 -12Z" fill={paints.title} />
        <animateMotion path={d} dur="1.5s" begin="2.5s" fill="freeze" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.16 1 0.3 1" />
      </g>
    </svg>
  )
}

/**
 * O cavalete: tinta atrás, o cenário 3D, o desenho do visitante, os botões sobre os objetos.
 * Os atributos data-fx marcam o que o scroll anima; o desenho do visitante não tem nenhum.
 */
export function AtelierScene({ reveal }: { reveal: Reveal }) {
  const glaze = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [colored, setColored] = useState(false)
  const [touched, setTouched] = useState(false)
  const paint = usePaint()
  const snap = useSnapshot()

  useEffect(() => reveal.attachGlaze(glaze.current!), [reveal])

  // quem pinta, colore o ateliê; quem volta com um desenho já o encontra colorido
  useEffect(() => {
    const { engine } = getStudio()
    if (!engine.isEmpty()) {
      reveal.complete()
      return
    }
    const unsubscribe = engine.subscribe(() => {
      if (engine.isEmpty()) return
      if (engine.getSnapshot().count) reveal.paint()
      else reveal.complete()
    })
    return () => void unsubscribe()
  }, [reveal])

  useEffect(() => reveal.onChange((p) => setColored(p > 0.55)), [reveal])

  return (
    <div className={styles.scene} data-colored={colored || undefined} data-ready={ready || undefined}>
      <div className={styles.settle} data-enter="easel">
        <div className={styles.camera} data-fx="camera">
          <div className={styles.fxTerracotta} data-fx="terracotta">
            <Painted className={styles.fill} art={strokeArt(paints.title, 900, 260, [20, 200, 240, 10, 560, 260, 880, 60], 92, 41, 6)} />
          </div>
          <div className={styles.fxOchre} data-fx="ochre">
            <Painted className={styles.fill} art={strokeArt(paints.sun, 700, 220, [20, 60, 220, 200, 420, 10, 680, 150], 66, 23, 6)} />
          </div>
          <div className={styles.fxSage} data-fx="sage">
            <Painted className={styles.fill} art={washArt(paints.fresh, 33, 380)} />
          </div>
          <div className={styles.fxStain} data-fx="stain">
            <Painted className={styles.fill} art={washArt(paints.action, 17, 460)} />
          </div>
          <div className={styles.fxSpatter} data-fx="spatter">
            <Painted className={styles.fill} art={spatterArt(paints.title, 99)} />
          </div>

          <Easel reveal={reveal} onReady={() => setReady(true)} />

          <div className={styles.tela} style={tela} id="tela" onPointerDownCapture={() => setTouched(true)}>
            {ready && <PaintSurface active={!paint.open} touchOpens className={styles.fill} />}
            {snap.count === 0 && !touched && (
              <>
                <div className={styles.invitation}>
                  <p className={styles.invite}>{profile.invitation}</p>
                  <p className={styles.reward}>{hasFinePointer() ? 'A primeira cor chega com a sua pincelada.' : 'Toque na tela para pintar.'}</p>
                </div>
                {ready && <Gesture />}
              </>
            )}
          </div>

          <canvas ref={glaze} className={styles.glaze} aria-hidden="true" />

          {WELLS.map((w, i) => (
            <button
              key={w.name}
              className={styles.well}
              style={{ left: percent(w.x), top: percent(w.y) }}
              data-tip={w.name}
              aria-label={`Tinta ${w.name.toLowerCase()}`}
              aria-pressed={paint.color === w.color}
              onPointerEnter={() => stage.scene?.hover(String(i))}
              onPointerLeave={() => stage.scene?.hover(null)}
              onClick={() => {
                paint.setColor(w.color)
                stage.scene?.bounce(i)
              }}
            />
          ))}

          <ToolRack />
        </div>
      </div>
    </div>
  )
}
