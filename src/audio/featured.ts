/**
 * A trilha do ateliê: o tema de "Monsters, Inc." (Randy Newman, 2001). A música é da
 * Disney/Pixar; o site não guarda nem copia o áudio. Toca o trecho oficial de 30 segundos
 * que a própria Apple distribui para divulgação, com o link para ouvir inteira no Apple Music.
 */
import type { Track } from './search'

export const FEATURED_ID = '1444209190'
export const FEATURED_TITLE = 'Monsters, Inc.'

let cached: Promise<Track | null> | null = null

export function featuredTrack(): Promise<Track | null> {
  cached ||= fetch(`https://itunes.apple.com/lookup?id=${FEATURED_ID}&country=BR`)
    .then((r) => r.json())
    .then((data: { results: { trackId: number; trackName: string; artistName: string; artworkUrl100: string; trackViewUrl: string; previewUrl?: string }[] }) => {
      const s = data.results[0]
      if (!s?.previewUrl) return null
      return { id: String(s.trackId), title: s.trackName, artist: s.artistName, art: s.artworkUrl100.replace('100x100', '400x400'), url: s.trackViewUrl, preview: s.previewUrl, source: 'apple' as const }
    })
    .catch(() => {
      cached = null
      return null
    })
  return cached
}
