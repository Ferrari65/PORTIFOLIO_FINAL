/** Rolagem suave (Lenis) dirigida pelo relógio do GSAP, para o ScrollTrigger ficar em sincronia. */
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useCurtain } from './curtain'
import { palette } from '../styles/palette'
import { prefersReducedMotion } from './prefs'

gsap.registerPlugin(ScrollTrigger)

let lenis: Lenis | null = null

export function initScroll() {
  if (prefersReducedMotion()) return () => {}
  lenis = new Lenis({ lerp: 0.1 })
  lenis.on('scroll', ScrollTrigger.update)
  const tick = (time: number) => lenis?.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(tick)
    lenis?.destroy()
    lenis = null
  }
}

export function lockScroll(locked: boolean) {
  document.documentElement.style.overflow = locked ? 'hidden' : ''
  if (locked) lenis?.stop()
  else lenis?.start()
}

export function scrollToY(y: number, duration = 1.1) {
  if (lenis) lenis.scrollTo(y, { duration })
  else window.scrollTo({ top: y, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

/** Nome e tinta de cada seção na cortina de transição. */
const rooms: Record<string, [string, string]> = {
  inicio: ['O ateliê', palette.title],
  sobre: ['Sobre', palette.title],
  projetos: ['Projetos', palette.action],
  competencias: ['Competências', palette.freshInk],
  trajetoria: ['Trajetória', palette.sunInk],
  contato: ['Contato', palette.title],
}

/**
 * O menu leva direto à seção, sem obrigar a assistir às animações: para destinos
 * distantes, a cortina de pinceladas cobre a tela, salta e revela.
 */
export function goTo(id: string, { curtain = true } = {}) {
  const el = document.getElementById(id)
  if (!el) return
  const target = () => {
    if (id === 'inicio') return 0
    const pinned = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el
    // a faixa da emenda pintada pertence à seção anterior
    return pinned.getBoundingClientRect().top + window.scrollY + (parseFloat(getComputedStyle(el).borderTopWidth) || 0)
  }
  const focus = () => {
    el.setAttribute('tabindex', '-1')
    el.focus({ preventScroll: true })
  }
  const jump = () => {
    if (lenis) lenis.scrollTo(target(), { immediate: true, force: true })
    else window.scrollTo(0, target())
    ScrollTrigger.update()
    // termina as animações presas ao scroll, para nada "rebobinar" atrás da cortina
    ScrollTrigger.getAll().forEach((st) => {
      const scrub = st.getTween?.() as unknown as { progress?: (v: number) => void } | undefined
      if (typeof scrub?.progress === 'function') scrub.progress(1)
    })
    focus()
  }
  const far = Math.abs(target() - window.scrollY) > window.innerHeight * 0.8
  const room = rooms[id]
  if (curtain && far && room && !prefersReducedMotion()) {
    useCurtain.getState().start({ label: room[0], color: room[1], run: jump })
    return
  }
  if (lenis) lenis.scrollTo(target(), { duration: 1.1 })
  else window.scrollTo(0, target())
  focus()
}

export { gsap, ScrollTrigger }
