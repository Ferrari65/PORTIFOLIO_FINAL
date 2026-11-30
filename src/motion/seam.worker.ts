/// <reference lib="webworker" />
/** Desenha as máscaras das emendas fora da thread da página. */
import { drawSeam } from './seamDraw'

self.onmessage = async (e: MessageEvent<{ seed: number }>) => {
  const canvas = drawSeam(e.data.seed) as unknown as OffscreenCanvas
  let blob: Blob | null = null
  try {
    blob = await canvas.convertToBlob({ type: 'image/png' })
  } catch {
    blob = null
  }
  ;(self as unknown as Worker).postMessage({ seed: e.data.seed, blob })
}
