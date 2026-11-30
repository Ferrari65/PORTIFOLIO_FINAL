/**
 * A trilha de efeitos do ateliê, toda sintetizada na hora: nenhum arquivo de áudio, nenhum
 * som copiado. Começa muda; só toca depois que a visitante liga o som, e a escolha fica
 * guardada. Cada efeito varia um pouco de altura, força e duração, para não soar mecânico.
 */
import { create } from 'zustand'

const KEY = 'atelie-som'
const saved = (() => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
})()

interface SoundState {
  on: boolean
  toggle: () => void
  set: (on: boolean) => void
}

export const useSound = create<SoundState>((set, get) => ({
  on: saved,
  toggle: () => get().set(!get().on),
  set(on) {
    try {
      localStorage.setItem(KEY, on ? '1' : '0')
    } catch {}
    set({ on })
    if (on) {
      wake()
      // a confirmação de que o som acordou: duas notas subindo
      window.setTimeout(() => sfx.motif([0, 4], 0.5), 30)
    }
  },
}))

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null

function wake() {
  if (!ctx) {
    ctx = new AudioContext()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.ratio.value = 4
    master = ctx.createGain()
    master.gain.value = 0.55
    master.connect(comp).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Só devolve o contexto se o som estiver ligado. */
const live = () => (useSound.getState().on ? wake() : null)
const vary = (v: number, amount = 0.08) => v * (1 + (Math.random() - 0.5) * 2 * amount)

/** Escala pentatônica de dó: qualquer combinação soa bem. */
const SCALE = [0, 2, 4, 7, 9]
const note = (degree: number, base = 523.25) => {
  const octave = Math.floor(degree / SCALE.length)
  const step = SCALE[((degree % SCALE.length) + SCALE.length) % SCALE.length]
  return base * 2 ** octave * 2 ** (step / 12)
}

function tone(freq: number, { at = 0, dur = 0.18, type = 'sine' as OscillatorType, gain = 0.25, glide = 0, attack = 0.005 } = {}) {
  const c = live()
  if (!c) return
  const t = c.currentTime + at
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * glide), t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master!)
  o.start(t)
  o.stop(t + dur + 0.05)
}

function hiss({ at = 0, dur = 0.2, freq = 2000, q = 1, gain = 0.2, sweep = 1, type = 'bandpass' as BiquadFilterType, attack = 0.01 } = {}) {
  const c = live()
  if (!c) return
  const t = c.currentTime + at
  const s = c.createBufferSource()
  s.buffer = noise
  s.playbackRate.value = vary(1, 0.2)
  const f = c.createBiquadFilter()
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(freq, t)
  f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * sweep), t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(master!)
  s.start(t, Math.random() * 0.5)
  s.stop(t + dur + 0.05)
}

/** O zumbido da tirolesa do Pingo: um ruído contínuo cujo volume segue a velocidade. */
let zip: { gain: GainNode; filter: BiquadFilterNode } | null = null

export const sfx = {
  /** toque de madeira, para botões */
  click() {
    tone(vary(1400, 0.12), { dur: 0.05, type: 'triangle', gain: 0.12 })
    hiss({ dur: 0.03, freq: 3500, q: 3, gain: 0.05 })
  },
  /** bolha que estoura: mensagens e balões */
  pop() {
    const f = vary(520, 0.15)
    tone(f, { dur: 0.09, gain: 0.22, glide: 2.4 })
    hiss({ dur: 0.04, freq: 2600, q: 2, gain: 0.06 })
  },
  /** a pincelada larga das emendas e das cortinas */
  swoosh(direction: 1 | -1 = 1) {
    const dur = vary(0.55, 0.15)
    hiss({ dur, freq: direction > 0 ? 700 : 2600, sweep: direction > 0 ? 3.6 : 0.28, q: 0.9, gain: 0.16, attack: dur * 0.4 })
    hiss({ dur: dur * 0.8, freq: 5200, q: 4, gain: 0.03, attack: dur * 0.3 })
  },
  /** grafite no papel: rabiscos curtos e irregulares */
  pencil(seconds = 1) {
    let at = 0
    while (at < seconds) {
      const dur = vary(0.07, 0.5)
      hiss({ at, dur, freq: vary(3800, 0.25), q: 5, gain: vary(0.09, 0.4), sweep: vary(1.15, 0.1), attack: 0.008 })
      at += dur + Math.random() * 0.05
    }
  },
  /** mola de desenho animado */
  boing() {
    const c = live()
    if (!c) return
    const t = c.currentTime
    const o = c.createOscillator()
    const lfo = c.createOscillator()
    const depth = c.createGain()
    const g = c.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(vary(180), t)
    o.frequency.exponentialRampToValueAtTime(vary(340), t + 0.5)
    lfo.frequency.setValueAtTime(18, t)
    lfo.frequency.linearRampToValueAtTime(7, t + 0.5)
    depth.gain.value = 45
    lfo.connect(depth).connect(o.frequency)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.26, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55)
    o.connect(g).connect(master!)
    o.start(t)
    lfo.start(t)
    o.stop(t + 0.6)
    lfo.stop(t + 0.6)
  },
  /** apito de êmbolo: queda (desce) ou susto (sobe) */
  slide(direction: 1 | -1 = -1, dur = 0.7) {
    const from = direction < 0 ? vary(1500) : vary(500)
    tone(from, { dur, type: 'sine', gain: 0.16, glide: direction < 0 ? 0.25 : 3, attack: 0.03 })
  },
  /** tinta caindo no chão */
  splat() {
    hiss({ dur: 0.16, freq: vary(900, 0.2), sweep: 0.3, q: 1.2, gain: 0.18, attack: 0.004 })
    tone(vary(140), { dur: 0.12, gain: 0.14, glide: 0.5 })
  },
  /** uma nota da escala, para estrelas e achados */
  chime(degree = Math.floor(Math.random() * 8)) {
    const f = note(degree)
    tone(f, { dur: 0.9, gain: 0.14, attack: 0.004 })
    tone(f * 2.01, { dur: 0.5, gain: 0.04, attack: 0.004 })
    tone(f * 3.02, { dur: 0.25, gain: 0.02, attack: 0.004 })
  },
  /** um motivo curto: graus da escala tocados em sequência */
  motif(degrees: number[], gap = 0.11) {
    degrees.forEach((d, i) => {
      const f = note(d)
      tone(f, { at: i * gap, dur: 0.6, gain: 0.12, type: 'triangle' })
      tone(f * 2, { at: i * gap, dur: 0.3, gain: 0.03 })
    })
  },
  /** ronco do Pingo: inspira chiando, expira grave */
  snore() {
    hiss({ dur: 0.9, freq: 500, sweep: 1.6, q: 3, gain: 0.07, attack: 0.6 })
    tone(vary(95, 0.1), { at: 1.0, dur: 0.8, type: 'sawtooth', gain: 0.04, glide: 0.8, attack: 0.15 })
  },
  /** passinho de sapato grande */
  /** ronronar: um zumbido grave, de uns 26 Hz, que sobe e desce com a respiração */
  purr(dur = 1.6) {
    const c = live()
    if (!c) return
    const t = c.currentTime
    const o = c.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = vary(26, 0.06)
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 420
    f.Q.value = 0.8
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.25)
    g.gain.setValueAtTime(0.1, t + dur - 0.35)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    const lfo = c.createOscillator()
    lfo.frequency.value = 1.4
    const depth = c.createGain()
    depth.gain.value = 0.045
    lfo.connect(depth).connect(g.gain)
    o.connect(f).connect(g).connect(master!)
    o.start(t)
    lfo.start(t)
    o.stop(t + dur + 0.05)
    lfo.stop(t + dur + 0.05)
  },
  /** miado: "mi" sobe, "au" desce, com o formante abrindo e fechando */
  meow(pitch = 1) {
    const c = live()
    if (!c) return
    const t = c.currentTime
    const dur = vary(0.5, 0.15)
    const f0 = 520 * pitch
    const o = c.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(f0 * 0.85, t)
    o.frequency.linearRampToValueAtTime(f0 * 1.25, t + dur * 0.35)
    o.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + dur)
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 3.5
    bp.frequency.setValueAtTime(800, t)
    bp.frequency.linearRampToValueAtTime(1900, t + dur * 0.4)
    bp.frequency.exponentialRampToValueAtTime(650, t + dur)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.06)
    g.gain.setValueAtTime(0.16, t + dur * 0.6)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(bp).connect(g).connect(master!)
    o.start(t)
    o.stop(t + dur + 0.05)
  },
  /** a claquete batendo: estalo seco de madeira com um baque curto por baixo */
  clap() {
    hiss({ dur: 0.05, freq: 2400, q: 1.4, gain: 0.32, attack: 0.002, sweep: 0.6 })
    tone(vary(180, 0.08), { dur: 0.09, type: 'triangle', gain: 0.2, glide: 0.45, attack: 0.002 })
    tone(vary(900, 0.1), { at: 0.004, dur: 0.035, type: 'square', gain: 0.05 })
  },
  step() {
    tone(vary(220, 0.15), { dur: 0.06, type: 'triangle', gain: 0.07, glide: 0.6 })
  },
  /** buzina de calhambeque: duas notas fanhosas, a segunda mais baixa */
  honk() {
    for (const [at, f] of [
      [0, 392],
      [0.2, 330],
    ] as const) {
      tone(vary(f, 0.03), { at, dur: 0.16, type: 'sawtooth', gain: 0.07, attack: 0.01 })
      tone(vary(f * 1.5, 0.03), { at, dur: 0.16, type: 'square', gain: 0.03, attack: 0.01 })
    }
  },
  /** o motor pipocando enquanto o calhambeque anda */
  putt() {
    tone(vary(70, 0.2), { dur: 0.07, type: 'square', gain: 0.05, glide: 0.7 })
    hiss({ dur: 0.05, freq: 300, q: 1, gain: 0.05 })
  },
  /**
   * Um "uá-uá" de trompete com surdina, no clima de big band do disco do Pingo. Os graus são
   * da escala de blues em fá; cada chegada de seção ganha uma frase própria.
   */
  horn(degrees: number[], gap = 0.13) {
    const c = live()
    if (!c) return
    const blues = [0, 3, 5, 6, 7, 10]
    degrees.forEach((d, i) => {
      const step = blues[((d % 6) + 6) % 6] + Math.floor(d / 6) * 12
      const f = 349.23 * 2 ** (step / 12)
      const t = c.currentTime + i * gap
      const dur = i === degrees.length - 1 ? 0.42 : gap * 0.95
      const o = c.createOscillator()
      const m = c.createBiquadFilter()
      const g = c.createGain()
      o.type = 'sawtooth'
      o.frequency.setValueAtTime(f * 0.97, t)
      o.frequency.exponentialRampToValueAtTime(f, t + 0.04)
      m.type = 'bandpass'
      m.Q.value = 2.4
      m.frequency.setValueAtTime(800, t)
      m.frequency.exponentialRampToValueAtTime(2100, t + dur * 0.5)
      m.frequency.exponentialRampToValueAtTime(900, t + dur)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.13, t + 0.025)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      o.connect(m).connect(g).connect(master!)
      o.start(t)
      o.stop(t + dur + 0.05)
    })
  },
  /** velocidade da tirolesa, de 0 a 1 */
  zip(speed: number) {
    const c = useSound.getState().on ? ctx : null
    if (!c) {
      if (zip) zip.gain.gain.setTargetAtTime(0, ctx!.currentTime, 0.05)
      return
    }
    if (!zip) {
      const s = c.createBufferSource()
      s.buffer = noise
      s.loop = true
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 6
      const gain = c.createGain()
      gain.gain.value = 0
      s.connect(filter).connect(gain).connect(master!)
      s.start()
      zip = { gain, filter }
    }
    const k = Math.min(1, speed)
    zip.gain.gain.setTargetAtTime(k * 0.06, c.currentTime, 0.06)
    zip.filter.frequency.setTargetAtTime(600 + k * 2400, c.currentTime, 0.06)
  },
}

/** Clique de madeira em todos os botões e links, com o som ligado. */
if (typeof window !== 'undefined')
  window.addEventListener(
    'pointerdown',
    (e) => {
      if ((e.target as Element | null)?.closest?.('button, a, [role="button"]')) sfx.click()
    },
    { capture: true, passive: true },
  )
