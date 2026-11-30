import { lazy, Suspense, useEffect } from 'react'
import { LazyMotion, MotionConfig } from 'motion/react'
import { Curtain } from './components/Curtain'
import { Header } from './components/Header'
import { NowPlaying } from './components/NowPlaying'
import { PaintTrail } from './components/PaintTrail'
import { Pingo } from './mascot/Pingo'
import { Hero } from './hero/Hero'
import { About } from './sections/About'
import { Projects } from './sections/Projects'
import { Ribbon } from './sections/Ribbon'
import { Skills } from './sections/Skills'
import { Journey } from './sections/Journey'
import { Contact } from './sections/Contact'
import { goTo, initScroll } from './motion/scroll'
import { initSeams } from './motion/seam'
import { usePaint } from './paint/store'
import { useShortcuts } from './paint/useShortcuts'

const AtelierMode = lazy(() => import('./paint/AtelierMode'))
const motionFeatures = () => import('./motion/features').then((m) => m.default)

export function App() {
  const painting = usePaint((s) => s.open)
  useEffect(() => initScroll(), [])
  useEffect(() => initSeams(), [])
  useShortcuts()

  return (
    <LazyMotion features={motionFeatures} strict>
      <MotionConfig reducedMotion="user">
        <a
          className="skip-link"
          href="#projetos"
          onClick={(e) => {
            e.preventDefault()
            goTo('projetos', { curtain: false })
          }}
        >
          Ir para os projetos
        </a>
        <Header />
        <main>
          <Hero />
          <About />
          <Ribbon />
          <Projects />
          <Skills />
          <Journey />
        </main>
        <Contact />
        <Curtain />
        <NowPlaying />
        <PaintTrail />
        <Pingo />
        {painting && (
          <Suspense fallback={null}>
            <AtelierMode />
          </Suspense>
        )}
      </MotionConfig>
    </LazyMotion>
  )
}
