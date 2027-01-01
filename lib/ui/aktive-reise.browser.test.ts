import assert from 'node:assert/strict'
import { leistenPruefen } from '@/lib/ui/reise-leisten.browser'
import { mkdirSync } from 'node:fs'
import { after, before, test } from 'node:test'
import type { Browser, Page } from 'playwright'

import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { kontoAttrappe, kuenftigeReise, motorStarten, SPEICHER, werkbankServer } from '@/lib/trips/organisieren/browser-werkbank'
import { datumSchweiz } from '@/lib/trips/datum-anzeige'
import { reiseLesen } from '@/lib/trips/schema'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type { TripTraveller } from '@/types/trips'

const zeit = '2026-12-01T09:00:00.000Z'
function person(n: number, label: string, codes: string[]): TripTraveller {
  const clientRef = 'traveller:' + n
  const daten = { createdAt: zeit, updatedAt: zeit }
  const ref = (suffix: string) => ({ id: clientRef + suffix, clientRef: clientRef + suffix, ...daten })
  return {
    ...ref(''), label, residenceCountryCode: 'CH',
    citizenships: codes.map(code => ({ ...ref(':c:' + code), countryCode: code })),
    documents: codes.map(code => ({
      ...ref(':d:' + code), documentType: 'passport', issuingCountryCode: code,
      citizenshipClientRef: clientRef + ':c:' + code, expiresOn: '2034-11-22',
    })),
  }
}

function reise() {
  const trip = kuenftigeReise()
  trip.title = 'Panama'
  trip.travellers = 2
  trip.budgetAmount = 5000
  trip.party = [person(1, 'Sasa', ['CH', 'HR']), person(2, 'Admira', ['CH'])]
  const ziele = [
    ['Panama', 'PA', 'geonames:3703430', 8.98, -79.52],
    ['Kolumbien', 'CO', 'geonames:3686110', 4.71, -74.07],
    ['Peru', 'PE', 'geonames:3932488', -12.04, -77.03],
  ] as const
  trip.stages = trip.stages.map((stage, i) => {
    const [name, countryCode, placeId, latitude, longitude] = ziele[i]
    return { ...stage, name, countryCode, placeId, latitude, longitude, arrivalDate: null, departureDate: null }
  })
  trip.days[1].items = [1, 2].map(position => n12Punkt({
    id: 'flug-' + position, position, kind: 'flight', title: 'Zürich → Panama',
    stageId: trip.stages[0].id, dayId: trip.days[1].id, bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: zeit,
  }))
  assert.ok(reiseLesen(trip), 'Die Testreise entspricht dem aktuellen Schema')
  return trip
}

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

async function layout(page: Page, ansicht: string) {
  await leistenPruefen(page.locator('body'))
  const probleme = await page.evaluate(() => {
    const fehler: string[] = []
    if (document.documentElement.scrollWidth > innerWidth) fehler.push('Horizontaler Überlauf')
    for (const row of document.querySelectorAll('.trip-chips, .trip-segments')) {
      if (row.getAttribute('role') !== 'group' || row.querySelector('[role=radio], [aria-checked], [aria-selected]')) fehler.push('Widersprüchliche Einzelwahl')
      if (row.querySelectorAll('[aria-pressed=true]').length > 1) fehler.push('Mehrfachauswahl')
    }
    const selector = 'button, summary, .workspace-nav-link, .wdp-nav-link, .trip-chips > *, .trip-segments > *'
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      if (!el.getClientRects().length || el.closest('[inert], [hidden], .leaflet-container')) continue
      const r = el.getBoundingClientRect()
      if (r.height < 40 && r.width > 1) fehler.push('Trefferfläche ' + r.height + ' ' + (el.ariaLabel || el.textContent))
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      while (walker.nextNode()) {
        const node = walker.currentNode
        if (node.parentElement?.closest('.sr-only, svg')) continue
        for (const wort of (node.textContent ?? '').matchAll(/[\p{L}\p{M}]+/gu)) {
          range.setStart(node, wort.index)
          range.setEnd(node, wort.index + wort[0].length)
          if (new Set([...range.getClientRects()].map(rect => Math.round(rect.y))).size > 1) fehler.push('Wortumbruch ' + wort[0])
        }
      }
      if (el.matches('.trip-chips *, .trip-segments *') && getComputedStyle(el).whiteSpace !== 'nowrap') fehler.push('Mehrzeilig ' + el.innerText)
    }
    return fehler
  })
  if (process.env.REISE_BILDER) {
    mkdirSync(process.env.REISE_BILDER, { recursive: true })
    await page.screenshot({ path: `${process.env.REISE_BILDER}/${page.viewportSize()?.width}-${ansicht}.png`, animations: 'disabled' })
  }
  assert.deepEqual(probleme, [], ansicht + ': ' + probleme.join(', '))
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`Aktive Reise mit drei Ländern · ${viewport.width} × ${viewport.height}`, { timeout: 90_000 }, async () => {
    const mobil = viewport.width === 390
    const page = await browser.newPage({ viewport, locale: 'de-CH', hasTouch: mobil, reducedMotion: 'reduce' })
    page.setDefaultTimeout(6000)
    const fehler: string[] = []
    page.on('pageerror', e => fehler.push(e.message))
    await page.route('**/*', route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort())
    await page.addInitScript(({ key, trip }) => {
      localStorage.setItem(key, JSON.stringify(trip))
      localStorage.setItem('jetnity:workspace-theme:v1', 'light')
    }, { key: SPEICHER, trip: reise() })
    const nav = page.locator('[data-workspace-mode-nav="' + (mobil ? 'mobile' : 'sidebar') + '"]')
    const flaeche = (selector: string) => page.locator(selector).first().evaluate(el => getComputedStyle(el).backgroundColor)
    const wieStartseite = async (farbe: string) => {
      assert.equal(await flaeche('.workspace-shell'), farbe)
      assert.equal(await flaeche('.workspace-sidebar'), farbe)
    }
    const wechsel = async (name: string) => {
      const unten = nav.getByRole('button', { name, exact: true })
      if (await unten.count()) await unten.click()
      else {
        await page.locator('header [aria-controls="workspace-navigation"]').click()
        await page.getByRole('dialog', { name: 'Workspace-Navigation' }).getByRole('button', { name, exact: true }).click()
      }
      await wieStartseite(grund)
    }
    let grund: string
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    try {
      await page.goto(server.origin + '/')
      grund = await flaeche('main[data-white-mint="home"]')
      assert.match(grund, /^rgb\(/)
      await page.goto(server.origin + '/reisen/trip-white-mint')
      await page.locator('[data-routenkarten]').waitFor()
      await wieStartseite(grund)
      await layout(page, 'uebersicht')
      assert.equal(await page.locator('.reise-titel').isVisible(), true)
      const bilder = page.locator('[data-route-run] > button > span:first-child')
      assert.deepEqual(await bilder.evaluateAll(els => els.map(el => [el.clientWidth, el.clientHeight])), [[84, 84], [84, 84], [84, 84]])
      assert.equal(await page.getByText('2× Zürich → Panama: Flugroute fehlt', { exact: true }).count(), 1)
      assert.match(await page.locator('[data-workspace-kosten]').innerText(), /5'000\.00/)
      if (mobil) {
        await page.locator('header [aria-controls="workspace-navigation"]').click()
        await page.getByRole('dialog', { name: 'Workspace-Navigation' }).waitFor()
        // Das Menü führt auch zu Vorbereitung und Einreise, die unten nicht stehen.
        for (const name of ['Übersicht', 'Vorbereitung', 'Einreise & Visum']) assert.equal(await page.locator('.workspace-trip-group').getByRole('button', { name, exact: true }).isVisible(), true)
        assert.equal(await page.locator('[data-reise-tage="schiene"]').isVisible(), false, 'nur eine Tagesnavigation')
        assert.equal(await page.getByRole('navigation', { name: 'Mein Bereich' }).isVisible(), true)
        await layout(page, 'drawer')
        await page.keyboard.press('Escape')
      } else assert.equal(await page.locator('.workspace-trip-group').isVisible(), true)

      await wechsel('Reiseplan')
      await page.locator('.et-stage').first().waitFor()
      await layout(page, 'plan')
      assert.equal(await page.locator('.reise-titel').isVisible(), true)
      if (mobil) await wechsel('Karte')
      await page.locator('.leaflet-container').first().waitFor()
      await layout(page, 'karte')
      if (mobil) await wechsel('Reiseplan')
      else {
        const liste = await page.locator('.et-panel').boundingBox()
        const karte = await page.locator('[data-reise-kartenfeld]').boundingBox()
        assert.ok(liste && karte && liste.x + liste.width <= karte.x && Math.abs(karte.x + karte.width - viewport.width) < 1 && karte.y + karte.height >= viewport.height - 1)
      }

      await wechsel('Organisieren')
      await page.locator('.reisekopf').getByRole('button', { name: 'Reise ändern' }).waitFor()
      for (const [key, label] of [['fluege', 'Flüge'], ['unterkunft', 'Unterkunft'], ['aktivitaeten', 'Aktivitäten'], ['mietwagen', 'Mietwagen'], ['verbindungen', 'Verbindungen']]) {
        await page.getByRole('tab', { name: label, exact: true }).click()
        const suche = page.locator(`[data-organisieren-suche="${key}"]`)
        const los = suche.locator('.org-go')
        await los.waitFor()
        await suche.locator('[data-organisieren-stand]').waitFor()
        const hinweis = suche.locator('[data-externe-angebote]')
        assert.equal(await hinweis.count(), 1)
        assert.match(await hinweis.innerText(), /Gebucht ist erst, was der Anbieter bestätigt.*Provision/)
        await layout(page, key)
        if (key === 'fluege' || key === 'mietwagen') {
          const text = key === 'fluege' ? 'Rückflug ab einem anderen Ort' : 'Rückgabe an einem anderen Ort'
          const option = await suche.getByRole('checkbox', { name: text }).boundingBox()
          const feld = await los.boundingBox()
          assert.ok(option && feld && option.y >= feld.y + feld.height)
        }
        if (key === 'fluege') {
          assert.equal(await suche.locator('.sl-tausch').count(), 1)
          await button('Panama City (PTY)').click()
          await button('Cusco (CUZ)').click()
          assert.equal(await suche.getByLabel('Nach', { exact: true }).inputValue(), 'Panama City (PTY)')
          assert.equal(await suche.getByLabel('Rückflug ab', { exact: true }).inputValue(), 'Cusco (CUZ)')
          assert.doesNotMatch(await suche.innerText(), /km von Panama|Für Peru kennt/)
          await button('Hin & Zurück').press('ArrowRight')
          assert.equal(await button('Hinflug').getAttribute('aria-pressed'), 'true')
        }
        if (key === 'unterkunft' || key === 'aktivitaeten') {
          const ziel = suche.locator('.sl select').first()
          await ziel.selectOption({ label: 'Peru' })
          assert.equal(await ziel.locator('option:checked').innerText(), 'Peru')
        }
        if (key === 'mietwagen') {
          const ziele = suche.getByRole('group', { name: 'Aufenthalt' })
          await ziele.getByText('Peru', { exact: true }).click()
          assert.equal(await ziele.getByText('Peru', { exact: true }).getAttribute('aria-pressed'), 'true')
        }
        if (key === 'unterkunft') {
          const belegung = await suche.locator('.sl-ausloeser').innerText()
          assert.match(belegung, /Gäste und Zimmer · Vorschlag/)
          assert.match(belegung, /2 Erwachsene, 1 Zimmer/)
        }
        if (key === 'verbindungen') {
          const strecken = suche.getByRole('group', { name: 'Strecken deiner Reise' })
          await strecken.locator('button:enabled').first().waitFor()
          assert.deepEqual((await strecken.locator('button').allInnerTexts()).map(text => text.split(' · ')[0]),
            ['Zürich → Panama', 'Panama → Kolumbien', 'Kolumbien → Peru'])
          await strecken.locator('button').nth(1).click()
          await suche.getByText('Das Datum kommt aus deinem Reiseplan.').waitFor()
        }
      }

      await wechsel('Vorbereitung')
      await page.locator('[data-traveller-summary] time').first().waitFor()
      assert.equal(await page.locator('.trip-bar').isVisible(), true)
      await layout(page, 'vorbereitung')
      assert.deepEqual(await page.locator('[data-traveller-summary] time').allInnerTexts(), Array(3).fill('22.11.2034'))
      assert.doesNotMatch(await page.locator('.wdp-root').innerText(), /2034-11-22|fehlen noch Angaben zu den Reisenden/)
      const hinweise = page.locator('.wdp-hinweis details')
      assert.equal(await hinweise.evaluate(el => (el as HTMLDetailsElement).open), false)
      await hinweise.locator('summary').click()
      assert.match(await hinweise.innerText(), /zuständigen Behörden/)
      await hinweise.locator('summary').click()
      const stand = page.locator('[data-preparation-section="tickets-buchungen"] .trip-segments').first()
      assert.deepEqual(await stand.getByRole('button').allInnerTexts(), ['Offen', 'Erledigt', 'N/A'])

      await wechsel('Einreise & Visum')
      await page.locator('[data-einreise-reiseziele]').waitFor()
      await layout(page, 'einreise')
      assert.equal(await page.locator('.trip-bar').isVisible(), true)
      assert.equal(await page.getByRole('combobox').count(), 0)
      const aktiv = (name: string) => button(name).evaluate(el => el === document.activeElement)
      await button('Panama').press('End')
      assert.equal(await aktiv('Peru'), true)
      assert.equal(await button('Peru').getAttribute('aria-pressed'), 'true')
      assert.equal(await button('Peru').evaluate(el => {
        const stil = getComputedStyle(el)
        return el.matches(':focus-visible') && (parseFloat(stil.outlineWidth) > 0 || stil.boxShadow !== 'none')
      }), true)
      await page.keyboard.press('Tab')
      assert.equal(await aktiv('Anderes Land'), true)
      await page.keyboard.press('Enter')
      const ziel = page.getByRole('combobox', { name: 'Zielland suchen' })
      await ziel.waitFor()
      assert.equal(await ziel.evaluate(el => el === document.activeElement), true)
      const aktivId = await ziel.getAttribute('aria-activedescendant')
      await ziel.press('ArrowDown')
      assert.notEqual(await ziel.getAttribute('aria-activedescendant'), aktivId)
      await ziel.press('ArrowUp')
      assert.equal(await ziel.getAttribute('aria-activedescendant'), aktivId)
      await ziel.press('Escape')
      await ziel.waitFor({ state: 'hidden' })
      assert.equal(await aktiv('Anderes Land'), true)
      await button('Anderes Land').press('Enter')
      await ziel.fill('Portugal')
      await ziel.press('Enter')
      assert.equal(await button('Portugal').getAttribute('aria-pressed'), 'true')
      await button('Portugal entfernen').press('Enter')
      assert.equal(await aktiv('Anderes Land'), true)
      assert.equal(await button('Portugal').count(), 0)
      assert.equal(await button('Panama').getAttribute('aria-pressed'), 'true')
      await button('Pass Kroatien entfernen').click()
      assert.equal(await page.locator('[data-pass="HR"]').count(), 0)
      await button('Weiteren Pass hinzufügen').click()
      await page.getByRole('combobox', { name: 'Passland suchen' }).fill('Kroatien')
      await page.getByRole('option', { name: /Kroatien/ }).click()
      assert.match(await page.locator('[data-pass="HR"]').innerText(), /Sasa/)
      assert.match(await page.locator('[data-pass="CH"]').innerText(), /Sasa, Admira/)
      await button('Weiteren Pass hinzufügen').press('Enter')
      const pass = page.getByRole('combobox', { name: 'Passland suchen' })
      await pass.fill('Japan')
      await pass.press('Enter')
      assert.match(await page.locator('[data-pass="JP"]').innerText(), /Nur für diese Prüfung · keiner Person zugeordnet/)
      await button('Pass Japan entfernen').press('Enter')
      assert.equal(await aktiv('Weiteren Pass hinzufügen'), true)
      await layout(page, 'einreise-ergänzt')
      assert.deepEqual(fehler, [])
    } catch (error) {
      console.error(fehler, (await page.locator('body').innerText()).slice(0, 600))
      throw error
    } finally { await page.close() }
  })
}

test('Flughafen ohne Katalogtreffer bleibt manuell wählbar, gleiche Strecken behalten ihren Tag', async () => {
  const trip = kuenftigeReise()
  const [bangkok, chang] = trip.stages
  const tage = [0, 2, 4, 6].map(i => trip.days[i].dayDate)
  trip.stages = [bangkok, chang, bangkok, chang].map((ort, i) => ({
    ...ort, id: i < 2 ? ort.id : ort.id + '-neu', position: i + 1, arrivalDate: tage[i], departureDate: null,
  }))
  trip.days = trip.days.map((tag, i) => ({ ...tag, stageId: trip.stages[Math.min(3, Math.floor(i / 2))].id, items: [] }))
  trip.ohneTag = []
  trip.origin = 'Liechtenstein'
  trip.originPlaceId = null
  assert.ok(reiseLesen(trip))
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' })
  try {
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin !== server.origin) return route.abort()
      if (url.pathname === '/api/search/airports') {
        const json = url.searchParams.get('q')?.toUpperCase() === 'ZRH'
          ? [{ label: 'Zürich Airport · ZRH', value: 'ZRH', description: 'Zürich, Switzerland' }] : []
        return route.fulfill({ json })
      }
      return route.continue()
    })
    await page.addInitScript(({ key, trip }) => localStorage.setItem(key, JSON.stringify(trip)), { key: SPEICHER, trip })
    await page.goto(server.origin + '/reisen/trip-white-mint')
    const katalog = page.waitForResponse(r => r.url().endsWith('/api/search/airports?q=Liechtenstein'))
    await page.locator('[data-workspace-mode-nav="mobile"]').getByRole('button', { name: 'Organisieren' }).click()
    await page.getByRole('tab', { name: 'Flüge', exact: true }).click()
    await katalog
    const flug = page.locator('[data-organisieren-suche="fluege"]')
    assert.doesNotMatch(await flug.innerText(), /km von Liechtenstein|Für Liechtenstein kennt/)
    const von = flug.getByRole('combobox', { name: 'Von', exact: true })
    assert.equal(await von.inputValue(), '')
    await von.fill('ZRH')
    await flug.getByRole('option', { name: /Zürich Airport/ }).click()
    assert.equal(await von.inputValue(), 'Zürich (ZRH)')
    await page.getByRole('tab', { name: 'Verbindungen', exact: true }).click()
    const liste = page.getByRole('group', { name: 'Strecken deiner Reise' })
    const gleiche = liste.getByRole('button', { name: /Bangkok → Ko Chang/ })
    await liste.locator('button:enabled').first().waitFor()
    assert.deepEqual((await liste.locator('button').allInnerTexts()).map(text => text.split(' · ')[0]),
      ['Liechtenstein → Bangkok', 'Bangkok → Ko Chang', 'Ko Chang → Bangkok', 'Bangkok → Ko Chang'])
    for (const i of [1, 0]) {
      assert.ok((await gleiche.nth(i).innerText()).includes(datumSchweiz(tage[1 + 2 * i])!))
      await gleiche.nth(i).click()
      assert.equal(await gleiche.nth(i).getAttribute('aria-pressed'), 'true')
      assert.equal(await gleiche.nth(1 - i).getAttribute('aria-pressed'), 'false')
    }
    await layout(page, 'wiederholte-strecken')
  } finally { await page.close() }
})
