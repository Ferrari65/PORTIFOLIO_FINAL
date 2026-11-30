// Gera public/cavalete.webp, o substituto do cenário 3D (precisa do npm run dev).
// Rode de novo se mudar a paleta padrão ou as peças: node scripts/cavalete.mjs
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
// movimento reduzido: sem balde, cena colorida e parada
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__stage?.scene, null, { timeout: 20000 })
await page.waitForTimeout(1500)
const url = await page.evaluate(() => window.__stage.scene.snapshot())
writeFileSync('public/cavalete.webp', Buffer.from(url.split(',')[1], 'base64'))
await browser.close()
console.log('public/cavalete.webp atualizado')
