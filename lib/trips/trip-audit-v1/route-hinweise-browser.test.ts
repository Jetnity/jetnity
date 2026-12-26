import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, type Browser, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { kontrast } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { tripAuditV1 } from './audit'
import { routeHinweiseAusBericht } from './route-hinweise'

const origin = 'http://127.0.0.1:3487'
const key = 'jetnity:reise:v3'
const ziel = '/reisen/trip-white-mint?ansicht=uebersicht'
const belege = process.env.ROUTE_FEASIBILITY_EVIDENCE_DIR
// offsetHeight rundet ganzzahlig. 43,6 CSS-px würde allein als 44 durchgehen.
// Die geometrische Höhe darf nur den nachgewiesenen Float-Fehler unterschreiten:
// 44 - 43.999969482421875 = 2^-15 < 0,0001 CSS-px.
const TIPPFLAECHE_MIN_CSS_PX = 44
const TIPPFLAECHE_FLOAT_TOLERANZ_CSS_PX = 0.0001
let browser: Browser
let html: string

/** Die Dezember-Fixture liegt hinter dem 25.12.2026. «Als Nächstes» gilt nur für eine noch bevorstehende Reise. */
function inZukunft<T>(reise: T): T {
  return JSON.parse(JSON.stringify(reise).replaceAll('2026-12-', '2027-12-')) as T
}

function tippflaecheMindestens44(layoutHoehe: number, geometrischeHoehe: number) {
  return layoutHoehe >= TIPPFLAECHE_MIN_CSS_PX
    && geometrischeHoehe >= TIPPFLAECHE_MIN_CSS_PX - TIPPFLAECHE_FLOAT_TOLERANZ_CSS_PX
}

function konfliktReise() {
  const reise = inZukunft(aufenthaltFixture())
  reise.days[1]!.items[0]!.stageId = reise.stages[2]!.id
  return reise
}

function lueckeReise() {
  const reise = inZukunft(aufenthaltFixture())
  reise.days[4]!.items = []
  return reise
}

/** Mehr als vier Schritte, damit «Als Nächstes» den Aufklappknopf zeigt. */
function tippflaecheReise() {
  const reise = inZukunft(aufenthaltFixture())
  for (const tag of reise.days) tag.items = []
  reise.ohneTag = []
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

async function oeffnen(reise: ReturnType<typeof aufenthaltFixture>, width: number, height: number, theme: 'light' | 'dark', font: number, bewegung: 'reduce' | 'no-preference' = 'no-preference') {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'de-CH',
    colorScheme: theme === 'dark' ? 'dark' : 'light',
    reducedMotion: bewegung,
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
  await page.getByRole('region', { name: 'Als Nächstes', exact: true }).waitFor()
  await page.evaluate((n) => document.documentElement.style.setProperty('font-size', n + '%', 'important'), font)
  return { context, page, extern, writes, errors, api }
}

test('H/J: Routekarte und Auditbericht unterscheiden Rückkehr, Speicher bleibt unverändert', { timeout: 180_000 }, async () => {
  const reise = konfliktReise()
  const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
  const fund = routeHinweiseAusBericht(bericht).findings.find((finding) => finding.title === 'Ort und Reisetag passen nicht zusammen')
  assert.ok(fund?.aktion)
  const { context, page, extern, writes, errors, api } = await oeffnen(reise, 390, 900, 'light', 100)
  try {
    const hinweise = page.getByRole('region', { name: 'Als Nächstes', exact: true })
    await hinweise.getByRole('heading', { name: 'Als Nächstes' }).waitFor()
    const bestand = await page.evaluate((k) => localStorage.getItem(k), key)
    const vor = api.length
    const routeKnopf = hinweise.locator('[data-reiseschritt]').filter({ hasText: 'Ort und Reisetag passen nicht zusammen' }).getByRole('button', { name: 'Eintrag ansehen' })
    await routeKnopf.click()
    await page.waitForURL((url) => url.searchParams.get('punkt') === 'stay' || url.searchParams.get('item') === 'stay')
    await page.goBack()
    await routeKnopf.waitFor()
    assert.equal(await routeKnopf.evaluate((element) => element === document.activeElement), true)

    const panel = page.getByRole('region', { name: 'Reise prüfen', exact: true })
    await panel.getByRole('button', { name: 'Reise prüfen', exact: true }).click()
    const auditKnopf = panel.locator('[data-audit-fund]').filter({ hasText: 'Ort und Reisetag passen nicht zusammen' }).getByRole('button', { name: 'Eintrag ansehen' })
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
      const hinweise = page.getByRole('region', { name: 'Als Nächstes', exact: true })
      await hinweise.waitFor()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${width}x${height} ${theme} ${font}%`)
      const weitere = hinweise.getByRole('button', { name: /weitere Schritte anzeigen|weiteren Schritt anzeigen/ })
      if (await weitere.count()) {
        assert.equal(await hinweise.locator('[data-reiseschritt]').count() <= 4, true)
        await weitere.click()
        assert.ok(await hinweise.locator('[data-reiseschritt]').count() > 4)
        await hinweise.getByRole('button', { name: 'Weniger anzeigen' }).click()
      }
      for (const el of await hinweise.getByRole('button').all()) {
        const box = await el.boundingBox()
        const masse = await el.evaluate((element) => {
          if (!(element instanceof HTMLElement)) throw new Error('Hinweis-Schaltfläche ohne HTMLElement')
          return { offsetHeight: element.offsetHeight, height: element.getBoundingClientRect().height }
        })
        // boundingBox.height folgt getBoundingClientRect und kann bei 44 CSS-px
        // durch unabhängige Rundung von top/bottom 43.99997 liefern.
        assert.ok(
          box && box.width >= 44 && tippflaecheMindestens44(masse.offsetHeight, masse.height),
          'Tippfläche ' + await el.innerText(),
        )
      }
      const paare = await page.evaluate(() => window.__whiteMintPaareSammeln!('[data-workspace-attention="integrated"]'))
      const werte = paare.filter((paar) => paar.kind === 'text' && paar.background).map((paar) => kontrast(paar.color, paar.background!))
      assert.ok(werte.length > 0 && Math.min(...werte) >= 4.5, `Textkontrast ${werte.length ? Math.min(...werte) : 'keine Paare'} · ${theme}`)
      if (belege && width === 390 && height === 900 && font === 100) {
        await hinweise.screenshot({ path: join(belege, `route-hinweise-${theme}.png`) })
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
  assert.equal(reise.stages[2]!.arrivalDate, '2027-12-13')
  assert.notEqual(reise.stages[2]!.arrivalDate, reise.days[5]!.dayDate)
  const { context, page, extern, writes, errors, api } = await oeffnen(reise, 390, 900, 'light', 100)
  try {
    const hinweise = page.locator('[data-workspace-attention="integrated"]')
    await hinweise.getByRole('heading', { name: 'Als Nächstes' }).waitFor()
    const panel = page.getByRole('region', { name: 'Reise prüfen', exact: true })
    await panel.getByRole('button', { name: 'Reise prüfen', exact: true }).click()
    for (const bereich of await panel.locator('[data-audit-bereich]').all()) {
      if (!(await bereich.evaluate((el) => (el as HTMLDetailsElement).open))) await bereich.locator('summary').click()
    }
    const hinweis = panel.locator('[data-audit-fund]').filter({ hasText: 'Verbindung offen: Split → Zagreb' })
    await hinweis.waitFor()
    const knopf = hinweis.getByRole('button', { name: 'Reisetag öffnen' })
    const bestand = await page.evaluate((k) => localStorage.getItem(k), key)
    const revision = JSON.parse(bestand!).revision
    const vor = api.length

    const geoeffneterTag = async () => {
      await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
      assert.equal(new URL(page.url()).searchParams.get('tag'), 'day-5')
      const aktiv = page.locator('[data-timeline-tag="day-5"][aria-current="date"]').first()
      await aktiv.waitFor()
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
    const hinweise = page.locator('[data-workspace-attention="integrated"]')
    await hinweise.getByText('Ort und Reisetag passen nicht zusammen').waitFor()
    await karte.getByRole('button', { name: 'Zum Reiseplan' }).click()
    await page.locator('[data-u1c-lauf][data-u1c-tage~="day-2"]').filter({ visible: true }).click()
    await page.locator('[data-aufenthalt-bearbeiten="stay"]').click()
    const editor = page.locator('[data-planpunkt-editor]')
    await editor.waitFor()
    const weitere = editor.locator('details').filter({ hasText: 'Weitere Angaben' })
    if (!(await weitere.evaluate((el) => (el as HTMLDetailsElement).open))) await weitere.locator('summary').click()
    await editor.getByLabel('Tag im Plan').selectOption('')
    await editor.getByRole('button', { name: 'Speichern', exact: true }).click()
    await editor.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Übersicht', exact: true }).click()
    await hinweise.waitFor()
    assert.equal(await hinweise.getByText('Ort und Reisetag passen nicht zusammen').count(), 0)
    const gespeichert = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), key))!) as typeof reise
    const aktuell = tripAuditV1(gespeichert, gespeichert.ohneTag, { reisendeBearbeitbar: true })
    assert.ok(await hinweise.locator('[data-reiseschritt]').count() > 0)
    assert.equal(routeHinweiseAusBericht(aktuell).findings.some((finding) => finding.title === 'Ort und Reisetag passen nicht zusammen'), false)
    assert.deepEqual(extern, [])
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

type RueckkehrProbe = { sichtbar: number; hoeheKnopf: number; aktiv: boolean; hinweise: number; text: string | null }

async function rueckkehrBeobachten(page: Page, selector: string) {
  await page.locator(selector).waitFor()
  const proben = await page.evaluate(`(async (selector) => {
    const samples = []
    const start = performance.now()
    const einmal = () => {
      const knopf = document.querySelector(selector)
      const rect = knopf ? knopf.getBoundingClientRect() : null
      const sichtbar = rect ? Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)) : 0
      samples.push({
        sichtbar: Number(sichtbar.toFixed(2)),
        hoeheKnopf: rect ? Number(rect.height.toFixed(2)) : 0,
        aktiv: Boolean(knopf && document.activeElement === knopf),
        hinweise: document.querySelectorAll('[data-reiseschritt]').length,
        text: knopf ? knopf.innerText : null,
      })
    }
    einmal()
    await new Promise((resolve) => {
      const tick = () => {
        einmal()
        if (performance.now() - start >= 1600) resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    return samples
  })(${JSON.stringify(selector)})`) as RueckkehrProbe[]
  assert.ok(proben.length > 1)
  assert.equal(proben.some((probe) => probe.sichtbar > 0), true)
  for (const probe of proben) {
    assert.equal(probe.hoeheKnopf > 0, true)
    assert.equal(probe.sichtbar, probe.hoeheKnopf)
    assert.equal(probe.aktiv, true)
  }
  return proben
}

async function rueckkehrHaltBeendet(page: Page, selector: string) {
  await page.waitForFunction(() => !document.querySelector('[data-rueckkehr-sicht-halten]'))
  const lage = await page.locator(selector).evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return {
      sichtbar: Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)),
      hoehe: rect.height,
      aktiv: document.activeElement === element,
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      restoration: history.scrollRestoration,
    }
  })
  assert.equal(lage.halten, false)
  assert.equal(lage.aktiv, true)
  assert.equal(lage.sichtbar, lage.hoehe)
  assert.equal(lage.restoration, 'auto')
  const danach = await page.evaluate(async (selector) => {
    const y = window.scrollY
    await new Promise<void>((resolve) => {
      let n = 0
      const tick = () => {
        n += 1
        if (n >= 12) resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    const knopf = document.querySelector(selector)
    const rect = knopf ? knopf.getBoundingClientRect() : null
    const sichtbar = rect ? Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)) : 0
    return {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      aktiv: Boolean(knopf && document.activeElement === knopf),
      voll: Boolean(rect && sichtbar === rect.height),
      y: window.scrollY,
      vorher: y,
    }
  }, selector)
  assert.equal(danach.halten, false)
  assert.equal(danach.aktiv, true)
  assert.equal(danach.voll, true)
  assert.equal(danach.y, danach.vorher)
  return lage
}

async function browserWiederherstellungAbwarten(page: Page) {
  await page.waitForFunction(() => !document.querySelector('[data-rueckkehr-sicht-halten]'))
  await page.evaluate(() => new Promise<void>((resolve) => {
    const start = performance.now()
    let letzte = window.scrollY
    let ruhig = 0
    const tick = () => {
      if (window.scrollY === letzte) ruhig += 1
      else {
        letzte = window.scrollY
        ruhig = 0
      }
      if (ruhig >= 8 || performance.now() - start >= 1600) resolve()
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }))
}

async function rueckkorrekturBleibtAus(page: Page) {
  const vorher = await page.evaluate(() => window.scrollY)
  await page.evaluate(() => window.scrollTo({ top: Math.max(0, window.scrollY - 240), behavior: 'instant' }))
  const nachher = await page.evaluate(() => window.scrollY)
  await page.evaluate(() => new Promise<void>((resolve) => {
    const fertig = () => resolve()
    window.addEventListener('scrollend', fertig, { once: true })
    requestAnimationFrame(() => requestAnimationFrame(fertig))
  }))
  assert.equal(await page.evaluate(() => window.scrollY), nachher)
  assert.equal(await page.locator('[data-rueckkehr-sicht-halten]').count(), 0)
  assert.notEqual(nachher, vorher)
}

function aprilHarnessReise() {
  const roh = readFileSync(join(process.cwd(), 'lib/trips/trip-audit-v1/april-gastreise.fixture.json'), 'utf8')
  assert.equal(Buffer.byteLength(roh), 6038)
  const reise = JSON.parse(roh) as ReturnType<typeof aufenthaltFixture>
  assert.equal(reise.revision, 1)
  // Der Harness mountet nur trip-white-mint. Der April-Graph bleibt sonst unverändert.
  return { ...reise, id: 'trip-white-mint', clientRef: 'trip-white-mint' }
}

async function auditTagOeffnen(page: Page, tastatur: boolean, unterkante = false) {
  const panel = page.getByRole('region', { name: 'Reise prüfen', exact: true })
  const start = panel.getByRole('button', { name: 'Reise prüfen', exact: true })
  if (await start.count()) await start.click()
  for (const bereich of await panel.locator('[data-audit-bereich]').all()) {
    if (!(await bereich.evaluate((el) => (el as HTMLDetailsElement).open))) await bereich.locator('summary').click()
  }
  const knopf = panel.locator('[data-audit-fund]').filter({ hasText: 'Verbindung offen: Split → Zagreb' }).getByRole('button', { name: 'Reisetag öffnen' })
  await knopf.scrollIntoViewIfNeeded()
  if (!tastatur) {
    await knopf.click()
    return
  }
  await page.evaluate(() => {
    const erster = document.querySelector<HTMLElement>('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')
    erster?.focus()
  })
  const tabZiele = await page.locator('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])').count()
  let erreicht = await knopf.evaluate((element) => element === document.activeElement)
  for (let schritt = 0; !erreicht && schritt < tabZiele + 2; schritt += 1) {
    await page.keyboard.press('Tab')
    erreicht = await knopf.evaluate((element) => element === document.activeElement)
  }
  assert.equal(erreicht, true, 'Auditaktion per Tab erreichbar')
  if (unterkante) {
    // Tab kann den Knopf an der unteren Fensterkante teilweise verdecken. Die Lage wird vor Enter gesetzt, nicht nach Browser-Zurück.
    // Chrome kann den fokussierten Knopf im nächsten Frame wieder ganz einblenden; die Lage gilt erst danach.
    await knopf.evaluate(async (element) => {
      const clippen = () => {
        const delta = element.getBoundingClientRect().bottom - (window.innerHeight + 2)
        window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: 'instant' })
      }
      const bild = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const teilweiseUnten = () => {
        const rect = element.getBoundingClientRect()
        const sichtbar = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0))
        return sichtbar < rect.height && rect.bottom > innerHeight
      }
      clippen()
      await bild()
      await bild()
      if (!teilweiseUnten()) clippen()
    })
    const vorher = await knopf.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      return {
        sichtbar: Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)),
        hoehe: rect.height,
        aktiv: document.activeElement === element,
      }
    })
    assert.equal(vorher.aktiv, true)
    assert.equal(vorher.sichtbar < vorher.hoehe, true, `Auditknopf vor Enter teilweise unter der Fensterkante: ${vorher.sichtbar} von ${vorher.hoehe}`)
  }
  await page.keyboard.press('Enter')
}

async function aufklappKnopfLage(page: Page) {
  return page.evaluate(({ min, toleranz }) => {
    const knopf = document.activeElement
    if (!(knopf instanceof HTMLButtonElement) || !knopf.classList.contains('als-naechstes-weitere')) {
      return { aktiv: false as const }
    }
    const rect = knopf.getBoundingClientRect()
    const stil = getComputedStyle(knopf)
    const breite = parseFloat(stil.outlineWidth) || 0
    const versatz = parseFloat(stil.outlineOffset) || 0
    const rand = Math.max(0, breite + versatz)
    const kopf = document.querySelector('.workspace-header')
    const kopfUnten = kopf instanceof HTMLElement ? Math.max(0, kopf.getBoundingClientRect().bottom) : 0
    const oben = rect.top - rand
    const unten = rect.bottom + rand
    const links = rect.left - rand
    const rechts = rect.right + rand
    const controls = knopf.getAttribute('aria-controls')
    const ziel = controls ? document.getElementById(controls) : null
    return {
      aktiv: true as const,
      text: knopf.textContent?.trim() ?? '',
      expanded: knopf.getAttribute('aria-expanded'),
      controls,
      zielVorhanden: Boolean(ziel),
      knopfVorZiel: Boolean(ziel && (knopf.compareDocumentPosition(ziel) & Node.DOCUMENT_POSITION_FOLLOWING)),
      fokusSichtbar: knopf.matches(':focus-visible'),
      kontur: stil.outlineStyle !== 'none' && breite > 0,
      rand,
      oben,
      unten,
      links,
      rechts,
      height: rect.height,
      offsetHeight: knopf.offsetHeight,
      // Sichtbarkeit bleibt die volle Viewport-/Kopfunterkanten-Prüfung.
      // Layout-Höhe und geometrische Höhe gemeinsam: offsetHeight allein
      // rundet 43,6 auf 44. Die geometrische Höhe darf nur den
      // nachgewiesenen Float-Fehler 2^-15 unterschreiten.
      voll: oben >= kopfUnten && unten <= innerHeight && links >= 0 && rechts <= innerWidth
        && knopf.offsetHeight >= min && rect.height >= min - toleranz,
      anzahl: document.querySelectorAll('[data-reiseschritt]').length,
      titel: [...document.querySelectorAll('[data-reiseschritt] h3')].map((el) => el.textContent ?? ''),
      y: window.scrollY,
      kopfUnten,
    }
  }, { min: TIPPFLAECHE_MIN_CSS_PX, toleranz: TIPPFLAECHE_FLOAT_TOLERANZ_CSS_PX })
}

async function fokusScrollAbwarten(page: Page) {
  await page.evaluate(({ min, toleranz }) => new Promise<void>((resolve) => {
    let fertig = false
    let letzteY = window.scrollY
    let ruhig = 0
    const ende = () => {
      if (fertig) return
      fertig = true
      resolve()
    }
    const knopfVollSichtbar = () => {
      const knopf = document.activeElement
      if (!(knopf instanceof HTMLButtonElement) || !knopf.classList.contains('als-naechstes-weitere')) return false
      const rect = knopf.getBoundingClientRect()
      const stil = getComputedStyle(knopf)
      const breite = parseFloat(stil.outlineWidth) || 0
      const versatz = parseFloat(stil.outlineOffset) || 0
      const rand = Math.max(0, breite + versatz)
      const kopf = document.querySelector('.workspace-header')
      const kopfUnten = kopf instanceof HTMLElement ? Math.max(0, kopf.getBoundingClientRect().bottom) : 0
      return rect.top - rand >= kopfUnten
        && rect.bottom + rand <= innerHeight
        && rect.left - rand >= 0
        && rect.right + rand <= innerWidth
        && knopf.offsetHeight >= min
        && rect.height >= min - toleranz
    }
    const pruefen = (rahmen: number) => {
      if (fertig) return
      if (window.scrollY === letzteY) ruhig += 1
      else {
        ruhig = 0
        letzteY = window.scrollY
      }
      // Unverändertes scrollY heisst nicht, dass der Fokus-Scroll schon begonnen hat.
      if (knopfVollSichtbar() && ruhig >= 3) {
        ende()
        return
      }
      if (rahmen >= 180) {
        ende()
        return
      }
      requestAnimationFrame(() => pruefen(rahmen + 1))
    }
    requestAnimationFrame(() => pruefen(0))
  }), { min: TIPPFLAECHE_MIN_CSS_PX, toleranz: TIPPFLAECHE_FLOAT_TOLERANZ_CSS_PX })
}

async function aufklappKnopfPerTabErreichen(page: Page) {
  const tabZiele = await page.locator('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])').count()
  for (let schritt = 0; schritt < tabZiele + 2; schritt += 1) {
    await page.keyboard.press('Tab')
    const lage = await aufklappKnopfLage(page)
    if (!lage.aktiv) continue
    await fokusScrollAbwarten(page)
    return aufklappKnopfLage(page)
  }
  assert.fail('Aufklappknopf per Tab erreichbar')
}

test('Aufklappknopf der Routenhinweise bleibt nach Öffnen und Schliessen sichtbar', { timeout: 180_000 }, async () => {
  const reise = aprilHarnessReise()
  const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
  const titel = routeHinweiseAusBericht(bericht).findings.map((finding) => finding.title)
  assert.equal(titel.length, 20)
  for (const theme of ['light', 'dark'] as const) {
    for (const [oeffnenTaste, schliessenTaste] of [['Enter', 'Space'], ['Space', 'Enter']] as const) {
      const { context, page, extern, writes, errors, api } = await oeffnen(reise, 1280, 960, theme, 100)
      try {
        const bestand = await page.evaluate((k) => localStorage.getItem(k), key)
        const vorherApi = api.length
        assert.equal(await page.locator('[data-reiseschritt]').count(), 4)
        const weitereDa = await page.getByRole('button', { name: /weitere Schritte anzeigen|weiteren Schritt anzeigen/ }).count()
        if (!weitereDa) {
          assert.equal(await page.locator('[data-reiseschritt]').count(), 4)
          assert.deepEqual(errors, [])
          continue
        }
        const vorher = await aufklappKnopfPerTabErreichen(page)
        assert.equal(vorher.aktiv, true)
        assert.match(vorher.text, /weitere.? Schritte? anzeigen/)
        assert.equal(vorher.expanded, 'false')
        assert.ok(vorher.controls)
        assert.equal(vorher.zielVorhanden, true)
        assert.equal(vorher.fokusSichtbar, true)
        assert.equal(vorher.kontur, true, `${theme} ${oeffnenTaste}: Fokuskontur vor dem Öffnen ${JSON.stringify(vorher)}`)
        assert.equal(vorher.voll, true, `${theme} ${oeffnenTaste}: Knopf vor dem Öffnen vollständig sichtbar ${JSON.stringify(vorher)}`)
        assert.deepEqual(vorher.titel, titel.slice(0, 3))

        await page.keyboard.press(oeffnenTaste)
        await page.locator('[data-reiseschritt]').nth(4).waitFor()
        const offen = await aufklappKnopfLage(page)
        assert.equal(offen.aktiv, true, `${theme} ${oeffnenTaste}: derselbe Knopf bleibt aktiv`)
        assert.equal(offen.text, 'Weniger anzeigen')
        assert.equal(offen.expanded, 'true')
        assert.equal(offen.controls, vorher.controls)
        assert.ok(offen.anzahl > 4)
        assert.deepEqual(offen.titel, titel)
        assert.equal(offen.fokusSichtbar, true)
        assert.equal(offen.kontur, true)
        assert.equal(offen.voll, true, `${theme} ${oeffnenTaste}: Knopf nach dem Öffnen vollständig sichtbar ${JSON.stringify(offen)}`)
        assert.equal(offen.zielVorhanden, true)
        assert.equal(offen.knopfVorZiel, true, `${theme} ${oeffnenTaste}: Aufklappknopf steht vor dem eingeblendeten Bereich`)

        await page.keyboard.press(schliessenTaste)
        await page.waitForFunction(() => document.querySelectorAll('[data-reiseschritt]').length === 4)
        const zu = await aufklappKnopfLage(page)
        assert.equal(zu.aktiv, true, `${theme} ${schliessenTaste}: derselbe Knopf bleibt nach dem Schliessen aktiv`)
        assert.match(zu.text, /weitere.? Schritte? anzeigen/)
        assert.equal(zu.expanded, 'false')
        assert.equal(zu.controls, vorher.controls)
        assert.equal(zu.anzahl, 4)
        assert.deepEqual(zu.titel, titel.slice(0, 3))
        assert.equal(zu.fokusSichtbar, true)
        assert.equal(zu.kontur, true)
        assert.equal(zu.voll, true, `${theme} ${schliessenTaste}: Knopf nach dem Schliessen vollständig sichtbar ${JSON.stringify(zu)}`)
        assert.equal(zu.zielVorhanden, true)
        assert.equal(zu.knopfVorZiel, true)

        const nachher = await page.evaluate((k) => localStorage.getItem(k), key)
        assert.equal(nachher, bestand)
        assert.equal(JSON.parse(bestand!).revision, 1)
        assert.deepEqual(api.slice(vorherApi), [])
        assert.deepEqual(writes, [])
        assert.deepEqual(extern, [])
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    }
  }
})

test('A03-R1: Tippfläche verlangt Layout- und geometrische Höhe, Float-Toleranz bleibt eng', { timeout: 180_000 }, async () => {
  assert.equal(tippflaecheMindestens44(44, 44), true, '44 CSS-px')
  assert.equal(tippflaecheMindestens44(44, 43.999969482421875), true, 'dokumentierter Float-Messwert bei Layout-Höhe 44')
  assert.equal(tippflaecheMindestens44(44, 43.6), false, 'Layout-Höhe 43,6 CSS-px')
  assert.equal(tippflaecheMindestens44(43, 43), false, 'Layout-Höhe 43 CSS-px')

  const { context, page, errors } = await oeffnen(tippflaecheReise(), 1280, 960, 'light', 100)
  try {
    assert.ok(await page.getByRole('button', { name: /weitere Schritte anzeigen|weiteren Schritt anzeigen/ }).count())
    const proben = await page.evaluate(() => {
      const messen = (hoehe: string, top: number) => {
        const knopf = document.createElement('button')
        knopf.type = 'button'
        knopf.textContent = 'probe'
        knopf.style.cssText = `position:fixed;left:16px;top:${top}px;width:120px;height:${hoehe};min-height:0;padding:0;border:0;box-sizing:border-box;`
        document.body.append(knopf)
        const rect = knopf.getBoundingClientRect()
        const gemessen = {
          offsetHeight: knopf.offsetHeight,
          height: rect.height,
          computed: getComputedStyle(knopf).height,
        }
        knopf.remove()
        return gemessen
      }
      return {
        voll: messen('44px', 120),
        floatLage: messen('44px', 494.4144592285156),
        unter: messen('43.6px', 180),
        klein: messen('43px', 240),
      }
    })
    assert.equal(proben.voll.offsetHeight, 44)
    assert.equal(tippflaecheMindestens44(proben.voll.offsetHeight, proben.voll.height), true, JSON.stringify(proben.voll))
    assert.equal(proben.floatLage.offsetHeight, 44)
    assert.equal(
      tippflaecheMindestens44(proben.floatLage.offsetHeight, proben.floatLage.height),
      true,
      JSON.stringify(proben.floatLage),
    )
    assert.ok(proben.unter.height < 44 && proben.unter.height > 43.5, JSON.stringify(proben.unter))
    assert.equal(proben.unter.offsetHeight, 44, '43,6 CSS-px rundet in offsetHeight auf 44')
    assert.equal(tippflaecheMindestens44(proben.unter.offsetHeight, proben.unter.height), false, JSON.stringify(proben.unter))
    assert.equal(proben.klein.offsetHeight, 43)
    assert.equal(tippflaecheMindestens44(proben.klein.offsetHeight, proben.klein.height), false, JSON.stringify(proben.klein))

    const vorher = await aufklappKnopfPerTabErreichen(page)
    assert.equal(vorher.aktiv, true)
    assert.equal(vorher.voll, true, JSON.stringify(vorher))
    await page.evaluate(() => {
      const knopf = document.activeElement
      if (!(knopf instanceof HTMLElement)) throw new Error('Aufklappknopf ohne Fokus')
      const kopf = document.querySelector('.workspace-header')
      const kopfUnten = kopf instanceof HTMLElement ? Math.max(0, kopf.getBoundingClientRect().bottom) : 0
      const delta = knopf.getBoundingClientRect().top - kopfUnten + 20
      window.scrollTo({ top: Math.max(0, window.scrollY - delta), behavior: 'instant' })
    })
    const unsichtbar = await aufklappKnopfLage(page)
    assert.equal(unsichtbar.aktiv, true)
    assert.equal(unsichtbar.voll, false, `nicht vollständig sichtbarer Knopf ${JSON.stringify(unsichtbar)}`)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

test('B1/B2: Audit-Rückkehr bleibt sichtbar, auch nach aufgeklappter Route', { timeout: 240_000 }, async () => {
  const reise = aprilHarnessReise()
  for (const theme of ['dark', 'light'] as const) {
    const { context, page, extern, writes, errors, api } = await oeffnen(reise, 1280, 960, theme, 100)
    try {
      const bestand = await page.evaluate((k) => localStorage.getItem(k), key)
      const hinweise = page.locator('[data-workspace-attention="integrated"]')
      const weitere = hinweise.getByRole('button', { name: /weitere Schritte anzeigen|weiteren Schritt anzeigen/ })
      if (await weitere.count()) await weitere.click()
      const fund = hinweise.locator('[data-reiseschritt]').filter({ hasText: 'Ort und Reisetag passen nicht zusammen' }).first()
      await fund.getByRole('button', { name: 'Eintrag ansehen' }).click()
      await page.waitForURL((url) => Boolean(url.searchParams.get('punkt') || url.searchParams.get('item')))
      await page.goBack()
      await page.getByRole('region', { name: 'Als Nächstes', exact: true }).waitFor()
      const routeProben = await rueckkehrBeobachten(page, '[data-reiseschritt] [data-schritt-rueckkehr]:focus')
      assert.ok((routeProben.at(-1)?.hinweise ?? 0) > 0)

      await auditTagOeffnen(page, false)
      await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
      assert.match(await page.locator('[data-timeline-tag="day-5"][aria-current="date"]').first().innerText(), /13/)
      await page.goBack()
      const auditProben = await rueckkehrBeobachten(page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
      assert.equal(auditProben.at(-1)?.text, 'Reisetag öffnen')
      assert.ok((auditProben.at(-1)?.hinweise ?? 0) > 0)
      await rueckkehrHaltBeendet(page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
      assert.equal(await page.getByRole('region', { name: 'Reise prüfen', exact: true }).getByText('Verbindung offen: Split → Zagreb').count() > 0, true)
      assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), bestand)
      assert.equal(JSON.parse(bestand!).revision, 1)
      assert.deepEqual(api, [])
      assert.deepEqual(writes, [])
      assert.deepEqual(extern, [])
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }

  const tastatur = await oeffnen(reise, 1280, 960, 'dark', 100)
  try {
    const hinweise = tastatur.page.locator('[data-workspace-attention="integrated"]')
    const weitereTastatur = hinweise.getByRole('button', { name: /weitere Schritte anzeigen|weiteren Schritt anzeigen/ })
    if (await weitereTastatur.count()) await weitereTastatur.click()
    await auditTagOeffnen(tastatur.page, true, true)
    await tastatur.page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await tastatur.page.goBack()
    const proben = await rueckkehrBeobachten(tastatur.page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    assert.ok((proben.at(-1)?.hinweise ?? 0) > 0)
    await rueckkehrHaltBeendet(tastatur.page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    assert.deepEqual(tastatur.errors, [])
  } finally {
    await tastatur.context.close()
  }

  const direkt = await oeffnen(reise, 1280, 960, 'dark', 100)
  try {
    const bestand = await direkt.page.evaluate((k) => localStorage.getItem(k), key)
    assert.equal(await direkt.page.locator('[data-reiseschritt]').count(), 4)
    await auditTagOeffnen(direkt.page, true, true)
    await direkt.page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await direkt.page.goBack()
    const proben = await rueckkehrBeobachten(direkt.page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    assert.equal(proben.at(-1)?.hinweise, 4)
    await rueckkehrHaltBeendet(direkt.page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    assert.equal(await direkt.page.evaluate((k) => localStorage.getItem(k), key), bestand)
    assert.deepEqual(direkt.errors, [])
  } finally {
    await direkt.context.close()
  }
})

test('Rückkehrkorrektur endet auch ohne Scrollbewegung und ohne scrollend', { timeout: 180_000 }, async () => {
  const reise = aprilHarnessReise()
  const { context, page, errors } = await oeffnen(reise, 1280, 4000, 'dark', 100)
  try {
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'smooth')
    const panel = page.getByRole('region', { name: 'Reise prüfen', exact: true })
    const start = panel.getByRole('button', { name: 'Reise prüfen', exact: true })
    if (await start.count()) await start.click()
    const aktion = panel.locator('[data-audit-fund]').filter({ hasText: 'Verbindung offen: Split → Zagreb' }).getByRole('button', { name: 'Reisetag öffnen' })
    const vorher = await aktion.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      const sichtbar = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0))
      return { sichtbar, hoehe: rect.height, y: window.scrollY }
    })
    assert.equal(vorher.sichtbar, vorher.hoehe)
    await aktion.click()
    await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await page.evaluate(() => {
      const stand = { scroll: 0, ende: 0 }
      window.addEventListener('scroll', () => { stand.scroll += 1 })
      window.addEventListener('scrollend', () => { stand.ende += 1 })
      ;(window as Window & { __rueckkehrScroll?: typeof stand }).__rueckkehrScroll = stand
    })
    await page.goBack()
    const knopf = page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    await knopf.waitFor()
    const beginn = await knopf.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      const sichtbar = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0))
      return {
        halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
        aktiv: document.activeElement === element,
        sichtbar,
        hoehe: rect.height,
        y: window.scrollY,
        smooth: getComputedStyle(document.documentElement).scrollBehavior,
      }
    })
    assert.equal(beginn.smooth, 'smooth')
    assert.equal(beginn.halten, true)
    assert.equal(beginn.aktiv, true)
    assert.equal(beginn.sichtbar, beginn.hoehe)
    await rueckkehrHaltBeendet(page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    const danach = await page.evaluate(() => {
      const stand = (window as Window & { __rueckkehrScroll?: { scroll: number; ende: number } }).__rueckkehrScroll
      return { y: window.scrollY, scroll: stand?.scroll ?? -1, ende: stand?.ende ?? -1 }
    })
    assert.equal(danach.y, beginn.y)
    assert.equal(danach.scroll, 0)
    assert.equal(danach.ende, 0)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

test('Rückkehrkorrektur endet selbst und zieht nach Abbruch nicht zurück', { timeout: 180_000 }, async () => {
  const reise = aprilHarnessReise()
  const { context, page, errors } = await oeffnen(reise, 1280, 960, 'dark', 100)
  try {
    const bestand = await page.evaluate((k) => localStorage.getItem(k), key)
    const hinweise = page.locator('[data-workspace-attention="integrated"]')
    const weitereRueck = hinweise.getByRole('button', { name: /weitere Schritte anzeigen|weiteren Schritt anzeigen/ })
    if (await weitereRueck.count()) await weitereRueck.click()
    await auditTagOeffnen(page, false)
    await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await page.goBack()
    const proben = await rueckkehrBeobachten(page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    assert.ok((proben.at(-1)?.hinweise ?? 0) > 0)
    await rueckkehrHaltBeendet(page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), bestand)
    assert.equal(JSON.parse(bestand!).revision, 1)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }

  const reduziert = await oeffnen(reise, 1280, 960, 'dark', 100, 'reduce')
  try {
    assert.equal(await reduziert.page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto')
    const hinweise = reduziert.page.locator('[data-workspace-attention="integrated"]')
    const weitereReduziert = hinweise.getByRole('button', { name: /weitere Schritte anzeigen|weiteren Schritt anzeigen/ })
    if (await weitereReduziert.count()) await weitereReduziert.click()
    await auditTagOeffnen(reduziert.page, false)
    await reduziert.page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await reduziert.page.goBack()
    const proben = await rueckkehrBeobachten(reduziert.page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    assert.ok((proben.at(-1)?.hinweise ?? 0) > 0)
    await rueckkehrHaltBeendet(reduziert.page, '[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    assert.deepEqual(reduziert.errors, [])
  } finally {
    await reduziert.context.close()
  }

  const abbruch = await oeffnen(reise, 1280, 960, 'light', 100)
  try {
    await auditTagOeffnen(abbruch.page, false)
    await abbruch.page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await abbruch.page.goBack()
    await abbruch.page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]').waitFor()
    assert.equal(await abbruch.page.locator('[data-rueckkehr-sicht-halten]').count(), 1)
    await abbruch.page.mouse.wheel(0, 40)
    await browserWiederherstellungAbwarten(abbruch.page)
    await rueckkorrekturBleibtAus(abbruch.page)

    await auditTagOeffnen(abbruch.page, false)
    await abbruch.page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await abbruch.page.goBack()
    await abbruch.page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]').waitFor()
    assert.equal(await abbruch.page.locator('[data-rueckkehr-sicht-halten]').count(), 1)
    await abbruch.page.keyboard.press('Shift')
    await browserWiederherstellungAbwarten(abbruch.page)
    await rueckkorrekturBleibtAus(abbruch.page)

    await auditTagOeffnen(abbruch.page, false)
    await abbruch.page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await abbruch.page.goBack()
    const knopf = abbruch.page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    await knopf.waitFor()
    assert.equal(await abbruch.page.locator('[data-rueckkehr-sicht-halten]').count(), 1)
    await knopf.evaluate((element) => element.blur())
    await browserWiederherstellungAbwarten(abbruch.page)
    await rueckkorrekturBleibtAus(abbruch.page)

    await auditTagOeffnen(abbruch.page, false)
    await abbruch.page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await abbruch.page.goBack()
    await abbruch.page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]').waitFor()
    assert.equal(await abbruch.page.locator('[data-rueckkehr-sicht-halten]').count(), 1)
    await abbruch.page.getByRole('button', { name: 'Reiseplan', exact: true }).click()
    await browserWiederherstellungAbwarten(abbruch.page)
    await rueckkorrekturBleibtAus(abbruch.page)
    assert.deepEqual(abbruch.errors, [])
  } finally {
    await abbruch.context.close()
  }
})

type RueckkehrStand = {
  scrollAdd: number
  scrollRemove: number
  scrollendAdd: number
  scrollendRemove: number
  wheelAdd: number
  wheelRemove: number
  touchAdd: number
  touchRemove: number
  pointerAdd: number
  pointerRemove: number
  keyAdd: number
  keyRemove: number
  holdRaf: number[]
}

async function oeffnenRueckkehr(reise: ReturnType<typeof aprilHarnessReise>, width: number, height: number, font: number, scrollendZurueckhalten: boolean) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'de-CH',
    colorScheme: 'dark',
    reducedMotion: 'no-preference',
  })
  const errors: string[] = []
  await context.route('**/*', async (route) => {
    const req = route.request(), url = new URL(req.url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { photo: null, grund: 'kein-foto' } })
    if (req.resourceType() === 'image') {
      if (!/^\/(images|brand)\/[\w/.%-]+$/.test(url.pathname)) return route.abort()
      return route.fulfill({ path: join(process.cwd(), 'public', decodeURIComponent(url.pathname)) })
    }
    return route.fulfill({ contentType: 'text/html', body: html })
  })
  await context.addInitScript({
    content: `(() => {
      const reise = ${JSON.stringify(reise)};
      const key = ${JSON.stringify(key)};
      const zurueckhalten = ${scrollendZurueckhalten ? 'true' : 'false'};
      localStorage.setItem(key, JSON.stringify(reise));
      localStorage.setItem('jetnity:workspace-theme:v1', 'dark');
      const stand = {
        scrollAdd: 0, scrollRemove: 0, scrollendAdd: 0, scrollendRemove: 0,
        wheelAdd: 0, wheelRemove: 0, touchAdd: 0, touchRemove: 0,
        pointerAdd: 0, pointerRemove: 0, keyAdd: 0, keyRemove: 0,
        holdRaf: []
      };
      window.__rueckkehrStand = stand;
      const offen = new Set();
      const origRaf = window.requestAnimationFrame.bind(window);
      const origCancel = window.cancelAnimationFrame.bind(window);
      // holdRaf zählt nur Frames der Rückkehrkorrektur. Unabhängige Frames,
      // etwa BackToTop.konturFolgen, dürfen während des Haltemarkers laufen,
      // ohne als offene Korrektur zu gelten. Die Assertion bleibt holdRaf === 0.
      const rahmenQuelle = (cb) => {
        try { return Function.prototype.toString.call(cb); } catch { return ''; }
      };
      const istUnabhaengigerFrame = (cb) => {
        const quelle = rahmenQuelle(cb);
        return quelle.includes('fokusIstFremd')
          || quelle.includes('animationLaeuft')
          || quelle.includes('konturFolgen');
      };
      const istKorrekturFrame = (cb) => {
        if (typeof cb !== 'function' || istUnabhaengigerFrame(cb)) return false;
        const quelle = rahmenQuelle(cb);
        if (quelle.includes('lageFertig') && quelle.includes('gleiten')) return true;
        if (quelle.includes('lageFertig') && quelle.includes('if (!aktiv) return')) return true;
        return false;
      };
      window.requestAnimationFrame = (cb) => {
        const halten = Boolean(document.querySelector('[data-rueckkehr-sicht-halten]'));
        const id = origRaf((t) => {
          offen.delete(id);
          stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
          cb(t);
        });
        offen.add(id);
        if (halten && istKorrekturFrame(cb)) stand.holdRaf.push(id);
        return id;
      };
      window.cancelAnimationFrame = (id) => {
        offen.delete(id);
        stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
        return origCancel(id);
      };
      const origAdd = window.addEventListener.bind(window);
      const origRemove = window.removeEventListener.bind(window);
      const zaehlen = (type, delta) => {
        const plus = delta > 0;
        if (type === 'scroll') stand[plus ? 'scrollAdd' : 'scrollRemove'] += 1;
        if (type === 'scrollend') stand[plus ? 'scrollendAdd' : 'scrollendRemove'] += 1;
        if (type === 'wheel') stand[plus ? 'wheelAdd' : 'wheelRemove'] += 1;
        if (type === 'touchstart') stand[plus ? 'touchAdd' : 'touchRemove'] += 1;
        if (type === 'pointerdown') stand[plus ? 'pointerAdd' : 'pointerRemove'] += 1;
        if (type === 'keydown') stand[plus ? 'keyAdd' : 'keyRemove'] += 1;
      };
      window.addEventListener = (type, listener, options) => {
        zaehlen(type, 1);
        if (zurueckhalten && type === 'scrollend') return;
        return origAdd(type, listener, options);
      };
      window.removeEventListener = (type, listener, options) => {
        zaehlen(type, -1);
        return origRemove(type, listener, options);
      };
    })();`,
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(origin + ziel)
  await page.getByRole('region', { name: 'Als Nächstes', exact: true }).waitFor()
  await page.evaluate((n) => document.documentElement.style.setProperty('font-size', n + '%', 'important'), font)
  return { context, page, errors }
}

type RueckkehrListener = {
  scroll: number
  scrollend: number
  wheel: number
  touchstart: number
  pointerdown: number
  keydown: number
}

async function rueckkehrAbschlussNachweisen(page: Page, vorher: { y: number; listener: RueckkehrListener }, geometrie: boolean) {
  const knopf = page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]')
  await knopf.waitFor()
  const begonnen = Date.now()
  await page.waitForFunction(() => !document.querySelector('[data-rueckkehr-sicht-halten]'), undefined, { timeout: 3000 })
  const dauer = Date.now() - begonnen
  assert.equal(dauer < 3000, true, 'Rückkehrkorrektur endet vor dem Sicherheitsabbruch')
  const lage = await knopf.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    const sichtbar = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0))
    const kandidaten = [
      document.querySelector('header'),
      ...document.querySelectorAll('[data-workspace-mode-nav]'),
      document.querySelector('nav[aria-label="Reise"]'),
    ]
    let oben = 0
    let unten = innerHeight
    for (const el of kandidaten) {
      if (!(el instanceof HTMLElement)) continue
      const stil = getComputedStyle(el)
      if (stil.position !== 'sticky' && stil.position !== 'fixed') continue
      if (stil.display === 'none' || stil.visibility === 'hidden') continue
      const band = el.getBoundingClientRect()
      if (band.height <= 0 || band.width <= 0) continue
      if (band.bottom > 0 && band.top < innerHeight * 0.5) oben = Math.max(oben, band.bottom)
      if (band.top >= innerHeight * 0.5) unten = Math.min(unten, band.top)
    }
    const stand = (window as Window & { __rueckkehrStand?: RueckkehrStand }).__rueckkehrStand
    if (!stand) throw new Error('Rückkehrstand fehlt')
    return {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      aktiv: document.activeElement === element,
      gleicheIdentitaet: (window as Window & { __rueckkehrKnopf?: Element }).__rueckkehrKnopf === element,
      top: rect.top,
      bottom: rect.bottom,
      hoehe: rect.height,
      sichtbar,
      voll: sichtbar === rect.height && rect.top >= 0 && rect.bottom <= innerHeight,
      oben,
      unten,
      band: unten - oben,
      y: window.scrollY,
      smooth: getComputedStyle(document.documentElement).scrollBehavior,
      onscrollend: 'onscrollend' in window,
      holdRaf: stand.holdRaf.length,
      listener: {
        scroll: stand.scrollAdd - stand.scrollRemove,
        scrollend: stand.scrollendAdd - stand.scrollendRemove,
        wheel: stand.wheelAdd - stand.wheelRemove,
        touchstart: stand.touchAdd - stand.touchRemove,
        pointerdown: stand.pointerAdd - stand.pointerRemove,
        keydown: stand.keyAdd - stand.keyRemove,
      },
    }
  })
  assert.equal(lage.halten, false)
  assert.equal(lage.aktiv, true)
  assert.equal(lage.gleicheIdentitaet, true)
  assert.equal(lage.smooth, 'smooth')
  assert.equal(lage.onscrollend, true)
  assert.equal(lage.holdRaf, 0)
  assert.deepEqual(lage.listener, vorher.listener)
  assert.equal(lage.y !== vorher.y, true)
  if (geometrie) {
    assert.equal(lage.voll, false)
    assert.equal(lage.sichtbar > 0, true)
    assert.equal(lage.hoehe > lage.band, true)
    assert.equal(Math.abs(lage.top - lage.oben) <= 1, true, `Bestlage ${JSON.stringify(lage)}`)
  } else {
    assert.equal(lage.voll, true)
    assert.equal(lage.sichtbar, lage.hoehe)
  }
  const spaeter = await page.evaluate(async () => {
    const knopf = document.querySelector('[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    const y = window.scrollY
    const start = performance.now()
    let wechsel = 0
    let letzte = y
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (window.scrollY !== letzte) {
          wechsel += 1
          letzte = window.scrollY
        }
        if (performance.now() - start >= 8000) resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    const stand = (window as Window & { __rueckkehrStand?: RueckkehrStand }).__rueckkehrStand
    return {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      aktiv: Boolean(knopf && document.activeElement === knopf),
      gleicheIdentitaet: (window as Window & { __rueckkehrKnopf?: Element }).__rueckkehrKnopf === knopf,
      y: window.scrollY,
      vorher: y,
      wechsel,
      holdRaf: stand?.holdRaf.length ?? -1,
      listener: stand ? {
        scroll: stand.scrollAdd - stand.scrollRemove,
        scrollend: stand.scrollendAdd - stand.scrollendRemove,
        wheel: stand.wheelAdd - stand.wheelRemove,
        touchstart: stand.touchAdd - stand.touchRemove,
        pointerdown: stand.pointerAdd - stand.pointerRemove,
        keydown: stand.keyAdd - stand.keyRemove,
      } : null,
    }
  })
  assert.equal(spaeter.halten, false)
  assert.equal(spaeter.aktiv, true)
  assert.equal(spaeter.gleicheIdentitaet, true)
  assert.equal(spaeter.y, spaeter.vorher)
  assert.equal(spaeter.wechsel, 0)
  assert.equal(spaeter.holdRaf, 0)
  assert.deepEqual(spaeter.listener, vorher.listener)
}

async function rueckkehrFallStarten(page: Page) {
  await auditTagOeffnen(page, false)
  await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
  const vorher = await page.evaluate(() => {
    const stand = (window as Window & { __rueckkehrStand?: RueckkehrStand }).__rueckkehrStand
    if (!stand) throw new Error('Rückkehrstand fehlt')
    return {
      y: window.scrollY,
      listener: {
        scroll: stand.scrollAdd - stand.scrollRemove,
        scrollend: stand.scrollendAdd - stand.scrollendRemove,
        wheel: stand.wheelAdd - stand.wheelRemove,
        touchstart: stand.touchAdd - stand.touchRemove,
        pointerdown: stand.pointerAdd - stand.pointerRemove,
        keydown: stand.keyAdd - stand.keyRemove,
      },
    }
  })
  await page.goBack()
  const knopf = page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]')
  await knopf.waitFor()
  await knopf.evaluate((element) => {
    ;(window as Window & { __rueckkehrKnopf?: Element }).__rueckkehrKnopf = element
  })
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'smooth')
  assert.equal(await page.evaluate(() => 'onscrollend' in window), true)
  return vorher
}

test('Rückkehrkorrektur endet nach Bewegung auch ohne zugestelltes scrollend', { timeout: 180_000 }, async () => {
  const reise = aprilHarnessReise()
  const { context, page, errors } = await oeffnenRueckkehr(reise, 1280, 960, 100, true)
  try {
    const vorher = await rueckkehrFallStarten(page)
    await rueckkehrAbschlussNachweisen(page, vorher, false)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

test('Rückkehrkorrektur endet bei zu kleinem Sichtband ohne 1-px-Oszillation', { timeout: 240_000 }, async () => {
  const reise = aprilHarnessReise()
  for (const zurueckhalten of [false, true]) {
    const { context, page, errors } = await oeffnenRueckkehr(reise, 1280, 112, 100, zurueckhalten)
    try {
      const vorher = await rueckkehrFallStarten(page)
      await rueckkehrAbschlussNachweisen(page, vorher, true)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }
})

test('Rückkehrkorrektur endet bei 390 × 140 und 200 % ohne Fokusverlust', { timeout: 180_000 }, async () => {
  const reise = aprilHarnessReise()
  const { context, page, errors } = await oeffnenRueckkehr(reise, 390, 110, 200, true)
  try {
    const vorher = await rueckkehrFallStarten(page)
    await rueckkehrAbschlussNachweisen(page, vorher, true)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})

test('Rückkehrkorrektur bleibt bei zugestelltem scrollend die Positivkontrolle', { timeout: 180_000 }, async () => {
  const reise = aprilHarnessReise()
  const { context, page, errors } = await oeffnenRueckkehr(reise, 1280, 960, 100, false)
  try {
    const vorher = await rueckkehrFallStarten(page)
    await rueckkehrAbschlussNachweisen(page, vorher, false)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})
