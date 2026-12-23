import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import { mkdirSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

import type { Plugin } from 'esbuild'
import { chromium, type Browser, type Page } from 'playwright'

import { kontrast } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { referenzReise } from '@/lib/trips/ux-u1c-route-design-alignment-1/fixture'

/**
 * Das Herz auf jeder Angebotskarte von Organisieren, im echten Browser mit den echten Karten.
 * Der Kontospeicher ist eine Attrappe, prüft Eingaben aber mit dem echten Vertrag (`offerInput`)
 * und überlebt ein Neuladen. Kein Konto-, Anbieter- oder Production-Nachweis.
 */
const SPEICHER = 'jetnity:reise:v3'
const KONTO = 'test:merkliste'
const FREMD = { id: '99999999-9999-4999-8999-999999999999', source: 'manual', category: 'stay', title: 'Eigenes Hotel', url: 'https://hotel.example.com/zimmer', starts_on: null, ends_on: null, starts_at: null, ends_at: null }

const kontoAttrappe: Plugin = {
  name: 'merkliste-attrappe',
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/saved-offers\/actions$/ }, () => ({ path: 'merkliste', namespace: 'merkliste-attrappe' }))
    build.onLoad({ filter: /.*/, namespace: 'merkliste-attrappe' }, () => ({
      loader: 'ts',
      resolveDir: process.cwd(),
      contents: `
        import { offerInput } from '@/lib/saved-offers/contract'
        const KEY = ${JSON.stringify(KONTO)}
        const lesen = () => JSON.parse(localStorage.getItem(KEY) ?? 'null')
        const schreiben = (liste) => localStorage.setItem(KEY, JSON.stringify(liste))
        const GAST = { ok: false, message: 'Bitte melde dich an, um Angebote in deinem Konto zu merken.', anmeldung: true }
        const neu = () => '11111111-1111-4111-8111-' + String(Date.now()).padStart(12, '0').slice(-12)
        export async function savedOffersList() { const l = lesen(); return l ? { ok: true, value: l } : GAST }
        export async function saveManualOffer(input) {
          const l = lesen(); if (!l) return GAST
          const geprueft = offerInput.safeParse(input)
          if (!geprueft.success) return { ok: false, message: geprueft.error.issues[0].message }
          const zeile = { ...geprueft.data, id: neu(), source: 'manual' }
          schreiben([...l, zeile]); return { ok: true, value: zeile }
        }
        export async function saveRentalOffer({ token, context }) {
          const l = lesen(); if (!l) return GAST
          const zeile = { ...context, id: neu(), source: 'discovercars', category: 'rental_car', token }
          schreiben([...l, zeile]); return { ok: true, value: zeile }
        }
        export async function savedRentalOfferStates({ offers }) {
          const l = lesen(); if (!l) return GAST
          return { ok: true, value: Object.fromEntries(l.filter(z => z.token && offers.includes(z.token.slice(6))).map(z => [z.token.slice(6), z.id])) }
        }
        export async function removeSavedOffer(id) {
          const l = lesen(); if (!l) return GAST
          schreiben(l.filter(z => z.id !== id)); return { ok: true, value: null }
        }
      `,
    }))
  },
}

const STATION = { id: 101, name: 'Phuket Flughafen', region: 'Phuket', country: 'Thailand', type: 'airport' }
const wagen = (id: string, name: string, total: number) => ({
  offer_id: id, token: `token-${id}`, car: { name, category: 'small', transmission: 'automatic', seats: 4, bags: 2, image: null, fuel: 'full_to_full' },
  supplier: { name: 'Testvermieter', rating: 8.4, review_count: 120 }, price: { total, currency: 'CHF' },
  url: { web: null, rental_conditions: null }, guaranteed_model: false, mileage: { unlimited: true },
})
const OMIO = {
  date: '2026-12-03', publisher: '8110171', places: [
    { id: '1001', name: 'Bangkok', country: 'TH', lat: 13.75, lng: 100.5, weight: 8 },
    { id: '1003', name: 'Ko Chang', country: 'TH', lat: 12.05, lng: 102.3, weight: 6 },
    { id: '1002', name: 'Phuket', country: 'TH', lat: 7.88, lng: 98.39, weight: 7 },
  ],
}

/** Suchen brauchen künftige Tage; die Beispielreise liegt sonst irgendwann in der Vergangenheit. */
function kuenftigeReise() {
  const reise = referenzReise()
  const versatz = Math.ceil((Date.now() - Date.parse(`${reise.startDate}T00:00:00Z`)) / 86_400_000) + 60
  const tag = (wert: string | null) => (wert ? new Date(Date.parse(`${wert}T00:00:00Z`) + versatz * 86_400_000).toISOString().slice(0, 10) : wert)
  return {
    ...reise, id: 'trip-white-mint', clientRef: 'trip-white-mint', startDate: tag(reise.startDate), endDate: tag(reise.endDate),
    stages: reise.stages.map((s, i) => (i === 0 ? { ...s, arrivalDate: tag(reise.days[1]!.dayDate), departureDate: tag(reise.days[4]!.dayDate) } : s)),
    days: reise.days.map((d) => ({ ...d, dayDate: tag(d.dayDate) })),
  }
}

let browser: Browser, server: Server, origin = ''

describe('Merken direkt an der Karte', { timeout: 240_000 }, () => {
  before(async () => {
    const [css, js] = await Promise.all([projektCss(), bundeln(false, undefined, [kontoAttrappe])])
    const html = dokument(css, js)
    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const json = (daten: unknown, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(daten)) }
      if (url.pathname === '/api/mobility/omio') {
        return json(url.search ? { date: OMIO.date, options: [{ mode: 'train', preis: 4900, minuten: 900 }, { mode: 'flight', preis: 5900, minuten: 85 }] } : OMIO)
      }
      if (url.pathname === '/api/rental-cars/discovercars') {
        let roh = ''
        req.on('data', (teil: Buffer) => { roh += teil.toString() })
        req.on('end', () => {
          const anfrage = JSON.parse(roh) as { action: string }
          if (anfrage.action === 'locations') json({ status: 'ok', kind: 'locations', locations: [STATION] })
          else json({ status: 'ok', kind: 'search', result: { offers: [wagen('a1', 'Toyota Yaris', 210), wagen('b2', 'Honda City', 240)], expiresAt: Date.now() + 600_000, searchedAt: Date.now(), omitted: 0 } })
        })
        return
      }
      if (url.pathname.startsWith('/api/')) return json({}, 503)
      if (/^\/(images|brand)\//.test(url.pathname)) { res.writeHead(404); res.end(); return }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(html)
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const args = ['--no-sandbox', '--disable-dev-shm-usage']
    try { browser = await chromium.launch({ args }) }
    catch (fehler) {
      if (!(fehler instanceof Error) || !fehler.message.includes("Executable doesn't exist")) throw fehler
      browser = await chromium.launch({ channel: 'chrome', args })
    }
  })
  after(async () => {
    await browser?.close()
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  async function oeffnen(kategorie: string, opt: { konto: boolean; thema?: 'light' | 'dark'; breite?: number }) {
    const context = await browser.newContext({ viewport: { width: opt.breite ?? 1280, height: 900 }, locale: 'de-CH' })
    await context.route('**/*', (route) => (new URL(route.request().url()).origin === origin ? route.continue() : route.abort()))
    await context.addInitScript(({ trip, thema, konto, fremd, keys }) => {
      localStorage.setItem('jetnity:workspace-theme:v1', thema)
      if (!localStorage.getItem(keys.reise)) localStorage.setItem(keys.reise, JSON.stringify(trip))
      if (konto && !localStorage.getItem(keys.konto)) localStorage.setItem(keys.konto, JSON.stringify([fremd]))
    }, { trip: kuenftigeReise(), thema: opt.thema ?? 'light', konto: opt.konto, fremd: FREMD, keys: { reise: SPEICHER, konto: KONTO } })
    const page = await context.newPage()
    const fehler: string[] = []
    page.on('pageerror', (e) => fehler.push(e.message))
    await page.goto(`${origin}/reisen/trip-white-mint?ansicht=organisieren&kategorie=${kategorie}`)
    await page.locator(`[data-organisieren-suche="${kategorie}"] .sl`).waitFor()
    return { context, page, fehler, konto: () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as Record<string, unknown>[] | null, KONTO) }
  }

  async function bangkokIdeen(page: Page) {
    const etappe = page.locator('[data-organisieren-suche="aktivitaeten"] .sl select').first()
    await etappe.selectOption({ label: 'Bangkok' }).catch(async () => { await etappe.selectOption('stage-bkk') })
  }

  async function mietwagenSuchen(page: Page) {
    const suche = page.locator('[data-organisieren-suche="mietwagen"]')
    const station = suche.getByRole('combobox').first()
    await station.fill('Phuket'); await suche.getByRole('option').first().click()
    await suche.locator('.sl-ausloeser').click()
    await suche.locator('.sl-felder input[type="number"]').fill('35')
    const land = suche.locator('.sl-felder').getByLabel('Wohnsitzland', { exact: false }).first()
    if (await land.evaluate((el) => el.tagName === 'SELECT')) await land.selectOption('CH')
    else { await land.fill('Schweiz'); await page.getByRole('option', { name: /Schweiz/ }).first().click() }
    await suche.getByRole('button', { name: 'Übernehmen', exact: true }).click()
    await suche.locator('button.org-go').click()
    await suche.locator('article').first().waitFor()
  }

  /** Das Herz sitzt auf der Karte, ist gross genug und hebt sich von seiner eigenen Fläche ab. */
  async function herzPruefen(page: Page, karte: string) {
    const lage = await page.locator(`${karte} [data-merkherz]`).first().evaluate((el, auswahl) => {
      const r = el.getBoundingClientRect(), k = el.closest(auswahl)!.getBoundingClientRect(), s = getComputedStyle(el)
      const zahl = (t: string) => (t.match(/[\d.]+/g) ?? []).map(Number)
      return { breite: r.width, hoehe: r.height, drin: r.left >= k.left && r.right <= k.right && r.top >= k.top && r.bottom <= k.bottom, farbe: zahl(s.color), grund: zahl(s.backgroundColor) }
    }, karte)
    assert.ok(lage.breite >= 44 && lage.hoehe >= 44, `Trefferfläche ${lage.breite}×${lage.hoehe}`)
    assert.ok(lage.drin, 'Herz liegt nicht auf der Karte')
    const rgb = (f: number[]) => [f[0]!, f[1]!, f[2]!] as const
    assert.ok(kontrast(rgb(lage.farbe), rgb(lage.grund)) >= 3, `Herzkontrast ${JSON.stringify(lage)}`)
  }

  async function beleg(page: Page, name: string) {
    const ziel = process.env.MERKHERZ_EVIDENCE_DIR
    if (!ziel) return
    mkdirSync(ziel, { recursive: true })
    await page.screenshot({ path: join(ziel, `${name}.png`) })
  }

  test('Aktivität: merken, Zustand nach Neuladen, entfernen, fremde Einträge bleiben', async () => {
    for (const thema of ['light', 'dark'] as const) for (const breite of [390, 1280]) {
      const { context, page, fehler, konto } = await oeffnen('aktivitaeten', { konto: true, thema, breite })
      try {
        await bangkokIdeen(page)
        const herz = page.locator('.org-actgrid [data-merkherz]').first()
        await page.waitForFunction(() => document.querySelector('.org-actgrid [data-merkherz]')?.getAttribute('aria-pressed') === 'false')
        const name = await herz.getAttribute('aria-label')
        assert.match(name ?? '', /^Merken: .+/)
        await herzPruefen(page, 'article')
        await herz.focus(); await page.keyboard.press('Enter')
        await page.getByText('In deinem Konto gemerkt.').waitFor()
        assert.equal(await herz.getAttribute('aria-pressed'), 'true')
        assert.equal(await herz.getAttribute('aria-label'), name!.replace('Merken', 'Entfernen'))
        assert.equal(await herz.evaluate((el) => el === document.activeElement), true, 'Fokus bleibt am Herz')
        await herzPruefen(page, 'article')
        await herz.scrollIntoViewIfNeeded(); await beleg(page, `aktivitaet-gemerkt-${breite}-${thema}`)
        const gespeichert = await konto()
        assert.equal(gespeichert?.length, 2)
        assert.match(String(gespeichert?.[1]?.url), /^https:\/\/www\.getyourguide\.com\//)
        assert.equal(gespeichert?.[1]?.starts_on, null, 'Kein erfundenes Datum')

        await page.reload()
        await page.locator('[data-organisieren-suche="aktivitaeten"] .sl').waitFor()
        await bangkokIdeen(page)
        await page.waitForFunction(() => document.querySelector('.org-actgrid [data-merkherz]')?.getAttribute('aria-pressed') === 'true')
        await page.locator('.org-actgrid [data-merkherz]').first().click()
        await page.getByText('Aus deiner Merkliste entfernt.').waitFor()
        assert.deepEqual((await konto())?.map((z) => z.id), [FREMD.id], 'Nur dieser Eintrag wird entfernt')
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
  })

  test('Mietwagen: das Herz am Bild merkt genau dieses Angebot', async () => {
    for (const thema of ['light', 'dark'] as const) {
      const { context, page, fehler, konto } = await oeffnen('mietwagen', { konto: true, thema, breite: thema === 'dark' ? 390 : 1280 })
      try {
        await mietwagenSuchen(page)
        const karten = page.locator('[data-organisieren-suche="mietwagen"] article')
        assert.equal(await karten.count(), 2)
        assert.equal(await karten.locator('[data-merkherz]').count(), 2, 'Jede Karte hat genau ein Herz')
        const erstes = karten.first().locator('[data-merkherz]')
        await page.waitForFunction(() => document.querySelector('article [data-merkherz]')?.getAttribute('aria-pressed') === 'false')
        await herzPruefen(page, 'article')
        await erstes.click()
        await karten.first().getByText('In deinem Konto gemerkt.').waitFor()
        assert.deepEqual(await karten.locator('[data-merkherz]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-pressed'))), ['true', 'false'])
        const station = page.locator('.org-station').first()
        assert.equal(await station.locator('input').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)', 'Das Eingabefeld überdeckt die Kante der Station nicht')
        await erstes.scrollIntoViewIfNeeded(); await beleg(page, `mietwagen-gemerkt-${thema}`)
        assert.equal((await konto())?.[1]?.token, 'token-a1')
        await erstes.click()
        await karten.first().getByText('Aus deiner Merkliste entfernt.').waitFor()
        assert.deepEqual((await konto())?.map((z) => z.id), [FREMD.id])
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
  })

  test('Verbindungen: Merken auf diesem Gerät überlebt das Neuladen und nutzt den bisherigen Speicher', async () => {
    const { context, page, fehler } = await oeffnen('verbindungen', { konto: false })
    try {
      const suche = page.locator('[data-organisieren-suche="verbindungen"]')
      const vergleichen = async () => {
        await suche.locator('.ov-search').waitFor()
        await suche.locator('.ov-legs button').first().click()
        await suche.locator('.ov-list [data-merkherz]').first().waitFor()
      }
      await vergleichen()
      const herz = suche.locator('.ov-list [data-merkherz]').first()
      assert.equal(await herz.getAttribute('aria-pressed'), 'false')
      await herz.click()
      assert.equal(await herz.getAttribute('aria-pressed'), 'true')
      await herz.scrollIntoViewIfNeeded(); await beleg(page, 'verbindung-gemerkt')
      await page.reload(); await vergleichen()
      assert.equal(await herz.getAttribute('aria-pressed'), 'true')
      await herz.click()
      assert.equal(await herz.getAttribute('aria-pressed'), 'false')
      assert.deepEqual(fehler, [])
    } finally { await context.close() }
  })

  test('Gast: das Herz erklärt die Anmeldung und behauptet keinen gemerkten Stand', async () => {
    const { context, page, fehler, konto } = await oeffnen('aktivitaeten', { konto: false })
    try {
      await bangkokIdeen(page)
      const herz = page.locator('.org-actgrid [data-merkherz]').first()
      await page.waitForFunction(() => {
        const el = document.querySelector('.org-actgrid [data-merkherz]')
        return el && !el.hasAttribute('aria-busy')
      })
      assert.equal(await herz.getAttribute('aria-pressed'), null)
      await herz.click()
      const karte = page.locator('.org-actgrid article', { has: page.locator('[data-merkherz]') }).first()
      await karte.getByText('Bitte melde dich an').waitFor()
      assert.match(await karte.getByRole('link', { name: 'Zur Anmeldung' }).getAttribute('href') ?? '', /^\/login\?next=/)
      assert.equal(await konto(), null)
      assert.deepEqual(fehler, [])
    } finally { await context.close() }
  })
})
