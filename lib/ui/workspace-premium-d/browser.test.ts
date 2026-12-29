import assert from 'node:assert/strict'
import { leistenPruefen } from '@/lib/ui/reise-leisten.browser'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium, webkit, type Browser, type Locator, type Page } from 'playwright'
import { build } from 'esbuild'

import Reisevorbereitung from '@/components/trips/Reisevorbereitung'
import EinreiseLaenderpruefer from '@/components/readiness/EinreiseLaenderpruefer'
import EinreiseKundenanzeige from '@/components/readiness/EinreiseKundenanzeige'
import { einreiseKundenanzeige } from '@/lib/readiness/einreise-kundenanzeige'
import { preparationEpoch, type ReadinessAktualisierung } from '@/lib/readiness/personal-preparation-workflow'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { referenzReise } from '@/lib/trips/ux-u1c-route-design-alignment-1/fixture'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { kontrast, type Paar } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import type { OfficialEvaluation } from '@/lib/readiness/official'
import type { Trip, TripReadinessItem, TripTraveller } from '@/types/trips'

/** Lokale echte Gast-Komponenten, ausschliesslich synthetische Daten und lokale
 * Antworten. Kein Work-, Live-, Anbieter- oder Datenbank-PASS. BUILD_CSS=1 prüft
 * das CSS der tatsächlich gebauten Reiseseite; WEBKIT=1 den zweiten Motor. */
const ROOT = '[data-workspace-premium-d]'
const TRIP_URL = '/reisen/trip-white-mint'
const MOTOREN = process.env.WORKSPACE_PREMIUM_D_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const
const D_DATEIEN = ['components/trips/workspace-preparation-premium-d.css', 'components/trips/workspace-entry-premium-d.css']
const D_CSS = D_DATEIEN.map(path => readFileSync(path, 'utf8'))
const ZEIT = '2026-12-03T09:00:00.000Z'
const FONT = readFileSync('node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf').toString('base64')
const FONT_CSS = '*{font-family:DReferenz,sans-serif!important}'

type FokusProbeFenster = Window & {
  __PERSONAL__: {
    entfernen: string[]
    lesen: number
    schreibenFreigeben: (wert: string | null) => void
    lesenFreigeben: (wert: ReadinessAktualisierung) => void
    kanonischSetzen: (reise: Trip | undefined) => void
    reiseSetzen: (reise: Trip) => void
  }
}

function person(nummer: number, laender: string[]): TripTraveller {
  const clientRef = `traveller:${nummer}`
  return {
    id: clientRef, clientRef, label: `Synthetische Person ${nummer}`, residenceCountryCode: 'CH', createdAt: ZEIT, updatedAt: ZEIT,
    citizenships: laender.map(code => ({ id: `${clientRef}:c:${code}`, clientRef: `${clientRef}:c:${code}`, countryCode: code, createdAt: ZEIT, updatedAt: ZEIT })),
    documents: laender.map(code => ({ id: `${clientRef}:d:${code}`, clientRef: `${clientRef}:d:${code}`, documentType: 'passport', issuingCountryCode: code, citizenshipClientRef: `${clientRef}:c:${code}`, expiresOn: '2030-01-01', createdAt: ZEIT, updatedAt: ZEIT })),
  }
}

function reise(): Trip {
  const trip = referenzReise()
  trip.id = trip.clientRef = 'trip-white-mint'
  trip.title = 'Synthetische D-Prüfreise'
  trip.travellers = 3
  trip.party = [person(1, ['CH', 'RS']), person(2, ['DE'])]
  trip.stages[2]!.countryCode = 'VN'
  trip.days[1]!.items = [n12Punkt({ id: 'd-flug', kind: 'flight', dayId: 'day-2', stageId: 'stage-bkk', title: 'Synthetischer Hinflug', bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: ZEIT })]
  trip.readinessItems = ['open', 'done', 'skipped', 'done'].map((status, i) => {
    const item: TripReadinessItem = {
      id: `d-punkt-${i}`, clientRef: `d-punkt-${i}`, kind: 'preparation', userStatus: status as TripReadinessItem['userStatus'], evidence: 'user',
      countryCode: null, tripItemId: null, travellerClientRef: null,
      title: i === 0 ? 'Reiseadapter und Ersatzladekabel für die gemeinsame Reise einpacken' : `Synthetischer Punkt ${i + 1}`,
      contextFingerprint: '', createdAt: ZEIT, updatedAt: ZEIT,
    }
    item.contextFingerprint = i === 3 ? 'absichtlich-veralteter-testkontext' : preparationEpoch(trip, item)
    return item
  })
  return trip
}

function amtlicheProbe() {
  const party = [person(1, ['CH']), person(2, ['DE'])]
  const evaluations: OfficialEvaluation[] = party.map((p, i) => ({
    travellerClientRef: p.clientRef, credentialOptionRef: `${p.clientRef}:${p.documents[0]!.clientRef}`, destinationCountryCode: 'TH', transitCountryCode: null,
    requirementType: 'visa', result: i === 0 ? 'not_required' : 'required', status: 'current', freshness: 'current', officialClass: 'requirement',
    visaMode: i === 0 ? 'visa_exempt' : 'visa_before_travel', missingFacts: [], temporalRule: null, action: null,
    evidence: { provider: null, authority: 'Synthetische Testquelle', sourceUrl: 'https://example.test/quelle', checkedAt: ZEIT, validFrom: null, validUntil: null, ruleReference: null, contextFingerprint: 'test' },
  }))
  const anzeige = einreiseKundenanzeige({ evaluations, party, slots: party.map(traveller => ({ clientRef: traveller.clientRef, label: traveller.label!, applicable: true, traveller })), laender: ['TH'] })
  return renderToStaticMarkup(createElement(EinreiseKundenanzeige, { anzeige, nachLand: true }))
}

async function cssLesen() {
  if (process.env.WORKSPACE_PREMIUM_D_BUILD_CSS !== '1') return projektCss()
  const scope = { __RSC_MANIFEST: {} as Record<string, { entryCSSFiles: Record<string, { path: string }[]> }> }
  runInNewContext(readFileSync('.next/server/app/(public)/reisen/[tripId]/page_client-reference-manifest.js', 'utf8'), scope)
  const dateien = scope.__RSC_MANIFEST['/(public)/reisen/[tripId]/page']!.entryCSSFiles['[project]/app/(public)/reisen/[tripId]/page']!
  assert.ok(dateien.length, 'CSS der gebauten Reiseseite')
  const css = dateien.map(({ path }) => readFileSync(join('.next', path), 'utf8')).join('\n')
  assert.ok(css.includes('data-workspace-premium-d'), 'D-Styles im echten Build')
  return css
}

test('D Reisefakten und fehlende Personendaten erhalten getrennte Hinweise', () => {
  const trip = reise()
  const render = () => renderToStaticMarkup(createElement(Reisevorbereitung, {
    reise: trip, offeneBereiche: new Set(['reisende-dokumente'] as const), onBereichOffen() {}, onZiel() {},
    onTravellerSetzen: async () => null, officialEvaluations: [],
  }))
  assert.match(render(), /data-preparation-angaben-fehlen[^>]*>[^<]*Staatsangehörigkeit/)
  assert.match(render(), /Angaben ergänzen/)
  trip.travellers = 2
  trip.startDate = trip.endDate = null
  const html = render()
  assert.match(html, /data-preparation-reise-fehlt[^>]*>[^<]*Reisedaten/)
  assert.doesNotMatch(html, /data-preparation-angaben-fehlen|Angaben ergänzen/)
})

let server: Server
let origin: string
let grundCss: string
let fokusCss: string
let fokusJs: string
const browser: Partial<Record<'chromium' | 'webkit', Browser>> = {}

before(async () => {
  const [css, js, quelle, fokusProbe] = await Promise.all([
    cssLesen(), bundeln(false), projektCss(),
    build({
      entryPoints: ['scripts/trip-personal-preparation-workflow-completion-1/flaeche.tsx'],
      bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic',
      alias: { '@': process.cwd() }, define: { 'process.env.NODE_ENV': '"production"' },
      banner: { js: 'var __name=(target)=>target;globalThis.process=globalThis.process||{env:{NODE_ENV:"production"}};' },
    }),
  ])
  fokusCss = css
  fokusJs = fokusProbe.outputFiles[0]!.text
  grundCss = D_CSS.reduce((text, d) => text.replace(d, ''), quelle)
  const fontBytes = [...Buffer.from(FONT, 'base64')]
  const html = dokument(css + '\n*{font-family:DReferenz,sans-serif!important}', `var __name=(target)=>target;void(async()=>{const face=new FontFace('DReferenz',new Uint8Array(${JSON.stringify(fontBytes)}),{weight:'100 900',sizeAdjust:'107%'});await face.load();document.fonts.add(face);${js}})();`)
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (url.pathname.startsWith('/api/')) {
      res.writeHead(503, { 'content-type': 'application/json' }); res.end('{}')
    } else if (/^\/(images|brand)\//.test(url.pathname)) {
      try { res.end(readFileSync(join(process.cwd(), 'public', url.pathname))) }
      catch { res.writeHead(404); res.end() }
    } else {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html)
    }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  for (const name of MOTOREN) {
    if (name === 'webkit') browser[name] = await webkit.launch()
    else {
      // Bei Teilrasterung können sich selbst ohne CSS-Änderung die Randpixel gerundeter Karten unterscheiden.
      const args = ['--no-sandbox', '--disable-dev-shm-usage', '--disable-partial-raster']
      try { browser[name] = await chromium.launch({ args }) }
      catch (error) {
        if (!(error instanceof Error) || !error.message.includes("Executable doesn't exist")) throw error
        browser[name] = await chromium.launch({ channel: 'chrome', args })
      }
    }
  }
}, { timeout: 60_000 })

after(async () => {
  for (const b of Object.values(browser)) await b?.close()
  if (server) await new Promise<void>(resolve => server.close(() => resolve()))
})

async function oeffnen(motor: typeof MOTOREN[number], breite: number, thema: string, modus = 'vorbereitung', trip = reise()) {
  const context = await browser[motor]!.newContext({ viewport: { width: breite, height: 900 }, hasTouch: breite < 701, locale: 'de-CH' })
  const fehler: string[] = [], fremd: string[] = [], api: string[] = []
  await context.route('**/*', route => {
    const u = new URL(route.request().url())
    if (u.origin !== origin) { fremd.push(u.origin + u.pathname); return route.abort() }
    if (u.pathname.startsWith('/api/')) api.push(u.pathname)
    return route.continue()
  })
  await context.addInitScript(({ trip, thema }) => {
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    if (!localStorage.getItem('jetnity:reise:v3')) localStorage.setItem('jetnity:reise:v3', JSON.stringify(trip))
  }, { trip, thema })
  const page = await context.newPage()
  page.setDefaultTimeout(8_000)
  page.on('pageerror', e => fehler.push(e.message))
  await page.goto(`${origin}${TRIP_URL}?ansicht=${modus}`)
  try { await page.locator(ROOT).waitFor() }
  catch (error) { throw new Error(`${String(error)}\n${JSON.stringify({ fehler, body: (await page.locator('body').innerText()).slice(0, 1800) })}`) }
  await page.evaluate(() => document.fonts.ready)
  return { page, context, fehler, fremd, api }
}

async function bereich(page: Page, id: string) {
  const section = page.locator(`[data-preparation-section="${id}"]`)
  if (!await section.evaluate(el => (el as HTMLDetailsElement).open)) await section.locator(':scope > summary').click()
  await section.locator(':scope > div').waitFor()
  return section
}

async function fokusImSichtbereich(ziel: Locator) {
  // Nativen Fokus-Scroll auslaufen lassen, bevor die nächste Pointeraktion
  // beginnt. Keine Scroll-/Fokusmanipulation und keine versteckte Wiederholung.
  const sichtbar = await ziel.evaluate(el => new Promise<boolean>(resolve => {
    const ende = performance.now() + 2_000
    let vorher = '', stabil = 0
    const pruefen = () => {
      const r = el.getBoundingClientRect()
      const stand = `${r.top}:${r.bottom}:${scrollY}`
      stabil = stand === vorher ? stabil + 1 : 0
      vorher = stand
      if (document.activeElement !== el || !el.isConnected) return resolve(false)
      if (stabil >= 3 && r.top >= 0 && r.bottom <= innerHeight) return resolve(true)
      if (performance.now() >= ende) return resolve(false)
      requestAnimationFrame(pruefen)
    }
    requestAnimationFrame(pruefen)
  }))
  if (!sichtbar) {
    const stand = await ziel.evaluate(el => {
      const r = el.getBoundingClientRect()
      return { aktiv: document.activeElement === el, top: r.top, bottom: r.bottom, hoehe: innerHeight, scroll: scrollY, punkt: el.closest('[data-personal-client-ref]')?.getAttribute('data-personal-client-ref') }
    })
    assert.fail(`natürlich gesetzter Fokus liegt nach dem Scrollen nicht vollständig im Viewport: ${JSON.stringify(stand)}`)
  }
}

async function doppelteSchrift(page: Page, scope = ROOT) {
  // Erst alle berechneten Werte lesen, damit vererbte Grössen nur einmal wachsen.
  await page.locator(`${scope}, ${scope} *`).evaluateAll(elements => {
    const werte = elements.filter((el): el is HTMLElement => el instanceof HTMLElement).map(el => {
      const s = getComputedStyle(el)
      return { el, schrift: parseFloat(s.fontSize), zeile: parseFloat(s.lineHeight) }
    })
    for (const { el, schrift, zeile } of werte) {
      el.style.setProperty('font-size', `${schrift * 2}px`, 'important')
      if (Number.isFinite(zeile)) el.style.setProperty('line-height', `${zeile * 2}px`, 'important')
    }
  })
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
}

async function geometrie(page: Page, name: string) {
  await leistenPruefen(page.locator(ROOT))
  const messung = await page.locator(ROOT).evaluate(root => {
    const fehler: string[] = []
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.closest('svg,.sr-only,[hidden],[inert]')) continue
      let verborgen = false
      for (let p = el.parentElement; p && p !== root; p = p.parentElement) if (p.matches('details:not([open])') && !p.querySelector(':scope > summary')?.contains(el)) verborgen = true
      const r = el.getBoundingClientRect(), s = getComputedStyle(el)
      if (verborgen || !r.width || !r.height || s.visibility === 'hidden') continue
      const text = `${el.tagName} ${(el.textContent ?? '').trim().slice(0, 55)}`
      // Die Leiste selbst muss in den Viewport passen. leistenPruefen misst die einzelnen Ziele nach dem Scrollen.
      const leiste = el.parentElement?.closest('.trip-chips,.trip-segments')
      const scrollt = leiste && getComputedStyle(leiste).overflowX === 'auto' && leiste.scrollWidth > leiste.clientWidth
      if (!scrollt && (r.left < -.5 || r.right > innerWidth + .5)) fehler.push(`Ausserhalb: ${text}`)
      if (el.matches('button,a[href],summary,input:not([type=hidden]),select,textarea')) {
        const label = el instanceof HTMLInputElement && ['checkbox', 'radio'].includes(el.type) ? el.labels?.[0] : null
        const ziel = (label ?? el).getBoundingClientRect()
        if (ziel.width < 43.99 || ziel.height < 43.99) fehler.push(`${ziel.width.toFixed(2)}×${ziel.height.toFixed(2)}: ${text}`)
      }
      if (el.matches('input:not([type=checkbox],[type=radio],[type=hidden]),select,textarea') && parseFloat(s.fontSize) < 16) fehler.push(`Feldschrift: ${text}`)
      for (const child of el.childNodes) {
        if (child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim()) continue
        const range = document.createRange(); range.selectNodeContents(child)
        for (const t of range.getClientRects()) {
          if (!scrollt && (t.left < -.5 || t.right > innerWidth + .5)) fehler.push(`Text ausserhalb: ${text}`)
          if (el.matches('button,summary') && (t.left < r.left - 1 || t.right > r.right + 1)) fehler.push(`Zieltext ausserhalb: ${text}`)
        }
      }
    }
    return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, fehler: [...new Set(fehler)] }
  })
  if (process.env.WORKSPACE_PREMIUM_D_EVIDENCE_DIR) {
    mkdirSync(process.env.WORKSPACE_PREMIUM_D_EVIDENCE_DIR, { recursive: true })
    await page.locator(ROOT).screenshot({ path: join(process.env.WORKSPACE_PREMIUM_D_EVIDENCE_DIR, `${name}.png`), animations: 'disabled' })
  }
  assert.ok(messung.overflow <= 1, `${name}: ${messung.overflow}px Seitenüberlauf\n${messung.fehler.join('\n')}`)
  assert.deepEqual(messung.fehler, [], name)
  const paare = await page.evaluate(selector => window.__whiteMintPaareSammeln?.(selector) ?? [], ROOT) as Paar[]
  assert.ok(paare.length > 0, 'messbare Kontrastpaare')
  const zuSchwach = paare.filter(p => p.background && !p.unsupported && kontrast(p.color, p.background) < (p.kind === 'ui' ? 3 : 4.5))
  assert.deepEqual(zuSchwach.map(p => p.name), [], `${name}: Kontrast`)
}

for (const motor of MOTOREN) for (const thema of ['light', 'dark']) {
  test(`D offene Vorbereitung und Einreise: Reflow, Trefferflächen, Kontrast ${motor}/${thema}`, { timeout: 120_000 }, async () => {
    for (const breite of [320, 375, 1280]) {
      const { page, context, fehler, fremd, api } = await oeffnen(motor, breite, thema)
      try {
        for (const id of ['offizielle-anforderungen', 'reisende-dokumente', 'tickets-buchungen', 'eigene-vorbereitung']) await bereich(page, id)
        await page.locator('[data-preparation-traveller="traveller:1"] summary').click()
        await page.locator('[data-personal-client-ref="d-punkt-0"]').getByRole('button', { name: 'Titel bearbeiten', exact: true }).click()
        await geometrie(page, `${motor}-${thema}-${breite}-vorbereitung`)
        if (breite === 320) { await doppelteSchrift(page); await geometrie(page, `${motor}-${thema}-${breite}-vorbereitung-200`) }
        await page.goto(`${origin}${TRIP_URL}?ansicht=einreise`)
        await page.getByRole('heading', { name: 'Einreise und Visum prüfen', exact: true }).waitFor()
        assert.equal(api.some(path => path.includes('/readiness/')), false, 'Vorbelegung allein fragt keine Einreiseauskunft ab')
        await page.getByRole('button', { name: 'Weiteren Pass hinzufügen', exact: true }).click()
        await geometrie(page, `${motor}-${thema}-${breite}-einreise`)
        if (breite === 320) { await doppelteSchrift(page); await geometrie(page, `${motor}-${thema}-${breite}-einreise-200`) }
        assert.deepEqual(fehler, [], 'keine unterdrückten Browserfehler')
        assert.deepEqual(fremd, [], 'keine externen Aufrufe')
      } finally { await context.close() }
    }
  })
}

test('D eigener Punkt: echte Gast-UI speichert Titel/Status, Reload und Löschen; Sprungziel bleibt erhalten', async () => {
  const { page, context, fehler } = await oeffnen('chromium', 375, 'dark')
  try {
    await page.getByRole('navigation', { name: 'Bereiche der Vorbereitung' }).getByRole('link', { name: 'Eigene Vorbereitung', exact: true }).click()
    const eigener = await bereich(page, 'eigene-vorbereitung')
    assert.equal(await eigener.locator(':scope > summary').evaluate(el => document.activeElement === el), true)
    const form = page.locator('[data-personal-preparation-create]')
    await form.getByRole('textbox').fill('Synthetischer D-Speichernachweis')
    await form.getByRole('button', { name: 'Punkt hinzufügen', exact: true }).click()
    const zeile = page.locator('[data-personal-client-ref]').filter({ has: page.getByText('Synthetischer D-Speichernachweis', { exact: true }) })
    await zeile.waitFor()
    const ref = await zeile.getAttribute('data-personal-client-ref')
    assert.ok(ref)
    await zeile.getByRole('button', { name: 'Status ändern', exact: true }).click()
    await zeile.getByRole('button', { name: 'Erledigt', exact: true }).click()
    await zeile.getByRole('button', { name: 'Speichern', exact: true }).click()
    await page.reload(); await bereich(page, 'eigene-vorbereitung')
    const gelesen = page.locator(`[data-personal-client-ref="${ref}"]`)
    await gelesen.getByText('Synthetischer D-Speichernachweis', { exact: true }).waitFor()
    const gespeichert = await page.evaluate(ref => JSON.parse(localStorage.getItem('jetnity:reise:v3')!).readinessItems.find((item: { clientRef: string }) => item.clientRef === ref), ref)
    assert.equal(gespeichert.userStatus, 'done')
    await gelesen.getByRole('button', { name: 'Entfernen', exact: true }).click()
    await gelesen.getByRole('button', { name: 'Endgültig entfernen', exact: true }).click()
    // Der bestehende Ablauf behält einen Abschlussbeleg bis zum Reload.
    // Datenabwesenheit und echte Bestandszeile prüfen, nicht den Beleg löschen.
    await page.waitForFunction(ref => !JSON.parse(localStorage.getItem('jetnity:reise:v3')!).readinessItems.some((item: { clientRef: string }) => item.clientRef === ref), ref)
    assert.equal(await gelesen.getAttribute('data-readiness-status'), null)
    await page.reload(); await bereich(page, 'eigene-vorbereitung')
    await gelesen.waitFor({ state: 'detached' })
    assert.deepEqual(fehler, [])
  } finally { await context.close() }
})

test('D-CSS bleibt ausserhalb des Reise-Markers wirkungslos; öffentliche Einreise als Pixelkontrolle', { timeout: 60_000 }, async () => {
  const pruefer = renderToStaticMarkup(createElement(EinreiseLaenderpruefer))
  const ergebnis = amtlicheProbe()
  for (const motor of MOTOREN) for (const thema of ['light', 'dark']) {
    const page = await browser[motor]!.newPage({ viewport: { width: 375, height: 900 } })
    page.setDefaultTimeout(8_000)
    try {
      // Absichtlich auch workspace-shell: die öffentliche AT-Präsentation nutzt
      // diese Klasse ebenfalls. Nur der neue D-Marker darf D aktivieren.
      await page.setContent(`<!doctype html><html data-workspace-theme="${thema}"><head><style>${grundCss}\n${FONT_CSS}</style></head><body><div data-white-mint="home" data-public-theme="einreise"><main id="public-content"><div class="workspace-shell" data-workspace-theme="${thema}"><div class="workspace-content">${pruefer}<p>Synthetische Testdaten · Keine echte Einreiseauskunft</p>${ergebnis}</div></div></main></div></body></html>`)
      await page.evaluate(async bytes => {
        const beschreibung: FontFaceDescriptors & { sizeAdjust: string } = { weight: '100 900', sizeAdjust: '107%' }
        const face = new FontFace('DReferenz', new Uint8Array(bytes), beschreibung)
        await face.load(); document.fonts.add(face)
      }, [...Buffer.from(FONT, 'base64')])
      // Nur den ausblendenden Browser-Scrollbalken stabilisieren, keine Inhalte.
      const bildOptionen = { fullPage: true, animations: 'disabled' as const, style: '*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}' }
      const vorher = await page.screenshot(bildOptionen)
      await page.addStyleTag({ content: D_CSS.join('\n') })
      const nachher = await page.screenshot(bildOptionen)
      if (process.env.WORKSPACE_PREMIUM_D_EVIDENCE_DIR) {
        mkdirSync(process.env.WORKSPACE_PREMIUM_D_EVIDENCE_DIR, { recursive: true })
        writeFileSync(join(process.env.WORKSPACE_PREMIUM_D_EVIDENCE_DIR, `public-${motor}-${thema}-vorher.png`), vorher)
        writeFileSync(join(process.env.WORKSPACE_PREMIUM_D_EVIDENCE_DIR, `public-${motor}-${thema}-nachher.png`), nachher)
      }
      assert.ok(nachher.equals(vorher), `öffentliche Kontrolle ${motor}/${thema}: D verändert keine Pixel`)
    } finally { await page.close() }
  }
})

for (const motor of MOTOREN) for (const thema of ['light', 'dark']) {
  test(`D eigene Punkte: Abbrechen und Entfernen behalten einen sinnvollen Fokus ${motor}/${thema}`, { timeout: 60_000 }, async () => {
    const { page, context, fehler } = await oeffnen(motor, 375, thema)
    try {
      await bereich(page, 'eigene-vorbereitung')
      const zeile = (id: string) => page.locator(`li[data-readiness-status][data-personal-client-ref="${id}"]`)
      const mitte = zeile('d-punkt-1')
      await mitte.getByRole('button', { name: 'Entfernen', exact: true }).click()
      const abbrechen = mitte.getByRole('button', { name: 'Abbrechen', exact: true })
      assert.equal(await abbrechen.evaluate(el => document.activeElement === el), true, 'Bestätigung beginnt bei der sicheren Abbruchaktion')
      await fokusImSichtbereich(abbrechen)
      await abbrechen.click()
      assert.equal(await mitte.getByRole('button', { name: 'Entfernen', exact: true }).evaluate(el => document.activeElement === el), true, 'Pointer-Abbruch kehrt zum Auslöser zurück')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Enter')
      assert.equal(await mitte.getByRole('button', { name: 'Entfernen', exact: true }).evaluate(el => document.activeElement === el), true, 'Tastatur-Abbruch kehrt zum Auslöser zurück')

      await mitte.getByRole('button', { name: 'Entfernen', exact: true }).click()
      const suche = page.locator('[data-personal-preparation-search]')
      await suche.fill('Synthetischer Begriff ohne Treffer')
      await mitte.waitFor({ state: 'detached' })
      await suche.fill('')
      await mitte.waitFor()
      assert.equal(await suche.evaluate(el => document.activeElement === el), true, 'wieder eingeblendete Bestätigung holt den Fokus nicht aus der Suche')
      const filter = page.locator('.wdp-filters')
      await filter.getByRole('button', { name: 'Offen', exact: true }).click()
      await mitte.waitFor({ state: 'detached' })
      const alle = filter.getByRole('button', { name: 'Alle', exact: true })
      await alle.click()
      await mitte.waitFor()
      assert.equal(await alle.evaluate(el => document.activeElement === el), true, 'wieder eingeblendete Bestätigung holt den Fokus nicht vom Filter')
      await mitte.getByRole('button', { name: 'Abbrechen', exact: true }).click()

      for (const [id, nachbar] of [['d-punkt-1', 'd-punkt-2'], ['d-punkt-3', 'd-punkt-2'], ['d-punkt-0', 'd-punkt-2'], ['d-punkt-2', null]] as const) {
        const bestand = zeile(id)
        await bestand.getByRole('button', { name: 'Entfernen', exact: true }).click()
        await fokusImSichtbereich(bestand.getByRole('button', { name: 'Abbrechen', exact: true }))
        await bestand.getByRole('button', { name: 'Endgültig entfernen', exact: true }).click()
        await bestand.waitFor({ state: 'detached' })
        const ziel = nachbar
          ? zeile(nachbar).getByRole('button', { name: 'Titel bearbeiten', exact: true })
          : page.locator('[data-personal-preparation-create] input')
        assert.equal(await ziel.evaluate(el => document.activeElement === el), true, `${id}: nächster, vorheriger oder neuer Punkt statt BODY`)
        await fokusImSichtbereich(ziel)
      }
      assert.deepEqual(fehler, [])
    } finally { await context.close() }
  })
}

for (const motor of MOTOREN) for (const thema of ['light', 'dark']) {
  test(`D Statusfilter bei 200 %: Fokus bleibt nach Listenwechsel sichtbar ${motor}/${thema}`, async () => {
    const { page, context } = await oeffnen(motor, 375, thema)
    try {
      const eigener = await bereich(page, 'eigene-vorbereitung')
      const zeile = eigener.locator('li[data-personal-client-ref="d-punkt-0"]')
      const entfernen = zeile.getByRole('button', { name: 'Entfernen', exact: true })
      const abbrechen = zeile.getByRole('button', { name: 'Abbrechen', exact: true })
      const suche = eigener.locator('[data-personal-preparation-search]')
      const filter = eigener.getByRole('group', { name: 'Eigene Punkte filtern' })
      // Chromium gibt den ResizeObserver-Fehler am Fenster aus, auch wenn
      // Playwright kein pageerror erhält. Die native Zustellung bleibt aktiv.
      const fensterfehler = await page.evaluateHandle(() => {
        const meldungen: string[] = []
        window.addEventListener('error', event => meldungen.push(event.message))
        return meldungen
      })

      // Derselbe Nachlauf wie in Work. Vor der Messung keine Aktion ausführen,
      // die das Ziel ins Fenster scrollt oder ihm nachträglich den Fokus gibt.
      async function bleibtBedienbar(ziel: Locator) {
        const stand = await ziel.evaluate(async el => {
          await new Promise(resolve => setTimeout(resolve, 1_000))
          const r = el.getBoundingClientRect(), x = r.left + r.width / 2
          return {
            aktiv: document.activeElement === el, top: r.top, bottom: r.bottom, hoehe: innerHeight,
            oben: el.contains(document.elementFromPoint(x, r.top + 3)),
            unten: el.contains(document.elementFromPoint(x, r.bottom - 3)),
          }
        })
        assert.ok(stand.aktiv && stand.top >= 0 && stand.bottom <= stand.hoehe && stand.oben && stand.unten,
          `Nach dem Bedienschritt muss das Ziel aktiv und unverdeckt sein: ${JSON.stringify(stand)}`)
      }

      await doppelteSchrift(page, 'html')
      await entfernen.click()
      await suche.click()
      await suche.fill('ZZZKEINTREFFER')
      await zeile.waitFor({ state: 'detached' })
      await suche.fill('')
      await abbrechen.waitFor()
      await bleibtBedienbar(suche)
      for (const wert of ['Erledigt', 'Alle']) {
        const knopf = filter.getByRole('button', { name: wert, exact: true })
        await knopf.click()
        await zeile.waitFor({ state: wert === 'Alle' ? 'visible' : 'detached' })
        assert.equal(await knopf.getAttribute('aria-pressed'), 'true')
        await bleibtBedienbar(knopf)
      }
      await abbrechen.click()
      await bleibtBedienbar(entfernen)
      await entfernen.click()
      await bleibtBedienbar(abbrechen)

      // DOM-Aktivierung ohne nativen Fokuswechsel. So ist der im Mac-Bericht
      // relevante Vertrag auch auf Engines prüfbar, die Buttons beim Klick fokussieren.
      // Der echte Pointerpfad steht separat darüber.
      await suche.click()
      const erledigt = filter.getByRole('button', { name: 'Erledigt', exact: true })
      await erledigt.evaluate(el => (el as HTMLButtonElement).click())
      await zeile.waitFor({ state: 'detached' })
      await bleibtBedienbar(erledigt)
      assert.deepEqual(await fensterfehler.jsonValue(), [])
    } finally { await context.close() }
  })
}

for (const motor of MOTOREN) {
  test(`D Reisendendokumente: gewählter Wert bleibt bei 320 px und 200 % vollständig lesbar ${motor}`, { timeout: 60_000 }, async () => {
    for (const thema of ['light', 'dark']) {
      const { page, context } = await oeffnen(motor, 320, thema)
      try {
        await bereich(page, 'reisende-dokumente')
        const person = page.locator('[data-preparation-traveller="traveller:1"]')
        await person.locator('summary').click()
        const laender = person.getByRole('combobox', { name: 'Staatsbürgerschaft 2', exact: true })
        // Nur Testdaten setzen. Randklick und native Tastaturbedienung haben getrennte Nachweise.
        await laender.selectOption('HR')
        await doppelteSchrift(page, 'html')
        for (const code of ['HR', 'VC']) {
          await laender.selectOption(code)
          const messungen = await person.locator('select').evaluateAll(felder => felder.map(el => {
            const feld = el as HTMLSelectElement
            const wert = feld.selectedOptions[0]!.text
            const label = feld.parentElement?.querySelector<HTMLElement>('.wdp-select-value')
            const rahmen = feld.getBoundingClientRect()
            if (!label || !label.getClientRects().length) {
              const s = getComputedStyle(feld)
              const ctx = document.createElement('canvas').getContext('2d')!
              ctx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
              return { wert, lesbar: ctx.measureText(wert).width <= feld.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) }
            }
            const range = document.createRange()
            range.selectNodeContents(label)
            const zeilen = [...range.getClientRects()]
            return {
              wert, lesbar: label.textContent === wert && zeilen.length > 0 && zeilen.every(r =>
                r.left >= rahmen.left && r.right <= rahmen.right - 30 && r.top >= rahmen.top && r.bottom <= rahmen.bottom),
            }
          }))
          assert.ok(messungen.some(({ wert }) => wert.includes(code === 'HR' ? 'Kroatien' : 'Grenadinen')))
          assert.deepEqual(messungen.filter(({ lesbar }) => !lesbar), [], `${motor}/${thema}: aktuelle native Werte vollständig in der Feldbox`)
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0)
        }
      } finally { await context.close() }
    }
  })
}

for (const motor of MOTOREN) for (const thema of ['light', 'dark']) {
  test(`D eingebettete Einreise: Tab zu Pass 3 am unteren Fensterrand ${motor}/${thema}`, { timeout: 60_000 }, async () => {
    const trip = reise()
    trip.stages[0]!.countryCode = 'AT'
    trip.stages[2]!.countryCode = 'AT'
    const { page, context } = await oeffnen(motor, 1280, thema, 'einreise', trip)
    try {
      const dritterPass = page.getByRole('button', { name: 'Pass Deutschland entfernen' })
      const zielland = page.getByRole('button', { name: 'Anderes Land', exact: true })
      await zielland.click()
      await page.keyboard.press('Escape')
      await page.getByRole('dialog', { name: 'Anderes Land' }).waitFor({ state: 'hidden' })
      const weg: string[] = []
      for (let schritt = 0; schritt < 12; schritt++) {
        await page.keyboard.press('Tab')
        const name = await page.evaluate(async () => {
          await new Promise(resolve => setTimeout(resolve, 1_000))
          return document.activeElement?.id || document.activeElement?.textContent?.trim() || ''
        })
        weg.push(name)
        if (await dritterPass.evaluate(el => document.activeElement === el)) break
      }
      const stand = await dritterPass.evaluate(el => {
        const r = el.getBoundingClientRect(), x = r.left + r.width / 2
        const stil = getComputedStyle(el)
        return {
          aktiv: document.activeElement === el, oben: r.top, unten: r.bottom, hoehe: innerHeight,
          rand: parseFloat(stil.outlineWidth) + parseFloat(stil.outlineOffset),
          kanteOben: el.contains(document.elementFromPoint(x, r.top + 1)),
          kanteUnten: el.contains(document.elementFromPoint(x, r.bottom - 1)),
        }
      })
      assert.ok(stand.aktiv && stand.rand > 0 && stand.oben >= stand.rand && stand.unten + stand.rand <= stand.hoehe &&
        stand.kanteOben && stand.kanteUnten, JSON.stringify({ weg, stand }))
    } finally { await context.close() }
  })
}

for (const motor of MOTOREN) {
  test(`D Länderauswahl: Bedienung am Feldrand, 44 px und 200 % ${motor}`, { timeout: 90_000 }, async () => {
    for (const thema of ['light', 'dark']) for (const breite of [320, 1280]) {
      const { page, context, fehler, api } = await oeffnen(motor, breite, thema)
      try {
        for (const modus of ['vorbereitung', 'einreise']) {
          if (modus === 'vorbereitung') {
            await bereich(page, 'reisende-dokumente')
            await page.locator('[data-preparation-traveller="traveller:1"] summary').click()
          } else {
            await page.goto(`${origin}${TRIP_URL}?ansicht=einreise`)
            await page.getByRole('heading', { name: 'Einreise und Visum prüfen', exact: true }).waitFor()
          }
          if (breite === 320) await doppelteSchrift(page)
          if (modus === 'einreise') {
            const trigger = page.getByRole('button', { name: 'Anderes Land', exact: true })
            for (const land of ['Portugal', 'Spanien']) {
              await trigger.scrollIntoViewIfNeeded()
              const box = await trigger.boundingBox()
              assert.ok(box && box.width >= 44 && box.height >= 44)
              await trigger.click({ position: { x: box.width / 2, y: land === 'Portugal' ? 3 : box.height - 3 } })
              const suche = page.getByRole('combobox', { name: 'Zielland suchen' })
              await suche.waitFor()
              assert.equal(await suche.evaluate(el => document.activeElement === el), true)
              await page.keyboard.type(land)
              await page.keyboard.press('Enter')
              await page.getByRole('button', { name: land, exact: true, pressed: true }).waitFor()
            }
            continue
          }
          const felder = page.locator('[data-preparation-traveller="traveller:1"] select[aria-labelledby]')
          for (let i = 0; i < await felder.count(); i++) {
            const feld = felder.nth(i)
            const groesse = await feld.boundingBox()
            assert.ok(groesse && groesse.width >= 44 && groesse.height >= 44, `${modus}: tatsächliches Länderziel mindestens 44 × 44 px`)
          }
          const feld = felder.first()
          for (const unten of [false, true]) {
            const vorher = await feld.inputValue()
            await feld.scrollIntoViewIfNeeded()
            const groesse = await feld.boundingBox()
            assert.ok(groesse)
            await feld.click({ position: { x: groesse.width / 2, y: unten ? groesse.height - 3 : 3 } })
            await page.keyboard.press('ArrowDown')
            await page.keyboard.press('Enter')
            assert.notEqual(await feld.inputValue(), vorher, 'Randklick und native Tastaturauswahl ändern den tatsächlichen Wert')
            assert.equal(await feld.evaluate(el => document.activeElement === el), true, 'Fokus bleibt am nativen Select')
          }
        }
        assert.equal(api.some(path => path.includes('/readiness/')), false, 'Länderwahl löst keine Prüfung aus')
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
  })
}

for (const motor of MOTOREN) {
  test(`D eigener Punkt: verspäteter Erfolg und Fehler lassen den inzwischen gewählten Fokus stehen ${motor}`, { timeout: 90_000 }, async () => {
    for (const thema of ['light', 'dark']) for (const ergebnis of ['error', 'confirmed']) {
      const page = await browser[motor]!.newPage({ viewport: { width: 375, height: 900 } })
      const fehler: string[] = []
      page.on('pageerror', e => fehler.push(e.message))
      page.setDefaultTimeout(8_000)
      await page.route('**/*', route => route.abort())
      try {
        // Vorhandene echte Komponente + Lifecycle; nur die ausdrücklich
        // synthetische Auftragsantwort wird kontrolliert. Kein Dev-DB-Beleg.
        const start = reise()
        const html = dokument(fokusCss, `window.__START__=${JSON.stringify({ seam: 'account', reise: start, kanonisch: start })};${fokusJs}`)
          .replace('<div id="root"></div>', `<div class="workspace-shell" data-workspace-theme="${thema}"><div class="workspace-content"><div data-workspace-premium-d="vorbereitung"><div class="wdp-root" data-preparation-premium><div id="root"></div></div></div></div></div>`)
        await page.setContent(html)
        await page.waitForFunction(() => (window as unknown as FokusProbeFenster).__PERSONAL__)
        const zeile = page.locator('li[data-readiness-status][data-personal-client-ref="d-punkt-1"]')
        await zeile.getByRole('button', { name: 'Entfernen', exact: true }).click()
        await zeile.getByRole('button', { name: 'Endgültig entfernen', exact: true }).click()
        await page.waitForFunction(() => (window as unknown as FokusProbeFenster).__PERSONAL__.entfernen.length === 1)
        assert.equal(await zeile.getAttribute('data-personal-phase'), 'pending')
        assert.equal(await page.locator('[data-personal-client-ref="d-punkt-2"]').getByRole('button', { name: 'Titel bearbeiten', exact: true }).evaluate(el => document.activeElement === el), true)
        const anderesFeld = page.locator('[data-personal-preparation-create] input')
        await anderesFeld.click()
        await anderesFeld.fill('Synthetischer weiterer Entwurf')
        if (ergebnis === 'error') {
          await page.evaluate(() => (window as unknown as FokusProbeFenster).__PERSONAL__.schreibenFreigeben('Synthetischer Fehler beim Entfernen.'))
          await page.locator('li[data-personal-client-ref="d-punkt-1"][data-personal-phase="error"]').waitFor()
          assert.ok(await zeile.isVisible(), 'fehlgeschlagener Auftrag entfernt den Punkt nicht')
          assert.match(await zeile.innerText(), /Synthetischer Fehler beim Entfernen/)
          assert.equal(await page.evaluate(() => (window as unknown as FokusProbeFenster).__PERSONAL__.lesen), 0)
        } else {
          await page.evaluate(() => (window as unknown as FokusProbeFenster).__PERSONAL__.schreibenFreigeben(null))
          await page.waitForFunction(() => (window as unknown as FokusProbeFenster).__PERSONAL__.lesen === 1)
          await page.evaluate(trip => {
            const probe = (window as unknown as FokusProbeFenster).__PERSONAL__
            probe.lesenFreigeben({ art: 'props' })
            probe.kanonischSetzen(trip)
            probe.reiseSetzen(trip)
          }, { ...start, readinessItems: start.readinessItems!.filter(item => item.clientRef !== 'd-punkt-1') })
          await zeile.waitFor({ state: 'detached' })
          await page.locator('[data-personal-client-ref="d-punkt-1"][data-personal-phase="confirmed"]').waitFor()
        }
        assert.equal(await anderesFeld.evaluate(el => document.activeElement === el), true, 'späte Antwort holt den Benutzerfokus nicht zurück')
        assert.equal(await anderesFeld.inputValue(), 'Synthetischer weiterer Entwurf')
        assert.equal(await page.evaluate(() => (window as unknown as FokusProbeFenster).__PERSONAL__.entfernen.length), 1, 'genau ein Entfernen-Auftrag')
        assert.deepEqual(fehler, [])
      } finally { await page.close() }
    }
  })

  test(`D synthetische gemischte Einreiseanzeige: strengere Angabe, Quellen, 320 px/200 % ${motor}`, { timeout: 60_000 }, async () => {
    for (const thema of ['light', 'dark']) {
      const { page, context, fehler } = await oeffnen(motor, 320, thema, 'einreise')
      try {
        // Ausschliesslich eine gekennzeichnete SSR-Komponentenprobe im echten
        // Workspace-CSS. Keine API-Antwort und keine amtliche Auskunft ersetzt.
        await page.locator(ROOT).evaluate((root, markup) => {
          root.innerHTML = `<p>Synthetische Testdaten · Keine echte Einreiseauskunft</p>${markup}`
        }, amtlicheProbe())
        const details = page.locator('[data-einreise-je-person]')
        assert.equal(await details.evaluate(el => (el as HTMLDetailsElement).open), true)
        const streng = page.locator('[data-einreise-person-ampel="orange"]')
        assert.equal(await streng.count(), 1)
        assert.match(await streng.innerText(), /Visum\/ETA nötig/)
        assert.ok(await streng.locator('a[href="https://example.test/quelle"]').isVisible(), 'Quelle der strengeren Angabe sichtbar')
        await geometrie(page, `${motor}-${thema}-320-synthetisches-ergebnis`)
        await doppelteSchrift(page)
        await geometrie(page, `${motor}-${thema}-320-synthetisches-ergebnis-200`)
        await details.locator(':scope > summary').click()
        assert.equal(await details.evaluate(el => (el as HTMLDetailsElement).open), false)
        await page.keyboard.press('Enter')
        assert.equal(await details.evaluate(el => (el as HTMLDetailsElement).open), true)
        await page.keyboard.press('Tab')
        assert.equal(await details.locator('a[href]').first().evaluate(el => document.activeElement === el), true, 'native Ergebnisdetails: nächstes Quellenziel')
        await page.keyboard.press('Shift+Tab')
        assert.equal(await details.locator(':scope > summary').evaluate(el => document.activeElement === el), true)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
  })

  test(`D natürliche Tastaturwege und Pointer→Tab mit nativer Kontrolle ${motor}`, { timeout: 90_000 }, async () => {
    for (const thema of ['light', 'dark']) {
      const { page, context, fehler } = await oeffnen(motor, 375, thema)
      try {
        const kontrolle = await context.newPage()
        try {
          await kontrolle.setContent('<input aria-label="Anfang"><select aria-label="Auswahl"><option>A</option></select><button>Knopf</button><a href="#ende">Link</a><input id="ende" aria-label="Ende">')
          await kontrolle.getByRole('textbox', { name: 'Anfang' }).click()
          for (const rolle of ['combobox', 'button', 'link'] as const) {
            await kontrolle.keyboard.press('Tab')
            assert.equal(await kontrolle.getByRole(rolle).evaluate(el => document.activeElement === el), true, `native Kontrolle ${motor}: ${rolle}`)
          }
        } finally { await kontrolle.close() }
        const tickets = page.locator('[data-preparation-section="tickets-buchungen"]')
        const naechstes = page.locator('[data-preparation-section="eigene-vorbereitung"] > summary')
        for (const ziel of ['.wdp-heading-title', '.wdp-heading-hint', 'svg']) {
          await bereich(page, 'tickets-buchungen')
          const pointerZiel = tickets.locator(`:scope > summary ${ziel}`)
          await pointerZiel.scrollIntoViewIfNeeded()
          const box = await pointerZiel.boundingBox()
          assert.ok(box)
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
          assert.equal(await tickets.evaluate(el => (el as HTMLDetailsElement).open), false)
          await page.keyboard.press('Tab')
          assert.equal(await naechstes.evaluate(el => document.activeElement === el), true, `Pointer ${ziel} → nächster Bereich`)
          await page.keyboard.press('Shift+Tab')
          assert.equal(await tickets.locator(':scope > summary').evaluate(el => document.activeElement === el), true)
          await page.keyboard.press('Enter')
          assert.equal(await tickets.evaluate(el => (el as HTMLDetailsElement).open), true)
          await page.keyboard.press('Space')
          assert.equal(await tickets.evaluate(el => (el as HTMLDetailsElement).open), false)
        }
        await bereich(page, 'reisende-dokumente')
        const editor = page.locator('[data-preparation-traveller="traveller:1"] details')
        const summary = editor.locator(':scope > summary')
        await summary.click()
        await page.keyboard.press('Tab')
        assert.equal(await editor.locator('form').evaluate(el => el.contains(document.activeElement)), true)
        await page.keyboard.press('Shift+Tab')
        assert.equal(await summary.evaluate(el => document.activeElement === el), true)
        await summary.click()
        await page.keyboard.press('Tab')
        assert.equal(await editor.evaluate(el => el.contains(document.activeElement)), false, 'geschlossener Reisendeneditor hält den Tab-Fokus nicht fest')
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
  })
}
