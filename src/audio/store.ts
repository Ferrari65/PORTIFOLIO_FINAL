/** Estado da vitrola, partilhado entre a seção "Sobre" e o controle flutuante. */
import { create } from 'zustand'
import { about } from '../content/site'
import { createTurntable, type Turntable } from './record'
import type { Track } from './search'
import type { SpotifyRemote } from './spotify'

let deck: Turntable | null = null
const beats = new Set<() => void>()
export const onBeat = (fn: () => void) => {
  beats.add(fn)
  return () => void beats.delete(fn)
}
const beat = () => beats.forEach((fn) => fn())

/** Um trecho de música vindo da busca. */
function preview(src: string, onProgress: (k: number) => void, onEnd: () => void): Turntable {
  const audio = new Audio(src)
  let timer = 0
  const rest = () => window.clearInterval(timer)
  audio.ontimeupdate = () => audio.duration && onProgress(audio.currentTime / audio.duration)
  audio.onended = () => {
    rest()
    onEnd()
  }
  return {
    async play() {
      await audio.play()
      rest()
      timer = window.setInterval(beat, 600)
    },
    pause() {
      rest()
      audio.pause()
    },
    setVolume: (v) => (audio.volume = v),
    destroy() {
      rest()
      audio.onended = audio.ontimeupdate = null
      audio.pause()
    },
  }
}

interface Vinyl {
  playing: boolean
  volume: number
  /** índice em about.records, uma música do Spotify ou um trecho da busca */
  record: number | 'spotify' | 'preview'
  fast: boolean
  /** a música da busca (ou do link) que está no prato */
  track: Track | null
  remote: SpotifyRemote | null
  /** quanto da faixa já passou, de 0 a 1 */
  progress: number
  toggle: () => void
  stop: () => void
  setVolume: (v: number) => void
  choose: (record: Vinyl['record'], track?: Track) => void
  setFast: (fast: boolean) => void
}

export const useVinyl = create<Vinyl>((set, get) => {
  const drop = () => {
    deck?.destroy()
    deck = null
  }
  const start = () => {
    const { record, fast, volume, remote, track } = get()
    if (record === 'spotify') {
      remote?.resume()
      return
    }
    if (!deck) {
      if (record === 'preview') {
        if (!track?.preview) return
        deck = preview(
          track.preview,
          (progress) => set({ progress }),
          () => set({ playing: false, progress: 0 }),
        )
      } else {
        const r = about.records[record]
        const rate = fast ? 45 / 33 : 1
        deck = createTurntable(beat, { bpm: r.bpm * rate, shift: r.shift + (fast ? 5 : 0) }, record === 0, rate)
      }
    }
    deck.setVolume(volume)
    set({ playing: true })
    deck.play().catch((error) => {
      console.warn('Não foi possível tocar', error)
      set({ playing: false })
    })
  }
  return {
    playing: false,
    volume: 0.7,
    record: 0,
    fast: false,
    track: null,
    remote: null,
    progress: 0,
    toggle: () => (get().playing ? get().stop() : start()),
    stop() {
      deck?.pause()
      get().remote?.pause()
      set({ playing: false })
    },
    setVolume(volume) {
      deck?.setVolume(volume)
      set({ volume })
    },
    choose(record, track) {
      const was = get().playing
      get().stop()
      drop()
      set({ record, track: track ?? null, progress: 0 })
      // trocar de disco mantém a música; um trecho escolhido na busca já começa
      if (record === 'preview' || (was && record !== 'spotify')) start()
    },
    setFast(fast) {
      const { playing, record } = get()
      if (typeof record !== 'number') return set({ fast })
      deck?.pause()
      drop()
      set({ fast })
      if (playing) start()
    },
  }
})

// sair da aba para a vitrola (o Spotify segue as próprias regras)
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    const v = useVinyl.getState()
    if (document.hidden && v.playing && v.record !== 'spotify') v.stop()
  })
