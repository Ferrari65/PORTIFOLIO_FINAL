/**
 * Emendas pintadas: a seção seguinte entra por cima da anterior com uma borda de pincelada,
 * e não com um corte reto. A borda é uma máscara (só alfa), então vale para qualquer fundo,
 * inclusive gradientes. A rolagem passa o pincel da esquerda para a direita.
 */
import { schedule } from '../materials/Painted'
import { drawSeam } from './seamDraw'
import { prefersReducedMotion } from './prefs'
import { gsap, ScrollTrigger } from './scroll'
import { sfx } from '../audio/sfx'

const cache = new Map<number, Promise<string>>()

/**
 * Desenhar uma emenda custava mais de 100 ms numa tarefa só, e isso acontecia justamente
 * quando a rolagem chegava perto dela (era a travada na entrada das seções). Agora o desenho
 * roda num Web Worker, fora da thread da página; sem suporte, volta para uma tarefa à parte.
 */
let worker: Worker | null = null
const waiting = new Map<number, (url: string) => void>()
function viaWorker() {
  if (worker || typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return worker
  try {
    worker = new Worker(new URL('./seam.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ seed: number; blob: Blob | null }>) => {
      waiting.get(e.data.seed)?.(e.data.blob ? `url(${URL.createObjectURL(e.data.blob)})` : 'none')
      waiting.delete(e.data.seed)
    }
  } catch {
    worker = null
  }
  return worker
}

/** A máscara de uma emenda, desenhada uma vez. */
function edge(seed: number) {
  let hit = cache.get(seed)
  if (!hit) {
    const w = viaWorker()
    hit = new Promise<string>((resolve) => {
      if (w) {
        waiting.set(seed, resolve)
        w.postMessage({ seed })
      } else schedule(() => drawSeam(seed).toBlob((blob) => resolve(blob ? `url(${URL.createObjectURL(blob)})` : 'none')))
    })
    cache.set(seed, hit)
  }
  return hit
}

/** Liga as emendas de todos os elementos com `data-seam`. Devolve a limpeza. */
export function initSeams() {
  const nodes = [...document.querySelectorAll<HTMLElement>('[data-seam]')]
  const calm = prefersReducedMotion()
  const triggers: ScrollTrigger[] = []
  // com o worker, todas as máscaras são desenhadas já no carregamento, fora da thread
  const near = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        near.unobserve(e.target)
        const el = e.target as HTMLElement
        const band = bands.get(el)!
        edge(Number(el.dataset.seam) || 1).then((url) => {
          band.style.maskImage = url
          band.style.setProperty('-webkit-mask-image', url)
          band.dataset.ready = ''
        })
      }),
    { rootMargin: viaWorker() ? '100000px 0px' : '1600px 0px' },
  )
  const bands = new Map<HTMLElement, HTMLElement>()
  nodes.forEach((el) => {
    // a faixa da borda, a única parte mascarada
    const band = document.createElement('i')
    band.className = 'seam-band'
    band.setAttribute('aria-hidden', 'true')
    el.prepend(band)
    bands.set(el, band)
    near.observe(el)
    // mexe só na posição da máscara (que não é herdada): trocar uma variável CSS na seção
    // inteira obrigava o navegador a recalcular o estilo de todos os elementos dela a cada quadro
    let width = el.offsetWidth
    let at = NaN
    const place = (p: number) => {
      const x = Math.round((p - 1) * width * 1.25)
      if (x === at) return
      at = x
      const pos = `${x}px 0`
      band.style.maskPosition = pos
      band.style.setProperty('-webkit-mask-position', pos)
    }
    if (calm) return place(1)
    place(0)
    const state = { p: 0 }
    triggers.push(
      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'top 45%',
        // o pincel passa: um sopro de cerdas no começo de cada passada
        onToggle: (st) => st.isActive && st.direction > 0 && sfx.swoosh(1),
        onUpdate: (st) => gsap.to(state, { p: st.progress, duration: 0.5, ease: 'power2.out', overwrite: true, onUpdate: () => place(state.p) }),
        onRefresh: (st) => {
          width = el.offsetWidth
          at = NaN
          place((state.p = st.progress))
        },
      }),
    )
  })
  return () => {
    bands.forEach((b) => b.remove())
    near.disconnect()
    triggers.forEach((t) => t.kill())
  }
}
