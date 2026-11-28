import { useEffect, useState } from 'react'
import { menu, profile } from '../content/site'
import { goTo } from '../motion/scroll'
import styles from './Header.module.css'

export function Header() {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('inicio')
  const [away, setAway] = useState(false)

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
      setAway(current !== 'inicio')
    }
    const onScroll = () => (frame ||= requestAnimationFrame(update))
    window.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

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
    <header className={`${styles.header} ${away ? styles.away : ''}`}>
      <div className={styles.row}>
        <a className={styles.brand} href="#inicio" onClick={go('inicio')}>
          {profile.firstName} {profile.lastName}
        </a>
        <button className={styles.toggle} aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}>
          {open ? 'Fechar' : 'Menu'}
        </button>
        <nav id="menu" className={`${styles.menu} ${open ? styles.open : ''}`} aria-label="Principal">
          {menu.map((m) => (
            <a key={m.id} href={`#${m.id}`} aria-current={active === m.id ? 'true' : undefined} onClick={go(m.id)}>
              {m.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  )
}
