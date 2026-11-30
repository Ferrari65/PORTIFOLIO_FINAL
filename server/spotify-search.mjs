// Busca no catálogo do Spotify. Roda só no servidor: a chave secreta nunca vai para o navegador.
// Variáveis de ambiente: SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET (developer.spotify.com).

let token = null

async function authorize(id, secret) {
  if (token && token.until > Date.now()) return token.value
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  })
  if (!response.ok) throw new Error(`token ${response.status}`)
  const data = await response.json()
  token = { value: data.access_token, until: Date.now() + (data.expires_in - 60) * 1000 }
  return token.value
}

/** @returns {Promise<{ status: number, body: object }>} */
export async function searchSpotify(query, env) {
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = env
  if (!id || !secret) return { status: 200, body: { configured: false } }
  const term = String(query ?? '').trim().slice(0, 80)
  if (!term) return { status: 200, body: { configured: true, tracks: [] } }
  try {
    const response = await fetch(`https://api.spotify.com/v1/search?type=track&limit=6&market=BR&q=${encodeURIComponent(term)}`, {
      headers: { Authorization: `Bearer ${await authorize(id, secret)}` },
    })
    if (!response.ok) throw new Error(`search ${response.status}`)
    const data = await response.json()
    const tracks = data.tracks.items.map((t) => ({
      id: t.id,
      title: t.name,
      artist: t.artists.map((a) => a.name).join(', '),
      art: t.album.images[1]?.url ?? t.album.images[0]?.url ?? '',
      url: t.external_urls.spotify,
    }))
    return { status: 200, body: { configured: true, tracks } }
  } catch (error) {
    console.error('Spotify:', error.message)
    return { status: 502, body: { configured: true, error: 'spotify' } }
  }
}
