import { useEffect, useRef, useState } from 'react'
import { drawLayer, PALETTE_WELLS, SQUEEZES, TELA, type Layer } from '../materials/studio'
import { bristleStroke, dab, impasto, type Bezier } from '../materials/paint'
import { Painted, spatterArt, strokeArt, washArt } from '../materials/Painted'
import { PaintSurface, useSnapshot } from '../paint/PaintSurface'
import { ToolGlyph } from '../paint/ToolGlyph'
import { getStudio, tools, usePaint } from '../paint/store'
import { profile } from '../content/site'
import styles from './Hero.module.css'

const pct = (v: number) => `${v / 10}%`
const tela = { left: pct(TELA.x), top: pct(TELA.y), width: pct(TELA.w), height: pct(TELA.h) }
const LAYERS: Layer[] = ['back', 'front', 'props']

const squeezeArt = (s: (typeof SQUEEZES)[number]) => () =>
  impasto(
    s.w * 2,
    s.h * 2,
    s.color,
    (g) => {
      g.scale(2, 2)
      bristleStroke(g, [...s.curve] as Bezier, 14, s.seed)
      dab(g, s.curve[0] + 8, s.curve[1], 13, s.seed + 1)
    },
    11,
  )

/**
 * O cavalete, em camadas: tinta atrás, madeira, desenho do visitante, calha, objetos.
 * Os atributos data-fx marcam o que o scroll anima; o desenho do visitante não tem nenhum.
 */
export function AtelierScene() {
  const box = useRef<HTMLDivElement>(null)
  const color = useRef<Record<Layer, HTMLCanvasElement | null>>({ back: null, front: null, props: null })
  const gray = useRef<Record<'back' | 'front', HTMLCanvasElement | null>>({ back: null, front: null })
  const [ready, setReady] = useState(false)
  const paint = usePaint()
  const snap = useSnapshot()

  useEffect(() => {
    let timer = 0
    let drawn = 0
    const draw = () => {
      const px = Math.round(box.current!.clientWidth * Math.min(window.devicePixelRatio || 1, 2))
      if (!px || Math.abs(px - drawn) < 24) return
      drawn = px
      LAYERS.forEach((layer) => drawLayer(color.current[layer]!, layer, px / 1000))
      // cópias sem cor, que o scroll apaga aos poucos
      for (const layer of ['back', 'front'] as const) {
        const target = gray.current[layer]!
        target.width = target.height = color.current[layer]!.width
        target.getContext('2d')!.drawImage(color.current[layer]!, 0, 0)
      }
      setReady(true)
    }
    const ro = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = window.setTimeout(draw, drawn ? 180 : 0)
    })
    ro.observe(box.current!)
    return () => {
      clearTimeout(timer)
      ro.disconnect()
    }
  }, [])

  return (
    <div ref={box} className={styles.scene}>
      <div className={styles.settle} data-enter="easel">
        <div className={styles.camera} data-fx="camera">
          <div className={styles.fxTerracotta} data-fx="terracotta">
            <Painted className={styles.fill} art={strokeArt('#c4552d', 900, 260, [20, 200, 240, 10, 560, 260, 880, 60], 92, 41, 6)} />
          </div>
          <div className={styles.fxOchre} data-fx="ochre">
            <Painted className={styles.fill} art={strokeArt('#d99a2b', 700, 220, [20, 60, 220, 200, 420, 10, 680, 150], 66, 23, 6)} />
          </div>
          <div className={styles.fxSage} data-fx="sage">
            <Painted className={styles.fill} art={washArt('#6f8f72', 33, 380)} />
          </div>
          <div className={styles.fxStain} data-fx="stain">
            <Painted className={styles.fill} art={washArt('#2b4c9b', 17, 460)} />
          </div>
          <div className={styles.fxSpatter} data-fx="spatter">
            <Painted className={styles.fill} art={spatterArt('#c4552d', 99)} />
          </div>

          <canvas ref={(c) => void (color.current.back = c)} className={styles.layer} role="img" aria-label="Cavalete de madeira com uma tela de linho, paleta de tintas, tubos e um pote de pincéis" />
          <canvas ref={(c) => void (gray.current.back = c)} className={`${styles.layer} ${styles.gray}`} data-fx="gray" aria-hidden="true" />

          <div className={styles.tela} style={tela} id="tela">
            {ready && <PaintSurface active={!paint.open} touchOpens className={styles.fill} />}
            {snap.count === 0 && <p className={styles.invitation}>{profile.invitation}</p>}
          </div>

          <canvas ref={(c) => void (color.current.front = c)} className={`${styles.layer} ${styles.over}`} aria-hidden="true" />
          <canvas ref={(c) => void (gray.current.front = c)} className={`${styles.layer} ${styles.over} ${styles.gray}`} data-fx="gray" aria-hidden="true" />

          <div className={styles.props} data-enter="props">
            <canvas ref={(c) => void (color.current.props = c)} className={styles.layer} aria-hidden="true" />
          </div>

          {SQUEEZES.map((s, i) => (
            <div key={s.color} className={styles.squeeze} data-fx={`squeeze-${i}`} style={{ left: pct(s.x), top: pct(s.y), width: pct(s.w), height: pct(s.h) }}>
              <Painted className={styles.fill} art={squeezeArt(s)} />
            </div>
          ))}

          {PALETTE_WELLS.map((w) => (
            <button
              key={w.color}
              className={styles.well}
              style={{ left: pct(w.x), top: pct(w.y) }}
              aria-label={`Tinta ${w.name.toLowerCase()}`}
              aria-pressed={paint.color === w.color}
              title={w.name}
              onClick={() => paint.setColor(w.color)}
            />
          ))}

          <div className={styles.dock} data-enter="dock" role="toolbar" aria-label="Pintura">
            <div className={styles.dockRow}>
              {tools.map((t) => (
                <button key={t.id} aria-label={t.label} title={`${t.label} (${t.key.toUpperCase()})`} aria-pressed={paint.tool === t.id} onClick={() => paint.setTool(t.id)} style={{ ['--glyph-pig' as string]: paint.color }}>
                  <ToolGlyph tool={t.id} />
                </button>
              ))}
            </div>
            <div className={styles.dockRow}>
              <label>
                <span>Espessura</span>
                <input type="range" min={2} max={260} value={paint.sizes[paint.tool]} onChange={(e) => paint.setSize(Number(e.target.value))} />
              </label>
              <label>
                <span>Opacidade</span>
                <input type="range" min={5} max={100} value={Math.round(paint.opacity * 100)} onChange={(e) => paint.setOpacity(Number(e.target.value) / 100)} />
              </label>
            </div>
            <div className={styles.dockRow}>
              <button className={styles.text} onClick={() => getStudio().engine.undo()} disabled={!snap.canUndo}>
                Desfazer
              </button>
              <button className={styles.text} onClick={() => paint.setOpen(true)}>
                Tela cheia
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
