/**
 * Uma música do Spotify na vitrola, pelo player oficial incorporado. Não há login no site:
 * quem já entrou no Spotify neste navegador ouve a faixa inteira; os demais, um trecho.
 * Nada do Spotify é carregado antes de o visitante pedir.
 */
export interface SpotifyRemote {
  pause: () => void
  resume: () => void
  load: (uri: string) => void
  destroy: () => void
}

interface Controller {
  pause: () => void
  togglePlay: () => void
  play?: () => void
  resume?: () => void
  loadUri: (uri: string) => void
  destroy: () => void
  addListener: (event: string, fn: (e: { data: { isPaused: boolean; isBuffering: boolean; position: number; duration: number } }) => void) => void
}
interface Api {
  createController: (el: HTMLElement, options: object, ready: (c: Controller) => void) => void
}

/** Aceita o link do navegador, o de compartilhar ou o formato spotify:track:… */
export function parseSpotify(text: string): string | null {
  const found = text.trim().match(/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(track|album|playlist|episode)[/:]([A-Za-z0-9]{10,40})/)
  return found ? `spotify:${found[1]}:${found[2]}` : null
}

let api: Promise<Api> | null = null
function loadApi() {
  api ??= new Promise<Api>((resolve, reject) => {
    ;(window as unknown as { onSpotifyIframeApiReady: (a: Api) => void }).onSpotifyIframeApiReady = resolve
    const script = document.createElement('script')
    script.src = 'https://open.spotify.com/embed/iframe-api/v1'
    script.async = true
    script.onerror = () => {
      api = null
      script.remove()
      reject(new Error('Spotify indisponível'))
    }
    document.body.append(script)
  })
  return api
}

/** Monta o player dentro de `host`. */
export async function connect(host: HTMLElement, uri: string, onState: (playing: boolean, progress: number) => void): Promise<SpotifyRemote> {
  const spotify = await loadApi()
  const slot = document.createElement('div')
  host.replaceChildren(slot)
  return new Promise((resolve) => {
    spotify.createController(slot, { uri, width: '100%', height: 152 }, (c) => {
      let paused = true
      c.addListener('playback_update', ({ data }) => {
        paused = data.isPaused
        onState(!data.isPaused && !data.isBuffering, data.duration ? data.position / data.duration : 0)
      })
      resolve({
        pause: () => c.pause(),
        resume: () => paused && c.togglePlay(),
        load: (next) => c.loadUri(next),
        destroy: () => {
          c.destroy()
          host.replaceChildren()
        },
      })
    })
  })
}
