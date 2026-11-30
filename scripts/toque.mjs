// Toque real (eventos de toque do navegador), teclado e menu: node scripts/debug.mjs
import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(2200)
const cdp = await context.newCDPSession(page)
const swipe = async (x0, y0, x1, y1) => {
  const at = (t) => [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
  for (let i = 1; i <= 16; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 16) })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}
const count = () => page.locator('[data-strokes]').last().getAttribute('data-strokes')
const tela = await page.locator('#tela').boundingBox()

const before = await count()
await swipe(tela.x + tela.width / 2, tela.y + tela.height * 0.8, tela.x + tela.width / 2, tela.y)
await page.waitForTimeout(900)
console.log('deslize sobre a tela: rolou', await page.evaluate(() => Math.round(scrollY)), 'px; pinceladas', before, '->', await count())

await page.evaluate(() => scrollTo(0, 0))
await page.waitForTimeout(900)
await page.locator('#tela').tap()
await page.waitForTimeout(900)
console.log('toque na tela abre o ateliê:', await page.locator('dialog[open]').count())
const b = await page.locator('dialog [data-strokes]').boundingBox()
const start = await count()
await swipe(b.x + 20, b.y + b.height / 2, b.x + b.width - 20, b.y + b.height / 3)
await page.waitForTimeout(500)
console.log('pincelada com o dedo:', start, '->', await count())
await page.getByRole('button', { name: 'Limpar' }).tap()
await page.getByRole('button', { name: 'Limpar tela' }).tap()
console.log('limpar com confirmação: histórico', await count())
await page.getByRole('button', { name: 'Sair do ateliê' }).tap()
await page.waitForTimeout(500)

// teclado no computador
const desk = await browser.newPage({ viewport: { width: 1440, height: 900 } })
desk.on('pageerror', (e) => errors.push(String(e)))
await desk.goto('http://localhost:4173/', { waitUntil: 'networkidle' })
await desk.waitForTimeout(2000)
const order = []
for (let i = 0; i < 12; i++) {
  await desk.keyboard.press('Tab')
  order.push(await desk.evaluate(() => (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent).trim().slice(0, 22)))
}
console.log('ordem do Tab:', order.join(' | '))
await desk.getByRole('navigation').getByRole('link', { name: 'Trajetória' }).click()
await desk.waitForTimeout(2200)
console.log('menu > Trajetória: topo da seção em', await desk.evaluate(() => Math.round(document.getElementById('trajetoria').getBoundingClientRect().top)), 'px')
console.log(errors.length ? 'ERROS: ' + errors.join(' | ') : 'sem erros')
await browser.close()
