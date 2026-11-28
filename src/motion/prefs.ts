import { useSyncExternalStore } from 'react'

const rmQuery = '(prefers-reduced-motion: reduce)'
const fineQuery = '(hover: hover) and (pointer: fine)'

function subscribe(q: string) {
  return (cb: () => void) => {
    const m = window.matchMedia(q)
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }
}

const subRM = subscribe(rmQuery)
const subFine = subscribe(fineQuery)

export const prefersReducedMotion = () => window.matchMedia(rmQuery).matches
export const hasFinePointer = () => window.matchMedia(fineQuery).matches

export function useReducedMotion() {
  return useSyncExternalStore(subRM, prefersReducedMotion, () => false)
}

export function useFinePointer() {
  return useSyncExternalStore(subFine, hasFinePointer, () => false)
}
