import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, webkit, type Browser, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { reiseLesen } from '@/lib/trips/schema'
import type {} from '@/lib/ui/eigene-autofahrt/isolated-harness'

const browserNamen = process.env.AUTOFAHRT_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const
const browsers: Partial<Record<(typeof browserNamen)[number], Browser>> = {}
const speicher = 'jetnity:reise:v3'
const reisePfad = '/reisen/trip-white-mint?ansicht=plan'
const bilder = '/opt/cursor/artifacts/eigene-autofahrt'
let server: Server
let origin: string

before(async () => {
  mkdirSync(bilder, { recursive: true })
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const font = [...readFileSync('node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf')]
  const html = dokument(css, `var __name=(target)=>target;void(async()=>{
    const font=new FontFace('LocalTest',new Uint8Array(${JSON.stringify(font)}));await font.load();document.fonts.add(font);
    const style=document.createElement('style');style.textContent='*{font-family:LocalTest,sans-serif !important}html{font-size:'+localStorage.getItem('test:font')+'% !important}';document.head.appendChild(style);${js}})();`)
  server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    if (path.startsWith('/api/')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ photo: null, grund: 'kein-foto' })) }
    else if (/^\/(images|brand)\//.test(path)) { try { res.end(readFileSync(join(process.cwd(), 'public', path))) } catch { res.writeHead(404); res.end() } }
    else { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html) }
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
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
}, { timeout: 60_000 })

after(async () => {
  for (const browser of Object.values(browsers)) await browser?.close()
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
})

async function oeffnen(name: (typeof browserNamen)[number], width: number, height: number, theme: string, font: number) {
  const trip = aufenthaltFixture()
  assert.ok(reiseLesen(trip))
  const context = await browsers[name]!.newContext({ viewport: { width, height }, locale: 'de-CH' })
  await context.addInitScript(({ trip, theme, font, speicher }) => {
    localStorage.setItem('jetnity:workspace-theme:v1', theme)
    localStorage.setItem('test:font', String(font))
    localStorage.setItem(speicher, JSON.stringify(trip))
  }, { trip, theme, font, speicher })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  await page.goto(origin + reisePfad)
  await page.locator('[data-u1c-lauf="stage-b"]').click()
  await page.locator('[data-aufenthalt-teile]').waitFor()
  return { context, page }
}

async function editorOeffnen(page: Page) {
  await page.locator('[data-aufenthalt-bearbeiten="ferry"]').click()
  await page.locator('[data-planpunkt-editor]').waitFor()
}

for (const name of browserNamen) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [width, height] of [[320, 900], [390, 900], [768, 900], [1280, 960], [1280, 680]] as const) {
      test(`${name} ${theme} ${width}x${height}: normale Produktdarstellung ohne Eigenes Auto`, { timeout: 60_000 }, async () => {
        const { context, page } = await oeffnen(name, width, height, theme, 100)
        try {
          await editorOeffnen(page)
          const select = page.locator('[data-manuelle-reisedaten] select').first()
          const texte = await select.locator('option').allTextContents()
          assert.deepEqual(texte, ['Noch offen', 'Bahn', 'Bus', 'Fähre', 'Transfer'])
          assert.equal(texte.includes('Eigenes Auto'), false)
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
          assert.ok(overflow <= 1, `Overflow ${overflow}`)
          await page.screenshot({ path: `${bilder}/produkt-${name}-${theme}-${width}x${height}.png`, fullPage: true })
        } finally {
          await context.close()
        }
      })
    }
  }
}

test('chromium light 390: bestehende Verkehrsarten und Tastaturfokus im Editor', { timeout: 60_000 }, async () => {
  const { context, page } = await oeffnen('chromium', 390, 900, 'light', 100)
  try {
    await editorOeffnen(page)
    const select = page.locator('[data-manuelle-reisedaten] select').first()
    await select.focus()
    assert.equal(await select.evaluate((el) => el === document.activeElement), true)
    await page.keyboard.press('Escape')
    await page.screenshot({ path: `${bilder}/produkt-tastatur-390.png`, fullPage: true })
  } finally {
    await context.close()
  }
})

test('chromium light 390 200%: Editorfelder bleiben ohne horizontalen Überlauf', { timeout: 60_000 }, async () => {
  const { context, page } = await oeffnen('chromium', 390, 900, 'light', 200)
  try {
    await editorOeffnen(page)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(overflow <= 1, `Overflow ${overflow}`)
    await page.screenshot({ path: `${bilder}/produkt-390-200.png`, fullPage: true })
  } finally {
    await context.close()
  }
})

test('isolierte Darstellung zeigt Eigenes Auto nur mit vorbereitetem Vertrag', { timeout: 60_000 }, async () => {
  const [css, js] = await Promise.all([projektCss(), bundeln(false, 'lib/ui/eigene-autofahrt/isolated-harness.tsx')])
  const html = dokument(css, js)
  const isolated = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html) })
  await new Promise<void>((resolve) => isolated.listen(0, '127.0.0.1', resolve))
  const isolatedOrigin = `http://127.0.0.1:${(isolated.address() as AddressInfo).port}`
  const browser = browsers.chromium!
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, locale: 'de-CH' })
  const page = await context.newPage()
  try {
    await page.goto(isolatedOrigin)
    const texte = await page.locator('[data-manuelle-reisedaten] select').first().locator('option').allTextContents()
    assert.equal(texte.includes('Eigenes Auto'), true)
    await page.locator('[data-manuelle-reisedaten] select').first().selectOption('car')
    assert.equal(await page.locator('[data-mode="car"]').count(), 1)
    await page.screenshot({ path: `${bilder}/isoliert-390-light.png`, fullPage: true })
  } finally {
    await context.close()
    await new Promise<void>((resolve) => isolated.close(() => resolve()))
  }
})

test('chromium dark 1280 200%: Desktop-Editor ohne Eigenes Auto', { timeout: 60_000 }, async () => {
  const { context, page } = await oeffnen('chromium', 1280, 960, 'dark', 200)
  try {
    await editorOeffnen(page)
    const texte = await page.locator('[data-manuelle-reisedaten] select').first().locator('option').allTextContents()
    assert.equal(texte.includes('Eigenes Auto'), false)
    await page.screenshot({ path: `${bilder}/produkt-1280-dark-200.png`, fullPage: true })
  } finally {
    await context.close()
  }
})
