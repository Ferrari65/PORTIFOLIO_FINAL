import { useEffect, useState } from 'react'
import { useVinyl } from '../audio/store'
import styles from './NowPlaying.module.css'

/** Quando a vitrola toca e já saiu da tela, o botão de pausar acompanha o visitante. */
export function NowPlaying() {
  const playing = useVinyl((s) => s.playing)
  const stop = useVinyl((s) => s.stop)
  const [away, setAway] = useState(false)

  useEffect(() => {
    const corner = document.getElementById('vitrola')
    if (!corner) return
    const io = new IntersectionObserver((entries) => setAway(!entries[entries.length - 1].isIntersecting))
    io.observe(corner)
    return () => io.disconnect()
  }, [])

  if (!playing || !away) return null
  return (
    <div className={styles.pill}>
      <span className={styles.bars} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span>Vitrola tocando</span>
      <button type="button" onClick={stop}>
        Pausar
      </button>
    </div>
  )
}
