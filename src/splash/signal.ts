/** Coordena o balde de tinta com a primeira tela: quando arremessar e quando revelar. */
import { prefersReducedMotion } from '../motion/prefs'

/** Decidido uma vez, ao abrir a página. */
export const willSplash = typeof window !== 'undefined' && !prefersReducedMotion() && window.scrollY < 40

let heroResolve: () => void = () => {}
/** O cavalete está montado e desenhado: o balde pode ser arremessado sem engasgar. */
export const heroReady = new Promise<void>((resolve) => (heroResolve = resolve))
export const markHeroReady = () => heroResolve()

let revealed = !willSplash
const listeners = new Set<() => void>()

/** Chama `fn` quando a tinta começa a escorrer (ou já, se não houver balde). */
export function onReveal(fn: () => void) {
  if (revealed) {
    fn()
    return () => {}
  }
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export function reveal() {
  if (revealed) return
  revealed = true
  listeners.forEach((fn) => fn())
  listeners.clear()
}
