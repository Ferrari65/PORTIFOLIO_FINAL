import { useEffect, useRef, useState } from 'react'
import { FEATURED_ID, FEATURED_TITLE, featuredTrack } from '../audio/featured'
import { searchTracks, type Track } from '../audio/search'
import { connect, parseSpotify } from '../audio/spotify'
import { onBeat, useVinyl } from '../audio/store'
import { about } from '../content/site'
import { gsap } from '../motion/scroll'
import { prefersReducedMotion } from '../motion/prefs'
import { Gramophone } from './Gramophone'
import styles from './Vinyl.module.css'

/** Procure pelo nome e clique para pôr no prato. Um link do Spotify colado aqui também vale. */
function Finder() {
  const host = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')
  const [results, setResults] = useState<Track[]>([])
  const [status, setStatus] = useState('')
  const record = useVinyl((s) => s.record)
  const current = useVinyl((s) => s.track?.id)

  useEffect(
    () => () => {
      useVinyl.getState().remote?.destroy()
      useVinyl.setState({ remote: null })
      useVinyl.getState().choose(0)
    },
    [],
  )

  // saiu do disco do Spotify: o player dele sai junto
  useEffect(() => {
    const { remote } = useVinyl.getState()
    if (record === 'spotify' || !remote) return
    remote.destroy()
    useVinyl.setState({ remote: null })
  }, [record])

  useEffect(() => {
    const term = text.trim()
    if (term.length < 2 || parseSpotify(term)) {
      setResults([])
      return
    }
    const abort = new AbortController()
    const wait = window.setTimeout(async () => {
      setStatus('Procurando…')
      try {
        const found = await searchTracks(term, abort.signal)
        setResults(found)
        setStatus(found.length ? '' : 'Nada com esse nome. Tente o artista ou outra palavra.')
      } catch {
        if (!abort.signal.aborted) setStatus('A busca não respondeu. Verifique a conexão e tente de novo.')
      }
    }, 350)
    return () => {
      window.clearTimeout(wait)
      abort.abort()
    }
  }, [text])

  const spin = async (uri: string, track?: Track) => {
    setStatus('Colocando o disco…')
    useVinyl.getState().choose('spotify', track)
    try {
      let { remote } = useVinyl.getState()
      if (remote) remote.load(uri)
      else {
        remote = await connect(host.current!, uri, (playing, progress) => {
          if (useVinyl.getState().record === 'spotify') useVinyl.setState({ playing, progress })
        })
        useVinyl.setState({ remote })
      }
      setStatus('Pronto. Aperte o play no player do Spotify.')
    } catch {
      setStatus('O Spotify não respondeu. Verifique a conexão ou um bloqueador de conteúdo.')
      useVinyl.getState().choose(0)
    }
  }

  const pick = (track: Track) => {
    if (track.source === 'spotify') void spin(`spotify:track:${track.id}`, track)
    else {
      useVinyl.getState().choose('preview', track)
      setStatus('')
    }
  }

  return (
    <div className={styles.finder}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          const uri = parseSpotify(text)
          if (uri) {
            void spin(uri)
            setText('')
          } else if (results[0]) pick(results[0])
        }}
      >
        <label htmlFor="busca-musica">Escolha a trilha sonora da visita</label>
        <input id="busca-musica" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nome da música ou do artista" autoComplete="off" />
      </form>
      <p className={styles.status} role="status">
        {status}
      </p>
      {results.length > 0 && (
        <ul className={styles.results}>
          {results.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => pick(t)} aria-pressed={current === t.id}>
                <img src={t.art} alt="" width="52" height="52" />
                <span>
                  <b>{t.title}</b>
                  {t.artist}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {results[0]?.source === 'apple' && <p className={styles.credit}>Trechos de 30 segundos do catálogo da Apple Music.</p>}
      {about.spotify.length > 0 && (
        <p className={styles.picks}>
          {about.spotify.map((p) => (
            <button
              key={p.url}
              type="button"
              onClick={() => {
                const uri = parseSpotify(p.url)
                if (uri) void spin(uri)
              }}
            >
              {p.label}
            </button>
          ))}
        </p>
      )}
      <div ref={host} className={record === 'spotify' ? styles.player : styles.empty} />
    </div>
  )
}

const TONES = ['var(--paint-2)', 'var(--paint-1)', 'var(--sun)', 'var(--fresh)']

export function Vinyl() {
  const root = useRef<HTMLDivElement>(null)
  const { playing, volume, record, fast, track, toggle, setVolume, choose, setFast } = useVinyl()
  const house = typeof record === 'number'
  const tone = house ? TONES[record] : 'var(--fresh)'
  const title = house ? (record === 0 && about.music.title ? about.music.title : about.records[record].title) : (track?.title ?? 'Do Spotify')
  const artist = house ? 'Melodia da casa, feita na hora pelo navegador' : (track?.artist ?? 'Tocando pelo player do Spotify')

  // a cada batida, uma nota escapa da vitrola
  useEffect(() => {
    if (prefersReducedMotion()) return
    let n = 0
    return onBeat(() => {
      const el = root.current?.querySelector<HTMLElement>(`[data-note="${n++ % 6}"]`)
      if (!el) return
      gsap.fromTo(
        el,
        { x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 },
        { x: gsap.utils.random(-70, 70), y: gsap.utils.random(-190, -110), opacity: 0, scale: 1.2, rotate: gsap.utils.random(-30, 30), duration: 2.2, ease: 'power1.out', overwrite: true },
      )
    })
  }, [])

  return (
    <div ref={root} id="vitrola" className={styles.room} style={{ '--tone': tone } as React.CSSProperties}>
      <div className={styles.stage}>
        <Gramophone label={tone} art={house ? '' : (track?.art ?? '')} />
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} data-note={i} className={styles.note} style={{ color: ['var(--paint-1)', 'var(--paint-2)', 'var(--sun)', 'var(--fresh)'][i % 4] }} aria-hidden="true">
            {i % 2 ? '♪' : '♫'}
          </span>
        ))}
      </div>

      <div className={styles.controls}>
        <button type="button" className={styles.start} aria-label={playing ? 'Pausar a vitrola' : 'Tocar a vitrola'} aria-pressed={playing} onClick={toggle}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
            {playing ? <path d="M6 4.5h4.4v15H6zM13.6 4.5H18v15h-4.4z" /> : <path d="M7 4.2 20 12 7 19.8z" />}
          </svg>
        </button>
        <div className={styles.now} aria-live="polite">
          <h3>{title}</h3>
          <p>{artist}</p>
        </div>
        <button type="button" className={styles.speed} aria-pressed={fast} onClick={() => setFast(!fast)} disabled={!house} aria-label={`Rotação: ${fast ? 45 : 33}`}>
          {fast ? '45' : '33'}
        </button>
      </div>
      <label className={styles.volume}>
        <span>Volume</span>
        <input type="range" aria-label="Volume da vitrola" min={0} max={100} value={Math.round(volume * 100)} onChange={(e) => setVolume(Number(e.target.value) / 100)} disabled={record === 'spotify'} />
      </label>
      {track?.source === 'apple' && (
        <a className={styles.full} href={track.url} target="_blank" rel="noreferrer">
          Ouvir inteira no Apple Music
        </a>
      )}
      <Finder />
      <div className={styles.crate} role="group" aria-label="Discos da casa">
        {about.records.map((r, i) => (
          <button key={r.title} type="button" style={{ '--disc': TONES[i] } as React.CSSProperties} aria-pressed={record === i} onClick={() => choose(i)}>
            <i aria-hidden="true" />
            {i === 0 && about.music.title ? about.music.title : r.title}
          </button>
        ))}
        <button
          type="button"
          style={{ '--disc': 'var(--fresh)' } as React.CSSProperties}
          aria-pressed={record === 'preview' && track?.id === FEATURED_ID}
          onClick={() => featuredTrack().then((t) => t && choose('preview', t))}
        >
          <i aria-hidden="true" />
          {FEATURED_TITLE}
        </button>
      </div>
    </div>
  )
}
