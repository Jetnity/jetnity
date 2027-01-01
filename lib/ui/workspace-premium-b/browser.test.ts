import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { runInNewContext } from 'node:vm'

import type { Plugin } from 'esbuild'
import { chromium, webkit, type Browser, type Page } from 'playwright'

import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { referenzReise, transferPunkt, unklareVerbindungReise, wiederholteEtappenReise, wiederholterNameReise } from '@/lib/trips/ux-u1c-route-design-alignment-1/fixture'
import type { Trip } from '@/types/trips'

/**
 * Echte Gast-Komponenten, synthetische Reisen und ausschliesslich lokale Antworten.
 * Keine Kontositzung, kein Live-/Preview-Nachweis. WebKit ist eine zusätzliche lokale
 * Prüfung (WORKSPACE_PREMIUM_B_WEBKIT=1), kein Ersatz für ein echtes Safari-Gerät.
 * WORKSPACE_PREMIUM_B_BUILD_CSS=1 prüft nach `next build` die tatsächlich gebündelte
 * CSS-Reihenfolge der Reiseseite anstelle der expliziten CSS-Liste des Harness.
 */
const REISE = '/reisen/trip-white-mint'
const SPEICHER = 'jetnity:reise:v3'
const UEBERSICHT = '[data-workspace-overview="integrated"]'
const PLAN = '[data-workspace-plan-layout="premium-b"]'
const SCHRIFT = [...readFileSync('node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf')]
const browserNamen = process.env.WORKSPACE_PREMIUM_B_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const

function kostenReise() {
  const reise = referenzReise()
  reise.budgetAmount = 1_000_000
  reise.days[1]!.items = [
    n12Punkt({ id: 'stay-booked', kind: 'stay', title: 'Gespeicherte Unterkunft', dayId: 'day-2', stageId: 'stage-bkk', priceAmount: 123_456.78, priceCurrency: 'CHF', bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: reise.updatedAt }),
    n12Punkt({ id: 'stay-selected', kind: 'stay', title: 'Ausgewählte Unterkunft', dayId: 'day-2', stageId: 'stage-bkk', priceAmount: 1_234_567.89, priceCurrency: 'CHF', position: 2 }),
    n12Punkt({ id: 'activity-jpy', kind: 'activity', title: 'Ausgewählte Aktivität', dayId: 'day-2', stageId: 'stage-bkk', priceAmount: 11_234_566.99, priceCurrency: 'JPY', position: 3 }),
  ]
  return reise
}

async function cssLesen() {
  if (process.env.WORKSPACE_PREMIUM_B_BUILD_CSS !== '1') return projektCss()
  const scope = { __RSC_MANIFEST: {} as Record<string, { entryCSSFiles: Record<string, { path: string }[]> }> }
  runInNewContext(readFileSync('.next/server/app/(public)/reisen/[tripId]/page_client-reference-manifest.js', 'utf8'), scope)
  const manifest = scope.__RSC_MANIFEST['/(public)/reisen/[tripId]/page']!
  const dateien = manifest.entryCSSFiles['[project]/app/(public)/reisen/[tripId]/page']!
  assert.ok(dateien.length > 0, 'Reiseseite im Build-Manifest vorhanden')
  const css = dateien.map(({ path }) => readFileSync(join('.next', path), 'utf8')).join('\n')
  assert.ok(css.includes('premium-b'), 'PR-B-Stil muss im echten Build enthalten sein')
  return css
}

let server: Server
let origin: string
let fotoHtml: string
const browser: Partial<Record<'chromium' | 'webkit', Browser>> = {}

// Nur im zweiten Testbundle erhält Stadtbild die Freigabe für die lokale
// Bildprobe. Alle anderen Importe und das reguläre Bundle behalten den HOLD.
const bildnachweisProbe: Plugin = {
  name: 'bildnachweis-probe',
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/privacy\/privacybee-cmp\/dienste$/ }, ({ importer }) => {
      if (importer === join(process.cwd(), 'components/trips/organisieren/Stadtbild.tsx')) {
        return { path: 'stadtbild', namespace: 'bildnachweis-probe' }
      }
    })
    build.onLoad({ filter: /^stadtbild$/, namespace: 'bildnachweis-probe' }, () => ({
      contents: "export const ohneServerfreigabe = dienst => dienst !== 'unsplash'",
    }))
  },
}

before(async () => {
  const [css, js, fotoJs] = await Promise.all([
    cssLesen(), bundeln(false), bundeln(false, undefined, [bildnachweisProbe]),
  ])
  // Die feste Schriftpräferenz steht vor dem Mount fest. Ein später Fontswap
  // erzeugt auch im unveränderten PR-A-Kopf einen ResizeObserver-Zyklus und
  // misst kurzzeitig den defekten Systemfont dieses Runners statt der Matrix.
  const mitSchrift = (bundle: string) => `var __name=(target)=>target;void(async()=>{
    const schrift=new FontFace('PremiumReferenz',new Uint8Array(${JSON.stringify(SCHRIFT)}),{weight:'100 900',sizeAdjust:'107%'});
    await schrift.load();document.fonts.add(schrift);
    const prozent=Number(localStorage.getItem('jetnity:test:pr-b-schrift'))===200?200:100;
    const stil=document.createElement('style');
    stil.textContent='*{font-family:PremiumReferenz,sans-serif !important}html{font-size:'+prozent+'% !important}';
    document.head.appendChild(stil);
    ${bundle}
  })();`
  const html = dokument(css, mitSchrift(js))
  fotoHtml = dokument(css, mitSchrift(fotoJs))
  server = createServer((req, res) => {
    const pfad = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    if (pfad.startsWith('/api/')) {
      res.writeHead(503, { 'content-type': 'application/json' })
      res.end('{}')
    } else if (/^\/(images|brand)\//.test(pfad)) {
      try { res.end(readFileSync(join(process.cwd(), 'public', pfad))) }
      catch { res.writeHead(404); res.end() }
    } else {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(html)
    }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  for (const name of browserNamen) {
    if (name === 'webkit') browser[name] = await webkit.launch()
    else {
      const args = ['--no-sandbox', '--disable-dev-shm-usage']
      try { browser[name] = await chromium.launch({ args }) }
      catch (fehler) {
        if (!(fehler instanceof Error) || !fehler.message.includes("Executable doesn't exist")) throw fehler
        // Wie die bestehenden Workspace-Tests: CI kann das installierte Chrome
        // nutzen, wenn kein separat geladener Playwright-Chromium vorhanden ist.
        browser[name] = await chromium.launch({ channel: 'chrome', args })
      }
    }
  }
}, { timeout: 60_000 })

after(async () => {
  for (const instanz of Object.values(browser)) await instanz?.close()
  if (server) await new Promise<void>(resolve => server.close(() => resolve()))
})

async function schriftPruefen(page: Page, prozent = 100) {
  // Buffer statt data:-URL; dieselbe lokale Schrift auch ohne Systemfont.
  // Ein Ladefehler oder leere Textrechtecke dürfen kein scheinbares PASS sein.
  const geladen = await page.evaluate(prozent => {
    const titel = document.querySelector('.workspace-content h1, .workspace-content h2, .workspace-content h3')
    if (!titel) return false
    const range = document.createRange()
    range.selectNodeContents(titel)
    return document.fonts.check('16px PremiumReferenz') && range.getBoundingClientRect().width > 0
      && parseFloat(getComputedStyle(document.documentElement).fontSize) === 16 * prozent / 100
  }, prozent)
  assert.equal(geladen, true, 'Referenzschrift und tatsächliche Textrechtecke vorhanden')
}

async function oeffnen(name: typeof browserNamen[number], reise: Trip, breite = 375, thema = 'light', prozent = 100, ansicht = 'uebersicht', bildprobe = false) {
  const context = await browser[name]!.newContext({ viewport: { width: breite, height: 900 }, deviceScaleFactor: 1, hasTouch: true, locale: 'de-CH' })
  const fremd: string[] = []
  const fehler: string[] = []
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    fremd.push(route.request().url())
    return route.abort()
  })
  await context.addInitScript(({ trip, thema, key, prozent }) => {
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    localStorage.setItem('jetnity:test:pr-b-schrift', String(prozent))
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
  }, { trip: { ...reise, id: 'trip-white-mint', clientRef: 'trip-white-mint' }, thema, key: SPEICHER, prozent })
  const page = await context.newPage()
  const bildanfragen: string[] = []
  context.on('request', request => {
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/travel-images')) bildanfragen.push(url.pathname + url.search)
  })
  page.on('pageerror', error => fehler.push(error.message))
  const url = `${origin}${REISE}?ansicht=${ansicht}`
  if (bildprobe) await page.route(url, route => route.fulfill({ contentType: 'text/html', body: fotoHtml }))
  await page.goto(url)
  await page.locator(ansicht === 'plan' ? PLAN : UEBERSICHT).waitFor()
  await schriftPruefen(page, prozent)
  return { context, page, fremd, fehler, bildanfragen }
}

const fotoAntwort = { photo: {
  quelle: 'unsplash', src: 'https://images.unsplash.com/pr-b-test', srcKlein: 'https://images.unsplash.com/pr-b-test',
  alt: 'Synthetisches Prüfbild', fotograf: 'Lokale Bildprüfung', fotografUrl: 'https://unsplash.com/@test',
  fotoUrl: 'https://unsplash.com/photos/test', plattformUrl: 'https://unsplash.com', lizenzUrl: 'https://unsplash.com/license',
} }

async function bildansichtSichern(page: Page, name: string) {
  const ordner = process.env.WORKSPACE_PREMIUM_B_EVIDENCE_DIR
  if (!ordner) return
  mkdirSync(ordner, { recursive: true })
  await page.screenshot({ path: join(ordner, name + '.png'), fullPage: true })
}

async function reflow(page: Page, selector: string) {
  return page.locator(selector).evaluate(wurzel => {
    const fehler: string[] = []
    const kurz = (el: Element) => `${el.tagName} ${(el.textContent ?? '').trim().slice(0, 50)}`
    for (const el of wurzel.querySelectorAll<HTMLElement>('*')) {
      if (el.closest('svg,.leaflet-container,.sr-only,[hidden],[inert],[data-plan-tag-streifen]')) continue
      let verdeckt = false
      for (let vorfahr: Element | null = el.parentElement; vorfahr && vorfahr !== wurzel; vorfahr = vorfahr.parentElement) {
        if (vorfahr.matches('details:not([open])') && !vorfahr.querySelector(':scope > summary')?.contains(el)) verdeckt = true
      }
      if (verdeckt) continue
      const r = el.getBoundingClientRect()
      const stil = getComputedStyle(el)
      if (!r.width || !r.height || stil.visibility === 'hidden') continue
      if (r.left < -.5 || r.right > innerWidth + .5) fehler.push(`ausserhalb: ${kurz(el)}`)
      if (el.matches('button,summary') && (r.width < 43.5 || r.height < 43.5)) fehler.push(`Ziel ${Math.round(r.width)}×${Math.round(r.height)}: ${kurz(el)}`)
      for (const kind of el.childNodes) {
        if (kind.nodeType !== Node.TEXT_NODE || !kind.textContent?.trim()) continue
        const range = document.createRange()
        range.selectNodeContents(kind)
        for (const text of range.getClientRects()) {
          if (text.left < -.5 || text.right > innerWidth + .5) fehler.push(`Text ausserhalb: ${kurz(el)}`)
          for (let v = el; v && v !== document.body; v = v.parentElement!) {
            const s = getComputedStyle(v)
            const box = v.getBoundingClientRect()
            if (['hidden', 'clip'].includes(s.overflowX) && (text.left < box.left - 1 || text.right > box.right + 1)) fehler.push(`Text abgeschnitten: ${kurz(el)}`)
          }
        }
      }
    }
    return { ueberlauf: document.documentElement.scrollWidth - document.documentElement.clientWidth, fehler: [...new Set(fehler)] }
  })
}

async function reflowPruefen(page: Page, selector: string, kontext: string) {
  const messung = await reflow(page, selector)
  if ((messung.ueberlauf > 1 || messung.fehler.length) && process.env.WORKSPACE_PREMIUM_B_EVIDENCE_DIR) {
    mkdirSync(process.env.WORKSPACE_PREMIUM_B_EVIDENCE_DIR, { recursive: true })
    await page.locator(selector).screenshot({ path: join(process.env.WORKSPACE_PREMIUM_B_EVIDENCE_DIR, `fehler-${kontext.replace(/[^a-z0-9]/gi, '-')}.png`) })
  }
  assert.ok(messung.ueberlauf <= 1, `${kontext}: Seitenüberlauf ${messung.ueberlauf}px`)
  assert.deepEqual(messung.fehler, [], `${kontext}: ${messung.fehler.join('\n')}`)
}

describe('PR B: Übersicht und Reiseplan', { timeout: 300_000 }, () => {
  for (const name of browserNamen) {
    test(`${name}: 320/375/1280, hell/dunkel, 100/200 %; Kosten und Tagesplan bleiben lesbar`, async () => {
      for (const thema of ['light', 'dark']) for (const breite of [320, 375, 1280]) for (const prozent of [100, 200]) {
        const { context, page, fremd, fehler } = await oeffnen(name, kostenReise(), breite, thema, prozent)
        const kontext = `${name} ${breite}px ${thema} ${prozent}%`
        try {
          await reflowPruefen(page, UEBERSICHT, `${kontext} Übersicht`)
          await page.locator('[data-workspace-kosten] details').evaluateAll(els => els.forEach(el => { (el as HTMLDetailsElement).open = true }))
          const betraege = await page.locator('[data-workspace-kosten] [data-preis]:visible').allTextContents()
          assert.deepEqual(betraege, ['CHF 1\u0027358\u0027024.67', 'CHF 123\u0027456.78', 'JPY 11\u0027234\u0027566.99', 'CHF 1\u0027000\u0027000.00', 'CHF 1\u0027358\u0027024.67', 'JPY 11\u0027234\u0027566.99', 'CHF 123\u0027456.78', 'JPY 11\u0027234\u0027566.99', 'CHF 1\u0027234\u0027567.89'])
          await reflowPruefen(page, UEBERSICHT, `${kontext} Kosten offen`)
          await page.getByRole('button', { name: 'Zum Reiseplan' }).click()
          await page.locator('[data-u1c-route-lauf]').first().waitFor()
          await reflowPruefen(page, PLAN, `${kontext} Route`)
          const nav = page.locator('[data-workspace-mode-nav]:visible')
          const karte = nav.getByRole('button', { name: 'Karte', exact: true })
          if (await karte.count()) {
            await karte.click()
            assert.equal(await page.locator(`${PLAN} .et-panel`).isVisible(), false)
            assert.equal(await page.locator('[data-reise-kartenfeld]').isVisible(), true)
            await nav.getByRole('button', { name: 'Reiseplan', exact: true }).click()
          } else {
            // Ohne «Karte» in der Navigation steht sie daneben, oder die Reise hat keinen Ort mit Position.
            const lage = await page.locator('[data-unified-workspace]').getAttribute('data-reise-karte')
            assert.ok(lage === 'neben' || lage === 'ohne', `${kontext}: ${lage}`)
            assert.equal(await page.locator('[data-reise-kartenfeld]').count(), lage === 'neben' ? 1 : 0)
          }
          assert.equal(await page.locator(`${PLAN} .et-panel`).isVisible(), true)
          await page.locator('[data-u1c-lauf="stage-bkk"]').click()
          await reflowPruefen(page, PLAN, `${kontext} Etappendetail`)
          await page.locator('[data-reise-tag]:visible').first().click()
          await reflowPruefen(page, PLAN, `${kontext} Tagesplan`)
          if (process.env.WORKSPACE_PREMIUM_B_EVIDENCE_DIR && prozent === 100 && breite !== 320) {
            mkdirSync(process.env.WORKSPACE_PREMIUM_B_EVIDENCE_DIR, { recursive: true })
            await page.locator(PLAN).screenshot({ path: join(process.env.WORKSPACE_PREMIUM_B_EVIDENCE_DIR, `${name}-tage-${breite}-${thema}.png`) })
          }
          assert.deepEqual(fehler, [], kontext)
          assert.deepEqual(fremd, [], 'Kein externer Anbieterzugriff')
        } finally { await context.close() }
      }
    })

    test(`${name}: wiederholte Etappen und Ortsnamen behalten das konkrete Tagesziel`, async () => {
      for (const trip of [wiederholteEtappenReise(), wiederholterNameReise()]) {
        const { context, page } = await oeffnen(name, trip)
        try {
          const laeufe = page.locator('[data-routenkarten] [data-route-run]')
          assert.equal(await laeufe.count(), trip.stages.length === 2 ? 4 : 3)
          const schluessel = await laeufe.evaluateAll(els => els.map(el => el.getAttribute('data-route-run')))
          assert.equal(new Set(schluessel).size, schluessel.length, 'Jeder Aufenthalt behält seinen Schlüssel')
          await laeufe.nth(2).getByRole('button').click()
          await page.waitForFunction(() => new URL(location.href).searchParams.get('tag') === 'day-5')
          await page.locator('[data-u1b-zur-route]').click()
          assert.equal(await page.locator('[data-u1c-route-lauf]').count(), schluessel.length)
          if (trip.stages.length === 2) {
            const kanten = page.locator('[data-u1c-kante-gesperrt="mehrdeutig"]')
            assert.equal(await kanten.count(), 2)
            assert.equal(await kanten.first().isDisabled(), true)
            assert.match(await kanten.first().innerText(), /mehrfach|Verbindung|Weiterreise/)
          }
        } finally { await context.close() }
      }
    })

    test(`${name}: nur zugeordnete Verkehrsarten, keine Flugannahme bei unklarer Kante`, async () => {
      for (const modus of ['rail', 'bus', 'ferry', 'transfer', 'unknown'] as const) {
        const trip = modus === 'unknown' ? unklareVerbindungReise() : referenzReise()
        if (modus !== 'unknown') {
          trip.stages[1]!.arrivalDate = '2026-11-23'
          trip.days[8]!.items = [transferPunkt({ id: `transport-${modus}`, dayId: 'day-9', stageId: 'stage-kc', mobilityMode: modus })]
        }
        const { context, page } = await oeffnen(name, trip, 375, 'light', 100, 'plan')
        try {
          const kante = page.locator('[data-u1c-kante-id="connection:stage-bkk:stage-kc"]')
          const label = { rail: 'Bahn', bus: 'Bus', ferry: 'Fähre', transfer: 'Transfer', unknown: 'Fähre' }[modus]
          assert.match(await kante.innerText(), new RegExp(label))
          if (modus === 'unknown') assert.equal(await page.locator('.et-journey .lucide-plane').count(), 0)
          assert.equal(await page.locator('.et-journey .lucide-plane').count(), 0, 'Hin-/Rückreise ohne belegten Flug bleibt neutral')
        } finally { await context.close() }
      }
    })

    test(`${name}: Notiz speichern, neu laden und aus der Übersicht wiederfinden`, async () => {
      const { context, page, fremd, fehler } = await oeffnen(name, referenzReise(), 375, 'dark', 100, 'plan')
      try {
        await page.locator('[data-u1c-lauf="stage-bkk"]').click()
        await page.locator('[data-reise-tag]:visible').first().click()
        await page.locator('[data-ablauf-tag][data-gewaehlt] [data-plan-ort]').click()
        await page.locator('[data-ort-anderes]').click()
        await page.locator('[data-rp02-p3-art="activity"]').click()
        const form = page.getByRole('form', { name: 'Neuer Eintrag', exact: true })
        await form.locator('fieldset label').filter({ hasText: /^Notiz$/ }).click()
        await form.getByLabel('Titel', { exact: true }).fill('PR B lokale Testnotiz')
        await form.getByRole('button', { name: 'Speichern', exact: true }).click()
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').days?.some((day: { items: { title: string }[] }) => day.items.some(item => item.title === 'PR B lokale Testnotiz')), SPEICHER)
        await page.goto(`${origin}${REISE}`)
        await page.locator(UEBERSICHT).waitFor()
        await schriftPruefen(page)
        await page.locator('[data-routenkarten] [data-route-run^="stage-bkk:"]').getByRole('button').click()
        await page.locator('[data-reise-tag]:visible').first().click()
        await page.getByText('PR B lokale Testnotiz', { exact: true }).first().waitFor()
        assert.deepEqual(fehler, [])
        assert.deepEqual(fremd, [])
      } finally { await context.close() }
    })

    test(`${name}: Unsplash-HOLD lässt auch mit verfügbarer Bildantwort nur das neutrale Motiv zu`, async () => {
      for (const thema of ['light', 'dark']) {
        const trip = referenzReise()
        trip.stages[0]!.placeId = 'geonames:1609350'
        const { context, page, fremd, fehler, bildanfragen } = await oeffnen(name, trip, 375, thema, 200, 'plan')
        try {
          await context.route('**/api/travel-images?*', route => route.fulfill({ json: fotoAntwort }))
          await page.reload()
          await page.locator(`${PLAN} .et-stage-zeile [data-ortsmotiv]`).first().waitFor()
          await schriftPruefen(page, 200)
          await reflowPruefen(page, PLAN, `${name} ${thema} Unsplash-HOLD`)
          assert.equal(await page.locator('[data-miniatur-foto], img[src*="unsplash.com"], .bildnachweis-knopf').count(), 0)
          await bildansichtSichern(page, `${name}-hold-200-${thema}`)
          assert.deepEqual(bildanfragen, [], 'Keine Bildsuche und keine Verwendungsmeldung')
          assert.deepEqual(fremd, [], 'Auch kein Ladeversuch beim Bildanbieter')
          assert.deepEqual(fehler, [])
        } finally { await context.close() }
      }
    })

    test(`${name}: Fotoausfall bleibt neutral; Bildnachweis ist bei 200 % separat erreichbar`, async () => {
      for (const thema of ['light', 'dark']) {
        const trip = referenzReise()
        trip.stages[0]!.placeId = 'geonames:1609350'
        const { context, page, fremd, fehler, bildanfragen } = await oeffnen(name, trip, 375, thema, 200, 'plan', true)
        try {
          assert.equal(await page.locator(`${PLAN} [data-miniatur-foto]`).count(), 0)
          assert.equal(await page.locator(`${PLAN} .bildnachweis-knopf`).count(), 0)
          // Nur eine lokale synthetische Bildantwort. Die gültige CDN-Adresse wird
          // abgefangen und niemals angefragt; weder Anbieter noch Download-Meldung.
          await context.route('https://images.unsplash.com/pr-b-test*', route => route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="480"><path fill="white" d="M0 0h720v480H0z"/></svg>',
          }))
          await context.route('**/api/travel-images?*', route => route.fulfill({ json: fotoAntwort }))
          await page.reload()
          await page.locator(PLAN).waitFor()
          await schriftPruefen(page, 200)
          const info = page.locator(`${PLAN} .et-stage-zeile .bildnachweis-knopf`).first()
          await info.waitFor()
          const bild = page.locator(`${PLAN} .et-stage-zeile [data-miniatur-foto] img`).first()
          await bild.scrollIntoViewIfNeeded()
          await bild.evaluate(el => (el as HTMLImageElement).decode())
          assert.equal(await bild.getAttribute('src'), fotoAntwort.photo.srcKlein)
          assert.equal(await info.evaluate(el => Boolean(el.parentElement?.closest('button'))), false, 'Nachweis liegt nicht im Etappenknopf')
          await info.focus()
          await page.keyboard.press('Enter')
          const feld = page.getByRole('group', { name: 'Bildnachweis', exact: true }).first()
          await feld.waitFor()
          assert.equal(await feld.getByRole('link').count(), 3, 'Fotograf, Plattform und Lizenz')
          assert.equal(await page.locator(`${PLAN} .et-detail-title`).count(), 0, 'Öffnen darf die Etappe nicht auswählen')
          await reflowPruefen(page, PLAN, `${name} ${thema} Foto-Nachweis`)
          await bildansichtSichern(page, `${name}-bildnachweis-200-${thema}`)
          for (const link of await feld.getByRole('link').all()) {
            await page.keyboard.press('Tab')
            assert.equal(await link.evaluate(el => el === document.activeElement), true, 'Alle Nachweislinks per Tab erreichbar')
            await link.scrollIntoViewIfNeeded()
            assert.equal(await link.evaluate(el => {
              const r = el.getBoundingClientRect()
              return r.top >= 0 && r.bottom <= innerHeight
            }), true, 'Nachweislink ins Bild scrollbar')
          }
          await page.keyboard.press('Escape')
          assert.equal(await info.getAttribute('aria-expanded'), 'false')
          assert.equal(await info.evaluate(el => el === document.activeElement), true, 'Escape gibt den Fokus zurück')
          assert.ok(bildanfragen.some(pfad => pfad.startsWith('/api/travel-images?')), 'Lokale Bildsuche in der Positivprobe')
          assert.equal(bildanfragen.some(pfad => pfad.startsWith('/api/travel-images/verwendet')), false)
          assert.deepEqual(fehler, [])
          assert.deepEqual(fremd, [])
        } finally { await context.close() }
      }
    })
  }
})
