import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, type Browser } from 'playwright'

import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { reiseLesen } from '@/lib/trips/schema'

const SPEICHER = 'jetnity:reise:v3'
let server: Server
let origin: string
let browser: Browser

function kostenreise() {
  const reise = aufenthaltFixture()
  reise.budgetAmount = 800
  reise.days[2]!.items = [n12Punkt({
    id: 'hotel-ohne', kind: 'stay', title: 'TEST Unterkunft ohne Preis', dayId: 'day-3', stageId: 'stage-b',
    startsOn: '2026-12-12', endsOn: '2026-12-13',
  })]
  const gelesen = reiseLesen(reise)
  assert.ok(gelesen)
  return gelesen
}

before(async () => {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const html = dokument(css, js)
  server = createServer((req, res) => {
    const pfad = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    if (pfad.startsWith('/api/')) {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ photo: null, grund: 'kein-foto' }))
    } else if (/^\/(images|brand)\//.test(pfad)) {
      try { res.end(readFileSync(join(process.cwd(), 'public', pfad))) }
      catch { res.writeHead(404); res.end() }
    } else {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(html)
    }
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  try { browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] }) }
  catch (fehler) {
    if (!(fehler instanceof Error) || !fehler.message.includes("Executable doesn't exist")) throw fehler
    browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  }
}, { timeout: 60_000 })

after(async () => {
  await browser?.close()
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
})

test('Aufklappen und Navigation der Kostenkarte ändern keine Gastdaten', { timeout: 60_000 }, async () => {
  const reise = kostenreise()
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, locale: 'de-CH' })
  await context.addInitScript(({ trip, key }) => {
    localStorage.setItem(key, JSON.stringify(trip))
    localStorage.setItem('jetnity:workspace-theme:v1', 'light')
  }, { trip: reise, key: SPEICHER })
  const page = await context.newPage()
  try {
    await page.goto(`${origin}/reisen/trip-white-mint?ansicht=uebersicht`)
    await page.locator('[data-workspace-kosten]').waitFor()
    const vorher = await page.evaluate((key) => localStorage.getItem(key), SPEICHER)
    await page.locator('[data-workspace-kosten] details').evaluateAll((els) => {
      els.forEach((el) => { (el as HTMLDetailsElement).open = true })
    })
    const ziel = page.locator('[data-workspace-kosten] button.kosten-posten').first()
    await ziel.click()
    const nachher = await page.evaluate((key) => localStorage.getItem(key), SPEICHER)
    assert.equal(nachher, vorher)
    assert.equal(JSON.parse(nachher ?? 'null')?.revision, reise.revision)
  } finally {
    await context.close()
  }
})
