import { useEffect, useId, useRef } from 'react'
import { scratch } from '../audio/record'
import { onBeat, useVinyl } from '../audio/store'
import { prefersReducedMotion } from '../motion/prefs'
import styles from './Gramophone.module.css'

/**
 * A vitrola como personagem de desenho animado de borracha dos anos 1930: gabinete de
 * madeira com rosto (olhos "de torta", que seguem o ponteiro), perninhas de mangueira e
 * sapatões, corneta de latão em flor e o disco girando por cima. Tudo em traço de nanquim
 * com sombra chapada, e o traço "ferve" de leve, como desenho refeito quadro a quadro.
 *
 * Tocando, ela canta: o corpo achata e estica na batida, a corneta pulsa, os pés batem
 * alternados, a boca abre a cada tempo e a manivela gira. Clicar toca ou pausa; arrastar o
 * disco arranha. Com "reduzir movimento", fica parada (o disco ainda gira devagar).
 */
export function Gramophone({ label, art }: { label: string; art: string }) {
  const svg = useRef<SVGSVGElement>(null)
  const id = useId().replace(/:/g, '')
  const playing = useVinyl((s) => s.playing)
  const fast = useVinyl((s) => s.fast)
  const live = useRef({ playing, fast })
  live.current = { playing, fast }

  useEffect(() => {
    const root = svg.current!
    const q = <T extends Element>(k: string) => root.querySelector<T>(`[data-g="${k}"]`)!
    const body = q<SVGGElement>('body')
    const bell = q<SVGGElement>('bell')
    const disc = q<SVGGElement>('disc')
    const arm = q<SVGGElement>('arm')
    const crank = q<SVGGElement>('crank')
    const legs = [q<SVGGElement>('legL'), q<SVGGElement>('legR')]
    const legPaths = [q<SVGPathElement>('hoseL'), q<SVGPathElement>('hoseR')]
    const pupils = [q<SVGGElement>('pupilL'), q<SVGGElement>('pupilR')]
    const lids = q<SVGGElement>('lids')
    const mouthShut = q<SVGPathElement>('shut')
    const mouthOpen = q<SVGGElement>('open')
    const boil = root.querySelector<SVGFETurbulenceElement>('feTurbulence')!
    const calm = prefersReducedMotion()

    let pulse = 0
    let beats = 0
    let angle = 0
    let spin = 0
    let armAngle = -26
    let crankAngle = 0
    let blinkAt = performance.now() + 2500
    let boilAt = 0
    let look: [number, number] = [0, 0]
    let aim: [number, number] = [0, 0]
    let visible = false
    let frame = 0
    let idle = 0
    let before = 0
    // arrastar o disco
    let held = false
    let moved = 0
    let lastA = 0
    let lastT = 0
    let heard = 0
    let flung = 0

    const offBeat = onBeat(() => {
      pulse = 1
      beats++
      wake()
    })

    const step = (time: number) => {
      frame = 0
      const dt = Math.min(0.05, before ? (time - before) / 1000 : 0.016)
      before = time
      const { playing: on, fast: quick } = live.current
      const t = time / 1000
      pulse = Math.max(0, pulse - dt * 3.2)
      const p = calm ? 0 : pulse
      const kick = p * p

      // o corpo: achata na batida e estica de volta; parado, só respira
      const sy = 1 - kick * 0.08 + (calm ? 0 : Math.sin(t * 2.2) * 0.012)
      body.setAttribute('transform', `translate(200 352) scale(${(1 / sy).toFixed(4)} ${sy.toFixed(4)}) rotate(${(on && !calm ? Math.sin(t * 4.4) * 1.6 : 0).toFixed(2)}) translate(-200 -352)`)
      // a corneta pulsa a partir da garganta
      bell.setAttribute('transform', `translate(176 150) scale(${(1 + kick * 0.09).toFixed(4)}) rotate(${(on && !calm ? Math.sin(t * 2.2) * 3 : 0).toFixed(2)}) translate(-176 -150)`)
      // os pés batem alternados no tempo
      legs.forEach((leg, i) => {
        const up = on && !calm && beats % 2 === i ? kick * 14 : 0
        leg.setAttribute('transform', `translate(0 ${(-up).toFixed(2)})`)
        const x = i ? 262 : 138
        legPaths[i].setAttribute('d', `M${x} 346 Q${x + (i ? 10 : -10)} ${368 - up * 0.5} ${x + (i ? 6 : -6)} ${388 - up}`)
      })
      // o disco: gira na rotação certa; solto, desacelera
      if (!held) {
        const target = on ? (quick ? 270 : 198) : 0
        spin += (target - spin) * Math.min(1, dt * (on ? 2.4 : 1.4)) + flung
        flung *= 0.9
        angle += spin * dt
      }
      disc.setAttribute('transform', `rotate(${(angle % 360).toFixed(2)})`)
      armAngle += ((on ? 0 : -26) - armAngle) * Math.min(1, dt * 4)
      arm.setAttribute('transform', `rotate(${armAngle.toFixed(2)} 318 206)`)
      if (on) crankAngle += dt * 220
      crank.setAttribute('transform', `rotate(${crankAngle.toFixed(1)} 330 292)`)
      // o rosto: olhos no ponteiro, piscadas, boca cantando na batida
      look = [look[0] + (aim[0] - look[0]) * Math.min(1, dt * 8), look[1] + (aim[1] - look[1]) * Math.min(1, dt * 8)]
      pupils.forEach((pu) => pu.setAttribute('transform', `translate(${(look[0] * 7).toFixed(2)} ${(look[1] * 8).toFixed(2)})`))
      const now = performance.now()
      if (now > blinkAt + 140) blinkAt = now + 2200 + Math.random() * 3200
      lids.style.opacity = now > blinkAt && now < blinkAt + 140 ? '1' : '0'
      const sing = on && (calm || p > 0.25)
      mouthShut.style.opacity = sing ? '0' : '1'
      mouthOpen.style.opacity = sing ? '1' : '0'
      mouthOpen.setAttribute('transform', `translate(200 322) scale(1 ${(0.6 + p * 0.5).toFixed(3)}) translate(-200 -322)`)
      // o traço ferve: o ruído que entorta as linhas muda umas oito vezes por segundo
      if (!calm && now > boilAt) {
        boilAt = now + 125
        boil.setAttribute('seed', String(1 + Math.floor(Math.random() * 6)))
      }
      const moving = on || held || pulse > 0 || Math.abs(spin) > 1 || Math.abs(armAngle - (on ? 0 : -26)) > 0.1
      if (visible && (moving || !calm)) frame = requestAnimationFrame(step)
      else before = 0
    }
    const wake = () => {
      if (idle) {
        window.clearTimeout(idle)
        idle = 0
      }
      if (!frame && visible) frame = requestAnimationFrame(step)
    }

    const watch = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting
      if (visible) wake()
    })
    watch.observe(root)

    // coordenadas do desenho a partir do ponteiro
    const local = (e: PointerEvent) => {
      const r = root.getBoundingClientRect()
      return [((e.clientX - r.left) / r.width) * 400, ((e.clientY - r.top) / r.height) * 426] as const
    }
    /** o ângulo do ponteiro em volta do centro do disco (o disco é uma elipse achatada) */
    const discAngle = (x: number, y: number) => (Math.atan2((y - 214) / 0.2, x - 200) * 180) / Math.PI
    const onDisc = (x: number, y: number) => ((x - 200) / 100) ** 2 + ((y - 214) / 22) ** 2 < 1
    const down = (e: PointerEvent) => {
      const [x, y] = local(e)
      moved = 0
      if (!onDisc(x, y)) return
      held = true
      root.setPointerCapture(e.pointerId)
      lastA = discAngle(x, y)
      lastT = e.timeStamp
      spin = 0
      wake()
    }
    const move = (e: PointerEvent) => {
      const [x, y] = local(e)
      const r = root.getBoundingClientRect()
      aim = [Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.7))), Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.66)) / (r.height * 0.7)))]
      root.style.cursor = held ? 'grabbing' : onDisc(x, y) ? 'grab' : 'pointer'
      wake()
      if (!held) return
      let d = discAngle(x, y) - lastA
      if (d > 180) d -= 360
      if (d < -180) d += 360
      const dt = Math.max(0.008, (e.timeStamp - lastT) / 1000)
      angle += d
      moved += Math.abs(d)
      const speed = d / dt
      lastA += d
      lastT = e.timeStamp
      if (Math.abs(speed) > 60 && e.timeStamp - heard > 70) {
        heard = e.timeStamp
        scratch(speed)
      }
      flung = speed * 0.02
    }
    const up = (e: PointerEvent) => {
      if (held) {
        held = false
        root.releasePointerCapture?.(e.pointerId)
        if (moved < 4) useVinyl.getState().toggle()
        return
      }
      useVinyl.getState().toggle()
    }
    const leave = () => (aim = [0, 0])
    root.addEventListener('pointerdown', down)
    root.addEventListener('pointermove', move)
    root.addEventListener('pointerup', up)
    root.addEventListener('pointerleave', leave)
    window.addEventListener('pointermove', move, { passive: true })
    wake()
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(idle)
      offBeat()
      watch.disconnect()
      root.removeEventListener('pointerdown', down)
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerup', up)
      root.removeEventListener('pointerleave', leave)
      window.removeEventListener('pointermove', move)
    }
  }, [])

  const ink = 'var(--graphite)'
  return (
    <svg ref={svg} className={styles.gramophone} viewBox="0 0 400 426" role="img" aria-label="Vitrola de desenho animado antigo, com rosto, corneta de latão e perninhas; clique para tocar ou pausar, arraste o disco para arranhar">
      <defs>
        {/* o traço que ferve: um ruído suave entorta as linhas de leve */}
        <filter id={`boil-${id}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="1" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" />
        </filter>
        <clipPath id={`label-${id}`}>
          <circle r="30" />
        </clipPath>
        <radialGradient id={`brass-${id}`} cx="0.42" cy="0.38" r="0.7">
          <stop offset="0" stopColor="#fff2b8" />
          <stop offset="0.35" stopColor="#f6c64c" />
          <stop offset="0.36" stopColor="#e2a531" />
          <stop offset="0.72" stopColor="#e2a531" />
          <stop offset="0.73" stopColor="#b97a1c" />
        </radialGradient>
      </defs>

      <g filter={`url(#boil-${id})`} stroke={ink} strokeLinejoin="round" strokeLinecap="round">
        {/* sombra no chão */}
        <ellipse cx="200" cy="404" rx="150" ry="13" fill={ink} opacity="0.18" stroke="none" />

        {/* perninhas de mangueira e sapatões */}
        {[0, 1].map((i) => (
          <g key={i} data-g={i ? 'legR' : 'legL'}>
            <path data-g={i ? 'hoseR' : 'hoseL'} d={i ? 'M262 346 Q272 368 268 388' : 'M138 346 Q128 368 132 388'} fill="none" strokeWidth="13" />
            <ellipse cx={i ? 282 : 118} cy="395" rx="30" ry="13" fill="#2a2236" strokeWidth="4" />
            <ellipse cx={i ? 272 : 108} cy="390" rx="9" ry="3.6" fill="#fff" stroke="none" opacity="0.8" />
          </g>
        ))}

        <g data-g="body">
          {/* a corneta em flor, atrás */}
          <path d="M128 214 C112 182 120 150 160 134" fill="none" strokeWidth="22" />
          <path d="M128 214 C112 182 120 150 160 134" fill="none" stroke="#e2a531" strokeWidth="14" />
          <path d="M128 214 C112 182 120 150 160 134" fill="none" stroke="#fff2b8" strokeWidth="4" opacity="0.8" />
          <g data-g="bell">
            <path
              d="M160 150 C150 110 168 52 228 34 C270 22 330 34 352 66 C372 96 352 132 316 142 C280 152 230 150 196 162 Z"
              fill={`url(#brass-${id})`}
              strokeWidth="5"
            />
            {/* as pétalas da flor */}
            <path d="M196 158 C230 120 262 76 300 50 M196 158 C240 128 300 108 344 92 M196 158 C222 108 230 70 236 40 M196 158 C246 140 296 138 330 130" fill="none" strokeWidth="2.6" opacity="0.7" />
            {/* a garganta escura */}
            <ellipse cx="206" cy="150" rx="22" ry="14" fill="#5a3a12" strokeWidth="4" transform="rotate(-28 206 150)" />
            <path d="M232 46 C262 36 300 38 322 52" fill="none" stroke="#fff8d6" strokeWidth="5" opacity="0.9" />
          </g>

          {/* o gabinete de madeira */}
          <path d="M98 206 L302 206 L322 230 L78 230 Z" fill="#e39a5a" strokeWidth="5" />
          <rect x="78" y="228" width="244" height="124" rx="20" fill="#c9733a" strokeWidth="5" />
          <path d="M92 240 L92 340" stroke="#e8a264" strokeWidth="6" opacity="0.8" />
          <path d="M300 236 Q318 290 300 344" fill="none" stroke="#8f4a22" strokeWidth="10" opacity="0.55" />
          <path d="M86 244 L314 244" fill="none" stroke="#f6c64c" strokeWidth="4" />

          {/* o disco e o prato */}
          <ellipse cx="200" cy="216" rx="104" ry="22" fill="#3b2a1e" strokeWidth="4" />
          <g transform="translate(200 213) scale(1 0.2)">
            <g data-g="disc">
              <circle r="98" fill="#1d1828" strokeWidth="5" />
              {[86, 74, 62, 50].map((r) => (
                <circle key={r} r={r} fill="none" stroke="#3e3654" strokeWidth="2.4" />
              ))}
              <path d="M-80 -40 A90 90 0 0 1 -30 -84" fill="none" stroke="#8a84a8" strokeWidth="6" opacity="0.7" />
              <circle r="32" fill={label} strokeWidth="3" />
              {art && <image href={art} x="-30" y="-30" width="60" height="60" clipPath={`url(#label-${id})`} preserveAspectRatio="xMidYMid slice" />}
              <circle r="4" fill="#f3e7cf" strokeWidth="1.5" />
            </g>
          </g>

          {/* o braço da agulha */}
          <g data-g="arm">
            <path d="M318 206 C316 190 290 184 246 206" fill="none" strokeWidth="9" />
            <path d="M318 206 C316 190 290 184 246 206" fill="none" stroke="#e2a531" strokeWidth="4" />
            <rect x="236" y="200" width="16" height="12" rx="3" fill="#e2a531" strokeWidth="3" />
          </g>
          <circle cx="318" cy="206" r="9" fill="#f6c64c" strokeWidth="3.5" />

          {/* a manivela */}
          <g data-g="crank">
            <path d="M330 292 L352 292 L352 274" fill="none" strokeWidth="6" />
            <rect x="346" y="262" width="12" height="16" rx="5" fill="#e8394f" strokeWidth="3" />
          </g>
          <circle cx="328" cy="292" r="6" fill="#f6c64c" strokeWidth="3" />

          {/* o rosto */}
          {[160, 240].map((x, i) => (
            <g key={x}>
              <ellipse cx={x} cy="282" rx="21" ry="27" fill="#fffdf4" strokeWidth="4.5" />
              <g data-g={i ? 'pupilR' : 'pupilL'}>
                {/* olho "de torta": a pupila com a fatia cortada */}
                <path d={`M${x} ${286} m-9 0 a9 14 0 1 0 18 0 a9 14 0 1 0 -18 0`} fill={ink} stroke="none" />
                <path d={`M${x} ${284} L${x + 9} ${274} L${x + 10} ${282} Z`} fill="#fffdf4" stroke="none" />
              </g>
            </g>
          ))}
          <g data-g="lids" style={{ opacity: 0 }}>
            {[160, 240].map((x) => (
              <ellipse key={x} cx={x} cy="282" rx="21" ry="27" fill="#c9733a" strokeWidth="4.5" />
            ))}
          </g>
          <ellipse cx="130" cy="312" rx="11" ry="7" fill="#ff7d96" stroke="none" opacity="0.65" />
          <ellipse cx="270" cy="312" rx="11" ry="7" fill="#ff7d96" stroke="none" opacity="0.65" />
          <path data-g="shut" d="M176 318 Q200 340 224 318" fill="none" strokeWidth="5" />
          <g data-g="open" style={{ opacity: 0 }}>
            <path d="M172 314 Q200 352 228 314 Z" fill="#5a1626" strokeWidth="5" />
            <path d="M186 330 Q200 344 214 330 Q200 322 186 330 Z" fill="#ff6f86" stroke="none" />
          </g>
        </g>
      </g>
    </svg>
  )
}
