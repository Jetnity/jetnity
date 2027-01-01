import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { Browser, Page } from 'playwright'

import { kontoAttrappe, kuenftigeReise, motorStarten, SPEICHER, werkbankServer } from '@/lib/trips/organisieren/browser-werkbank'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { reiseideen } from '@/lib/trips/reiseideen'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type { Trip, TripDay, TripStage } from '@/types/trips'

let browser: Browser
let server: Awaited<ReturnType<typeof werkbankServer>>
before(async () => {
  const [css, js] = await Promise.all([projektCss(), bundeln(false, undefined, [kontoAttrappe])])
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
