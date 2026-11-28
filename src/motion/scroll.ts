/** Rolagem suave (Lenis) dirigida pelo relógio do GSAP, para o ScrollTrigger ficar em sincronia. */
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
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

export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 1.1 })
  else window.scrollTo({ top: y, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

/** O menu leva direto à seção, sem obrigar a assistir às animações. */
export function goTo(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const pinned = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el
  const y = id === 'inicio' ? 0 : pinned.getBoundingClientRect().top + window.scrollY
  if (lenis) lenis.scrollTo(y, { immediate: Math.abs(y - window.scrollY) > window.innerHeight * 2.5, duration: 1.1 })
  else window.scrollTo(0, y)
  el.setAttribute('tabindex', '-1')
  el.focus({ preventScroll: true })
}

export { gsap, ScrollTrigger }
