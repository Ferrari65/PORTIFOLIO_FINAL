// Junta as capturas de um aparelho numa imagem só: node scripts/folha.mjs celular
import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const names = ['0-inicio', '2-atelie', '3-scroll-1', '3-scroll-3', '4-sobre', '4-projetos', '4-competencias', '4-trajetoria', '4-contato', '5-detalhe']
const browser = await chromium.launch()
for (const device of process.argv.slice(2)) {
  const page = await browser.newPage({ viewport: { width: 1532, height: 600 } })
  const imgs = names.map((n) => `<img style="width:300px;align-self:start" src="${pathToFileURL(resolve(`shots/${device}-${n}.png`))}">`).join('')
  const file = resolve(`shots/${device}-folha.html`)
  const { writeFileSync } = await import('node:fs')
  writeFileSync(file, `<body style="margin:0;background:#333;display:grid;grid-template-columns:repeat(5,300px);gap:8px">${imgs}`)
  await page.goto(pathToFileURL(file).href, { waitUntil: 'load' })
  await page.screenshot({ path: `shots/${device}-folha.png`, fullPage: true })
}
await browser.close()
