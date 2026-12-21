import assert from 'node:assert/strict'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, type Browser } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { kontrast } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { tripAuditV1 } from './audit'
import { routeHinweiseAusBericht } from './route-hinweise'

const origin = 'http://127.0.0.1:3487'
const key = 'jetnity:reise:v3'
const ziel = '/reisen/trip-white-mint?ansicht=uebersicht'
const belege = process.env.ROUTE_FEASIBILITY_EVIDENCE_DIR
let browser: Browser
let html: string

function konfliktReise() {
  const reise = aufenthaltFixture()
  reise.days[1]!.items[0]!.stageId = reise.stages[2]!.id
  return reise
}

function lueckeReise() {
  const reise = aufenthaltFixture()
  reise.days[4]!.items = []
  return reise
}

before(async () => {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  html = dokument(css, 'var __name=(fn)=>fn;' + js)
  try {
    browser = await chromium.launch()
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("Executable doesn't exist")) throw error
    browser = await chromium.launch({ channel: 'chrome' })
  }
}, { timeout: 90_000 })
after(async () => { await browser.close() })

async function oeffnen(reise: ReturnType<typeof aufenthaltFixture>, width: number, height: number, theme: 'light' | 'dark', font: number) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'de-CH',
    colorScheme: theme === 'dark' ? 'dark' : 'light',
  })
  const extern: string[] = [], writes: string[] = [], errors: string[] = [], api: string[] = []
  await context.route('**/*', async (route) => {
    const req = route.request(), url = new URL(req.url())
    if (url.origin !== origin) { extern.push(url.origin); return route.abort() }
    if (req.method() !== 'GET') writes.push(req.method())
    if (url.pathname.startsWith('/api/')) {
      api.push(url.pathname)
      return route.fulfill({ json: { photo: null, grund: 'kein-foto' } })
    }
    if (req.resourceType() === 'image') {
      if (!/^\/(images|brand)\/[\w/.%-]+$/.test(url.pathname)) return route.abort()
      return route.fulfill({ path: join(process.cwd(), 'public', decodeURIComponent(url.pathname)) })
    }
    return route.fulfill({ contentType: 'text/html', body: html })
  })
  await context.addInitScript(({ reise, key, theme }) => {
    localStorage.setItem(key, JSON.stringify(reise))
    localStorage.setItem('jetnity:workspace-theme:v1', theme)
  }, { reise, key, theme })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(origin + ziel)
  await page.getByRole('region', { name: 'Deine Route', exact: true }).waitFor()
  await page.evaluate((n) => document.documentElement.style.setProperty('font-size', n + '%', 'important'), font)
  return { context, page, extern, writes, errors, api }
}

test('H/J: Routekarte und Auditbericht unterscheiden Rückkehr, Speicher bleibt unverändert', { timeout: 180_000 }, async () => {
  const reise = konfliktReise()
  const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
  const fund = routeHinweiseAusBericht(bericht).findings.find((finding) => finding.title === 'Ort und Tageszuordnung passen nicht zusammen')
  assert.ok(fund?.aktion)
  const { context, page, extern, writes, errors, api } = await oeffnen(reise, 390, 900, 'light', 100)
  try {
    const karte = page.getByRole('region', { name: 'Deine Route', exact: true })
    const hinweise = karte.locator('[data-route-hinweise]')
    await hinweise.getByRole('heading', { name: 'Verbindungen und Zeitangaben' }).waitFor()
    const bestand = await page.evaluate((k) => localStorage.getItem(k), key)
    const vor = api.length
    const routeKnopf = hinweise.locator('[data-route-hinweis]').filter({ hasText: 'Ort und Tageszuordnung passen nicht zusammen' }).getByRole('button', { name: 'Planpunkt ansehen' })
    await routeKnopf.click()
    await page.waitForURL((url) => url.searchParams.get('punkt') === 'stay' || url.searchParams.get('item') === 'stay')
    await page.goBack()
    await routeKnopf.waitFor()
    assert.equal(await routeKnopf.evaluate((element) => element === document.activeElement), true)

    const panel = page.getByRole('region', { name: 'Reise prüfen', exact: true })
    await panel.getByRole('button', { name: 'Reise prüfen', exact: true }).click()
    const auditKnopf = panel.locator('[data-audit-fund]').filter({ hasText: 'Ort und Tageszuordnung passen nicht zusammen' }).getByRole('button', { name: 'Planpunkt ansehen' })
    await auditKnopf.click()
    await page.waitForURL((url) => url.searchParams.get('punkt') === 'stay' || url.searchParams.get('item') === 'stay')
    await page.goBack()
    await auditKnopf.waitFor()
    assert.equal(await auditKnopf.evaluate((element) => element === document.activeElement), true)
    assert.equal(await routeKnopf.evaluate((element) => element === document.activeElement), false)

    assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), bestand)
    assert.deepEqual(api.slice(vor), [])
    assert.deepEqual(writes, [])
    assert.deepEqual(extern, [])
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

test('G/Sicht: mehr als drei Hinweise, Hell/Dunkel, 320/390/1280, 100/200 %, kein Überlauf', { timeout: 240_000 }, async () => {
  const reise = lueckeReise()
  for (const width of [320, 390, 1280]) for (const height of width === 1280 ? [680, 960] : [900]) for (const theme of ['light', 'dark'] as const) for (const font of [100, 200]) {
    const { context, page, errors } = await oeffnen(reise, width, height, theme, font)
    try {
      const karte = page.getByRole('region', { name: 'Deine Route', exact: true })
      const hinweise = karte.locator('[data-route-hinweise]')
      await hinweise.waitFor()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${width}x${height} ${theme} ${font}%`)
      const weitere = hinweise.getByRole('button', { name: /weitere Hinweise anzeigen|weiteren Hinweis anzeigen/ })
      if (await weitere.count()) {
        assert.equal(await hinweise.locator('[data-route-hinweis]').count() <= 3, true)
        await weitere.click()
        assert.ok(await hinweise.locator('[data-route-hinweis]').count() > 3)
        await hinweise.getByRole('button', { name: 'Weniger Hinweise anzeigen' }).click()
      }
      for (const el of await hinweise.getByRole('button').all()) {
        const box = await el.boundingBox()
        assert.ok(box && box.width >= 44 && box.height >= 44, 'Tippfläche ' + await el.innerText())
      }
      const paare = await page.evaluate(() => window.__whiteMintPaareSammeln!('[data-route-hinweise]'))
      const werte = paare.filter((paar) => paar.kind === 'text' && paar.background).map((paar) => kontrast(paar.color, paar.background!))
      assert.ok(werte.length > 0 && Math.min(...werte) >= 4.5, `Textkontrast ${werte.length ? Math.min(...werte) : 'keine Paare'} · ${theme}`)
      if (belege && width === 390 && height === 900 && font === 100) {
        await karte.screenshot({ path: join(belege, `route-hinweise-${theme}.png`) })
      }
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }
})

test('Tageshinweis: angekündigter Reisetag, URL, Auswahl und Überschrift stimmen überein', { timeout: 180_000 }, async () => {
  const reise = lueckeReise()
  const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
  const fund = routeHinweiseAusBericht(bericht).findings.find((finding) => finding.title === 'Verbindung offen: Split → Zagreb')
  assert.ok(fund?.aktion?.planZiel)
  assert.equal(fund.aktion.planZiel.art, 'tag')
  assert.equal(fund.aktion.planZiel.id, 'day-5')
  assert.equal(reise.stages[2]!.arrivalDate, '2026-12-13')
  assert.notEqual(reise.stages[2]!.arrivalDate, reise.days[5]!.dayDate)
  const index = routeHinweiseAusBericht(bericht).findings.findIndex((finding) => finding.id === fund.id)
  const { context, page, extern, writes, errors, api } = await oeffnen(reise, 390, 900, 'light', 100)
  try {
    const hinweise = page.locator('[data-route-hinweise]')
    await hinweise.getByRole('heading', { name: 'Verbindungen und Zeitangaben' }).waitFor()
    if (index >= 3) await hinweise.getByRole('button', { name: /weitere Hinweise anzeigen|weiteren Hinweis anzeigen/ }).click()
    const hinweis = hinweise.locator('[data-route-hinweis]').filter({ hasText: 'Verbindung offen: Split → Zagreb' })
    await hinweis.getByText('Reisetage: 13. Dez. · Split und 14. Dez. · Zagreb').waitFor()
    assert.equal(await hinweis.getByText('14. Dez. · Zagreb').count() > 0, true)
    assert.equal(await hinweis.getByText(/Abfahrt|Ankunft/).count(), 0)
    const knopf = hinweis.getByRole('button', { name: 'Reisetag 13. Dez. in Split öffnen' })
    const bestand = await page.evaluate((k) => localStorage.getItem(k), key)
    const revision = JSON.parse(bestand!).revision
    const vor = api.length

    const geoeffneterTag = async () => {
      await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
      assert.equal(new URL(page.url()).searchParams.get('tag'), 'day-5')
      const aktiv = page.locator('[data-timeline-tag="day-5"][aria-current="date"]').first()
      await aktiv.waitFor()
      assert.match(await aktiv.innerText(), /Tag 5/)
      assert.match(await aktiv.innerText(), /13/)
      assert.match(await aktiv.getAttribute('aria-label') ?? '', /Tag 5/)
      assert.match(await aktiv.getAttribute('aria-label') ?? '', /13/)
      const ueberschrift = page.getByRole('heading', { name: 'Split', exact: true })
      await ueberschrift.waitFor()
      assert.equal(await ueberschrift.innerText(), 'Split')
    }

    await knopf.click()
    await geoeffneterTag()
    await page.goBack()
    await knopf.waitFor()
    assert.equal(await knopf.evaluate((element) => element === document.activeElement), true)

    await page.evaluate(() => {
      const start = document.querySelector<HTMLElement>('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')
      start?.focus()
    })
    const tabZiele = await page.locator('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])').count()
    let erreicht = await knopf.evaluate((element) => element === document.activeElement)
    for (let schritt = 0; !erreicht && schritt < tabZiele + 2; schritt += 1) {
      await page.keyboard.press('Tab')
      erreicht = await knopf.evaluate((element) => element === document.activeElement)
    }
    assert.equal(erreicht, true, 'Aktion per Tab erreichbar')
    await page.keyboard.press('Enter')
    await geoeffneterTag()
    await page.goBack()
    await knopf.waitFor()
    assert.equal(await knopf.evaluate((element) => element === document.activeElement), true)

    const nachher = await page.evaluate((k) => localStorage.getItem(k), key)
    assert.equal(nachher, bestand)
    assert.equal(JSON.parse(nachher!).revision, revision)
    assert.deepEqual(api.slice(vor), [])
    assert.deepEqual(writes, [])
    assert.deepEqual(extern, [])
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

test('I: manuelle Änderung über den vorhandenen Planpunktweg aktualisiert die Routekarte', { timeout: 180_000 }, async () => {
  const reise = konfliktReise()
  const { context, page, extern, errors } = await oeffnen(reise, 1280, 960, 'light', 100)
  try {
    const karte = page.getByRole('region', { name: 'Deine Route', exact: true })
    const hinweise = page.locator('[data-route-hinweise]')
    await hinweise.getByText('Ort und Tageszuordnung passen nicht zusammen').waitFor()
    await karte.getByRole('button', { name: 'Reiseplan öffnen' }).click()
    await page.locator('[data-u1c-lauf][data-u1c-tage~="day-2"]').filter({ visible: true }).click()
    await page.getByRole('button', { name: 'TEST Unterkunft Split bearbeiten' }).click()
    const editor = page.locator('[data-planpunkt-editor]')
    await editor.getByLabel('Zuordnung im Tagesplan').selectOption('')
    await editor.getByRole('button', { name: 'Speichern', exact: true }).click()
    await editor.waitFor({ state: 'detached' })
    await page.getByRole('region', { name: 'Reiseplanung' }).getByLabel('Übersicht').click()
    await hinweise.waitFor()
    assert.equal(await hinweise.getByText('Ort und Tageszuordnung passen nicht zusammen').count(), 0)
    const gespeichert = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), key))!) as typeof reise
    const aktuell = tripAuditV1(gespeichert, gespeichert.ohneTag, { reisendeBearbeitbar: true })
    const sichtbar = routeHinweiseAusBericht(aktuell).findings.slice(0, 3)
    for (const finding of sichtbar) {
      await hinweise.locator('[data-route-hinweis]').filter({ hasText: finding.detail }).waitFor()
    }
    assert.equal(routeHinweiseAusBericht(aktuell).findings.some((finding) => finding.title === 'Ort und Tageszuordnung passen nicht zusammen'), false)
    assert.deepEqual(extern, [])
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})
