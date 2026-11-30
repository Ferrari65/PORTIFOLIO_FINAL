/**
 * Painel para experimentar fontes e cores no próprio site: abra com ?escolher no endereço.
 * Pode ser apagado (junto com as alternativas) depois que a escolha for feita.
 */
import { paletteId, palettes } from './palette'
import { fonts } from './typography'

export function mountChooser(fontId: string) {
  const params = new URLSearchParams(window.location.search)
  if (!params.has('escolher')) return
  const go = (key: string, value: string) => {
    params.set(key, value)
    window.location.search = params.toString()
  }
  const box = document.createElement('div')
  box.setAttribute('role', 'group')
  box.setAttribute('aria-label', 'Experimentar fontes e cores')
  box.style.cssText =
    'position:fixed;right:12px;bottom:12px;z-index:400;display:grid;gap:8px;padding:12px 14px;border-radius:16px;background:#fff;color:#1d1d28;box-shadow:0 14px 40px -12px rgba(0,0,0,.45);font:600 13px/1.2 system-ui,sans-serif'
  const row = (label: string, key: string, current: string, options: [string, string, string?][]) => {
    const line = document.createElement('div')
    line.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap'
    const title = document.createElement('span')
    title.textContent = label
    title.style.width = '38px'
    line.appendChild(title)
    for (const [value, text, dots] of options) {
      const b = document.createElement('button')
      b.type = 'button'
      b.setAttribute('aria-pressed', String(value === current))
      b.style.cssText = `display:flex;gap:6px;align-items:center;padding:6px 10px;border-radius:999px;cursor:pointer;font:inherit;border:2px solid ${value === current ? '#1d1d28' : '#d8d8e0'};background:#fff;color:#1d1d28`
      if (dots) {
        const swatch = document.createElement('span')
        swatch.style.cssText = `width:30px;height:12px;border-radius:999px;background:${dots}`
        b.appendChild(swatch)
      }
      b.append(text)
      b.onclick = () => go(key, value)
      line.appendChild(b)
    }
    box.appendChild(line)
  }
  row(
    'Fonte',
    'fonte',
    fontId,
    Object.entries(fonts).map(([id, f]) => [id, `${id.toUpperCase()} · ${f.name}`]),
  )
  row(
    'Cores',
    'cores',
    paletteId,
    Object.entries(palettes).map(([id, p]) => [id, `${id}`, `linear-gradient(90deg, ${p.paints.map((c, i) => `${c} ${i * 25}% ${(i + 1) * 25}%`).join(', ')})`]),
  )
  document.body.appendChild(box)
}
