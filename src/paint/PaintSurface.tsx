import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { DOC_W } from '../atelier/engine/types'
import { getStudio, strokeParams, usePaint } from './store'
import styles from './paint.module.css'

export function useSnapshot() {
  const { engine } = getStudio()
  return useSyncExternalStore((fn) => engine.subscribe(fn), engine.getSnapshot)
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
  const painting = useRef(false)
  const last = useRef({ x: 0, tilt: 0 })
  const [portal, setPortal] = useState<Element | null>(null)
  const color = usePaint((s) => s.color)
  const tool = usePaint((s) => s.tool)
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
    const el = cursor.current
    if (!el || e.pointerType === 'touch') return
    const vx = e.clientX - last.current.x
    last.current.x = e.clientX
    last.current.tilt += (Math.max(-24, Math.min(24, vx * 1.6)) - last.current.tilt) * 0.2
    const r = host.current!.getBoundingClientRect()
    const real = tool === 'pencil' ? size * 0.18 : size
    el.style.opacity = '1'
    el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`
    el.style.setProperty('--tilt', `${last.current.tilt.toFixed(1)}deg`)
    el.style.setProperty('--ring', `${Math.max(5, (real * r.width) / DOC_W)}px`)
  }
  const hideCursor = () => cursor.current && (cursor.current.style.opacity = '0')

  const down = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (touchOpens && e.pointerType === 'touch') return
    e.preventDefault()
    host.current!.setPointerCapture(e.pointerId)
    painting.current = true
    const [x, y] = toDoc(e.nativeEvent)
    getStudio().engine.begin({ ...strokeParams(), pen: e.pointerType === 'pen' }, x, y, pressure(e.nativeEvent))
  }
  const move = (e: React.PointerEvent) => {
    moveCursor(e)
    if (!painting.current) return
    const events = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const [x, y] = toDoc(ev)
      getStudio().engine.move(x, y, pressure(ev))
    }
  }
  const up = () => {
    if (!painting.current) return
    painting.current = false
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
          <div ref={cursor} className={`${styles.cursor} ${tool === 'eraser' ? styles.erasing : ''}`} style={{ ['--paint' as string]: color }} aria-hidden="true">
            <span className={styles.ring} />
            <svg viewBox="-12 -130 24 132" width="24" height="132">
              <path d="M-3 -52C-3 -78 -5 -104 -4 -118C-3 -130 3 -130 4 -118C5 -104 3 -78 3 -52Z" fill="#4a2f1f" />
              <path d="M-1 -60C-1 -84 -2 -104 -1.6 -116" stroke="#c9a27a" strokeWidth="0.8" fill="none" />
              <path d="M-4 -32L-3.4 -52H3.4L4 -32Z" fill="#c9c6be" stroke="#77736a" strokeWidth="0.5" />
              <path d="M-4 -32C-5.4 -22 -4.4 -11 -1.6 -4Q-0.5 -1 0 0Q0.5 -1 1.6 -4C4.4 -11 5.4 -22 4 -32Z" fill="var(--paint)" />
              <path d="M-4 -32C-4.6 -28 -4.7 -25 -4.5 -22H4.5C4.7 -25 4.6 -28 4 -32Z" fill="#a8896a" />
            </svg>
          </div>,
          portal,
        )}
    </>
  )
}
