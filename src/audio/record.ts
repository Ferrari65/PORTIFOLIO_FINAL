/**
 * O som da vitrola. Sem arquivo, toca uma melodia original composta aqui e sintetizada
 * na hora (Web Audio): piano elétrico, contrabaixo, vassourinha, caixinha de música e o
 * chiado do disco. Com um arquivo (content/site.ts), toca o arquivo.
 * Nunca começa sozinha: só quando o visitante pede.
 */
import { about } from '../content/site'

/** Os discos da casa: o mesmo tema em andamentos e tons diferentes, e a rotação 45 acelera. */
export interface Pressing {
  bpm: number
  /** semitons acima ou abaixo */
  shift: number
}

/** Oito compassos: acorde (notas MIDI), baixo e melodia [tempo, nota, duração em tempos]. */
const BARS: { chord: number[]; bass: [number, number]; tune: [number, number, number][] }[] = [
  { chord: [57, 60, 64, 65], bass: [41, 48], tune: [[0, 76, 1.5], [1.5, 77, 0.5], [2, 81, 1], [3, 79, 1]] },
  { chord: [55, 59, 62, 64], bass: [40, 47], tune: [[0, 76, 2], [2.5, 74, 0.5], [3, 71, 1]] },
  { chord: [57, 60, 62, 65], bass: [38, 45], tune: [[0, 72, 1], [1, 74, 0.5], [1.5, 77, 1.5], [3, 76, 1]] },
  { chord: [55, 58, 63, 65], bass: [36, 41], tune: [[0, 74, 3], [3.5, 72, 0.5]] },
  { chord: [57, 58, 62, 65], bass: [34, 41], tune: [[0, 74, 1.5], [1.5, 77, 0.5], [2, 82, 1.5], [3.5, 81, 0.5]] },
  { chord: [55, 57, 60, 64], bass: [33, 40], tune: [[0, 79, 1], [1, 76, 1], [2, 72, 2]] },
  { chord: [53, 58, 62, 65], bass: [43, 38], tune: [[0, 70, 1], [1, 74, 1], [2, 77, 1], [3, 81, 1]] },
  { chord: [52, 58, 62, 67], bass: [36, 43], tune: [[0, 79, 2.5], [3, 76, 0.5], [3.5, 74, 0.5]] },
]

export interface Turntable {
  play: () => Promise<void>
  pause: () => void
  setVolume: (v: number) => void
  destroy: () => void
}

function synth(onBeat: () => void, { bpm, shift }: Pressing): Turntable {
  const BEAT = 60 / bpm
  const note = (midi: number) => 440 * 2 ** ((midi + shift - 69) / 12)
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  const warm = ctx.createBiquadFilter()
  warm.type = 'lowpass'
  warm.frequency.value = 4200
  const press = ctx.createDynamicsCompressor()
  warm.connect(press).connect(master).connect(ctx.destination)

  // uma sala pequena, feita de ruído que decai
  const room = ctx.createConvolver()
  const impulse = ctx.createBuffer(2, Math.round(ctx.sampleRate * 1.4), ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const data = impulse.getChannelData(c)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  }
  room.buffer = impulse
  const wet = ctx.createGain()
  wet.gain.value = 0.22
  room.connect(wet).connect(warm)

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  noise.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1))

  const voice = (type: OscillatorType, freq: number, at: number, length: number, peak: number, attack = 0.015, out: AudioNode = warm, reverb = true) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(peak, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(out)
    if (reverb) gain.connect(room)
    osc.start(at)
    osc.stop(at + length + 0.05)
  }
  const hiss = (at: number, length: number, peak: number, freq: number, q: number) => {
    const src = ctx.createBufferSource()
    const band = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    src.buffer = noise
    band.type = 'bandpass'
    band.frequency.value = freq
    band.Q.value = q
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.02, length / 3))
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    src.connect(band).connect(gain).connect(warm)
    src.start(at, Math.random() * 0.5, length + 0.05)
  }

  // o chiado e os estalos do disco, em laço
  const vinyl = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const grit = vinyl.getChannelData(0)
  for (let i = 0; i < grit.length; i++) grit[i] = (Math.random() * 2 - 1) * 0.004
  for (let i = 0; i < 70; i++) {
    const at = Math.floor(Math.random() * (grit.length - 60))
    const loud = 0.05 + Math.random() ** 3 * 0.22
    for (let j = 0; j < 40; j++) grit[at + j] += (Math.random() * 2 - 1) * loud * (1 - j / 40)
  }
  const crackle = ctx.createBufferSource()
  crackle.buffer = vinyl
  crackle.loop = true
  const crackleLevel = ctx.createGain()
  crackleLevel.gain.value = 0.5
  crackle.connect(crackleLevel).connect(master)
  crackle.start()

  const bar = (index: number, at: number) => {
    const b = BARS[index % BARS.length]
    const beat = (n: number) => at + n * BEAT
    // piano elétrico: o acorde no começo e um toque no contratempo
    for (const [when, length, level] of [[0, 2.4, 0.07], [2.5, 1.4, 0.045]]) {
      b.chord.forEach((midi, i) => {
        const t = beat(when) + i * 0.012
        voice('sine', note(midi), t, length * BEAT, level)
        voice('sine', note(midi) * 2.001, t, length * BEAT * 0.5, level * 0.22)
        voice('triangle', note(midi) * 1.003, t, length * BEAT * 0.7, level * 0.16)
      })
    }
    voice('triangle', note(b.bass[0]), beat(0), BEAT * 1.7, 0.22, 0.02, warm, false)
    voice('triangle', note(b.bass[1]), beat(2), BEAT * 1.4, 0.17, 0.02, warm, false)
    for (let n = 0; n < 4; n++) {
      if (n % 2 === 0) voice('sine', 78, beat(n), 0.16, 0.2, 0.004, warm, false)
      else hiss(beat(n), 0.22, 0.09, 2600, 0.7)
      hiss(beat(n), 0.05, 0.028, 7600, 1.4)
      hiss(beat(n + 0.62), 0.05, 0.018, 7600, 1.4)
    }
    // a caixinha de música; na segunda volta, uma oitava abaixo e mais suave
    const second = Math.floor(index / BARS.length) % 2 === 1
    for (const [when, midi, length] of b.tune) {
      const f = note(second ? midi - 12 : midi)
      const t = beat(when + (when % 1 ? 0.1 : 0))
      voice('sine', f, t, Math.max(0.7, length * BEAT * 1.3), second ? 0.07 : 0.09, 0.006)
      voice('sine', f * 3.01, t, 0.25, 0.012, 0.004)
    }
  }

  let index = 0
  let next = 0
  let timer = 0
  let beats: number[] = []
  let volume = 0.7
  let playing = false

  const schedule = () => {
    while (next < ctx.currentTime + 0.5) {
      bar(index++, next)
      for (let n = 0; n < 4; n++) beats.push(next + n * BEAT)
      next += BEAT * 4
    }
  }
  const tick = () => {
    schedule()
    while (beats.length && beats[0] <= ctx.currentTime) {
      beats.shift()
      onBeat()
    }
  }

  return {
    async play() {
      playing = true
      await ctx.resume()
      if (!playing) return
      if (next < ctx.currentTime) {
        next = ctx.currentTime + 0.12
        beats = []
      }
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setTargetAtTime(volume, ctx.currentTime, 0.12)
      window.clearInterval(timer)
      timer = window.setInterval(tick, 60)
      tick()
    },
    pause() {
      playing = false
      window.clearInterval(timer)
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.06)
      window.setTimeout(() => !playing && ctx.state !== 'closed' && void ctx.suspend(), 260)
    },
    setVolume(v) {
      volume = v
      if (playing) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05)
    },
    destroy() {
      window.clearInterval(timer)
      void ctx.close()
    },
  }
}

function file(src: string, onBeat: () => void, rate: number): Turntable {
  const audio = new Audio(src)
  audio.loop = true
  audio.playbackRate = rate
  let timer = 0
  return {
    async play() {
      await audio.play()
      window.clearInterval(timer)
      timer = window.setInterval(onBeat, 790)
    },
    pause() {
      window.clearInterval(timer)
      audio.pause()
    },
    setVolume(v) {
      audio.volume = v
    },
    destroy() {
      window.clearInterval(timer)
      audio.pause()
    },
  }
}

export const createTurntable = (onBeat: () => void, pressing: Pressing, own: boolean, rate: number) =>
  own && about.music.src ? file(about.music.src, onBeat, rate) : synth(onBeat, pressing)

let scratcher: { ctx: AudioContext; noise: AudioBuffer } | null = null
/** O arranhão do disco puxado com a mão: mais rápido, mais agudo. */
export function scratch(speed: number) {
  if (!scratcher) {
    const ctx = new AudioContext()
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    noise.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1))
    scratcher = { ctx, noise }
  }
  const { ctx, noise } = scratcher
  void ctx.resume()
  const k = Math.min(1, Math.abs(speed) / 900)
  const src = ctx.createBufferSource()
  const band = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  const t = ctx.currentTime
  src.buffer = noise
  band.type = 'bandpass'
  band.Q.value = 5
  band.frequency.setValueAtTime(400 + k * 2200, t)
  band.frequency.exponentialRampToValueAtTime(speed > 0 ? 900 + k * 2600 : 250, t + 0.09)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.05 + k * 0.2, t + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1)
  src.connect(band).connect(gain).connect(ctx.destination)
  src.start(t, Math.random() * 0.8, 0.12)
}
