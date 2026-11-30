// Função de servidor para a hospedagem (formato da Vercel): /api/spotify-search?q=…
import { searchSpotify } from '../server/spotify-search.mjs'

export default async function handler(req, res) {
  const { status, body } = await searchSpotify(req.query.q, process.env)
  res.setHeader('Cache-Control', status === 200 ? 's-maxage=3600' : 'no-store')
  res.status(status).json(body)
}
