import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { menu } from '../content/site'
import { brushMaskUrl, schedule } from '../materials/Painted'
import { goTo } from '../motion/scroll'
import { useSound } from '../audio/sfx'
import styles from './Header.module.css'

/** Cada seção tem a sua tinta. */
const accent: Record<string, string> = {
  inicio: 'var(--title)',
  sobre: 'var(--title)',
  projetos: 'var(--action)',
  competencias: 'var(--fresh-ink)',
  trajetoria: 'var(--sun)',
  contato: 'var(--title)',
}

/** O controle de som, sempre à mão: mudo até a visitante ligar, e a escolha fica guardada. */
function SoundToggle() {
  const { on, toggle } = useSound()
  return (
    <button type="button" className={styles.sound} aria-pressed={on} onClick={toggle} title={on ? 'Desligar o som do ateliê' : 'Ligar o som do ateliê'}>
      <svg viewBox="0 0 28 24" width="22" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9.2h4.2L13 4.5v15l-5.8-4.7H3z" fill="currentColor" fillOpacity={on ? 0.18 : 0} />
        {on ? (
          <>
            <path className={styles.wave1} d="M17 8.8c1.4 1.7 1.4 4.7 0 6.4" />
            <path className={styles.wave2} d="M20.4 6c2.8 3.3 2.8 8.7 0 12" />
          </>
        ) : (
          <path d="m18 9.5 5 5m0-5-5 5" />
        )}
      </svg>
      <span>{on ? 'Som' : 'Sem som'}</span>
    </button>
  )
}

export function Header() {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('inicio')
  const [away, setAway] = useState(false)
  const [mark, setMark] = useState({ x: 0, w: 0 })
  const [mask, setMask] = useState('')
  const nav = useRef<HTMLElement>(null)
  const progress = useRef<HTMLSpanElement>(null)

  useEffect(() => schedule(() => setMask(brushMaskUrl()), true), [])

  useEffect(() => {
    // ativa é a última seção cujo topo (ou o do seu espaçador de fixação) passou do meio da tela
    let frame = 0
    const update = () => {
      frame = 0
      let current = 'inicio'
      for (const { id } of menu) {
        const el = document.getElementById(id)
        if (!el) continue
        const box = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el
        if (box.getBoundingClientRect().top <= window.innerHeight * 0.5) current = id
      }
      setActive(current)
      setAway(window.scrollY > 8 && current !== 'inicio')
      const total = document.documentElement.scrollHeight - window.innerHeight
      progress.current!.style.transform = `scaleX(${total > 0 ? Math.min(1, window.scrollY / total) : 0})`
    }
    const onScroll = () => (frame ||= requestAnimationFrame(update))
    window.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  // o traço desliza até o item ativo
  useLayoutEffect(() => {
    const measure = () => {
      const link = nav.current?.querySelector<HTMLElement>('[aria-current]')
      // o último item é uma pílula que se preenche; não precisa do traço
      if (link) setMark({ x: link.offsetLeft, w: link.nextElementSibling?.tagName === 'A' ? link.offsetWidth : 0 })
    }
    measure()
    document.fonts.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [active])

  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    setOpen(false)
    goTo(id)
  }

  return (
    <header className={`${styles.header} ${away ? styles.away : ''}`} data-away={away || undefined} style={{ ['--accent' as string]: accent[active] }}>
      <div className={styles.row}>
        <SoundToggle />
        <button className={styles.toggle} aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}>
          {open ? 'Fechar' : 'Menu'}
        </button>
        <nav ref={nav} id="menu" className={`${styles.menu} ${open ? styles.open : ''}`} aria-label="Principal">
          {menu.map((m) => (
            <a key={m.id} href={`#${m.id}`} aria-current={active === m.id ? 'true' : undefined} onClick={go(m.id)}>
              {m.label}
            </a>
          ))}
          <span className={styles.stroke} aria-hidden="true" style={{ width: mask ? mark.w : 0, transform: `translateX(${mark.x}px)`, maskImage: mask, WebkitMaskImage: mask }} />
        </nav>
      </div>
      <span ref={progress} className={styles.progress} aria-hidden="true" />
    </header>
  )
}
