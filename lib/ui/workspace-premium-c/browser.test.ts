import assert from 'node:assert/strict'
import { leistenPruefen } from '@/lib/ui/reise-leisten.browser'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { runInNewContext } from 'node:vm'

import { chromium, webkit, type Browser, type Locator, type Page } from 'playwright'

import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { kontrast, paarePruefen, type Paar } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { referenzReise } from '@/lib/trips/ux-u1c-route-design-alignment-1/fixture'
import type { Trip } from '@/types/trips'

/** Echte Gast-Komponenten, synthetische Reise, nur lokale Antworten. Kein
 * Anbieter-/Konto-/Live-Nachweis. WEBKIT=1 ergänzt den zweiten lokalen Motor;
 * BUILD_CSS=1 prüft nach next build die tatsächliche CSS-Reihenfolge der Seite. */
const ROOT = '[data-workspace-organisieren="premium-c"]'
const REISE = '/reisen/trip-white-mint'
const SPEICHER = 'jetnity:reise:v3'
const KATEGORIEN = [
  ['fluege', 'Flüge', 'flug'], ['unterkunft', 'Unterkunft', 'hotel-1'],
  ['aktivitaeten', 'Aktivitäten', 'aktivitaet'], ['mietwagen', 'Mietwagen', 'auto'],
  ['verbindungen', 'Verbindungen', 'transfer'],
] as const
const MOTOREN = process.env.WORKSPACE_PREMIUM_C_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const
const SCHRIFT = [...readFileSync('node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf')]
const OMIO = {
  date: '2026-12-03', publisher: '8110171', places: [
    { id: '373297', name: 'Zürich', country: 'CH', lat: 47.38, lng: 8.54, weight: 9 },
    { id: '1001', name: 'Bangkok', country: 'TH', lat: 13.75, lng: 100.5, weight: 8 },
    { id: '1002', name: 'Phuket', country: 'TH', lat: 7.88, lng: 98.39, weight: 7 },
  ],
}

function reise(leer = false): Trip {
  const trip = referenzReise()
  trip.title = 'Thailand-Rundreise'
  trip.travellers = 3
  trip.days[1]!.items = leer ? [] : [
    n12Punkt({ id: 'flug', kind: 'flight', title: 'Zürich → Bangkok, gespeicherter Hinflug', dayId: 'day-2', stageId: 'stage-bkk', priceAmount: 1234.56, priceCurrency: 'CHF' }),
    n12Punkt({ id: 'hotel-1', kind: 'stay', title: 'Hotel am Fluss mit langem Namen in Bangkok', dayId: 'day-2', stageId: 'stage-bkk', priceAmount: 1234567.89, priceCurrency: 'CHF', bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: trip.updatedAt }),
    n12Punkt({ id: 'hotel-2', kind: 'stay', title: 'Zweiter Aufenthalt', dayId: 'day-2', stageId: 'stage-bkk', priceAmount: 15800, priceCurrency: 'JPY', position: 2 }),
    n12Punkt({ id: 'hotel-3', kind: 'stay', title: 'Unterkunft ohne gespeicherten Preis', dayId: 'day-2', stageId: 'stage-bkk', position: 3 }),
    n12Punkt({ id: 'hotel-4', kind: 'stay', title: 'Vierter Aufenthalt', dayId: 'day-2', stageId: 'stage-bkk', priceAmount: 0, priceCurrency: 'CHF', position: 4 }),
    n12Punkt({ id: 'aktivitaet', kind: 'activity', title: 'Wat Pho und das historische Tempelviertel', dayId: 'day-2', stageId: 'stage-bkk', priceAmount: 45.25, priceCurrency: 'CHF', position: 5 }),
    n12Punkt({ id: 'auto', kind: 'rental_car', title: 'Mietwagen für Phuket', dayId: 'day-2', stageId: 'stage-hkt', priceAmount: 259.95, priceCurrency: 'CHF', position: 6 }),
    n12Punkt({ id: 'transfer', kind: 'transfer', title: 'Bangkok → Ko Chang', dayId: 'day-2', stageId: 'stage-bkk', mobilityMode: 'bus', position: 7 }),
  ]
  return trip
}

async function cssLesen() {
  if (process.env.WORKSPACE_PREMIUM_C_BUILD_CSS !== '1') return projektCss()
  const scope = { __RSC_MANIFEST: {} as Record<string, { entryCSSFiles: Record<string, { path: string }[]> }> }
  runInNewContext(readFileSync('.next/server/app/(public)/reisen/[tripId]/page_client-reference-manifest.js', 'utf8'), scope)
  const dateien = scope.__RSC_MANIFEST['/(public)/reisen/[tripId]/page']!.entryCSSFiles['[project]/app/(public)/reisen/[tripId]/page']!
  assert.ok(dateien.length > 0, 'Reiseseite im Build-Manifest')
  const css = dateien.map(({ path }) => readFileSync(join('.next', path), 'utf8')).join('\n')
  assert.ok(css.includes('premium-c'), 'C-Stil im echten Next-Build')
  return css
}

let server: Server
let origin: string
const browser: Partial<Record<'chromium' | 'webkit', Browser>> = {}

before(async () => {
  const [css, js] = await Promise.all([cssLesen(), bundeln(false)])
  // Wie PR B: Font und Schriftpräferenz vor React-Mount. Kein später Fontswap
  // und kein Herausfiltern von ResizeObserver-/anderen Browserfehlern.
  const start = `var __name=(target)=>target;void(async()=>{
    const face=new FontFace('PremiumReferenz',new Uint8Array(${JSON.stringify(SCHRIFT)}),{weight:'100 900',sizeAdjust:'107%'});
    await face.load();document.fonts.add(face);
    const prozent=Number(localStorage.getItem('jetnity:test:pr-c-schrift'))===200?200:100;
    const style=document.createElement('style');style.textContent='*{font-family:PremiumReferenz,sans-serif !important}html{font-size:'+prozent+'% !important}';
    document.head.appendChild(style);
    const measured=localStorage.getItem('jetnity:test:pr-c-computed-fonts');
    if(measured){const snapshot=document.createElement('style');snapshot.textContent=measured;document.head.appendChild(snapshot);}
    ${js}
  })();`
  const html = dokument(css, start)
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (url.pathname === '/api/mobility/omio') {
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(OMIO))
    } else if (url.pathname.startsWith('/api/travel-images')) {
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ photo: null, grund: 'kein-foto' }))
    } else if (url.pathname.startsWith('/api/')) {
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
      const args = ['--no-sandbox', '--disable-dev-shm-usage']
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

async function oeffnen(name: typeof MOTOREN[number], breite = 375, thema = 'light', prozent = 100, trip = reise(), kategorie = 'fluege', hasTouch = breite < 701) {
  const context = await browser[name]!.newContext({ viewport: { width: breite, height: 900 }, hasTouch, deviceScaleFactor: 1, locale: 'de-CH' })
  const fremd: string[] = [], fehler: string[] = [], api: string[] = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) { fremd.push(url.href); return route.abort() }
    if (url.pathname.startsWith('/api/')) api.push(url.pathname + url.search)
    return route.continue()
  })
  await context.addInitScript(({ trip, thema, prozent, key }) => {
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    localStorage.setItem('jetnity:test:pr-c-schrift', String(prozent))
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
  }, { trip: { ...trip, id: 'trip-white-mint', clientRef: 'trip-white-mint' }, thema, prozent, key: SPEICHER })
  const page = await context.newPage()
  page.on('pageerror', e => fehler.push(e.message))
  await page.goto(`${origin}${REISE}?ansicht=organisieren&kategorie=${kategorie}`)
  await page.locator(ROOT).waitFor()
  assert.equal(await page.evaluate(prozent => {
    const title = document.querySelector('[data-workspace-modus="organisieren"] h2, [data-workspace-modus="organisieren"] h3')!
    const range = document.createRange(); range.selectNodeContents(title)
    return document.fonts.check('16px PremiumReferenz') && range.getBoundingClientRect().width > 0
      && parseFloat(getComputedStyle(document.documentElement).fontSize) === 16 * prozent / 100
  }, prozent), true, 'Geladene Referenzschrift und messbarer Text')
  return { context, page, fremd, fehler, api }
}

async function ruhig(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
}

async function berechneteSchriftVerdoppeln(page: Page, selector = 'body, body *') {
  // Work-F2: tatsächliche berechnete Schrift und numerische Zeilenhöhe, nicht
  // nur rem. Erst alle Werte lesen, damit vererbte Grössen nicht mehrfach wachsen.
  await page.locator(selector).evaluateAll(elements => {
    const werte = elements.filter((el): el is HTMLElement => el instanceof HTMLElement).map(el => {
      const stil = getComputedStyle(el)
      return { el, schrift: parseFloat(stil.fontSize), zeile: parseFloat(stil.lineHeight) }
    })
    for (const { el, schrift, zeile } of werte) {
      el.style.setProperty('font-size', `${schrift * 2}px`, 'important')
      if (Number.isFinite(zeile)) el.style.setProperty('line-height', `${zeile * 2}px`, 'important')
    }
  })
  await ruhig(page)
}

async function schriftSnapshotVorNeuladen(page: Page) {
  // Der globale Postmount-Schriftwechsel löst im bestehenden WebKit-Kopf einen
  // ResizeObserver-Zyklus aus. Identische gemessene Endwerte vor dem Mount setzen;
  // Fehlerlisten bleiben über den Reload erhalten. Die Mutationssequenz selbst
  // wird damit nicht als fehlerfrei ausgewiesen (siehe C-Handoff).
  const werte = await page.evaluate(() => [...document.querySelectorAll('body, body *')]
    .filter((el): el is HTMLElement => el instanceof HTMLElement).map(el => {
      const pfad: string[] = []
      for (let node: Element | null = el; node && node !== document.documentElement; node = node.parentElement) {
        const gleich = [...node.parentElement!.children].filter(sibling => sibling.tagName === node!.tagName)
        pfad.unshift(`${node.tagName.toLowerCase()}:nth-of-type(${gleich.indexOf(node) + 1})`)
      }
      const stil = getComputedStyle(el), zeile = parseFloat(stil.lineHeight)
      return { selector: pfad.join(' > '), schrift: parseFloat(stil.fontSize) * 2, zeile: Number.isFinite(zeile) ? zeile * 2 : null }
    }))
  const css = werte.map(wert => `${wert.selector}{font-size:${wert.schrift}px!important;${wert.zeile === null ? '' : `line-height:${wert.zeile}px!important;`}}`).join('\n')
  await page.evaluate(css => localStorage.setItem('jetnity:test:pr-c-computed-fonts', css), css)
  await page.reload()
  await page.locator(ROOT).waitFor()
  return werte
}

async function reflow(page: Page, kontext: string) {
  await leistenPruefen(page.locator(ROOT))
  const messung = await page.locator(ROOT).evaluate(root => {
    const fehler: string[] = []
    const kurz = (el: Element) => `${el.tagName} ${(el.textContent ?? '').trim().slice(0, 65)}`
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.closest('svg,.sr-only,[hidden],[inert]')) continue
      let verdeckt = false
      for (let p: Element | null = el.parentElement; p && p !== root; p = p.parentElement) {
        if (p.matches('details:not([open])') && !p.querySelector(':scope > summary')?.contains(el)) verdeckt = true
      }
      if (verdeckt) continue
      const r = el.getBoundingClientRect(), s = getComputedStyle(el)
      // Höchstens 2 px: visuell versteckt, nur für Screenreader.
      if (r.width <= 2 || r.height <= 2 || s.visibility === 'hidden') continue
      // Die Leiste selbst muss in den Viewport passen. leistenPruefen misst die einzelnen Ziele nach dem Scrollen.
      const leiste = el.parentElement?.closest('.trip-chips,.trip-segments')
      const scrollt = leiste && getComputedStyle(leiste).overflowX === 'auto' && leiste.scrollWidth > leiste.clientWidth
      if (!scrollt && (r.left < -.5 || r.right > innerWidth + .5)) fehler.push(`ausserhalb: ${kurz(el)}`)
      if (el.matches('button,summary,a[href],input:not([type=hidden]),select,textarea')) {
        // Die ganze zugeordnete Label-Fläche schaltet Checkboxen/Radios.
        const label = el instanceof HTMLInputElement && ['checkbox', 'radio'].includes(el.type) ? el.labels?.[0] : null
        const ziel = (label ?? el).getBoundingClientRect()
        if (ziel.width < 43.99 || ziel.height < 43.99) fehler.push(`Ziel ${ziel.width.toFixed(2)}×${ziel.height.toFixed(2)}: ${kurz(label ?? el)}`)
      }
      if (el.matches('input:not([type=checkbox],[type=radio],[type=hidden]),select') && parseFloat(s.fontSize) < 16) fehler.push(`Feldschrift: ${kurz(el)}`)
      for (const child of el.childNodes) {
        if (child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim()) continue
        const range = document.createRange(); range.selectNodeContents(child)
        for (const text of range.getClientRects()) {
          if (!scrollt && (text.left < -.5 || text.right > innerWidth + .5)) fehler.push(`Text ausserhalb: ${kurz(el)}`)
          for (let p: HTMLElement | null = el; p && p !== document.body; p = p.parentElement) {
            const ps = getComputedStyle(p), box = p.getBoundingClientRect()
            if (['hidden', 'clip'].includes(ps.overflowX) && (text.left < box.left - 1 || text.right > box.right + 1)) fehler.push(`Text abgeschnitten: ${kurz(el)}`)
            if (p.matches('button,summary') && (text.left < box.left - 1 || text.right > box.right + 1)) fehler.push(`Text ausserhalb des Bedienelements: ${kurz(el)}`)
          }
        }
      }
    }
    return { ueberlauf: document.documentElement.scrollWidth - document.documentElement.clientWidth, fehler: [...new Set(fehler)] }
  })
  if ((messung.ueberlauf > 1 || messung.fehler.length) && process.env.WORKSPACE_PREMIUM_C_EVIDENCE_DIR) {
    mkdirSync(process.env.WORKSPACE_PREMIUM_C_EVIDENCE_DIR, { recursive: true })
    await page.locator(ROOT).screenshot({ path: join(process.env.WORKSPACE_PREMIUM_C_EVIDENCE_DIR, `fehler-${kontext.replace(/[^a-z0-9]/gi, '-')}.png`) })
  }
  assert.ok(messung.ueberlauf <= 1, `${kontext}: Überlauf ${messung.ueberlauf}px\n${messung.fehler.join('\n')}`)
  assert.deepEqual(messung.fehler, [], `${kontext}: ${messung.fehler.join('\n')}`)
}

async function kontrastPruefen(page: Page) {
  const paare: Paar[] = await page.evaluate(root => window.__whiteMintPaareSammeln?.(root) ?? [], ROOT)
  const aktion = (await page.locator(`${ROOT} .org-go:visible`).first().innerText()).trim()
  const urteil = paarePruefen(paare, [aktion])
  assert.equal(urteil.ok, true, urteil.fehler.join('\n'))
  // Für C auch grosse Texte mindestens 4,5:1; Foto-/Gradientenbelege sind
  // keine rechnerischen Farbpaare und werden nicht als solche behauptet.
  assert.ok(paare.some(p => p.kind === 'text' && p.background), 'Tatsächlich gerenderte Textpaare')
  const schwach = paare.filter(p => p.kind === 'text' && p.background && !p.unsupported && kontrast(p.color, p.background) < 4.5)
  assert.deepEqual(schwach.map(p => p.name), [])
}

async function fokusPruefen(page: Page) {
  const ring = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement, s = getComputedStyle(el)
    const rgb = (text: string) => {
      const farbe = text.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/)
      return farbe && (farbe[4] === undefined || Number(farbe[4]) >= .99)
        ? [Number(farbe[1]), Number(farbe[2]), Number(farbe[3])] as const : null
    }
    let grund = null
    // Ein innen liegender Umriss grenzt an die eigene Fläche; ein äusserer
    // Umriss an die Fläche des Elternteils. Transparente Vorfahren durchlaufen.
    for (let n: HTMLElement | null = parseFloat(s.outlineOffset) < 0 ? el : el.parentElement; n && !grund; n = n.parentElement) {
      grund = rgb(getComputedStyle(n).backgroundColor)
    }
    return { sichtbar: el.matches(':focus-visible'), stil: s.outlineStyle, breite: parseFloat(s.outlineWidth), farbe: rgb(s.outlineColor), grund }
  })
  assert.ok(ring.sichtbar && ring.stil !== 'none' && ring.breite >= 2 && ring.farbe && ring.grund, `Sichtbarer Fokus: ${JSON.stringify(ring)}`)
  assert.ok(kontrast(ring.farbe, ring.grund) >= 3, `Fokuskontrast mindestens 3:1: ${JSON.stringify(ring)}`)
}

/** Die Suche steht ohne Schalter da. Verbindungen tauschen nach dem Katalog das Ersatzformular aus. */
async function sucheSteht(page: Page, key: string) {
  assert.equal(await page.locator('[data-organisieren-suche-toggle]').count(), 0, 'Keine Suche hinter einem Schalter')
  await page.locator(`[data-organisieren-suche="${key}"] .sl`).waitFor({ state: 'visible' })
  if (key === 'verbindungen') await page.locator('[data-organisieren-suche="verbindungen"] .ov-search').waitFor()
  await ruhig(page)
}

async function amOberenRandKlicken(page: Page, ziel: Locator) {
  await ziel.scrollIntoViewIfNeeded()
  const box = await ziel.boundingBox()
  assert.ok(box && box.width >= 44 && box.height >= 44, `${ziel} mindestens 44 × 44 px`)
  await page.mouse.click(box.x + box.width / 2, box.y + 3)
  return `${box.width} × ${box.height} px`
}

/** Alle Personen- und Zusatzangaben liegen in genau einem Fenster; Aktivitäten brauchen keine. */
function angabenFenster(page: Page, key: string) {
  return page.locator(`[data-organisieren-suche="${key}"] .sl-ausloeser`)
}

describe('PR C: Organisieren', { timeout: 300_000 }, () => {
  for (const name of MOTOREN) {
    test(`${name}: fünf Kategorien, 320/375/1280, hell/dunkel, 100/200 %, Bestand und Suche`, async () => {
      for (const thema of ['light', 'dark']) for (const breite of [320, 375, 1280]) for (const prozent of [100, 200]) {
        const { context, page, fremd, fehler } = await oeffnen(name, breite, thema, prozent)
        try {
          await page.getByRole('tab', { name: 'Flüge', exact: true }).focus()
          await page.keyboard.press('Home')
          await fokusPruefen(page)
          for (const [key, label] of KATEGORIEN) {
            await page.getByRole('tab', { name: label, exact: true }).click()
            await sucheSteht(page, key)
            const kontext = `${name}-${breite}-${thema}-${prozent}-${key}`
            assert.equal(await page.locator('[data-suchbereich][hidden]').evaluateAll(els => els.every(el => (el as HTMLElement).inert && getComputedStyle(el).display === 'none')), true)
            await reflow(page, `${kontext}-suche`)
            if (breite === 1280 && prozent === 100) {
              const masse = await page.locator('[data-organisieren-suche="' + key + '"] .sl').evaluate(el => {
                const felder = el.querySelectorAll('.sl-orte > :not(.sl-tausch), .sl-rest > *')
                const mitten = [...felder].map(feld => {
                  const ziel = feld.querySelector(':scope > .org-field, :scope > .org-station') ?? feld
                  const r = ziel.getBoundingClientRect()
                  return Math.round((r.top + r.height / 2) / 12)
                })
                return { hoehe: el.getBoundingClientRect().height, zeilen: new Set(mitten).size }
              })
              const einzeilig = key === 'verbindungen'
              assert.equal(masse.zeilen, einzeilig ? 1 : 2, kontext)
              assert.ok(masse.hoehe <= (einzeilig ? 76 : 150), kontext + ' Gesamthöhe ' + masse.hoehe)
            }
            await kontrastPruefen(page)
            const out = process.env.WORKSPACE_PREMIUM_C_EVIDENCE_DIR
            if (out && prozent === 100 && breite !== 320) {
              mkdirSync(out, { recursive: true })
              await page.locator(ROOT).screenshot({ path: join(out, `${kontext}.png`) })
            }
            const ausloeser = angabenFenster(page, key)
            assert.equal(await ausloeser.count(), key === 'aktivitaeten' ? 0 : 1, `${kontext}: genau ein Angabenfenster`)
            if (key === 'aktivitaeten') continue
            assert.equal(await ausloeser.getAttribute('aria-expanded'), 'false', 'Das Fenster öffnet nicht von allein')
            await ausloeser.focus(); await page.keyboard.press('Enter')
            await page.locator(`[data-organisieren-suche="${key}"] .sl-flaeche`).waitFor()
            await ruhig(page)
            await reflow(page, `${kontext}-fenster`)
            await kontrastPruefen(page)
            await page.keyboard.press('Tab'); await fokusPruefen(page)
            await page.keyboard.press('Escape')
            assert.equal(await ausloeser.getAttribute('aria-expanded'), 'false', 'Escape schliesst')
            assert.equal(await ausloeser.evaluate(el => el === document.activeElement), true, 'Fokus zurück am Auslöser')
            await fokusPruefen(page)
          }
          assert.deepEqual(fehler, [], 'Keine Browserfehler')
          assert.deepEqual(fremd, [], 'Kein externer Request')
        } finally { await context.close() }
      }
    })

    test(`${name}: konkrete Einträge, vollständiger Bestand und erhaltene Suchwerte`, async () => {
      const { context, page, fremd, fehler, api } = await oeffnen(name)
      try {
        for (const [key, label] of KATEGORIEN) {
          await page.getByRole('tab', { name: label, exact: true }).click()
          await sucheSteht(page, key)
          assert.equal(await page.locator('[data-organisieren-bestand]').count(), 0, `${key}: Bestand bleibt nicht in Organisieren`)
          assert.equal(await page.getByText('Das hast du schon').count(), 0)
        }
        await page.locator('[data-workspace-mode-nav]:visible').first().getByRole('button', { name: 'Reiseplan', exact: true }).click()
        await page.locator('[data-in-deiner-reise]').waitFor()
        const klapp = page.locator('[data-in-deiner-reise-klapp]')
        if (await klapp.getAttribute('aria-expanded') !== 'true') await klapp.click()
        for (const [key, , id] of KATEGORIEN) {
          const zeile = page.locator(`[data-organisieren-bestand="${key}"] .org-bestand-zeile`).first()
          await zeile.tap()
          await page.waitForURL(url => url.searchParams.get('punkt') === id)
          assert.equal(new URL(page.url()).searchParams.get('ansicht'), 'plan')
          await page.goBack(); await page.locator('[data-in-deiner-reise]').waitFor()
          if (await klapp.getAttribute('aria-expanded') !== 'true') await klapp.click()
        }
        // Erlaubt ist nur Jetnitys eigenes Ortsregister für Verbindungen, ohne Suchangaben.
        assert.deepEqual(api.filter(url => /\/api\/(mobility|flights|hotels|activities|rental)/.test(url) && url !== '/api/mobility/omio'), [], 'Bestand und Kategoriennavigation starten keine Anbietersuche')
        const bestand = page.locator('[data-organisieren-bestand="unterkunft"]')
        assert.equal(await bestand.locator('.org-bestand-zeile').count(), 3)
        await bestand.getByRole('button', { name: 'Alle 4 anzeigen' }).click()
        assert.equal(await bestand.locator('.org-bestand-zeile').count(), 4)
        assert.deepEqual(await bestand.locator('[data-preis]').allTextContents(), ['CHF 1\u0027234\u0027567.89', 'CHF 0.00', 'JPY 15\u0027800.00'])
        assert.equal(await bestand.locator('[data-w3-leistungsstand="vom_nutzer_markiert"]').count(), 1)
        await bestand.getByRole('button', { name: 'Weniger anzeigen' }).click()
        await page.locator('[data-workspace-mode-nav]:visible').first().getByRole('button', { name: 'Organisieren', exact: true }).click()
        await page.locator(ROOT).waitFor()
        await page.getByRole('tab', { name: 'Unterkunft', exact: true }).click()
        await sucheSteht(page, 'unterkunft')
        await page.locator('.stay22-mehr > summary').click()
        await page.locator('.stay22-search [name="waehrung"]').selectOption('EUR')
        await page.getByRole('tab', { name: 'Aktivitäten', exact: true }).click()
        await sucheSteht(page, 'aktivitaeten')
        await page.locator('[data-organisieren-suche="aktivitaeten"] .sl select').selectOption('Natur')
        await page.getByRole('tab', { name: 'Mietwagen', exact: true }).click()
        await sucheSteht(page, 'mietwagen')
        await angabenFenster(page, 'mietwagen').click()
        await page.locator('[data-organisieren-suche="mietwagen"] input[type="number"]').fill('42')
        await page.getByRole('tab', { name: 'Unterkunft', exact: true }).click()
        assert.equal(await page.locator('.stay22-search [name="waehrung"]').inputValue(), 'EUR')
        await page.getByRole('tab', { name: 'Aktivitäten', exact: true }).click()
        assert.equal(await page.locator('[data-organisieren-suche="aktivitaeten"] .sl select').inputValue(), 'Natur')
        await page.getByRole('tab', { name: 'Mietwagen', exact: true }).click()
        assert.equal(await angabenFenster(page, 'mietwagen').getAttribute('aria-expanded'), 'false', 'Ein Reiterwechsel schliesst das Fenster, nicht die Angaben')
        await angabenFenster(page, 'mietwagen').click()
        assert.equal(await page.locator('[data-organisieren-suche="mietwagen"] input[type="number"]').inputValue(), '42')
        const tab = page.getByRole('tab', { name: 'Mietwagen', exact: true })
        await tab.focus(); await page.keyboard.press('Home')
        assert.equal(await page.getByRole('tab', { name: 'Flüge', exact: true }).getAttribute('aria-selected'), 'true')
        await page.keyboard.press('End')
        assert.equal(await page.getByRole('tab', { name: 'Verbindungen', exact: true }).getAttribute('aria-selected'), 'true')
        assert.deepEqual(fehler, []); assert.deepEqual(fremd, [])
      } finally { await context.close() }
    })

    test(`${name}: Gäste und Zimmer in einem Fenster mit Plus und Minus, ohne erfundene Belegung`, async () => {
      const { context, page, fremd, fehler, api } = await oeffnen(name, 375, 'dark', 100, reise(), 'unterkunft')
      try {
        await sucheSteht(page, 'unterkunft')
        const form = page.locator('.stay22-search'), submit = form.locator('button[type="submit"]')
        const ausloeser = form.locator('[name="gaeste"]'), fenster = form.getByRole('dialog', { name: 'Gäste und Zimmer' })
        assert.equal(await submit.count(), 1)
        assert.match(await ausloeser.innerText(), /3 Erwachsene, 1 Zimmer/)
        assert.match(await ausloeser.innerText(), /Vorschlag/)
        await ausloeser.press('Enter')
        assert.match(await fenster.innerText(), /Suchvorschlag/)
        const reset = fenster.getByRole('button', { name: 'Belegung zurücksetzen' })
        await reset.focus()
        await page.keyboard.press('Tab')
        assert.equal(await fenster.getByRole('button', { name: 'Übernehmen', exact: true }).evaluate(el => el === document.activeElement), true)
        await page.keyboard.press('Shift+Tab')
        assert.equal(await reset.evaluate(el => el === document.activeElement), true)
        await page.keyboard.press('Enter')
        assert.doesNotMatch(await ausloeser.innerText(), /Vorschlag/)
        assert.match(await ausloeser.innerText(), /Belegung offen/)
        await ausloeser.focus(); await page.keyboard.press('Space')
        await fenster.waitFor()
        assert.deepEqual(await fenster.locator('output').allInnerTexts(), ['–', '–', '–'], 'Offene Belegung ist keine Null')
        const taste = (zaehler: string, art: 'hinzufügen' | 'verringern' | 'auf 0 setzen') => fenster.getByRole('button', { name: `${zaehler} ${art}`, exact: true })
        await taste('Erwachsene', 'hinzufügen').click()
        assert.deepEqual(await fenster.locator('output').allInnerTexts(), ['1', '–', '–'], 'Erwachsene legen weder Kinder noch Zimmer fest')
        assert.match(await ausloeser.innerText(), /Noch offen: Kinder, Zimmer/)
        await taste('Erwachsene', 'hinzufügen').click(); await taste('Zimmer', 'hinzufügen').click()
        await taste('Kinder', 'auf 0 setzen').click()
        assert.deepEqual(await fenster.locator('output').allInnerTexts(), ['2', '0', '1'], 'Ausdrückliche Null')
        assert.match(await ausloeser.innerText(), /2 Erwachsene, 1 Zimmer/)
        await taste('Kinder', 'hinzufügen').click()
        assert.deepEqual(await fenster.locator('output').allInnerTexts(), ['2', '1', '1'])
        // An der Grenze passiert nichts, und die Taste behält den Tastaturfokus.
        await taste('Zimmer', 'verringern').focus(); await page.keyboard.press('Enter')
        assert.equal(await taste('Zimmer', 'verringern').getAttribute('aria-disabled'), 'true')
        assert.equal(await taste('Zimmer', 'verringern').evaluate(el => el === document.activeElement), true)
        assert.deepEqual(await fenster.locator('output').allInnerTexts(), ['2', '1', '1'])
        await fenster.getByRole('button', { name: 'Übernehmen', exact: true }).click()
        assert.equal(await fenster.count(), 0)
        assert.match(await ausloeser.innerText(), /2 Erwachsene, 1 Kind · 1 Zimmer/)
        assert.equal(await ausloeser.evaluate(el => el === document.activeElement), true)
        // Reihenfolge per Tastatur: Gäste, Suchen, danach die freiwilligen Filter.
        const fokus = () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.innerText.trim() ?? '')
        await page.keyboard.press('Tab')
        assert.equal(await fokus(), 'Suchen')
        await page.keyboard.press('Tab')
        assert.match(await fokus(), /^Lage und Filter/)
        await ausloeser.click(); await fenster.waitFor()
        await page.getByRole('heading', { name: 'Unterkunft suchen' }).click()
        assert.equal(await fenster.count(), 0, 'Ein Klick daneben schliesst')
        await ausloeser.click(); await fenster.waitFor()
        await fenster.getByRole('button', { name: 'Übernehmen', exact: true }).focus(); await page.keyboard.press('Tab')
        assert.equal(await fenster.count(), 0, 'Mit Tab hinaus schliesst')
        assert.equal(await fokus(), 'Suchen')
        assert.deepEqual(api.filter(url => !url.startsWith('/api/travel-images')), [], 'Einstellen startet keine Suche')
        assert.deepEqual(fehler, []); assert.deepEqual(fremd, [])
      } finally { await context.close() }
    })

    test(`${name}: Work-F2 mit verdoppelten berechneten Schriften und Zeilenhöhen`, async () => {
      for (const thema of ['light', 'dark']) for (const breite of [320, 375, 1280]) {
        const { context, page, fremd, fehler, api } = await oeffnen(name, breite, thema, 100, reise(), 'unterkunft')
        try {
          await sucheSteht(page, 'unterkunft')
          const form = page.locator('.stay22-search')
          await form.locator('.stay22-mehr > summary').click()
          await form.locator('[name="gaeste"]').click()
          const gaesteOffen = await form.locator('[name="gaeste"]').getAttribute('aria-expanded')
          const werte = await schriftSnapshotVorNeuladen(page)
          await sucheSteht(page, 'unterkunft')
          if (!await form.locator('.stay22-mehr').evaluate(el => (el as HTMLDetailsElement).open)) await form.locator('.stay22-mehr > summary').click()
          if (await form.locator('[name="gaeste"]').getAttribute('aria-expanded') !== gaesteOffen) await form.locator('[name="gaeste"]').click()
          await ruhig(page)
          assert.deepEqual(await page.evaluate(werte => werte.flatMap(wert => {
            const el = document.querySelector(wert.selector)
            if (!el) return [`fehlt: ${wert.selector}`]
            const stil = getComputedStyle(el)
            return Math.abs(parseFloat(stil.fontSize) - wert.schrift) > .01
              || (wert.zeile !== null && Math.abs(parseFloat(stil.lineHeight) - wert.zeile) > .01)
              ? [`abweichende Schrift/Zeilenhöhe: ${wert.selector}`] : []
          }), werte), [], 'Alle vorbereiteten Schriftwerte entsprechen der Work-Verdopplung')
          assert.equal(await form.locator('select[name="waehrung"]').evaluate(el => parseFloat(getComputedStyle(el).fontSize)), 32, 'Echte Feldschrift 32 px, keine Screenshot-Skalierung')
          await reflow(page, `${name}-${breite}-${thema}-work-schrift200`)
          // Erst das Zurücksetzen macht die Vorbelegung unvollständig.
          await form.getByRole('button', { name: 'Belegung zurücksetzen' }).click()
          await form.locator('[name="gaeste"]').click()
          await form.getByRole('button', { name: 'Übernehmen', exact: true }).click()
          await form.locator('button[type="submit"]').click()
          const alert = form.getByRole('alert')
          await alert.waitFor()
          await berechneteSchriftVerdoppeln(page, '.stay22-search [role="alert"]')
          assert.equal(await form.locator('[name="gaeste"]').evaluate(el => el === document.activeElement), true)
          await reflow(page, `${name}-${breite}-${thema}-work-schrift200-fehler`)
          assert.deepEqual(api.filter(url => !url.startsWith('/api/travel-images')), [], 'Ungültige Belegung startet keine Anbietersuche')
          assert.deepEqual(fehler, []); assert.deepEqual(fremd, [])
        } finally { await context.close() }
      }
    })

    test(`${name}: Work-F4/F5 Trefferflächen auch mit präzisem Pointer`, async t => {
      for (const thema of ['light', 'dark']) for (const breite of [375, 1280]) {
        const { context, page, fremd, fehler } = await oeffnen(name, breite, thema, 100, reise(), 'fluege', false)
        try {
          assert.equal(await page.evaluate(() => matchMedia('(pointer: fine)').matches), true)
          await sucheSteht(page, 'fluege')
          const fluege = page.locator('[data-organisieren-suche="fluege"]')
          assert.equal(await fluege.getByRole('checkbox', { name: /Nur Direktflüge/ }).count(), 0)
          assert.doesNotMatch(await fluege.innerHTML(), /Booking\.com|Nur Direktflüge|anrdoezrs|dpbolvw|101919996/i)
          const art = fluege.getByRole('group', { name: 'Flugart' })
          await art.getByRole('button', { name: 'Hin & Zurück', exact: true }).click()
          for (const typ of ['Hinflug', 'Rückflug', 'Hin & Zurück']) {
            const knopf = art.getByRole('button', { name: typ, exact: true })
            assert.equal(await knopf.getAttribute('aria-pressed'), 'false')
            const groesse = await amOberenRandKlicken(page, knopf)
            assert.equal(await knopf.getAttribute('aria-pressed'), 'true', `Randklick wählt ${typ}`)
            assert.equal(await art.getByRole('button', { pressed: true }).count(), 1)
            t.diagnostic(`${breite} ${thema} · ${typ} · ${groesse}`)
          }
          const anders = fluege.getByRole('checkbox', { name: 'Rückflug ab einem anderen Ort', exact: true })
          const rueckort = fluege.getByRole('combobox', { name: 'Rückflug ab', exact: true })
          await reflow(page, `${name}-${breite}-${thema}-rueckflug-label`)
          const vorher = await anders.isChecked()
          assert.equal(await rueckort.isVisible(), vorher)
          const labelGroesse = await amOberenRandKlicken(page, anders.locator('..'))
          assert.equal(await anders.isChecked(), !vorher, 'Auch der Rand des Labels schaltet die Checkbox')
          assert.equal(await rueckort.isVisible(), !vorher, 'Der zusätzliche Rückflugort folgt der Auswahl')
          t.diagnostic(`${breite} ${thema} · Rückflug ab einem anderen Ort · ${labelGroesse}`)
          let katalogAnfragen = 0
          await context.route('**/api/mobility/omio', route => {
            katalogAnfragen++
            return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
          })
          await page.getByRole('tab', { name: 'Verbindungen', exact: true }).click()
          const retry = page.getByRole('button', { name: 'Erneut laden', exact: true })
          await retry.waitFor()
          const ausfall = page.locator('[data-verbindungen-ohne-suche]')
          const chip = ausfall.getByRole('group', { name: 'Strecken deiner Reise' }).getByRole('button').last()
          await chip.click()
          assert.equal(await chip.getAttribute('aria-pressed'), 'true')
          assert.equal(await ausfall.locator('[data-organisieren-stand]').count(), 1)
          await reflow(page, `${name}-${breite}-${thema}-katalog-wiederholen`)
          const anfragen = katalogAnfragen
          await retry.click()
          await retry.waitFor()
          assert.equal(katalogAnfragen, anfragen + 1, 'Erneut laden behält seine bestehende Katalogaktion')
          assert.deepEqual(fehler, []); assert.deepEqual(fremd, [])
        } finally { await context.close() }
      }
    })

    test(`${name}: geöffneter Kalender bei 320 px und 200 % bleibt bedienbar`, async () => {
      for (const thema of ['light', 'dark']) {
        const { context, page, fremd, fehler } = await oeffnen(name, 320, thema, 100, reise(), 'unterkunft')
        try {
          await sucheSteht(page, 'unterkunft')
          const anreise = page.locator('.stay22-search [name="anreise"]')
          await anreise.click()
          const dialog = page.getByRole('dialog', { name: 'Wähle deinen Zeitraum' })
          await dialog.waitFor()
          // Ein voller künftiger Monat bleibt auch am Monatsende auswählbar.
          await dialog.getByRole('button', { name: 'Nächster Monat', exact: true }).click()
          await berechneteSchriftVerdoppeln(page, '.reise-kalender, .reise-kalender *')
          assert.equal(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), true, 'Auch im Dialog kein interner horizontaler Überlauf')
          const tage = dialog.locator('.reise-monat').first().locator('button[data-datum]:not(:disabled)')
          assert.equal(await tage.evaluateAll(els => els.every(el => {
            const r = el.getBoundingClientRect()
            return r.width >= 43.99 && r.height >= 43.99
          })), true, 'Jedes aktivierte Tagesziel mindestens 44 × 44 px')
          const start = await tage.nth(1).getAttribute('data-datum'), ende = await tage.nth(3).getAttribute('data-datum')
          assert.ok(start && ende)
          await dialog.locator(`[data-datum="${start}"]`).click()
          await dialog.locator(`[data-datum="${ende}"]`).click()
          await dialog.getByRole('button', { name: 'Übernehmen', exact: true }).click()
          await dialog.waitFor({ state: 'hidden' })
          const datum = (wert: string) => wert.split('-').reverse().join('.')
          assert.equal(await anreise.getAttribute('aria-label'), `Anreise: ${datum(start)}`)
          assert.equal(await page.locator('.stay22-search [name="abreise"]').getAttribute('aria-label'), `Abreise: ${datum(ende)}`)
          assert.equal(await anreise.evaluate(el => el === document.activeElement), true, 'Fokus nach Übernahme zurück am Auslöser')
          await anreise.click()
          await dialog.getByRole('button', { name: 'Kalender schliessen', exact: true }).click()
          assert.equal(await anreise.evaluate(el => el === document.activeElement), true, 'Auch Schliessen stellt Fokus wieder her')
          assert.deepEqual(fehler, []); assert.deepEqual(fremd, [])
        } finally { await context.close() }
      }
    })

    test(`${name}: offene Hotelfilter und Fehlerfokus bei 320 px und 200 % Schrift`, async () => {
      for (const thema of ['light', 'dark']) {
        const { context, page, fremd, fehler, api } = await oeffnen(name, 320, thema, 200, reise(), 'unterkunft')
        try {
          await sucheSteht(page, 'unterkunft')
          const form = page.locator('.stay22-search'), submit = form.locator('button[type="submit"]')
          await form.locator('.stay22-mehr > summary').click()
          await form.locator('.stay22-location-fields select').selectOption('text')
          const ort = form.locator('[name="umgebungstext"]')
          await submit.click()
          assert.equal(await ort.evaluate(el => el === document.activeElement && (el as HTMLInputElement).validity.valueMissing), true, 'Leerer Pflichtort erhält Fokus')
          await ort.fill('Wat Pho, Bangkok')
          await form.locator('[name="gaeste"]').click()
          await form.getByRole('button', { name: 'Belegung zurücksetzen' }).click()
          await reflow(page, `${name}-${thema}-hotel-filter-offen`)
          await kontrastPruefen(page)
          await submit.click()
          await form.getByRole('alert').waitFor()
          assert.equal(await form.locator('[name="gaeste"]').evaluate(el => el === document.activeElement), true, 'Unvollständige Belegung erhält den bestehenden Fehlerfokus')
          assert.equal(await form.getByRole('dialog', { name: 'Gäste und Zimmer' }).isVisible(), true)
          await reflow(page, `${name}-${thema}-hotel-belegung-fehlt`)
          assert.deepEqual(api.filter(url => !url.startsWith('/api/travel-images')), [], 'Ungültige Suche startet keinen Anbieteraufruf')
          assert.deepEqual(fehler, []); assert.deepEqual(fremd, [])
        } finally { await context.close() }
      }
    })

    test(`${name}: leerer Bestand und vorübergehend fehlender Katalog bleiben verschieden`, async () => {
      const { context, page, fremd, fehler } = await oeffnen(name, 320, 'dark', 200, reise(true))
      try {
        for (const [key, label] of KATEGORIEN) {
          await page.getByRole('tab', { name: label, exact: true }).click()
          assert.equal(await page.locator(`[data-organisieren-bestand="${key}"]`).count(), 0)
          assert.equal(await page.locator('[data-in-deiner-reise]').count(), 0)
          assert.match(await page.locator(`[data-organisieren-suche="${key}"]`).innerText(), /Noch kein|noch offen/)
          await reflow(page, `${name}-leer-${key}`)
        }
        await context.route('**/api/mobility/omio', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }))
        await page.reload()
        await page.getByRole('tab', { name: 'Verbindungen', exact: true }).click()
        await page.getByRole('button', { name: 'Erneut laden', exact: true }).waitFor()
        assert.match(await page.locator('[data-organisieren-suche="verbindungen"]').innerText(), /Omio-Katalog vorübergehend nicht verfügbar/)
        await reflow(page, `${name}-katalog-fehlt`)
        assert.deepEqual(fehler, []); assert.deepEqual(fremd, [])
      } finally { await context.close() }
    })
  }
})
