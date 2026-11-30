import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { DOC_W } from '../atelier/engine/types'
import { toolObjects, type RackTool } from '../materials/tools'
import { toolSprite, useStageVersion } from '../studio/stage'
import { getStudio, strokeParams, usePaint } from './store'
import styles from './paint.module.css'

export function useSnapshot() {
  const { engine } = getStudio()
  return useSyncExternalStore((fn) => engine.subscribe(fn), engine.getSnapshot)
}

/** Caixa do cursor e posição da ponta dentro dela, em pixels de tela. */
const BOX = { w: 150, h: 160, x: 26, y: 136 }
const CURSOR_SCALE = 0.58
/** pixels de tela por unidade da cena, no cursor 3D */
const CURSOR_UNIT = 66

/** O instrumento escolhido, desenhado como objeto, vira o cursor. */
function CursorTool({ tool, color }: { tool: RackTool; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const version = useStageVersion()
  useEffect(() => {
    const c = ref.current!
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    c.width = BOX.w * dpr
    c.height = BOX.h * dpr
    const g = c.getContext('2d')!
    // ponta no ponto de pintura, cabo subindo para a direita
    g.translate(BOX.x * dpr, BOX.y * dpr)
    const sprite = toolSprite(tool, color)
    if (sprite) {
      const unit = sprite.image.height / sprite.frameHeight
      const k = (CURSOR_UNIT * dpr) / unit
      // no desenho 3D a ponta está no alto: gira para ficar embaixo, à esquerda
      g.rotate((214 * Math.PI) / 180)
      g.scale(k, k)
      const tipRow = sprite.image.height / 2 - (sprite.height / 2) * unit
      g.drawImage(sprite.image, -sprite.image.width / 2, -tipRow)
      return
    }
    const { length, draw } = toolObjects[tool]
    const k = dpr * CURSOR_SCALE
    g.rotate((34 * Math.PI) / 180)
    g.scale(k, k)
    g.translate(0, -length)
    g.rotate(Math.PI)
    draw(g, k, color, true)
  }, [tool, color, version])
  return <canvas ref={ref} style={{ width: BOX.w, height: BOX.h, left: -BOX.x, top: -BOX.y, transformOrigin: `${BOX.x}px ${BOX.y}px` }} />
}

interface Props {
  /** só a superfície ativa recebe os canvas do desenho */
  active: boolean
  /** na tela inicial, o toque rola a página e um toque simples abre o modo de pintura */
  touchOpens?: boolean
  className?: string
}

export function PaintSurface({ active, touchOpens, className = '' }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const cursor = useRef<HTMLDivElement>(null)
  /** o ponteiro que está pintando: a palma apoiada junto da caneta é ignorada */
  const painting = useRef<number | null>(null)
  const last = useRef({ x: 0, tilt: 0 })
  const [portal, setPortal] = useState<Element | null>(null)
  const color = usePaint((s) => s.color)
  const tool = usePaint((s) => s.tool) as RackTool
  const size = usePaint((s) => s.sizes[s.tool])
  const snap = useSnapshot()

  useEffect(() => {
    // dentro de um <dialog> o cursor precisa estar na mesma camada
    setPortal(host.current!.closest('dialog') ?? document.body)
  }, [])

  useEffect(() => {
    if (active) host.current!.prepend(...getStudio().canvases)
  }, [active])

  const toDoc = (e: PointerEvent): [number, number] => {
    const r = host.current!.getBoundingClientRect()
    const k = DOC_W / r.width
    return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]
  }
  const pressure = (e: PointerEvent) => (e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5)

  /** a ponta do pincel fica exatamente no ponteiro; só a inclinação é suavizada */
  const moveCursor = (e: React.PointerEvent) => {
    // enquanto a caneta aperta, o anel acompanha a pressão
    const squeeze = e.pointerType === 'pen' && painting.current === e.pointerId ? 0.18 + 0.82 * e.pressure : 1
    const el = cursor.current
    if (!el || e.pointerType === 'touch') return
    const vx = e.clientX - last.current.x
    last.current.x = e.clientX
    last.current.tilt += (Math.max(-20, Math.min(20, vx * 1.4)) - last.current.tilt) * 0.2
    const r = host.current!.getBoundingClientRect()
    const real = tool === 'pencil' ? size * 0.18 : size
    el.style.opacity = '1'
    el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`
    el.style.setProperty('--tilt', `${last.current.tilt.toFixed(1)}deg`)
    el.style.setProperty('--ring', `${Math.max(5, (real * squeeze * r.width) / DOC_W)}px`)
  }
  const hideCursor = () => cursor.current && (cursor.current.style.opacity = '0')

  const down = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (touchOpens && e.pointerType === 'touch') return
    if (painting.current !== null) return
    e.preventDefault()
    host.current!.setPointerCapture(e.pointerId)
    painting.current = e.pointerId
    cursor.current?.classList.add(styles.pressed)
    const [x, y] = toDoc(e.nativeEvent)
    getStudio().engine.begin({ ...strokeParams(), pen: e.pointerType === 'pen' }, x, y, pressure(e.nativeEvent))
  }
  const move = (e: React.PointerEvent) => {
    if (painting.current !== null && painting.current !== e.pointerId) return
    moveCursor(e)
    if (painting.current === null) return
    const events = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const [x, y] = toDoc(ev)
      getStudio().engine.move(x, y, pressure(ev))
    }
  }
  const up = (e: React.PointerEvent) => {
    if (painting.current !== e.pointerId) return
    cursor.current?.classList.remove(styles.pressed)
    painting.current = null
    getStudio().engine.end()
  }

  return (
    <>
      <div
        ref={host}
        className={`${styles.surface} ${touchOpens ? styles.scrollable : ''} ${className}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onPointerLeave={hideCursor}
        onClick={(e) => {
          if (touchOpens && (e.nativeEvent as PointerEvent).pointerType === 'touch') usePaint.getState().setOpen(true)
        }}
        role="img"
        aria-label={`Tela de pintura com ${snap.count} pinceladas. Pinte com mouse, caneta ou dedo.`}
        data-strokes={snap.count}
      />
      {portal &&
        createPortal(
          <div ref={cursor} className={styles.cursor} aria-hidden="true">
            <span className={styles.ring} />
            <CursorTool tool={tool} color={color} />
          </div>,
          portal,
        )}
    </>
  )
}
