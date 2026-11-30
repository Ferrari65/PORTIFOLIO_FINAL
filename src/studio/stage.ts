/** A cena 3D em uso, para os botões sobre ela, e os desenhos dos instrumentos que ela gera. */
import { useSyncExternalStore } from 'react'
import type { RackToolId } from './layout'
import type { EaselScene } from './scene'

export interface ToolSprite {
  image: HTMLCanvasElement
  /** altura do instrumento e do enquadramento, em unidades da cena */
  height: number
  frameHeight: number
}

let scene: EaselScene | null = null
let version = 0
const cache = new Map<string, ToolSprite>()
const listeners = new Set<() => void>()

export const stage = {
  get scene() {
    return scene
  },
  set(next: EaselScene | null) {
    scene = next
    cache.clear()
    version++
    listeners.forEach((fn) => fn())
  },
}

/** Desenho 3D do instrumento na cor pedida; `null` enquanto não houver cena. */
export function toolSprite(id: RackToolId, color: string): ToolSprite | null {
  if (!scene) return null
  const key = `${id}${color}`
  let sprite = cache.get(key)
  if (!sprite) {
    sprite = scene.sprite(id, color)
    cache.set(key, sprite)
    if (cache.size > 24) cache.delete(cache.keys().next().value!)
  }
  return sprite
}

if (import.meta.env.DEV && typeof window !== 'undefined') Object.assign(window, { __stage: stage })

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

/** Muda quando a cena fica pronta: quem usa sprites redesenha. */
export const useStageVersion = () => useSyncExternalStore(subscribe, () => version)
