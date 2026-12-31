import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test, type TestContext } from 'node:test'
import type { Browser } from 'playwright'

import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { flugVergleichUrl } from './suche'

const app = 'https://jetnity.com'
const host = 'https://jetnity-flight-widget.vercel.app'
const fremd = 'https://jetnity.com.example.org'
const buchung = 'https://booking.example.org/fixture'
const datei = (name: string) => readFileSync('widgets/travelpayouts/' + name, 'utf8')
const regeln: { key: string; value: string }[] = JSON.parse(datei('vercel.json')).headers[0].headers
const headers = Object.fromEntries(regeln.map(h => [h.key, h.value]))
const vergleich = host + '/?flightSearch=ZRH1501BKKc2&origin_airports=0&destination_airports=0'
const karte = host + '/entdecken.html?ziel=VIE'
let browser: Browser
before(async () => { browser = await motorStarten('chromium') })
after(async () => { await browser?.close() })

// Echte statische Dokumente und CSP. Ausschliesslich die Antworten der beiden
// Anbieter und das Buchungsziel sind synthetisch. Keine Route geht ins Netz.
async function umgebung(t: TestContext) {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const anbieter: string[] = [], fehler: string[] = [], buchungen: string[] = []
  const page = await context.newPage()
  page.on('pageerror', e => fehler.push(e.message))
  t.after(async () => {
    await context.close()
    t.diagnostic(JSON.stringify({ anbieter, buchungen, fehler }))
    assert.deepEqual(fehler, [])
  })
  let html = ''
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === app || url.origin === fremd || url.origin === 'https://www.jetnity.com')
      return route.fulfill({ contentType: 'text/html', body: html })
    if (url.origin === host) {
      const name = url.pathname.slice(1) || 'index.html'
      if (/^[a-z]+\.(html|css|js)$/.test(name)) return route.fulfill({
        headers, contentType: name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html',
        body: datei(name),
      })
    }
    if (url.href === buchung) {
      buchungen.push(url.href)
      return route.fulfill({ contentType: 'text/html', body: 'Synthetische Buchungsseite' })
    }
    if (url.href === 'https://tpwgts.com/wl_web/main.js?wl_id=24468' ||
        url.origin + url.pathname === 'https://www.travelpayouts.com/weedle/widget.js') {
      anbieter.push(url.href)
      return route.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': host }, body: `
        const ziel = document.getElementById('zielkarte')
        const wurzel = ziel || document.getElementById('tpwl-tickets').attachShadow({ mode: 'open' })
        wurzel.innerHTML = '<article style="height:440px"><a href="${buchung}" target="_blank" rel="noopener">Testangebot</a></article>'
        wurzel.querySelector('article').dataset.suche = new URLSearchParams(location.search).get(ziel ? 'ziel' : 'flightSearch')
      ` })
    }
    fehler.push(url.href)
    return route.abort()
  })
  const laden = async (src: string, origin = app, policy = 'origin', geschachtelt = false) => {
    const iframe = '<iframe sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms" credentialless referrerpolicy="' + policy + '" src="' + src + '"></iframe>'
    html = '<script>window.meldungen=[]; addEventListener("message", e => window.meldungen.push(e.data))</script>' +
      (geschachtelt ? "<iframe srcdoc='" + iframe + "'></iframe>" : iframe)
    await page.goto(origin + '/reise')
  }
  return { page, laden, anbieter, buchungen, inhalt: page.frameLocator('iframe') }
}

for (const src of [vergleich, karte]) {
  const pfad = new URL(src).pathname
  test(pfad + ' sperrt Direktaufruf auch bei Jetnity-Referrer, fremde, anonyme und verschachtelte Rahmen', async t => {
    const { page, laden, anbieter } = await umgebung(t)
    for (const referer of [undefined, app + '/']) {
      await page.goto(src, { referer })
      assert.equal(await page.evaluate(() => document.referrer), referer ?? '')
      assert.deepEqual(anbieter, [])
      assert.equal(await page.locator('script[src^="https:"]').count(), 0)
      assert.match(await page.locator('#widget-status').innerText(), /Jetnity/)
    }
    await laden(src, fremd)
    await laden(src, app, 'no-referrer')
    assert.match(await page.frameLocator('iframe').locator('#widget-status').innerText(), /Jetnity/)
    await laden(src, app, 'origin', true)
    assert.match(await page.frameLocator('iframe').frameLocator('iframe').locator('#widget-status').innerText(), /Jetnity/)
    assert.deepEqual(anbieter, [])
  })
  test(pfad + ' verwirft mehrdeutige und unbekannte Suchwerte', async t => {
    const { laden, anbieter } = await umgebung(t)
    await laden(src + (src === karte ? '&ziel=BCN' : '&flightSearch=ZRH1501BKK2'))
    await laden(src === karte ? src.replace('VIE', 'XYZ') : src.replace('c2', 'x2'))
    if (src === vergleich) {
      for (const alt of ['w2', 'f2', '0612w2', '-HKT3001f211']) await laden(src.replace('c2', alt))
    }
    assert.deepEqual(anbieter, [])
  })
}

test('Zielkarte behält Ziel, Marker und Weiterleitung im zulässigen Rahmen', async t => {
  const { laden, inhalt, anbieter } = await umgebung(t)
  await laden(karte, 'https://www.jetnity.com')
  assert.equal(await inhalt.locator('article').getAttribute('data-suche'), 'VIE')
  assert.equal(anbieter.length, 1)
  const params = new URL(anbieter[0]!).searchParams
  assert.equal(params.get('destination'), 'VIE')
  assert.equal(params.get('target_host'), 'www.aviasales.com/search')
  assert.equal(params.get('marker'), '804084')
})

test('Economy und Business, dynamische Schatten-DOM-Höhe und Buchungsfenster im isolierten Vergleich', async t => {
  const { laden, page, inhalt, anbieter, buchungen } = await umgebung(t)
  for (const [kabine, code] of [
    ['economy', ''], ['business', 'c'],
  ] as const) {
    const ziel = flugVergleichUrl({
      art: 'gabel', von: 'ZRH', nach: 'BKK', rueckflugAb: 'HKT', hin: '2027-01-15', rueck: '2027-01-30',
      erwachsene: 2, kinder: 1, babys: 1, kabine,
    }, host, '2026-12-30')
    assert.ok('url' in ziel)
    await laden(ziel.url)
    const angebot = inhalt.locator('article')
    assert.equal(await angebot.getAttribute('data-suche'), 'ZRH1501BKK-HKT3001' + code + '211')
    const hoehe = (wert: number) => page.waitForFunction(h =>
      Reflect.get(window, 'meldungen').some((m: { status: string; hoehe: number }) => m.status === 'hoehe' && m.hoehe === h), wert)
    await hoehe(440)
    await angebot.evaluate(el => { el.style.height = '910px' })
    await hoehe(910)
    const meldungen = await page.evaluate(() => Reflect.get(window, 'meldungen')) as { status: string; seq: number }[]
    assert.ok(meldungen.some(m => m.status === 'bereit'))
    const folge = meldungen.filter(m => m.status === 'hoehe').map(m => m.seq)
    assert.ok(folge.every((seq, i) => seq === i + 1))
    t.diagnostic(JSON.stringify({ kabine, meldungen }))
  }
  assert.equal(anbieter.length, 2)
  assert.deepEqual(buchungen, [])
  const [popup] = await Promise.all([page.waitForEvent('popup'), inhalt.getByRole('link', { name: 'Testangebot' }).click()])
  await popup.waitForURL(buchung)
  assert.equal(await popup.locator('body').innerText(), 'Synthetische Buchungsseite')
  assert.equal(popup.url(), buchung)
  assert.deepEqual(buchungen, [buchung])
  assert.equal(page.url(), app + '/reise')
})
