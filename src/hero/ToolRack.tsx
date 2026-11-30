import { useEffect, useRef, useState } from 'react'
import { useSnapshot } from '../paint/PaintSurface'
import { getStudio, tools, usePaint } from '../paint/store'
import { RACK_TOOLS, toolBox } from '../studio/layout'
import { stage } from '../studio/stage'
import styles from './ToolRack.module.css'

/** Um instrumento na prateleira: a peça é desenhada em 3D; aqui ficam o clique e a etiqueta. */
function Tool({ slot }: { slot: (typeof RACK_TOOLS)[number] }) {
  const selected = usePaint((s) => s.tool === slot.id)
  const setTool = usePaint((s) => s.setTool)
  const info = tools.find((t) => t.id === slot.id)!
  const box = toolBox(slot)
  return (
    <button
      className={styles.tool}
      style={{ left: `${(box.x - box.width / 2) / 10}%`, top: `${(box.top - 26) / 10}%`, width: `${box.width / 10}%`, height: `${(box.bottom - box.top + 26) / 10}%` }}
      aria-label={info.label}
      aria-pressed={selected}
      onClick={() => setTool(slot.id)}
      onPointerEnter={() => stage.scene?.hover(slot.id)}
      onPointerLeave={() => stage.scene?.hover(null)}
      onFocus={() => stage.scene?.hover(slot.id)}
      onBlur={() => stage.scene?.hover(null)}
    >
      <span className={styles.tag} aria-hidden="true">
        {info.label}
        <kbd>{info.key.toUpperCase()}</kbd>
      </span>
    </button>
  )
}

/** Os instrumentos na prateleira do cavalete e os comandos essenciais logo abaixo. */
export function ToolRack() {
  const [adjusting, setAdjusting] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const paint = usePaint()
  const snap = useSnapshot()
  const size = paint.sizes[paint.tool]

  useEffect(() => {
    if (!adjusting) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !panel.current!.contains(e.target as Node)) setAdjusting(false)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', close)
    }
  }, [adjusting])

  return (
    <div className={styles.rack} data-rack role="toolbar" aria-label="Instrumentos de pintura" data-enter="dock">
      {RACK_TOOLS.map((slot) => (
        <Tool key={slot.id} slot={slot} />
      ))}

      <div className={styles.strip} ref={panel}>
        <button onClick={() => getStudio().engine.undo()} disabled={!snap.canUndo}>
          Desfazer
        </button>
        <button aria-expanded={adjusting} onClick={() => setAdjusting((a) => !a)}>
          Ajustes
        </button>
        <button onClick={() => paint.setOpen(true)}>Tela cheia</button>

        {adjusting && (
          <div className={styles.popover}>
            <span className={styles.preview} aria-hidden="true">
              <i style={{ width: Math.min(60, Math.max(6, size * 0.32)), height: Math.min(60, Math.max(6, size * 0.32)), background: paint.tool === 'eraser' ? '#f4efe6' : paint.color, opacity: paint.opacity }} />
            </span>
            <label>
              <span>
                Espessura <output>{size}</output>
              </span>
              <input type="range" min={2} max={260} value={size} onChange={(e) => paint.setSize(Number(e.target.value))} />
            </label>
            <label>
              <span>
                Opacidade <output>{Math.round(paint.opacity * 100)}%</output>
              </span>
              <input type="range" min={5} max={100} value={Math.round(paint.opacity * 100)} onChange={(e) => paint.setOpacity(Number(e.target.value) / 100)} />
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
