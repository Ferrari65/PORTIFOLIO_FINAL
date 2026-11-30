import { useEffect, useRef, useState } from 'react'
import * as m from 'motion/react-m'
import { isHex, mixPigments } from '../lib/color'
import { WELLS } from '../studio/layout'
import { toolSprite, useStageVersion } from '../studio/stage'
import { linenBackground, woodBackground } from '../materials/Painted'
import { lockScroll } from '../motion/scroll'
import { PaintSurface, useSnapshot } from './PaintSurface'
import { toolObjects, type RackTool } from '../materials/tools'
import { getStudio, savePng, strokeParams, tools, usePaint } from './store'
import styles from './paint.module.css'

/** O mesmo instrumento do cavalete, deitado e pequeno. */
function ToolThumb({ tool, color }: { tool: RackTool; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const version = useStageVersion()
  useEffect(() => {
    const c = ref.current!
    c.width = c.height = 96
    const g = c.getContext('2d')!
    g.translate(48, 48)
    g.rotate((45 * Math.PI) / 180)
    const sprite = toolSprite(tool, color)
    if (sprite) {
      const unit = sprite.image.height / sprite.frameHeight
      const k = 96 / unit / Math.max(sprite.height * 0.92, 0.9)
      g.scale(k, k)
      g.drawImage(sprite.image, -sprite.image.width / 2, -sprite.image.height / 2)
      return
    }
    const { length, draw } = toolObjects[tool]
    const k = 108 / Math.max(length, 110)
    g.scale(k, k)
    g.translate(0, length / 2)
    draw(g, k, color, false)
  }, [tool, color, version])
  return <canvas ref={ref} aria-hidden="true" />
}

/** Modo ateliê: a mesma pintura em tela cheia, com todos os ajustes. */
export default function AtelierMode() {
  const dialog = useRef<HTMLDialogElement>(null)
  const { tool, color, sizes, opacity, water, recent, setTool, setColor, setSize, setOpacity, setWater, setOpen } = usePaint()
  const snap = useSnapshot()
  const [hex, setHex] = useState(color)
  const [confirm, setConfirm] = useState(false)
  const [mix, setMix] = useState(false)
  const { engine } = getStudio()

  useEffect(() => setHex(color), [color])
  useEffect(() => {
    const d = dialog.current!
    if (!d.open) d.showModal()
    lockScroll(true)
    return () => lockScroll(false)
  }, [])

  const pick = (c: string) => {
    setColor(mix ? mixPigments(color, c, 0.5) : c)
    setMix(false)
  }
  const clear = () => {
    engine.apply({ ...strokeParams(), tool: 'clear', pen: false })
    setConfirm(false)
  }

  return (
    <dialog
      ref={dialog}
      className={styles.mode}
      aria-label="Modo ateliê"
      onCancel={(e) => {
        e.preventDefault()
        if (confirm) setConfirm(false)
        else setOpen(false)
      }}
    >
      <m.div className={styles.room} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
        <div className={styles.bar}>
          <button className={styles.exit} onClick={() => setOpen(false)}>
            Sair do ateliê
          </button>
          <div className={styles.actions}>
            <button onClick={() => engine.undo()} disabled={!snap.canUndo}>
              Desfazer
            </button>
            <button onClick={() => engine.redo()} disabled={!snap.canRedo}>
              Refazer
            </button>
            <button onClick={() => setConfirm(true)} disabled={!snap.count}>
              Limpar
            </button>
            <button className={styles.save} onClick={savePng}>
              Salvar PNG
            </button>
          </div>
        </div>

        <div className={styles.stage}>
          <div className={styles.frame} style={{ backgroundImage: woodBackground() }}>
            <div style={{ backgroundImage: linenBackground() }}>
              <PaintSurface active className={styles.full} />
            </div>
          </div>
          <p className={styles.rotate}>Gire o aparelho para uma tela maior.</p>
        </div>

        <m.div className={styles.panel} initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15, duration: 0.5 }}>
          <div className={styles.tools} role="toolbar" aria-label="Ferramentas">
            {tools.map((t) => (
              <button key={t.id} aria-pressed={tool === t.id} onClick={() => setTool(t.id)} title={`${t.label} (${t.key.toUpperCase()})`}>
                <ToolThumb tool={t.id as RackTool} color={color} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <fieldset className={styles.colors}>
            <legend>Cores</legend>
            <div className={styles.swatches}>
              {WELLS.map((w) => (
                <button key={w.color} className={styles.swatch} style={{ background: w.color }} aria-label={w.name} aria-pressed={color === w.color} onClick={() => pick(w.color)} />
              ))}
            </div>
            <div className={styles.custom}>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Seletor de cor" />
              <input
                className={styles.hex}
                value={hex}
                maxLength={7}
                spellCheck={false}
                aria-label="Código HEX"
                aria-invalid={!isHex(hex)}
                onChange={(e) => setHex(e.target.value)}
                onBlur={() => (isHex(hex) ? setColor(hex) : setHex(color))}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
              <button className={styles.mix} aria-pressed={mix} onClick={() => setMix((m) => !m)}>
                Misturar
              </button>
            </div>
            {mix && <p className={styles.hint}>Escolha uma tinta para misturar com a atual.</p>}
            {recent.length > 0 && (
              <div className={styles.recent} aria-label="Cores recentes">
                {recent.map((c) => (
                  <button key={c} style={{ background: c }} aria-label={`Cor ${c}`} onClick={() => pick(c)} />
                ))}
              </div>
            )}
          </fieldset>

          <label className={styles.slider}>
            <span>
              Espessura <output>{sizes[tool]}</output>
            </span>
            <input type="range" aria-label="Espessura" min={2} max={260} value={sizes[tool]} onChange={(e) => setSize(Number(e.target.value))} />
          </label>
          <label className={styles.slider}>
            <span>
              Opacidade <output>{Math.round(opacity * 100)}%</output>
            </span>
            <input type="range" aria-label="Opacidade" min={5} max={100} value={Math.round(opacity * 100)} onChange={(e) => setOpacity(Number(e.target.value) / 100)} />
          </label>
          {tool === 'watercolor' && (
            <label className={styles.slider}>
              <span>
                Água <output>{Math.round(water * 100)}%</output>
              </span>
              <input type="range" aria-label="Água" min={0} max={100} value={Math.round(water * 100)} onChange={(e) => setWater(Number(e.target.value) / 100)} />
            </label>
          )}
          <p className={styles.keys}>Com caneta, a pressão controla a espessura e a quantidade de tinta.</p>
          <p className={styles.keys}>Atalhos: B, O, A, L, E escolhem a ferramenta; [ e ] mudam a espessura; Ctrl+Z desfaz.</p>
        </m.div>

        {confirm && (
          <div className={styles.confirm} role="alertdialog" aria-labelledby="confirm-clear">
            <p id="confirm-clear">Limpar a tela inteira?</p>
            <span>Você ainda poderá desfazer.</span>
            <div>
              <button className={styles.save} onClick={clear} autoFocus>
                Limpar tela
              </button>
              <button onClick={() => setConfirm(false)}>Continuar pintando</button>
            </div>
          </div>
        )}
      </m.div>
    </dialog>
  )
}
