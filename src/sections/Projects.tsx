import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'motion/react'
import { projects, projectsLede, type Project } from '../content/site'
import { mulberry32 } from '../lib/rng'
import { prefersReducedMotion } from '../motion/prefs'
import { gsap, ScrollTrigger, scrollToY } from '../motion/scroll'
import { revealTitle } from '../motion/split'
import { paints } from '../styles/palette'
import { ProjectDetail } from './ProjectDetail'
import { ProjectVisual } from './ProjectVisual'
import { useReveal } from './useReveal'
import { sfx } from '../audio/sfx'
import styles from './Projects.module.css'

/** os destaques ganham uma cena cada; os outros entram nos créditos */
const main = projects.filter((p) => p.featured)
const rest = projects.filter((p) => !p.featured)
const TONES = [paints.action, paints.title, paints.fresh, paints.sun]
/** de onde a tela de cada cena entra: direita, baixo, esquerda, cima */
const FROM = [
  { x: 38, y: 0, ry: -38, rx: 0 },
  { x: 0, y: 40, ry: 0, rx: 30 },
  { x: -38, y: 0, ry: 38, rx: 0 },
  { x: 0, y: -40, ry: 0, rx: -30 },
]
/** quanto a rolagem anda (em telas) por cena */
const PER_SCENE = 0.62
const UNIT = 10

/** Faixa de pincelada: bordas serrilhadas em cerdas dos dois lados, entre `l` e `r` (em %). */
function band(l: number, r: number, seed: number) {
  const rng = mulberry32(seed)
  const n = 22
  const right = Array.from({ length: n }, (_, i) => `${(r + (rng() - 0.5) * 9).toFixed(1)}% ${((i / (n - 1)) * 100).toFixed(1)}%`)
  const left = Array.from({ length: n }, (_, i) => `${(l + (rng() - 0.5) * 9).toFixed(1)}% ${(100 - (i / (n - 1)) * 100).toFixed(1)}%`)
  return `polygon(${right.join(', ')}, ${left.join(', ')})`
}

/** o título letra por letra; as camadas-fantasma repetem o texto para o rastro */
function Letters({ text, layer }: { text: string; layer: number }) {
  return (
    <span className={layer ? styles.ghost : styles.letters} data-layer={layer} aria-hidden={layer ? true : undefined}>
      {text.split(' ').map((word, w) => (
        <span key={w} className={styles.word}>
          {[...word].map((c, i) => (
            <span key={i} className={styles.char} data-char>
              {c}
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}

/**
 * A sala de projeção. A seção fica presa na tela e a rolagem vira a agulha de uma linha do
 * tempo (sem tomar a rolagem: parar de rolar para o filme, voltar rebobina). Cada projeto é
 * uma cena: uma pincelada na cor do projeto varre a tela e troca a cena; o número gigante
 * desliza ao fundo; o título chega letra por letra girando em 3D, com um rastro de fantasmas;
 * a tela do projeto se abre como uma janela que cresce, vinda de um lado diferente a cada
 * cena, enquanto a imagem por dentro faz o contra-zoom de uma câmera; o carimbo de status
 * bate na tela; as tecnologias voam espalhadas e se encaixam no lugar. No fim, os créditos
 * sobem com os projetos menores.
 *
 * Com "reduzir movimento" (e sem JavaScript de animação), tudo aparece empilhado e parado.
 */
export function Projects() {
  const [open, setOpen] = useState<Project | null>(null)
  const [still] = useState(() => prefersReducedMotion())
  const [scene, setScene] = useState(0)
  const film = useRef<HTMLDivElement>(null)
  const jump = useRef<(i: number) => void>(() => {})
  useEffect(() => {
    if (open) sfx.swoosh(1)
  }, [open])

  const ref = useReveal<HTMLElement>((el) => {
    revealTitle(el.querySelector('h2')!)
    if (still) return
    const stage = film.current!
    const scenes = [...stage.querySelectorAll<HTMLElement>('[data-scene]')]
    const wipes = [...stage.querySelectorAll<HTMLElement>('[data-wipe]')]
    const bar = stage.querySelector<HTMLElement>('[data-bar]')!
    const iris = stage.querySelector<HTMLElement>('[data-iris]')
    const sprockets = [...stage.querySelectorAll<HTMLElement>('[data-sprocket]')]
    const total = scenes.length
    const vw = () => window.innerWidth / 100
    const vh = () => window.innerHeight / 100

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
    // a cena 0 já começa montada um pouco antes de a sala travar (ver `intro` abaixo)
    gsap.set(scenes.slice(1), { autoAlpha: 0 })
    gsap.set(wipes, { clipPath: band(-60, -40, 1) })

    /** a claquete: desce quicando, abre, bate (com o estalo) e sobe de volta */
    const clapper = stage.querySelector<HTMLElement>('[data-clapper]')!
    const stick = stage.querySelector<SVGGElement>('[data-stick]')!
    const clap = (at: number, target: gsap.core.Timeline) => {
      target.fromTo(clapper, { yPercent: -170, rotate: -8 }, { yPercent: 0, rotate: 4, duration: 0.6, ease: 'back.out(2.2)', immediateRender: false }, at)
      target.fromTo(stick, { rotate: 0 }, { rotate: -32, duration: 0.3, ease: 'power2.out', svgOrigin: '10 34', immediateRender: false }, at + 0.3)
      target.to(stick, { rotate: 0, duration: 0.14, ease: 'power4.in', svgOrigin: '10 34' }, at + 0.65)
      target.call(() => sfx.clap(), [], at + 0.79)
      target.fromTo(clapper, { scaleY: 0.82, scaleX: 1.12 }, { scaleY: 1, scaleX: 1, duration: 0.6, ease: 'elastic.out(1.4, 0.35)', immediateRender: false }, at + 0.79)
      target.to(clapper, { yPercent: -170, rotate: -10, duration: 0.6, ease: 'back.in(1.8)' }, at + 1.9)
    }
    gsap.set(clapper, { yPercent: -170 })
    const enter = (s: HTMLElement, i: number, at: number, target: gsap.core.Timeline) => {
      const from = FROM[i % FROM.length]
      const chars = s.querySelectorAll('[data-layer="0"] [data-char]')
      const ghosts = [1, 2].map((g) => s.querySelectorAll(`[data-layer="${g}"] [data-char]`))
      const screen = s.querySelector('[data-screen]')!
      const shot = s.querySelector('[data-shot]')!
      const badges = s.querySelectorAll('[data-badge]')
      const rng = mulberry32(i * 31 + 7)
      const index = s.querySelector('[data-index]')
      const summary = s.querySelector('[data-summary]')
      const cta = s.querySelector('[data-cta]')
      // o número gigante desliza ao fundo durante toda a cena (parallax)
      if (index) target.fromTo(index, { xPercent: -40, opacity: 0 }, { xPercent: 10, opacity: 1, duration: UNIT * 0.95, ease: 'none' }, at)
      target.from(s.querySelector('[data-kicker]'), { x: -60, opacity: 0, duration: 1.2 }, at + 0.3)
      // o título: letras chegando de baixo, girando em 3D; os fantasmas vêm atrás e somem
      // letras de borracha: chegam esticadas e balançam até assentar
      target.from(chars, { yPercent: 130, rotateX: -95, scaleY: 1.6, scaleX: 0.7, opacity: 0, duration: 1.8, stagger: 0.07, ease: 'elastic.out(1, 0.5)' }, at + 0.5)
      ghosts.forEach((g, k) => {
        target.fromTo(g, { yPercent: 130, rotateX: -95, opacity: 0 }, { yPercent: 0, rotateX: 0, opacity: 0.5 - k * 0.2, duration: 1.8, stagger: 0.07, ease: 'elastic.out(1, 0.5)' }, at + 0.62 + k * 0.14)
        target.to(g, { opacity: 0, duration: 0.8, stagger: 0.03 }, at + 2.4 + k * 0.1)
      })
      // a tela: uma janela que cresce de dentro da composição, vinda de um lado, em perspectiva
      target.fromTo(
        screen,
        { clipPath: 'inset(42% 44% 42% 44% round 28px)', xPercent: from.x, yPercent: from.y, rotateY: from.ry, rotateX: from.rx, scale: 0.7 },
        { clipPath: 'inset(0% 0% 0% 0% round 20px)', xPercent: 0, yPercent: 0, rotateY: 0, rotateX: 0, scale: 1, duration: 3, ease: 'expo.out' },
        at + 0.4,
      )
      // e se revela como película: começa no nanquim sépia e a imagem aparece aos poucos (só
      // opacidade numa camada por cima: a GPU compõe sem redesenhar a imagem a cada quadro)
      const develop = s.querySelector('[data-develop]')
      if (develop) target.fromTo(develop, { opacity: 1 }, { opacity: 0, duration: 2.4, ease: 'sine.inOut' }, at + 0.6)
      // por dentro, a câmera faz o contra-zoom
      target.fromTo(shot, { scale: 1.5 }, { scale: 1.04, duration: 4.5, ease: 'power2.out' }, at + 0.4)
      const stamp = s.querySelector('[data-stamp]')
      if (stamp) {
        target.fromTo(stamp, { scale: 2.6, rotate: -28, opacity: 0 }, { scale: 1, rotate: -4, opacity: 1, duration: 0.7, ease: 'back.out(3)' }, at + 1.9)
        target.call(() => sfx.pop(), [], at + 2.05)
      }
      if (summary) target.from(summary, { y: 30, opacity: 0, clipPath: 'inset(0 0 100% 0)', duration: 1.4 }, at + 2.1)
      // as tecnologias: espalhadas pela sala, voam e se encaixam em fila
      badges.forEach((b, k) => {
        target.from(b, { x: (rng() - 0.5) * 80 * vw(), y: (rng() - 0.3) * 60 * vh(), rotate: (rng() - 0.5) * 300, scale: 0.4, opacity: 0, duration: 1.6, ease: 'power3.out' }, at + 2.4 + k * 0.18)
        // ao pousar, achata e volta como borracha
        target.fromTo(b, { scaleX: 1.35, scaleY: 0.62 }, { scaleX: 1, scaleY: 1, duration: 1, ease: 'elastic.out(1.2, 0.35)', immediateRender: false }, at + 4 + k * 0.18)
      })
      target.call(() => sfx.chime(i + 3), [], at + 2.4 + badges.length * 0.18 + 0.9)
      if (cta) target.from(cta, { scale: 0, rotate: -12, opacity: 0, duration: 0.8, ease: 'back.out(2.4)' }, at + 3.4)
      // a câmera respira enquanto a cena fica em cartaz
      target.to(screen, { yPercent: -3, rotateY: from.x ? -from.x * 0.08 : 3, duration: UNIT * 0.4, ease: 'sine.inOut' }, at + 4.5)
    }
    const leave = (s: HTMLElement, i: number, at: number) => {
      const from = FROM[i % FROM.length]
      tl.to(s.querySelectorAll('[data-layer="0"] [data-char]'), { yPercent: -120, rotateX: 80, opacity: 0, duration: 1, stagger: 0.03, ease: 'power3.in' }, at)
      tl.to(s.querySelectorAll('[data-badge]'), { y: () => -30 * vh(), x: () => (Math.random() - 0.5) * 40 * vw(), rotate: () => (Math.random() - 0.5) * 200, opacity: 0, duration: 1, stagger: 0.04, ease: 'power3.in' }, at)
      tl.to(s.querySelector('[data-screen]'), { scale: 0.82, xPercent: -from.x * 0.6, yPercent: -from.y * 0.6, rotateY: -from.ry * 0.5, opacity: 0.2, duration: 1.4, ease: 'power3.in' }, at)
      tl.to(s.querySelectorAll('[data-kicker], [data-summary], [data-stamp], [data-cta]'), { opacity: 0, y: -20, duration: 0.8, ease: 'power2.in' }, at)
    }

    scenes.forEach((s, i) => {
      const t0 = i * UNIT
      if (i === 0) {
        // a primeira cena se monta enquanto a sala se aproxima (antes de travar)
        const intro = gsap.timeline({ defaults: { ease: 'power3.out' } })
        enter(s, 0, 0, intro)
        clap(0.1, intro)
        ScrollTrigger.create({ trigger: stage, start: 'top 85%', end: 'top top', scrub: 0.8, animation: intro })
      } else if (s.dataset.credits !== undefined && iris) {
        // os créditos chegam pela íris: fecha num círculo, troca, reabre quicando
        tl.fromTo(iris, { '--r': 160 }, { '--r': 0, duration: 1.3, ease: 'power3.in' }, t0 - 1.3)
        tl.call(() => sfx.slide(-1, 0.5), [], t0 - 1.2)
        tl.set(scenes[i - 1], { autoAlpha: 0 }, t0)
        tl.set(s, { autoAlpha: 1 }, t0)
        tl.fromTo(iris, { '--r': 0 }, { '--r': 160, duration: 1.5, ease: 'back.out(1.4)' }, t0)
        tl.call(() => sfx.boing(), [], t0 + 0.1)
        enter(s, i, t0 + 0.4, tl)
      } else {
        // a pincelada da próxima cena varre a tela: cobre, troca, descobre
        const wipe = wipes[i - 1]
        tl.fromTo(wipe, { clipPath: band(-60, -40, i) }, { clipPath: band(-40, 130, i), duration: 1.3, ease: 'power2.inOut' }, t0 - 1.3)
        tl.call(() => sfx.swoosh(1), [], t0 - 1.2)
        tl.set(scenes[i - 1], { autoAlpha: 0 }, t0)
        tl.set(s, { autoAlpha: 1 }, t0)
        tl.to(wipe, { clipPath: band(130, 160, i), duration: 1.3, ease: 'power2.inOut' }, t0)
        enter(s, i, t0 + 0.4, tl)
        clap(t0 + 0.2, tl)
      }
      if (i < total - 1) leave(s, i, t0 + UNIT - 2.4)
    })
    tl.to({}, { duration: 1 }, total * UNIT - 1)

    const st = ScrollTrigger.create({
      trigger: stage,
      start: 'top top',
      end: () => `+=${total * PER_SCENE * window.innerHeight}`,
      pin: true,
      scrub: 0.9,
      animation: tl,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        bar.style.transform = `scaleX(${self.progress.toFixed(4)})`
        // a película passa no projetor: as perfurações correm com a rolagem
        const run = `translateY(${(-self.progress * 66).toFixed(2)}%)`
        sprockets.forEach((el) => (el.style.transform = run))
        const now = Math.min(total - 1, Math.floor((self.progress * tl.duration() + 1.3) / UNIT))
        setScene((old) => (old === now ? old : now))
      },
    })
    // ir direto a uma cena: rola até o meio dela (usado pelos pontos e pelo teclado)
    jump.current = (i: number) => {
      const t = Math.min(tl.duration(), i * UNIT + 5)
      scrollToY(st.start + (st.end - st.start) * (t / tl.duration()))
    }
  })

  const credits = rest.length > 0
  const all = [...main.map((p, i) => ({ p, i })), ...(credits ? [{ p: null, i: main.length }] : [])]

  return (
    <section ref={ref} id="projetos" className={styles.projects} data-seam="7" aria-labelledby="projetos-t">
      <div ref={film} className={styles.film} data-still={still || undefined}>
        {/* o letreiro do filme fica no alto da sala, junto das cenas */}
        <header className={styles.head}>
          <h2 id="projetos-t">Projetos</h2>
          <p>{projectsLede}</p>
        </header>
        {main.map((p, i) => {
          const n = String(projects.indexOf(p) + 1).padStart(2, '0')
          return (
            <article
              key={p.id}
              className={styles.scene}
              data-scene={i}
              style={{ '--tone': TONES[i % TONES.length] } as React.CSSProperties}
              aria-labelledby={`proj-${p.id}`}
              onFocus={() => scene !== i && jump.current(i)}
            >
              <span className={styles.index} data-index aria-hidden="true">
                {n}
              </span>
              <div className={styles.copy}>
                <p className={styles.kicker} data-kicker>
                  Cena {n} <span>·</span> {p.stack[0]}
                </p>
                <h3 id={`proj-${p.id}`} className={styles.title}>
                  <span className={styles.sr}>{p.title}</span>
                  <Letters text={p.title} layer={1} />
                  <Letters text={p.title} layer={2} />
                  <Letters text={p.title} layer={0} />
                </h3>
                {(p.result || p.status) && (
                  <p className={styles.stamp} data-stamp data-award={!!p.result || undefined}>
                    {p.result ?? p.status}
                  </p>
                )}
                <p className={styles.summary} data-summary>
                  {p.summary}
                </p>
                <ul className={styles.badges} aria-label="Tecnologias">
                  {p.stack.map((s) => (
                    <li key={s} data-badge>
                      {s}
                    </li>
                  ))}
                </ul>
                <button type="button" className={styles.cta} data-cta onClick={() => setOpen(p)} aria-haspopup="dialog" aria-label={`Ver detalhes de ${p.title}`}>
                  Ver detalhes <span aria-hidden="true">→</span>
                </button>
              </div>
              <button type="button" className={styles.screen} data-screen onClick={() => setOpen(p)} tabIndex={-1} aria-hidden="true">
                <span className={styles.shot} data-shot>
                  <ProjectVisual project={p} />
                </span>
                <span className={styles.develop} data-develop aria-hidden="true" />
              </button>
            </article>
          )
        })}

        {credits && (
          <article className={`${styles.scene} ${styles.credits}`} data-scene={main.length} data-credits style={{ '--tone': paints.action } as React.CSSProperties} aria-labelledby="proj-creditos" onFocus={() => scene !== main.length && jump.current(main.length)}>
            <div className={styles.roll}>
              <p className={styles.kicker} data-kicker>
                E também em cartaz
              </p>
              <h3 id="proj-creditos" className={styles.title}>
                <span className={styles.sr}>Outros projetos</span>
                <Letters text="Outros projetos" layer={1} />
                <Letters text="Outros projetos" layer={2} />
                <Letters text="Outros projetos" layer={0} />
              </h3>
              <ul className={styles.list}>
                {rest.map((p) => (
                  <li key={p.id} data-badge>
                    <button type="button" onClick={() => setOpen(p)} aria-haspopup="dialog" aria-label={`Ver detalhes de ${p.title}`}>
                      <strong>{p.title}</strong>
                      <span>{p.summary}</span>
                      <em aria-hidden="true">↗</em>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <span data-screen hidden />
            <span data-shot hidden />
          </article>
        )}

        {/* as pinceladas de transição, uma por troca de cena */}
        {main.slice(1).map((_, k) => (
          <div key={k} className={styles.wipe} data-wipe style={{ '--tone': TONES[(k + 1) % TONES.length] } as React.CSSProperties} aria-hidden="true" />
        ))}
        <div className={styles.iris} data-iris aria-hidden="true" />

        {/* as perfurações da película, dos dois lados */}
        <span className={`${styles.sprocket} ${styles.left}`} aria-hidden="true">
          <i data-sprocket />
        </span>
        <span className={`${styles.sprocket} ${styles.right}`} aria-hidden="true">
          <i data-sprocket />
        </span>

        {/* a claquete, que bate a cada cena */}
        <div className={styles.clapper} data-clapper aria-hidden="true">
          <svg viewBox="0 0 132 112">
            <g data-stick>
              <path d="M8 18 L126 10 L128 28 L10 34 Z" fill="#1e1b3a" stroke="#1e1b3a" strokeWidth="3" strokeLinejoin="round" />
              {[0, 1, 2, 3, 4].map((k) => (
                <path key={k} d={`M${22 + k * 22} 17 L${34 + k * 22} 16 L${26 + k * 22} 32 L${14 + k * 22} 33 Z`} fill="#f9eedb" />
              ))}
            </g>
            <rect x="8" y="36" width="118" height="70" rx="5" fill="#1e1b3a" stroke="#1e1b3a" strokeWidth="3" />
            {[0, 1, 2, 3, 4].map((k) => (
              <path key={k} d={`M${14 + k * 22} 38 L${26 + k * 22} 38 L${18 + k * 22} 50 L${8 + k * 22} 50 Z`} fill="#f9eedb" />
            ))}
            <path d="M16 74 L118 74" stroke="#f9eedb" strokeWidth="1.5" opacity="0.5" />
            <text x="67" y="69" textAnchor="middle" className={styles.chalk}>
              {scene < main.length ? `CENA ${String(scene + 1).padStart(2, '0')}` : 'CRÉDITOS'}
            </text>
            <text x="67" y="92" textAnchor="middle" className={styles.chalkSmall}>
              TOMADA 1 · ATELIÊ VIVO
            </text>
          </svg>
        </div>

        {/* a régua do filme: cena atual e atalhos */}
        <nav className={styles.reel} aria-label="Cenas dos projetos">
          <span className={styles.track}>
            <span className={styles.bar} data-bar />
          </span>
          <ol>
            {all.map(({ p, i }) => (
              <li key={i}>
                <button type="button" aria-current={scene === i || undefined} onClick={() => jump.current(i)} aria-label={`Ir para ${p ? p.title : 'outros projetos'}`}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <em>{p ? p.title : 'Créditos'}</em>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      {createPortal(
        <AnimatePresence>
          {open && (
            <ProjectDetail
              projects={projects}
              origin={open}
              onClose={() => {
                setOpen(null)
              }}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  )
}
