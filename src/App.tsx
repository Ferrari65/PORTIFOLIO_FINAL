import { lazy, Suspense, useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { Header } from './components/Header'
import { Hero } from './hero/Hero'
import { About } from './sections/About'
import { Projects } from './sections/Projects'
import { Skills } from './sections/Skills'
import { Journey } from './sections/Journey'
import { Contact } from './sections/Contact'
import { goTo, initScroll } from './motion/scroll'
import { usePaint } from './paint/store'
import { useShortcuts } from './paint/useShortcuts'

const AtelierMode = lazy(() => import('./paint/AtelierMode'))

export function App() {
  const painting = usePaint((s) => s.open)
  useEffect(() => initScroll(), [])
  useShortcuts()

  return (
    <MotionConfig reducedMotion="user">
      <a
        className="skip-link"
        href="#projetos"
        onClick={(e) => {
          e.preventDefault()
          goTo('projetos')
        }}
      >
        Ir para os projetos
      </a>
      <Header />
      <main>
        <Hero />
        <About />
        <Projects />
        <Skills />
        <Journey />
      </main>
      <Contact />
      {painting && (
        <Suspense fallback={null}>
          <AtelierMode />
        </Suspense>
      )}
    </MotionConfig>
  )
}
