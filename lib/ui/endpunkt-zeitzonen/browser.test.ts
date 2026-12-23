import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { chromium, webkit, type Browser, type BrowserContext, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { reiseLesen } from '@/lib/trips/schema'
import type {} from '@/lib/ui/endpunkt-zeitzonen/isolated-harness'

const browserNamen = process.env.ZEITZONEN_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const
const browsers: Partial<Record<(typeof browserNamen)[number], Browser>> = {}
const seiten: Partial<Record<(typeof browserNamen)[number], { context: BrowserContext; page: Page }>> = {}
const speicher = 'jetnity:reise:v3'
const reisePfad = '/reisen/trip-white-mint?ansicht=plan'
const bilder = process.env.CI === 'true' ? null : '/opt/cursor/artifacts/endpunkt-zeitzonen'
const trip = aufenthaltFixture()
let server: Server
let origin: string
let isolatedOrigin: string

async function screenshot(page: Page, name: string) {
  if (!bilder) return
  await page.screenshot({ path: `${bilder}/${name}`, fullPage: true })
}

async function produktSeite(name: (typeof browserNamen)[number], width: number, height: number, theme: 'light' | 'dark') {
  let stand = seiten[name]
  if (!stand) {
    const context = await browsers[name]!.newContext({ viewport: { width, height }, locale: 'de-CH' })
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    stand = { context, page }
    seiten[name] = stand
  }
  await stand.page.setViewportSize({ width, height })
  if (!stand.page.url().startsWith(origin)) await stand.page.goto(origin + reisePfad)
  await stand.page.evaluate(({ trip, theme, speicher }) => {
    localStorage.setItem('jetnity:workspace-theme:v1', theme)
    localStorage.setItem('test:font', '100')
    localStorage.setItem(speicher, JSON.stringify(trip))
  }, { trip, theme, speicher })
  await stand.page.goto(origin + reisePfad)
  return stand.page
}

before(async () => {
  if (bilder) mkdirSync(bilder, { recursive: true })
  assert.ok(reiseLesen(trip))
  const [css, js, isolatedJs] = await Promise.all([
    projektCss(),
    bundeln(false),
    bundeln(false, 'lib/ui/endpunkt-zeitzonen/isolated-harness.tsx'),
  ])
  const font = [...readFileSync('node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf')]
  const html = dokument(css, `var __name=(target)=>target;void(async()=>{
    const font=new FontFace('LocalTest',new Uint8Array(${JSON.stringify(font)}));await font.load();document.fonts.add(font);
    const style=document.createElement('style');style.textContent='*{font-family:LocalTest,sans-serif !important}html{font-size:'+localStorage.getItem('test:font')+'% !important}';document.head.appendChild(style);${js}})();`)
  const isolatedHtml = dokument(css, `var __name=(target)=>target;void(async()=>{${isolatedJs}})();`)
  server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    if (path === '/isoliert') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(isolatedHtml); return }
    if (path.startsWith('/api/')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ photo: null, grund: 'kein-foto' })) }
    else if (/^\/(images|brand)\//.test(path)) { try { res.end(readFileSync(join(process.cwd(), 'public', path))) } catch { res.writeHead(404); res.end() } }
    else { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html) }
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  isolatedOrigin = `${origin}/isoliert`

  for (const name of browserNamen) {
    if (name === 'webkit') browsers[name] = await webkit.launch()
    else {
      try { browsers[name] = await chromium.launch() }
      catch (e) {
        if (!(e instanceof Error) || !e.message.includes("Executable doesn't exist")) throw e
        browsers[name] = await chromium.launch({ channel: 'chrome' })
      }
    }
  }
}, { timeout: 90_000 })

after(async () => {
  for (const stand of Object.values(seiten)) await stand?.context.close()
  for (const browser of Object.values(browsers)) await browser?.close()
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
})

describe('Endpunktzeitzonen Browser', { concurrency: 1 }, () => {
  for (const name of browserNamen) {
    for (const theme of ['light', 'dark'] as const) {
      for (const [width, height] of [[320, 900], [390, 900], [768, 900], [1280, 960], [1280, 680]] as const) {
        test(`${name} ${theme} ${width}x${height}: normaler Produktpfad ohne Zeitzonenfelder`, { timeout: 60_000 }, async () => {
          const page = await produktSeite(name, width, height, theme)
          await page.locator('[data-u1c-lauf="stage-b"]').click()
          await page.locator('[data-aufenthalt-teile]').waitFor()
          await page.locator('[data-aufenthalt-bearbeiten="ferry"]').click()
          await page.locator('[data-planpunkt-editor]').waitFor()
          assert.equal(await page.locator('[data-endpunkt-zeitzonen]').count(), 0)
          assert.match(await page.locator('[data-planpunkt-editor]').innerText(), /Zeitzonen sind noch nicht hinterlegt/)
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          assert.ok(overflow <= 1, `horizontal overflow ${overflow}`)
          await screenshot(page, `${name}-${theme}-${width}x${height}-produkt.png`)
        })
      }
    }

    test(`${name}: isolierte Auswahl, Dauer und 200% Schrift`, { timeout: 60_000 }, async () => {
      const context: BrowserContext = await browsers[name]!.newContext({ viewport: { width: 390, height: 900 }, locale: 'de-CH' })
      const page = await context.newPage()
      page.setDefaultTimeout(15_000)
      try {
        await page.goto(isolatedOrigin)
        await page.locator('[data-endpunkt-zeitzonen]').waitFor()
        assert.match(await page.locator('[data-rechnerische-dauer="bestimmt"]').innerText(), /10 Stunden/)
        await page.locator('select').nth(0).selectOption('Europe/Rome')
        assert.equal(await page.locator('select').nth(0).inputValue(), 'Europe/Rome')
        await screenshot(page, `${name}-isoliert-390.png`)
      } finally {
        await context.close()
      }
      const gross = await browsers[name]!.newContext({ viewport: { width: 1280, height: 960 }, locale: 'de-CH' })
      const page2 = await gross.newPage()
      page2.setDefaultTimeout(15_000)
      try {
        await page2.addInitScript(() => { document.documentElement.style.fontSize = '200%' })
        await page2.goto(isolatedOrigin)
        await page2.locator('[data-endpunkt-zeitzonen]').waitFor()
        const overflow = await page2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        assert.ok(overflow <= 1, `horizontal overflow ${overflow}`)
        await screenshot(page2, `${name}-isoliert-1280-200.png`)
      } finally {
        await gross.close()
      }
    })
  }
})
