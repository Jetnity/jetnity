import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import type { Plugin } from 'esbuild'
import type { Browser, Page } from 'playwright'

import { kontoAttrappe, kuenftigeReise, motorStarten, SPEICHER, werkbankServer } from '@/lib/trips/organisieren/browser-werkbank'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { reiseideen } from '@/lib/trips/reiseideen'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type { Trip, TripDay, TripStage } from '@/types/trips'

let browser: Browser
let css: string
let server: Awaited<ReturnType<typeof werkbankServer>>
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

const ZIELE = [
  ['tyo', 'Tokyo', 'geonames:1850147', 35.69, 139.69],
  ['kyo', 'Kyoto', 'geonames:1857910', 35.02, 135.75],
  ['osa', 'Osaka', 'geonames:1853909', 34.69, 135.5],
] as const

/** Zwei Tage je Ziel, alle leer. Osaka hat keine Ideen. */
function japan(): Trip {
  const basis = kuenftigeReise()
  const beginn = Date.parse(`${basis.startDate}T12:00:00Z`)
  const datum = (i: number) => new Date(beginn + i * 86_400_000).toISOString().slice(0, 10)
  const stages: TripStage[] = ZIELE.map(([id, name, placeId, latitude, longitude], i) => ({
    ...basis.stages[0]!, id, position: i + 1, name, placeId, countryCode: 'JP', latitude, longitude, arrivalDate: datum(i * 2), departureDate: datum(i * 2 + 2),
  }))
  const days: TripDay[] = ZIELE.flatMap(([id], i) => [0, 1].map((j) => ({
    ...basis.days[0]!, id: `${id}-${j + 1}`, dayIndex: i * 2 + j + 1, dayDate: datum(i * 2 + j), stageId: id, title: '', items: [],
  })))
  return { ...basis, title: 'Japan', endDate: datum(5), stages, days, ohneTag: [] }
}

const TOKIO = reiseideen({ name: 'Tokyo', countryCode: 'JP', placeId: 'geonames:1850147' })
const KYOTO = reiseideen({ name: 'Kyoto', countryCode: 'JP', placeId: 'geonames:1857910' })

async function oeffnen(breite: number, query: string, { schrift = 16, dunkel = false, reise = japan() }: { schrift?: number; dunkel?: boolean; reise?: Trip } = {}) {
  const page = await browser.newPage({ viewport: { width: breite, height: 900 }, locale: 'de-CH', reducedMotion: 'reduce', colorScheme: dunkel ? 'dark' : 'light' })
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
  return { page, fremd }
}

const ziel = (page: Page, id: string) => page.locator(`[data-entdecken-ziel="${id}"]`)
const ortKnopf = (page: Page, id: string) => page.locator(`[data-ablauf-tag="${id}"] [data-plan-ort]`)
const flaeche = (page: Page) => page.locator('[data-ort-flaeche]')
const titelAm = (page: Page, id: string) => page.evaluate(({ key, id }) => {
  const reise = JSON.parse(localStorage.getItem(key)!) as { days: { id: string; items: { title: string }[] }[] }
  return reise.days.find((tag) => tag.id === id)!.items.map((punkt) => punkt.title)
}, { key: SPEICHER, id })
const passt = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)

test('Übersicht: Ideen stehen je Ziel, Osaka führt ehrlich zu «Organisieren»', { timeout: 60_000 }, async () => {
  const { page, fremd } = await oeffnen(1440, '')
  try {
    await ziel(page, 'tyo').waitFor()
    assert.deepEqual(await page.locator('[data-entdecken-ziel] h3').allTextContents(), ['Tokio', 'Kyoto'])
    assert.equal(await ziel(page, 'tyo').locator('[data-entdecken-idee]').count(), 4)
    const alle = ziel(page, 'kyo').getByRole('button', { name: `Alle ${KYOTO.length} Ideen für Kyoto anzeigen` })
    await alle.focus()
    await page.keyboard.press('Enter')
    assert.equal(await ziel(page, 'kyo').locator('[data-entdecken-idee]').count(), KYOTO.length)
    assert.equal(await ziel(page, 'tyo').locator('[data-entdecken-idee]').count(), 4, 'jedes Ziel klappt für sich auf')
    assert.match((await page.locator('[data-entdecken-ohne]').textContent())!, /Noch keine Ideen von Jetnity für Osaka\./)
    assert.equal(await page.locator('[data-entdecken-ziel] img').count(), 0, 'ohne Foto steht das neutrale Motiv, kein Ersatzbild')
    await page.getByRole('button', { name: 'Aktivitäten suchen' }).click()
    await page.waitForFunction(() => new URL(location.href).searchParams.get('ansicht') === 'organisieren')
    assert.deepEqual(fremd, [])
  } finally { await page.close() }
})

test('Übersicht: «Eintragen» belegt den gewählten Tag vor; danach ist die Idee ausgeblendet', { timeout: 60_000 }, async () => {
  const { page } = await oeffnen(1440, '?ansicht=plan&tag=kyo-2')
  const idee = KYOTO[0]!
  try {
    await page.locator('[data-plan-ablauf]').waitFor()
    await page.getByRole('button', { name: 'Übersicht', exact: true }).first().click()
    await ziel(page, 'kyo').getByRole('button', { name: `${idee.name} eintragen` }).click()
    const editor = page.locator('[data-planpunkt-editor]')
    await editor.waitFor()
    assert.equal(await editor.getByLabel('Titel').inputValue(), idee.name)
    await editor.getByRole('button', { name: 'Speichern', exact: true }).click()
    await editor.waitFor({ state: 'detached' })
    assert.deepEqual(await titelAm(page, 'kyo-2'), [idee.name])
    await page.getByRole('button', { name: 'Übersicht', exact: true }).first().click()
    await ziel(page, 'kyo').waitFor()
    assert.equal(await page.locator(`[data-entdecken-idee="${idee.name}"]`).count(), 0)
  } finally { await page.close() }
})

for (const breite of [1440, 390]) {
  test(`Plan: eine Idee kommt genau einmal an den gewählten Tag und verschwindet überall · ${breite}`, { timeout: 60_000 }, async () => {
    const { page, fremd } = await oeffnen(breite, '?ansicht=plan')
    const name = TOKIO[0]!.name
    try {
      await ortKnopf(page, 'tyo-2').click()
      assert.deepEqual(await page.locator('[data-ort-idee]').evaluateAll((alle) => alle.map((el) => el.getAttribute('data-ort-idee'))), TOKIO.map((idee) => idee.name))
      await flaeche(page).locator('input').fill('Mein Entwurf')
      await page.evaluate((wert) => {
        const knopf = document.querySelector<HTMLButtonElement>(`[data-ort-idee="${wert}"] button`)!
        knopf.click(); knopf.click(); knopf.click()
      }, name)
      await flaeche(page).waitFor({ state: 'detached' })
      assert.deepEqual(await titelAm(page, 'tyo-2'), [name])
      assert.deepEqual(await titelAm(page, 'tyo-1'), [])
      await ortKnopf(page, 'tyo-1').click()
      assert.equal(await page.locator(`[data-ort-idee="${name}"]`).count(), 0, 'auch an einem anderen Tag nicht mehr')
      await page.keyboard.press('Escape')
      await flaeche(page).waitFor({ state: 'detached' })
      await ortKnopf(page, 'tyo-2').click()
      assert.equal(await flaeche(page).locator('input').inputValue(), 'Mein Entwurf', 'der eigene Text bleibt')
      assert.deepEqual(fremd, [])
    } finally { await page.close() }
  })
}

test('Plan: Scheitert das Speichern einer Idee, bleibt alles stehen; der neue Versuch gelingt einmal', { timeout: 60_000 }, async () => {
  const { page } = await oeffnen(1440, '?ansicht=plan')
  const name = KYOTO[1]!.name
  const hinzufuegen = page.locator(`[data-ort-idee="${name}"] button`)
  try {
    await ortKnopf(page, 'kyo-1').click()
    await flaeche(page).locator('input').fill('Abendessen am Fluss')
    await page.evaluate((key) => {
      const echt = Storage.prototype.setItem
      Object.assign(window, { __heil: () => { Storage.prototype.setItem = echt } })
      Storage.prototype.setItem = function (feld, wert) { if (feld === key) throw new DOMException('voll', 'QuotaExceededError'); return echt.call(this, feld, wert) }
    }, SPEICHER)
    await hinzufuegen.click()
    await page.locator('[data-ort-fehler]').waitFor()
    assert.equal(await flaeche(page).locator('input').inputValue(), 'Abendessen am Fluss')
    assert.equal(await hinzufuegen.count(), 1, 'nicht gespeichert heisst weiter angeboten')
    await page.evaluate(() => (window as unknown as { __heil: () => void }).__heil())
    await hinzufuegen.click()
    await flaeche(page).waitFor({ state: 'detached' })
    assert.deepEqual(await titelAm(page, 'kyo-1'), [name])
  } finally { await page.close() }
})

test('Plan: Ohne Ideen steht das da, mit dem Weg zu «Organisieren»; sind alle geplant, ebenso', { timeout: 60_000 }, async () => {
  const reise = japan()
  const geplant: Trip = { ...reise, days: reise.days.map((tag) => tag.id !== 'tyo-1' ? tag : {
    ...tag, items: TOKIO.map((idee, i) => n12Punkt({ id: `idee-${i}`, kind: 'activity', title: idee.name, dayId: 'tyo-1', stageId: 'tyo', position: i + 1 })),
  }) }
  const { page } = await oeffnen(1440, '?ansicht=plan', { reise: geplant })
  try {
    await ortKnopf(page, 'tyo-2').click()
    assert.match((await page.locator('[data-ort-ohne-ideen]').textContent())!, /Alle Ideen für Tokio stehen schon in deiner Reise\./)
    await page.keyboard.press('Escape')
    await flaeche(page).waitFor({ state: 'detached' })
    await ortKnopf(page, 'osa-1').click()
    assert.match((await page.locator('[data-ort-ohne-ideen]').textContent())!, /Für Osaka hat Jetnity noch keine Ideen\. Weitere Aktivitäten findest du unter «Organisieren»\./)
    await flaeche(page).getByRole('button', { name: 'Aktivitäten suchen' }).click()
    await page.waitForFunction(() => new URL(location.href).searchParams.get('ansicht') === 'organisieren')
  } finally { await page.close() }
})

test('320 und 390 px bei 200 % Schrift, hell und dunkel: Ideen sind ganz lesbar und bedienbar', { timeout: 90_000 }, async () => {
  for (const [breite, dunkel] of [[320, false], [390, true]] as const) {
    for (const query of ['', '?ansicht=plan']) {
      const { page } = await oeffnen(breite, query, { schrift: 32, dunkel })
      try {
        if (query) await ortKnopf(page, 'kyo-1').click()
        else await ziel(page, 'kyo').getByRole('button', { name: /^Alle/ }).click()
        const bereich = query ? '[data-ort-idee]' : '[data-entdecken-idee]'
        await page.locator(bereich).first().waitFor()
        assert.equal(await passt(page), true, `${breite} ${query}`)
        const fehler = await page.locator(bereich).evaluateAll((karten) => karten.flatMap((karte) => [karte, ...karte.querySelectorAll('*')].flatMap((el) => {
          const r = el.getBoundingClientRect()
          const zuBreit = el instanceof HTMLElement && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline'
          const klein = el instanceof HTMLButtonElement && r.height < 44
          return r.right > innerWidth + 1 || r.left < -1 || zuBreit || klein ? [`${el.tagName} ${el.textContent?.slice(0, 40)}`] : []
        })))
        assert.deepEqual(fehler, [], `${breite} ${query}`)
      } finally { await page.close() }
    }
  }
})

/** Die echte Kontoansicht. Ersetzt sind nur die Serveraktionen; gespeichert wird je Kennung genau einmal. */
const kontoIdeen: Plugin = {
  name: 'konto-ideen',
  setup(bau) {
    bau.onResolve({ filter: /^ideen-konto$/ }, () => ({ path: 'ideen-konto', namespace: 'ideen-konto' }))
    bau.onLoad({ filter: /.*/, namespace: 'ideen-konto' }, () => ({ loader: 'tsx', resolveDir: process.cwd(), contents: `
      import { createRoot } from 'react-dom/client'
      import WorkspaceShell from '@/components/workspace/WorkspaceShell'
      import KontoArbeitsbereich from '@/components/trips/KontoArbeitsbereich'
      createRoot(document.getElementById('root')).render(<WorkspaceShell><KontoArbeitsbereich reise={JSON.parse(localStorage.getItem('pruef-konto'))} ohneTag={[]} officialEvaluations={[]} /></WorkspaceShell>)` }))
    // Wie Next: Dateien mit 'use server' kommen nie ins Bündel.
    bau.onResolve({ filter: /^(@\/|\.)/ }, (args) => {
      const stamm = args.path.startsWith('@/') ? join(process.cwd(), args.path.slice(2)) : join(args.resolveDir, args.path)
      const datei = [`${stamm}.ts`, `${stamm}.tsx`].find((pfad) => existsSync(pfad))
      if (!datei || !/^(?:\s|\/\/.*\n|\/\*[\s\S]*?\*\/)*['"]use server['"]/.test(readFileSync(datei, 'utf8'))) return undefined
      return { path: datei, namespace: 'konto-ideen' }
    })
    bau.onLoad({ filter: /.*/, namespace: 'konto-ideen' }, (args) => {
      const namen = [...readFileSync(args.path, 'utf8').matchAll(/^export async function (\w+)/gm)].map((treffer) => treffer[1]!)
      return { loader: 'js', contents: namen.map((name) => name !== 'planpunktAnlegen'
        ? `export async function ${name}() { return { ok: false, meldung: 'nicht Teil dieser Prüfung', message: '' } }`
        : `export async function planpunktAnlegen(eingabe) {
            (window.__rufe ??= []).push(eingabe)
            await new Promise((weiter) => setTimeout(weiter, 300))
            if (window.__rufe.length === 1) return { ok: false, meldung: 'Der Punkt konnte nicht gespeichert werden.' }
            const reise = JSON.parse(localStorage.getItem('pruef-konto')), tag = reise.days.find((t) => t.id === eingabe.dayId), id = 'item-' + eingabe.clientRef
            if (!tag.items.some((p) => p.id === id)) tag.items.push({ ...window.__vorlage, id, dayId: tag.id, kind: eingabe.kind, title: eingabe.title, startsOn: eingabe.startsOn ?? null })
            localStorage.setItem('pruef-konto', JSON.stringify(reise))
            return { ok: true, wert: reise }
          }`).join('\n') }
    })
  },
}

let kontoHtml: string | undefined
async function kontoOeffnen(breite: number, query: string, reise: Trip) {
  const html = kontoHtml ??= dokument(css, await bundeln(false, 'ideen-konto', [kontoIdeen, kontoAttrappe]))
  const page = await browser.newPage({ viewport: { width: breite, height: 900 }, locale: 'de-CH', reducedMotion: 'reduce' })
  page.setDefaultTimeout(8000)
  const fremd: string[] = []
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin !== server.origin) {
      fremd.push(route.request().url())
      return route.abort()
    }
    return route.request().resourceType() === 'document' ? route.fulfill({ contentType: 'text/html', body: html }) : route.continue()
  })
  await page.addInitScript(({ trip, vorlage }) => {
    if (!localStorage.getItem('pruef-konto')) localStorage.setItem('pruef-konto', JSON.stringify(trip))
    Object.assign(window, { __vorlage: vorlage })
  }, { trip: reise, vorlage: n12Punkt({ id: 'vorlage', kind: 'activity', title: 'Vorlage', dayId: 'tyo-2', position: 1, priceAmount: null, priceCurrency: null }) })
  await page.goto(`${server.origin}/reisen/trip-white-mint${query}`)
  return { page, fremd }
}

test('Kontoreise: Eine Idee steht nach Doppelklick, Absage und neuem Versuch genau einmal am Tag, auch nach dem Neuladen', { timeout: 90_000 }, async () => {
  const { page, fremd } = await kontoOeffnen(1440, '?ansicht=plan', japan())
  const name = TOKIO[1]!.name
  const idee = () => flaeche(page).locator('li', { hasText: name }).getByRole('button')
  const amTag = () => page.evaluate(() => (JSON.parse(localStorage.getItem('pruef-konto')!) as Trip).days.map((tag) => tag.items.map((punkt) => punkt.title)))
  try {
    await ortKnopf(page, 'tyo-2').click()
    await idee().dblclick()
    await page.locator('[data-ort-fehler]').waitFor()
    assert.deepEqual((await amTag()).flat(), [])
    await idee().dblclick()
    await flaeche(page).waitFor({ state: 'detached' })
    const punkte = page.locator('[data-ablauf-tag="tyo-2"] [data-plan-punkt]')
    await punkte.waitFor()
    const refs = await page.evaluate(() => (window as unknown as { __rufe: { clientRef: string }[] }).__rufe.map((ruf) => ruf.clientRef))
    assert.deepEqual([refs.length, new Set(refs).size], [2, 1], 'ein Ruf je Versuch, beide mit derselben Kennung')
    assert.deepEqual(await amTag(), [[], [name], [], [], [], []])
    await page.reload()
    await punkte.waitFor()
    assert.equal(await punkte.count(), 1)
    await ortKnopf(page, 'tyo-1').click()
    await flaeche(page).waitFor()
    assert.equal(await idee().count(), 0, 'geplant heisst nicht mehr vorgeschlagen')
    assert.deepEqual(fremd, [])
  } finally { await page.close() }
})

/** Kyoto kann beim ersten Besuch ohne Tage bleiben und nach Osaka erneut vorkommen. */
function aufenthalte(ersterMitTagen: boolean, wiederkehr: boolean): Trip {
  const reise = japan()
  const beginn = Date.parse(`${reise.startDate}T12:00:00Z`)
  const datum = (i: number) => new Date(beginn + i * 86_400_000).toISOString().slice(0, 10)
  const etappen = wiederkehr ? [...reise.stages, { ...reise.stages[1]!, id: 'kyoB', position: 4 }] : reise.stages
  const days: TripDay[] = []
  const stages = etappen.map((etappe) => {
    if (etappe.id === 'kyo' && !ersterMitTagen) return { ...etappe, arrivalDate: null, departureDate: null }
    const arrivalDate = datum(days.length)
    for (const nr of [1, 2]) {
      days.push({ ...reise.days[0]!, id: `${etappe.id}-${nr}`, dayIndex: days.length + 1, dayDate: datum(days.length), stageId: etappe.id, items: [] })
    }
    return { ...etappe, arrivalDate, departureDate: datum(days.length) }
  })
  return { ...reise, days, stages, endDate: datum(days.length - 1) }
}

const faelle = [
  { id: 'A', erster: false, zweiter: false, wahl: 'osa-2', soll: null },
  { id: 'B', erster: true, zweiter: true, wahl: 'kyoB-2', soll: 'kyoB-2' },
  { id: 'C', erster: false, zweiter: true, wahl: 'kyoB-2', soll: 'kyoB-2' },
  { id: 'D', erster: false, zweiter: true, wahl: 'osa-2', soll: 'kyoB-1' },
  { id: 'E', erster: true, zweiter: true, wahl: 'osa-2', soll: 'kyo-1' },
  { id: 'F', erster: true, zweiter: false, wahl: 'kyo-2', soll: 'kyo-2' },
]

async function pruefeZieltag(konto: boolean, breite: number, { erster, zweiter, wahl, soll }: typeof faelle[number]) {
  const reise = aufenthalte(erster, zweiter)
  const query = `?ansicht=plan&tag=${wahl}`
  const { page, fremd } = konto ? await kontoOeffnen(breite, query, reise) : await oeffnen(breite, query, { reise })
  const fehler: string[] = []
  page.on('pageerror', (error) => fehler.push(error.message))
  const name = KYOTO[0]!.name
  const punkte = () => page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!) as Trip).days.flatMap((tag) =>
    tag.items.map((punkt) => [tag.id, punkt.title, punkt.kind])), konto ? 'pruef-konto' : SPEICHER)
  const rufe = () => page.evaluate(() => (window as unknown as { __rufe?: { dayId: string; clientRef: string }[] }).__rufe ?? [])
  try {
    await page.locator('[data-plan-ablauf]').waitFor()
    await page.getByRole('button', { name: 'Übersicht', exact: true }).first().click()
    const kyoto = ziel(page, 'kyo')
    await kyoto.waitFor()
    assert.deepEqual(await page.locator('[data-entdecken-ziel] h3').allTextContents(), ['Tokio', 'Kyoto'])
    const editor = page.locator('[data-planpunkt-editor]')
    if (!soll) {
      const hinweis = kyoto.locator('[data-entdecken-ohne-tag]')
      assert.ok(await hinweis.isVisible())
      assert.match(await hinweis.innerText(), /Für Kyoto fehlt ein Reisetag/)
      await kyoto.getByRole('button', { name: /^Alle/ }).click()
      assert.equal(await kyoto.locator('[data-entdecken-idee]').count(), KYOTO.length)
      assert.equal(await kyoto.getByRole('button', { name: /eintragen/i }).count(), 0)
      assert.ok(await ziel(page, 'tyo').getByRole('button', { name: `${TOKIO[0]!.name} eintragen` }).isEnabled())
      assert.equal(await editor.count(), 0)
      assert.deepEqual(await rufe(), [])
    } else {
      assert.equal(await kyoto.locator('[data-entdecken-ohne-tag]').count(), 0)
      await kyoto.getByRole('button', { name: `${name} eintragen` }).click()
      const tag = editor.getByLabel('Tag im Plan')
      assert.equal(await tag.inputValue(), soll)
      assert.equal(await editor.getByLabel('Titel').inputValue(), name)
      assert.deepEqual(await punkte(), [])
      const speichern = editor.getByRole('button', { name: 'Speichern', exact: true })
      if (konto) {
        await speichern.dblclick()
        await editor.getByRole('alert').waitFor()
        assert.match(await editor.getByRole('alert').innerText(), /konnte nicht gespeichert werden/)
        assert.deepEqual(await punkte(), [])
        assert.deepEqual((await rufe()).map((ruf) => ruf.dayId), [soll])
        assert.equal(await tag.inputValue(), soll)
        assert.equal(await editor.getByLabel('Titel').inputValue(), name)
        await speichern.dblclick()
      } else await speichern.click()
      await editor.waitFor({ state: 'detached' })
      if (konto) {
        const versuche = await rufe()
        assert.deepEqual(versuche.map((ruf) => ruf.dayId), [soll, soll])
        assert.ok(versuche[0]!.clientRef)
        assert.equal(versuche[0]!.clientRef, versuche[1]!.clientRef)
      }
    }
    const erwartet = soll ? [[soll, name, 'activity']] : []
    assert.deepEqual(await punkte(), erwartet)
    await page.reload()
    if (soll) await page.locator(`[data-ablauf-tag="${soll}"] [data-plan-punkt]`).filter({ hasText: name }).waitFor()
    else await kyoto.locator('[data-entdecken-ohne-tag]').waitFor()
    assert.deepEqual(await punkte(), erwartet)
    assert.deepEqual(fremd, [])
    assert.deepEqual(fehler, [])
  } finally { await page.close() }
}

for (const konto of [false, true]) {
  for (const breite of [390, 1440]) {
    for (const fall of faelle) {
      test(`Übersicht ${fall.id} · ${konto ? 'Konto' : 'Gast'} · ${breite} px · ${fall.wahl} → ${fall.soll ?? 'Kyoto ohne Tag'}`,
        () => pruefeZieltag(konto, breite, fall))
    }
  }
}

test('Gast: Nach dem Öffnen wurde der Tag Osaka zugeordnet. Die Idee bleibt ungespeichert', async () => {
  const reise = aufenthalte(false, true)
  const { page, fremd } = await oeffnen(390, '?ansicht=plan&tag=kyoB-1', { reise })
  const name = KYOTO[0]!.name
  const editor = page.locator('[data-planpunkt-editor]')
  const eintragen = async () => {
    await page.locator('[data-plan-ablauf]').waitFor()
    await page.getByRole('button', { name: 'Übersicht', exact: true }).first().click()
    await ziel(page, 'kyo').getByRole('button', { name: `${name} eintragen` }).click()
    return editor.getByLabel('Tag im Plan').inputValue()
  }
  try {
    assert.equal(await eintragen(), 'kyoB-1')
    // Ein zweiter Bearbeiter verlängert Osaka um den ersten Tag des zweiten Kyoto-Besuchs.
    const geaendert = await page.evaluate((key) => {
      const reise = JSON.parse(localStorage.getItem(key)!) as Trip
      const beginn = reise.days.find((tag) => tag.id === 'kyoB-2')!.dayDate
      reise.stages.find((etappe) => etappe.id === 'osa')!.departureDate = beginn
      reise.stages.find((etappe) => etappe.id === 'kyoB')!.arrivalDate = beginn
      reise.days.find((tag) => tag.id === 'kyoB-1')!.stageId = 'osa'
      localStorage.setItem(key, JSON.stringify(reise))
      return localStorage.getItem(key)
    }, SPEICHER)
    await editor.getByRole('button', { name: 'Speichern', exact: true }).click()
    assert.match(await editor.getByRole('alert').innerText(), /Bitte lade die Reise neu/)
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), SPEICHER), geaendert)
    await page.reload()
    assert.equal(await eintragen(), 'kyoB-2')
    assert.deepEqual(fremd, [])
  } finally { await page.close() }
})
