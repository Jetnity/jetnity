import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { build, type Plugin } from 'esbuild'
import type { Browser, Page } from 'playwright'

import { kontoAttrappe, kuenftigeReise, motorStarten, SPEICHER, werkbankServer } from '@/lib/trips/organisieren/browser-werkbank'
import { TAGESFARBEN } from '@/lib/trips/tagesfarbe'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type { Trip, TripDay } from '@/types/trips'

let browser: Browser
let server: Awaited<ReturnType<typeof werkbankServer>>
let css: string
before(async () => {
  const [stil, js] = await Promise.all([projektCss(), bundeln(false, undefined, [kontoAttrappe])])
  css = stil
  const html = dokument(css, js)
  server = await werkbankServer(() => html)
  browser = await motorStarten('chromium')
}, { timeout: 120_000 })
after(async () => {
  await browser?.close()
  await server?.schliessen()
})

const ORTE = [[13.75, 100.5], [12.05, 102.3], [7.88, 98.39]] as const

function mitOrten(): Trip {
  const reise = kuenftigeReise()
  return { ...reise, stages: reise.stages.map((etappe, i) => ({ ...etappe, latitude: ORTE[i % 3]![0], longitude: ORTE[i % 3]![1] })) }
}

/** Dieselbe Reise mit `anzahl` Tagen am ersten Ziel, alle neuen Tage leer. */
function lang(anzahl: number): Trip {
  const reise = mitOrten()
  const erster = reise.days[0]!
  const beginn = Date.parse(`${reise.startDate}T12:00:00Z`)
  const datum = (i: number) => new Date(beginn + i * 86_400_000).toISOString().slice(0, 10)
  const days: TripDay[] = Array.from({ length: anzahl }, (_, i) => ({ ...erster, id: `lang-${i + 1}`, dayIndex: i + 1, dayDate: datum(i), title: '', items: [] }))
  const etappe = { ...reise.stages[0]!, arrivalDate: datum(0), departureDate: datum(anzahl - 1) }
  return { ...reise, endDate: datum(anzahl - 1), stages: [etappe], days: days.map((tag) => ({ ...tag, stageId: etappe.id })) }
}

async function oeffnen(breite: number, { query = '?ansicht=plan', schrift = 16, hoehe = 900, reise = mitOrten(), dunkel = false }: { query?: string; schrift?: number; hoehe?: number; reise?: Trip; dunkel?: boolean } = {}) {
  const page = await browser.newPage({ viewport: { width: breite, height: hoehe }, locale: 'de-CH', reducedMotion: 'reduce', colorScheme: dunkel ? 'dark' : 'light' })
  page.setDefaultTimeout(8000)
  const fremd: string[] = []
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === server.origin) return route.continue()
    fremd.push(url.host)
    return route.abort()
  })
  await page.addInitScript(({ key, trip, schrift }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
    if (schrift !== 16) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = `${schrift}px` })
  }, { key: SPEICHER, trip: reise, schrift })
  await page.goto(`${server.origin}/reisen/trip-white-mint${query}`)
  await page.locator('[data-plan-ablauf]').waitFor()
  return { page, fremd, reise }
}

const passt = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
const abschnitt = (page: Page, id: string) => page.locator(`[data-ablauf-tag="${id}"]`)
const ortKnopf = (page: Page, id: string) => abschnitt(page, id).locator('[data-plan-ort]')
const flaeche = (page: Page) => page.locator('[data-ort-flaeche]')
const eingabe = (page: Page) => flaeche(page).locator('input')
const leiste = (page: Page) => page.locator('[data-reise-tag]:visible')
const tagAdresse = (page: Page, id: string) => page.waitForFunction((wert) => new URL(location.href).searchParams.get('tag') === wert, id)
const titelAm = (page: Page, id: string) => page.evaluate(({ key, id }) => {
  const reise = JSON.parse(localStorage.getItem(key)!) as { days: { id: string; items: { title: string; kind: string; startsAt: string | null }[] }[] }
  return reise.days.find((tag) => tag.id === id)!.items
}, { key: SPEICHER, id })
/** Abstand der Tagesüberschrift zur Unterkante der festen Leisten. */
const abstand = (page: Page, id: string) => page.evaluate((wert) => {
  const unten = [...document.querySelectorAll('.workspace-header, .reise-leiste')].map((el) => el.getBoundingClientRect()).filter((r) => r.height > 0 && r.top < 80 && r.width > innerWidth / 2).reduce((max, r) => Math.max(max, r.bottom), 0)
  return document.querySelector(`[data-ablauf-tag="${wert}"]`)!.getBoundingClientRect().top - unten
}, id)

test('Jede Regel des Ablaufs steht unter der Markierung', () => {
  const quelle = readFileSync('components/workspace/reise-ablauf.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const selektoren = [...quelle.matchAll(/([^{}]+)\{/g)].map((treffer) => treffer[1]!.trim()).filter((selektor) => !selektor.startsWith('@'))
  assert.ok(selektoren.length > 40)
  for (const selektor of selektoren) assert.ok(selektor.includes('[data-reise-stil'), selektor)
})

for (const breite of [1440, 900, 390, 320]) {
  test(`Alle Tage stehen untereinander, jeder mit «Ort hinzufügen», und die Tagesleiste springt · ${breite}`, { timeout: 60_000 }, async () => {
    const { page, fremd, reise } = await oeffnen(breite)
    try {
      assert.deepEqual(await page.locator('[data-ablauf-tag]').evaluateAll((els) => els.map((el) => el.getAttribute('data-ablauf-tag'))), reise.days.map((tag) => tag.id))
      // Die Testreise ist länger als zehn Tage: Zuerst steht die erste Woche offen da.
      assert.equal(await page.locator('[data-plan-ort]:visible').count(), 7)
      const ziel = reise.days.at(-2)!
      await leiste(page).nth(reise.days.length - 2).click()
      await tagAdresse(page, ziel.id)
      const luecke = await abstand(page, ziel.id)
      const amEnde = await page.evaluate(() => innerHeight + scrollY >= document.documentElement.scrollHeight - 2)
      assert.ok(luecke >= -1 && (luecke < 60 || amEnde), `Tag beginnt unter den Leisten: ${luecke}`)
      // Mitten in der Reise gibt es keinen Seitenrand, der den Sprung begrenzt.
      await leiste(page).nth(11).click()
      await tagAdresse(page, reise.days[11]!.id)
      const mitte = await abstand(page, reise.days[11]!.id)
      assert.ok(mitte >= -1 && mitte < 60, `Tag in der Mitte: ${mitte}`)
      await leiste(page).nth(reise.days.length - 2).click()
      await tagAdresse(page, ziel.id)
      assert.equal(await page.locator('[data-ablauf-tag][data-gewaehlt]').count(), 1)
      assert.equal(await abschnitt(page, ziel.id).getAttribute('data-gewaehlt'), 'true')
      assert.equal(await page.locator('[data-ablauf-tag]').count(), reise.days.length, 'andere Tage bleiben stehen')
      // Der Weg zurück: Auch nach dem Neuladen beginnt der Plan beim gewählten Tag.
      await page.reload()
      await abschnitt(page, ziel.id).waitFor()
      await page.waitForFunction((id) => { const r = document.querySelector(`[data-ablauf-tag="${id}"]`)!.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2 }, ziel.id)
      assert.equal(await passt(page), true)
      assert.deepEqual(fremd, [], 'keine Anfrage an fremde Dienste')
    } finally { await page.close() }
  })
}

test('Ein Tipp auf die Überschrift wählt den Tag, ohne die Seite zu bewegen', { timeout: 60_000 }, async () => {
  const { page, reise } = await oeffnen(1440)
  try {
    const tag = reise.days[4]!
    const knopf = abschnitt(page, tag.id).locator('[data-ablauf-waehlen]')
    await knopf.scrollIntoViewIfNeeded()
    const vorher = (await knopf.boundingBox())!.y
    await knopf.click()
    await tagAdresse(page, tag.id)
    await page.waitForTimeout(150)
    assert.ok(Math.abs((await knopf.boundingBox())!.y - vorher) <= 2, 'Der Tag bleibt unter dem Zeiger')
    assert.equal(await knopf.getAttribute('aria-current'), 'date')
    assert.equal(await leiste(page).nth(4).getAttribute('aria-current'), 'date')
  } finally { await page.close() }
})

test('Ein Ziel der Route öffnet weiter den Überblick; die Tagesleiste führt von dort in den Ablauf', { timeout: 60_000 }, async () => {
  const { page, reise } = await oeffnen(1440)
  try {
    await page.locator('[data-u1c-lauf="stage-kc"]').click()
    await page.locator('[data-aufenthalt-teile]').waitFor()
    assert.equal(await page.locator('[data-plan-ablauf]').count(), 0)
    const ziel = reise.days.find((tag) => tag.stageId === 'stage-kc')!
    await leiste(page).nth(ziel.dayIndex).click()
    await tagAdresse(page, reise.days[ziel.dayIndex]!.id)
    await abschnitt(page, reise.days[ziel.dayIndex]!.id).waitFor()
    const luecke = await abstand(page, reise.days[ziel.dayIndex]!.id)
    assert.ok(luecke >= -1 && luecke < 60, String(luecke))
    await abschnitt(page, ziel.id).locator('xpath=ancestor::section[1]').locator('[data-plan-ueberblick]').click()
    await page.locator('[data-aufenthalt-teile]').waitFor()
  } finally { await page.close() }
})

test('21 Tage: die erste Woche ist offen, spätere Tage öffnen sich beim Anwählen', { timeout: 60_000 }, async () => {
  const reise = lang(21)
  const { page } = await oeffnen(390, { reise })
  try {
    const offen = () => page.locator('[data-ablauf-klappen]').evaluateAll((els) => els.filter((el) => el.getAttribute('aria-expanded') === 'true').length)
    assert.equal(await page.locator('[data-ablauf-tag]').count(), 21)
    assert.equal(await offen(), 7)
    await leiste(page).nth(17).click()
    await tagAdresse(page, 'lang-18')
    assert.equal(await offen(), 8)
    assert.equal(await ortKnopf(page, 'lang-18').isVisible(), true)
    await page.locator('[data-ablauf-alle]').click()
    assert.equal(await offen(), 21)
    await page.locator('[data-ablauf-alle]').click()
    assert.equal(await offen(), 0)
    const klappen = abschnitt(page, 'lang-3').locator('[data-ablauf-klappen]')
    await klappen.focus()
    await page.keyboard.press('Enter')
    assert.equal(await klappen.getAttribute('aria-expanded'), 'true')
    assert.equal(await passt(page), true)
  } finally { await page.close() }
})

for (const [breite, form] of [[1440, 'karte'], [390, 'voll']] as const) {
  test(`«Ort hinzufügen» an einem leeren Tag: eigener Ort, Idee, Escape und Fokus · ${breite}`, { timeout: 60_000 }, async () => {
    const reise = lang(4)
    const { page, fremd } = await oeffnen(breite, { reise })
    try {
      if (form === 'karte') await page.locator('.leaflet-container').waitFor()
      const karte = form === 'karte' ? await page.locator('.leaflet-container').elementHandle() : null
      await ortKnopf(page, 'lang-2').focus()
      await page.keyboard.press('Enter')
      await flaeche(page).waitFor()
      assert.equal(await flaeche(page).getAttribute('data-ort-flaeche'), form)
      assert.equal(await eingabe(page).evaluate((el) => el === document.activeElement), true)
      if (form === 'karte') assert.equal(await page.locator('.reise-karte').evaluate((el) => (el as HTMLElement).inert), true)
      await eingabe(page).fill('Markt am Fluss')
      await page.keyboard.press('Escape')
      await flaeche(page).waitFor({ state: 'detached' })
      await page.waitForFunction(() => document.activeElement?.hasAttribute('data-plan-ort'))
      assert.deepEqual(await titelAm(page, 'lang-2'), [], 'Schliessen speichert nichts')

      await ortKnopf(page, 'lang-2').click()
      assert.equal(await eingabe(page).inputValue(), 'Markt am Fluss', 'der Entwurf bleibt')
      await page.keyboard.press('Enter')
      await flaeche(page).waitFor({ state: 'detached' })
      const [punkt, ...rest] = await titelAm(page, 'lang-2')
      assert.equal(rest.length, 0)
      assert.deepEqual([punkt!.title, punkt!.kind, punkt!.startsAt], ['Markt am Fluss', 'activity', null])
      const meldung = abschnitt(page, 'lang-2').locator('[data-plan-erfolg]')
      await meldung.waitFor()
      assert.equal(await meldung.getByRole('button', { name: 'Bearbeiten' }).isVisible(), true)
      await page.waitForFunction(() => document.activeElement?.closest('[data-ablauf-tag]')?.getAttribute('data-ablauf-tag') === 'lang-2')

      await ortKnopf(page, 'lang-3').click()
      const ideen = page.locator('[data-ort-idee]')
      const anzahl = await ideen.count()
      if (anzahl > 0) {
        const name = (await ideen.first().getAttribute('data-ort-idee'))!
        await ideen.first().getByRole('button').click()
        await flaeche(page).waitFor({ state: 'detached' })
        assert.deepEqual((await titelAm(page, 'lang-3')).map((eintrag) => eintrag.title), [name])
        await ortKnopf(page, 'lang-4').click()
        assert.equal(await page.locator(`[data-ort-idee="${name}"]`).count(), 0, 'Geplantes wird nicht noch einmal vorgeschlagen')
      }
      if (karte) assert.equal(await karte.evaluate((el) => el.isConnected), true, 'die Karte wurde nicht neu geladen')
      assert.deepEqual(fremd, [])
    } finally { await page.close() }
  })
}

test('Ohne Karte steht «Ort hinzufügen» direkt am Tag; «Etwas anderes eintragen» führt zur bestehenden Auswahl', { timeout: 60_000 }, async () => {
  const reise = lang(3)
  const { page } = await oeffnen(1440, { reise: { ...reise, stages: reise.stages.map((etappe) => ({ ...etappe, latitude: null, longitude: null })) } as Trip })
  try {
    await ortKnopf(page, 'lang-2').click()
    assert.equal(await abschnitt(page, 'lang-2').locator('[data-ort-flaeche="inline"]').count(), 1)
    await page.locator('[data-ort-anderes]').click()
    await flaeche(page).waitFor({ state: 'detached' })
    await abschnitt(page, 'lang-2').getByText('Notiz', { exact: true }).first().click()
    await page.locator('[data-planpunkt-editor]').waitFor()
  } finally { await page.close() }
})

test('Schlägt das Speichern fehl, bleibt der Text stehen, und ein neuer Versuch gelingt', { timeout: 60_000 }, async () => {
  const { page } = await oeffnen(1440, { reise: lang(3) })
  try {
    await ortKnopf(page, 'lang-2').click()
    await eingabe(page).fill('Aussichtspunkt')
    await page.evaluate((key) => {
      const echt = Storage.prototype.setItem
      Object.assign(window, { __heil: () => { Storage.prototype.setItem = echt } })
      Storage.prototype.setItem = function (name, wert) { if (name === key) throw new DOMException('voll', 'QuotaExceededError'); return echt.call(this, name, wert) }
    }, SPEICHER)
    await flaeche(page).getByRole('button', { name: 'Eintragen', exact: true }).click()
    await page.locator('[data-ort-fehler]').waitFor()
    assert.equal(await eingabe(page).inputValue(), 'Aussichtspunkt')
    assert.deepEqual(await titelAm(page, 'lang-2'), [])
    await page.evaluate(() => (window as unknown as { __heil: () => void }).__heil())
    await flaeche(page).getByRole('button', { name: 'Eintragen', exact: true }).click()
    await flaeche(page).waitFor({ state: 'detached' })
    assert.deepEqual((await titelAm(page, 'lang-2')).map((punkt) => punkt.title), ['Aussichtspunkt'])
  } finally { await page.close() }
})

test('Parallele Klicks ergeben einen Eintrag; ein abgebrochener Versuch wird mit derselben Kennung wiederholt', { timeout: 60_000 }, async () => {
  const gebaut = await build({
    stdin: {
      resolveDir: process.cwd(), loader: 'tsx', contents: `
        import { createRoot } from 'react-dom/client'
        import OrtHinzufuegen from '@/components/trips/reiseplan/OrtHinzufuegen'
        import { useOrtHinzufuegen } from '@/components/trips/reiseplan/useOrtHinzufuegen'
        window.__rufe = []
        function Probe({ reise }) {
          const ort = useOrtHinzufuegen({ reise, onGespeichert: () => { window.__fertig = (window.__fertig ?? 0) + 1 },
            anlegen: (tagId, eingabe) => new Promise((ja, nein) => window.__rufe.push({ tagId, eingabe, ja, nein })) })
          const tag = reise.days[0]
          return <><button id="auf" onClick={() => ort.oeffnen(tag.id, '')}>auf</button>{ort.stand ? <OrtHinzufuegen form="inline" reise={reise} ohneTag={[]} tag={tag} etappe={reise.stages[0]}
            text={ort.text} laeuft={ort.laeuft} fehler={ort.fehler} onText={ort.setText} onEintragen={ort.eintragen} onAnderes={() => {}} onSchliessen={ort.schliessen} /> : null}</>
        }
        createRoot(document.getElementById('root')).render(<Probe reise={window.__reise} />)`,
    },
    bundle: true, write: false, format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, logLevel: 'silent',
  })
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } })
  page.setDefaultTimeout(8000)
  try {
    type Ruf = { tagId: string; eingabe: { title: string; clientRef: string }; ja: (wert: string | null) => void; nein: (grund: Error) => void }
    type Fenster = { __rufe: Ruf[]; __fertig?: number }
    const html = `<!doctype html><div id="root"></div><script>window.__reise=${JSON.stringify(lang(2)).replaceAll('<', '\\u003c')}</script>`
    await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.goto(server.origin)
    await page.addScriptTag({ content: gebaut.outputFiles[0]!.text })
    const rufe = () => page.evaluate(() => (window as unknown as Fenster).__rufe.map((ruf) => ruf.eingabe))
    await page.locator('#auf').click()
    await eingabe(page).fill('Hafen')
    await page.evaluate(() => {
      const knoepfe = [...document.querySelectorAll<HTMLButtonElement>('[data-ort-flaeche] form button, [data-ort-idee] button')]
      for (const knopf of [...knoepfe, ...knoepfe]) knopf.click()
    })
    await page.waitForFunction(() => document.querySelector('[data-ort-flaeche] form button')!.textContent!.includes('gespeichert'))
    assert.equal((await rufe()).length, 1, 'ein Speichervorgang trotz mehrerer Klicks')
    await page.keyboard.press('Escape')
    assert.equal(await flaeche(page).count(), 1, 'während des Speicherns bleibt die Fläche offen')
    await page.evaluate(() => (window as unknown as Fenster).__rufe[0]!.nein(new Error('Verbindung unterbrochen')))
    await page.locator('[data-ort-fehler]').waitFor()
    assert.equal(await eingabe(page).inputValue(), 'Hafen')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => (window as unknown as Fenster).__rufe.length === 2)
    const [erster, zweiter] = await rufe()
    assert.deepEqual([zweiter!.title, zweiter!.clientRef], ['Hafen', erster!.clientRef], 'derselbe Versuch, dieselbe Kennung')
    await page.evaluate(() => (window as unknown as Fenster).__rufe[1]!.ja(null))
    await flaeche(page).waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => (window as unknown as Fenster).__fertig), 1)
  } finally { await page.close() }
})

test('Ruhige Einträge: Name und Uhrzeit in der Zeile, Aktionen hinter «…», Einzelheiten im Eintrag', { timeout: 60_000 }, async () => {
  const reise = lang(3)
  const punkt = { ...mitOrten().days.flatMap((tag) => tag.items)[0]!, id: 'ruhig-1', dayId: 'lang-2', kind: 'activity' as const, title: 'Museum', note: 'Ausweis mitnehmen', startsAt: '10:30', endsAt: null, startsOn: null, endsOn: null }
  reise.days[1]!.items = [punkt]
  const { page } = await oeffnen(390, { reise })
  try {
    const zeile = page.locator('[data-plan-punkt="ruhig-1"]')
    assert.match(await zeile.innerText(), /Museum/)
    assert.match(await zeile.innerText(), /10:30/)
    assert.doesNotMatch(await zeile.innerText(), /Ausweis/)
    const [name, zeit] = await Promise.all([zeile.locator('strong').boundingBox(), zeile.locator('time').boundingBox()])
    assert.ok(name && zeit && (name.x + name.width <= zeit.x || zeit.y + zeit.height <= name.y), 'Name und Uhrzeit überdecken sich nicht')
    await zeile.getByRole('button', { name: /Aktionen|Weitere/ }).first().click()
    assert.equal(await zeile.getByRole('button', { name: /Nach oben|Nach unten/ }).count(), 0, 'RP-06 bleibt aus')
    await page.keyboard.press('Escape')
    await zeile.locator('strong').click()
    await page.getByText('Ausweis mitnehmen').first().waitFor()
  } finally { await page.close() }
})

/** Ein gespeicherter Flug mit Umstieg in London, an dem der Flughafen wechselt. */
function umsteigeflug(reise: Trip, tag: TripDay): TripDay['items'][number] {
  const ort = (airportCode: string, countryCode: string, city: string, country: string) => ({ airportCode, countryCode, city, country })
  const datum = tag.dayDate
  return { ...mitOrten().days.flatMap((eintrag) => eintrag.items)[0]!, id: 'flug-alt', dayId: tag.id, kind: 'flight', title: 'Zürich nach Bangkok', note: null, startsOn: datum, startsAt: '09:15', endsOn: null, endsAt: null, priceAmount: 640, priceCurrency: 'CHF',
    routeItinerary: { v: 1, type: 'flight_route_itinerary', legs: [{ segments: [
      { origin: ort('ZRH', 'CH', 'Zürich', 'Schweiz'), destination: ort('LHR', 'GB', 'London', 'Vereinigtes Königreich'), departureDate: datum, departureTime: '09:15', arrivalDate: datum, arrivalTime: '10:05' },
      { origin: ort('LGW', 'GB', 'London', 'Vereinigtes Königreich'), destination: ort('BKK', 'TH', 'Bangkok', 'Thailand'), departureDate: datum, departureTime: '15:00', arrivalDate: reise.days[tag.dayIndex]?.dayDate ?? null, arrivalTime: '09:20', surfaceFromAirportCode: 'LHR' },
    ] }] } }
}

test('Ein früher gespeicherter Flug mit Umstieg behält seine Route; der Preis steht im Eintrag', { timeout: 60_000 }, async () => {
  const reise = lang(3)
  reise.days[1]!.items = [umsteigeflug(reise, reise.days[1]!)]
  const { page } = await oeffnen(390, { reise })
  try {
    const zeile = page.locator('[data-plan-punkt="flug-alt"]')
    assert.match(await zeile.innerText(), /Zürich nach Bangkok/)
    assert.match(await zeile.innerText(), /Zürich → London · London → Bangkok/, 'Die gespeicherte Route bleibt ohne Öffnen sichtbar')
    assert.match(await zeile.innerText(), /09:15/)
    assert.doesNotMatch(await zeile.innerText(), /640/)
    await zeile.locator('strong').click()
    await page.locator('[data-workspace-detail]').getByText(/640/).first().waitFor()
    assert.equal(await passt(page), true)
  } finally { await page.close() }
})

test('Karte: «Ganze Reise» und Tag umschalten; die Auswahl bleibt hervorgehoben', { timeout: 60_000 }, async () => {
  const { page, fremd, reise } = await oeffnen(1440)
  try {
    await page.locator('.leaflet-container').waitFor()
    const umfang = page.getByRole('group', { name: 'Kartenausschnitt' })
    assert.equal(await umfang.count(), 0, 'ohne Auswahl gibt es nichts umzuschalten')
    await leiste(page).nth(1).click()
    await tagAdresse(page, reise.days[1]!.id)
    await umfang.waitFor()
    const knoepfe = umfang.getByRole('button')
    assert.equal(await knoepfe.count(), 2)
    assert.equal(await knoepfe.nth(1).getAttribute('aria-pressed'), 'true')
    await knoepfe.nth(0).focus()
    await page.keyboard.press('Enter')
    assert.equal(await knoepfe.nth(0).getAttribute('aria-pressed'), 'true')
    await leiste(page).nth(9).click()
    await tagAdresse(page, reise.days[9]!.id)
    assert.equal(await knoepfe.nth(0).getAttribute('aria-pressed'), 'true', 'die Wahl gilt auch für den nächsten Tag')
    // Vom Pin in den Plan: Das Ziel auf der Karte wählt dessen ersten Tag.
    const phuket = reise.days.find((tag) => tag.stageId === 'stage-hkt')!.id
    await page.locator('.leaflet-marker-icon').filter({ hasText: '3' }).first().click()
    await tagAdresse(page, phuket)
    assert.equal(await abschnitt(page, phuket).getAttribute('data-gewaehlt'), 'true')
    const luecke = await abstand(page, phuket)
    assert.ok(luecke >= -1 && luecke < 60, `der Plan springt mit: ${luecke}`)
    assert.deepEqual(fremd, [])
  } finally { await page.close() }
})

test('Direkt geöffnet steht der gewählte Tag oben, und der Wochentag bleibt auch gross auf einer Zeile', { timeout: 90_000 }, async () => {
  for (const [breite, schrift, hoechstens] of [[320, 16, 150], [390, 16, 150], [390, 24, 60], [320, 32, 60], [390, 32, 60], [900, 32, 60], [1440, 16, 100], [1440, 32, 60]] as const) {
    const reise = lang(9)
    const { page } = await oeffnen(breite, { reise, schrift, query: '?ansicht=plan&tag=lang-4' })
    try {
      const tag = abschnitt(page, 'lang-4')
      await tag.waitFor()
      await page.waitForFunction(({ grenze }) => {
        const oben = document.querySelector('[data-ablauf-tag="lang-4"]')!.getBoundingClientRect().top
        return oben >= 0 && oben <= grenze
      }, { grenze: hoechstens })
      const zeilen = await page.locator('.ablauf-name').evaluateAll((namen) => namen.map((name) => Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight))))
      assert.deepEqual(zeilen, zeilen.map(() => 1), `${breite} ${schrift}`)
      assert.equal(await passt(page), true, `${breite} ${schrift}`)
    } finally { await page.close() }
  }
})

test('Nach dem Öffnen hält der Plan den Tag nur, bis jemand scrollt', { timeout: 60_000 }, async () => {
  const { page } = await oeffnen(1440, { reise: lang(9), query: '?ansicht=plan&tag=lang-5' })
  try {
    await abschnitt(page, 'lang-5').waitFor()
    await page.mouse.move(400, 500)
    await page.mouse.wheel(0, -400)
    await page.waitForTimeout(200)
    const stand = await page.evaluate(() => window.scrollY)
    await page.evaluate(() => { document.body.style.paddingBottom = '40px' })
    await page.waitForTimeout(200)
    assert.equal(await page.evaluate(() => window.scrollY), stand)
  } finally { await page.close() }
})

test('200 % Schrift, langer Ortsname, hell und dunkel: nichts scrollt seitlich', { timeout: 90_000 }, async () => {
  const reise = lang(9)
  reise.stages[0]!.name = 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch'
  reise.days[1]!.items = [{ ...mitOrten().days.flatMap((tag) => tag.items)[0]!, id: 'weit-1', dayId: 'lang-2', kind: 'activity', title: 'Donaudampfschifffahrtsgesellschaftsmuseum', startsAt: '10:30' }]
  assert.equal(TAGESFARBEN.length, 8)
  for (const breite of [320, 390, 900, 1440]) for (const dunkel of [false, true]) {
    const { page } = await oeffnen(breite, { reise, schrift: 32, dunkel })
    try {
      assert.equal(await passt(page), true, `${breite} ${dunkel}`)
      await ortKnopf(page, 'lang-2').click()
      await flaeche(page).waitFor()
      assert.equal(await passt(page), true, `${breite} ${dunkel} offen`)
      assert.equal(await flaeche(page).evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true, `${breite} ${dunkel} Fläche`)
      const knopf = await flaeche(page).getByRole('button', { name: 'Eintragen', exact: true }).boundingBox()
      assert.ok(knopf && knopf.x >= 0 && knopf.x + knopf.width <= breite, `${breite} ${dunkel} Eintragen`)
    } finally { await page.close() }
  }
})

/** Die echte Kontoansicht; nur die Serveraktionen sind ersetzt. Gespeichert wird wie in der Datenbank je Kennung genau einmal. */
const kontoAktionen: Plugin = {
  name: 'konto-aktionen',
  setup(bau) {
    bau.onResolve({ filter: /^ablauf-konto$/ }, () => ({ path: 'ablauf-konto', namespace: 'ablauf-konto' }))
    bau.onLoad({ filter: /.*/, namespace: 'ablauf-konto' }, () => ({ loader: 'tsx', resolveDir: process.cwd(), contents: `
      import { createRoot } from 'react-dom/client'
      import WorkspaceShell from '@/components/workspace/WorkspaceShell'
      import KontoArbeitsbereich from '@/components/trips/KontoArbeitsbereich'
      const reise = JSON.parse(localStorage.getItem('pruef-konto'))
      createRoot(document.getElementById('root')).render(<WorkspaceShell><KontoArbeitsbereich reise={reise} ohneTag={[]} officialEvaluations={[]} /></WorkspaceShell>)` }))
    bau.onResolve({ filter: /^@\/lib\/trips\/aktionen$/ }, () => ({ path: 'aktionen', namespace: 'konto-aktionen' }))
    // Wie Next: Dateien mit 'use server' kommen nie ins Bündel, auch nicht die übrigen.
    bau.onResolve({ filter: /^(@\/|\.)/ }, (args) => {
      const stamm = args.path.startsWith('@/') ? join(process.cwd(), args.path.slice(2)) : join(args.resolveDir, args.path)
      const datei = [`${stamm}.ts`, `${stamm}.tsx`].find((pfad) => existsSync(pfad))
      if (!datei || args.path === '@/lib/trips/aktionen' || !/^(?:\s|\/\/.*\n|\/\*[\s\S]*?\*\/)*['"]use server['"]/.test(readFileSync(datei, 'utf8'))) return undefined
      return { path: datei, namespace: 'server-aktion' }
    })
    bau.onLoad({ filter: /.*/, namespace: 'server-aktion' }, (args) => ({ loader: 'js', contents: [...readFileSync(args.path, 'utf8').matchAll(/^export async function (\w+)/gm)]
      .map((treffer) => `export async function ${treffer[1]}() { return { ok: false, meldung: '', message: '' } }`).join('\n') }))
    bau.onLoad({ filter: /.*/, namespace: 'konto-aktionen' }, () => {
      const namen = [...readFileSync('lib/trips/aktionen.ts', 'utf8').matchAll(/^export async function (\w+)/gm)].map((treffer) => treffer[1]!)
      const lesen = "JSON.parse(localStorage.getItem('pruef-konto'))"
      return { loader: 'js', contents: `
        window.__konto = { rufe: [], tor: null }
        const schreiben = (reise) => { localStorage.setItem('pruef-konto', JSON.stringify(reise)); return { ok: true, wert: reise } }
        export async function planpunktAnlegen(eingabe) {
          window.__konto.rufe.push(eingabe)
          const ausgang = await new Promise((weiter) => { window.__konto.tor = weiter })
          if (ausgang === 'absage') return { ok: false, meldung: 'Der Punkt konnte nicht gespeichert werden.' }
          const reise = ${lesen}, tag = reise.days.find((t) => t.id === eingabe.dayId), id = 'item-' + eingabe.clientRef
          if (!tag.items.some((p) => p.id === id)) tag.items.push({ ...window.__vorlage, id, dayId: tag.id, kind: eingabe.kind, title: eingabe.title, note: eingabe.note ?? null, startsOn: eingabe.startsOn ?? null, startsAt: null, endsOn: null, endsAt: null, priceAmount: null, priceCurrency: null })
          const antwort = schreiben(reise)
          if (ausgang === 'abbruch-nachher') throw new Error('Verbindung unterbrochen')
          return antwort
        }
        export async function planpunktEntfernen({ itemId }) {
          const reise = ${lesen}
          for (const tag of reise.days) tag.items = tag.items.filter((p) => p.id !== itemId)
          return schreiben(reise)
        }
        ${namen.filter((name) => name !== 'planpunktAnlegen' && name !== 'planpunktEntfernen').map((name) => `export async function ${name}() { return { ok: false, meldung: 'nicht Teil dieser Prüfung' } }`).join('\n')}` }
    })
  },
}

test('Kontoreise: langsames Speichern, Absage und Abbruch nach dem Speichern ergeben genau einen Eintrag', { timeout: 90_000 }, async () => {
  const html = dokument(css, await bundeln(false, 'ablauf-konto', [kontoAktionen, kontoAttrappe]))
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'de-CH', reducedMotion: 'reduce' })
  page.setDefaultTimeout(8000)
  type Konto = { __konto: { rufe: { clientRef: string; title: string }[]; tor: ((ausgang: string) => void) | null } }
  const weiter = async (anzahl: number, ausgang: string) => {
    await page.waitForFunction((n) => (window as unknown as Konto).__konto.rufe.length === n && (window as unknown as Konto).__konto.tor, anzahl)
    await page.evaluate((wert) => { const konto = (window as unknown as Konto).__konto; const tor = konto.tor!; konto.tor = null; tor(wert) }, ausgang)
  }
  const gespeichert = () => page.evaluate(() => (JSON.parse(localStorage.getItem('pruef-konto')!) as Trip).days[1]!.items.map((punkt) => punkt.title))
  const reise = lang(4)
  reise.days[2]!.items = [umsteigeflug(reise, reise.days[2]!)]
  try {
    await page.route('**/*', (route) => route.request().resourceType() === 'document' ? route.fulfill({ contentType: 'text/html', body: html }) : new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort())
    await page.addInitScript(({ trip, vorlage }) => {
      if (!localStorage.getItem('pruef-konto')) localStorage.setItem('pruef-konto', JSON.stringify(trip))
      Object.assign(window, { __vorlage: vorlage })
    }, { trip: reise, vorlage: mitOrten().days.flatMap((tag) => tag.items)[0]! })
    await page.goto(`${server.origin}/reisen/trip-white-mint?ansicht=plan`)
    // Der Flughafenwechsel bleibt auch beim ruhigen Eintrag ohne Öffnen sichtbar.
    assert.match(await abschnitt(page, 'lang-3').locator('[data-plan-flughafenwechsel]').innerText(), /LHR[\s\S]*LGW/)
    await ortKnopf(page, 'lang-2').click()
    await eingabe(page).fill('Stadtpark')
    const eintragen = flaeche(page).locator('form button')
    await eintragen.dblclick()
    await eintragen.click({ force: true })
    await weiter(1, 'absage')
    await page.locator('[data-ort-fehler]').waitFor()
    assert.equal(await eingabe(page).inputValue(), 'Stadtpark')
    assert.deepEqual(await gespeichert(), [])
    await eintragen.click()
    await weiter(2, 'abbruch-nachher')
    await page.locator('[data-ort-fehler]').waitFor()
    assert.equal(await eingabe(page).inputValue(), 'Stadtpark')
    await eintragen.click()
    await weiter(3, 'ja')
    await flaeche(page).waitFor({ state: 'detached' })
    const refs = await page.evaluate(() => (window as unknown as Konto).__konto.rufe.map((ruf) => ruf.clientRef))
    assert.equal(new Set(refs).size, 1)
    assert.deepEqual(await gespeichert(), ['Stadtpark'])
    await abschnitt(page, 'lang-2').locator('[data-plan-punkt]').waitFor()
    await page.reload()
    await abschnitt(page, 'lang-2').locator('[data-plan-punkt]').waitFor()
    assert.equal(await abschnitt(page, 'lang-2').locator('[data-plan-punkt]').count(), 1, 'auch nach dem Neuladen')

    // Entfernen mit Rückfrage; der Fokus bleibt an diesem Tag.
    const zeile = abschnitt(page, 'lang-2').locator('[data-plan-punkt]')
    await zeile.getByRole('button', { name: /Aktionen/ }).click()
    await zeile.getByRole('button', { name: /[Ll]öschen|Entfernen/ }).first().click()
    assert.deepEqual(await gespeichert(), ['Stadtpark'], 'zuerst kommt die Rückfrage')
    await zeile.getByRole('button', { name: /[Ll]öschen|Entfernen/ }).first().click()
    await abschnitt(page, 'lang-2').locator('[data-plan-erfolg]').getByText('ist gelöscht').waitFor()
    assert.deepEqual(await gespeichert(), [])
    await page.waitForFunction(() => document.activeElement?.closest('[data-ablauf-tag]')?.getAttribute('data-ablauf-tag') === 'lang-2')
    // Die Kontoansicht liest nach dem Entfernen neu vom Server; hier steht das Neuladen dafür.
    await page.reload()
    await ortKnopf(page, 'lang-2').waitFor()
    assert.equal(await zeile.count(), 0)
  } finally { await page.close() }
})

for (const schriftart of ['Systemschrift', 'DejaVu Sans']) {
  test(`320 px bei 200 %: alle Wochentage sind vollständig sichtbar und bedienbar · ${schriftart}`, async () => {
    // Wie in CI #5589 fallen der zweite und der neunte Tag auf einen Donnerstag.
    const reise = lang(9)
    reise.days.forEach((tag, i) => { tag.dayDate = new Date(Date.UTC(2027, 2, 3 + i)).toISOString().slice(0, 10) })
    reise.startDate = reise.stages[0]!.arrivalDate = reise.days[0]!.dayDate
    reise.endDate = reise.stages[0]!.departureDate = reise.days[8]!.dayDate
    const { page } = await oeffnen(320, { reise, schrift: 32 })
    try {
      if (schriftart === 'DejaVu Sans') await page.addStyleTag({ content: '.ablauf-tagkopf button { font-family: "DejaVu Sans", Arial, sans-serif }' })
      await page.evaluate(() => document.fonts.ready)
      const donnerstag = abschnitt(page, 'lang-2')
      const klappen = donnerstag.locator('[data-ablauf-klappen]')
      const waehlen = donnerstag.locator('[data-ablauf-waehlen]')
      await klappen.focus()
      await page.keyboard.press('Tab')
      assert.ok(await waehlen.evaluate(el => el.matches(':focus-visible') && parseFloat(getComputedStyle(el).outlineWidth) > 0))
      await page.keyboard.press('Enter')
      await tagAdresse(page, 'lang-2')
      assert.equal(await waehlen.getAttribute('aria-current'), 'date')
      await page.keyboard.press('Shift+Tab')
      assert.ok(await klappen.evaluate(el => el.matches(':focus-visible') && parseFloat(getComputedStyle(el).outlineWidth) > 0))
      for (const offen of ['false', 'true']) {
        await page.keyboard.press('Enter')
        assert.equal(await klappen.getAttribute('aria-expanded'), offen)
      }

      const namen = page.locator('.ablauf-name')
      assert.deepEqual(await namen.allTextContents(), ['Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag'])
      assert.equal(await donnerstag.locator('.ablauf-datum').textContent(), 'Do4')
      assert.equal(await donnerstag.locator('.ablauf-gewaehlt').count(), 1)
      for (const name of await namen.all()) {
        const messung = await name.evaluate(el => {
          const kopf = el.closest('.ablauf-tagkopf')!
          kopf.scrollIntoView({ block: 'center', behavior: 'instant' })
          const text = document.createRange()
          text.selectNodeContents(el)
          const wort = text.getBoundingClientRect()
          const platz = el.getBoundingClientRect()
          const felder = [el, ...kopf.querySelectorAll('.ablauf-klappen, .ablauf-datum, .ablauf-gewaehlt, .ablauf-umfang')]
          const frei = felder.every((feld, i) => {
            const r = feld.getBoundingClientRect()
            return feld.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
              r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
              [r.left + 1, r.right - 1].every(x => feld.contains(document.elementFromPoint(x, r.top + r.height / 2))) &&
              felder.slice(i + 1).every(anderes => {
                const s = anderes.getBoundingClientRect()
                return r.right <= s.left || s.right <= r.left || r.bottom <= s.top || s.bottom <= r.top
              })
          })
          return { name: el.textContent, zeilen: text.getClientRects().length, schrift: getComputedStyle(el).fontSize,
            passt: wort.width > 0 && wort.left >= platz.left && wort.right <= platz.right && frei }
        })
        assert.equal(messung.schrift, '44px', messung.name)
        assert.equal(messung.zeilen, 1, messung.name)
        assert.ok(messung.passt, messung.name)
      }
      assert.equal(await passt(page), true)
    } finally { await page.close() }
  })
}

test('Ohne Zeitraum bricht ein langer eigener Tagesname bei 320 px und 200 % um', async () => {
  const reise = lang(1)
  const titel = 'Unterwegs im Donaudampfschifffahrtsgesellschaftsmuseum'
  reise.startDate = reise.endDate = null
  reise.stages[0]!.arrivalDate = reise.stages[0]!.departureDate = null
  reise.days[0]!.dayDate = null
  reise.days[0]!.title = titel
  const { page } = await oeffnen(320, { reise, schrift: 32 })
  try {
    const name = page.locator('.ablauf-name')
    assert.equal(await name.textContent(), titel)
    assert.ok(await name.evaluate(el => {
      const text = document.createRange()
      text.selectNodeContents(el)
      const knopf = el.closest('button')!.getBoundingClientRect()
      const unten = el.nextElementSibling!.getBoundingClientRect().top
      const zeilen = [...text.getClientRects()]
      return zeilen.length > 1 && el.scrollWidth <= el.clientWidth && zeilen.every(r =>
        r.left >= knopf.left && r.right <= knopf.right && r.top >= knopf.top && r.bottom <= unten)
    }))
    assert.equal(await passt(page), true)
  } finally { await page.close() }
})
