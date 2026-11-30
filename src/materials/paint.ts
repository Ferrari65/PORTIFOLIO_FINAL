/**
 * Tinta com volume. A forma é desenhada como um mapa de espessura e depois iluminada
 * pela esquerda; é daí que vêm o relevo, as cerdas e o brilho.
 */
import { createNoise2D, fbm } from '../lib/noise'
import { mulberry32 } from '../lib/rng'
import { hexToRgb } from '../lib/color'
import { makeCanvas } from './texture'

function boxBlur(src: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  const pass = (a: Float32Array, b: Float32Array, len: number, lines: number, step: number, lineStep: number) => {
    for (let l = 0; l < lines; l++) {
      const o = l * lineStep
      let sum = 0
      for (let i = -r; i <= r; i++) sum += a[o + Math.min(len - 1, Math.max(0, i)) * step]
      for (let i = 0; i < len; i++) {
        b[o + i * step] = sum / (2 * r + 1)
        sum += a[o + Math.min(len - 1, i + r + 1) * step] - a[o + Math.max(0, i - r) * step]
      }
    }
  }
  pass(src, tmp, w, h, 1, w)
  pass(tmp, out, h, w, w, 1)
  return out
}

/** Desenhe a espessura (alfa branco) em `mask`; devolve a tinta iluminada. */
export function impasto(w: number, h: number, color: string, mask: (g: CanvasRenderingContext2D) => void, relief = 5) {
  const src = makeCanvas(w, h)
  const sg = src.getContext('2d', { willReadFrequently: true })!
  mask(sg)
  const W = src.width
  const H = src.height
  const data = sg.getImageData(0, 0, W, H).data
  let height: Float32Array = new Float32Array(W * H)
  for (let i = 0; i < height.length; i++) height[i] = data[i * 4 + 3] / 255
  height = boxBlur(height, W, H, 1)
  const body = boxBlur(height, W, H, Math.max(2, Math.round(relief * 0.8)))

  const [r, g, b] = hexToRgb(color)
  const out = makeCanvas(W, H)
  const og = out.getContext('2d')!
  const img = og.createImageData(W, H)
  const L = [-0.55, -0.62, 0.56]
  const at = (x: number, y: number) => {
    const i = Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))
    return height[i] * 0.55 + body[i] * 0.9
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const t = height[i]
      if (t < 0.02) continue
      let nx = (at(x - 1, y) - at(x + 1, y)) * relief
      let ny = (at(x, y - 1) - at(x, y + 1)) * relief
      let nz = 1
      const len = Math.hypot(nx, ny, nz)
      nx /= len
      ny /= len
      nz /= len
      const diffuse = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2])
      const half = Math.max(0, nx * -0.31 + ny * -0.35 + nz * 0.883)
      const spec = Math.pow(half, 34) * 70 * Math.min(1, t * 2)
      const k = 0.56 + diffuse * 0.8
      img.data[i * 4] = r * k + spec
      img.data[i * 4 + 1] = g * k + spec
      img.data[i * 4 + 2] = b * k + spec
      img.data[i * 4 + 3] = 255 * Math.min(1, t * 3.2)
    }
  }
  og.putImageData(img, 0, 0)
  return out
}

export type Bezier = [number, number, number, number, number, number, number, number]

/** Pincelada de cerdas ao longo de uma curva de Bézier cúbica. */
export function bristleStroke(g: CanvasRenderingContext2D, c: Bezier, width: number, seed: number) {
  const rng = mulberry32(seed)
  const n = createNoise2D(seed)
  const at = (t: number, k: 0 | 1) => {
    const u = 1 - t
    return u * u * u * c[k] + 3 * u * u * t * c[2 + k] + 3 * u * t * t * c[4 + k] + t * t * t * c[6 + k]
  }
  const count = Math.max(14, Math.round(width / 1.25))
  g.lineCap = 'round'
  // o corpo da pincelada: sem ele as cerdas parecem fios soltos
  g.strokeStyle = 'rgba(255,255,255,0.36)'
  for (const [off, w, end] of [[0, 0.52, 0.84], [-0.2, 0.36, 0.74], [0.22, 0.34, 0.78]]) {
    g.lineWidth = width * w
    g.beginPath()
    for (let s = 0; s <= 60; s++) {
      const t = 0.04 + ((end - 0.04) * s) / 60
      const dx = at(Math.min(1, t + 0.01), 0) - at(Math.max(0, t - 0.01), 0)
      const dy = at(Math.min(1, t + 0.01), 1) - at(Math.max(0, t - 0.01), 1)
      const len = Math.hypot(dx, dy) || 1
      const x = at(t, 0) - (dy / len) * off * width
      const y = at(t, 1) + (dx / len) * off * width
      if (s) g.lineTo(x, y)
      else g.moveTo(x, y)
    }
    g.stroke()
  }
  for (let b = 0; b < count; b++) {
    const off = b / (count - 1) - 0.5
    const edge = Math.abs(off) * 2
    const from = rng() * 0.05 + edge * edge * 0.05
    const to = 1 - rng() * 0.08 - edge * edge * rng() * 0.2
    g.lineWidth = (width / count) * (1.1 + rng() * 1.5)
    g.strokeStyle = `rgba(255,255,255,${0.12 + rng() * 0.5})`
    let drawing = false
    g.beginPath()
    for (let s = 0; s <= 90; s++) {
      const t = from + ((to - from) * s) / 90
      const dx = at(Math.min(1, t + 0.01), 0) - at(Math.max(0, t - 0.01), 0)
      const dy = at(Math.min(1, t + 0.01), 1) - at(Math.max(0, t - 0.01), 1)
      const len = Math.hypot(dx, dy) || 1
      const spread = off * width * (0.82 + 0.18 * Math.sin(t * Math.PI)) + n(t * 5, b * 0.4) * width * 0.035
      const x = at(t, 0) - (dy / len) * spread
      const y = at(t, 1) + (dx / len) * spread
      // tinta acabando: falhas secas, mais frequentes no fim e nas bordas
      const dry = n(t * 3.5, b * 0.9) < -1.05 + t * t * t * 0.95 + edge * edge * 0.25
      if (dry) drawing = false
      else if (!drawing) {
        g.moveTo(x, y)
        drawing = true
      } else g.lineTo(x, y)
    }
    g.stroke()
  }
}

/** Porção de tinta recém-saída do tubo. */
export function dab(g: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number) {
  const rng = mulberry32(seed)
  for (let i = 0; i < 22; i++) {
    const a = rng() * Math.PI * 2
    const d = rng() * r * 0.55
    g.fillStyle = `rgba(255,255,255,${0.12 + rng() * 0.2})`
    g.beginPath()
    g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, r * (0.3 + rng() * 0.35), r * (0.22 + rng() * 0.25), rng() * 3, 0, Math.PI * 2)
    g.fill()
  }
}

/** Mancha aquosa: translúcida, com acúmulo de pigmento na borda, granulação e respingos. */
export function wash(size: number, color: string, seed: number) {
  const c = makeCanvas(size, size)
  const full = c.getContext('2d')!
  const small = makeCanvas(Math.min(c.width, 300), Math.min(c.width, 300))
  const g = small.getContext('2d')!
  const S = small.width
  const img = g.createImageData(S, S)
  const n = createNoise2D(seed)
  const [r, gg, b] = hexToRgb(color)
  const smooth = (a: number, z: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (z - a)))
    return t * t * (3 - 2 * t)
  }
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S - 0.5
      const v = y / S - 0.5
      const wx = u + fbm(n, u * 5 + 7, v * 5, 4) * 0.09
      const wy = v + fbm(n, u * 5, v * 5 + 13, 4) * 0.09
      const ang = Math.atan2(wy, wx)
      const radius = 0.34 * (1 + 0.24 * fbm(n, Math.cos(ang) * 1.4, Math.sin(ang) * 1.4, 3) + 0.07 * n(Math.cos(ang) * 6, Math.sin(ang) * 6))
      const d = Math.hypot(wx, wy) / radius
      if (d > 1.04) continue
      const inside = 1 - smooth(0.985, 1.015, d)
      const rim = smooth(0.86, 0.99, d) * 0.3
      const pool = fbm(n, u * 4.2 + 3, v * 4.2 + 9, 4)
      const grain = n(x * 0.45, y * 0.45)
      const alpha = Math.max(0, Math.min(0.94, 0.46 + rim + pool * 0.42 + grain * 0.07)) * inside
      const i = (y * S + x) * 4
      img.data[i] = r - pool * 24
      img.data[i + 1] = gg - pool * 24
      img.data[i + 2] = b - pool * 14
      img.data[i + 3] = alpha * 255
    }
  }
  g.putImageData(img, 0, 0)
  const L = c.width
  full.drawImage(small, 0, 0, L, L)
  const rng = mulberry32(seed + 1)
  full.fillStyle = color
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2
    const d = L * (0.37 + rng() * rng() * 0.12)
    full.globalAlpha = 0.45 + rng() * 0.4
    full.beginPath()
    full.arc(L / 2 + Math.cos(a) * d, L / 2 + Math.sin(a) * d, L * (0.0015 + rng() ** 4 * 0.012), 0, Math.PI * 2)
    full.fill()
  }
  full.globalAlpha = 1
  return c
}
