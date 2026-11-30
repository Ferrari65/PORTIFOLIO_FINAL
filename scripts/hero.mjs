// Revisão da primeira tela: node scripts/hero.mjs [url]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const url = process.argv[2] ?? 'http://localhost:5173/'
mkdirSync('shots', { recursive: true })
// com a placa de vídeo, o 3D é desenhado como num navegador de verdade
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()))
await page.goto(url, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
await page.screenshot({ path: 'shots/hero-1-inicio.png' })

await page.getByRole('button', { name: 'Óleo' }).hover()
await page.waitForTimeout(500)
await page.screenshot({ path: 'shots/hero-2-suporte.png', clip: { x: 640, y: 560, width: 760, height: 340 } })

// a primeira pincelada: o ateliê ganha cor
await page.getByRole('button', { name: 'Pincel redondo' }).click()
const b = await page.locator('#tela').boundingBox()
await page.mouse.move(b.x + b.width * 0.18, b.y + b.height * 0.62)
await page.mouse.down()
for (let k = 1; k <= 30; k++) await page.mouse.move(b.x + b.width * (0.18 + k * 0.022), b.y + b.height * (0.62 - Math.sin(k / 8) * 0.28))
await page.screenshot({ path: 'shots/hero-3-cursor.png' })
await page.mouse.up()
await page.mouse.move(40, 880)
await page.waitForTimeout(900)
await page.screenshot({ path: 'shots/hero-4-revelando.png' })
await page.waitForTimeout(600)
await page.screenshot({ path: 'shots/hero-5-revelando.png' })
await page.waitForTimeout(2200)
await page.screenshot({ path: 'shots/hero-6-colorido.png' })

// o scroll, a partir de uma visita nova (sem desenho)
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
for (const [i, p] of [0.12, 0.24, 0.36, 0.9].entries()) {
  await page.evaluate((y) => window.scrollTo(0, y), 900 * 2 * p)
  await page.waitForTimeout(1400)
  await page.screenshot({ path: `shots/hero-7-scroll-${i}.png` })
}
await page.getByRole('button', { name: 'Ajustes' }).click({ force: true })
await page.waitForTimeout(300)
await page.screenshot({ path: 'shots/hero-8-ajustes.png' })
console.log(errors.length ? 'ERROS:\n' + errors.join('\n') : 'sem erros no console')
await browser.close()
