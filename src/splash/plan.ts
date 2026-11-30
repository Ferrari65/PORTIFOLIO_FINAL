/**
 * O roteiro do arremesso: milhares de partículas com movimento calculado em função do tempo.
 * Somadas num campo, elas se fundem como líquido (pescoços, pontes, gotas que se soltam).
 */
import { mulberry32, type Rng } from '../lib/rng'

/** Quando a tinta começa a escorrer e quanto dura (segundos). */
export const RUN_START = 1.1
export const RUN_TIME = 0.95

const FLOATS = 6 // x, y, raio x, raio y, ângulo, canal
/** o raio do núcleo é maior que o raio visível: é o que faz as gotas se fundirem */
const REACH = 1.55
const TAU = Math.PI * 2

interface Splat {
  x: number
  y: number
  /** raio do corpo principal, em px */
  r: number
  channel: number
  hit: number
  flight: number
}

type Kind = 'core' | 'rim' | 'finger' | 'tip' | 'drop' | 'drip' | 'head'
interface Bit {
  splat: number
  kind: Kind
  /** direção a partir do centro */
  a: number
  /** distância final a partir do centro */
  d: number
  /** distância inicial (dedos nascem na borda do corpo) */
  d0: number
  /** raio visível */
  size: number
  /** quanto escorre com a gravidade */
  sag: number
  phase: number
  /** escorridos: ponto de ancoragem, comprimento, instante, velocidade e posição no fio */
  ax?: number
  ay?: number
  len?: number
  start?: number
  speed?: number
  f?: number
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ease = (t: number, speed: number) => 1 - Math.exp(-t * speed)

function build(w: number, h: number, rng: Rng) {
  const S = Math.max(w, h * 1.1)
  const splats: Splat[] = (
    [
      // x, y, raio, canal, impacto
      [0.47, 0.45, 0.26, 1, 0.3],
      [0.12, 0.2, 0.19, 0, 0.4],
      [0.87, 0.22, 0.17, 2, 0.46],
      [0.17, 0.82, 0.18, 3, 0.52],
      [0.82, 0.76, 0.2, 0, 0.58],
      [0.62, 0.04, 0.13, 3, 0.64],
      [0.46, 0.9, 0.13, 2, 0.7],
      [0.98, 0.52, 0.11, 1, 0.76],
    ] as const
  ).map(([x, y, r, channel, hit], i) => ({
    x: (x + (rng() - 0.5) * 0.05) * w,
    y: (y + (rng() - 0.5) * 0.05) * h,
    r: r * S,
    channel,
    hit,
    flight: i === 0 ? 0.28 : 0.2,
  }))
  // respingos soltos, antes e depois da pancada principal
  for (let i = 0; i < 26; i++) {
    const early = i < 5
    splats.push({
      x: (0.05 + rng() * 0.9) * w,
      y: (0.05 + rng() * 0.9) * h,
      r: S * (early ? 0.018 + rng() * 0.022 : 0.01 + rng() ** 2 * 0.032),
      channel: Math.floor(rng() * 4),
      hit: early ? 0.14 + i * 0.03 : 0.36 + rng() * 0.62,
      flight: 0.16,
    })
  }

  const bits: Bit[] = []
  splats.forEach((s, index) => {
    const bit = (kind: Kind, a: number, d: number, size: number, extra: Partial<Bit> = {}) =>
      bits.push({ splat: index, kind, a, d, d0: d, size, sag: rng(), phase: rng() * TAU, ...extra })
    const big = s.r > S * 0.07

    for (let i = 0; i < (big ? 30 : 5); i++) bit('core', rng() * TAU, Math.sqrt(rng()) * s.r * (big ? 0.64 : 0.5), s.r * (big ? 0.2 + rng() * 0.14 : 0.45 + rng() * 0.2))
    const rim = big ? 30 : 0
    for (let i = 0; i < rim; i++) {
      const a = (i / rim) * TAU + rng() * 0.2
      bit('rim', a, s.r * (0.66 + 0.1 * Math.sin(a * 5 + index) + rng() * 0.16), s.r * (0.07 + rng() * 0.09))
    }

    // dedos: fios que afinam e terminam numa gota pesada
    const fingers = big ? 11 + Math.floor(rng() * 5) : 5
    for (let i = 0; i < fingers; i++) {
      const a = (i / fingers) * TAU + (rng() - 0.5) * (TAU / fingers) * 0.8
      const from = s.r * (big ? 0.6 : 0.35)
      const to = s.r * (big ? 1.02 + rng() ** 1.6 * 0.75 : 0.9 + rng() * 0.8)
      const base = s.r * (big ? 0.05 + rng() * 0.045 : 0.2 + rng() * 0.12)
      const steps = Math.max(3, Math.ceil((to - from) / (base * 0.55)))
      for (let j = 0; j <= steps; j++) {
        const f = j / steps
        bit('finger', a + Math.sin(f * 2.4 + i) * 0.03, from + (to - from) * f, base * (1 - 0.55 * Math.sin(f * Math.PI * 0.62)), { d0: from, f })
      }
      bit('tip', a, to * 1.015, base * (1.05 + rng() * 0.7), { d0: from })
    }

    // gotas arrancadas do corpo
    for (let i = 0; i < (big ? 22 : 3); i++) bit('drop', rng() * TAU, s.r * (1.35 + rng() * 1.25), s.r * (big ? 0.014 + rng() ** 2 * 0.05 : 0.12 + rng() * 0.2), { d0: s.r * 0.5 })

    // escorridos que descem da borda de baixo
    if (!big) return
    const drips = 3 + Math.floor(rng() * 4)
    for (let i = 0; i < drips; i++) {
      const dx = (rng() - 0.5) * s.r * 1.25
      const head = S * (0.007 + rng() * 0.007)
      const neck = head * 0.6
      const len = h * (0.07 + rng() * 0.22)
      const info = { ax: s.x + dx, ay: s.y + Math.sqrt(Math.max(0, (s.r * 0.72) ** 2 - dx * dx)) * 0.86, len, start: s.hit + 0.12 + rng() * 0.25, speed: 2 + rng() * 2.4 }
      const count = Math.ceil(len / (neck * 0.8))
      for (let j = 0; j < count; j++) bit('drip', 0, 0, neck * (1.2 - 0.35 * Math.sin((j / count) * Math.PI)), { ...info, f: j / count })
      bit('head', 0, 0, head * 1.25, { ...info, f: 1 })
    }
  })

  return { splats, bits, S, origin: { x: w * 0.5, y: h * 0.64 } }
}

export function createPlan(width: number, height: number, seed: number) {
  const rng = mulberry32(seed)
  const { splats, bits, S, origin } = build(width, height, rng)
  const data = new Float32Array(bits.length * FLOATS)
  const impacts = splats.filter((s) => s.r > S * 0.14).map((s) => s.hit)
  let count = 0

  const put = (x: number, y: number, rx: number, ry: number, angle: number, channel: number) => {
    const i = count++ * FLOATS
    data[i] = x
    data[i + 1] = y
    data[i + 2] = rx * REACH
    data[i + 3] = ry * REACH
    data[i + 4] = angle
    data[i + 5] = channel
  }

  /** Preenche `data` com as partículas visíveis no instante `t` e devolve quantas são. */
  const at = (t: number) => {
    count = 0
    for (const b of bits) {
      const s = splats[b.splat]
      const age = t - s.hit
      if (age < -s.flight) continue

      if (b.kind === 'drip' || b.kind === 'head') {
        const run = t - b.start!
        if (run <= 0) continue
        const reach = b.len! * ease(run, b.speed!)
        const f = b.f!
        const grow = clamp01(run * 4)
        put(b.ax! + Math.sin(f * 5 + b.phase) * b.size * 0.25, b.ay! + reach * f, b.size * grow, b.size * grow * (b.kind === 'head' ? 1.25 : 1.1), 0, s.channel)
        continue
      }

      const cos = Math.cos(b.a)
      const sin = Math.sin(b.a)
      if (age < 0) {
        // em voo: uma massa que vem do fundo na nossa direção, crescendo e tremendo
        if (b.kind === 'drop' || (b.kind === 'finger' && b.f! > 0.5) || b.kind === 'tip') continue
        const k = 1 + age / s.flight
        const near = k ** 2.4
        const travel = k ** 1.4
        const cx = origin.x + (s.x - origin.x) * travel
        const cy = origin.y + (s.y - origin.y) * travel - Math.sin(k * Math.PI) * s.r * 0.18
        const shrink = 0.06 + 0.3 * near
        // a cauda fica para trás, no sentido de onde veio
        const lag = (b.d / s.r) * (1 - k) * 0.55
        const wobble = Math.sin(t * 34 + b.phase) * s.r * 0.025 * near
        const x = cx + cos * b.d * shrink + (origin.x - s.x) * lag * 0.35 + wobble
        const y = cy + sin * b.d * shrink + (origin.y - s.y) * lag * 0.35 + Math.cos(t * 29 + b.phase) * s.r * 0.02 * near
        const size = b.size * (0.05 + 0.4 * near)
        const heading = Math.atan2(s.y - origin.y + cos * 40, s.x - origin.x + sin * 40)
        const stretch = 1 + (1 - k) * 1.6 + 0.25
        put(x, y, size * stretch, size / Math.sqrt(stretch), heading, s.channel)
        continue
      }

      // depois do impacto: espalha depressa e vai freando
      const spread = ease(age, 14)
      const sag = Math.max(0, age - 0.18) ** 2 * b.sag * b.sag * S * 0.028
      let d: number
      let rx = b.size
      let ry = b.size
      let angle = 0
      if (b.kind === 'core' || b.kind === 'rim') {
        d = b.d * (0.36 + 0.64 * spread)
        rx = ry = b.size * (0.55 + 0.45 * ease(age, 18))
      } else if (b.kind === 'finger' || b.kind === 'tip') {
        const out = ease(age, 10)
        d = b.d0 * (0.36 + 0.64 * spread) + (b.d - b.d0) * out
        rx = ry = b.size * (0.5 + 0.5 * out)
      } else {
        const out = ease(age, 8)
        d = b.d0 + (b.d - b.d0) * out
        // esticada enquanto voa, redonda quando para (tensão superficial)
        const stretch = 1 + 2.4 * Math.exp(-age * 9)
        rx = b.size * stretch
        ry = b.size / Math.sqrt(stretch)
        angle = b.a
      }
      const ripple = Math.sin(age * 16 + b.phase) * s.r * 0.012 * Math.exp(-age * 3)
      put(s.x + cos * (d + ripple), s.y + sin * (d + ripple) + sag, rx, ry, angle, s.channel)
    }
    return count
  }

  return { at, data, capacity: bits.length, impacts, stride: FLOATS }
}
