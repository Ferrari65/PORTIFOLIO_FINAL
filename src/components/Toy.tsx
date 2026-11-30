import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { ModelId, ToyView } from '../studio/toybox'
import styles from './Toy.module.css'

export interface ToyHandle {
  signal: (name: string, value: number) => void
}

interface Props {
  model: ModelId
  /** descrição para quem não vê */
  label: string
  /** falso quando está coberta por outra camada */
  active?: boolean
  className?: string
  ref?: Ref<ToyHandle>
}

/** Uma maquete 3D. O código 3D só carrega quando ela se aproxima da tela. */
export function Toy({ model, label, active = true, className = '', ref }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<ToyView | null>(null)
  const sent = useRef<Record<string, number>>({})
  const activeRef = useRef(active)
  activeRef.current = active
  const [failed, setFailed] = useState(false)

  useImperativeHandle(
    ref,
    () => ({
      signal(name, value) {
        // guardado para quando a maquete ainda não montou
        sent.current[name] = name === 'progress' ? Math.max(value, sent.current[name] ?? 0) : value
        view.current?.signal(name, value)
      },
    }),
    [],
  )

  useEffect(() => view.current?.setActive(active), [active])

  useEffect(() => {
    let alive = true
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        near.disconnect()
        Promise.all([import('../studio/toybox'), document.fonts.ready]).then(([{ mountToy }]) => {
          if (!alive) return
          try {
            view.current = mountToy(canvas.current!, model)
          } catch (error) {
            console.warn('Maquete 3D indisponível', error)
            setFailed(true)
            return
          }
          view.current.setActive(activeRef.current)
          for (const [name, value] of Object.entries(sent.current)) if (name !== 'beat') view.current.signal(name, value)
        })
      },
      { rootMargin: '700px' },
    )
    near.observe(canvas.current!)
    return () => {
      alive = false
      near.disconnect()
      view.current?.destroy()
      view.current = null
    }
  }, [model])

  return (
    <span
      className={`${styles.toy} ${failed ? styles.failed : ''} ${className}`}
      role="img"
      aria-label={label}
      onPointerMove={(e) => {
        if (e.pointerType === 'touch') return
        const r = e.currentTarget.getBoundingClientRect()
        view.current?.tilt((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5)
      }}
      onPointerLeave={() => view.current?.tilt(0, 0)}
    >
      <canvas ref={canvas} aria-hidden="true" />
    </span>
  )
}
