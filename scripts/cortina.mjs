// Transição pelo menu e botão sob o mouse: node scripts/cortina.mjs [url]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const url = process.argv[2] ?? 'http://localhost:5173/'
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)

const cta = page.getByRole('link', { name: 'Ver projetos' })
const box = await cta.boundingBox()
await page.mouse.move(box.x + 20, box.y + box.height / 2)
await page.waitForTimeout(140)
await page.mouse.move(box.x + 60, box.y + box.height / 2)
await page.waitForTimeout(700)
await page.screenshot({ path: 'shots/botao-hover.png', clip: { x: box.x - 40, y: box.y - 30, width: 520, height: 120 } })

await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Competências' }).click()
await page.waitForTimeout(420)
await page.screenshot({ path: 'shots/transicao-1.png' })
await page.waitForTimeout(260)
await page.screenshot({ path: 'shots/transicao-2.png' })
await page.waitForTimeout(330)
await page.screenshot({ path: 'shots/transicao-3.png' })
await page.waitForTimeout(1500)
console.log('seção no topo (px):', await page.evaluate(() => Math.round(document.getElementById('competencias').getBoundingClientRect().top)))
await page.screenshot({ path: 'shots/transicao-4.png' })
await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Início' }).click()
await page.waitForTimeout(2000)
console.log('y após Início:', await page.evaluate(() => Math.round(scrollY)))
console.log(errors.length ? 'ERROS:\n' + errors.join('\n') : 'sem erros no console')
await browser.close()
