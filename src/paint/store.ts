/** Estado da pintura (ferramenta, cor, tamanhos) e o motor, separados da interface. */
import { create } from 'zustand'
import { AtelierEngine } from '../atelier/engine/Engine'
import type { ToolId } from '../atelier/engine/types'
import { normaliseHex } from '../lib/color'
import { paints } from '../styles/palette'

export const tools: { id: ToolId; label: string; key: string; size: number }[] = [
  { id: 'brush', label: 'Pincel redondo', key: 'b', size: 46 },
  { id: 'oil', label: 'Óleo', key: 'o', size: 60 },
  { id: 'watercolor', label: 'Aquarela', key: 'a', size: 96 },
  { id: 'pencil', label: 'Lápis', key: 'l', size: 22 },
  { id: 'eraser', label: 'Borracha', key: 'e', size: 70 },
]

const RECENT = 'yf-recent-colors'
function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT) ?? '[]')
    return Array.isArray(v) ? v.slice(0, 6) : []
  } catch {
    return []
  }
}

interface PaintState {
  tool: ToolId
  color: string
  sizes: Record<string, number>
  opacity: number
  /** quanto a aquarela se espalha, de 0 a 1 */
  water: number
  recent: string[]
  open: boolean
  setTool: (t: ToolId) => void
  setColor: (hex: string) => void
  setSize: (n: number) => void
  setOpacity: (n: number) => void
  setWater: (n: number) => void
  setOpen: (open: boolean) => void
}

export const usePaint = create<PaintState>((set) => ({
  tool: 'brush',
  color: paints.action,
  sizes: Object.fromEntries(tools.map((t) => [t.id, t.size])),
  opacity: 0.92,
  water: 0.6,
  recent: readRecent(),
  open: false,
  setTool: (tool) => set({ tool }),
  setColor: (hex) =>
    set((s) => {
      const color = normaliseHex(hex)
      const recent = [color, ...s.recent.filter((c) => c !== color)].slice(0, 6)
      try {
        localStorage.setItem(RECENT, JSON.stringify(recent))
      } catch {}
      return { color, recent, tool: s.tool === 'eraser' ? 'brush' : s.tool }
    }),
  setSize: (n) => set((s) => ({ sizes: { ...s.sizes, [s.tool]: Math.round(Math.min(260, Math.max(2, n))) } })),
  setOpacity: (opacity) => set({ opacity }),
  setWater: (water) => set({ water }),
  setOpen: (open) => set({ open }),
}))

export interface Studio {
  engine: AtelierEngine
  canvases: HTMLCanvasElement[]
}

let studio: Studio | null = null

/** Um único desenho para a página inteira: os mesmos canvas mudam de lugar entre a tela inicial e o ateliê. */
export function getStudio(): Studio {
  if (studio) return studio
  const canvases = ['surface', 'paint', 'live'].map((name) => {
    const c = document.createElement('canvas')
    c.dataset.layer = name
    return c
  })
  const engine = new AtelierEngine(canvases[0], canvases[1], canvases[2])
  if (engine.getSnapshot().surface !== 'canvas') engine.setSurface('canvas')
  window.addEventListener('pagehide', () => engine.flush())
  return (studio = { engine, canvases })
}

export const strokeParams = () => {
  const { tool, color, sizes, opacity, water } = usePaint.getState()
  return { tool, color, size: sizes[tool], opacity, intensity: tool === 'watercolor' ? water : 0.6, symmetry: 1, mirror: false }
}

export async function savePng() {
  const blob = await getStudio().engine.exportPNG()
  if (!blob) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `minha-pintura-${new Date().toISOString().slice(0, 10)}.png`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
