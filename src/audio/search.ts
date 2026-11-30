/**
 * Busca de músicas para a vitrola. Com a chave do Spotify no servidor, busca no Spotify;
 * sem ela, no catálogo público da Apple, que toca trechos de 30 segundos.
 */
export interface Track {
  id: string
  title: string
  artist: string
  art: string
  /** página da música no serviço de origem */
  url: string
  source: 'spotify' | 'apple'
  /** trecho tocável (Apple) */
  preview?: string
}

let spotify: boolean | null = null

async function fromSpotify(term: string, signal: AbortSignal): Promise<Track[] | null> {
  if (spotify === false) return null
  try {
    const response = await fetch(`/api/spotify-search?q=${encodeURIComponent(term)}`, { signal })
    const data = (await response.json()) as { configured?: boolean; tracks?: Omit<Track, 'source'>[] }
    spotify = data.configured === true
    return data.tracks ? data.tracks.map((t) => ({ ...t, source: 'spotify' })) : null
  } catch (error) {
    if (signal.aborted) throw error
    spotify = false
    return null
  }
}

interface Song {
  trackId: number
  trackName: string
  artistName: string
  artworkUrl100: string
  trackViewUrl: string
  previewUrl?: string
}

export async function searchTracks(term: string, signal: AbortSignal): Promise<Track[]> {
  const found = await fromSpotify(term, signal)
  if (found) return found
  const response = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=6&country=BR&term=${encodeURIComponent(term)}`, { signal })
  const data = (await response.json()) as { results: Song[] }
  return data.results
    .filter((s) => s.previewUrl)
    .map((s) => ({ id: String(s.trackId), title: s.trackName, artist: s.artistName, art: s.artworkUrl100.replace('100x100', '400x400'), url: s.trackViewUrl, preview: s.previewUrl, source: 'apple' }))
}
