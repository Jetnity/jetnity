import assert from 'node:assert/strict'
import { chromium, webkit, devices } from 'playwright'

// Run against a local production build. The iframe fixture has no hotel offers;
// real inventory, filters and partner handoff are verified separately.
const base = new URL(process.argv[2] || 'http://127.0.0.1:3970').origin
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Use a local test server')
const lokal = url => ['127.0.0.1', 'localhost'].includes(url.hostname)
const date = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
const kurz = d => new Intl.DateTimeFormat('de-CH', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC',
}).format(new Date(d + 'T12:00:00Z'))
const trip = {
  id: 'trip-stay22-browser', clientRef: 'trip-stay22-browser', title: 'Hotelprüfung', origin: 'Zürich', originPlaceId: null,
  startDate: date(10), endDate: date(18), travellers: 2, currency: 'CHF', budgetAmount: null,
  status: 'draft', pace: 'calm', interests: [], travelWish: null, revision: 1, lastMutationId: null,
  stages: [{ id: 'bkk', position: 1, name: 'Bangkok', placeId: 'geonames:1609350', countryCode: 'TH', arrivalDate: date(10), departureDate: date(14), latitude: 13.75, longitude: 100.52 }],
  days: [{ id: 'day1', stageId: 'bkk', dayIndex: 1, dayDate: date(10), title: null, items: [] }],
  ohneTag: [], party: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
}
trip.stages.push({ ...trip.stages[0], id: 'near', position: 2, name: 'Wat Pho', placeId: null, latitude: 13.7466, longitude: 100.4933, arrivalDate: null, departureDate: null }, { ...trip.stages[0], id: 'far', position: 3, name: 'Ko Chang', placeId: 'geonames:1611309', latitude: 12.05, longitude: 102.32, arrivalDate: date(14), departureDate: date(18) })
const target = `${base}/reisen/${trip.id}?ansicht=organisieren&kategorie=unterkunft`
const storageKey = 'jetnity:reise:v3'
const original = JSON.stringify(trip)

async function lokalAbschotten(page, calls) {
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (lokal(url)) {
      if (url.pathname === '/api/search/places') {
        return route.fulfill({ contentType: 'application/json', body: '[]' })
      }
      return route.continue()
    }
    if (url.hostname === 'www.stay22.com') {
      calls.push(url)
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="de"><meta charset="utf-8"><title>Kontrollierter Rahmen</title><body style="margin:0"><p style="margin:70px 12px">Keine Testangebote</p><button style="position:fixed;top:10px;right:10px;min-height:44px" onclick="this.textContent=\'Filter geöffnet\'">Filter prüfen</button><button style="position:fixed;bottom:10px;right:10px;min-height:44px" onclick="this.textContent=\'Karte geöffnet\'">Karte prüfen</button></body></html>' })
    }
    return route.abort()
  })
}

async function filterOeffnen(search) {
  const details = search.locator('details.stay22-mehr')
  await details.waitFor()
  await details.scrollIntoViewIfNeeded()
  if (!(await details.evaluate(el => el.open))) await details.locator(':scope > summary').click()
  const filter = search.getByRole('group', { name: 'Suchfilter' })
  await filter.waitFor()
  await filter.scrollIntoViewIfNeeded()
  for (const name of ['Suchumgebung', 'Hotelsterne', 'Gästebewertung', 'Preisanzeige', 'Währung']) {
    await filter.getByRole('combobox', { name, exact: true }).waitFor()
    assert.equal(await filter.getByRole('combobox', { name, exact: true }).isVisible(), true, `${name} is visible after opening Lage und Filter`)
  }
  return filter
}

async function kalenderDialog(page, search, name) {
  await search.locator(`button[name=${name}]`).click()
  const dialog = page.locator('dialog.reise-kalender')
  await dialog.waitFor()
  return dialog
}

async function kalendertagWaehlen(dialog, iso) {
  for (let i = 0; i < 6; i++) {
    const tag = dialog.locator(`[data-datum="${iso}"]`)
    if (await tag.count() && await tag.isVisible()) {
      assert.equal(await tag.isDisabled(), false, `calendar day ${iso} is selectable`)
      await tag.click()
      return
    }
    const next = dialog.getByRole('button', { name: 'Nächster Monat', exact: true })
    if (await next.isDisabled()) break
    await next.click()
  }
  throw new Error(`Kalendertag ${iso} nicht gefunden`)
}

async function datumIso(search, name) {
  const label = await search.locator(`button[name=${name}]`).getAttribute('aria-label')
  const aktuell = label?.replace(name === 'anreise' ? /^Anreise: / : /^Abreise: /, '')
  if (!aktuell || aktuell === 'Datum wählen') return ''
  const [tag, monat, jahr] = aktuell.split('.')
  return `${jahr}-${monat}-${tag}`
}

async function datumSetzen(page, search, name, iso) {
  const andere = await datumIso(search, name === 'anreise' ? 'abreise' : 'anreise')
  const dialog = await kalenderDialog(page, search, name)
  await kalendertagWaehlen(dialog, iso)
  if (name === 'anreise' && andere && andere > iso) await kalendertagWaehlen(dialog, andere)
  await dialog.getByRole('button', { name: 'Übernehmen', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
}

async function zeitraumSetzen(page, search, anreise, abreise) {
  const dialog = await kalenderDialog(page, search, 'anreise')
  await kalendertagWaehlen(dialog, anreise)
  await kalendertagWaehlen(dialog, abreise)
  await dialog.getByRole('button', { name: 'Übernehmen', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
}

async function datumLesen(search, name) {
  return search.locator(`button[name=${name}]`).getAttribute('aria-label')
}

async function belegungOeffnen(search) {
  const dialog = search.getByRole('dialog', { name: 'Gäste und Zimmer' })
  if (!(await dialog.count())) await search.locator('button[name=gaeste]').click()
  await dialog.waitFor()
  return dialog
}

async function zaehlerSetzen(dialog, label, target) {
  const group = dialog.getByRole('group', { name: label, exact: true })
  for (let i = 0; i < 12; i++) {
    const now = await group.locator('output').innerText()
    if (now === String(target)) return
    if (now === '–' && target === 0) {
      await group.getByRole('button', { name: `${label} auf 0 setzen` }).click()
      continue
    }
    const n = now === '–' ? 0 : Number(now)
    if (n < target) await group.getByRole('button', { name: `${label} hinzufügen` }).click()
    else await group.getByRole('button', { name: `${label} verringern` }).click()
  }
  throw new Error(`${label} reached no ${target}`)
}

async function belegungSetzen(search, { erwachsene, kinder, zimmer }) {
  const dialog = await belegungOeffnen(search)
  await zaehlerSetzen(dialog, 'Erwachsene', erwachsene)
  await zaehlerSetzen(dialog, 'Kinder', kinder)
  await zaehlerSetzen(dialog, 'Zimmer', zimmer)
  assert.equal(await dialog.getByRole('group', { name: 'Erwachsene' }).locator('output').innerText(), String(erwachsene))
  assert.equal(await dialog.getByRole('group', { name: 'Kinder' }).locator('output').innerText(), String(kinder))
  assert.equal(await dialog.getByRole('group', { name: 'Zimmer' }).locator('output').innerText(), String(zimmer))
  await dialog.getByRole('button', { name: 'Übernehmen', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
}

for (const [engine, options, label] of [
  [chromium, { viewport: { width: 1440, height: 1000 } }, 'Desktop Chromium'],
  [chromium, devices['iPhone 13'], 'Mobile Chromium'],
  [webkit, devices['iPhone 13'], 'iPhone WebKit'],
  [chromium, { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, 'Small mobile Chromium'],
]) {
  if (process.env.STAY22_BROWSER_CASE && process.env.STAY22_BROWSER_CASE !== label) continue
  const browser = await engine.launch()
  try {
    const context = await browser.newContext({ ...options, locale: 'de-CH', ignoreHTTPSErrors: true })
    await context.addInitScript(({ storageKey, original, flag }) => {
      if (window !== window.top) return
      if (sessionStorage.getItem(flag) === '1') return
      sessionStorage.setItem(flag, '1')
      localStorage.setItem(storageKey, original)
    }, { storageKey, original, flag: 'jetnity:stay22-fixture-init' })
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    const calls = []
    await lokalAbschotten(page, calls)
    await page.goto(target, { waitUntil: 'domcontentloaded' })
    const search = page.locator('form.stay22-search')
    await search.waitFor()
    const submit = search.locator('button[type=submit]')
    const frame = page.locator('iframe.stay22-frame')
    const absent = async () => { assert.equal(await frame.count(), 0) }
    const sucheGeaendert = async () => {
      await search.getByRole('status').filter({ hasText: 'Du hast die Suche geändert. Mit «Aktualisieren» lädst du passende Angebote.' }).waitFor()
      assert.equal(await frame.count(), 1, 'changed search keeps the previous result until Aktualisieren')
    }
    const graphUnveraendert = async schritt => {
      assert.equal(await page.evaluate(key => localStorage.getItem(key), storageKey), original, `guest trip unchanged after ${schritt}`)
    }
    const neuerAufruf = async (before, erwartet, name) => {
      assert.equal(calls.length, before + 1, `${name}: exactly one new provider call`)
      const call = calls[before]
      for (const [key, value] of Object.entries(erwartet)) {
        if (value === null) assert.equal(call.searchParams.has(key), false, `${name}: ${key} absent`)
        else if (value instanceof RegExp) assert.match(call.searchParams.get(key) ?? '', value, `${name}: ${key}`)
        else assert.equal(call.searchParams.get(key), value, `${name}: ${key}`)
      }
      return call
    }
    const fehlerfuehrung = async (feld, name) => {
      const alert = search.getByRole('alert')
      await alert.waitFor()
      const fehlerId = await alert.getAttribute('id')
      assert.ok(fehlerId, `${name}: error text is announced`)
      assert.equal(await feld.getAttribute('data-invalid'), 'true', `${name}: invalid state`)
      assert.match(await feld.getAttribute('aria-describedby') ?? '', new RegExp(fehlerId), `${name}: accessible error guidance`)
      assert.equal(await feld.evaluate(el => el === document.activeElement), true, `${name}: keyboard focus`)
    }
    assert.equal(calls.length, 0, 'no provider request before explicit search')
    await graphUnveraendert('first load')
    assert.match(await submit.innerText(), /Suchen/)
    await search.screenshot({ path: `/tmp/stay22-form-${label.replaceAll(' ', '-')}.png` })
    const ziel = search.getByRole('combobox', { name: 'Reiseziel', exact: true })
    assert.equal(await search.locator('details.stay22-mehr').evaluate(el => el.open), false, 'Lage und Filter starts collapsed')
    assert.equal(await search.getByRole('combobox', { name: 'Hotelsterne', exact: true }).count(), 0, 'Hotelsterne stays hidden until Lage und Filter opens')
    const filter = await filterOeffnen(search)
    await filter.getByRole('combobox', { name: 'Hotelsterne', exact: true }).selectOption('4')
    await filter.getByRole('combobox', { name: 'Gästebewertung', exact: true }).selectOption('8')
    await datumSetzen(page, search, 'anreise', date(11))
    await ziel.selectOption('far')
    await search.waitFor()
    assert.equal(await datumLesen(search, 'anreise'), `Anreise: ${kurz(date(14))}`)
    await filterOeffnen(search)
    assert.equal(await search.getByRole('combobox', { name: 'Hotelsterne', exact: true }).inputValue(), '4', 'filters stay with the trip search, not the previous stage draft')
    await ziel.selectOption('bkk')
    await search.waitFor()
    assert.equal(await datumLesen(search, 'anreise'), `Anreise: ${kurz(date(11))}`)
    await filterOeffnen(search)
    assert.equal(await search.getByRole('combobox', { name: 'Hotelsterne', exact: true }).inputValue(), '4')
    await search.getByRole('button', { name: 'Reisedaten übernehmen', exact: true }).click()
    await search.getByRole('button', { name: 'Filter zurücksetzen', exact: true }).click()
    assert.equal(calls.length, 0)
    await ziel.selectOption('far')
    await ziel.selectOption('bkk')
    assert.equal(await ziel.inputValue(), 'bkk', 'destination selection can return to initial stage')
    const checkoutDialog = await kalenderDialog(page, search, 'abreise')
    for (let i = 0; i < 6; i++) {
      const kandidat = checkoutDialog.locator(`[data-datum="${date(10)}"]`)
      if (await kandidat.count() && await kandidat.isVisible()) break
      await checkoutDialog.getByRole('button', { name: 'Nächster Monat', exact: true }).click()
    }
    const sameDay = checkoutDialog.locator(`[data-datum="${date(10)}"]`)
    await sameDay.waitFor()
    assert.equal(await sameDay.isDisabled(), true, 'checkout on arrival day is not selectable')
    await checkoutDialog.getByRole('button', { name: 'Abbrechen', exact: true }).click()
    await checkoutDialog.waitFor({ state: 'hidden' })
    await submit.click()
    await search.getByRole('alert').waitFor()
    assert.match(await search.getByRole('alert').innerText(), /Erwachsene, Kinder und Zimmer/)
    await fehlerfuehrung(search.locator('button[name=gaeste]'), 'incomplete occupancy')
    await absent()
    assert.equal(calls.length, 0, 'incomplete occupancy does not call the provider')
    await belegungSetzen(search, { erwachsene: 2, kinder: 1, zimmer: 2 })
    await ziel.selectOption('near')
    await search.waitFor()
    assert.equal(await datumLesen(search, 'anreise'), 'Anreise: Datum wählen')
    assert.equal(await datumLesen(search, 'abreise'), 'Abreise: Datum wählen')
    const beforeDateValidation = calls.length
    await submit.click()
    await search.getByRole('alert').waitFor()
    assert.match(await search.getByRole('alert').innerText(), /gültige An- und Abreise/)
    await fehlerfuehrung(search.locator('button[name=anreise]'), 'incomplete period')
    await absent()
    assert.equal(calls.length, beforeDateValidation, 'incomplete period does not call the provider')
    await ziel.selectOption('bkk')
    await search.waitFor()
    await filterOeffnen(search)
    await search.getByRole('combobox', { name: 'Hotelsterne', exact: true }).selectOption('4')
    await search.getByRole('combobox', { name: 'Gästebewertung', exact: true }).selectOption('8')
    await ziel.selectOption('far')
    await search.waitFor()
    assert.equal(await datumLesen(search, 'anreise'), `Anreise: ${kurz(date(14))}`)
    assert.equal(await datumLesen(search, 'abreise'), `Abreise: ${kurz(date(18))}`)
    await filterOeffnen(search)
    assert.equal(await search.getByRole('combobox', { name: 'Hotelsterne', exact: true }).inputValue(), '4')
    assert.equal(await search.getByRole('combobox', { name: 'Gästebewertung', exact: true }).inputValue(), '8')
    assert.match(await search.locator('button[name=gaeste]').innerText(), /2 Erwachsene, 1 Kind · 2 Zimmer/)
    await datumSetzen(page, search, 'anreise', date(15))
    await ziel.selectOption('bkk')
    await search.waitFor()
    assert.equal(await datumLesen(search, 'anreise'), `Anreise: ${kurz(date(10))}`)
    assert.equal(await datumLesen(search, 'abreise'), `Abreise: ${kurz(date(14))}`)
    await filterOeffnen(search)
    assert.equal(await search.getByRole('combobox', { name: 'Hotelsterne', exact: true }).inputValue(), '4')
    assert.equal(await search.getByRole('combobox', { name: 'Gästebewertung', exact: true }).inputValue(), '8')
    assert.match(await search.locator('button[name=gaeste]').innerText(), /2 Erwachsene, 1 Kind · 2 Zimmer/)
    await ziel.selectOption('far')
    await search.waitFor()
    assert.equal(await datumLesen(search, 'anreise'), `Anreise: ${kurz(date(15))}`, 'Ko Chang keeps its own date draft')
    assert.equal(await datumLesen(search, 'abreise'), `Abreise: ${kurz(date(18))}`)
    assert.match(await search.locator('button[name=gaeste]').innerText(), /2 Erwachsene, 1 Kind · 2 Zimmer/)
    await filterOeffnen(search)
    assert.equal(await search.getByRole('combobox', { name: 'Hotelsterne', exact: true }).inputValue(), '4')
    assert.equal(await search.getByRole('combobox', { name: 'Gästebewertung', exact: true }).inputValue(), '8')
    await ziel.selectOption('bkk')
    await search.waitFor()
    await search.getByRole('button', { name: 'Filter zurücksetzen', exact: true }).click()
    const beforeFirstSearch = calls.length
    assert.equal(beforeFirstSearch, 0, 'no provider request before the first valid search')
    assert.equal(calls.length, 0, 'provider call count stays zero until the first valid search')
    await submit.click()
    await page.locator('[data-stay22-phase="rahmen"]').waitFor()
    await neuerAufruf(beforeFirstSearch, { checkin: date(10), checkout: date(14), children: '1', adults: '2', rooms: '2', aid: 'jetnity', priceper: 'total' }, 'first search')
    assert.match(await submit.innerText(), /Aktualisieren/)
    assert.match(await frame.getAttribute('sandbox'), /allow-popups-to-escape-sandbox/)
    const content = page.frameLocator('iframe.stay22-frame')
    await content.getByRole('button', { name: 'Filter prüfen', exact: true }).waitFor()
    // Search must reveal the complete result surface, including both toolbars,
    // between the fixed navigation bars without an extra outer-page scroll.
    await page.waitForFunction(() => {
      const results = document.querySelector('.stay22-results')
      const panel = document.querySelector('.stay22-panel')
      const header = document.querySelector('.workspace-header')
      if (!results || !panel || !header) return false
      const top = getComputedStyle(header).position === 'sticky' ? header.getBoundingClientRect().bottom : 0
      const bottomNav = parseFloat(getComputedStyle(results).getPropertyValue('--ux-u1a-nav-offset')) || 0
      return results.getBoundingClientRect().top >= top - 1 && panel.getBoundingClientRect().bottom <= innerHeight - bottomNav + 1
    }).catch(async error => {
      console.error(await page.evaluate(() => ({ viewport: innerHeight, results: document.querySelector('.stay22-results')?.getBoundingClientRect().toJSON(), panel: document.querySelector('.stay22-panel')?.getBoundingClientRect().toJSON(), header: document.querySelector('.workspace-header')?.getBoundingClientRect().toJSON(), bottomNav: getComputedStyle(document.documentElement).getPropertyValue('--ux-u1a-nav-offset') })))
      await page.screenshot({ path: `/tmp/stay22-fit-failure-${label.replaceAll(' ', '-')}.png` })
      throw error
    })
    assert.equal(await page.getByRole('link', { name: /Suche separat öffnen/ }).count(), 0)
    await page.locator('.stay22-results').screenshot({ path: `/tmp/stay22-compact-${label.replaceAll(' ', '-')}.png` })
    // Align the frame between the persistent bars, as with an outer-page scroll.
    // Click actual screen coordinates: locator.click would scroll the parent
    // again for a fixed-position control inside a cross-origin frame.
    await page.waitForFunction(() => {
      const frame = document.querySelector('iframe.stay22-frame')
      const header = document.querySelector('.workspace-header')
      if (!frame || !header) return false
      const top = getComputedStyle(header).position === 'sticky' ? header.getBoundingClientRect().bottom : 0
      const distance = frame.getBoundingClientRect().top - top - 20
      if (Math.abs(distance) < 2) return true
      // Safari applies scrolling/viewport updates asynchronously. Remeasure
      // before the next scroll instead of clicking at an old screen position.
      window.scrollBy(0, distance)
      return false
    })
    for (const [before, after] of [['Filter prüfen', 'Filter geöffnet'], ['Karte prüfen', 'Karte geöffnet']]) {
      const button = content.getByRole('button', { name: before, exact: true })
      await button.waitFor()
      const box = await button.boundingBox()
      assert.ok(box)
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      const unobscured = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.matches('iframe.stay22-frame'), point)
      assert.equal(unobscured, true, `${label}: ${before} is not obscured`)
      await page.mouse.click(point.x, point.y)
      await content.getByRole('button', { name: after, exact: true }).waitFor()
    }
    await frame.evaluate(el => { el.dataset.stay22Test = 'same-frame' })
    const beforeExpand = calls.length
    await page.getByRole('button', { name: 'Vergrössern', exact: true }).click()
    const modal = page.getByRole('dialog', { name: 'Hotelkarte und Ergebnisliste' })
    await modal.waitFor()
    assert.equal(await modal.evaluate(el => el.matches(':modal')), true)
    assert.equal(await frame.getAttribute('data-stay22-test'), 'same-frame')
    // Let the expanded layout and native dialog scrolling settle before closing.
    await page.waitForTimeout(600)
    await page.keyboard.press('Escape')
    await page.getByRole('region', { name: 'Hotelkarte und Ergebnisliste' }).waitFor()
    await page.waitForFunction(() => {
      const button = document.querySelector('.stay22-panel button[title="Vergrössern"]')
      const frame = document.querySelector('iframe.stay22-frame')
      if (!button || !frame) return false
      const control = button.getBoundingClientRect()
      const map = frame.getBoundingClientRect()
      return control.top >= 0 && control.bottom <= innerHeight && map.top < innerHeight - 100
    })
    assert.equal(await frame.getAttribute('data-stay22-test'), 'same-frame')
    assert.equal(calls.length, beforeExpand, 'enlargement and close preserve supplier frame')
    assert.equal(await page.getByRole('button', { name: 'Vergrössern', exact: true }).evaluate(el => el === document.activeElement), true)
    const beforeSameSearch = calls.length
    await submit.click()
    await page.waitForFunction(() => document.querySelector('[data-stay22-phase="rahmen"]'))
    await neuerAufruf(beforeSameSearch, { checkin: date(10), checkout: date(14), adults: '2', children: '1', rooms: '2' }, 'same search')
    const beforeDateChange = calls.length
    await datumSetzen(page, search, 'anreise', date(11))
    await sucheGeaendert()
    assert.equal(calls.length, beforeDateChange, 'date change does not call the provider before Aktualisieren')
    await submit.click()
    await page.locator('[data-stay22-phase="rahmen"]').waitFor()
    assert.equal(calls.length, beforeDateChange + 1, 'explicit refresh opens a new provider frame')
    assert.equal(calls.at(-1).searchParams.get('checkin'), date(11))
    assert.equal(calls.at(-1).searchParams.get('checkout'), date(14))
    assert.equal(calls.at(-1).searchParams.get('adults'), '2')
    assert.equal(calls.at(-1).searchParams.get('children'), '1')
    assert.equal(calls.at(-1).searchParams.get('rooms'), '2')
    await page.getByRole('button', { name: 'Angebote ausblenden', exact: true }).click()
    await absent()
    const beforeReshow = calls.length
    await submit.click()
    await page.locator('[data-stay22-phase="rahmen"]').waitFor()
    await neuerAufruf(beforeReshow, { checkin: date(11), checkout: date(14), adults: '2', children: '1', rooms: '2' }, 'search after hide')
    const beforeTab = calls.length
    await page.getByRole('tab', { name: 'Flüge', exact: true }).click()
    assert.equal(await frame.isVisible(), false, 'hotel frame stays hidden on the flights tab')
    assert.equal(await page.locator('[data-suchbereich=unterkunft]').evaluate(el => el.hidden && el.inert), true)
    assert.equal(calls.length, beforeTab, 'switching to Flüge does not call the provider')
    await page.getByRole('tab', { name: 'Unterkunft', exact: true }).click()
    await search.waitFor()
    assert.equal(await frame.isVisible(), true, 'returning to Unterkunft restores the previous result')
    assert.equal(calls.length, beforeTab, 'returning to Unterkunft does not call the provider')
    await ziel.selectOption('anderer-ort')
    await zeitraumSetzen(page, search, date(10), date(14))
    await search.getByLabel('Stadt, Insel oder Region').fill('unbestätigter Ort')
    const beforeUnconfirmed = calls.length
    await submit.click()
    await search.getByRole('alert').waitFor()
    assert.equal(await search.getByLabel('Stadt, Insel oder Region').getAttribute('aria-invalid'), 'true')
    await absent()
    assert.equal(calls.length, beforeUnconfirmed, 'unconfirmed destination does not call the provider')
    await ziel.selectOption('bkk')
    await search.waitFor()
    const beforeBkkSearch = calls.length
    await submit.click()
    await page.locator('[data-stay22-phase="rahmen"]').waitFor()
    await neuerAufruf(beforeBkkSearch, { checkin: date(11), checkout: date(14), adults: '2', children: '1', rooms: '2' }, 'search after unconfirmed destination')
    // Documented filters, plan POIs and view switching use the same search.
    await filterOeffnen(search)
    const beforeFilterChange = calls.length
    await search.getByRole('combobox', { name: 'Hotelsterne', exact: true }).selectOption('4')
    await sucheGeaendert()
    assert.equal(calls.length, beforeFilterChange, 'filter change does not call the provider before Aktualisieren')
    await search.getByRole('combobox', { name: 'Gästebewertung', exact: true }).selectOption('8')
    await search.getByRole('combobox', { name: 'Preisanzeige', exact: true }).selectOption('nightly')
    await search.getByRole('combobox', { name: 'Suchumgebung', exact: true }).selectOption('etappe:near')
    assert.equal(calls.length, beforeFilterChange, 'all filter changes stay local until Aktualisieren')
    await submit.click()
    await page.locator('[data-stay22-phase="rahmen"]').waitFor()
    const near = await neuerAufruf(beforeFilterChange, { lat: '13.7466', minstarrating: '4', minguestrating: '4', priceper: 'nightly' }, 'filter refresh')
    assert.equal(near.searchParams.get('lat'), '13.7466')
    assert.equal(near.searchParams.get('minstarrating'), '4')
    // UI keeps the traveller-facing 8/10 score; the maps embed uses the five-point scale.
    assert.equal(near.searchParams.get('minguestrating'), '4')
    assert.equal(near.searchParams.get('priceper'), 'nightly')
    assert.ok(JSON.parse(near.searchParams.get('poi')).length >= 2)
    assert.equal(near.href.includes(trip.id), false)
    const views = page.getByRole('group', { name: 'Ergebnisansicht' })
    for (const [name, mode] of [['Karte', 'map'], ['Liste', 'listview'], ['Karte & Liste', 'all']]) {
      const beforeView = calls.length
      await views.getByRole('button', { name, exact: true }).click()
      await page.waitForFunction(mode => new URL(document.querySelector('iframe.stay22-frame').src).searchParams.get('viewmode') === mode, mode)
      await page.locator('[data-stay22-phase="rahmen"]').waitFor()
      const viewCall = await neuerAufruf(beforeView, { viewmode: mode }, `view ${mode}`)
      for (const key of ['checkin','checkout','lat','lng','poi','minstarrating','minguestrating']) assert.equal(viewCall.searchParams.get(key), near.searchParams.get(key))
    }
    const beforeTextSearch = calls.length
    await search.getByRole('combobox', { name: 'Suchumgebung', exact: true }).selectOption('text')
    await search.getByLabel('Adresse oder Ort in Bangkok', { exact: true }).fill('Hauptbahnhof')
    assert.equal(calls.length, beforeTextSearch, 'text environment change stays local until search')
    await submit.click()
    await page.locator('[data-stay22-phase="rahmen"]').waitFor()
    await neuerAufruf(beforeTextSearch, { address: /^Hauptbahnhof, Bangkok/, lat: null }, 'text environment search')
    const beforePoiOff = calls.length
    await search.getByLabel('Reiseorte auf der Karte zeigen', { exact: true }).scrollIntoViewIfNeeded()
    await search.getByLabel('Reiseorte auf der Karte zeigen', { exact: true }).uncheck()
    assert.equal(calls.length, beforePoiOff, 'POI toggle stays local until search')
    await submit.click()
    await page.locator('[data-stay22-phase="rahmen"]').waitFor()
    await neuerAufruf(beforePoiOff, { poi: null }, 'search without plan POIs')
    // Actual itinerary entry and browser back use the context, no provider request on navigation.
    const beforeNav = calls.length
    await graphUnveraendert('search before plan navigation')
    await page.goto(`${base}/reisen/${trip.id}?ansicht=plan&tag=day1`, { waitUntil: 'domcontentloaded' })
    await graphUnveraendert('plan navigation')
    await page.getByRole('button', { name: 'Überblick', exact: true }).click()
    await page.getByRole('combobox', { name: 'Unterkünfte nahe', exact: true }).selectOption('etappe:near')
    await search.waitFor()
    await filterOeffnen(search)
    assert.equal(await search.getByRole('combobox', { name: 'Suchumgebung', exact: true }).inputValue(), 'etappe:near')
    assert.equal(await datumLesen(search, 'anreise'), `Anreise: ${kurz(date(10))}`)
    assert.equal(calls.length, beforeNav)
    await graphUnveraendert('plan handoff')
    const beforeBack = calls.length
    await page.goBack()
    await page.getByRole('button', { name: 'Überblick', exact: true }).click()
    await page.getByRole('combobox', { name: 'Unterkünfte nahe', exact: true }).waitFor()
    assert.equal(calls.length, beforeBack, 'browser back does not call the provider')
    await graphUnveraendert('browser back')
    const beforeForward = calls.length
    await page.goForward()
    await search.waitFor()
    assert.equal(calls.length, beforeForward, 'browser forward does not call the provider')
    await graphUnveraendert('browser forward')
    await belegungSetzen(search, { erwachsene: 2, kinder: 1, zimmer: 2 })
    await submit.click()
    await page.locator('[data-stay22-phase="rahmen"]').waitFor()
    await neuerAufruf(beforeForward, { adults: '2', children: '1', rooms: '2', checkin: date(10), checkout: date(14) }, 'history restore search')
    if (label === 'Desktop Chromium') {
      // Controlled first-party response: exercise a delayed confirmation, not a real city lookup.
      await page.route('**/api/search/places?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 'geonames:2988507', label: 'Paris', description: 'Frankreich', typ: 'city' }]) }))
      let release, received
      const gate = new Promise(resolve => { release = resolve })
      const requested = new Promise(resolve => { received = resolve })
      let hold = true
      await page.route(`${base}/reisen/**`, async route => {
        if (route.request().method() !== 'POST' || !route.request().headers()['next-action']) return route.continue()
        received()
        if (hold) await gate
        return route.fulfill({ contentType: 'text/x-component', body: '0:' + JSON.stringify({ a: { ok: true, wert: { id: 'geonames:2988507', name: 'Paris', region: 'Île-de-France', country: 'Frankreich', lat: 48.8534, lon: 2.3488, typ: 'city' } }, f: null }) + '\n' })
      })
      await ziel.selectOption('anderer-ort')
      await search.getByLabel('Stadt, Insel oder Region').fill('Paris')
      await page.getByRole('option', { name: /Paris/ }).click()
      await requested
      assert.equal(await submit.isDisabled(), true)
      await ziel.selectOption('bkk')
      hold = false; release()
      await ziel.selectOption('anderer-ort')
      assert.equal(await search.getByLabel('Stadt, Insel oder Region').inputValue(), '', 'unfinished selection is not retained')
      await zeitraumSetzen(page, search, date(10), date(14))
      await search.getByLabel('Stadt, Insel oder Region').fill('Paris')
      await page.getByRole('option', { name: /Paris/ }).click()
      await page.waitForFunction(() => !document.querySelector('form.stay22-search button[type=submit]').disabled)
      const beforeParis = calls.length
      await submit.click()
      await page.locator('[data-stay22-phase="rahmen"]').waitFor()
      await neuerAufruf(beforeParis, { lat: '48.8534', lng: '2.3488', address: /^Paris, Île-de-France, Frankreich$/ }, 'confirmed Paris search')
      await ziel.selectOption('bkk')
      await ziel.selectOption('anderer-ort')
      assert.equal(await search.getByLabel('Stadt, Insel oder Region').inputValue(), 'Paris', 'confirmed selection is retained')
      const beforeParisAgain = calls.length
      await submit.click()
      await page.locator('[data-stay22-phase="rahmen"]').waitFor()
      await neuerAufruf(beforeParisAgain, { lat: '48.8534', lng: '2.3488' }, 'retained Paris search')
    }
    const beforeRefusal = calls.length
    await page.evaluate(() => {
      window.PrivacyBee = { getAllConsents: () => ({ SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true, ANALYTICS_STORAGE: false, AD_STORAGE: false, AD_USER_DATA: false, AD_PERSONALIZATION: false, PERSONALIZATION_STORAGE: false }), getConsent: () => false, hasExplicitConsent: () => true }
      document.dispatchEvent(new Event('privacybee:consent-changed'))
    })
    await page.locator('[data-stay22-phase="datenschutz"]').waitFor()
    await absent()
    await submit.click()
    await page.locator('[data-stay22-phase="datenschutz"]').waitFor()
    assert.equal(calls.length, beforeRefusal)
    await page.evaluate(() => { delete window.PrivacyBee })
    await page.getByRole('button', { name: 'Erneut laden', exact: true }).click()
    await absent()
    assert.equal(calls.length, beforeRefusal, 'missing previously observed CMP stays closed')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false)
    await graphUnveraendert('end of case')
    console.log(`${label}: validation, stage drafts and card return, POIs, views, modal preservation/focus, itinerary handoff/back, consent and unchanged graph passed${label === 'Desktop Chromium' ? '; delayed city confirmation and recovery passed' : ''}`)
  } finally { await browser.close() }
}

if (!process.env.STAY22_BROWSER_CASE || process.env.STAY22_GEGENPROBE === '1') {
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'de-CH', ignoreHTTPSErrors: true })
    await context.addInitScript(({ storageKey, original, flag }) => {
      if (window !== window.top) return
      if (sessionStorage.getItem(flag) === '1') return
      sessionStorage.setItem(flag, '1')
      localStorage.setItem(storageKey, original)
    }, { storageKey, original, flag: 'jetnity:stay22-fixture-init' })
    const page = await context.newPage()
    const calls = []
    await lokalAbschotten(page, calls)
    await page.goto(target, { waitUntil: 'domcontentloaded' })
    await page.locator('form.stay22-search').waitFor()
    assert.equal(await page.evaluate(key => localStorage.getItem(key), storageKey), original, 'Gegenprobe: fixture initialized once')
    await page.evaluate(key => localStorage.removeItem(key), storageKey)
    assert.equal(await page.evaluate(key => localStorage.getItem(key), storageKey), null, 'Gegenprobe: fixture deleted')
    await page.goto(target, { waitUntil: 'domcontentloaded' })
    const restored = await page.evaluate(key => localStorage.getItem(key), storageKey)
    assert.equal(restored, null, 'Gegenprobe: deleted fixture is not restored on later navigation')
    let erkannt = false
    try {
      assert.equal(restored, original, 'guest trip unchanged after deleted fixture navigation')
    } catch (error) {
      erkannt = error instanceof assert.AssertionError
    }
    assert.equal(erkannt, true, 'Gegenprobe: integrity check detects the missing graph')
    console.log('Gegenprobe: deleted fixture not restored; integrity check detected the missing graph')
  } finally { await browser.close() }
}
