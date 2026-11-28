import { useLayoutEffect, useRef } from 'react'
import { gsap } from '../motion/scroll'

/** Contexto GSAP de uma seção, desligado quando o visitante prefere menos movimento. */
export function useReveal<T extends HTMLElement>(setup: (el: T) => void) {
  const ref = useRef<T>(null)
  const setupRef = useRef(setup)
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(ref.current!)
    mm.add('(prefers-reduced-motion: no-preference)', () => setupRef.current(ref.current!))
    return () => mm.revert()
  }, [])
  return ref
}
