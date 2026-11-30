// Auditoria rápida: contraste dos textos, alvos de toque, tempo até desenhar e tarefas longas.
// Uso (com npm run preview): node scripts/qualidade.mjs [url]
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:4173/'
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })

const audit = async (viewport, touch) => {
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addInitScript(() => {
    window.__long = []
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true })
  })
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  const longAtLoad = await page.evaluate(() => window.__long.slice())
  // percorre a página para desenhar tudo
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < height; y += viewport.height * 0.8) {
    await page.evaluate((v) => window.scrollTo(0, v), y)
    await page.waitForTimeout(120)
  }
  await page.waitForTimeout(800)

  const report = await page.evaluate((touch) => {
    const parse = (c) => (c.match(/[\d.]+/g) || []).map(Number)
    const lum = ([r, g, b]) => {
      const f = (v) => {
        v /= 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const background = (el) => {
      for (let n = el; n; n = n.parentElement) {
        const c = parse(getComputedStyle(n).backgroundColor)
        if (c.length && (c[3] ?? 1) > 0.6) return c
      }
      return [247, 243, 236]
    }
    const low = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const seen = new Set()
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement
      const text = walker.currentNode.textContent.trim()
      if (!text || seen.has(el)) continue
      seen.add(el)
      const s = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      if (!r.width || s.visibility === 'hidden' || s.display === 'none' || el.closest('[aria-hidden="true"], .sr-only, [disabled]')) continue
      const fg = parse(s.color)
      const bg = background(el)
      const a = lum(fg)
      const b = lum(bg)
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const size = parseFloat(s.fontSize)
      const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700)
      if (ratio < (large ? 3 : 4.5)) low.push(`${ratio.toFixed(2)} "${text.slice(0, 28)}" ${Math.round(size)}px`)
    }
    const small = []
    if (touch)
      for (const el of document.querySelectorAll('a[href], button, input')) {
        const r = el.getBoundingClientRect()
        const s = getComputedStyle(el)
        if (!r.width || s.visibility === 'hidden' || el.closest('.skip-link')) continue
        if (r.height < 24 || r.width < 24) small.push(`${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 24)} ${Math.round(r.width)}×${Math.round(r.height)}`)
      }
    const headings = [...document.querySelectorAll('h1, h2, h3')].map((h) => h.tagName + ' ' + h.textContent.trim().slice(0, 30))
    return { low, small, headings, overflow: document.documentElement.scrollWidth - window.innerWidth }
  }, touch)

  console.log(`\n== ${viewport.width}×${viewport.height}`)
  console.log('tarefas longas no carregamento (ms):', longAtLoad.join(', ') || 'nenhuma')
  console.log('contraste baixo:', report.low.length ? '\n  ' + report.low.join('\n  ') : 'nenhum')
  if (touch) console.log('alvos menores que 24px:', report.small.join('; ') || 'nenhum')
  console.log('sobra horizontal:', report.overflow, 'px;', errors.join(' | ') || 'sem erros')
  if (!touch) console.log('títulos:', report.headings.join(' | '))
  await page.close()
}

await audit({ width: 1440, height: 900 }, false)
await audit({ width: 390, height: 844 }, true)
await browser.close()
