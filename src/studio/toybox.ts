/**
 * Um só renderizador 3D para todas as maquetes das seções: cada uma é desenhada nele e copiada
 * para o seu próprio canvas. Só trabalha o que está visível.
 */
import type { WebGLRenderer } from 'three'
import { prefersReducedMotion } from '../motion/prefs'
import { createRenderer } from './light'
import { models, type ModelId } from './toys'
import type { Model } from './toys/kit'

export type { ModelId }

export interface ToyView {
  signal: (name: string, value: number) => void
  /** inclinação pelo ponteiro, de -0.5 a 0.5 */
  tilt: (x: number, y: number) => void
  /** falso quando está coberta por outra coisa */
  setActive: (active: boolean) => void
  destroy: () => void
}

interface View {
  canvas: HTMLCanvasElement
  g: CanvasRenderingContext2D
  model: Model
  visible: boolean
  active: boolean
  dirty: boolean
  aim: [number, number]
  now: [number, number]
  /** os shaders já compilaram (em paralelo, sem travar a página) */
  ready: boolean
}

let renderer: WebGLRenderer | null = null
const views = new Set<View>()
const calm = prefersReducedMotion()
let frame = 0
let last = 0
let clock = 0

function size(view: View) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
  const { clientWidth, clientHeight } = view.canvas
  const fit = Math.min(dpr, 1600 / Math.max(clientWidth, clientHeight, 1))
  const w = Math.round(clientWidth * fit)
  const h = Math.round(clientHeight * fit)
  if (!w || !h || (view.canvas.width === w && view.canvas.height === h)) return
  view.canvas.width = w
  view.canvas.height = h
  view.model.camera.aspect = w / h
  view.model.camera.updateProjectionMatrix()
  view.dirty = true
  wake()
}

function draw(view: View) {
  const r = renderer!
  const { width: w, height: h } = view.canvas
  if (!w || !h || !view.ready) return
  const buffer = r.domElement
  // o buffer comum só cresce; cada maquete usa um canto dele
  if (buffer.width < w || buffer.height < h) r.setSize(Math.max(buffer.width, w), Math.max(buffer.height, h), false)
  r.setViewport(0, 0, w, h)
  r.setScissor(0, 0, w, h)
  r.setScissorTest(true)
  r.render(view.model.scene, view.model.camera)
  view.g.clearRect(0, 0, w, h)
  view.g.drawImage(buffer, 0, buffer.height - h, w, h, 0, 0, w, h)
  view.dirty = false
}

function loop(now: number) {
  frame = 0
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
  last = now
  clock += dt
  let busy = false
  for (const view of views) {
    if (!view.visible || !view.active || document.hidden) continue
    const [ax, ay] = view.aim
    view.now[0] += (ax - view.now[0]) * Math.min(1, dt * 6)
    view.now[1] += (ay - view.now[1]) * Math.min(1, dt * 6)
    view.model.root.rotation.set(view.now[1] * 0.28, view.now[0] * 0.8, 0)
    if (!calm) {
      view.model.tick?.(clock, dt)
      busy = true
    } else if (view.dirty) view.model.tick?.(0, 0)
    if (!calm || view.dirty) draw(view)
  }
  if (busy) frame = requestAnimationFrame(loop)
  else last = 0
}

function wake() {
  frame ||= requestAnimationFrame(loop)
}

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => !document.hidden && wake())

export function mountToy(canvas: HTMLCanvasElement, id: ModelId): ToyView {
  renderer ??= createRenderer()
  renderer.setPixelRatio(1)
  const model = models[id]()
  const view: View = { canvas, g: canvas.getContext('2d')!, model, visible: false, active: true, dirty: true, aim: [0, 0], now: [0, 0], ready: false }
  views.add(view)
  // compilar no primeiro desenho travava a página por até 1 s; assim compila em paralelo
  const compiled = () => {
    view.ready = true
    view.dirty = true
    wake()
  }
  renderer.compileAsync(model.scene, model.camera).then(compiled, compiled)
  const resize = new ResizeObserver(() => size(view))
  resize.observe(canvas)
  const watch = new IntersectionObserver(
    (entries) => {
      view.visible = entries[entries.length - 1].isIntersecting
      if (view.visible) {
        view.dirty = true
        wake()
      }
    },
    { rootMargin: '80px' },
  )
  watch.observe(canvas)
  size(view)

  return {
    signal(name, value) {
      model.signal?.(name, value)
      view.dirty = true
      wake()
    },
    tilt(x, y) {
      if (calm) return
      view.aim = [x, y]
      wake()
    },
    setActive(active) {
      if (view.active === active) return
      view.active = active
      view.dirty = true
      wake()
    },
    destroy() {
      resize.disconnect()
      watch.disconnect()
      views.delete(view)
    },
  }
}
