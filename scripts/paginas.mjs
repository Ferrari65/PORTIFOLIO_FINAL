// Uma captura por seção: node scripts/paginas.mjs [url] [prefixo] [largura] [altura]
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const url = process.argv[2] ?? 'http://localhost:4173/'
const prefix = process.argv[3] ?? 'pag'
const width = Number(process.argv[4] ?? 1440)
const height = Number(process.argv[5] ?? 900)
const touch = width < 900
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
const files = []
const shot = async (name) => {
  const file = resolve(`shots/${prefix}-${name}.png`)
  await page.screenshot({ path: file })
  files.push(file)
}
await shot('0-inicio')
const top = (sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    const box = el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el
    return box.getBoundingClientRect().top + window.scrollY
  }, sel)
/** rola como um visitante, para as entradas acontecerem no caminho */
const travel = async (target) => {
  const from = await page.evaluate(() => scrollY)
  for (let i = 1; i <= 6; i++) {
    await page.evaluate((v) => window.scrollTo(0, v), from + ((target - from) * i) / 6)
    await page.waitForTimeout(140)
  }
}
for (const [name, sel, extra] of [
  ['1-sobre', '#sobre', 0.02],
  ['2-canto', '#sobre', 0.62],
  ['3-projetos', '#projetos', 0.25],
  ['4-pilha', '#projetos', 2.05],
  ['5-outros', '#projetos .moreTitle, #projetos > h3', -0.15],
  ['6-contato', '#contato', 0],
]) {
  await travel((await top(sel)) + height * extra)
  await page.waitForTimeout(2000)
  await shot(name)
}
await travel(await page.evaluate(() => document.documentElement.scrollHeight))
await page.waitForTimeout(1500)
await shot('7-fim')
await travel((await top('#projetos')) + height * 0.25)
await page.waitForTimeout(800)
await page.getByRole('button', { name: 'Ver detalhes de NEXA' }).click({ force: true })
await page.waitForTimeout(1800)
await shot('8-detalhe')

// folha de revisão
const cols = touch ? 5 : 3
const cell = touch ? 300 : 480
const html = resolve(`shots/${prefix}.html`)
writeFileSync(
  html,
  `<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${cell}px);gap:8px;background:#333">${files.map((f) => `<img style="width:${cell}px;align-self:start" src="${pathToFileURL(f)}">`).join('')}`,
)
const sheet = await browser.newPage({ viewport: { width: cols * cell + (cols - 1) * 8, height: 300 } })
await sheet.goto(pathToFileURL(html).href, { waitUntil: 'load' })
await sheet.screenshot({ path: `shots/${prefix}-folha.png`, fullPage: true })
await browser.close()
console.log(errors.length ? errors.join('\n') : 'sem erros no console')
