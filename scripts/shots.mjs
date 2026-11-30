// Verificação de ponta a ponta: node scripts/shots.mjs [url] [computador|notebook|tablet|celular|reduzido]
import { chromium } from 'playwright'
import { mkdirSync, statSync } from 'node:fs'

const url = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:5173/'
const only = process.argv.slice(2).find((a) => !a.startsWith('http'))
mkdirSync('shots', { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const touch = { hasTouch: true, isMobile: true }
const sizes = {
  computador: { viewport: { width: 1440, height: 900 } },
  notebook: { viewport: { width: 1366, height: 700 } },
  tablet: { viewport: { width: 820, height: 1180 }, ...touch },
  celular: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...touch },
  reduzido: { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' },
}

for (const [name, options] of Object.entries(sizes)) {
  if (only && only !== name) continue
  const page = await browser.newPage(options)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(4000) // o balde de tinta da abertura
  const shot = (n) => page.screenshot({ path: `shots/${name}-${n}.png` })
  const log = (...a) => console.log(name.padEnd(10), ...a)
  const to = async (y) => {
    await page.evaluate((v) => window.scrollTo(0, v), y)
    await page.waitForTimeout(1100)
  }
  const top = (sel) => page.evaluate((s) => {
    const el = document.querySelector(s)
    const box = el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el
    return box.getBoundingClientRect().top + window.scrollY
  }, sel)
  const height = await page.evaluate(() => innerHeight)
  const desktop = options.viewport.width > 900

  await shot('0-inicio')

  // pintar na tela inicial (computador) ou no modo ateliê (toque)
  const draw = async (selector, count = 3) => {
    const b = await page.locator(selector).boundingBox()
    for (let i = 0; i < count; i++) {
      const y = b.y + b.height * (0.2 + i * 0.22)
      await page.mouse.move(b.x + b.width * 0.12, y)
      await page.mouse.down()
      for (let k = 1; k <= 30; k++) await page.mouse.move(b.x + b.width * (0.12 + k * 0.025), y + Math.sin(k / 5 + i) * b.height * 0.1)
      await page.mouse.up()
    }
  }
  const strokes = () => page.locator('[data-strokes]').last().getAttribute('data-strokes')

  if (desktop) {
    for (const [i, tool] of ['Pincel redondo', 'Óleo', 'Aquarela', 'Lápis'].entries()) {
      await page.getByRole('toolbar', { name: 'Instrumentos de pintura' }).getByRole('button', { name: tool }).click()
      await page.getByRole('button', { name: /^Tinta / }).nth([0, 1, 3, 5][i]).click() // as porções da paleta
      const b = await page.locator('#tela').boundingBox()
      const y = b.y + b.height * (0.18 + i * 0.2)
      await page.mouse.move(b.x + b.width * 0.1, y)
      await page.mouse.down()
      for (let k = 1; k <= 30; k++) await page.mouse.move(b.x + b.width * (0.1 + k * 0.026), y + Math.sin(k / 5 + i) * 28)
      if (i === 3) await shot('1-cursor')
      await page.mouse.up()
    }
    await page.waitForTimeout(900)
    log('pinceladas na tela inicial:', await strokes())
    await page.keyboard.press('Control+z')
    log('após Ctrl+Z:', await strokes())
    await page.keyboard.press('Control+y')
    await shot('1-pintado')
    await page.getByRole('button', { name: 'Tela cheia' }).click()
    await page.waitForTimeout(900)
    log('no ateliê:', await strokes())
    await shot('2-atelie')
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Salvar PNG' }).click()])
    log('png bytes:', statSync(await download.path()).size)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    log('de volta:', await strokes())
  } else {
    await page.getByRole('button', { name: 'Pintar na tela' }).tap()
    await page.waitForTimeout(900)
    await draw('dialog [data-strokes]')
    await page.waitForTimeout(500)
    log('pinceladas no ateliê:', await strokes())
    await shot('2-atelie')
    await page.getByRole('button', { name: 'Sair do ateliê' }).click()
    await page.waitForTimeout(600)
    log('de volta:', await strokes())
  }

  // descida pela primeira tela e demais seções
  await to(0)
  for (const [i, p] of [0.2, 0.45, 0.7, 1].entries()) {
    await to(desktop ? height * 2 * p : height * 1.1 * p)
    await shot(`3-scroll-${i}`)
  }
  for (const id of ['sobre', 'projetos', 'competencias', 'trajetoria', 'contato']) {
    const y = await top(`#${id}`)
    await to(y + (id === 'sobre' ? height * 0.35 : 0))

    await shot(`4-${id}`)
    if (id === 'trajetoria' || id === 'sobre') {
      await to(y + height * 0.7)
      await shot(`4-${id}-b`)
    }
  }

  // detalhe de projeto
  await to(await top('#projetos'))
  const first = page.getByRole('button', { name: /^Ver detalhes/ }).first()
  await first.scrollIntoViewIfNeeded()
  await first.click()
  await page.waitForTimeout(900)
  await shot('5-detalhe')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(700)
  log('detalhe fechou:', (await page.getByRole('dialog').count()) === 0)

  // menu e volta ao topo (reversibilidade)
  if (!desktop) await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'Início' }).click()
  await page.waitForTimeout(2200)
  log('y após "Início":', await page.evaluate(() => Math.round(scrollY)))
  await shot('6-volta')

  // quadros por segundo durante uma rolagem contínua
  const fps = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const start = performance.now()
        let frames = 0
        let worst = 0
        let last = start
        const step = (t) => {
          frames++
          worst = Math.max(worst, t - last)
          last = t
          window.scrollTo(0, (t - start) * 2.2)
          if (t - start < 3000) requestAnimationFrame(step)
          else resolve({ fps: Math.round((frames * 1000) / (t - start)), piorQuadro: Math.round(worst) })
        }
        requestAnimationFrame(step)
      }),
  )
  log('rolagem:', JSON.stringify(fps))

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  log('após recarregar:', await strokes())
  log('sobra horizontal px:', await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
  log(errors.length ? 'ERROS: ' + errors.join(' | ') : 'sem erros no console')
  await page.close()
}
await browser.close()
