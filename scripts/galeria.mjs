// Revisão da galeria de projetos: node scripts/galeria.mjs [url] [largura] [altura]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const url = process.argv[2] ?? 'http://localhost:5173/'
const width = Number(process.argv[3] ?? 1440)
const height = Number(process.argv[4] ?? 900)
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
const log = (...a) => console.log(...a)

await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Projetos' }).click()
await page.waitForTimeout(2200)
await page.screenshot({ path: `shots/galeria-${height}-1.png` })
const position = () => page.locator('[aria-label="Posição na galeria"] p').innerText()
log('posição inicial:', (await position()).replace('\n', ' '))
// rolagem manual até o meio de um quadro: o encaixe deve centralizar
await page.mouse.move(width / 2, height / 2)
for (let i = 0; i < 4; i++) {
  await page.mouse.wheel(0, 130)
  await page.waitForTimeout(60)
}
await page.waitForTimeout(1600)
log('após a roda:', (await position()).replace('\n', ' '))
const centre = () =>
  page.evaluate(() => {
    const lit = document.querySelector('[data-frame][data-lit]')
    const r = lit.getBoundingClientRect()
    return Math.round(r.left + r.width / 2 - innerWidth / 2)
  })
log('quadro iluminado fora do centro (px):', await centre())
await page.screenshot({ path: `shots/galeria-${height}-2.png` })
await page.keyboard.press('ArrowRight')
await page.waitForTimeout(1500)
log('seta direita:', (await position()).replace('\n', ' '), 'desvio', await centre())
await page.getByRole('button', { name: 'Próximo', exact: false }).first().click()
await page.waitForTimeout(1500)
log('botão próximo:', (await position()).replace('\n', ' '))
await page.screenshot({ path: `shots/galeria-${height}-3.png` })
await page.locator('[data-frame]').nth(3).locator('button').hover()
await page.mouse.move(width / 2 + 90, height / 2 - 60, { steps: 6 })
await page.waitForTimeout(600)
await page.screenshot({ path: `shots/galeria-${height}-hover.png` })
await page.locator('[data-frame]').nth(3).locator('button').click()
await page.waitForTimeout(1400)
await page.screenshot({ path: `shots/galeria-${height}-detalhe.png` })
await page.keyboard.press('ArrowLeft')
await page.waitForTimeout(700)
await page.screenshot({ path: `shots/galeria-${height}-detalhe-2.png` })
await page.keyboard.press('Escape')
await page.waitForTimeout(600)
log('diálogo fechado:', (await page.getByRole('dialog').count()) === 0)
await page.evaluate(() => {
  const el = document.querySelector('[class*="others"]')
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 200)
})
await page.waitForTimeout(1200)
await page.screenshot({ path: `shots/galeria-${height}-outros.png` })
log(errors.length ? 'ERROS:\n' + errors.join('\n') : 'sem erros no console')
await browser.close()
