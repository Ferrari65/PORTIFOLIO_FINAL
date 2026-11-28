import { createNoise2D, fbm } from '../../lib/noise'
import { hexToRgb } from '../../lib/color'
import { mulberry32 } from '../../lib/rng'
import type { SurfaceId } from './types'

export const TILE = 512

export interface SurfaceDef {
  id: SurfaceId
  label: string
  base: string
  /** how much the tooth shows in the ground itself */
  relief: number
  dark?: boolean
}

export const surfaces: SurfaceDef[] = [
  { id: 'paper', label: 'White paper', base: '#f6f5f0', relief: 0.05 },
  { id: 'aged', label: 'Aged paper', base: '#e7dabb', relief: 0.07 },
  { id: 'cold-press', label: 'Watercolour paper', base: '#f3f1ea', relief: 0.12 },
  { id: 'canvas', label: 'Primed canvas', base: '#ebe6da', relief: 0.14 },
  { id: 'dark', label: 'Dark ground', base: '#1b222b', relief: 0.06, dark: true },
  { id: 'transparent', label: 'Transparent', base: '#ffffff', relief: 0 },
  { id: 'custom', label: 'Your colour', base: '#d9dfe6', relief: 0.06 },
]

const toothCache = new Map<SurfaceId, Uint8ClampedArray>()

/**
 * The tooth: a tileable 512² height map (0..255) of the surface's grain.
 * Grainy tools only deposit pigment on its peaks.
 */
export function getTooth(id: SurfaceId): Uint8ClampedArray {
  const key = id === 'custom' || id === 'transparent' || id === 'dark' ? 'paper' : id
  const hit = toothCache.get(key)
  if (hit) return hit
  const out = new Uint8ClampedArray(TILE * TILE)
  const n1 = 11
  const n2 = 23
  const rng = mulberry32(5)
  // tileable value noise in [-1, 1]: the lattice wraps every `TILE * f` cells
  const torus = (seed: number, x: number, y: number, f: number) => {
    const cells = Math.round(TILE * f)
    const u = (x / TILE) * cells, v = (y / TILE) * cells
    const i = Math.floor(u), j = Math.floor(v)
    const at = (a: number, b: number) => {
      let h = Math.imul((a % cells) + seed * 7919, 374761393) ^ Math.imul((b % cells) + seed, 668265263)
      h = Math.imul(h ^ (h >>> 13), 1274126177)
      return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1
    }
    const sx = (u - i) * (u - i) * (3 - 2 * (u - i)), sy = (v - j) * (v - j) * (3 - 2 * (v - j))
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * sx
    const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx
    return top + (bottom - top) * sy
  }
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      let h = 0
      if (key === 'canvas') {
        // plain weave: threads alternate over / under
        const wx = Math.sin((x / TILE) * Math.PI * 2 * 96)
        const wy = Math.sin((y / TILE) * Math.PI * 2 * 96)
        const over = (Math.floor((x / TILE) * 96) + Math.floor((y / TILE) * 96)) % 2 === 0
        h = 0.5 + 0.32 * (over ? Math.abs(wx) : Math.abs(wy)) + 0.18 * torus(n1, x, y, 0.35)
      } else if (key === 'cold-press') {
        h = 0.5 + 0.38 * torus(n1, x, y, 0.06) + 0.22 * torus(n2, x, y, 0.22)
      } else if (key === 'aged') {
        h = 0.5 + 0.3 * torus(n1, x, y, 0.3) + 0.2 * torus(n2, x, y, 0.9)
      } else {
        h = 0.5 + 0.28 * torus(n1, x, y, 0.45) + 0.22 * (rng() - 0.5)
      }
      out[y * TILE + x] = Math.max(0, Math.min(255, h * 255))
    }
  }
  toothCache.set(key, out)
  return out
}

/** Renders the ground of the painting at document size. */
export function renderSurface(target: HTMLCanvasElement, id: SurfaceId, customBase?: string) {
  const ctx = target.getContext('2d')!
  const W = target.width, H = target.height
  ctx.clearRect(0, 0, W, H)
  if (id === 'transparent') return
  const def = surfaces.find((s) => s.id === id)!
  const base = hexToRgb(id === 'custom' && customBase ? customBase : def.base)
  const tooth = getTooth(id)

  // one shaded tile, repeated
  const tile = document.createElement('canvas')
  tile.width = tile.height = TILE
  const tctx = tile.getContext('2d')!
  const img = tctx.createImageData(TILE, TILE)
  for (let i = 0; i < TILE * TILE; i++) {
    // fake emboss: compare with the neighbour up-left
    const x = i % TILE, y = (i / TILE) | 0
    const j = ((y + TILE - 1) % TILE) * TILE + ((x + TILE - 1) % TILE)
    const light = (tooth[i] - tooth[j]) / 255
    const k = 1 + def.relief * (tooth[i] / 255 - 0.5) + light * def.relief * 1.6
    img.data[i * 4] = base[0] * k
    img.data[i * 4 + 1] = base[1] * k
    img.data[i * 4 + 2] = base[2] * k
    img.data[i * 4 + 3] = 255
  }
  tctx.putImageData(img, 0, 0)
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')!
  ctx.fillRect(0, 0, W, H)

  if (id === 'aged') {
    // foxing, tide marks and a darker rim: drawn at low res and stretched
    const s = document.createElement('canvas')
    s.width = 200
    s.height = 130
    const sc = s.getContext('2d')!
    const sd = sc.createImageData(200, 130)
    const n = createNoise2D(77)
    for (let y = 0; y < 130; y++)
      for (let x = 0; x < 200; x++) {
        const v = fbm(n, x * 0.025, y * 0.025, 4)
        const edge = Math.max(Math.abs(x / 200 - 0.5), Math.abs(y / 130 - 0.5)) * 2
        const a = Math.max(0, v * 0.35 + Math.pow(edge, 4) * 0.45)
        const i = (y * 200 + x) * 4
        sd.data[i] = 150
        sd.data[i + 1] = 108
        sd.data[i + 2] = 50
        sd.data[i + 3] = a * 120
      }
    sc.putImageData(sd, 0, 0)
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(s, 0, 0, W, H)
    const rng = mulberry32(9)
    for (let i = 0; i < 46; i++) {
      const x = rng() * W, y = rng() * H, r = 2 + rng() * 9
      ctx.fillStyle = `rgba(140, 90, 40, ${0.08 + rng() * 0.18})`
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}

const grainCache = new Map<string, CanvasPattern>()

/** A tile of `color` whose alpha follows the tooth above `threshold`. */
export function grainPattern(ctx: CanvasRenderingContext2D, surface: SurfaceId, color: string, threshold: number, gain: number) {
  const key = `${surface}|${color}|${threshold.toFixed(2)}|${gain.toFixed(2)}`
  const hit = grainCache.get(key)
  if (hit) return hit
  if (grainCache.size > 24) grainCache.clear()
  const tooth = getTooth(surface)
  const [r, g, b] = hexToRgb(color)
  const tile = document.createElement('canvas')
  tile.width = tile.height = TILE
  const tctx = tile.getContext('2d')!
  const img = tctx.createImageData(TILE, TILE)
  const t0 = threshold * 255
  for (let i = 0; i < TILE * TILE; i++) {
    const a = Math.max(0, Math.min(1, ((tooth[i] - t0) / 255) * gain))
    img.data[i * 4] = r
    img.data[i * 4 + 1] = g
    img.data[i * 4 + 2] = b
    img.data[i * 4 + 3] = a * 255
  }
  tctx.putImageData(img, 0, 0)
  const pat = ctx.createPattern(tile, 'repeat')!
  grainCache.set(key, pat)
  return pat
}
