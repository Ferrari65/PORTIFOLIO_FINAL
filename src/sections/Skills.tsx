import { useRef, useState } from 'react'
import { journey, skills } from '../content/site'
import { mulberry32 } from '../lib/rng'
import { prefersReducedMotion } from '../motion/prefs'
import { gsap, ScrollTrigger } from '../motion/scroll'
import { revealTitle } from '../motion/split'
import { usePaint } from '../paint/store'
import { paints } from '../styles/palette'
import { useReveal } from './useReveal'
import { sfx } from '../audio/sfx'
import styles from './Skills.module.css'

const TONES: Record<string, string> = { work: paints.action, other: paints.fresh, study: paints.sun }
const HUBS: Record<string, string> = { work: 'No dia a dia', other: 'No repertório', study: 'A lápis' }
const NAMES: Record<string, string> = { [paints.action]: 'violeta', [paints.title]: 'vermelho', [paints.sun]: 'amarelo', [paints.fresh]: 'verde-água' }
const focus = journey.find((j) => j.title === 'Estudos atuais')
/** as palavras gigantes que atravessam o fundo */
const BACKDROP = ['Dados', 'Mapas', 'Automação', 'IA', 'Web']

/** o que se liga a quê: as conexões pintadas entre as ferramentas */
const LINKS: [string, string][] = [
  ['Python', 'ArcPy'],
  ['ArcPy', 'ArcGIS Pro'],
  ['ArcGIS Pro', 'Geoprocessamento'],
  ['QGIS', 'Geoprocessamento'],
  ['SQL', 'Oracle Database'],
  ['Oracle Database', 'ETL'],
  ['Python', 'APIs'],
  ['Python', 'Automação'],
  ['Automação', 'n8n'],
  ['Automação', 'Power Automate'],
  ['Power Automate', 'Power Apps'],
  ['Excel', 'Power Query'],
  ['Power Query', 'ETL'],
  ['ETL', 'Visualização de dados'],
  ['JavaScript', 'HTML'],
  ['HTML', 'CSS'],
  ['JavaScript', 'React Flow'],
  ['Git', 'GitHub'],
  ['VS Code', 'Git'],
  ['Claude Code', 'Agentes de IA'],
  ['LLMs', 'Agentes de IA'],
  ['Agentes de IA', 'MCP'],
  ['MCP', 'Agent Skills'],
  ['LLMs', 'Prompt Engineering'],
  ['Prompt Engineering', 'Context Engineering'],
  ['n8n', 'Orquestração de workflows'],
  ['APIs', 'MCP'],
]
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')

/** onde fica o centro de cada sistema, em frações do palco */
const CENTERS: Record<string, [number, number]> = { work: [0.26, 0.47], other: [0.74, 0.42], study: [0.5, 0.8] }

/**
 * Distribui as etiquetas de um sistema em anéis elípticos em volta do planeta, cada uma
 * ocupando um arco proporcional à sua largura. Devolve as posições (canto superior esquerdo).
 */
function rings(sizes: { w: number; h: number }[], cx: number, cy: number, hub: number, seed: number) {
  const rng = mulberry32(seed)
  const out: { x: number; y: number }[] = []
  let k = 0
  let ring = 0
  while (k < sizes.length) {
    const rx = hub + 92 + ring * 118
    const ry = hub * 0.72 + 50 + ring * 64
    const perimeter = 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2)
    // quantas cabem neste anel
    let used = 0
    const fit: number[] = []
    for (let j = k; j < sizes.length; j++) {
      const need = sizes[j].w + 26
      if (used + need > perimeter * 0.92 && fit.length) break
      used += need
      fit.push(j)
    }
    let angle = rng() * Math.PI * 2
    const spare = (perimeter - used) / fit.length
    for (const j of fit) {
      const arc = (sizes[j].w + 26 + spare) / perimeter
      const a = angle + arc * Math.PI
      out[j] = { x: cx + Math.cos(a) * rx - sizes[j].w / 2, y: cy + Math.sin(a) * ry - sizes[j].h / 2 }
      angle += arc * Math.PI * 2
    }
    k += fit.length
    ring++
  }
  return out
}

/**
 * A constelação de competências. No computador, a sala fica presa enquanto a rolagem monta
 * a composição: as ferramentas chegam espalhadas em 3D, de longe e de perto, giram e se
 * assentam em anéis em volta de três planetas; os planetas nascem com o contador subindo;
 * raios ligam cada planeta às suas ferramentas e linhas de tinta ligam as ferramentas que
 * trabalham juntas. Ao fundo, palavras gigantes atravessam a tela. Depois de montada, a
 * constelação responde ao ponteiro: as etiquetas vizinhas são atraídas como ímã, e apontar
 * uma acende as conexões dela. Clicar leva a tinta da etiqueta ao pincel de quem visita.
 *
 * No celular e com "reduzir movimento", vira uma lista em blocos, sem prender a tela.
 */
export function Skills() {
  const [picked, setPicked] = useState('')
  const [hot, setHot] = useState<string | null>(null)
  const stage = useRef<HTMLDivElement>(null)

  const ref = useReveal<HTMLElement>((el) => {
    revealTitle(el.querySelector('h2')!)
    const box = stage.current!
    const calm = prefersReducedMotion()
    const media = gsap.matchMedia()

    // ---- celular ou calmo: blocos simples, que se montam ao entrar ----
    media.add('(max-width: 899px)', () => {
      if (calm) return
      box.querySelectorAll<HTMLElement>('[data-system]').forEach((sys, s) => {
        const rng = mulberry32(s + 3)
        gsap.from(sys.querySelectorAll('[data-token]'), {
          x: () => (rng() - 0.5) * window.innerWidth,
          y: () => (rng() - 0.2) * 300,
          rotate: () => (rng() - 0.5) * 220,
          scale: 0.3,
          opacity: 0,
          ease: 'power3.out',
          stagger: { each: 0.05, from: 'random' },
          scrollTrigger: { trigger: sys, start: 'top 92%', end: 'top 45%', scrub: 0.7 },
        })
        gsap.from(sys.querySelector('[data-hub]'), { scale: 0, rotate: -120, ease: 'back.out(2)', scrollTrigger: { trigger: sys, start: 'top 90%', end: 'top 60%', scrub: 0.7 } })
      })
    })

    // ---- computador: a constelação presa à tela ----
    media.add('(min-width: 900px)', () => {
      box.dataset.sky = ''
      const systems = [...box.querySelectorAll<HTMLElement>('[data-system]')]
      const svg = box.querySelector<SVGSVGElement>('[data-lines]')!

      /** posiciona tudo e redesenha as linhas para o tamanho atual do palco */
      const layout = () => {
        const W = box.clientWidth
        const H = box.clientHeight
        const headEl = box.querySelector<HTMLElement>('[data-head]')!
        const top = headEl.offsetTop + headEl.offsetHeight + 18
        const centers: Record<string, [number, number]> = {}
        systems.forEach((sys, s) => {
          const id = sys.dataset.system!
          const [fx, fy] = CENTERS[id]
          const cx = fx * W
          const cy = top + fy * (H - top - 40)
          centers[id] = [cx, cy]
          const hub = sys.querySelector<HTMLElement>('[data-hub]')!
          const hr = hub.offsetWidth / 2
          hub.style.left = `${cx - hr}px`
          hub.style.top = `${cy - hub.offsetHeight / 2}px`
          const tokens = [...sys.querySelectorAll<HTMLElement>('[data-slot]')]
          const sizes = tokens.map((t) => ({ w: t.offsetWidth, h: t.offsetHeight }))
          const spots = rings(sizes, cx, cy, hr, s * 17 + 4)
          tokens.forEach((t, j) => {
            t.style.left = `${Math.max(8, Math.min(W - sizes[j].w - 8, spots[j].x))}px`
            t.style.top = `${Math.max(top, Math.min(H - sizes[j].h - 12, spots[j].y))}px`
          })
        })
        // ninguém em cima de ninguém: empurra as etiquetas sobrepostas (entre si e dos planetas)
        const boxes = [...box.querySelectorAll<HTMLElement>('[data-slot]')].map((el) => ({ el, x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: el.offsetWidth, h: el.offsetHeight }))
        const planets = systems.map((sys) => {
          const h = sys.querySelector<HTMLElement>('[data-hub]')!
          return { x: parseFloat(h.style.left) - 12, y: parseFloat(h.style.top) - 12, w: h.offsetWidth + 24, h: h.offsetHeight + 24 }
        })
        const GAP = 8
        type Rect = { x: number; y: number; w: number; h: number }
        /** quanto `a` precisa andar para sair de cima de `b`, pelo eixo mais curto */
        const overlap = (a: Rect, b: Rect): [number, number] | null => {
          const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + GAP
          const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + GAP
          if (ox <= 0 || oy <= 0) return null
          return oy < ox ? [0, a.y + a.h / 2 < b.y + b.h / 2 ? -oy : oy] : [a.x + a.w / 2 < b.x + b.w / 2 ? -ox : ox, 0]
        }
        for (let round = 0; round < 80; round++) {
          let moved = false
          for (let i = 0; i < boxes.length; i++) {
            const a = boxes[i]
            // entre etiquetas, cada uma anda metade para o seu lado
            for (let j = i + 1; j < boxes.length; j++) {
              const d = overlap(a, boxes[j])
              if (!d) continue
              moved = true
              a.x += d[0] / 2
              a.y += d[1] / 2
              boxes[j].x -= d[0] / 2
              boxes[j].y -= d[1] / 2
            }
            // de um planeta, a etiqueta sai inteira
            for (const p of planets) {
              const d = overlap(a, p)
              if (!d) continue
              moved = true
              a.x += d[0]
              a.y += d[1]
            }
            boxes[i].x = Math.max(8, Math.min(W - boxes[i].w - 8, boxes[i].x))
            boxes[i].y = Math.max(top, Math.min(H - boxes[i].h - 60, boxes[i].y))
          }
          if (!moved) break
        }
        for (const b of boxes) {
          b.el.style.left = `${b.x}px`
          b.el.style.top = `${b.y}px`
        }
        // raios (planeta → ferramenta) e conexões (ferramenta → ferramenta)
        const at = (name: string) => {
          const t = box.querySelector<HTMLElement>(`[data-slot="${slug(name)}"]`)
          return t ? [t.offsetLeft + t.offsetWidth / 2, t.offsetTop + t.offsetHeight / 2] : null
        }
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
        svg.querySelectorAll<SVGPathElement>('[data-spoke]').forEach((path) => {
          const [cx, cy] = centers[path.dataset.spoke!]
          const p = at(path.dataset.to!)
          if (p) path.setAttribute('d', `M${cx} ${cy} Q${(cx + p[0]) / 2 + (p[1] - cy) * 0.12} ${(cy + p[1]) / 2 - (p[0] - cx) * 0.12} ${p[0]} ${p[1]}`)
        })
        svg.querySelectorAll<SVGPathElement>('[data-link]').forEach((path) => {
          const [a, b] = path.dataset.link!.split('|')
          const p = at(a)
          const q = at(b)
          if (!p || !q) return
          const bend = 0.22
          path.setAttribute('d', `M${p[0]} ${p[1]} Q${(p[0] + q[0]) / 2 - (q[1] - p[1]) * bend} ${(p[1] + q[1]) / 2 + (q[0] - p[0]) * bend} ${q[0]} ${q[1]}`)
        })
      }
      layout()
      const resize = new ResizeObserver(() => {
        layout()
        ScrollTrigger.refresh()
      })
      resize.observe(box)
      if (calm) {
        gsap.set(svg.querySelectorAll('path'), { strokeDashoffset: 0 })
        return () => resize.disconnect()
      }

      // ---- a linha do tempo: a chegada acontece enquanto a sala se aproxima; presa, ela se liga ----
      const arrive = gsap.timeline({ defaults: { ease: 'power3.out' } })
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      const tokens = box.querySelectorAll<HTMLElement>('[data-token]')
      const rng = mulberry32(42)
      // 1. as ferramentas chegam explodidas, de todas as distâncias, e se assentam
      arrive.fromTo(
        tokens,
        {
          x: () => (rng() - 0.5) * window.innerWidth * 1.3,
          y: () => (rng() - 0.5) * window.innerHeight * 1.3,
          z: () => -1400 + rng() * 1700,
          rotationX: () => (rng() - 0.5) * 220,
          rotationY: () => (rng() - 0.5) * 220,
          rotate: () => (rng() - 0.5) * 120,
          autoAlpha: 0,
        },
        { x: 0, y: 0, z: 0, rotationX: 0, rotationY: 0, rotate: 0, autoAlpha: 1, duration: 4, stagger: { amount: 2.2, from: 'random' } },
        0,
      )
      // 2. os planetas nascem com um estalo e o contador sobe
      box.querySelectorAll<HTMLElement>('[data-hub]').forEach((hub, i) => {
        arrive.fromTo(hub, { scale: 0, rotate: -160 }, { scale: 1, rotate: 0, duration: 1.6, ease: 'back.out(2.2)' }, 2.6 + i * 0.5)
        const num = hub.querySelector<HTMLElement>('[data-count]')!
        const n = { v: 0 }
        arrive.to(n, { v: Number(num.dataset.count), duration: 1.4, ease: 'power2.out', onUpdate: () => (num.textContent = String(Math.round(n.v)).padStart(2, '0')) }, 2.8 + i * 0.5)
        arrive.call(() => sfx.pop(), [], 2.9 + i * 0.5)
      })
      arrive.fromTo(box.querySelector('[data-backdrop]'), { xPercent: 20 }, { xPercent: 0, duration: 6.2, ease: 'none' }, 0)
      ScrollTrigger.create({ trigger: box, start: 'top 90%', end: 'top top', scrub: 0.8, animation: arrive })

      // 3. presa: raios e conexões se desenham, como pinceladas
      tl.fromTo(svg.querySelectorAll('[data-spoke]'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.6, stagger: { amount: 1.2, from: 'random' }, ease: 'power2.inOut' }, 0)
      tl.call(() => sfx.swoosh(1), [], 0.1)
      tl.fromTo(svg.querySelectorAll('[data-link]'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.8, stagger: { amount: 1.8 }, ease: 'power2.inOut' }, 1.2)
      tl.call(() => sfx.chime(6), [], 1.4)
      // 4. a legenda e o foco atual
      tl.fromTo(box.querySelectorAll('[data-caption]'), { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1.2, stagger: 0.2 }, 3)
      tl.call(() => window.dispatchEvent(new CustomEvent('guache', { detail: 'constellation' })), [], 3.6)
      // as palavras do fundo seguem atravessando
      tl.fromTo(box.querySelector('[data-backdrop]'), { xPercent: 0 }, { xPercent: -36, duration: 5, ease: 'none' }, 0)

      // o pincel do animador: corre na ponta de cada conexão enquanto ela se desenha
      const brush = box.querySelector<HTMLElement>('[data-brush]')!
      const strokes = [...svg.querySelectorAll<SVGPathElement>('[data-link]')]
      const follow = () => {
        let tip: DOMPoint | null = null
        for (const path of strokes) {
          const off = Number(gsap.getProperty(path, 'strokeDashoffset'))
          if (off > 0.02 && off < 0.98) {
            tip = path.getPointAtLength(path.getTotalLength() * (1 - off))
            break
          }
        }
        if (!tip) return void (brush.style.opacity = '0')
        brush.style.opacity = '1'
        brush.style.transform = `translate(${tip.x.toFixed(1)}px, ${tip.y.toFixed(1)}px)`
      }
      ScrollTrigger.create({ trigger: box, start: 'top top', end: () => `+=${window.innerHeight * 0.9}`, pin: true, scrub: 0.9, animation: tl, invalidateOnRefresh: true })
      tl.eventCallback('onUpdate', follow)

      // ---- o ímã: etiquetas perto do ponteiro são puxadas para ele ----
      const slots = [...box.querySelectorAll<HTMLElement>('[data-slot]')]
      const pulls = slots.map((s) => ({ x: gsap.quickTo(s, '--px', { duration: 0.6, ease: 'power3.out' }), y: gsap.quickTo(s, '--py', { duration: 0.6, ease: 'power3.out' }) }))
      const magnet = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return
        const r = box.getBoundingClientRect()
        const mx = e.clientX - r.left
        const my = e.clientY - r.top
        slots.forEach((s, i) => {
          const cx = s.offsetLeft + s.offsetWidth / 2
          const cy = s.offsetTop + s.offsetHeight / 2
          const dx = mx - cx
          const dy = my - cy
          const d = Math.hypot(dx, dy)
          const f = d < 180 ? (1 - d / 180) * 0.28 : 0
          pulls[i].x(dx * f)
          pulls[i].y(dy * f)
        })
      }
      const release = () => pulls.forEach((p) => (p.x(0), p.y(0)))
      box.addEventListener('pointermove', magnet)
      box.addEventListener('pointerleave', release)
      return () => {
        resize.disconnect()
        box.removeEventListener('pointermove', magnet)
        box.removeEventListener('pointerleave', release)
        delete box.dataset.sky
      }
    })
    return () => media.revert()
  })

  const take = (color: string, item: string) => {
    usePaint.getState().setColor(color)
    sfx.splat()
    setPicked(`Tinta ${NAMES[color] ?? ''} no seu pincel, a mesma de ${item}.`)
    window.dispatchEvent(new CustomEvent('guache', { detail: 'picked' }))
  }

  const linked = (name: string) => !!hot && (hot === name || LINKS.some(([a, b]) => (a === hot && b === name) || (b === hot && a === name)))

  return (
    <section ref={ref} id="competencias" className={styles.skills} data-seam="5" aria-labelledby="comp-t">
      <div ref={stage} className={styles.stage} data-hot={hot ? '' : undefined}>
        {/* o título fica no alto do palco, junto da constelação */}
        <header className={styles.head} data-head>
          <h2 id="comp-t">Competências</h2>
          <p>
            Cada ferramenta ligada às outras com que trabalha. <span>Aponte uma para ver as conexões; clique para levar a tinta dela ao seu pincel.</span>
          </p>
        </header>
        <div className={styles.backdrop} data-backdrop aria-hidden="true">
          {BACKDROP.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>

        {/* o pincel que desenha as conexões */}
        <span className={styles.brush} data-brush aria-hidden="true">
          <svg viewBox="0 0 40 80">
            <path d="M20 4 C26 10 27 22 24 30 L16 30 C13 22 14 10 20 4 Z" fill="var(--graphite)" />
            <rect x="15" y="29" width="10" height="8" rx="1.5" fill="#d9a94e" stroke="var(--graphite)" strokeWidth="2" />
            <path d="M17 37 L23 37 L22 74 Q20 78 18 74 Z" fill="#c9733a" stroke="var(--graphite)" strokeWidth="2" />
          </svg>
        </span>
        <svg className={styles.lines} data-lines aria-hidden="true" preserveAspectRatio="none">
          {skills.map((g) =>
            g.items.map((item) => (
              <path key={`${g.id}-${item}`} data-spoke={g.id} data-to={item} pathLength={1} className={styles.spoke} style={{ '--tone': TONES[g.id] } as React.CSSProperties} data-on={hot === item || undefined} />
            )),
          )}
          {LINKS.map(([a, b]) => (
            <path key={`${a}|${b}`} data-link={`${a}|${b}`} pathLength={1} className={styles.link} data-on={hot === a || hot === b || undefined} />
          ))}
        </svg>

        {skills.map((group) => {
          const tone = TONES[group.id] ?? paints.action
          return (
            <div key={group.id} className={`${styles.system} ${styles[group.id]}`} data-system={group.id} style={{ '--tone': tone } as React.CSSProperties}>
              <div className={styles.hub} data-hub>
                <span className={styles.count} data-count={group.items.length}>
                  {String(group.items.length).padStart(2, '0')}
                </span>
                <h3>{HUBS[group.id] ?? group.title}</h3>
                <span className={styles.sr}>{group.title}</span>
              </div>
              <ul className={styles.tokens} aria-label={group.title}>
                {group.items.map((item) => (
                  <li key={item} className={styles.slot} data-slot={slug(item)} data-lit={linked(item) || undefined}>
                    {group.id === 'study' ? (
                      <span className={styles.token} data-token onPointerEnter={() => setHot(item)} onPointerLeave={() => setHot(null)}>
                        <span>{item}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={styles.token}
                        data-token
                        onClick={() => take(tone, item)}
                        onPointerEnter={() => setHot(item)}
                        onPointerLeave={() => setHot(null)}
                        onFocus={() => setHot(item)}
                        onBlur={() => setHot(null)}
                        aria-label={`${item}: pegar a tinta ${NAMES[tone] ?? ''}`}
                      >
                        <span>{item}</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )
        })}

        {focus && (
          <p className={styles.focus} data-caption>
            <span className={styles.pulse} aria-hidden="true" />
            <strong>Foco atual</strong> {focus.text}
          </p>
        )}
        <p className={styles.legend} data-caption aria-hidden="true">
          <i className={styles.legendSpoke} /> ferramenta do grupo <i className={styles.legendLink} /> trabalham juntas
        </p>
      </div>
      <p className={styles.status} role="status">
        {picked}
      </p>
    </section>
  )
}
