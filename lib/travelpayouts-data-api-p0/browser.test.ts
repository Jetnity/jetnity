import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import type { Browser } from 'playwright'
import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { beispiel, einfach, probe, pruefadapter, retour, stand, zeile } from '@/scripts/travelpayouts-data-api-p0/beispiele'
import { ausgewaehltesDatum, vorschau } from '@/scripts/travelpayouts-data-api-p0/vorschau'
import { auswerten, type Auswahl } from './vertrag'

const bilder = process.env.TP_P0_PROOF
let browser: Browser
before(async () => { browser = await motorStarten('chromium') })
after(async () => { await browser?.close() })

const faelle: [number, boolean, Auswahl][] = [
  [1280, false, einfach],
  [1024, true, { ...retour, von: 'GVA' }],
  [390, false, { ...retour, von: 'BSL', feld: 'rueck' }],
  [320, true, einfach],
]

for (const [width, dark, a] of faelle) {
  test(width + ' px · ' + a.von + ' · ' + a.feld + ' · natives Datumsfeld ohne Fremdabruf und Speicher', async t => {
    const mobil = width < 600
    const c = await browser.newContext({
      viewport: { width, height: mobil ? 844 : 860 }, hasTouch: mobil, serviceWorkers: 'block',
      javaScriptEnabled: false, locale: 'de-CH', colorScheme: dark ? 'dark' : 'light',
    })
    t.after(() => c.close())
    const e = await beispiel(a)
    const html = vorschau(e, stand, dark)
    assert.doesNotMatch(html, /<script|<iframe|<img|<a\s|\s(?:src|href|action|on\w+)=|url\(|https?:\/\//i)
    const seite = await c.newPage()
    const url = 'https://preisorientierung.invalid/'
    const aufrufe: string[] = []
    await c.route('**/*', route => {
      aufrufe.push(route.request().url())
      if (aufrufe.length === 1 && route.request().url() === url && route.request().method() === 'GET') {
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
      }
      return route.abort()
    })
    await seite.goto(url)
    const wert = () => seite.locator('form').evaluate(form => Array.from(new FormData(form as HTMLFormElement).entries()))
    const tage = seite.getByRole('radio')
    assert.equal(await tage.count(), 7)
    assert.equal(await tage.nth(4).isDisabled(), true)
    assert.deepEqual(await wert(), [[a.feld, a.feld === 'hin' ? a.hin : a.rueck]])
    assert.match(await seite.locator('footer').innerText(), /09:16 · 19 Min\. alt.*Aviasales Data API · Simulierte Richtwerte/s)
    assert.equal(await seite.getByText('Kein Wert').count(), 1)
    assert.equal(await seite.getByText('−56 CHF').count(), 1)
    const tag = a.feld === 'hin' ? '2027-04-13' : '2027-04-20'
    if (mobil) {
      const luecke = await tage.nth(4).boundingBox()
      assert.ok(luecke)
      await seite.touchscreen.tap(luecke.x + luecke.width / 2, luecke.y + luecke.height / 2)
      assert.equal(await tage.nth(3).isChecked(), true)
      await seite.locator('.tag').nth(1).tap()
    } else {
      await seite.keyboard.press('Tab')
      assert.equal(await tage.nth(3).evaluate(el => el.matches(':focus-visible')), true)
      await seite.keyboard.press('ArrowRight')
      assert.equal(await tage.nth(5).isChecked(), true)
      await seite.keyboard.press('ArrowLeft')
      await seite.keyboard.press('ArrowLeft')
      await seite.keyboard.press('ArrowLeft')
    }
    assert.equal(await tage.nth(1).isChecked(), true)
    assert.equal(await seite.locator('.gewaehlt:visible').count(), 1)
    assert.match(await seite.locator('.gewaehlt:visible').innerText(), a.feld === 'hin' ? /13\. April/ : /20\. April/)
    assert.deepEqual(await wert(), [[a.feld, tag]])
    assert.equal(ausgewaehltesDatum(e, tag, stand), tag)
    assert.equal(ausgewaehltesDatum(e, '2027-04-16', stand), null)
    assert.equal(ausgewaehltesDatum(e, '2027-04-23', stand), null)
    assert.equal(ausgewaehltesDatum(e, tag, stand + 6 * 3600_000), null)
    assert.equal(await seite.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    const layout = await seite.evaluate(() => {
      const selected = document.querySelector('.tag:has(:checked) + .auswahl .gewaehlt')!.getBoundingClientRect()
      const box = document.querySelector('.tag:has(:checked) + .auswahl')!.getBoundingClientRect()
      return {
        sichtbar: selected.top >= box.top && selected.bottom <= box.bottom + 1 && selected.width > 0,
        tasten: [...document.querySelectorAll('.tag')].every(el => {
          const r = el.getBoundingClientRect()
          return r.width >= 44 && r.height >= 44 && el.scrollWidth <= el.clientWidth + 1
        }),
      }
    })
    assert.deepEqual(layout, { sichtbar: true, tasten: true })
    assert.deepEqual(await c.cookies(), [])
    assert.deepEqual(await seite.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0])
    assert.deepEqual(aufrufe, [url])
    assert.equal(c.pages().length, 1)
    assert.equal(seite.url(), url)
    t.diagnostic(browser.version() + ' · Skripte aus · ein Testdokument · keine Folgerequests, Cookies oder Speicherung')
    if (bilder) {
      await seite.screenshot({ fullPage: true, path: join(bilder, width + '.png') })
      writeFileSync(join(bilder, width + '.html'), html)
    }
  })
}

test('Leere, abgelaufene und gesperrte Ansichten bieten weder Preis noch Auswahl', async () => {
  const e = await beispiel(einfach)
  const texte = ['deaktiviert', 'ungueltig', 'fehler', 'limit', 'leer', 'veraltet'] as const
  const seiten = texte.map(status => vorschau({ status }, stand))
  for (const html of [...seiten, vorschau(e, stand + 6 * 3600_000)]) assert.equal(html, '')
})

test('Kein Preishinweis bei fehlender CH/CHF-Abdeckung trotz plausibler Richtwerte', async () => {
  for (const herkunft of [{ markt: undefined }, { markt: 'DE' }, { waehrung: 'EUR' }]) {
    const p = pruefadapter(async () => ({ ...probe([zeile()]), ...herkunft }), () => stand)
    const e = await p.lesen(einfach)
    assert.equal(vorschau(e, stand), '')
    assert.equal(ausgewaehltesDatum(e, einfach.hin, stand), null)
  }
})

test('Unterschiedliche Fundzeiten sind je Tag sichtbar und abgelaufene Vergleiche verschwinden', () => {
  const e = auswerten(einfach, { success: true, data: [
    { ...zeile(), expires_at: '2027-04-07T07:36:00Z' },
    { ...zeile(), depart_date: '2027-04-13', value: 119.95, found_at: '2027-04-07T07:30:00Z' },
  ] }, stand)
  const html = vorschau(e, stand)
  assert.match(html, /09:30/)
  assert.match(html, /09:16/)
  assert.match(html, /−64\.05 CHF/)
  const spaeter = stand + 60_000
  const rest = vorschau(e, spaeter)
  assert.doesNotMatch(rest, /09:16|−64\.05 CHF|data-guenstig="true"/)
  assert.match(rest, /Für den Wunschtag fehlt ein Vergleichspreis/)
  assert.equal(ausgewaehltesDatum(e, einfach.hin, spaeter), null)
  assert.equal(ausgewaehltesDatum(e, '2027-04-13', spaeter), '2027-04-13')
})

test('Keine Ersparnis ohne passende Referenz oder bei abweichenden Umstiegen', () => {
  const p = { ...zeile(), depart_date: '2027-04-13', value: 60 }
  for (const data of [[p], [{ ...p, number_of_changes: 1 }, zeile()]]) {
    const html = vorschau(auswerten(einfach, { success: true, data }, stand), stand)
    assert.doesNotMatch(html, /−124 CHF|data-guenstig="true"/)
  }
})
