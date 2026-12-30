import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import type { Browser, Page } from 'playwright'

import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { vorschau } from './vorschau'

const ziel = process.env.RP04_EVIDENCE
const origin = 'http://127.0.0.1/merkliste'
let browser: Browser
let html: string
const protokoll: object[] = []
before(async () => {
  html = vorschau()
  if (ziel) {
    mkdirSync(ziel, { recursive: true })
    writeFileSync(join(ziel, 'Merkliste.html'), html)
  }
  browser = await motorStarten('chromium')
})
after(async () => {
  if (ziel) writeFileSync(join(ziel, 'chromium.json'), JSON.stringify({ version: browser?.version(), protokoll }, null, 2))
  await browser?.close()
})

async function pruefen(breite: number, dunkel: boolean, schrift: number, aktion: (page: Page) => Promise<void>) {
  const context = await browser.newContext({
    viewport: { width: breite, height: breite < 500 ? 844 : 900 },
    colorScheme: dunkel ? 'dark' : 'light', locale: 'de-CH', serviceWorkers: 'block',
  })
  const extern: string[] = [], fehler: string[] = []
  await context.route('**/*', route => {
    if (route.request().url() === origin && route.request().isNavigationRequest()) {
      return route.fulfill({ contentType: 'text/html', body: html })
    }
    extern.push(route.request().url())
    return route.abort()
  })
  // Rohes Browser-Skript, damit keine Node- bzw. TSX-Hilfsfunktion benötigt wird.
  await context.addInitScript(`
    const sperre = () => { throw new Error('Speicherzugriff bei abgelehnten Cookies') }
    Object.defineProperty(document, 'cookie', { get: sperre, set: sperre })
    for (const feld of ['localStorage', 'sessionStorage', 'indexedDB']) {
      Object.defineProperty(window, feld, { get: sperre })
    }
    const werte = {
      SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true, ANALYTICS_STORAGE: false,
      AD_STORAGE: false, AD_USER_DATA: false, AD_PERSONALIZATION: false, PERSONALIZATION_STORAGE: false,
    }
    Object.defineProperty(window, 'PrivacyBee', { value: {
      hasExplicitConsent: () => true,
      getConsent: k => werte[k],
      getAllConsents: () => werte,
    } })
  `)
  const page = await context.newPage()
  page.on('pageerror', error => fehler.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') fehler.push(msg.text()) })
  try {
    await page.goto(origin)
    await page.locator('main').waitFor()
    await page.evaluate(size => { document.documentElement.style.fontSize = size + '%' }, schrift)
    assert.equal(await page.locator('main').getAttribute('data-thema'), dunkel ? 'dunkel' : 'hell')
    assert.equal(await page.getByRole('article').count(), 9)
    assert.equal(await page.locator('a, iframe, form, [src], [href]').count(), 0)
    await aktion(page)
    assert.deepEqual(await context.cookies(), [])
    assert.deepEqual(extern, [])
    assert.deepEqual(fehler, [])
  } finally {
    protokoll.push({ breite, dunkel, schrift, extern, fehler })
    await context.close()
  }
}

async function layout(page: Page, name: string) {
  const messung = await page.evaluate(() => {
    const probleme: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>('button, input, select, dialog[open], article')) {
      const r = el.getBoundingClientRect()
      if (!r.width) continue
      if (r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1 ||
        (el.matches('button,input,select') && (r.height < 44 || r.width < 44))) {
        probleme.push([el.tagName, el.textContent, r.width, r.height, el.scrollWidth, el.clientWidth].join(' '))
      }
    }
    return { breite: innerWidth, dokument: document.documentElement.scrollWidth, probleme }
  })
  protokoll.push({ name, ...messung })
  if (ziel) await page.screenshot({ path: join(ziel, name + '.png'), fullPage: !name.includes('vergleich') })
  assert.equal(messung.dokument, messung.breite)
  assert.deepEqual(messung.probleme, [])
}

for (const breite of [1440, 1280, 768, 390, 375, 320]) for (const dunkel of [false, true]) {
  const name = breite + '-' + (dunkel ? 'dunkel' : 'hell')
  test('Ansicht und Vergleich ohne optionale Cookies · ' + name, async () => {
    await pruefen(breite, dunkel, 100, async page => {
      await layout(page, name)
      await page.getByRole('button', { name: /^Suchen/ }).click()
      await page.getByRole('combobox').selectOption('stay')
      assert.equal(await page.getByRole('article').count(), 2)
      for (const w of ['CHF', 'EUR']) await page.getByRole('button', { name: new RegExp('^Vergleichen .*' + w) }).click()
      await page.getByRole('button', { name: 'Vergleichen (2)', exact: true }).click()
      const dialog = page.getByRole('dialog')
      assert.match(await dialog.innerText(), /keinen Preisvergleich und keine Umrechnung/)
      assert.equal(await dialog.locator('article').count(), 2)
      assert.match(await dialog.innerText(), /CHF gesamt/)
      assert.match(await dialog.innerText(), /EUR pro Nacht/)
      await layout(page, name + '-vergleich')
      await page.keyboard.press('Escape')
      assert.equal(await dialog.count(), 0)
      assert.equal(await page.locator(':focus').innerText(), 'Vergleichen (2)')
    })
  })
}

test('Tastatur, Kombifilter, Auswahlgrenze, Entfernen und Rückgängig ohne Restzustand', async () => {
  await pruefen(390, false, 100, async page => {
    const taste = (name: string) => page.getByRole('button', { name, exact: true })
    await page.keyboard.press('Tab')
    assert.equal(await page.locator(':focus').getAttribute('aria-label'), 'Dunkelmodus')
    assert.equal(await page.locator(':focus').evaluate(e => getComputedStyle(e).outlineStyle), 'solid')
    await page.keyboard.press('Enter')
    assert.equal(await page.locator('main').getAttribute('data-thema'), 'dunkel')
    const wahl = page.locator('article .wahl')
    for (let i = 0; i < 3; i++) await wahl.nth(i).press('Space')
    assert.ok(await wahl.nth(3).isDisabled())
    await taste('Vergleichen (3)').press('Enter')
    const dialog = page.getByRole('dialog')
    assert.equal(await dialog.locator('article').count(), 3)
    assert.match(await dialog.innerText(), /keine bestätigte Abfahrt/)
    assert.match(await dialog.innerText(), /nicht gebucht/)
    assert.match(await dialog.innerText(), /Gespeicherte Flugsuche/)
    await taste('Vergleich schliessen').press('Enter')
    assert.equal(await dialog.count(), 0)
    const suche = page.getByRole('searchbox')
    await suche.fill('hotel')
    assert.equal(await page.getByRole('article').count(), 1)
    assert.match(await page.getByRole('status').innerText(), /ausgefilterte/)
    await page.locator('.loeschen').press('Enter')
    assert.ok(await taste('Vergleichen (2)').isEnabled())
    assert.equal(await page.getByRole('article').count(), 0)
    assert.equal(await page.locator(':focus').innerText(), '0 von 8 angezeigt')
    await taste('Rückgängig').press('Space')
    assert.equal(await page.getByRole('article').count(), 1)
    assert.equal(await wahl.first().getAttribute('aria-pressed'), 'false')
    await taste('Filter löschen').press('Enter')
    assert.equal(await page.getByRole('article').count(), 9)
    await taste('Auswahl leeren').press('Enter')
    assert.ok(await taste('Vergleichen (0)').isDisabled())
    for (let i = 0; i < 9; i++) await page.locator('.loeschen').first().press('Enter')
    assert.equal(await page.getByRole('article').count(), 0)
    await taste('Beispiele wiederherstellen').press('Enter')
    assert.equal(await page.getByRole('article').count(), 9)
    await page.locator('.loeschen').first().click()
    assert.equal(await page.getByRole('article').count(), 8)
    await page.reload()
    await page.getByRole('article').first().waitFor()
    assert.equal(await page.getByRole('article').count(), 9)
    assert.equal(await page.locator('main').getAttribute('data-thema'), 'hell')
  })
})

test('200 % Schrift bei 375 px und 1280 px', async () => {
  for (const breite of [375, 1280]) {
    await pruefen(breite, true, 200, async page => {
      await layout(page, breite + '-schrift-200')
      await page.locator('.wahl').nth(0).click()
      await page.locator('.wahl').nth(1).click()
      await page.locator('.primaer').click()
      await layout(page, breite + '-schrift-200-vergleich')
      const dialog = page.getByRole('dialog')
      assert.ok(await dialog.locator('h2').evaluate(e => e.clientHeight <= parseFloat(getComputedStyle(e).lineHeight) + 1))
      await page.keyboard.press('End')
      await page.waitForFunction(() => {
        const fenster = document.querySelector('dialog')!
        return fenster.scrollTop + fenster.clientHeight >= fenster.scrollHeight - 1
      })
      await page.keyboard.press('Escape')
      assert.equal(await dialog.count(), 0)
    })
  }
})
