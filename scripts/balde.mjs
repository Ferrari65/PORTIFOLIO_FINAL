// Quadros do balde de tinta (precisa do npm run dev): node scripts/balde.mjs [largura] [altura]
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const width = Number(process.argv[2] ?? 1440)
const height = Number(process.argv[3] ?? 900)
const touch = width < 900
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const times = [0.22, 0.34, 0.5, 0.75, 1.1, 1.45, 1.7, 1.95]
const files = []
const errors = []
for (const t of times) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()))
  await page.goto(`http://localhost:5173/?quadro=${t}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2600)
  const file = resolve(`shots/balde-${width}-${String(t).replace('.', '_')}.png`)
  await page.screenshot({ path: file })
  files.push([t, file])
  await page.close()
}
const cols = touch ? 4 : 2
const cell = touch ? 300 : 720
const html = resolve('shots/balde.html')
writeFileSync(
  html,
  `<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${cell}px);gap:8px;background:#222;color:#fff;font:600 16px sans-serif">${files
    .map(([t, f]) => `<figure style="margin:0">${t} s<img style="display:block;width:${cell}px" src="${pathToFileURL(f)}"></figure>`)
    .join('')}`,
)
const sheet = await browser.newPage({ viewport: { width: cols * cell + (cols - 1) * 8, height: 400 } })
await sheet.goto(pathToFileURL(html).href, { waitUntil: 'load' })
await sheet.screenshot({ path: `shots/balde-${width}.png`, fullPage: true })
await browser.close()
console.log(errors.length ? errors.join('\n') : 'sem erros nem avisos')
