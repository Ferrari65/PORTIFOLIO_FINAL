import { useEffect, useRef, useState } from 'react'
import type { Reveal } from '../materials/reveal'
import { usePaint } from '../paint/store'
import { markHeroReady, onReveal } from '../splash/signal'
import type { RackToolId } from './layout'
import { stage } from './stage'
import styles from './Easel.module.css'

const LABEL = 'Cavalete de madeira em 3D com uma tela, paleta de tintas, tubos e um pote de pincéis'

/** O cenário 3D. Sem WebGL, mostra a mesma cena como imagem. */
export function Easel({ reveal, onReady }: { reveal: Reveal; onReady: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [fallback, setFallback] = useState(false)
  const ready = useRef(onReady)
  ready.current = onReady

  useEffect(() => {
    let alive = true
    const undo: (() => void)[] = []
    const done = () => {
      ready.current()
      markHeroReady()
    }
    import('./scene')
      .then(({ createEaselScene }) => (alive ? createEaselScene(canvas.current!, reveal.mask) : null))
      .then((scene) => {
        if (!scene) return
        if (!alive) return scene.destroy()
        const el = canvas.current!
        const observer = new ResizeObserver(() => scene.resize(el.clientWidth))
        observer.observe(el)
        scene.resize(el.clientWidth)

        const { tool, color } = usePaint.getState()
        scene.setPaint(color)
        if (tool !== 'brush') scene.select(tool as RackToolId)
        undo.push(
          usePaint.subscribe((s, before) => {
            if (s.tool !== before.tool) scene.select(s.tool as RackToolId)
            if (s.color !== before.color) scene.setPaint(s.color)
          }),
          reveal.onChange(() => scene.repaint()),
          reveal.onSqueeze((k) => scene.squeeze(k)),
          () => observer.disconnect(),
          () => {
            stage.set(null)
            scene.destroy()
          },
        )
        stage.set(scene)
        undo.push(onReveal(() => scene.enter()))
        done()
      })
      .catch((error) => {
        console.warn('Cenário 3D indisponível, usando a imagem', error)
        if (!alive) return
        setFallback(true)
        done()
      })
    return () => {
      alive = false
      undo.forEach((fn) => fn())
    }
  }, [reveal])

  // na imagem estática, a cor entra pelo filtro
  const picture = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (!fallback) return
    return reveal.onChange((p) => {
      if (picture.current) picture.current.style.filter = `grayscale(${(1 - p).toFixed(3)}) brightness(${(1 + (1 - p) * 0.05).toFixed(3)})`
    })
  }, [fallback, reveal])

  if (fallback) return <img ref={picture} className={styles.easel} src="/cavalete.webp" alt={LABEL} />
  return <canvas ref={canvas} className={styles.easel} role="img" aria-label={LABEL} />
}
