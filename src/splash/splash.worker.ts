/** O balde de tinta numa thread própria, para a página não o engasgar. */
import { createSplash, type View } from './engine'
import { RUN_START } from './plan'

export type ToWorker = { type: 'prepare'; canvas: OffscreenCanvas; view: View; frozen: number | null } | { type: 'go' } | { type: 'hurry' }
export type FromWorker = { type: 'ready' | 'reveal' | 'impact' | 'done' | 'unsupported' }

const post = (type: FromWorker['type']) => (self as unknown as { postMessage: (m: FromWorker) => void }).postMessage({ type })
let splash: ReturnType<typeof createSplash> = null
let frozen: number | null = null

self.onmessage = (event: MessageEvent<ToWorker>) => {
  const message = event.data
  if (message.type === 'hurry') return splash?.hurry()
  if (message.type === 'go') {
    if (!splash) return
    if (frozen === null) return splash.play()
    splash.seek(frozen)
    if (frozen >= RUN_START) post('reveal')
    return
  }
  frozen = message.frozen
  try {
    splash = createSplash(
      message.canvas,
      message.view,
      { onReveal: () => post('reveal'), onImpact: () => post('impact'), onDone: () => post('done') },
      frozen === null ? undefined : 7,
    )
  } catch {
    splash = null
  }
  post(splash ? 'ready' : 'unsupported')
}
