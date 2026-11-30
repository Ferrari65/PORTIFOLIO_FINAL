/** O som das cerdas no papel: ruído filtrado cujo volume segue o quanto se está pintando. */
export interface BrushSound {
  /** @param amount quanto foi pintado neste quadro, de 0 a 1 */
  paint: (amount: number) => void
  destroy: () => void
}

export function createBrushSound(): BrushSound {
  const ctx = new AudioContext()
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = noise.getChannelData(0)
  // ruído com grão: as cerdas raspam em pequenos solavancos
  let rough = 0
  for (let i = 0; i < data.length; i++) {
    if (i % 90 === 0) rough = 0.35 + Math.random() * 0.65
    data[i] = (Math.random() * 2 - 1) * rough
  }
  const source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 1500
  band.Q.value = 0.8
  const gain = ctx.createGain()
  gain.gain.value = 0
  source.connect(band).connect(gain).connect(ctx.destination)
  source.start()
  void ctx.resume()
  return {
    paint(amount) {
      const t = ctx.currentTime
      const k = Math.min(1, amount)
      gain.gain.setTargetAtTime(k * 0.22, t, k ? 0.05 : 0.12)
      if (k) band.frequency.setTargetAtTime(900 + k * 2100 + Math.random() * 500, t, 0.08)
    },
    destroy() {
      void ctx.close()
    },
  }
}
