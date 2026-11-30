import { mulberry32 } from '../../lib/rng'
import { tools } from './tools'
import { grainPattern, renderSurface } from './surfaces'
import { DOC_H, DOC_W } from './types'
import type { Pt, RenderCtx, Stroke, StrokeParams, SurfaceId } from './types'

const STORAGE_KEY = 'yf-atelier-v1'
const CHECKPOINT_EVERY = 12
const MAX_CHECKPOINTS = 4
const FLATTEN_AFTER = 360

type Xf = (x: number, y: number) => [number, number]

function symmetryTransforms(n: number, mirror: boolean): Xf[] {
  const cx = DOC_W / 2, cy = DOC_H / 2
  const out: Xf[] = []
  const count = Math.max(1, Math.round(n))
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2
    const c = Math.cos(a), s = Math.sin(a)
    out.push((x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c])
    if (mirror) out.push((x, y) => {
      const mx = 2 * cx - x
      return [cx + (mx - cx) * c - (y - cy) * s, cy + (mx - cx) * s + (y - cy) * c]
    })
  }
  return out
}

interface Active {
  stroke: Stroke
  rc: RenderCtx
  xfs: Xf[]
  states: any[]
  copies: Pt[][]
  sx: number
  sy: number
}

export interface EngineSnapshot {
  count: number
  canUndo: boolean
  canRedo: boolean
  history: { tool: string; color: string }[]
  surface: SurfaceId
  customSurface: string
  saved: 'ok' | 'flattened' | 'failed' | 'idle'
}

export class AtelierEngine {
  readonly surface: HTMLCanvasElement
  readonly paintCanvas: HTMLCanvasElement
  readonly live: HTMLCanvasElement
  private paint: CanvasRenderingContext2D
  private liveCtx: CanvasRenderingContext2D
  private strokes: Stroke[] = []
  private redoStack: Stroke[] = []
  private checkpoints = new Map<number, HTMLCanvasElement>()
  private baseline: HTMLCanvasElement | null = null
  private active: Active | null = null
  /** conclui já o que ainda está secando */
  private finishWet: (() => void) | null = null
  private raf = 0
  private listeners = new Set<() => void>()
  private saveTimer = 0
  /** true while the stored baseline image is still decoding: saving then would erase it */
  private loading = false
  private surfaceId: SurfaceId = 'canvas'
  private customSurface = '#d9dfe6'
  private saveState: EngineSnapshot['saved'] = 'idle'
  private snapshotCache: EngineSnapshot | null = null

  constructor(surface: HTMLCanvasElement, paint: HTMLCanvasElement, live: HTMLCanvasElement) {
    for (const c of [surface, paint, live]) {
      c.width = DOC_W
      c.height = DOC_H
    }
    this.surface = surface
    this.paintCanvas = paint
    this.live = live
    this.paint = paint.getContext('2d', { willReadFrequently: true })!
    this.liveCtx = live.getContext('2d')!
    this.load()
  }

  /* ----------------------------- state ----------------------------- */

  subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  private emit() {
    this.snapshotCache = null
    this.listeners.forEach((f) => f())
  }
  getSnapshot = (): EngineSnapshot => {
    if (!this.snapshotCache)
      this.snapshotCache = {
        count: this.strokes.length,
        canUndo: this.strokes.length > 0,
        canRedo: this.redoStack.length > 0,
        history: this.strokes.map((s) => ({ tool: s.tool, color: s.color })),
        surface: this.surfaceId,
        customSurface: this.customSurface,
        saved: this.saveState,
      }
    return this.snapshotCache
  }
  isEmpty() {
    return this.strokes.length === 0 && !this.baseline
  }

  setSurface(id: SurfaceId, custom?: string) {
    this.surfaceId = id
    if (custom) this.customSurface = custom
    renderSurface(this.surface, id, this.customSurface)
    this.surface.dataset.surface = id
    this.scheduleSave()
    this.emit()
  }

  /* ----------------------------- input ----------------------------- */

  begin(params: Omit<StrokeParams, 'seed'>, x: number, y: number, p: number) {
    if (this.active) this.end()
    this.dry()
    const tool = tools[params.tool]
    const seed = Math.random()
    const stroke: Stroke = { ...params, seed, pts: [] }
    const rc = this.makeCtx(stroke, false)
    if (tool.target === 'live') {
      this.liveCtx.clearRect(0, 0, DOC_W, DOC_H)
      this.live.style.opacity = String(params.opacity)
      this.live.style.mixBlendMode = tool.blend === 'multiply' ? 'multiply' : 'normal'
    }
    const xfs = symmetryTransforms(params.symmetry, params.mirror)
    this.active = { stroke, rc, xfs, states: xfs.map(() => tool.init?.(rc) ?? {}), copies: xfs.map(() => []), sx: x, sy: y }
    this.addPoint(x, y, p)
    if (tool.tick) this.loop()
  }

  move(x: number, y: number, p: number) {
    const a = this.active
    if (!a) return
    // light stabiliser; the smoothed point is what gets recorded, so replay is exact
    const k = a.stroke.pen ? 0.7 : 0.55
    a.sx += (x - a.sx) * k
    a.sy += (y - a.sy) * k
    this.addPoint(a.sx, a.sy, p)
  }

  end() {
    const a = this.active
    if (!a) return
    cancelAnimationFrame(this.raf)
    const tool = tools[a.stroke.tool]
    a.copies.forEach((pts, i) => tool.end?.(a.rc, a.states[i], pts))
    this.active = null
    const finish = () => {
      this.composite(a.stroke)
      this.commit(a.stroke)
    }
    const wet = tool.settle?.(a.rc, a.states[0])
    if (!wet) return finish()
    this.settle(wet, finish)
  }

  /** Anima o espalhamento; a pincelada só entra na pintura quando termina. */
  private settle(wet: (k: number) => void, finish: () => void) {
    const done = () => {
      cancelAnimationFrame(this.raf)
      this.finishWet = null
      wet(1)
      finish()
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return done()
    this.finishWet = done
    const start = performance.now()
    const step = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - start) / 800))
      if (k >= 1) return done()
      wet(1 - (1 - k) ** 2.4)
      this.raf = requestAnimationFrame(step)
    }
    this.raf = requestAnimationFrame(step)
  }

  private dry() {
    this.finishWet?.()
  }

  /** One-shot generative actions (topography) and clear. */
  apply(params: Omit<StrokeParams, 'seed'>) {
    this.dry()
    const stroke: Stroke = { ...params, seed: Math.random(), pts: [] }
    this.replay(stroke)
    this.commit(stroke)
  }

  private addPoint(x: number, y: number, p: number) {
    const a = this.active!
    const qx = Math.round(x * 10), qy = Math.round(y * 10), qp = Math.round(p * 255)
    const pts = a.stroke.pts
    const n = pts.length
    if (n >= 3 && Math.hypot(qx - pts[n - 3], qy - pts[n - 2]) < 10) return
    pts.push(qx, qy, qp)
    this.feed(a, tools[a.stroke.tool])
  }

  /** Sends the newest recorded point to every symmetric copy of the tool. */
  private feed(a: Active, tool = tools[a.stroke.tool]) {
    const pts = a.stroke.pts
    const n = pts.length
    const x = pts[n - 3] / 10, y = pts[n - 2] / 10, p = pts[n - 1] / 255
    a.xfs.forEach((xf, i) => {
      const [tx, ty] = xf(x, y)
      const copy = a.copies[i]
      const prev = copy[copy.length - 1]
      const pt: Pt = { x: tx, y: ty, p, v: prev ? Math.hypot(tx - prev.x, ty - prev.y) : 0 }
      copy.push(pt)
      if (tool.segment) tool.segment(a.rc, a.states[i], prev ?? pt, pt)
    })
  }

  private loop = () => {
    const a = this.active
    if (!a) return
    const tool = tools[a.stroke.tool]
    for (let s = 0; s < 3; s++) a.states.forEach((st) => tool.tick?.(a.rc, st))
    this.raf = requestAnimationFrame(this.loop)
  }

  /* ---------------------------- rendering --------------------------- */

  private makeCtx(params: StrokeParams, replay: boolean): RenderCtx {
    const tool = tools[params.tool]
    const g = tool.target === 'live' ? this.liveCtx : this.paint
    return {
      g,
      paint: this.paint,
      params,
      rng: mulberry32(Math.floor(params.seed * 4294967295)),
      grain: (threshold, gain, color) => grainPattern(g, this.surfaceId, color ?? params.color, threshold, gain),
      replay,
    }
  }

  private composite(stroke: Stroke) {
    const tool = tools[stroke.tool]
    if (tool.target !== 'live') return
    this.paint.save()
    this.paint.globalAlpha = stroke.opacity
    this.paint.globalCompositeOperation = tool.blend
    this.paint.drawImage(this.live, 0, 0)
    this.paint.restore()
    this.liveCtx.clearRect(0, 0, DOC_W, DOC_H)
  }

  private replay(stroke: Stroke) {
    const tool = tools[stroke.tool]
    const rc = this.makeCtx(stroke, true)
    if (tool.target === 'live') this.liveCtx.clearRect(0, 0, DOC_W, DOC_H)
    const xfs = symmetryTransforms(stroke.symmetry, stroke.mirror)
    const a: Active = { stroke: { ...stroke, pts: [] }, rc, xfs, states: xfs.map(() => tool.init?.(rc) ?? {}), copies: xfs.map(() => []), sx: 0, sy: 0 }
    for (let i = 0; i < stroke.pts.length; i += 3) {
      a.stroke.pts.push(stroke.pts[i], stroke.pts[i + 1], stroke.pts[i + 2])
      this.feed(a, tool)
      if (tool.tick) for (let s = 0; s < 3; s++) a.states.forEach((st) => tool.tick!(rc, st))
    }
    a.copies.forEach((pts, i) => tool.end?.(rc, a.states[i], pts))
    tool.settle?.(rc, a.states[0])?.(1)
    this.composite(stroke)
  }

  private rebuild() {
    let start = 0
    let cp: HTMLCanvasElement | null = null
    for (const [i, c] of this.checkpoints) if (i <= this.strokes.length && i > start) {
      start = i
      cp = c
    }
    this.paint.clearRect(0, 0, DOC_W, DOC_H)
    if (cp) this.paint.drawImage(cp, 0, 0)
    else if (this.baseline) this.paint.drawImage(this.baseline, 0, 0)
    for (let i = start; i < this.strokes.length; i++) this.replay(this.strokes[i])
    this.live.style.opacity = '1'
  }

  private commit(stroke: Stroke) {
    for (const k of [...this.checkpoints.keys()]) if (k > this.strokes.length) this.checkpoints.delete(k)
    this.strokes.push(stroke)
    this.redoStack = []
    if (this.strokes.length % CHECKPOINT_EVERY === 0) this.checkpoint()
    if (this.strokes.length > FLATTEN_AFTER) this.flatten()
    this.scheduleSave()
    this.emit()
  }

  private checkpoint() {
    const c = document.createElement('canvas')
    c.width = DOC_W
    c.height = DOC_H
    c.getContext('2d')!.drawImage(this.paintCanvas, 0, 0)
    this.checkpoints.set(this.strokes.length, c)
    while (this.checkpoints.size > MAX_CHECKPOINTS) this.checkpoints.delete(Math.min(...this.checkpoints.keys()))
  }

  /** Bakes all strokes into the baseline image (keeps memory and replay time bounded). */
  private flatten() {
    const c = document.createElement('canvas')
    c.width = DOC_W
    c.height = DOC_H
    c.getContext('2d')!.drawImage(this.paintCanvas, 0, 0)
    this.baseline = c
    this.strokes = []
    this.redoStack = []
    this.checkpoints.clear()
  }

  /* ----------------------------- history ---------------------------- */

  undo() {
    this.dry()
    const s = this.strokes.pop()
    if (!s) return
    this.redoStack.push(s)
    this.rebuild()
    this.scheduleSave()
    this.emit()
  }

  redo() {
    this.dry()
    const s = this.redoStack.pop()
    if (!s) return
    this.strokes.push(s)
    this.replay(s)
    this.scheduleSave()
    this.emit()
  }

  /** Step back to the state after `count` strokes (history panel). */
  revertTo(count: number) {
    this.dry()
    while (this.strokes.length > count) this.redoStack.push(this.strokes.pop()!)
    while (this.strokes.length < count && this.redoStack.length) this.strokes.push(this.redoStack.pop()!)
    this.rebuild()
    this.scheduleSave()
    this.emit()
  }

  /* ---------------------------- output ------------------------------ */

  /** The painting composed on its surface (transparent surface stays transparent). */
  compose(): HTMLCanvasElement {
    this.dry()
    const c = document.createElement('canvas')
    c.width = DOC_W
    c.height = DOC_H
    const g = c.getContext('2d')!
    g.drawImage(this.surface, 0, 0)
    g.drawImage(this.paintCanvas, 0, 0)
    return c
  }

  exportPNG(): Promise<Blob | null> {
    return new Promise((res) => this.compose().toBlob(res, 'image/png'))
  }

  /* --------------------------- persistence -------------------------- */

  private scheduleSave() {
    clearTimeout(this.saveTimer)
    this.saveTimer = window.setTimeout(() => this.save(), 700)
  }

  private save() {
    if (this.loading) return
    const base = { v: 1, surface: this.surfaceId, custom: this.customSurface }
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...base, baseline: this.baseline?.toDataURL('image/webp', 0.92) ?? null, strokes: this.strokes }),
      )
      this.saveState = 'ok'
    } catch {
      // too large for local storage: keep the picture, drop the step history
      try {
        this.flatten()
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...base, baseline: this.baseline!.toDataURL('image/webp', 0.85), strokes: [] }))
        this.saveState = 'flattened'
      } catch {
        this.saveState = 'failed'
      }
    }
    this.emit()
  }

  private load() {
    let data: any = null
    try {
      data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    } catch {
      data = null
    }
    this.surfaceId = data?.surface ?? 'canvas'
    this.customSurface = data?.custom ?? this.customSurface
    renderSurface(this.surface, this.surfaceId, this.customSurface)
    this.surface.dataset.surface = this.surfaceId
    if (!data) return
    this.strokes = Array.isArray(data.strokes) ? data.strokes : []
    if (data.baseline) {
      const img = new Image()
      this.loading = true
      img.onerror = () => (this.loading = false)
      img.onload = () => {
        this.loading = false
        const c = document.createElement('canvas')
        c.width = DOC_W
        c.height = DOC_H
        c.getContext('2d')!.drawImage(img, 0, 0)
        this.baseline = c
        this.rebuild()
        this.emit()
      }
      img.src = data.baseline
    } else {
      this.rebuild()
    }
  }

  /** Grava agora, sem esperar o intervalo (ao sair da página). */
  flush() {
    this.dry()
    clearTimeout(this.saveTimer)
    this.save()
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    clearTimeout(this.saveTimer)
    if (this.saveState !== 'failed') this.save()
    this.listeners.clear()
  }
}
