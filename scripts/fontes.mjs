// Compara direções tipográficas no próprio site (precisa do npm run dev): node scripts/fontes.mjs
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const g = (q) => `https://fonts.googleapis.com/css2?${q}&display=swap`
const options = [
  ['1 Bricolage Grotesque', g('family=Bricolage+Grotesque:opsz,wght@12..96,300..800&family=Figtree:wght@300..700'), "'Bricolage Grotesque'", "'Bricolage Grotesque'", "'Figtree'", 750, '-0.035em'],
  ['2 Syne', g('family=Syne:wght@500..800&family=Manrope:wght@300..700'), "'Syne'", "'Syne'", "'Manrope'", 700, '-0.02em'],
  ['3 Unbounded', g('family=Unbounded:wght@300..800&family=Figtree:wght@300..700'), "'Unbounded'", "'Unbounded'", "'Figtree'", 600, '-0.04em'],
  ['4 Assinatura (Mr Dafoe + Outfit)', g('family=Mr+Dafoe&family=Outfit:wght@200..700'), "'Mr Dafoe'", "'Outfit'", "'Outfit'", 600, '-0.025em'],
  ['5 Plus Jakarta Sans', g('family=Plus+Jakarta+Sans:wght@300..800'), "'Plus Jakarta Sans'", "'Plus Jakarta Sans'", "'Plus Jakarta Sans'", 800, '-0.045em'],
  ['6 Cormorant Garamond', g('family=Cormorant+Garamond:ital,wght@0,400..700;1,400..700&family=Mulish:wght@300..700'), "'Cormorant Garamond'", "'Cormorant Garamond'", "'Mulish'", 600, '-0.01em'],
]
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch()
const rows = []
for (const [label, href, name, display, text, weight, tracking] of options) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
  await page.evaluate(
    async ([href, name, display, text, weight, tracking]) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      document.head.appendChild(link)
      await new Promise((r) => (link.onload = r))
      const script = name.includes('Dafoe')
      const style = document.createElement('style')
      style.textContent = `
        :root { --font-display: ${display}, sans-serif; --font-text: ${text}, sans-serif; }
        h2, h3 { font-weight: ${weight} !important; letter-spacing: ${tracking} !important; font-variation-settings: normal !important; }
        #nome { font-family: ${name}, cursive !important; font-weight: ${script ? 400 : weight} !important; letter-spacing: ${script ? '0' : tracking} !important; line-height: ${script ? 0.95 : 0.94} !important; ${script ? 'font-size: clamp(5rem, 9.6vw, 9.5rem) !important;' : ''} }
        #nome > span:last-child { font-style: normal !important; padding-left: ${script ? '0.5em' : '0'} !important; font-weight: ${script ? 400 : weight} !important; }
        #inicio p, header a { font-style: normal; }
      `
      document.head.appendChild(style)
      await document.fonts.ready
    },
    [href, name, display, text, weight, tracking],
  )
  await page.waitForTimeout(1800)
  const left = resolve(`shots/fonte-${label[0]}-a.png`)
  await page.screenshot({ path: left, clip: { x: 0, y: 0, width: 720, height: 900 } })
  const y = await page.evaluate(() => document.getElementById('projetos').getBoundingClientRect().top + window.scrollY)
  await page.evaluate((v) => window.scrollTo(0, v), y)
  await page.waitForTimeout(1500)
  const right = resolve(`shots/fonte-${label[0]}-b.png`)
  await page.screenshot({ path: right, clip: { x: 0, y: 60, width: 720, height: 780 } })
  rows.push([label, left, right])
  await page.close()
}
const html = resolve('shots/fontes.html')
writeFileSync(
  html,
  `<body style="margin:0;display:grid;grid-template-columns:repeat(3,480px);gap:10px;background:#333;font:600 18px sans-serif;color:#fff">${rows
    .map(([n, a, b]) => `<figure style="margin:0"><figcaption style="padding:8px">${n}</figcaption><img width="480" src="${pathToFileURL(a)}"><img width="480" src="${pathToFileURL(b)}"></figure>`)
    .join('')}`,
)
const sheet = await browser.newPage({ viewport: { width: 1460, height: 600 } })
await sheet.goto(pathToFileURL(html).href, { waitUntil: 'load' })
await sheet.screenshot({ path: 'shots/comparacao-fontes.png', fullPage: true })
await browser.close()
console.log('ok')
