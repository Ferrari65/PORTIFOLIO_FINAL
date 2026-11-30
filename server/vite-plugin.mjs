// A mesma busca da hospedagem, no servidor local. Chaves em .env.local (fora do Git).
import { loadEnv } from 'vite'
import { searchSpotify } from './spotify-search.mjs'

export default function spotifySearch() {
  let env = {}
  // sem retorno: o Vite executaria o que fosse devolvido
  const use = (server) => {
    server.middlewares.use('/api/spotify-search', async (req, res) => {
      const { status, body } = await searchSpotify(new URL(req.url ?? '', 'http://local').searchParams.get('q'), env)
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(body))
    })
  }
  return {
    name: 'spotify-search',
    configResolved: (config) => {
      env = loadEnv(config.mode, config.root, 'SPOTIFY_')
    },
    configureServer: use,
    configurePreviewServer: use,
  }
}
