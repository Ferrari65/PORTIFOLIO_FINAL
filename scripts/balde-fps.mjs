// Tempos do balde de tinta real (com npm run preview): node scripts/balde-fps.mjs [url] [largura] [altura]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const url = process.argv[2] ?? 'http://localhost:4173/'
const width = Number(process.argv[3] ?? 1440)
const height = Number(process.argv[4] ?? 900)
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 900, isMobile: width < 900 })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()))
await page.addInitScript(() => {
  const log = (window.__splash = { added: 0, removed: 0 })
  new MutationObserver((records) => {
    for (const r of records) {
      for (const n of r.addedNodes) if (n.dataset && 'splash' in n.dataset) log.added = performance.now()
      for (const n of r.removedNodes) if (n.dataset && 'splash' in n.dataset) log.removed = performance.now()
    }
  }).observe(document, { subtree: true, childList: true })
})
await page.goto(url, { waitUntil: 'commit' })
await page.waitForTimeout(1100)
await page.screenshot({ path: `shots/balde-real-${width}.png` })
await page.waitForFunction(() => window.__splash.removed > 0, null, { timeout: 15000 })
const r = await page.evaluate(() => window.__splash)
console.log(`${width}×${height}: balde pedido aos ${Math.round(r.added)} ms e encerrado aos ${Math.round(r.removed)} ms`)
console.log(errors.length ? errors.join('\n') : 'sem erros nem avisos')
await browser.close()
