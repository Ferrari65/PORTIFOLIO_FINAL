import { useEffect } from 'react'
import { getStudio, savePng, tools, usePaint } from './store'

/** Atalhos valem no modo ateliê e enquanto o cavalete está na tela. */
export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = usePaint.getState()
      const easelVisible = window.scrollY < window.innerHeight * 1.8
      if (!s.open && !easelVisible) return
      const target = e.target as HTMLElement
      if (target.closest?.('input:not([type="range"]), textarea')) return
      const { engine } = getStudio()
      const k = e.key.toLowerCase()
      const mod = e.ctrlKey || e.metaKey
      if (mod && (k === 'z' || k === 'y')) {
        e.preventDefault()
        if (k === 'y' || e.shiftKey) engine.redo()
        else engine.undo()
      } else if (mod && k === 's') {
        e.preventDefault()
        savePng()
      } else if (!mod && !e.altKey) {
        const tool = tools.find((t) => t.key === k)
        if (tool) s.setTool(tool.id)
        else if (k === '[') s.setSize(s.sizes[s.tool] * 0.85)
        else if (k === ']') s.setSize(s.sizes[s.tool] * 1.18)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
