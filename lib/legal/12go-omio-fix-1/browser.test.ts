import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import type { Plugin } from 'esbuild'
import type { Browser, Page } from 'playwright'
import { prepareTestBanner, testOrigin } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { kontoAttrappe, kuenftigeReise, motorStarten, SPEICHER, werkbankServer } from '@/lib/trips/organisieren/browser-werkbank'
import { leistenPruefen } from '@/lib/ui/reise-leisten.browser'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

const evidence = process.env.VERBINDUNGEN_EVIDENCE
const protokoll: object[] = []
const orte = [
  { id: '10', name: 'Bangkok', country: 'TH', lat: 13.75, lng: 100.5, placeId: 'geonames:1609350' },
  { id: '11', name: 'Phuket', country: 'TH', lat: 7.89, lng: 98.40, placeId: 'geonames:1151254' },
  { id: '12', name: 'Zürich', country: 'CH', lat: 47.38, lng: 8.54, placeId: null },
  { id: '13', name: 'Wien', country: 'AT', lat: 48.21, lng: 16.37, placeId: null },
]
function reise() {
  const basis = kuenftigeReise()
  const stages = [0, 1, 0, 1].map((index, i) => {
    const o = orte[index]!
    return { ...basis.stages[0]!, id: 'etappe-' + i, position: i + 1, name: o.name, placeId: o.placeId,
      latitude: o.lat, longitude: o.lng, countryCode: o.country, arrivalDate: '2027-01-1' + (1 + i), departureDate: null }
  })
  return { ...basis, title: 'Thailand', travellers: 2, stages, startDate: '2027-01-11', endDate: '2027-01-14',
    origin: null, originPlaceId: null, days: stages.map((s, i) => ({
      ...basis.days[i]!, dayIndex: i + 1, stageId: s.id, dayDate: s.arrivalDate, items: [],
    })) }
}

// Ausschliesslich im isolierten zweiten Test-Bundle. Die erste Montage verwendet
// den unveränderten Auslieferungszustand. Keine Testschalter in der Anwendung.
const synthetischeFreigabe: Plugin = {
  name: 'synthetische-cmp-freigabe',
  setup(build) {
    build.onLoad({ filter: /privacybee-cmp[/\\]vertrag\.ts$/ }, ({ path }) => ({
      loader: 'ts',
      contents: readFileSync(path, 'utf8').replace(/(CMP_(?:BANNER_)?RELEASE_AUTHORIZED = )false/g, '$1true'),
    }))
  },
}
let browser: Browser
let server: Awaited<ReturnType<typeof werkbankServer>>
before(async () => {
  const [css, original, probe] = await Promise.all([
    projektCss(), bundeln(false, undefined, [kontoAttrappe]), bundeln(false, undefined, [kontoAttrappe, synthetischeFreigabe]),
  ])
  server = await werkbankServer(url => dokument(css, url.searchParams.has('probe') ? probe : original))
  browser = await motorStarten('chromium')
})
after(async () => {
  if (evidence) writeFileSync(join(evidence, 'netz-und-ui.json'), JSON.stringify(protokoll, null, 2))
  await browser?.close()
  await server?.schliessen()
})

const bereich = (p: Page) => p.locator('[data-organisieren-suche="verbindungen"]')
const ausgang = (p: Page) => bereich(p).locator('a[data-twelve-go-art]')
const pause = (p: Page) => p.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
type Zustand = 'fehlt' | 'nein' | 'teil' | 'teil2' | 'implizit' | 'fehler' | 'ja'
async function consent(page: Page, zustand: Zustand, signal = true) {
  await page.evaluate(({ zustand, signal }) => {
    const werte: Record<string, boolean> = {
      SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true, ANALYTICS_STORAGE: false,
      AD_STORAGE: !['teil2', 'nein'].includes(zustand), AD_USER_DATA: !['teil', 'nein'].includes(zustand),
      AD_PERSONALIZATION: false, PERSONALIZATION_STORAGE: false,
    }
    window.PrivacyBee = zustand === 'fehlt' ? undefined : {
      getConsent: (k: string) => werte[k], getAllConsents: () => werte,
      hasExplicitConsent: () => {
        if (zustand === 'fehler') throw Error()
        return zustand !== 'implizit'
      },
    }
    if (signal) document.dispatchEvent(new CustomEvent('privacybee:consent-changed', { detail: { granted: true } }))
  }, { zustand, signal })
  await pause(page)
}
async function montage(probe = false, thema = 'light', uhr = false, banner = probe) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 960 }, locale: 'de-CH', serviceWorkers: 'block' })
  const extern: string[] = [], intern: string[] = [], fehler: string[] = []
  const page = await context.newPage()
  const messung = { probe, banner, thema, extern, intern, fehler }
  protokoll.push(messung)
  page.on('pageerror', e => fehler.push(e.message))
  const origin = banner ? testOrigin : server.origin
  if (uhr) await page.clock.install({ time: new Date('2027-01-08T22:58:00Z') })
  else await page.clock.setFixedTime(new Date('2027-01-08T12:00:00Z'))
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== server.origin) {
      extern.push(url.origin + url.pathname)
      return route.abort()
    }
    return route.continue()
  })
  if (banner) await prepareTestBanner(page, server.origin)
  await context.route(origin + '/**', route => {
    const url = new URL(route.request().url())
    intern.push(url.pathname + url.search)
    if (url.pathname === '/api/mobility/omio') {
      const date = '2027-01-01'
      return route.fulfill({ json: url.search
        ? { date, options: [{ mode: 'bus', preis: 1420, minuten: 197 }, { mode: 'train', preis: 5600, minuten: 154 }] }
        : { date, places: orte.map(o => ({ ...o, placeId: null })) } })
    }
    return route.fallback()
  })
  await page.addInitScript(({ key, trip, thema }) => {
    if (window.top !== window) return
    localStorage.setItem(key, JSON.stringify(trip))
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    localStorage.setItem('AD_STORAGE', 'true')
    localStorage.setItem('AD_USER_DATA', 'true')
    window.open = url => { document.documentElement.dataset.ausgang = String(url); return null }
    window.addEventListener('click', e => {
      const a = e.target instanceof Element ? e.target.closest('a') : null
      if (a && a.origin !== location.origin && !e.defaultPrevented) {
        e.preventDefault()
        document.documentElement.dataset.ausgang = a.href
      }
    })
  }, { key: SPEICHER, trip: reise(), thema })
  await page.goto(origin + '/reisen/trip-white-mint?ansicht=organisieren&kategorie=verbindungen&consent=true' + (probe ? '&probe' : ''))
  await bereich(page).locator('.ov-search fieldset:not(:disabled)').waitFor()
  return { page, intern, async schliessen() {
    await context.close()
    assert.deepEqual(extern, [])
    assert.deepEqual(fehler, [])
    assert.equal(intern.some(s => s.includes('twelve-go-timetable')), false)
  } }
}

async function suchen(p: Page) {
  await bereich(p).locator('.org-go').press('Enter')
  await bereich(p).locator('.ov-card').first().waitFor()
  await pause(p)
}
async function navigation(p: Page, status: string, erwartet: string) {
  const link = ausgang(p)
  assert.equal(await link.getAttribute('href'), 'https://12go.asia/')
  assert.equal(await p.locator('a[href*="sjv.io"],a[href*="sub_id"],a[href*="17323861"],link[rel="preconnect"],link[rel="prefetch"],link[rel="dns-prefetch"]').count(), 0)
  await p.evaluate(() => { delete document.documentElement.dataset.ausgang })
  await link.press('Enter')
  const ziel = await p.locator('html').getAttribute('data-ausgang')
  protokoll.push({ status, lokalAbgefangenerKlick: ziel })
  assert.equal(ziel, erwartet)
}

test('O02–O07/O16 Nur im isolierten Freigabefall und mit aktueller doppelter Zustimmung', async () => {
  const { page, schliessen } = await montage(true)
  try {
    await suchen(page)
    for (const status of ['fehlt', 'nein', 'teil', 'teil2', 'implizit', 'fehler', 'ja'] as const) {
      await consent(page, status)
      await navigation(page, status, status === 'ja'
        ? 'https://12go.asia/?z=17323861&sub_id=jetnity-mobility-route' : 'https://12go.asia/')
    }
    await ausgang(page).click({ modifiers: ['Control'] })
    assert.equal(await page.locator('html').getAttribute('data-ausgang'), 'https://12go.asia/')
    assert.equal(await bereich(page).locator('.ov-offerlink').getAttribute('href'), 'https://www.omio.com/')
    await consent(page, 'nein', false)
    await navigation(page, 'Widerruf vor Signal', 'https://12go.asia/')
    await consent(page, 'nein')
    await navigation(page, 'Widerruf', 'https://12go.asia/')
    await bereich(page).getByRole('button', { name: 'Karte anzeigen' }).click()
    await bereich(page).locator('.ov-map').waitFor()
    assert.equal(await page.locator('.ov-canvas').count(), 0)
    await page.reload()
    await bereich(page).locator('.ov-search fieldset:not(:disabled)').waitFor()
    await suchen(page)
    await navigation(page, 'Remount', 'https://12go.asia/')
  } finally { await schliessen() }
})

test('O04 Clientseitige Aktivierung über gefälschten Banner, Storage und Query bleibt wirkungslos', async () => {
  const { page, schliessen } = await montage(false, 'light', false, true)
  try {
    await consent(page, 'ja')
    await suchen(page)
    await navigation(page, 'Quellfreigaben aus', 'https://12go.asia/')
  } finally { await schliessen() }
})

test('O09 Fehlende, zukünftige und ungültige Antwortdaten erben keinen Preisstand aus dem Register', async () => {
  const { page, schliessen } = await montage()
  try {
    for (const date of [undefined, '2027-01-09', '2027-02-31']) {
      await page.route('**/api/mobility/omio?*', route => route.fulfill({
        json: { date, options: [{ mode: 'bus', preis: 9999, minuten: 61 }] },
      }), { times: 1 })
      await suchen(page)
      const liste = bereich(page).locator('.ov-list')
      assert.match(await liste.innerText(), /1 Std. 1 Min./)
      assert.doesNotMatch(await liste.innerText(), /99.99|CHF/)
      assert.equal(await ausgang(page).count(), 1)
      await page.reload()
      await bereich(page).locator('.ov-search fieldset:not(:disabled)').waitFor()
    }
  } finally { await schliessen() }
})

test('O09 Kalenderwechsel im geöffneten Vergleich sperrt Preis ohne neue Suche', async () => {
  const { page, schliessen, intern } = await montage(false, 'light', true)
  try {
    await suchen(page)
    const liste = bereich(page).locator('.ov-list')
    assert.match(await liste.innerText(), /CHF 14.20/)
    const vorher = intern.filter(url => url.startsWith('/api/')).length
    await page.clock.fastForward(125_000)
    await bereich(page).getByText(/Keine aktuellen Richtpreise/).waitFor()
    assert.doesNotMatch(await liste.innerText(), /14.20|56.00/)
    assert.match(await liste.innerText(), /3 Std. 17 Min./)
    assert.equal(intern.filter(url => url.startsWith('/api/')).length, vorher)
    if (evidence) await liste.screenshot({ path: join(evidence, 'screens/tag-8.png') })
  } finally { await schliessen() }
})

async function waehlen(page: Page, index: number, name: string) {
  const feld = bereich(page).locator('.ov-place input').nth(index)
  await feld.fill(name)
  await feld.press('ArrowDown')
  await feld.press('Enter')
  assert.equal(await feld.inputValue(), name)
}

test('O05/O08/O12/O13 Ohne Marketing bleiben Etappen, manuelle Suche, Merken und Eintragen bedienbar', async () => {
  const { page, schliessen } = await montage()
  const ui = bereich(page)
  try {
    await consent(page, 'nein')
    await suchen(page)
    assert.match(await ui.locator('.ov').innerText(), /12\.01\.2027/)
    assert.equal(await ausgang(page).count(), 1)
    assert.equal(await ausgang(page).evaluate(a => Boolean(a.compareDocumentPosition(document.querySelector('.ov button[aria-expanded]')!) & Node.DOCUMENT_POSITION_FOLLOWING)), true)
    await navigation(page, 'Auslieferungszustand', 'https://12go.asia/')
    const herz = ui.locator('[data-merkherz]').first()
    await herz.press('Space')
    assert.equal(await herz.getAttribute('aria-pressed'), 'true')
    const abschnitt = (tag: string) => ui.getByRole('button', { name: new RegExp('Bangkok.*Phuket.*' + tag) })
    await abschnitt('14.01.2027').press('Enter')
    assert.equal(await herz.getAttribute('aria-pressed'), 'false')
    await abschnitt('12.01.2027').press('Enter')
    assert.equal(await herz.getAttribute('aria-pressed'), 'true')
    await waehlen(page, 0, 'Zürich')
    await waehlen(page, 1, 'Wien')
    await suchen(page)
    await ui.getByRole('heading', { name: 'Zürich → Wien' }).waitFor()
    assert.equal(await ausgang(page).count(), 0)
    assert.equal(await ui.locator('.ov-offerlink').getAttribute('href'), 'https://www.omio.com/')
    assert.match(await ui.locator('.ov').innerText(), /12\.01\.2027 und 2 Personen/)
    if (evidence) await ui.screenshot({ path: join(evidence, 'screens/zuerich-wien.png') })
    await ui.locator('.sl-ausloeser').click()
    await ui.getByRole('button', { name: 'Reisende verringern' }).click()
    await ui.getByRole('button', { name: 'Übernehmen', exact: true }).click()
    assert.equal(await ui.locator('.ov-offerlink').count(), 0)
    await suchen(page)
    assert.match(await ui.locator('.ov').innerText(), /12\.01\.2027 und 1 Person neu/)
    await waehlen(page, 0, 'Bangkok')
    await waehlen(page, 1, 'Koh Chang')
    await ui.locator('.org-go').press('Enter')
    assert.equal(await ausgang(page).getAttribute('href'), 'https://12go.asia/de/travel/bangkok/koh-chang?curr=CHF')
    await waehlen(page, 1, 'Phuket')
    await suchen(page)
    assert.equal(await ausgang(page).count(), 1)
    assert.match(await ui.locator('.ov').innerText(), /CHF wählen.*12\.01\.2027 und 1 Person/)
    await ui.locator('[data-selbst-eintragen] button').click()
    const editor = page.locator('form[aria-label="Neuer Eintrag"]')
    await editor.waitFor()
    assert.equal(await editor.locator('input[type="radio"]:checked').inputValue(), 'transfer')
    await editor.getByRole('button', { name: 'Speichern', exact: true }).click()
    await editor.waitFor({ state: 'hidden' })
    const eintrag = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).days
      .flatMap((d: { items: object[] }) => d.items).find((i: { kind: string }) => i.kind === 'transfer'), SPEICHER)
    assert.match(eintrag.title, /Bangkok.*Phuket/)
  } finally { await schliessen() }
})

test('O12/O13 Bei Katalogausfall bleiben gespeicherte Etappen und beide neutralen Ziele zugänglich', async () => {
  const { page, schliessen } = await montage()
  try {
    await page.route('**/api/mobility/omio', route => route.fulfill({ status: 503, json: {} }))
    await page.reload()
    const liste = page.locator('[data-verbindungen-ohne-suche]')
    await liste.waitFor()
    assert.equal(await liste.locator('a[href="https://www.omio.com/"]').count(), 1)
    assert.equal(await liste.locator('a[href="https://12go.asia/"]').count(), 1)
    assert.equal(await liste.locator('[data-selbst-eintragen] button').isEnabled(), true)
    await liste.getByRole('button', { name: /Bangkok.*Phuket.*14.01.2027/ }).press('Enter')
    assert.match(await liste.innerText(), /14\.01\.2027 und 2 Personen/)
  } finally { await schliessen() }
})

test('O15 Verbindungen im Gast-Arbeitsbereich, fünf Breiten, zwei Themen und doppelte Schrift', async () => {
  for (const thema of ['light', 'dark']) {
    const { page, schliessen } = await montage(false, thema)
    try {
      await suchen(page)
      for (const [width, height] of [[1440, 900], [1280, 800], [768, 1024], [390, 844], [375, 812]]) {
        await page.setViewportSize({ width, height })
        for (const schrift of [100, 200]) {
          await page.evaluate(prozent => { document.documentElement.style.fontSize = prozent + '%' }, schrift)
          await pause(page)
          const ui = bereich(page)
          await leistenPruefen(ui)
          await ausgang(page).focus()
          await page.keyboard.press('Tab')
          await page.keyboard.press('Shift+Tab')
          const pruefung = await ui.evaluate(root => {
            const html = document.documentElement
            const fehler: string[] = []
            for (const el of root.querySelectorAll<HTMLElement>('.ov a, .ov button, .ov select, button.org-go, [data-selbst-eintragen] button')) {
              const r = el.getBoundingClientRect()
              if (r.width < 43.99 || r.height < 43.99 || r.left < -0.5 || r.right > innerWidth + 0.5 ||
                el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
                fehler.push([el.outerHTML.slice(0, 95), r.left, r.width, r.height, el.scrollWidth].join(' '))
              }
            }
            return { breite: innerWidth, schrift: getComputedStyle(html).fontSize, thema: root.closest('.workspace-shell')?.getAttribute('data-workspace-theme'),
              ueberlauf: html.scrollWidth - html.clientWidth, fehler, fokus: document.activeElement?.hasAttribute('data-twelve-go-art') &&
                getComputedStyle(document.activeElement).outlineStyle !== 'none' }
          })
          protokoll.push(pruefung)
          for (const ziel of ['.org-go', '.ov-offerlink', '[data-twelve-go-art]']) {
            const sichtbar = await ui.locator(ziel).evaluate(el => {
              el.scrollIntoView({ block: 'center', behavior: 'instant' })
              const r = el.getBoundingClientRect()
              return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
            })
            assert.equal(sichtbar, true, ziel)
            if (evidence && ziel !== '.ov-offerlink') {
              const typ = ziel === '.org-go' ? 'suche' : 'partner'
              await page.evaluate(() => window.scrollBy({ top: -innerHeight * .15, behavior: 'instant' }))
              await page.screenshot({ path: join(evidence, 'screens', `${thema}-${width}-${schrift}-${typ}.png`), animations: 'disabled' })
            }
          }
          assert.equal(pruefung.schrift, schrift === 100 ? '16px' : '32px')
          assert.equal(pruefung.thema, thema)
          assert.equal(pruefung.fokus, true)
          assert.equal(pruefung.ueberlauf, 0)
          assert.deepEqual(pruefung.fehler, [])
        }
      }
    } finally { await schliessen() }
  }
})
