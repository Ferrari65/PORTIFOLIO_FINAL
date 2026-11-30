export const DOC_W = 2000
export const DOC_H = 1300

export type PaintTool =
  | 'brush'
  | 'oil'
  | 'watercolor'
  | 'pencil'
  | 'graphite'
  | 'charcoal'
  | 'marker'
  | 'spray'
  | 'eraser'
export type GenerativeTool = 'flow' | 'branch' | 'contours'
export type ToolId = PaintTool | GenerativeTool | 'clear'

export type SurfaceId = 'paper' | 'aged' | 'cold-press' | 'canvas' | 'dark' | 'transparent' | 'custom'

export interface StrokeParams {
  tool: ToolId
  color: string
  /** diameter in document pixels */
  size: number
  /** 0..1, applied when the stroke is laid down */
  opacity: number
  /** 0..1, pigment load / flow / density, meaning depends on the tool */
  intensity: number
  /** rotational copies around the centre (1 = none) */
  symmetry: number
  mirror: boolean
  seed: number
  /** true when the input device reported real pressure */
  pen: boolean
}

export interface Stroke extends StrokeParams {
  /** flat list: x, y, pressure(0..255) — in document pixels */
  pts: number[]
}

export interface Pt {
  x: number
  y: number
  /** 0..1 */
  p: number
  /** distance travelled since previous point, a deterministic speed proxy */
  v: number
}

export interface RenderCtx {
  /** where the tool draws: the live layer or the paint layer */
  g: CanvasRenderingContext2D
  /** the accumulated painting (for sampling) */
  paint: CanvasRenderingContext2D
  params: StrokeParams
  rng: () => number
  /** returns a pattern of the stroke colour masked by the surface tooth */
  grain: (threshold: number, gain: number, color?: string) => CanvasPattern
  /** whether the stroke is being replayed (no animation) */
  replay: boolean
}

export interface ToolDef {
  id: ToolId
  label: string
  key: string
  hint: string
  /** live: drawn to a scratch layer, composited at the end. direct: drawn onto the painting. */
  target: 'live' | 'direct'
  blend: GlobalCompositeOperation
  init?: (rc: RenderCtx) => any
  segment?: (rc: RenderCtx, st: any, a: Pt, b: Pt) => void
  /** for animated generative tools: advance one frame */
  tick?: (rc: RenderCtx, st: any) => boolean
  end?: (rc: RenderCtx, st: any, pts: Pt[]) => void
  /** o que ainda acontece depois de soltar: devolve como desenhar o ponto k (0 a 1) */
  settle?: (rc: RenderCtx, st: any) => ((k: number) => void) | null
}
