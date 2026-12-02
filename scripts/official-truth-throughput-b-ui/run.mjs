// Isolierter Loopback-Pruefstand. Kein Upload, keine oeffentliche Route.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, webkit } from 'playwright'
import serverModule from './server.ts'

const require = createRequire(import.meta.url)
const esbuild = createRequire(require.resolve('tsx'))('esbuild')
const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = '/opt/cursor/artifacts'
const WIDTHS = [320, 375, 390, 1280]

const bundle = await esbuild.build({
  absWorkingDir: REPO,
  entryPoints: ['scripts/official-truth-throughput-b-ui/mount.tsx'],
  bundle: true,
  write: false,
  metafile: true,
  format: 'iife',
  platform: 'browser',
  jsx: 'automatic',
  alias: { '@': REPO },
  loader: { '.css': 'empty' },
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'silent',
})
const inputs = Object.keys(bundle.metafile.inputs)
assert.equal(inputs.some((input) => /throughput-read-contract-a-1|throughput-b-ui\/project|throughput-b-ui\/fixtures|read-core\.sql/.test(input)), false, inputs.join('\n'))
const config = require(join(REPO, 'tailwind.config.js'))
const cssFile = join(REPO, 'styles/globals.css')
const layoutChain = [
  'styles/white-mint.css',
  'styles/startseite.css',
  'styles/bildnachweis.css',
  'components/trips/organisieren/auswahl/suchauswahl.css',
  'components/readiness/at-visitor-preview.css',
]
const previewCss = (await Promise.all(layoutChain.map((path) => readFile(join(REPO, path), 'utf8')))).join('\n')
const css = await require('postcss')([
  require('tailwindcss/nesting')(),
  require('tailwindcss')({ ...config, content: [...config.content, './scripts/official-truth-throughput-b-ui/mount.tsx'] }),
  require('autoprefixer')(),
]).process(await readFile(cssFile, 'utf8'), { from: cssFile })
const html = '<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Durchstich B – synthetischer lokaler Test</title><link rel="stylesheet" href="/style.css"></head><body><div id="root"></div><script src="/mount.js" defer></script></body></html>'
let origin = ''
const server = createServer(async (request, response) => {
  const send = (status, type, body) => { response.writeHead(status, { 'content-type': type }); response.end(body) }
  try {
    if (request.headers.host !== new URL(origin).host) return send(403, 'text/plain', 'loopback only')
    if (request.method === 'GET' && request.url === '/') return send(200, 'text/html; charset=utf-8', html)
    if (request.method === 'GET' && request.url === '/mount.js') return send(200, 'application/javascript; charset=utf-8', bundle.outputFiles[0].contents)
    if (request.method === 'GET' && request.url === '/style.css') return send(200, 'text/css; charset=utf-8', `${css.css}\n${previewCss}`)
    if (request.method === 'POST' && request.url === '/api/readiness/at-visa') {
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      const codes = Array.isArray(body.citizenshipCountryCodes) ? body.citizenshipCountryCodes : []
      const view = {
        input: { destinationCountryCode: 'AT', citizenshipCountryCodes: codes },
        generatedAt: new Date().toISOString(),
        synthetic: false,
        cells: codes.map((country) => ({ country, label: country, results: [{ status: 'unavailable', title: 'Derzeit nicht verfügbar', message: 'Für diese Kombination liegt keine freigegebene Auskunft vor.' }] })),
      }
      return send(200, 'application/json; charset=utf-8', JSON.stringify(view))
    }
    if (request.method !== 'POST' || request.url !== '/query') return send(404, 'text/plain', 'not found')
    if (request.headers['x-jetnity-synthetic-test'] !== 'B' || request.headers['content-type'] !== 'application/json') return send(403, 'text/plain', 'synthetic only')
    const chunks = []
    let length = 0
    for await (const chunk of request) {
      length += chunk.length
      if (length > 4096) return send(413, 'text/plain', 'too large')
      chunks.push(chunk)
    }
    const abort = new AbortController()
    response.on('close', () => { if (!response.writableEnded) abort.abort() })
    const value = await serverModule.harnessQuery(JSON.parse(Buffer.concat(chunks).toString('utf8')), abort.signal)
    if (!response.destroyed) send(200, 'application/json; charset=utf-8', JSON.stringify(value))
  } catch {
    if (!response.destroyed) send(400, 'text/plain', 'invalid')
  }
})
await mkdir(OUT, { recursive: true })
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
origin = `http://127.0.0.1:${server.address().port}`

function luminance(channels) {
  const linear = channels.map((channel) => {
    const value = channel / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}
function ratio(foreground, background) {
  const a = luminance(foreground)
  const b = luminance(background)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

async function measure(page) {
  return page.evaluate(() => {
    const parse = (value) => {
      const match = value.match(/rgba?\((\d+), (\d+), (\d+)/)
      return match ? [Number(match[1]), Number(match[2]), Number(match[3]), value.startsWith('rgba') ? Number(value.split(',')[3]) : 1] : null
    }
    const backgroundOf = (element) => {
      let node = element
      while (node) {
        const parsed = parse(getComputedStyle(node).backgroundColor)
        if (parsed && parsed[3] > 0.2) return parsed.slice(0, 3)
        node = node.parentElement
      }
      return [255, 255, 255]
    }
    const sample = (selector) => {
      const element = document.querySelector(selector)
      if (!element) return null
      const color = parse(getComputedStyle(element).color)?.slice(0, 3)
      return color ? { color, background: backgroundOf(element) } : null
    }
    const root = document.querySelector('#einreise-probe')
    const texts = []
    if (root) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT)
      let node = walker.currentNode
      while (node) {
        const element = node
        const style = getComputedStyle(element)
        const hidden = style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0
          || element.classList.contains('sr-only') || element.getAttribute('aria-hidden') === 'true'
        const text = [...element.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim())
          ? element.textContent.trim() : ''
        if (!hidden && text && style.color) {
          const color = parse(style.color)?.slice(0, 3)
          if (color) texts.push({ text: text.slice(0, 80), color, background: backgroundOf(element) })
        }
        node = walker.nextNode()
      }
    }
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      texts,
      pressed: sample('#darstellung [aria-pressed="true"]'),
      slots: root ? root.querySelectorAll('[data-throughput-slot]').length : 0,
      theme: root?.getAttribute('data-workspace-theme') ?? '',
      separated: Boolean(root?.querySelector('[data-throughput-separated="closed"]')),
    }
  })
}

const report = { origin, browsers: {}, notRun: ['Echtes iPhone/Safari: NOT_RUN', 'Echtes Geraet und gehostete Research-Daten: NOT_RUN'] }
const failures = []

async function assertFocusClearsHeader(page, label) {
  async function placeUnderHeader(selector) {
    await page.evaluate((next) => {
      const summary = document.querySelector('#einreise-probe [data-throughput-optional] summary')
      const top = summary.getBoundingClientRect().top + window.scrollY
      window.scrollTo(0, Math.max(0, top - 20))
      document.documentElement.style.scrollBehavior = 'auto'
      window.__focusTop = undefined
      document.querySelector(next).focus({ preventScroll: true })
    }, selector)
  }
  async function readSettledFocus() {
    await page.waitForTimeout(50)
    return page.evaluate(() => {
      const header = document.querySelector('[data-test-header="public"]').getBoundingClientRect()
      const active = document.activeElement
      const box = active.getBoundingClientRect()
      const style = getComputedStyle(active)
      return {
        headerBottom: header.bottom,
        top: box.top,
        bottom: box.bottom,
        height: window.innerHeight,
        shadow: style.boxShadow,
        outline: style.outlineStyle,
        margin: style.scrollMarginTop,
        tag: active?.tagName ?? '',
      }
    })
  }
  await placeUnderHeader('#throughput-harness > summary')
  await page.keyboard.press('Shift+Tab')
  await page.waitForFunction(() => (document.activeElement?.textContent ?? '').includes('Zusätzliche Hinweise'))
  const backward = await readSettledFocus()
  assert.ok(backward.top >= backward.headerBottom - 1, `${label} backward under header top=${backward.top} header=${backward.headerBottom} margin=${backward.margin}`)
  assert.ok(backward.bottom <= backward.height + 1, `${label} backward clipped top=${backward.top} bottom=${backward.bottom} viewport=${backward.height} margin=${backward.margin}`)
  assert.ok(backward.shadow !== 'none' || backward.outline !== 'none', `${label} focus hidden shadow=${backward.shadow} outline=${backward.outline}`)
  await placeUnderHeader('#einreise-probe button[type="submit"]')
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => (document.activeElement?.textContent ?? '').includes('Zusätzliche Hinweise'))
  const forward = await readSettledFocus()
  assert.ok(forward.top >= forward.headerBottom - 1, `${label} forward under header top=${forward.top} header=${forward.headerBottom} margin=${forward.margin}`)
  assert.ok(forward.bottom <= forward.height + 1, `${label} forward clipped top=${forward.top} bottom=${forward.bottom} viewport=${forward.height}`)
}

async function exercise(browserName, browserType) {
  const browser = await browserType.launch()
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, recordVideo: browserName === 'chromium' ? { dir: OUT, size: { width: 390, height: 844 } } : undefined })
  const page = await context.newPage()
  const shots = []
  try {
    await page.goto(origin, { waitUntil: 'networkidle' })
    const probe = page.locator('#einreise-probe')
    await probe.locator('select').nth(0).selectOption('AT')
    await probe.locator('select').nth(1).selectOption('CH')
    await probe.getByRole('button', { name: 'Einreise anzeigen' }).click()
    await probe.locator('[data-throughput-slot="K6"]').waitFor()
    const atText = await probe.innerText()
    assert.equal(await probe.locator('[data-at-guidance]').count(), 0)
    assert.equal(await probe.locator('[data-at-official-form]').count(), 0)
    assert.equal(await probe.locator('[data-einreise-kundenanzeige]').count(), 0)
    assert.equal(await probe.locator('[data-throughput-optional]').evaluate((element) => element.open), false)
    assert.match(atText, /Prüfdatum: Derzeit nicht verfügbar/)
    assert.match(atText, /Es liegt noch keine freigegebene Prüfung vor/)
    assert.match(atText, /Gesundheit\. Derzeit nicht verfügbar/)
    assert.doesNotMatch(atText, /90 €|Schengenvisum|Antragsformular_Visum|1970/)
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width === 1280 ? 900 : 844 })
      for (const theme of ['light', 'dark']) {
        await page.locator('#darstellung').getByRole('button', { name: theme === 'dark' ? 'Dunkel' : 'Hell' }).click()
        const measured = await measure(page)
        assert.equal(measured.theme, theme)
        assert.equal(measured.slots, 10)
        assert.equal(measured.separated, true)
        assert.ok(measured.overflow <= 1, `overflow ${width} ${theme}`)
        assert.ok(measured.texts.length >= 10, `texts ${measured.texts.length}`)
        let worst = Infinity
        for (const sample of measured.texts) {
          const value = ratio(sample.color, sample.background)
          if (value < worst) worst = value
          assert.ok(value >= 4.5, `${theme} ${width} ${value.toFixed(2)} ${sample.text}`)
        }
        assert.ok(measured.pressed)
        const pressed = ratio(measured.pressed.color, measured.pressed.background)
        assert.ok(pressed >= 4.5, `pressed ${pressed}`)
        const file = join(OUT, `throughput-b-einreise-${browserName}-${width}-${theme}.png`)
        await probe.screenshot({ path: file })
        shots.push(file)
        report.browsers[browserName] = report.browsers[browserName] ?? { status: 'pass', shots, worstContrast: {} }
        report.browsers[browserName].worstContrast[`${width}-${theme}`] = Number(worst.toFixed(3))
        if (width === 375 || width === 1280) await assertFocusClearsHeader(page, `${browserName} ${width} ${theme}`)
      }
    }
    const details = probe.locator('[data-throughput-optional]')
    await details.locator('summary').click()
    assert.equal(await details.evaluate((element) => element.open), true)
    await details.locator('summary').click()
    assert.equal(await details.evaluate((element) => element.open), false)
    await page.setViewportSize({ width: 375, height: 844 })
    await page.locator('#darstellung').getByRole('button', { name: 'Hell' }).click()
    await probe.locator('select').nth(0).selectOption('TH')
    await probe.locator('select').nth(1).selectOption('CH')
    await probe.getByRole('button', { name: 'Einreise anzeigen' }).click()
    await probe.locator('[data-official-next-eight-country="TH"]').waitFor()
    assert.equal(await probe.locator('[data-throughput-slot]').count(), 0)
    assert.equal(await probe.locator('[data-einreise-kundenanzeige]').count(), 1)
    const thai = await probe.innerText()
    assert.match(thai, /Thailand/)
    assert.doesNotMatch(thai, /Pflichtthemen|Prüfdatum: Derzeit nicht verfügbar\. Es liegt noch keine freigegebene Prüfung vor/)
    await probe.screenshot({ path: join(OUT, `throughput-b-einreise-${browserName}-th-ch-375-light.png`) })
    await probe.locator('select').nth(1).selectOption('HR')
    await probe.getByRole('button', { name: 'Einreise anzeigen' }).click()
    await probe.locator('[data-official-next-eight-country="TH"]').waitFor()
    assert.equal(await probe.locator('[data-throughput-slot]').count(), 0)
    const harness = page.locator('#throughput-harness')
    await harness.locator('summary').first().click()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator('#darstellung').getByRole('button', { name: 'Hell' }).click()
    await harness.getByLabel('Testfall').selectOption('ch')
    await harness.getByLabel('Pass 1').selectOption('CH')
    await harness.getByRole('button', { name: 'Themen anzeigen' }).click()
    await page.waitForSelector('[data-throughput-research="shown"]')
    await page.screenshot({ path: join(OUT, `throughput-b-${browserName}-ch-research.png`), fullPage: true })
    const focused = await page.evaluate(() => document.activeElement?.textContent ?? '')
    assert.match(focused, /Themenstand für Österreich/)
    const shown = await page.locator('[data-throughput-b]').innerText()
    assert.match(shown, /Synthetischer Forschungsbeleg Schweiz ohne Rechtswirkung/)
    assert.match(shown, /Aktuelle Auskunft: Derzeit nicht verfügbar/)
    assert.match(shown, /Synthetische Testdaten/)
    assert.doesNotMatch(shown, /Drittstaat|third_country/)
    await harness.getByLabel('Testfall').selectOption('race')
    await harness.getByLabel('Pass 1').selectOption('CH')
    await harness.getByRole('button', { name: 'Themen anzeigen' }).click()
    await harness.getByLabel('Pass 1').selectOption('DE')
    await harness.getByRole('button', { name: 'Themen anzeigen' }).click()
    await page.waitForSelector('text=Synthetischer Forschungsbeleg Deutschland ohne Rechtswirkung')
    await page.waitForTimeout(600)
    const raced = await page.locator('[data-throughput-b]').innerText()
    assert.match(raced, /Synthetischer Forschungsbeleg Deutschland ohne Rechtswirkung/)
    assert.doesNotMatch(raced, /Synthetischer Forschungsbeleg Schweiz ohne Rechtswirkung/)
    await harness.getByLabel('Pass 1').selectOption('FR')
    await harness.getByRole('button', { name: 'Themen anzeigen' }).click()
    await page.waitForSelector('[data-throughput-hold="fr"]')
    const france = await page.locator('[data-throughput-b]').innerText()
    assert.match(france, /Frankreich bleibt zurückgestellt/)
    assert.doesNotMatch(france, /Synthetischer Forschungsbeleg|Drittstaat/)
    await harness.getByLabel('Testfall').selectOption('at')
    await harness.getByLabel('Pass 1').selectOption('AT')
    await harness.getByRole('button', { name: 'Themen anzeigen' }).click()
    await page.waitForSelector('[data-throughput-scope-note="own-state"]')
    const austria = await page.locator('[data-throughput-b]').innerText()
    await page.screenshot({ path: join(OUT, `throughput-b-${browserName}-at-own-state.png`), fullPage: true })
    assert.match(austria, /Eigenstaat/)
    assert.doesNotMatch(austria, /Drittstaat|third_country/)
    await harness.getByLabel('Testfall').selectOption('off')
    await harness.getByLabel('Pass 1').selectOption('CH')
    await harness.getByRole('button', { name: 'Themen anzeigen' }).click()
    await page.getByText('Themenstand geladen.').waitFor()
    const off = await page.locator('[data-throughput-b]').innerText()
    assert.doesNotMatch(off, /Synthetischer Forschungsbeleg/)
    assert.match(off, /Derzeit nicht verfügbar/)
    report.browsers[browserName] = { ...report.browsers[browserName], status: 'pass', shots }
  } finally {
    await context.close()
    await browser.close()
  }
}

try {
  await exercise('chromium', chromium)
  try {
    await exercise('webkit', webkit)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (/executable|browserType.launch|not found/i.test(message)) report.notRun.push(`Desktop WebKit: NOT_RUN (${message.split('\n')[0]})`)
    else throw error
  }
  await writeFile(join(OUT, 'throughput-b-report.json'), JSON.stringify(report, null, 2))
} catch (error) {
  failures.push(error instanceof Error ? error.stack ?? error.message : String(error))
  await writeFile(join(OUT, 'throughput-b-report.json'), JSON.stringify({ ...report, failures }, null, 2))
  process.exitCode = 1
} finally {
  await new Promise((resolve) => server.close(resolve))
}
if (failures.length) console.error(failures.join('\n'))
else console.log(JSON.stringify(report, null, 2))
