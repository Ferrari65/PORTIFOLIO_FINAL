import { useEffect, useRef } from 'react'
import { featuredTrack } from '../audio/featured'
import { sfx, useSound } from '../audio/sfx'
import { useVinyl } from '../audio/store'
import { about } from '../content/site'
import { prefersReducedMotion } from '../motion/prefs'
import { getStudio, usePaint } from '../paint/store'
import { CAT, createRig, type Mouth, type PoseInput, type Rig } from './rig'
import styles from './Pingo.module.css'

/**
 * Guache, o gato pintor do ateliê, em 3D (src/mascot/rig.ts). Ele não fica preso à tela: é
 * um ator que entra em cena nos momentos certos, faz a sua parte e sai.
 *
 * - Depois da abertura, um balde de tinta cai no chão da tela e ele salta lá de dentro.
 * - Nos títulos de Projetos e Competências, atravessa por cima das letras pintando cada uma.
 * - No gramofone, pula no botão e põe a trilha de Monsters, Inc.
 * - Na Trajetória, cruza a tela de calhambeque.
 * - No Contato, chega andando, senta e fica por ali; acena no fim da página e cochila se
 *   ninguém mexer em nada.
 *
 * A animação tem duas camadas. As cenas dizem onde o corpo está; por cima, uma camada de
 * física dá vida: passada com os pés firmes no chão (joelhos por cinemática inversa), tronco
 * que inclina e passa do ponto ao parar, e cabeça, orelhas, rabo e boina presos a molas, que
 * chegam atrasados e balançam (a "ação sobreposta" dos desenhos animados).
 *
 * Interações: ele segue o cursor com a cabeça; quando o cursor passa perto e rápido, as
 * pupilas dilatam e ele dá tapinhas nele; fazer carinho (passar o cursor por cima) faz ele
 * ronronar; cada clique provoca um susto, uma pirueta, um pulinho ou um respingo (cliques
 * demais o deixam tonto).
 *
 * Fora das cenas marcadas ele improvisa: espia pela beirada da tela quando a visitante para
 * para ler, chama para um pega-pega com o cursor, corre atrás de quem rola rápido demais,
 * aparece quando ela seleciona um trecho ou volta para a aba e responde a quem digita "miau".
 * Também comenta o quadro pronto, o e-mail copiado e o som ligado, chama para brincar quando
 * o cursor é sacudido, pede para ficar quando o cursor sai pelo alto da janela e, se ninguém
 * mexe em nada, chega bocejando e tira uma soneca no canto.
 *
 * Tudo é decorativo: fica sob o cabeçalho, só o próprio corpo recebe cliques e nada disto
 * acontece com "reduzir movimento". Os títulos que ele pinta nascem só no contorno; se ele
 * não puder vir, ganham a tinta sozinhos.
 */

const POKES = [
  'Ei! Patas fora do artista.',
  'Isso conta como interação? Que triste.',
  'Clica de novo. Te desafio.',
  'Tá bom, tá bom… rrrr. Mas só porque eu quis.',
  'Ops… respinguei em você. De propósito.',
]
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/** o crítico de arte: o que ele acha do que a visitante pinta */
const CRITIQUES = [
  'Hmm. Ousado. Errado, mas ousado.',
  'Isso é um gato? Se for, estou ofendido.',
  'Picasso levou anos pra desaprender a pintar. Você já chegou lá.',
  'Interessante uso do vazio. Ah, não… é tinta mesmo.',
  'Vou chamar de "Estudo nº 1: Por quê?".',
  'Mais uma pincelada e vira arte moderna. Ou acidente.',
  'Essa cor não combina com nada. Nem com ela mesma.',
  'Já pensou numa carreira em planilhas?',
  'Se apertar Ctrl+Z, ninguém fica sabendo. Só eu.',
  'Van Gogh cortou a orelha por menos.',
  'Lindo! …é o que eu diria se mentisse.',
]
const CLOSINGS = ['Deixa que eu dou um retoque.', 'Pronto, consertei. De nada.', 'Vou assinar embaixo. Pra me livrar da culpa.', 'Agora sim tem a minha patinha.']
const UNDOS = ['Apagou? Sábia decisão.', 'Isso, finge que nunca aconteceu.', 'Desfazer: a ferramenta mais usada por aqui.', 'Eu ainda lembro. Pra sempre.']

type Legs = 'stand' | 'walk' | 'run' | 'sit' | 'car' | 'dance' | 'air'
type P = [number, number]
interface Pose {
  x: number
  y: number
  rot: number
  sx: number
  sy: number
  /** inclinação do tronco (graus) e aceno da cabeça, pedidos pela cena */
  lean: number
  nod: number
  /** a altura do chão sob ele (para os pés pisarem); sem chão, as pernas ficam no ar */
  ground?: number
  /** para onde o corpo vira (-1 a 1); sem isso, segue o movimento ou o cursor */
  face?: number
  /** troca as pernas do trecho neste quadro (no pega-pega ele anda, para e pula) */
  legs?: Legs
}
/** Um trecho de cena: dura `dur` segundos e posiciona o gato em cada quadro (t de 0 a 1). */
interface Beat {
  dur: number
  legs: Legs
  run: (t: number, pose: Pose, dt: number) => void
  enter?: () => void
  /** termina o trecho antes da hora quando isto ficar verdadeiro */
  until?: () => boolean
}

/** bom dia, boa tarde ou boa noite, pela hora de quem visita */
const greet = () => {
  const h = new Date().getHours()
  return h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const clamp01 = (v: number) => clamp(v, 0, 1)
/** passa do ponto e volta (o "pop" dos desenhos animados) */
const back = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2)
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** acelera (a0), segue em velocidade constante e freia (a1): o andar de quem tem peso */
const glide = (t: number, a0: number, a1: number) => {
  const v = 1 / (1 - a0 / 2 - a1 / 2)
  t = clamp01(t)
  if (t < a0) return (v * t * t) / (2 * a0)
  if (t > 1 - a1) return 1 - (v * (1 - t) ** 2) / (2 * a1)
  return v * (t - a0 / 2)
}
/** salto em parábola: estica subindo, achata chegando */
const arc = (from: { x: number; y: number }, to: { x: number; y: number }, t: number, lift: number, pose: Pose) => {
  const k = ease(t)
  pose.x = lerp(from.x, to.x, k)
  pose.y = lerp(from.y, to.y, k) - Math.sin(Math.PI * t) * lift
  pose.sy = 1 + Math.cos(Math.PI * t) * 0.12
  pose.sx = 1 / pose.sy
  pose.rot = Math.sin(Math.PI * t) * (to.x > from.x ? 14 : -14)
}

/** Mola amortecida (passos pequenos, para não explodir com quadros longos). */
class Spring {
  v = 0
  constructor(
    public x: number,
    private k: number,
    private d: number,
  ) {}
  to(target: number, dt: number) {
    const n = Math.ceil(dt / 0.008)
    const h = dt / n
    for (let i = 0; i < n; i++) {
      this.v += (this.k * (target - this.x) - this.d * this.v) * h
      this.x += this.v * h
    }
    return this.x
  }
  snap(x: number) {
    this.x = x
    this.v = 0
  }
}

/** Perna de duas partes: dado o quadril e o pé, acha o joelho (dobra para o lado `bend`). */
function ik(hx: number, foot: P, bend: number) {
  const hip: P = [hx, CAT.hip[1] - 1]
  let dx = foot[0] - hip[0]
  let dy = foot[1] - hip[1]
  let d = Math.hypot(dx, dy) || 0.001
  const max = CAT.leg * 2 - 0.3
  if (d > max) {
    dx *= max / d
    dy *= max / d
    d = max
    foot = [hip[0] + dx, hip[1] + dy]
  }
  const h = Math.sqrt(Math.max(0, CAT.leg ** 2 - (d / 2) ** 2))
  let nx = -dy / d
  let ny = dx / d
  if (nx * bend < 0) {
    nx = -nx
    ny = -ny
  }
  const mx = hip[0] + dx / 2
  const my = hip[1] + dy / 2
  // o tubo é uma curva quadrática: este ponto de controle a faz passar pelo joelho
  return { hip, knee: [2 * (mx + nx * h) - mx, 2 * (my + ny * h) - my] as P, foot }
}

export function Pingo() {
  const svg = useRef<SVGSVGElement>(null)
  const view = useRef<HTMLCanvasElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const hit = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (prefersReducedMotion()) return
    const root = svg.current!
    const canvas = view.current!
    const zzz = root.querySelector<SVGGElement>('[data-p="zzz"]')!
    const drips = root.querySelector<SVGGElement>('[data-p="drips"]')!
    const header = document.querySelector('header')!

    const S = window.innerWidth < 700 ? 0.95 : 1.4
    // folga para o balde e o calhambeque caberem no mesmo quadro
    const BOX = Math.round(360 * S)
    let rig: Rig
    try {
      rig = createRig(canvas, BOX, S)
    } catch {
      return
    }
    canvas.style.width = canvas.style.height = `${BOX}px`
    const hitEl = hit.current!
    hitEl.style.width = `${46 * S}px`
    hitEl.style.height = `${80 * S}px`

    /**
     * Medidas do quadro atual. Ler a posição de um elemento depois de mexer no DOM obriga o
     * navegador a refazer o layout; com rolagem e seções presas isso custava até 230 ms num
     * quadro. Aqui cada elemento é medido uma vez por quadro, e todas as leituras vêm antes
     * das escritas.
     */
    const measured = new Map<Element, DOMRect>()
    const R = (el: Element) => {
      let r = measured.get(el)
      if (!r) {
        r = el.getBoundingClientRect()
        measured.set(el, r)
      }
      return r
    }
    let W = window.innerWidth
    let H = window.innerHeight
    const measure = () => {
      W = window.innerWidth
      H = window.innerHeight
    }
    window.addEventListener('resize', measure)
    /** a pose em pé no chão da tela, com uma folga para a barra do navegador no celular */
    const floor = () => H - 14 * S - CAT.height * S

    let bx = -200
    let by = 0
    let pointer: P | null = null
    let pointerSpeed = 0
    let pointerAt = 0
    let face: Mouth = 'happy'
    let faceUntil = 0
    let talkUntil = 0
    let waveUntil = 0
    let blinkAt = performance.now() + 2500
    let lastInput = performance.now()
    let sleeping = false
    let wokeAt = 0
    let snoreAt = 0
    let accent = '#e8394f'
    let frameCount = 0
    let pokes = 0
    let lidsForce: number | null = null
    /** para onde os olhos olham numa cena (sobrepõe o ponteiro) */
    let lookAt: P | null = null
    const live: { kind: 'drop' | 'puff' | 'heart' | 'print'; x: number; y: number; v: number; grow: number; life: number; el: SVGElement }[] = []
    /** até quando ele anda com as patas sujas de tinta, deixando pegadas */
    let muddy = 0

    // ---------- a camada de física ----------
    let dir = 1
    let svx = 0
    let svy = 0
    let phase = 0
    let snapNext = true
    const spring = {
      rot: new Spring(0, 600, 40),
      sx: new Spring(1, 900, 30),
      sy: new Spring(1, 900, 30),
      lean: new Spring(0, 120, 10),
      yaw: new Spring(0.3, 70, 13),
      headX: new Spring(0, 260, 20),
      headY: new Spring(0, 300, 18),
      tilt: new Spring(0, 90, 12),
      hyaw: new Spring(0, 90, 13),
      nod: new Spring(0, 120, 14),
      flop: new Spring(0, 90, 6),
      beret: new Spring(0, 140, 7),
      dilate: new Spring(0.3, 80, 14),
      tailSide: new Spring(-1, 40, 11),
      tcx: new Spring(-27, 160, 16),
      tcy: new Spring(76, 160, 16),
      tex: new Spring(-25, 70, 8),
      tey: new Spring(46, 70, 8),
      feet: [0, 1].map(() => [new Spring(0, 700, 50), new Spring(CAT.foot, 700, 50)]),
    }
    const twitch: [number, number] = [0, 0]
    let twitchAt = performance.now() + 3000

    // ---------- interação ----------
    /** um susto, uma pirueta, um pulinho ou um respingo, por cima da cena */
    let react: { kind: 'hop' | 'startle' | 'spin' | 'shake'; at: number } = { kind: 'hop', at: -1e9 }
    const REACT_MS = { hop: 420, startle: 700, spin: 850, shake: 700 }
    let swat: { at: number; side: number; to: P } = { at: -1e9, side: 1, to: [0, 0] }
    let swatReady = 0
    let swats = 0
    let pet = 0
    let petAt = -1e9
    let purrAt = 0
    let heartAt = 0
    let petSaid = false
    /** pequenas manias de quem espera: olhar em volta, lamber a pata, bocejar */
    let fidget: { kind: 'look' | 'lick' | 'yawn'; at: number; dur: number; side: number } | null = null
    let fidgetAt = performance.now() + 5000
    let calmSince = performance.now()

    /** o que as cenas mudam além da pose */
    const fresh = () => ({
      beret: { visible: true, dx: 0, dy: 0, rot: 0 },
      bucket: { visible: false, x: 0, y: 0, scale: 1, squash: 0, rot: 0 },
      car: { visible: false, bounce: 0, rot: 0, wheel: 0 },
      hidden: false,
      hideLegs: false,
      ears: null as number | null,
      hand: null as P | null,
      handR: null as P | null,
    })
    let look = fresh()

    // a cena em curso: uma fila de trechos
    let scene: { beats: Beat[]; at: number; started: number; pose: Pose; end?: () => void; anchor?: () => Element | null } | null = null
    /** `anchor`: se o lugar da cena sair da tela, ela termina e ele some */
    const play = (start: { x: number; y: number }, beats: Beat[], options: { end?: () => void; anchor?: () => Element | null } = {}) => {
      bx = start.x
      by = start.y
      look = fresh()
      scene = { beats, at: 0, started: performance.now(), pose: { x: start.x, y: start.y, rot: 0, sx: 1, sy: 1, lean: 0, nod: 0 }, ...options }
      snapNext = true
      petSaid = false
      fidget = null
      beats[0].enter?.()
    }
    const finish = () => {
      const s = scene!
      scene = null
      giveBack()
      s.end?.()
      lidsForce = null
      lookAt = null
      sleeping = false
      zzz.dataset.on = ''
      look = fresh()
      sfx.zip(0)
    }

    const setFace = (f: Mouth, ms = 900) => {
      face = f
      faceUntil = performance.now() + ms
    }
    let bubbleTimer = 0
    let bubbleW = 0
    const say = (text: string, ms = 3200) => {
      const b = bubble.current!
      b.textContent = text
      b.dataset.on = '1'
      bubbleW = b.offsetWidth
      talkUntil = performance.now() + Math.min(ms - 600, 160 * text.split(' ').length + 500)
      sfx.pop()
      window.clearTimeout(bubbleTimer)
      bubbleTimer = window.setTimeout(() => delete b.dataset.on, ms)
    }

    /** gotas de tinta (caem), baforadas (sobem e crescem) e corações (sobem balançando) */
    const blob = (x: number, y: number, color = accent, v = 40 + Math.random() * 60, grow = 0) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      el.setAttribute('r', String((2.2 + Math.random() * 2.2) * S))
      el.style.fill = color
      drips.append(el)
      live.push({ kind: grow ? 'puff' : 'drop', x, y, v, grow, life: 0, el })
    }
    /** uma pegada de tinta no chão da tela: almofada e quatro dedos; some devagar */
    const print = (x: number, y: number, color = accent) => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      const k = 1.25 * S
      const pad = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse')
      pad.setAttribute('rx', String(4.6 * k))
      pad.setAttribute('ry', String(3.8 * k))
      g.append(pad)
      for (const [tx, ty] of [
        [-5, -5],
        [-1.8, -7.6],
        [1.8, -7.6],
        [5, -5],
      ]) {
        const toe = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
        toe.setAttribute('cx', String(tx * k))
        toe.setAttribute('cy', String(ty * k))
        toe.setAttribute('r', String(1.7 * k))
        g.append(toe)
      }
      g.style.fill = color
      g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1 0.55) rotate(${(Math.random() - 0.5) * 30})`)
      drips.append(g)
      live.push({ kind: 'print', x, y, v: 0, grow: 0, life: 0, el: g })
    }
    const heart = (x: number, y: number) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'text')
      el.textContent = '♥'
      el.setAttribute('font-size', String(Math.round((12 + Math.random() * 8) * S)))
      el.style.fill = ['#ff6f86', '#e8394f', '#ff9fb0'][Math.floor(Math.random() * 3)]
      drips.append(el)
      live.push({ kind: 'heart', x, y, v: -60 - Math.random() * 40, grow: Math.random() * 6, life: 0, el })
    }

    // ---------- trechos reaproveitados ----------

    /**
     * Anda (ou corre) de `from` até `to`. A duração sai da distância, para a passada casar
     * com o chão; ele acelera ao sair e freia ao chegar, a não ser que já venha andando
     * (`start: false`) ou siga em frente (`stop: false`).
     */
    const walk = (
      from: () => number,
      to: () => number,
      y: () => number,
      options: { run?: boolean; start?: boolean; stop?: boolean; min?: number; enter?: () => void; each?: (pose: Pose, k: number, dt: number) => void } = {},
    ): Beat => {
      const speed = (options.run ? 300 : 125) * S
      const beat: Beat = {
        dur: 1,
        legs: options.run ? 'run' : 'walk',
        enter: () => {
          beat.dur = Math.max(options.min ?? 0.35, Math.abs(to() - from()) / speed)
          options.enter?.()
        },
        run: (k, pose, dt) => {
          pose.x = lerp(from(), to(), glide(k, options.start === false ? 0 : 0.2, options.stop === false ? 0 : 0.22))
          pose.y = pose.ground = y()
          options.each?.(pose, k, dt)
        },
      }
      return beat
    }
    /** fica parado (de pé ou sentado) */
    const hold = (dur: number, at: () => { x: number; y: number }, legs: Legs = 'stand', each?: (pose: Pose, k: number) => void, enter?: () => void): Beat => ({
      dur,
      legs,
      enter,
      run: (k, pose) => {
        const p = at()
        pose.x = p.x
        pose.y = p.y + (legs === 'sit' ? 9 * S : 0)
        pose.ground = p.y
        each?.(pose, k)
      },
    })
    /** o cumprimento: tira a boina e inclina a cabeça */
    const tipHat = (k: number, pose: Pose) => {
      const lift = Math.sin(clamp01(k / 0.75) * Math.PI)
      look.beret.dx = -5 * lift
      look.beret.dy = -14 * lift
      look.beret.rot = -30 * lift
      pose.lean = -5 * lift
      pose.nod = 0.7 * lift
      pose.face = 0
      waveUntil = performance.now() + 150
    }

    // ---------- as cenas ----------

    /**
     * A entrada, como num desenho animado. Um balde de tinta cai do alto e amassa no chão
     * da tela. As orelhas despontam da tinta, depois os olhos, que espiam para os dois lados e
     * piscam. Ele se encolhe (antecipação), salta com uma cambalhota, esticado no ar, e
     * aterrissa achatando. Tira a boina para se apresentar; o balde tomba e rola para fora;
     * ele acena e sai correndo.
     */
    const birth = () => {
      const spot = () => ({ x: Math.min(W - 70 * S, W * 0.72), y: H - 10 * S })
      const rim = () => spot().y - 46 * 1.4 * S
      const landing = () => ({ x: spot().x - 100 * S, y: floor() })
      /** dentro do balde: o achatamento parte dos pés, então compensa para a cabeça ficar no lugar */
      const inside = (pose: Pose, depth: number, sy = 0.86, sx = 1.06) => {
        pose.x = spot().x
        pose.y = rim() + depth * S - CAT.head[1] * S - CAT.foot * (1 - sy) * S
        pose.sx = sx
        pose.sy = sy
        pose.face = 0
      }
      const popped = new Set<string>()
      const once = (key: string, fn: () => void) => {
        if (popped.has(key)) return
        popped.add(key)
        fn()
      }
      let crouch: Pose
      play(spot(), [
        {
          dur: 0.6,
          legs: 'air',
          enter: () => {
            look.hidden = true
            look.hideLegs = true
            look.hand = [-15, 40]
            look.bucket.scale = 1.4
            lidsForce = 1
            sfx.slide(-1, 0.55)
          },
          // o balde cai do alto da tela
          run: (k, pose) => {
            inside(pose, 34)
            const sp = spot()
            const b = look.bucket
            b.visible = true
            b.x = sp.x
            b.y = lerp(-80 * S, sp.y, k * k)
            b.rot = 10 * (1 - k)
          },
        },
        {
          dur: 0.45,
          legs: 'air',
          enter: () => {
            sfx.splat()
            sfx.click()
          },
          // e amassa ao bater no chão
          run: (k, pose) => {
            inside(pose, 34)
            look.bucket.y = spot().y
            look.bucket.squash = Math.exp(-6 * k) * Math.sin(k * 18) * 0.9
          },
        },
        {
          dur: 1.6,
          legs: 'air',
          enter: () => {
            look.hidden = false
            sfx.slide(1, 0.4)
          },
          // as orelhas despontam, depois os olhos; espia para os dois lados e pisca
          run: (k, pose) => {
            inside(pose, lerp(34, 2, back(clamp01(k / 0.35))))
            look.bucket.squash = 0
            look.ears = 1
            lidsForce = k < 0.3 ? 1 : k < 0.66 || k > 0.74 ? 0 : 1
            if (k > 0.3)
              once('eyes', () => {
                sfx.chime(7)
                setFace('oh', 800)
              })
            // a cabeça acompanha os olhos, com atraso
            lookAt = k < 0.45 ? [0, 0] : k < 0.62 ? [-1.6, 0] : k < 0.8 ? [1.6, 0] : [0, 0]
            pose.face = k < 0.45 ? 0 : k < 0.62 ? -0.5 : k < 0.8 ? 0.5 : 0
            if (k > 0.45) once('left', () => sfx.step())
            if (k > 0.62) once('right', () => sfx.step())
          },
        },
        {
          dur: 0.42,
          legs: 'air',
          enter: () => {
            setFace('happy', 600)
            sfx.slide(1, 0.4)
          },
          // encolhe para pegar impulso
          run: (k, pose) => {
            const e = ease(k)
            inside(pose, lerp(2, 12, e), 0.86 - e * 0.16, 1.06 + e * 0.12)
            look.bucket.squash = e * 0.35
            look.ears = -1
            lookAt = [-1.4, -1.4]
            pose.face = -0.4
            pose.nod = -0.4 * e
            crouch = { ...pose }
          },
        },
        {
          dur: 0.68,
          legs: 'air',
          enter: () => {
            sfx.boing()
            sfx.meow(1.15)
            look.hand = null
            setFace('open', 900)
            for (let i = 0; i < 10; i++) blob(spot().x + (Math.random() - 0.5) * 40 * S, rim(), '#6a48e8', -260 - Math.random() * 240)
          },
          // o salto com cambalhota
          run: (k, pose) => {
            const e = ease(k)
            const l = landing()
            pose.x = lerp(crouch.x, l.x, e)
            pose.y = lerp(crouch.y, l.y, e) - Math.sin(Math.PI * k) * 150 * S
            pose.rot = -360 * e
            pose.sy = lerp(1.3, 1, e)
            pose.sx = lerp(0.82, 1, e)
            look.bucket.squash = -0.3 * (1 - k)
            look.hideLegs = k < 0.22
            look.ears = 1
            lookAt = null
          },
        },
        {
          dur: 0.55,
          legs: 'stand',
          enter: () => {
            sfx.splat()
            look.ears = null
          },
          // aterrissa achatando e volta ao normal (a mola faz o resto)
          run: (k, pose) => {
            const l = landing()
            const sq = Math.exp(-7 * k) * Math.cos(k * 16) * 0.3
            pose.x = l.x
            pose.y = pose.ground = l.y
            pose.sy = 1 - sq
            pose.sx = 1 + sq * 0.8
            pose.nod = sq * 2
            pose.face = 0
          },
        },
        hold(
          1.7,
          landing,
          'stand',
          (pose, k) => {
            tipHat(k, pose)
            // o balde tomba e rola para fora da tela
            const tip = ease(clamp01(k / 0.4))
            const roll = clamp01((k - 0.3) / 0.7)
            const b = look.bucket
            b.rot = 90 * tip + roll * 540
            b.x = spot().x + roll * roll * (W - spot().x + 160 * S)
            b.y = spot().y - 20 * S * tip
          },
          () => {
            lidsForce = null
            say(`Miau! ${greet()}! Eu sou o Guache, o gato do ateliê.`, 3200)
            setFace('open', 1000)
            sfx.horn([0, 2, 4, 6, 7], 0.11)
            window.setTimeout(() => sfx.slide(-1, 0.6), 700)
          },
        ),
        hold(
          0.8,
          landing,
          'stand',
          (pose) => {
            waveUntil = performance.now() + 150
            pose.face = -0.2
          },
          () => say('A gente se vê pelo caminho!', 2200),
        ),
        walk(
          () => landing().x,
          () => -120 * S,
          floor,
          { run: true, stop: false, enter: () => sfx.slide(1, 0.3) },
        ),
      ])
    }

    /** Os títulos que ele pinta: começam só no contorno, esperando a tinta. */
    const titles = ['#projetos h2', '#competencias h2']
      .map((sel) => document.querySelector<HTMLElement>(sel))
      .filter((h): h is HTMLElement => !!h && h.querySelectorAll('.split-word > div').length > 0)
      .map((h) => {
        h.style.setProperty('--unpainted-ink', getComputedStyle(h).color)
        h.dataset.unpainted = ''
        return { el: h, chars: [...h.querySelectorAll<HTMLElement>('.split-word > div')], done: false, waited: 0 }
      })
    const inks = new Map<HTMLElement, string>()
    const inkOf = (t: (typeof titles)[number]) => {
      if (!inks.has(t.el)) inks.set(t.el, getComputedStyle(t.el).color)
      return inks.get(t.el)!
    }
    const paintAll = (t: (typeof titles)[number]) => {
      t.done = true
      t.chars.forEach((c) => (c.dataset.wet = ''))
    }

    /** Atravessa por cima do título pintando letra por letra; às vezes escorrega na tinta. */
    const paintTitle = (t: (typeof titles)[number]) => {
      t.done = true
      const top = () => R(t.el).top + R(t.el).height * 0.1 - CAT.height * S
      const first = () => R(t.chars[0]).left
      const last = () => R(t.chars[t.chars.length - 1]).right
      const stumble = Math.random() < 0.6
      let tripped = false
      play(
        { x: -60 * S, y: top() },
        [
          walk(() => -60 * S, () => first() - 8 * S, top, {
            start: false,
            stop: false,
            enter: () => say(t.el.textContent?.includes('Compet') ? 'Essas letras pedem tinta fresca!' : 'Deixa que eu pinto o título!', 2400),
          }),
          walk(() => first() - 8 * S, () => last() + 4 * S, top, {
            start: false,
            min: 1.6,
            each: (pose, k) => {
              // no meio do caminho, às vezes, escorrega na tinta fresca e quase cai
              if (stumble && k > 0.5 && k < 0.64) {
                const w = (k - 0.5) / 0.14
                pose.rot = Math.sin(w * Math.PI * 3) * 22 * (1 - w)
                pose.lean = -14 * Math.sin(w * Math.PI)
                look.hand = [-30, 26 + Math.sin(w * 30) * 6]
                look.handR = [22, 30 - Math.sin(w * 30) * 6]
                if (!tripped) {
                  tripped = true
                  setFace('worried', 1000)
                  say('Opa! Tinta fresca, escorregadia…', 2000)
                  sfx.slide(1, 0.3)
                  sfx.meow(1.3)
                }
              } else look.hand = look.handR = null
              // primeiro mede todas as letras ainda secas; só depois molha (escrever no meio das
              // leituras obrigaria o navegador a refazer o layout a cada letra)
              const reach = pose.x + 18 * S
              const wet = t.chars.filter((c) => c.dataset.wet === undefined).map((c) => [c, R(c)] as const).filter(([, r]) => r.left + r.width / 2 < reach)
              for (const [c, r] of wet) {
                c.dataset.wet = ''
                sfx.click()
                if (Math.random() < 0.35) blob(r.left + r.width / 2, r.bottom - 6, inkOf(t), 20)
              }
            },
          }),
          hold(
            1.1,
            () => ({ x: last() + 4 * S, y: top() }),
            'stand',
            // agradece com uma reverência, de frente para quem lê
            (pose, k) => {
              const b = Math.sin(Math.PI * clamp01(k / 0.8))
              pose.face = 0
              pose.lean = 8 * b
              pose.nod = 1.6 * b
              pose.sy = 1 - b * 0.05
              look.handR = b > 0.1 ? [12, 56 - b * 4] : null
            },
            () => {
              paintAll(t)
              setFace('open', 900)
              sfx.horn([0, 2, 4, 7], 0.1)
              // a bagunça: às vezes entorta uma letra e deixa assim por um tempo
              if (Math.random() < 0.6 && t.chars.length > 2) {
                const c = t.chars[1 + Math.floor(Math.random() * (t.chars.length - 2))]
                c.style.transition = 'rotate 0.6s cubic-bezier(0.3, 1.8, 0.4, 1), translate 0.6s'
                c.style.rotate = `${Math.random() < 0.5 ? -16 : 14}deg`
                c.style.translate = '0 0.08em'
                sfx.boing()
                window.setTimeout(() => say(pick(['Ops. Torta ficou mais artística.', 'Não fui eu. Foi o vento.', 'Deixa assim, dá personalidade.']), 2200), 250)
                window.setTimeout(() => {
                  c.style.rotate = ''
                  c.style.translate = ''
                }, 12000)
              }
            },
          ),
          walk(() => last() + 4 * S, () => W + 120 * S, top, { run: true, stop: false }),
        ],
        { end: () => paintAll(t), anchor: () => t.el },
      )
    }

    /** O gramofone: chega pelo chão, pula no botão e põe a trilha de Monsters, Inc. */
    const vinylScene = (button: HTMLElement) => {
      const spot = () => {
        const r = R(button)
        return { x: r.left + r.width / 2, y: r.top - CAT.height * S + 6 }
      }
      const loud = useSound.getState().on
      const before = () => ({ x: Math.min(W - 40 * S, spot().x + 150 * S), y: floor() })
      let from = before()
      play(
        { x: W + 80 * S, y: floor() },
        [
          walk(() => W + 80 * S, () => before().x, floor, {
            start: false,
            enter: () => say(loud ? 'Essa vitrola é minha! Olha só…' : 'Ih, um gramofone!', 2000),
          }),
          // olha para cima, mede o pulo e se agacha
          hold(
            0.5,
            before,
            'stand',
            (pose, k) => {
              const c = Math.sin(Math.PI * clamp01((k - 0.3) / 0.7))
              pose.sy = 1 - c * 0.16
              pose.sx = 1 + c * 0.1
              pose.nod = -0.8
              pose.face = -0.6
              lookAt = [-1.2, -1.6]
            },
            () => setFace('oh', 500),
          ),
          {
            dur: 0.75,
            legs: 'air',
            enter: () => {
              from = before()
              lookAt = null
              sfx.boing()
            },
            run: (k, pose) => arc(from, spot(), k, 120 * S, pose),
          },
          {
            // a pisada no botão: achata, aperta e solta
            dur: 0.4,
            legs: 'stand',
            enter: () => {
              sfx.splat()
              if (loud) featuredTrack().then((t) => t && useVinyl.getState().choose('preview', t))
            },
            run: (k, pose) => {
              const p = spot()
              const q = Math.sin(Math.PI * k)
              pose.x = p.x
              pose.y = pose.ground = p.y
              pose.sy = 1 - q * 0.3
              pose.sx = 1 + q * 0.2
              pose.face = 0
            },
          },
          {
            dur: loud ? 5 : 2.6,
            legs: 'dance',
            enter: () => {
              if (loud) {
                say('Monsters, Inc.! Clica em mim pra trocar o disco.', 3600)
                setFace('open', 5000)
              } else {
                setFace('worried', 2600)
                say('Miau… liga o som lá em cima que eu ponho uma trilha!', 2800)
              }
            },
            // dança no ritmo da trilha: o quadril balança, os ombros respondem
            run: (k, pose) => {
              const p = spot()
              pose.x = p.x
              pose.y = pose.ground = p.y
              if (loud) {
                const beat = (k * 5 * 132) / 60
                pose.x += Math.sin(beat * Math.PI) * 5 * S
                pose.lean = Math.sin(beat * Math.PI) * 12
                pose.sy = 1 - Math.abs(Math.sin(beat * Math.PI)) * 0.06
                pose.face = Math.sin(beat * Math.PI * 0.5) * 0.5
                pose.nod = Math.abs(Math.sin(beat * Math.PI)) * 0.6
              } else {
                pose.face = 0
                pose.lean = Math.sin(k * 14) * 2
              }
            },
          },
          {
            dur: 0.7,
            legs: 'air',
            enter: () => sfx.slide(-1, 0.6),
            run: (k, pose) => arc(spot(), { x: W + 90 * S, y: floor() }, k, 80 * S, pose),
          },
        ],
        { anchor: () => button },
      )
    }

    /** A trajetória: cruza a tela de calhambeque. */
    const carScene = () => {
      let putt = 0
      const ground = () => H - 26 * S
      const seat = (x: number) => ({ x: x - 4 * S, y: ground() - 104 * S })
      const span = W + 340 * S
      play(seat(-170 * S), [
        {
          dur: 4.4,
          legs: 'car',
          enter: () => {
            look.car.visible = true
            look.hand = [-24, 52]
            sfx.honk()
            window.setTimeout(() => say('Bi-bi! Atalho pela trajetória!', 2600), 500)
            setFace('open', 4000)
          },
          run: (k, pose, dt) => {
            const x = -170 * S + span * k
            const s = seat(x)
            pose.x = s.x
            pose.y = s.y - Math.abs(Math.sin(k * 40 + 0.6)) * 3 * S
            pose.rot = Math.sin(k * 40 + 0.8) * 3
            pose.face = 0.5
            look.car.bounce = Math.abs(Math.sin(k * 40)) * 3
            look.car.rot = Math.sin(k * 40) * 1.2
            look.car.wheel = (span * k) / (15 * S)
            if ((putt += dt) > 0.16) {
              putt = 0
              sfx.putt()
              blob(x - 70 * S, ground() - 18 * S, ['#d9d4c7', '#c9c3ea', '#bfc6d8'][Math.floor(Math.random() * 3)], -30 - Math.random() * 30, 12)
            }
            if (k > 0.55 && k - dt / 4.4 <= 0.55) sfx.honk()
          },
        },
      ])
    }

    /** O contato: chega andando, senta perto do canto e fica até a visitante ir embora. */
    const contactScene = (section: HTMLElement) => {
      const spot = () => ({ x: W - 70 * S, y: floor() })
      let waved = false
      play(
        { x: W + 80 * S, y: floor() },
        [
          walk(() => W + 80 * S, () => spot().x, floor, { start: false, enter: () => sfx.horn([6, 4, 3, 0, 6]) }),
          // senta: abaixa o corpo devagar, com um suspiro
          {
            dur: 0.5,
            legs: 'sit',
            run: (k, pose) => {
              const p = spot()
              const e = back(k)
              pose.x = p.x
              pose.y = p.y + 9 * S * e
              pose.ground = p.y
              pose.sy = 1 - Math.sin(Math.PI * k) * 0.08
              pose.face = -0.3 * k
            },
          },
          hold(0.6, spot, 'sit', undefined, () => {
            sfx.pop()
            say('Chegamos! Manda um oi pra Yasmin.', 3200)
            setFace('open', 1200)
          }),
          // fica sentado, balançando os pés; acena no fim da página
          hold(1e6, spot, 'sit', () => {
            const total = document.documentElement.scrollHeight - H
            if (!waved && total > 0 && window.scrollY / total > 0.985) {
              waved = true
              waveUntil = performance.now() + 3600
              window.setTimeout(() => {
                say('Tchau! Volte sempre.', 3400)
                sfx.horn([7, 6, 4, 3, 0], 0.16)
                sfx.meow(1.05)
              }, 900)
            }
          }),
        ],
        { anchor: () => section },
      )
    }

    // ---------- cenas de improviso: respondem ao que a visitante faz ----------

    /** Espia pela beirada da tela, meio corpo de fora, diz algo e some de volta. */
    const peek = (side: 1 | -1, line: string, meow = true) => {
      const out = () => (side < 0 ? -70 * S : W + 70 * S)
      const inn = () => (side < 0 ? 22 * S : W - 22 * S)
      play({ x: out(), y: floor() }, [
        walk(out, inn, floor, { start: false, min: 0.5 }),
        hold(
          2.8,
          () => ({ x: inn(), y: floor() }),
          'stand',
          (pose, k) => {
            pose.face = -side * 0.5
            // inclina o corpo para dentro, como quem espia por uma porta
            pose.lean = -side * 10 * Math.sin(Math.PI * clamp01(k / 0.3)) ** 0.5
            if (k > 0.5 && k < 0.8) waveUntil = performance.now() + 150
          },
          () => {
            say(line, 2600)
            if (meow) sfx.meow(1.1)
          },
        ),
        walk(inn, out, floor, { run: true, stop: false, min: 0.3 }),
      ])
    }
    const PEEKS = [
      'Ainda lendo? Eu já tinha contratado.',
      'Psiu! O botão de contato não morde. Eu mordo.',
      'Não liga pra mim. Eu também não ligo pra você.',
      'Miau. É só isso. Miau.',
      'Essa parte aqui eu ajudei a pintar. As partes boas.',
      'Rolando sem parar… procurando algo ou fugindo do trabalho?',
      'Tô de olho em você. Literalmente, tenho dois.',
    ]
    let peeks = 0

    /**
     * O roubo do cursor: quando o bote acerta, o cursor de verdade some e uma setinha aparece
     * presa na pata dele por uns segundos. Os cliques continuam funcionando.
     */
    let stolen: { until: number; el: SVGPathElement; style: HTMLStyleElement } | null = null
    const steal = () => {
      if (stolen) return
      const style = document.createElement('style')
      style.textContent = '*, *::before, *::after { cursor: none !important; }'
      document.head.append(style)
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      el.setAttribute('d', 'M0 0 L0 17 L4.5 13 L7.5 20 L10.5 18.6 L7.6 12 L13 12 Z')
      el.style.fill = '#fff'
      el.style.stroke = '#1b1433'
      el.style.strokeWidth = '1.4'
      el.style.strokeLinejoin = 'round'
      drips.append(el)
      stolen = { until: performance.now() + 2600, el, style }
      say('Peguei o seu cursor! Agora é meu.', 2200)
      sfx.meow(1.3)
    }
    const giveBack = () => {
      if (!stolen) return
      stolen.el.remove()
      stolen.style.remove()
      stolen = null
    }

    /** Pega-pega: anda pelo chão da tela atrás do cursor e dá o bote quando ele chega perto. */
    const tag = () => {
      let x = -60 * S
      let pounce = -1e9
      let from = 0
      let to = 0
      let catches = 0
      play({ x, y: floor() }, [
        walk(() => -60 * S, () => 90 * S, floor, {
          start: false,
          enter: () => say('Pega-pega com o cursor? Já tô dentro!', 2600),
        }),
        {
          dur: 10,
          legs: 'stand',
          run: (_k, pose, dt) => {
            const now = performance.now()
            const pk = (now - pounce) / 560
            if (pk < 1) {
              // o bote: agachado, salto esticado, chegada achatada
              pose.x = lerp(from, to, ease(pk))
              pose.y = floor() - Math.sin(Math.PI * pk) * 70 * S
              pose.sy = 1 + Math.cos(Math.PI * pk) * 0.14
              pose.sx = 1 / pose.sy
              pose.rot = Math.sign(to - from) * Math.sin(Math.PI * pk) * 14
              pose.legs = 'air'
              look.hand = [-30, 22]
              look.handR = [22, 22]
              return
            }
            look.hand = look.handR = null
            const target = clamp(pointer ? pointer[0] : W / 2, 40 * S, W - 40 * S)
            const dx = target - x
            x += clamp(dx, -240 * S * dt, 240 * S * dt)
            pose.x = x
            pose.y = pose.ground = floor()
            pose.legs = Math.abs(dx) > 6 * S ? 'walk' : 'stand'
            const near = pointer && Math.hypot(pointer[0] - x, pointer[1] - (floor() + 40 * S)) < 170 * S
            if (near && Math.abs(dx) > 18 * S && now - pounce > 1500 && now - pointerAt < 600) {
              pounce = now
              from = x
              to = x = target
              sfx.boing()
              setFace('open', 700)
              window.setTimeout(() => {
                sfx.splat()
                catches++
                // o bote acertou: o cursor é dele agora
                if (pointer && Math.hypot(pointer[0] - x, pointer[1] - (floor() + 40 * S)) < 110 * S && !stolen) return steal()
                if (catches === 2) say('Errei de propósito. Pra você não chorar.', 1800)
                if (catches === 4) say('Esse cursor tem sorte. Muita sorte.', 1800)
              }, 560)
            }
          },
        },
        hold(1.3, () => ({ x, y: floor() }), 'stand', undefined, () => {
          say('Ufa, cansei. Depois tem revanche!', 2200)
          setFace('open', 1000)
        }),
        walk(() => x, () => (x < W / 2 ? -100 * S : W + 100 * S), floor, { run: true, stop: false }),
      ])
    }

    /** Atravessa a tela correndo atrás de quem rolou rápido demais. */
    const chase = () => {
      play({ x: -90 * S, y: floor() }, [
        walk(() => -90 * S, () => W + 110 * S, floor, {
          run: true,
          start: false,
          stop: false,
          enter: () => {
            say('Ei! Espera por mim!', 1800)
            setFace('worried', 1800)
            sfx.meow(1.3)
          },
        }),
      ])
    }

    /**
     * Sesta: se ninguém mexe em nada por um tempo, ele chega bocejando, senta no canto e
     * dorme. Ao primeiro movimento acorda num susto, disfarça e sai correndo.
     */
    const nap = () => {
      const spot = () => ({ x: W - 70 * S, y: floor() })
      let slept = false
      play({ x: W + 80 * S, y: floor() }, [
        walk(() => W + 80 * S, () => spot().x, floor, { start: false, enter: () => say('Hmm… tá tão quietinho aqui…', 2200) }),
        {
          dur: 0.5,
          legs: 'sit',
          run: (k, pose) => {
            const p = spot()
            pose.x = p.x
            pose.y = p.y + 9 * S * back(k)
            pose.ground = p.y
          },
        },
        {
          ...hold(1e6, spot, 'sit', () => {
            if (sleeping) slept = true
          }),
          until: () => slept && !sleeping && performance.now() - wokeAt > 2400,
        },
        walk(() => spot().x, () => W + 110 * S, floor, { run: true, stop: false }),
      ])
    }

    /** a tinta que está no pincel de quem visita */
    const paintOf = () => usePaint.getState().color

    /**
     * O crítico de arte: quando a visitante pinta, ele aparece pela beirada de onde ela está
     * pintando, examina a obra de cabeça inclinada, solta um comentário ácido, dá uns
     * "retoques" no ar respingando tinta e vai embora pisando na tinta, deixando pegadas.
     * A primeira vez vale como apresentação (mesmo ainda no Início).
     */
    let critiques = 0
    const critic = () => {
      const first = !done.birth
      done.birth = true
      const n = critiques++
      const at = () => clamp(pointer ? pointer[0] : W / 2, 90 * S, W - 90 * S)
      const side = at() > W / 2 ? 1 : -1
      const from = () => (side > 0 ? W + 80 * S : -80 * S)
      const exit = () => (side > 0 ? -110 * S : W + 110 * S)
      const spot = () => at() + side * 70 * S
      play({ x: from(), y: floor() }, [
        walk(from, spot, floor, {
          start: false,
          enter: () => {
            say(first ? 'Ei! Quem deixou você mexer nas MINHAS tintas?' : n % 3 === 1 ? 'Ah, não. Ela tá pintando de novo.' : 'Deixa eu ver isso de perto…', 2200)
            sfx.meow(first ? 1.25 : 1.05)
          },
        }),
        // examina a obra: olha para cima, cabeça inclinada, com cara de júri
        hold(
          2.9,
          () => ({ x: spot(), y: floor() }),
          'stand',
          (pose, k) => {
            pose.face = -side * 0.5
            pose.nod = -0.7
            pose.lean = -side * 4 * Math.sin(Math.PI * Math.min(1, k * 1.4))
            lookAt = [-side * 1.2, -1.7]
            lidsForce = k > 0.2 && k < 0.6 ? 0.45 : null
          },
          () => {
            setFace('worried', 1400)
            window.setTimeout(() => {
              say(first ? `Sou o Guache, crítico de arte deste ateliê. ${pick(CRITIQUES)}` : pick(CRITIQUES), 3000)
              setFace('oh', 1400)
            }, 700)
          },
        ),
        // os "retoques": pinceladas no ar, respingando na tinta da visitante
        hold(
          1.3,
          () => ({ x: spot(), y: floor() }),
          'stand',
          (pose, k) => {
            pose.face = -side * 0.4
            lookAt = null
            look.hand = [-28 + Math.sin(k * 34) * 9, 18 + Math.cos(k * 34) * 7]
            pose.lean = Math.sin(k * 17) * 4
            if (Math.random() < 0.22) blob(bx - 28 * S + (Math.random() - 0.5) * 30 * S, by + 10 * S, paintOf(), -160 - Math.random() * 200)
          },
          () => {
            lidsForce = null
            sfx.splat()
            setFace('open', 1300)
            say(pick(CLOSINGS), 2000)
          },
        ),
        // sai pisando na tinta: pegadas pelo chão da tela
        walk(spot, exit, floor, {
          run: true,
          stop: false,
          enter: () => {
            look.hand = null
            muddy = performance.now() + 8000
          },
        }),
      ])
    }

    // vigia a tela de pintura: pinceladas novas chamam o crítico; desfazer vira piada
    const { engine } = getStudio()
    let strokes = engine.getSnapshot().count
    let criticAt = -1e9
    let wantCritic = false
    /** desfazer uma pincelada também vale comentário, até no Início */
    let wantUndo: (() => void) | null = null
    const offPaint = engine.subscribe(() => {
      const count = engine.getSnapshot().count
      if (count === strokes) return
      const now = performance.now()
      if (count > strokes) {
        lastInput = now
        // quem pinta muito ganha visita mais cedo
        if (!scene && now - criticAt > (critiques ? 14000 : 2500)) {
          wantCritic = true
          criticAt = now
        } else if (scene && Math.random() < 0.25 && now - criticAt > 6000) {
          criticAt = now
          say(pick(['Tô vendo, hein.', 'Mais tinta? Corajosa.', 'Hmm.', 'Continua. Eu tô anotando.']), 1800)
        }
      } else if (count < strokes) {
        if (scene) {
          setFace('open', 1200)
          say(pick(UNDOS), 2200)
        } else if (done.birth) {
          const line = pick(UNDOS)
          wantUndo = () => peek(1, line)
        }
      }
      strokes = count
    })

    // ---------- o diretor ----------
    const done = { birth: false, vinyl: false, car: false, contact: false }
    /** a próxima vez que ele pode improvisar (espiar, brincar) */
    let nextImprov = performance.now() + 20000
    let lastScrollAt = performance.now()
    let lastScrollY = window.scrollY
    let fast = 0
    /** pedidos que chegam por eventos e esperam o palco ficar livre */
    let cue: (() => void) | null = null
    const improv = (fn: () => void) => {
      if (!done.birth || scene) return
      fn()
      nextImprov = performance.now() + 22000
    }

    /** Decide se alguma cena começa agora (uma de cada vez). */
    const director = () => {
      if (scene) return
      // quem pinta chama o crítico, em qualquer lugar da página (menos no modo ateliê, que cobre tudo)
      if (wantCritic) {
        wantCritic = false
        if (!usePaint.getState().open) return critic()
      }
      if (wantUndo) {
        const fn = wantUndo
        wantUndo = null
        if (!usePaint.getState().open) return fn()
      }
      if (!done.birth) {
        if (window.scrollY > H * 0.6 && header.hasAttribute('data-away')) {
          done.birth = true
          birth()
        }
        return
      }
      for (const t of titles) {
        if (t.done) continue
        const r = R(t.el)
        if (r.top < H * 0.62 && r.top > CAT.height * S + 60) return paintTitle(t)
      }
      if (!done.vinyl) {
        const button = document.querySelector<HTMLElement>('#vitrola button[aria-label$="vitrola"]')
        const r = button && R(button)
        if (button && r && r.bottom < H - 12 && r.top > CAT.height * S + 120) {
          done.vinyl = true
          return vinylScene(button)
        }
      }
      if (!done.car) {
        const tr = document.getElementById('trajetoria')
        const r = tr && R(tr)
        if (r && r.top < H * 0.35 && r.bottom > H) {
          done.car = true
          return carScene()
        }
      }
      const contact = document.getElementById('contato')
      const c = contact && R(contact)
      if (contact && c && c.top < H * 0.4 && c.bottom > H * 0.8) {
        done.contact = true
        return contactScene(contact)
      }
      // nada marcado para agora: atende um pedido ou improvisa quando a visitante para para ler
      if (!header.hasAttribute('data-away')) return
      if (cue) {
        const fn = cue
        cue = null
        return improv(fn)
      }
      const now = performance.now()
      if (now - lastInput > 25000 && now - lastScrollAt > 25000) return improv(nap)
      if (now > nextImprov && now - lastScrollAt > 5000)
        improv(() => (peeks++ % 3 === 1 && now - pointerAt < 8000 ? tag() : peek(Math.random() < 0.5 ? -1 : 1, PEEKS[peeks % PEEKS.length])))
    }

    // pedidos de improviso
    const onScroll = () => {
      const now = performance.now()
      const v = Math.abs(window.scrollY - lastScrollY) / Math.max(0.016, (now - lastScrollAt) / 1000)
      lastScrollY = window.scrollY
      lastScrollAt = now
      fast = v > 5000 ? fast + 1 : 0
      if (fast > 6 && !scene && done.birth && now > nextImprov - 12000) {
        fast = 0
        improv(chase)
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    const onReturn = () => {
      if (document.visibilityState === 'visible' && done.birth) cue = () => peek(1, 'Voltou! Achei que tinha me esquecido.')
    }
    document.addEventListener('visibilitychange', onReturn)
    let selTimer = 0
    let selSaid = 0
    const onSelect = () => {
      window.clearTimeout(selTimer)
      selTimer = window.setTimeout(() => {
        const text = window.getSelection()?.toString().trim() ?? ''
        if (text.length > 20 && selSaid++ < 2) cue = () => peek(1, selSaid === 1 ? 'Copiando? Pelo menos cita a fonte.' : 'De novo? Contrata logo, sai mais barato.')
      }, 700)
    }
    document.addEventListener('selectionchange', onSelect)
    let typed = ''
    const onType = (e: KeyboardEvent) => {
      if (e.key.length !== 1) return
      typed = (typed + e.key.toLowerCase()).slice(-4)
      if (typed === 'miau') {
        typed = ''
        sfx.meow(0.95)
        if (scene) {
          react = { kind: 'spin', at: performance.now() }
          say('Miau pra você também!', 2000)
        } else cue = () => peek(-1, 'Alguém chamou? Miau pra você também!', false)
      }
    }
    window.addEventListener('keydown', onType)

    /** em cena, reage na hora; fora dela, pede para espiar quando o palco ficar livre */
    const respond = (line: string, side: 1 | -1 = 1, kind: 'spin' | 'hop' | 'startle' = 'spin') => {
      if (scene) {
        react = { kind, at: performance.now() }
        setFace('open', 1400)
        say(line, 2600)
      } else if (done.birth) cue = () => peek(side, line)
    }
    // o site conta para ele o que aconteceu
    const onSite = (e: Event) => {
      const what = (e as CustomEvent<string>).detail
      if (what === 'copied') respond('Copiou? Agora é só escrever pra ela!', 1, 'hop')
      if (what === 'painted') respond('Que obra! Pena que não foi você que pintou.', -1)
      if (what === 'constellation') respond(pick(['Fui eu que liguei os pontinhos. De nada.', 'Isso aí é uma constelação. Eu sou a estrela principal.', 'Tudo conectado. Menos você e o botão de contato.']), -1, 'spin')
      if (what === 'picked')
        respond(
          critiques ? pick(['Trocou de tinta? O problema não era a cor.', 'Essa tinta merecia mão melhor.', 'Pega, pega. Depois quero ver o resultado. Ou não.']) : 'Pegou tinta? Sobe lá no começo e pinta. Eu vou julgar.',
          1,
          'hop',
        )
    }
    window.addEventListener('guache', onSite)
    // o som ligado no cabeçalho
    const offSound = useSound.subscribe((s, prev) => {
      if (s.on && !prev.on) respond('Agora sim, com som! Miau em alta definição.', 1)
    })
    // o cursor saindo pela borda de cima: parece despedida
    let leftAt = -1e9
    const onLeave = (e: MouseEvent) => {
      if (e.relatedTarget || e.clientY > 4 || performance.now() - leftAt < 60000) return
      leftAt = performance.now()
      if (scene) {
        setFace('worried', 1800)
        say('Já vai? Deixa um oi antes!', 2400)
        sfx.meow(0.9)
      } else if (done.birth) cue = () => peek(1, 'Psiu! Já vai? O contato fica lá no fim.')
    }
    document.addEventListener('mouseout', onLeave)
    // sacudir o cursor de um lado para o outro chama para brincar
    let flips: number[] = []
    let lastDx = 0
    let lastX = 0
    const onWiggle = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const dx = e.clientX - lastX
      lastX = e.clientX
      if (Math.abs(dx) < 12) return
      if (Math.sign(dx) !== Math.sign(lastDx)) {
        const now = performance.now()
        flips = flips.filter((f) => now - f < 1200).concat(now)
        if (flips.length >= 7 && !scene && done.birth) {
          flips = []
          cue = tag
        }
      }
      lastDx = dx
    }
    window.addEventListener('pointermove', onWiggle, { passive: true })
    // ---------- reações ----------
    const wakeUp = () => {
      lastInput = performance.now()
      if (!sleeping) return
      sleeping = false
      wokeAt = performance.now()
      zzz.dataset.on = ''
      setFace('oh', 1100)
      react = { kind: 'startle', at: performance.now() }
      sfx.slide(1, 0.35)
      window.setTimeout(() => say('Hã?! Eu só estava descansando os olhos.'), 350)
    }
    const onPointer = (e: PointerEvent) => {
      const now = performance.now()
      if (pointer) {
        const d = Math.hypot(e.clientX - pointer[0], e.clientY - pointer[1])
        const v = d / Math.max(0.008, (now - pointerAt) / 1000)
        pointerSpeed = lerp(pointerSpeed, v, 0.35)
      }
      pointer = [e.clientX, e.clientY]
      pointerAt = now
      wakeUp()
    }
    const onInput = () => wakeUp()
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('keydown', onInput)
    window.addEventListener('touchstart', onInput, { passive: true })
    window.addEventListener('wheel', onInput, { passive: true })
    window.addEventListener('scroll', onInput, { passive: true })

    /** carinho: passar o cursor por cima dele */
    let petFrom: P | null = null
    const onPet = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pressure === 0) return
      if (petFrom) pet = Math.min(600, pet + Math.hypot(e.clientX - petFrom[0], e.clientY - petFrom[1]))
      petFrom = [e.clientX, e.clientY]
      petAt = performance.now()
    }
    const onPetEnd = () => (petFrom = null)
    hitEl.addEventListener('pointermove', onPet)
    hitEl.addEventListener('pointerleave', onPetEnd)

    let clicks: number[] = []
    const poke = () => {
      wakeUp()
      const now = performance.now()
      // com o disco tocando, um clique troca a música
      const vinyl = useVinyl.getState()
      if (vinyl.playing) {
        const next = typeof vinyl.record === 'number' ? vinyl.record + 1 : 0
        if (next >= about.records.length) featuredTrack().then((t) => t && useVinyl.getState().choose('preview', t))
        else {
          vinyl.choose(next)
          if (!useVinyl.getState().playing) useVinyl.getState().toggle()
        }
        say(`Troquei o disco: ${next >= about.records.length ? 'Monsters, Inc.' : about.records[next].title}!`, 2600)
        setFace('open', 1200)
        react = { kind: 'spin', at: now }
        return
      }
      // cliques demais em sequência: fica tonto
      clicks = clicks.filter((c) => now - c < 2500).concat(now)
      if (clicks.length >= 5) {
        clicks = []
        react = { kind: 'spin', at: now }
        window.setTimeout(() => (react = { kind: 'shake', at: performance.now() }), 800)
        setFace('worried', 2600)
        lidsForce = 0.5
        window.setTimeout(() => (lidsForce = null), 2400)
        sfx.slide(-1, 0.9)
        say('Para, para! Tô vendo estrelas…', 2600)
        for (let i = 0; i < 6; i++) window.setTimeout(() => sfx.chime(i + 5), 900 + i * 120)
        return
      }
      const n = pokes++ % POKES.length
      if (n === 0) {
        // o susto: encolhe, pula com tudo arrepiado e cai achatando
        react = { kind: 'startle', at: now }
        setFace('oh', 1100)
        sfx.meow(1.25)
      } else if (n === 1) {
        react = { kind: 'hop', at: now }
        setFace('open', 1200)
        sfx.motif([7, 9, 7, 9], 0.07)
      } else if (n === 2) {
        react = { kind: 'spin', at: now }
        setFace('open', 1400)
        sfx.boing()
      } else if (n === 3) {
        react = { kind: 'hop', at: now }
        setFace('happy', 1600)
        lidsForce = 0.6
        window.setTimeout(() => (lidsForce = null), 1500)
        sfx.purr(1.4)
      } else {
        // o tropeço: o pincel sacode e respinga para todo lado
        react = { kind: 'shake', at: now }
        for (let i = 0; i < 16; i++) window.setTimeout(() => blob(bx + (Math.random() - 0.5) * 60 * S, by + 40 * S), i * 40)
        setFace('worried', 2200)
        sfx.splat()
      }
      say(POKES[n], 2400)
    }
    hitEl.addEventListener('click', poke)

    let frame = 0
    let before = 0
    const loop = (time: number) => {
      frame = requestAnimationFrame(loop)
      const dt = Math.min(0.05, before ? (time - before) / 1000 : 0.016)
      before = time
      frameCount++
      measured.clear()
      const now = performance.now()

      // os títulos que ficaram à vista sem ele ganham a tinta sozinhos
      for (const t of frameCount % 4 ? [] : titles) {
        if (t.done) continue
        const r = R(t.el)
        t.waited = r.top < H * 0.75 && r.bottom > 0 ? t.waited + dt * 4 : 0
        if (t.waited > 2.5) paintAll(t)
      }
      if (frameCount % 15 === 0) {
        accent = getComputedStyle(header).getPropertyValue('--accent').trim() || accent
        director()
      }

      if (!scene) {
        root.style.visibility = canvas.style.visibility = 'hidden'
        hitEl.hidden = true
        stepParticles(dt)
        return
      }
      root.style.visibility = canvas.style.visibility = 'visible'
      hitEl.hidden = false

      // ---- a cena dirige o corpo ----
      const s = scene
      const anchorEl = s.anchor?.()
      const anchor = anchorEl ? R(anchorEl) : null
      if (anchor && (anchor.bottom < 0 || anchor.top > H)) {
        finish()
        return
      }
      const beat = s.beats[s.at]
      const t = beat.until?.() ? 1 : clamp01((now - s.started) / 1000 / beat.dur)
      const p = s.pose
      const px = p.x
      const py = p.y
      p.rot = 0
      p.sx = p.sy = 1
      p.lean = p.nod = 0
      p.ground = p.face = p.legs = undefined
      beat.run(t, p, dt)
      const mode = p.legs ?? beat.legs
      const ground = p.ground
      const face0 = p.face
      if (t >= 1) {
        s.at++
        s.started = now
        if (s.at >= s.beats.length) {
          finish()
          return
        }
        s.beats[s.at].enter?.()
      }

      // ---- velocidade e direção ----
      const rvx = snapNext ? 0 : clamp((p.x - px) / dt, -2500, 2500)
      const rvy = snapNext ? 0 : clamp((p.y - py) / dt, -2500, 2500)
      const k = Math.min(1, dt * 12)
      svx += (rvx - svx) * k
      svy += (rvy - svy) * k
      if (Math.abs(svx) > 25 * S) dir = Math.sign(svx)
      const tt = now / 1000

      // ---- interação ----
      const center: P = [p.x, p.y + 50 * S]
      const pd = pointer ? Math.hypot(pointer[0] - center[0], pointer[1] - center[1]) : 1e9
      const calm = (mode === 'stand' || mode === 'sit') && now - react.at > 900
      pet *= Math.exp(-dt * 1.2)
      const petting = calm && now - petAt < 500 && pet > 120
      const hunting = calm && !petting && !sleeping && pd < 190 * S && pd > 30 * S && now - pointerAt < 450
      if (petting) {
        if (now > purrAt) {
          sfx.purr(1.7)
          purrAt = now + 1500
        }
        if (now > heartAt) {
          heart(p.x + (Math.random() - 0.5) * 30 * S, p.y + 6 * S)
          heartAt = now + 380
        }
        if (!petSaid) {
          petSaid = true
          say('Rrrrr… aí, atrás da orelha!', 2400)
        }
        lastInput = now
      }
      if (hunting && pointer && pd < 125 * S && pointerSpeed > 260 && now > swatReady) {
        const side = pointer[0] > p.x ? 1 : -1
        const sh = side > 0 ? CAT.shoulderR : CAT.shoulderL
        const lx = (pointer[0] - p.x) / S
        const ly = (pointer[1] - p.y) / S
        const len = Math.hypot(lx - sh[0], ly - sh[1]) || 1
        const r = Math.min(len, 30)
        swat = { at: now, side, to: [sh[0] + ((lx - sh[0]) / len) * r, sh[1] + ((ly - sh[1]) / len) * r] }
        swatReady = now + 650
        sfx.click()
        if (++swats % 4 === 0) {
          sfx.meow(1.2)
          say(swats === 4 ? 'Quase peguei esse cursor!' : 'Volta aqui, ratinho!', 1800)
        }
      }
      const swatK = (now - swat.at) / 260

      // manias quando fica parado um tempo
      if (!calm || petting || hunting) calmSince = now
      if (!fidget && calm && !sleeping && now - calmSince > 1800 && now > fidgetAt) {
        const kinds = ['look', 'lick', 'yawn', 'look'] as const
        const kind = kinds[Math.floor(Math.random() * kinds.length)]
        fidget = { kind, at: now, dur: kind === 'look' ? 1400 : kind === 'lick' ? 1700 : 1600, side: Math.random() < 0.5 ? -1 : 1 }
        fidgetAt = now + 4500 + Math.random() * 4000
      }
      if (fidget && (now - fidget.at > fidget.dur || !calm || hunting || petting)) fidget = null
      const fk = fidget ? (now - fidget.at) / fidget.dur : 0
      const fIn = fidget ? Math.sin(Math.PI * fk) : 0

      // reação ao clique
      const rk = clamp01((now - react.at) / REACT_MS[react.kind])
      let jump = 0
      let rsx = 1
      let rsy = 1
      let rrot = 0
      let rspin = 0
      const reacting = rk < 1
      if (reacting) {
        if (react.kind === 'hop') {
          jump = Math.sin(Math.PI * rk) * 16 * S
          rsy = 1 + Math.sin(Math.PI * rk * 2) * 0.06
        } else if (react.kind === 'startle') {
          // antecipação, voo esticado, chegada achatada
          if (rk < 0.14) rsy = 1 - Math.sin((rk / 0.14) * Math.PI * 0.5) * 0.18
          else if (rk < 0.78) {
            const a = (rk - 0.14) / 0.64
            jump = Math.sin(Math.PI * a) * 40 * S
            rsy = 1.16 - a * 0.16
          } else rsy = 1 - Math.sin(((rk - 0.78) / 0.22) * Math.PI) * 0.2
        } else if (react.kind === 'spin') {
          jump = Math.sin(Math.PI * rk) * 22 * S
          rspin = ease(rk) * Math.PI * 2
          rsy = 1 + Math.sin(Math.PI * rk) * 0.06
        } else {
          rrot = Math.sin(rk * 42) * (1 - rk) * 12
        }
        rsx = 1 / rsy
      }

      // ---- passada ----
      const moving = mode === 'walk' || mode === 'run'
      const running = mode === 'run'
      const stride = running ? 22 : 14
      const sigma = running ? 0.38 : 0.5
      const cosY = Math.max(0.5, Math.cos(spring.yaw.x * 0.5))
      const local = Math.abs(rvx) / S
      const sp = moving ? clamp01(local / (running ? 250 : 110)) : 0
      const lastPhase = phase
      if (moving) phase = (phase + (dt * local * sigma) / (stride * cosY)) % 1
      const bob = moving
        ? (running ? 5 : 1.6) * sp * (running ? 0.5 - 0.5 * Math.cos(4 * Math.PI * (phase - sigma / 2)) : 0.5 + 0.5 * Math.cos(4 * Math.PI * (phase - sigma / 2)))
        : 0
      bx = p.x
      by = p.y - bob * S
      // pé no chão a cada contato: som e, correndo, poeira
      if (moving)
        for (const off of [0, 0.5]) {
          const a = (lastPhase + off) % 1
          const b = (phase + off) % 1
          if (b < a) {
            sfx.step()
            if (now < muddy) print(p.x + (off ? 7 : -7) * S, p.y + (CAT.height - 2) * S, paintOf())
            if (running) blob(p.x - dir * 14 * S, p.y + CAT.height * S, '#d8d2c4', -20, 7)
          }
        }

      // ---- molas: corpo ----
      if (snapNext) {
        spring.rot.snap(p.rot)
        spring.sx.snap(p.sx)
        spring.sy.snap(p.sy)
        spring.lean.snap(0)
        spring.headX.snap(bx)
        spring.headY.snap(by)
        spring.flop.snap(by)
        spring.yaw.snap(face0 ?? dir * 0.5)
        spring.tailSide.snap(-dir)
        svx = svy = 0
        snapNext = false
      }
      let rotT = p.rot
      while (rotT - spring.rot.x > 180) rotT -= 360
      while (rotT - spring.rot.x < -180) rotT += 360
      const angle = spring.rot.to(rotT, dt) + rrot
      const crouchHunt = hunting && mode === 'stand' ? 0.96 : 1
      const sx = spring.sx.to(p.sx * (2 - crouchHunt), dt) * rsx
      const sy = spring.sy.to(p.sy * crouchHunt, dt) * rsy
      const pointerNear = pointer && !sleeping && pd < 320 * S && !moving
      const yaw = spring.yaw.to(
        face0 ?? (moving ? dir * 0.9 : pointerNear ? clamp((pointer![0] - bx) / (350 * S), -0.6, 0.6) : fidget?.kind === 'look' ? fidget.side * 0.6 * fIn : dir * 0.3),
        dt,
      )
      const lean = spring.lean.to(
        p.lean + (moving ? dir * (running ? 10 : 4) * sp + Math.sin(phase * 4 * Math.PI) * 1.2 * sp : 0) + (petting && pointer ? clamp((pointer[0] - bx) / (40 * S), -1, 1) * 5 : 0) + (fidget?.kind === 'yawn' ? -4 * fIn : 0) + Math.sin(tt * 0.9) * 0.8,
        dt,
      )

      // ---- molas: cabeça, orelhas, boina ----
      const offX = clamp((spring.headX.to(bx, dt) - bx) / S, -4, 4) * 0.7
      const offY = clamp((spring.headY.to(by, dt) - by) / S, -4, 4) * 0.8
      const headY = by + CAT.head[1] * S
      const tiltT = petting && pointer
        ? clamp((pointer[0] - bx) / (30 * S), -1, 1) * 14
        : pointerNear
          ? clamp((pointer![0] - bx) / (250 * S), -1, 1) * 8
          : moving
            ? -lean * 0.5
            : fidget?.kind === 'lick'
              ? 10 * fIn
              : fidget?.kind === 'yawn'
                ? Math.sin(fk * 30) * 6 * clamp01((fk - 0.6) / 0.2) * (1 - fk) * 3
                : Math.sin(tt * 0.45) * 3
      const tilt = spring.tilt.to(tiltT + (now < faceUntil && face === 'oh' ? 8 * dir : 0), dt)
      const hyaw = spring.hyaw.to(pointerNear ? clamp((pointer![0] - bx) / (220 * S), -1, 1) * 0.8 : moving ? dir * 0.3 : fidget?.kind === 'look' ? fidget.side * fIn : 0, dt)
      const nod = spring.nod.to(
        p.nod + offY * 0.12 + (pointerNear ? clamp((pointer![1] - headY) / (300 * S), -0.6, 0.6) : 0) + (petting ? 0.4 : 0) + (fidget?.kind === 'lick' ? 0.6 * fIn : 0) + (fidget?.kind === 'yawn' ? -0.6 * fIn : 0),
        dt,
      )
      const earFlop = clamp(((spring.flop.to(by, dt) - by) / S) * 0.05, -0.35, 0.35)
      const beretWob = clamp(spring.beret.to(offY, dt) - offY, -2, 2) * 6
      if (now > twitchAt) {
        twitch[Math.random() < 0.5 ? 0 : 1] = 1
        twitchAt = now + 1800 + Math.random() * 4500
      }
      twitch[0] *= Math.exp(-dt * 10)
      twitch[1] *= Math.exp(-dt * 10)
      const dilate = spring.dilate.to(hunting ? 1 : reacting && react.kind === 'startle' ? 0.9 : petting ? 0 : 0.3, dt)

      // ---- sono e expressões ----
      // só cochila sentado, depois de um tempo no mesmo lugar
      if (mode === 'sit' && !sleeping && now - s.started > 3500 && now - lastInput > 15000) {
        sleeping = true
        zzz.dataset.on = '1'
        snoreAt = now + 800
      }
      if (sleeping && now > snoreAt) {
        sfx.snore()
        snoreAt = now + 2800
      }
      const pf: Mouth = now < faceUntil ? face : sleeping ? 'sleep' : fidget?.kind === 'yawn' && fIn > 0.3 ? 'open' : petting ? 'happy' : hunting ? 'oh' : 'happy'
      const mouth: Mouth = now < talkUntil && Math.floor(now / 120) % 2 ? 'open' : fidget?.kind === 'lick' && Math.floor(now / 160) % 2 ? 'open' : pf
      const blink = now > blinkAt && now < blinkAt + 130
      if (now > blinkAt + 130) blinkAt = now + (Math.random() < 0.25 ? 180 : 2200 + Math.random() * 3500)
      const lids =
        lidsForce ?? (sleeping ? 1 : petting ? 0.62 : fidget?.kind === 'yawn' && fIn > 0.3 ? 0.9 : fidget?.kind === 'lick' && fIn > 0.3 ? 0.75 : blink ? 1 : 0)
      let ox = 0
      let oy = 0
      if (lookAt) [ox, oy] = lookAt
      else if (fidget?.kind === 'look') ox = fidget.side * 1.6 * Math.min(1, fIn * 2)
      else if (pointer && !sleeping) {
        const d = Math.hypot(pointer[0] - bx, pointer[1] - headY) || 1
        ox = ((pointer[0] - bx) / d) * 1.6
        oy = ((pointer[1] - headY) / d) * 1.8
      } else ox = clamp(svx / 400, -1.6, 1.6)

      // ---- pernas ----
      const gFoot = ground !== undefined ? CAT.foot + (ground - by) / S : null
      const kickBeat = mode === 'dance' ? tt * 6.9 : 0
      const legs = ([0, 1] as const).map((i) => {
        const hx = i ? CAT.hipR[0] : CAT.hipL[0]
        const [fsx, fsy] = spring.feet[i]
        let foot: P
        let tilt = 0
        let bend = dir
        if (moving && gFoot !== null) {
          const q = (phase + i * 0.5) % 1
          let fx: number
          let fy = gFoot
          if (q < sigma) fx = dir * (stride / 2 - stride * (q / sigma))
          else {
            const w = (q - sigma) / (1 - sigma)
            fx = dir * (-stride / 2 + stride * ease(w))
            fy = gFoot - (running ? 8 : 5) * Math.sin(Math.PI * w)
            tilt = dir * Math.sin(Math.PI * w) * 22
          }
          foot = [hx + fx, fy]
          fsx.snap(foot[0])
          fsy.snap(foot[1])
        } else {
          let target: P
          if (mode === 'sit') {
            // sentado: patas na frente, balançando devagar
            target = [hx + (i ? 6 : -6), (gFoot ?? CAT.foot) - 1 - (0.5 + 0.5 * Math.sin(tt * 3 + i * 1.7)) * 3]
            bend = i ? 1 : -1
          } else if (gFoot !== null) {
            target = [hx + (i ? 1.5 : -1.5), gFoot - (mode === 'dance' ? Math.max(0, Math.sin(kickBeat * Math.PI + i * Math.PI)) * 7 : 0)]
            if (mode === 'dance') bend = i ? 1 : -1
          } else {
            // no ar: encolhe subindo, estica caindo para achar o chão
            const up = svy < 0
            target = [hx + dir * 3 + (i ? 3 : -3), up ? 80 : 87]
            tilt = up ? -dir * 15 : dir * 10
          }
          foot = [fsx.to(target[0], dt), fsy.to(target[1], dt)]
        }
        return { ...ik(hx, foot, bend), tilt }
      }) as PoseInput['legs']

      // ---- braços ----
      const swingL = moving ? (legs[0].foot[0] - CAT.hipL[0]) / (stride / 2) : 0
      let hand: P
      let handR: P | undefined
      if (look.hand) hand = look.hand
      else if (now < waveUntil) hand = [-30 + Math.sin(tt * 12) * 4, 22 + Math.cos(tt * 12) * 3]
      else if (mode === 'dance') {
        hand = [-28, 30 + Math.sin(kickBeat * Math.PI) * 6]
        handR = [18, 30 - Math.sin(kickBeat * Math.PI) * 6]
      } else if (moving) {
        const a = running ? 10 : 7
        hand = [CAT.shoulderL[0] - 5 - swingL * a * dir * sp, CAT.shoulderL[1] + (running ? 10 : 15) - Math.abs(swingL) * 2]
        handR = [15 + swingL * a * dir * sp, (running ? 58 : 66) - Math.abs(swingL) * 2]
      } else hand = [CAT.shoulderL[0] - 6, CAT.shoulderL[1] + 14 + Math.sin(tt * 1.4) * 1.5]
      if (look.handR) handR = look.handR
      if (fidget?.kind === 'lick' && fIn > 0.05) {
        const r: P = [15, 68]
        handR = [lerp(r[0], 7, Math.min(1, fIn * 1.6)), lerp(r[1], 45 + Math.sin(tt * 18) * 1.2, Math.min(1, fIn * 1.6))]
      }
      if (fidget?.kind === 'yawn') {
        hand = [lerp(hand[0], -30, fIn), lerp(hand[1], 28, fIn)]
        handR = [lerp(15, 24, fIn), lerp(68, 30, fIn)]
      }
      if (swatK < 1) {
        const e = Math.sin(Math.PI * swatK) ** 0.6
        if (swat.side > 0) {
          const r = handR ?? [15, 68]
          handR = [lerp(r[0], swat.to[0], e), lerp(r[1], swat.to[1], e)]
        } else hand = [lerp(hand[0], swat.to[0], e), lerp(hand[1], swat.to[1], e)]
      }
      // o cursor roubado vai na pata livre
      if (stolen) {
        stolen.el.setAttribute('transform', `translate(${(bx + hand[0] * S).toFixed(1)} ${(by - jump + hand[1] * S).toFixed(1)}) rotate(-25) scale(${S})`)
        if (now > stolen.until) {
          giveBack()
          say(pick(['Toma, pode ficar. Tava com gosto de mouse.', 'Devolvo. Mas fica sabendo que eu posso.', 'Tá, toma. Chato.']), 2200)
        }
      }
      const dab = moving ? swingL * 14 : mode === 'dance' ? Math.sin(tt * 10) * 24 : Math.sin(tt * 1.5) * 5

      // ---- rabo: forma conforme o humor, pontas com atraso e inércia ----
      const sd = spring.tailSide.to(-dir, dt)
      const sw = Math.sin(tt * 2.2)
      const sw2 = Math.sin(tt * 2.2 - 1.2)
      const h0 = CAT.hip[0]
      const worried = now < faceUntil && face === 'worried'
      let c: P
      let e: P
      if (petting) {
        c = [h0 + sd * 14, 52]
        e = [h0 + sd * 9 + Math.sin(tt * 30), 28]
      } else if (mode === 'sit') {
        c = [h0 + sd * 26, 88]
        e = [h0 + sd * (34 + sw * 4), 80 + sw2 * 2]
      } else if (worried) {
        c = [h0 + sd * 24, 84]
        e = [h0 + sd * 32, 90]
      } else if (moving) {
        c = [h0 + sd * 26, 64]
        e = [h0 + sd * (20 + sw * 3), 38 + sw2 * 2]
      } else if (mode === 'air' || (reacting && react.kind === 'startle')) {
        c = [h0 + sd * 26, 60]
        e = [h0 + sd * 24, 36]
      } else {
        c = [h0 + sd * (26 + sw * 3), 76]
        e = [h0 + sd * (24 + sw2 * 6), 46 + sw * 3]
      }
      if (hunting) e[0] += Math.sin(tt * 26) * 1.8
      const ix = clamp((-svx / S) * 0.03, -12, 12)
      const iy = clamp((-svy / S) * 0.03, -12, 12)
      const tail = {
        base: [h0 + sd * 10, 70] as P,
        ctrl: [spring.tcx.to(c[0] + ix * 0.5, dt), spring.tcy.to(c[1] + iy * 0.5, dt)] as P,
        end: [spring.tex.to(e[0] + ix, dt), spring.tey.to(e[1] + iy, dt)] as P,
      }

      const earBase = look.ears ?? (hunting ? 0.5 : petting ? -0.4 : pf === 'oh' ? 1 : pf === 'worried' ? -1 : sleeping ? -0.6 : fidget?.kind === 'yawn' ? -0.8 * fIn : 0)
      const b = look.bucket
      const pose: PoseInput = {
        angle,
        sx: look.hidden ? 0.001 : sx,
        sy: look.hidden ? 0.001 : sy,
        yaw,
        spin: rspin,
        lean,
        head: { tilt, nod, yaw: hyaw, dx: offX, dy: offY },
        breath: Math.sin(tt * (sleeping ? 1.6 : 2.6)) * (sleeping ? 1.4 : 1),
        legs,
        hand,
        handR,
        grip: mode === 'car' ? 'wheel' : 'down',
        brush: -15 + dab - angle * 0.3,
        brushColor: accent,
        mouth,
        lids,
        pupils: [ox, oy],
        dilate,
        brows: pf === 'oh' ? 2.2 : pf === 'worried' ? -1 : 0,
        ears: reacting && react.kind === 'startle' ? 1.2 : earBase,
        earTwitch: [twitch[0], twitch[1]],
        earFlop,
        time: tt,
        tail,
        beret: { ...look.beret, rot: look.beret.rot + beretWob - offX * 2 },
        hideLegs: mode === 'car' || look.hideLegs,
        car: { visible: look.car.visible && mode === 'car', bounce: -look.car.bounce * 0.5, rot: look.car.rot, wheel: look.car.wheel },
        bucket: { visible: b.visible, x: (b.x - bx) / S, y: (b.y - by + jump) / S, scale: b.scale, squash: b.squash, rot: b.rot },
      }
      rig.pose(pose)
      canvas.style.transform = `translate(${(bx - BOX / 2).toFixed(1)}px, ${(by - jump - BOX * 0.3).toFixed(1)}px)`
      rig.render()

      stepParticles(dt)

      // o balão e o botão acompanham o corpo; o balão nunca sai da tela
      const bub = bubble.current!
      const bw = bubbleW
      const right = bx + 30 * S + bw > W - 8
      bub.dataset.side = right ? 'left' : 'right'
      const left = Math.max(8, right ? bx - 30 * S - bw : bx + 30 * S)
      bub.style.transform = `translate(${left.toFixed(1)}px, ${Math.max(80, Math.min(H - 90, by - jump + 8 * S)).toFixed(1)}px)`
      hitEl.style.transform = `translate(${(bx - 26 * S).toFixed(1)}px, ${(by - jump + 12 * S).toFixed(1)}px)`
      zzz.setAttribute('transform', `translate(${(bx + 14 * S).toFixed(1)} ${(by + 14 * S).toFixed(1)})`)
    }

    /** gotas caem, baforadas sobem e crescem, corações sobem balançando; todos somem */
    const stepParticles = (dt: number) => {
      for (let i = live.length - 1; i >= 0; i--) {
        const d = live[i]
        d.life += dt
        if (d.kind === 'print') {
          d.el.style.opacity = String(Math.max(0, 0.85 - d.life / 7))
          if (d.life > 6) {
            d.el.remove()
            live.splice(i, 1)
          }
          continue
        }
        if (d.kind === 'heart') {
          d.v *= 0.985
          d.y += d.v * dt
          d.el.setAttribute('x', (d.x + Math.sin(d.life * 5 + d.grow) * 6 * S).toFixed(1))
          d.el.setAttribute('y', d.y.toFixed(1))
          d.el.style.opacity = String(Math.max(0, 1 - d.life / 1.3))
        } else {
          if (d.kind === 'puff') {
            d.v *= 0.96
            d.y += d.v * dt
            d.x -= 30 * dt
            d.el.setAttribute('r', String((3 + d.life * d.grow) * S))
            d.el.style.opacity = String(Math.max(0, 0.8 - d.life * 0.9))
          } else {
            d.v += 1400 * dt
            d.y += d.v * dt
          }
          d.el.setAttribute('cx', d.x.toFixed(1))
          d.el.setAttribute('cy', d.y.toFixed(1))
        }
        if (d.y > H + 20 || d.life > (d.kind === 'puff' ? 1.2 : d.kind === 'heart' ? 1.3 : 12)) {
          d.el.remove()
          live.splice(i, 1)
        }
      }
    }
    frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(bubbleTimer)
      sfx.zip(0)
      titles.forEach(paintAll)
      rig.dispose()
      window.removeEventListener('resize', measure)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('keydown', onInput)
      window.removeEventListener('touchstart', onInput)
      window.removeEventListener('wheel', onInput)
      window.removeEventListener('scroll', onInput)
      hitEl.removeEventListener('click', poke)
      hitEl.removeEventListener('pointermove', onPet)
      hitEl.removeEventListener('pointerleave', onPetEnd)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('keydown', onType)
      document.removeEventListener('visibilitychange', onReturn)
      document.removeEventListener('selectionchange', onSelect)
      window.clearTimeout(selTimer)
      window.removeEventListener('guache', onSite)
      offSound()
      offPaint()
      giveBack()
      document.removeEventListener('mouseout', onLeave)
      window.removeEventListener('pointermove', onWiggle)
    }
  }, [])

  if (typeof window !== 'undefined' && prefersReducedMotion()) return null

  return (
    <>
      <svg ref={svg} className={styles.world} aria-hidden="true" style={{ visibility: 'hidden' }}>
        <g data-p="drips" />
        <g data-p="zzz" className={styles.zzz}>
          <text x="0" y="0">z</text>
          <text x="8" y="-10">z</text>
          <text x="17" y="-22">Z</text>
        </g>
      </svg>
      <canvas ref={view} className={styles.body} aria-hidden="true" style={{ visibility: 'hidden' }} />
      <div ref={bubble} className={styles.bubble} aria-hidden="true" />
      <button
        ref={hit}
        type="button"
        className={styles.hit}
        hidden
        aria-label="Guache, o gato do ateliê: clique para ele aprontar, passe o cursor por cima para fazer carinho (com o disco tocando, ele troca a música)"
      />
    </>
  )
}
