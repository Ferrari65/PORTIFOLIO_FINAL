// Quadros por segundo por trecho da página (com npm run preview): node scripts/desempenho.mjs [url]
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:4173/'
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)
console.log(
  'renderizador:',
  await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'desconhecido'
  }),
)
const topOf = (sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    const box = el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el
    return box.getBoundingClientRect().top + window.scrollY
  }, sel)
// primeira passada para desenhar tudo
const total = await page.evaluate(() => document.documentElement.scrollHeight)
for (let y = 0; y < total; y += 600) {
  await page.evaluate((v) => window.scrollTo(0, v), y)
  await page.waitForTimeout(90)
}
await page.waitForTimeout(1500)
const marks = [0, await topOf('#sobre'), await topOf('#projetos'), await topOf('#competencias'), await topOf('#trajetoria'), await topOf('#contato'), total]
const names = ['abertura', 'sobre e faixa', 'galeria', 'competências', 'trajetória', 'contato']
for (let i = 0; i < names.length; i++) {
  const [from, to] = [marks[i], marks[i + 1] - 900]
  await page.evaluate((v) => window.scrollTo(0, v), from)
  await page.waitForTimeout(700)
  const r = await page.evaluate(
    ([a, b]) =>
      new Promise((resolve) => {
        const start = performance.now()
        const frames = []
        let last = start
        const step = (t) => {
          frames.push(t - last)
          last = t
          const p = Math.min(1, (t - start) / 2500)
          window.scrollTo(0, a + Math.max(300, b - a) * p)
          if (p < 1) requestAnimationFrame(step)
          else {
            const sorted = frames.slice(1).sort((x, y) => x - y)
            resolve({ fps: Math.round((sorted.length * 1000) / (t - start)), mediana: Math.round(sorted[Math.floor(sorted.length / 2)]), p95: Math.round(sorted[Math.floor(sorted.length * 0.95)]) })
          }
        }
        requestAnimationFrame(step)
      }),
    [from, to],
  )
  console.log(names[i].padEnd(14), `${r.fps} fps; quadro mediano ${r.mediana} ms; 95% abaixo de ${r.p95} ms`)
}
await browser.close()
