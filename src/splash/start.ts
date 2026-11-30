/**
 * O balde de tinta ao abrir a página. É preparado num worker enquanto o site se monta e é
 * arremessado quando o cavalete está pronto, para a animação correr lisa. Não bloqueia
 * cliques; rolar, tocar ou teclar acelera. Com movimento reduzido ou sem WebGL 2, a página
 * aparece direto.
 */
import { palette } from '../styles/palette'
import { createSplash, type View } from './engine'
import { heroReady, reveal, willSplash } from './signal'
import type { FromWorker, ToWorker } from './splash.worker'
import SplashWorker from './splash.worker?worker'
import styles from './Splash.module.css'

const HURRY = ['pointerdown', 'wheel', 'keydown', 'touchstart'] as const
/** o arremesso não espera o cavalete por mais que isto */
const PATIENCE = 1600

/** Um tranco curto, como quem leva a tinta de frente. */
function jolt() {
  const frames = [{ translate: '0 0' }, { translate: '7px -5px' }, { translate: '-5px 4px' }, { translate: '3px -1px' }, { translate: '0 0' }]
  for (const el of [document.querySelector('header'), document.getElementById('inicio')]) el?.animate(frames, { duration: 300, easing: 'ease-out' })
}

export function startSplash() {
  if (!willSplash) return
  const view: View = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 1.25),
    // ordem dos canais: ação, título, sol, frescor
    colors: [...palette.paints],
  }
  // no desenvolvimento, ?quadro=0.5 congela o balde nesse instante
  const asked = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('quadro') : null
  const frozen = asked === null ? null : Number(asked)
  const canvas = document.createElement('canvas')
  canvas.className = styles.splash
  canvas.dataset.splash = ''
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)

  let hurry = () => {}
  let stop = () => {}
  const listen = () => hurry()
  const finish = () => {
    window.clearTimeout(safety)
    HURRY.forEach((e) => window.removeEventListener(e, listen))
    reveal()
    stop()
    canvas.remove()
  }
  const safety = frozen === null ? window.setTimeout(finish, 7000) : 0
  HURRY.forEach((e) => window.addEventListener(e, listen, { passive: true }))
  // quem rola, toca ou tecla antes do arremesso não quer esperar por ele
  let impatient = false
  hurry = () => (impatient = true)
  const stage = Promise.race([heroReady, new Promise((r) => window.setTimeout(r, PATIENCE))])

  if ('transferControlToOffscreen' in canvas) {
    const worker = new SplashWorker()
    const send = (message: ToWorker, transfer?: Transferable[]) => worker.postMessage(message, transfer ?? [])
    worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (data.type === 'ready') {
        stage.then(() => {
          if (impatient) return finish()
          send({ type: 'go' })
          hurry = () => send({ type: 'hurry' })
        })
      } else if (data.type === 'reveal') reveal()
      else if (data.type === 'impact') jolt()
      else finish()
    }
    worker.onerror = finish
    const offscreen = canvas.transferControlToOffscreen()
    send({ type: 'prepare', canvas: offscreen, view, frozen }, [offscreen])
    stop = () => worker.terminate()
  } else {
    // navegadores sem OffscreenCanvas: na própria página
    stage.then(() => {
      if (impatient) return finish()
      const splash = createSplash(canvas, view, { onReveal: reveal, onImpact: jolt, onDone: finish })
      if (!splash) return finish()
      splash.play()
      hurry = splash.hurry
      stop = splash.stop
    })
  }
}
