/** Colour helpers, including a Kubelka–Munk-flavoured pigment mix. */
export type RGB = [number, number, number]

export function hexToRgb(hex: string): RGB {
  let h = hex.replace('#', '').trim()
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h.slice(0, 6), 16)
  if (Number.isNaN(n)) return [0, 0, 0]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbToHex([r, g, b]: RGB) {
  const c = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

export function isHex(v: string) {
  return /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim())
}

export function normaliseHex(v: string) {
  return rgbToHex(hexToRgb(v.startsWith('#') ? v : `#${v}`))
}

const toLin = (c: number) => {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const toSrgb = (l: number) => 255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055)

/**
 * Mix two pigments the way paint does (subtractive), not like light.
 * Each channel's reflectance R is turned into an absorption/scatter ratio K/S,
 * the ratios are mixed linearly, then converted back. Blue + yellow → green.
 */
export function mixPigments(a: string, b: string, t: number): string {
  const A = hexToRgb(a), B = hexToRgb(b)
  const out = [0, 0, 0] as RGB
  for (let i = 0; i < 3; i++) {
    const ra = Math.min(0.999, Math.max(0.001, toLin(A[i])))
    const rb = Math.min(0.999, Math.max(0.001, toLin(B[i])))
    const ka = ((1 - ra) ** 2) / (2 * ra)
    const kb = ((1 - rb) ** 2) / (2 * rb)
    const k = ka * (1 - t) + kb * t
    const r = 1 + k - Math.sqrt(k * k + 2 * k)
    out[i] = toSrgb(r)
  }
  return rgbToHex(out)
}

export function shade(hex: string, amount: number) {
  const [r, g, b] = hexToRgb(hex)
  const f = (c: number) => (amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)
  return rgbToHex([f(r), f(g), f(b)])
}

export function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex)
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b)
}

/** Mistura linear entre duas cores (para variações de tom; tinta usa `mixPigments`). */
export function blend(a: string, b: string, t: number) {
  const A = hexToRgb(a)
  const B = hexToRgb(b)
  return rgbToHex([0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t) as RGB)
}
