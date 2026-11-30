/**
 * The instruments. Each one is a small renderer with its own physics:
 * how it deposits pigment, how it reacts to speed and pressure, how its edge behaves.
 */
import { gaussian } from '../../lib/rng'
import { hexToRgb, mixPigments, shade } from '../../lib/color'
import { createNoise2D } from '../../lib/noise'
import { bleed } from './bleed'
import type { Pt, RenderCtx, ToolDef, ToolId } from './types'
import { DOC_H, DOC_W } from './types'

const TAU = Math.PI * 2

/** Width response: pens use real pressure, mice use speed (fast = thinner). */
function widthFactor(rc: RenderCtx, pt: Pt, speedK = 0.012, floor = 0.35) {
  if (rc.params.pen) return 0.18 + 0.82 * pt.p
  return Math.max(floor, 1 - pt.v * speedK)
}

/** Quanto de tinta sai: com caneta, cresce com a pressão. */
const ink = (rc: RenderCtx, pt: Pt) => (rc.params.pen ? 0.25 + 1.5 * pt.p : 1)

/** A soft round tip rendered once per stroke in the stroke colour. */
function makeTip(color: string, hardness: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const [r, gg, b] = hexToRgb(color)
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, `rgba(${r},${gg},${b},1)`)
  grad.addColorStop(Math.min(0.98, hardness), `rgba(${r},${gg},${b},0.9)`)
  grad.addColorStop(1, `rgba(${r},${gg},${b},0)`)
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return c
}

function walk(a: Pt, b: Pt, spacing: number, fn: (x: number, y: number, t: number) => void) {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  const n = Math.max(1, Math.ceil(d / Math.max(0.5, spacing)))
  for (let i = 1; i <= n; i++) {
    const t = i / n
    fn(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, t)
  }
}

function blob(g: CanvasRenderingContext2D, x: number, y: number, r: number, rng: () => number, wobble: number) {
  const n = 14
  const phase = rng() * TAU
  g.beginPath()
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU
    const k = 1 + wobble * (Math.sin(a * 3 + phase) * 0.5 + (rng() - 0.5))
    const px = x + Math.cos(a) * r * k
    const py = y + Math.sin(a) * r * k
    if (i === 0) g.moveTo(px, py)
    else g.lineTo(px, py)
  }
  g.closePath()
  g.fill()
}

/* ------------------------------------------------------------------ */

const brush: ToolDef = {
  id: 'brush',
  label: 'Round brush',
  key: 'b',
  hint: 'Sable round. Swells with pressure, thins with speed.',
  target: 'live',
  blend: 'source-over',
  init: (rc) => ({ tip: makeTip(rc.params.color, 0.55), streak: shade(rc.params.color, -0.22) }),
  segment(rc, st, a, b) {
    const { g, params } = rc
    const r = (params.size / 2) * widthFactor(rc, b, 0.008, 0.55)
    const alpha = 0.22 + params.intensity * 0.55
    walk(a, b, r * 0.16, (x, y) => {
      const rr = r * (1 + (rc.rng() - 0.5) * 0.05)
      g.globalAlpha = Math.min(1, alpha * ink(rc, b))
      g.drawImage(st.tip, x - rr, y - rr, rr * 2, rr * 2)
    })
    // a few bristle streaks inside the body of the stroke
    const dx = b.x - a.x, dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len, ny = dx / len
    g.strokeStyle = st.streak
    g.lineWidth = Math.max(0.6, r * 0.06)
    g.globalAlpha = 0.12 * params.intensity
    for (let i = -2; i <= 2; i++) {
      const o = (i / 2.6) * r
      g.beginPath()
      g.moveTo(a.x + nx * o, a.y + ny * o)
      g.lineTo(b.x + nx * o, b.y + ny * o)
      g.stroke()
    }
    g.globalAlpha = 1
  },
}

const oil: ToolDef = {
  id: 'oil',
  label: 'Oil brush',
  key: 'o',
  hint: 'Flat hog bristles. Drags and picks up wet paint, runs dry along the stroke.',
  target: 'direct',
  blend: 'source-over',
  init(rc) {
    const n = Math.max(7, Math.min(42, Math.round(rc.params.size / 3)))
    const bristles = Array.from({ length: n }, (_, i) => ({
      o: (i / (n - 1)) * 2 - 1 + (rc.rng() - 0.5) * 0.08,
      w: 0.7 + rc.rng() * 0.9,
      tone: (rc.rng() - 0.5) * 0.34,
      px: NaN,
      py: NaN,
    }))
    return { bristles, color: rc.params.color, load: 1, dist: 0, n: 0 }
  },
  segment(rc, st, a, b) {
    const { g, params, paint } = rc
    const dx = b.x - a.x, dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (len < 0.5) return
    const nx = -dy / len, ny = dx / len
    const half = (params.size / 2) * widthFactor(rc, b, 0.006, 0.6)
    st.dist += len
    st.n++
    // pick up whatever wet paint is under the brush
    if (st.n % 4 === 0) {
      const px = Math.round(b.x), py = Math.round(b.y)
      if (px >= 0 && py >= 0 && px < DOC_W && py < DOC_H) {
        const d = paint.getImageData(px, py, 1, 1).data
        if (d[3] > 40) {
          const under = `#${[d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`
          st.color = mixPigments(st.color, under, 0.14 * (1 - params.intensity * 0.5))
        }
      }
    }
    st.load = Math.max(0, 1 - st.dist / (params.size * (14 + params.intensity * 60)))
    const dryness = st.load < 0.4 ? (0.4 - st.load) / 0.4 : 0
    g.lineCap = 'butt'
    for (const br of st.bristles) {
      const x = b.x + nx * br.o * half
      const y = b.y + ny * br.o * half
      if (!Number.isNaN(br.px) && rc.rng() > dryness * 0.92) {
        g.globalAlpha = params.opacity * (0.55 + 0.45 * st.load)
        g.strokeStyle = shade(st.color, br.tone)
        g.lineWidth = Math.max(0.8, (half * 2 * br.w) / st.bristles.length * 1.5)
        g.beginPath()
        g.moveTo(br.px, br.py)
        g.lineTo(x, y)
        g.stroke()
        // impasto: each bristle leaves a lit ridge on one side and a shadowed groove on the other
        const body = g.lineWidth
        // light comes from the upper left, whatever the stroke direction
        const side = nx * -0.6 + ny * -0.8 >= 0 ? 1 : -1
        for (const [offset, tone, alpha] of [[0.28, 0.42, 0.5], [-0.3, -0.38, 0.4]]) {
          const ox = nx * side * body * offset, oy = ny * side * body * offset
          g.globalAlpha = alpha * (0.3 + 0.7 * st.load) * params.opacity
          g.strokeStyle = shade(st.color, tone)
          g.lineWidth = Math.max(0.6, body * 0.28)
          g.beginPath()
          g.moveTo(br.px + ox, br.py + oy)
          g.lineTo(x + ox, y + oy)
          g.stroke()
        }
      }
      br.px = x
      br.py = y
    }
    g.globalAlpha = 1
  },
}

const watercolor: ToolDef = {
  id: 'watercolor',
  label: 'Watercolour',
  key: 'w',
  hint: 'Transparent washes that pool at the edges and granulate on rough paper.',
  target: 'live',
  blend: 'multiply',
  init: () => ({ minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, k: 0 }),
  segment(rc, st, a, b) {
    const { g, params } = rc
    const r = (params.size / 2) * widthFactor(rc, b, 0.006, 0.6)
    const gran = rc.grain(0.42, 2.6)
    walk(a, b, r * 0.12, (x, y) => {
      st.k++
      // mais água, mais transparente; mais pressão, mais pigmento
      g.globalAlpha = Math.min(1, (0.052 - params.intensity * 0.022) * ink(rc, b))
      g.fillStyle = st.k % 3 === 0 ? gran : params.color
      blob(g, x + gaussian(rc.rng) * r * 0.08, y + gaussian(rc.rng) * r * 0.08, r * (0.85 + rc.rng() * 0.3), rc.rng, 0.22)
    })
    st.minX = Math.min(st.minX, b.x - r * 1.6)
    st.minY = Math.min(st.minY, b.y - r * 1.6)
    st.maxX = Math.max(st.maxX, b.x + r * 1.6)
    st.maxY = Math.max(st.maxY, b.y + r * 1.6)
    g.globalAlpha = 1
  },
  end(rc, st) {
    // edge darkening: pigment migrates to the drying rim of the wash
    if (!Number.isFinite(st.minX)) return
    const g = rc.g
    const x = Math.max(0, Math.floor(st.minX)), y = Math.max(0, Math.floor(st.minY))
    const w = Math.min(DOC_W, Math.ceil(st.maxX)) - x, h = Math.min(DOC_H, Math.ceil(st.maxY)) - y
    if (w <= 0 || h <= 0 || !('filter' in g)) return
    const src = document.createElement('canvas')
    src.width = w
    src.height = h
    const s = src.getContext('2d')!
    s.drawImage(g.canvas, x, y, w, h, 0, 0, w, h)
    const rim = document.createElement('canvas')
    rim.width = w
    rim.height = h
    const rr = rim.getContext('2d')!
    rr.drawImage(src, 0, 0)
    rr.globalCompositeOperation = 'destination-out'
    rr.filter = `blur(${Math.max(2, rc.params.size * 0.09)}px)`
    rr.drawImage(src, 0, 0)
    g.globalAlpha = 0.9
    g.drawImage(rim, x, y)
    g.globalAlpha = 1
  },
  // a água segue andando depois do traço
  settle: (rc, st) => (Number.isFinite(st.minX) ? bleed(rc.g, st, rc.params.size * rc.params.intensity * 0.95, rc.params.seed) : null),
}

const pencil: ToolDef = {
  id: 'pencil',
  label: 'Coloured pencil',
  key: 'p',
  hint: 'Fine, waxy line that catches only the peaks of the paper.',
  target: 'live',
  blend: 'source-over',
  segment(rc, _st, a, b) {
    const { g, params } = rc
    const r = Math.max(0.9, params.size * 0.09) * (rc.params.pen ? 0.5 + b.p : 1)
    g.fillStyle = rc.grain(0.38 - params.intensity * 0.18, 3.2)
    g.globalAlpha = Math.min(1, (0.5 + params.intensity * 0.5) * ink(rc, b))
    walk(a, b, r * 0.35, (x, y) => {
      g.beginPath()
      g.arc(x + (rc.rng() - 0.5) * r * 0.3, y + (rc.rng() - 0.5) * r * 0.3, r, 0, TAU)
      g.fill()
    })
    g.globalAlpha = 1
  },
}

const graphite: ToolDef = {
  id: 'graphite',
  label: 'Graphite',
  key: 'g',
  hint: 'Soft graphite stick: silvery, builds up in layers, follows the grain.',
  target: 'live',
  blend: 'source-over',
  init: (rc) => ({ color: mixPigments(rc.params.color, '#55595e', 0.6) }),
  segment(rc, st, a, b) {
    const { g, params } = rc
    const r = Math.max(1.5, params.size * 0.28) * (rc.params.pen ? 0.4 + b.p : widthFactor(rc, b, 0.004, 0.7))
    g.fillStyle = rc.grain(0.3 - params.intensity * 0.15, 2.2, st.color)
    g.globalAlpha = 0.35 + params.intensity * 0.45
    walk(a, b, r * 0.25, (x, y) => {
      g.beginPath()
      g.ellipse(x, y, r, r * 0.7, Math.atan2(b.y - a.y, b.x - a.x), 0, TAU)
      g.fill()
    })
    g.globalAlpha = 1
  },
}

const charcoal: ToolDef = {
  id: 'charcoal',
  label: 'Charcoal',
  key: 'c',
  hint: 'Vine charcoal: dark, dusty, broken edges and scattered particles.',
  target: 'live',
  blend: 'source-over',
  init: (rc) => ({ color: mixPigments(rc.params.color, '#16181b', 0.45) }),
  segment(rc, st, a, b) {
    const { g, params } = rc
    const r = Math.max(3, params.size * 0.5) * (rc.params.pen ? 0.4 + b.p : widthFactor(rc, b, 0.004, 0.65))
    const dx = b.x - a.x, dy = b.y - a.y
    const ang = Math.atan2(dy, dx)
    g.fillStyle = rc.grain(0.48 - params.intensity * 0.2, 3.4, st.color)
    walk(a, b, r * 0.22, (x, y) => {
      g.globalAlpha = 0.5 + params.intensity * 0.4
      // the stick's broken edge: an irregular slab. The corners are rotated by hand so
      // the paper grain (the fill pattern) stays still instead of turning with the stick.
      const ux = Math.cos(ang + Math.PI / 2), uy = Math.sin(ang + Math.PI / 2)
      const corners = [
        [-r, -r * 0.18 + (rc.rng() - 0.5) * r * 0.2],
        [r * (0.9 + rc.rng() * 0.1), -r * 0.12],
        [r * (0.95 + rc.rng() * 0.05), r * 0.16],
        [-r * (0.9 + rc.rng() * 0.1), r * 0.2],
      ]
      g.beginPath()
      for (const [u, v] of corners) g.lineTo(x + u * ux - v * uy, y + u * uy + v * ux)
      g.closePath()
      g.fill()
      // dust
      g.globalAlpha = 0.25
      g.fillStyle = st.color
      for (let i = 0; i < 3; i++) {
        const o = gaussian(rc.rng) * r * 0.9
        const px = x + Math.cos(ang + Math.PI / 2) * o + gaussian(rc.rng) * 2
        const py = y + Math.sin(ang + Math.PI / 2) * o + gaussian(rc.rng) * 2
        g.fillRect(px, py, 0.8 + rc.rng() * 1.6, 0.8 + rc.rng() * 1.6)
      }
      g.fillStyle = rc.grain(0.48 - params.intensity * 0.2, 3.4, st.color)
    })
    g.globalAlpha = 1
  },
}

const marker: ToolDef = {
  id: 'marker',
  label: 'Marker',
  key: 'm',
  hint: 'Chisel tip, flat even ink. Overlapping strokes darken like real markers.',
  target: 'live',
  blend: 'multiply',
  init: () => ({ first: true }),
  segment(rc, st, a, b) {
    const { g, params } = rc
    const w = params.size, h = Math.max(2, params.size * 0.32)
    g.fillStyle = params.color
    g.globalAlpha = 1
    const stamp = (x: number, y: number) => {
      g.save()
      g.translate(x, y)
      g.rotate(-0.6)
      g.beginPath()
      g.roundRect(-w / 2, -h / 2, w, h, h * 0.45)
      g.fill()
      g.restore()
    }
    if (st.first) {
      st.first = false
      stamp(a.x, a.y)
    }
    walk(a, b, Math.max(1, h * 0.3), stamp)
  },
  end(rc, _st, pts) {
    // ink pools where the nib rested
    const g = rc.g
    const last = pts[pts.length - 1]
    if (!last) return
    g.globalAlpha = 0.35
    g.fillStyle = shade(rc.params.color, -0.25)
    g.beginPath()
    g.ellipse(last.x, last.y, rc.params.size * 0.45, rc.params.size * 0.14, -0.6, 0, TAU)
    g.fill()
    g.globalAlpha = 1
  },
}

const spray: ToolDef = {
  id: 'spray',
  label: 'Spray',
  key: 's',
  hint: 'Airborne pigment: fine droplets, denser at the centre of the cone.',
  target: 'live',
  blend: 'source-over',
  segment(rc, _st, a, b) {
    const { g, params } = rc
    const r = params.size / 2
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    const count = Math.round((12 + params.intensity * 60) * Math.max(0.6, Math.min(2.5, d / (r * 0.25 + 1))) * (rc.params.pen ? 0.3 + b.p : 1))
    g.fillStyle = params.color
    for (let i = 0; i < count; i++) {
      const t = rc.rng()
      const x = a.x + (b.x - a.x) * t + gaussian(rc.rng) * r * 0.42
      const y = a.y + (b.y - a.y) * t + gaussian(rc.rng) * r * 0.42
      const s = 0.5 + rc.rng() * rc.rng() * (1.2 + r * 0.025)
      g.globalAlpha = 0.35 + rc.rng() * 0.55
      g.beginPath()
      g.arc(x, y, s, 0, TAU)
      g.fill()
    }
    g.globalAlpha = 1
  },
}

const eraser: ToolDef = {
  id: 'eraser',
  label: 'Eraser',
  key: 'e',
  hint: 'Kneaded eraser: lifts pigment softly from the painting.',
  target: 'direct',
  blend: 'destination-out',
  init: () => ({ tip: makeTip('#000000', 0.6) }),
  segment(rc, st, a, b) {
    const { g, params } = rc
    const r = params.size / 2
    g.globalCompositeOperation = 'destination-out'
    g.globalAlpha = 0.25 + params.intensity * 0.6
    walk(a, b, r * 0.15, (x, y) => g.drawImage(st.tip, x - r, y - r, r * 2, r * 2))
    g.globalCompositeOperation = 'source-over'
    g.globalAlpha = 1
  },
}

/* ---------------------------- generative ---------------------------- */

interface Particle {
  x: number
  y: number
  life: number
  color: string
  w: number
}

const flow: ToolDef = {
  id: 'flow',
  label: 'Flow field',
  key: 'f',
  hint: 'Releases particles that follow an invisible vector field of noise.',
  target: 'live',
  blend: 'source-over',
  init(rc) {
    const noise = createNoise2D(Math.floor(rc.params.seed * 1000) + 1)
    return { noise, parts: [] as Particle[], scale: 0.0016 + (1 - rc.params.intensity) * 0.003 }
  },
  segment(rc, st, _a, b) {
    const n = 2 + Math.round(rc.params.size / 30)
    for (let i = 0; i < n; i++) {
      const tone = rc.rng()
      st.parts.push({
        x: b.x + gaussian(rc.rng) * rc.params.size * 0.25,
        y: b.y + gaussian(rc.rng) * rc.params.size * 0.25,
        life: 60 + Math.floor(rc.rng() * 160),
        color: tone < 0.6 ? rc.params.color : shade(rc.params.color, tone < 0.8 ? -0.3 : 0.4),
        w: 0.5 + rc.rng() * (0.6 + rc.params.size / 90),
      })
    }
  },
  tick(rc, st) {
    const g = rc.g
    g.lineCap = 'round'
    g.globalAlpha = 0.55
    let alive = false
    for (const p of st.parts as Particle[]) {
      if (p.life <= 0) continue
      alive = true
      const ang = st.noise(p.x * st.scale, p.y * st.scale) * TAU * 1.4
      const nx = p.x + Math.cos(ang) * 2.4
      const ny = p.y + Math.sin(ang) * 2.4
      g.strokeStyle = p.color
      g.lineWidth = p.w * Math.min(1, p.life / 40)
      g.beginPath()
      g.moveTo(p.x, p.y)
      g.lineTo(nx, ny)
      g.stroke()
      p.x = nx
      p.y = ny
      p.life--
    }
    st.parts = (st.parts as Particle[]).filter((p) => p.life > 0)
    g.globalAlpha = 1
    return alive
  },
  end(rc, st) {
    let guard = 400
    while (flow.tick!(rc, st) && guard-- > 0) {}
  },
}

const branch: ToolDef = {
  id: 'branch',
  label: 'Fractal growth',
  key: 'r',
  hint: 'Drag to set direction and length; a branching structure grows from the start point.',
  target: 'live',
  blend: 'source-over',
  end(rc, _st, pts) {
    if (pts.length === 0) return
    const g = rc.g
    const a = pts[0], b = pts[pts.length - 1]
    let len = Math.hypot(b.x - a.x, b.y - a.y)
    let ang = Math.atan2(b.y - a.y, b.x - a.x)
    if (len < 20) {
      len = rc.params.size * 3
      ang = -Math.PI / 2
    }
    const spread = 0.35 + rc.params.intensity * 0.5
    g.lineCap = 'round'
    const grow = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
      if (depth > 9 || len < 3) {
        g.fillStyle = shade(rc.params.color, 0.3)
        g.globalAlpha = 0.6
        g.beginPath()
        g.arc(x, y, Math.max(1, w * 1.4), 0, TAU)
        g.fill()
        return
      }
      const bend = (rc.rng() - 0.5) * 0.4
      const cx = x + Math.cos(ang + bend) * len * 0.5
      const cy = y + Math.sin(ang + bend) * len * 0.5
      const ex = x + Math.cos(ang) * len
      const ey = y + Math.sin(ang) * len
      g.globalAlpha = 0.9
      g.strokeStyle = shade(rc.params.color, -0.25 + depth * 0.05)
      g.lineWidth = w
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(cx, cy, ex, ey)
      g.stroke()
      const kids = rc.rng() < 0.25 ? 3 : 2
      for (let i = 0; i < kids; i++) {
        const da = (i - (kids - 1) / 2) * spread + (rc.rng() - 0.5) * 0.3
        grow(ex, ey, ang + da, len * (0.64 + rc.rng() * 0.14), w * 0.68, depth + 1)
      }
    }
    grow(a.x, a.y, ang, len * 0.34, Math.max(1.5, rc.params.size * 0.12), 0)
    g.globalAlpha = 1
  },
}

/** Topographic lines over the whole sheet (marching squares on noise). */
const contours: ToolDef = {
  id: 'contours',
  label: 'Topography',
  key: 't',
  hint: 'Lays a topographic survey of an imaginary terrain across the sheet.',
  target: 'live',
  blend: 'source-over',
  end(rc) {
    const g = rc.g
    const noise = createNoise2D(Math.floor(rc.params.seed * 1e6))
    const cell = 10
    const cols = Math.ceil(DOC_W / cell) + 1, rows = Math.ceil(DOC_H / cell) + 1
    const f = new Float32Array(cols * rows)
    const sc = 0.0011 + rc.params.intensity * 0.0016
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = i * cell, y = j * cell
        f[j * cols + i] = noise(x * sc, y * sc) * 0.7 + noise(x * sc * 2.3, y * sc * 2.3) * 0.3
      }
    const levels = 16
    g.strokeStyle = rc.params.color
    g.lineCap = 'round'
    for (let l = 0; l < levels; l++) {
      const iso = -0.8 + (l / levels) * 1.6
      const index = l % 4 === 0
      g.lineWidth = index ? 2.4 : 1.1
      g.globalAlpha = index ? 0.85 : 0.55
      g.beginPath()
      for (let j = 0; j < rows - 1; j++)
        for (let i = 0; i < cols - 1; i++) {
          const v0 = f[j * cols + i], v1 = f[j * cols + i + 1]
          const v2 = f[(j + 1) * cols + i + 1], v3 = f[(j + 1) * cols + i]
          const c = (v0 > iso ? 8 : 0) | (v1 > iso ? 4 : 0) | (v2 > iso ? 2 : 0) | (v3 > iso ? 1 : 0)
          if (c === 0 || c === 15) continue
          const x = i * cell, y = j * cell
          const lerp = (a: number, b: number) => (iso - a) / (b - a)
          const top: [number, number] = [x + cell * lerp(v0, v1), y]
          const right: [number, number] = [x + cell, y + cell * lerp(v1, v2)]
          const bottom: [number, number] = [x + cell * lerp(v3, v2), y + cell]
          const left: [number, number] = [x, y + cell * lerp(v0, v3)]
          const seg = (p: [number, number], q: [number, number]) => {
            g.moveTo(p[0], p[1])
            g.lineTo(q[0], q[1])
          }
          switch (c) {
            case 1: case 14: seg(left, bottom); break
            case 2: case 13: seg(bottom, right); break
            case 3: case 12: seg(left, right); break
            case 4: case 11: seg(top, right); break
            case 6: case 9: seg(top, bottom); break
            case 7: case 8: seg(left, top); break
            case 5: seg(left, top); seg(bottom, right); break
            case 10: seg(top, right); seg(left, bottom); break
          }
        }
      g.stroke()
    }
    g.globalAlpha = 1
  },
}

const clear: ToolDef = {
  id: 'clear',
  label: 'Clear',
  key: '',
  hint: '',
  target: 'direct',
  blend: 'source-over',
  end(rc) {
    rc.g.clearRect(0, 0, DOC_W, DOC_H)
  },
}

export const tools: Record<ToolId, ToolDef> = {
  brush, oil, watercolor, pencil, graphite, charcoal, marker, spray, eraser, flow, branch, contours, clear,
}

export const paintTools = [brush, oil, watercolor, pencil, graphite, charcoal, marker, spray, eraser]
export const generativeTools = [flow, branch, contours]
