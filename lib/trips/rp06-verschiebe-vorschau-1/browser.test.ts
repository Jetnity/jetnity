import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, type Browser, type Page } from 'playwright'

import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type { PlanAenderung } from '@/lib/trips/trip-plan-integrated/manual'
import type { TripItem } from '@/types/trips'
import { pruefen } from './harness'

let browser: Browser
let seite: string
before(async () => {
  assert.equal(typeof pruefen, 'function')
  const js = await bundeln(false, 'lib/trips/rp06-verschiebe-vorschau-1/harness.tsx')
  seite = dokument(await projektCss(), js)
  const args = ['--no-sandbox', '--disable-dev-shm-usage']
  try {
    browser = await chromium.launch({ args })
  } catch (fehler) {
    // Wie RP-02 kann der Runner nur das vorinstallierte Chrome mitbringen.
    if (!(fehler instanceof Error) || !fehler.message.includes("Executable doesn't exist")) throw fehler
    browser = await chromium.launch({ args, channel: 'chrome' })
  }
  console.log('Chromium', browser.version(), '· synthetische Ablehnung optionaler Zwecke')
}, { timeout: 120_000 })
after(async () => { await browser?.close() })

async function protokoll(page: Page) {
  return JSON.parse(await page.locator('#protokoll').innerText()) as {
    aufrufe: PlanAenderung[]; unveraendert: boolean; punkte: TripItem[]
  }
}

async function bild(page: Page, name: string) {
  const gruppe = page.locator('[data-plan-verschieben]')
  const status = gruppe.getByRole('status')
  assert.equal(await gruppe.getByRole('combobox').getAttribute('aria-describedby'), await status.getAttribute('id'))
  assert.ok(await status.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth))
  assert.ok(await gruppe.evaluate(el => Array.from(el.querySelectorAll('select, button')).every(k => {
    const rect = k.getBoundingClientRect()
    return rect.height >= 44 && rect.left >= 0 && rect.right <= innerWidth
  })))
  const ziel = process.env.RP06_EVIDENCE_DIR
  if (!ziel) return
  mkdirSync(ziel, { recursive: true })
  await gruppe.evaluate(el => el.scrollIntoView({ block: 'center' }))
  await page.screenshot({ path: join(ziel, name + '.png') })
}

async function imPlan(fall: string, width: number, thema: 'light' | 'dark', ablauf: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale: 'de-CH',
    colorScheme: thema, reducedMotion: 'reduce', serviceWorkers: 'block', hasTouch: width < 600 })
  const page = await context.newPage()
  const fehler: string[] = []
  page.on('pageerror', error => fehler.push(error.message))
  page.setDefaultTimeout(6000)
  const url = 'https://rp06.invalid/'
  await context.route('**/*', route => {
    if (route.request().url() !== url || !route.request().isNavigationRequest()) {
      fehler.push(route.request().url())
      return route.abort()
    }
    return route.fulfill({ contentType: 'text/html', headers: {
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'",
    }, body: seite.replace('<html ', `<html data-workspace-theme="${thema}" `)
      .replace('<body>', `<body class="workspace-shell" data-workspace-theme="${thema}">`)
      .replace('id="root"', `id="root" data-fall="${fall}"`) })
  })
  try {
    await page.goto(url)
    await page.locator('#protokoll').waitFor({ state: 'attached' })
    assert.ok(await page.evaluate(() => {
      const cmp = window.PrivacyBee as { hasExplicitConsent(): boolean; getConsent(art: string): boolean }
      return cmp.hasExplicitConsent() && ['ANALYTICS_STORAGE', 'AD_STORAGE', 'AD_USER_DATA', 'AD_PERSONALIZATION', 'PERSONALIZATION_STORAGE']
        .every(art => cmp.getConsent(art) === false)
    }))
    await ablauf(page)
    assert.deepEqual(await context.cookies(), [])
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0)
    assert.deepEqual(fehler, [])
    console.log(fall, width, thema, '· keine Fremdabrufe, Cookies oder Speichereinträge')
  } finally {
    if (fehler.length) console.error(fehler)
    await context.close()
  }
}

async function waehlen(page: Page, id: string) {
  const zeile = page.locator(`[data-plan-punkt="${id}"]`)
  await zeile.getByRole('button', { name: /: Aktionen$/ }).press('Enter')
  await zeile.getByRole('button', { name: / verschieben$/ }).press('Enter')
  const feld = zeile.getByRole('combobox')
  assert.ok(await feld.evaluate(el => el === document.activeElement))
  return feld
}

for (const [width, thema] of [[320, 'light'], [390, 'dark'], [1280, 'light'], [1280, 'dark']] as const) {
  test(`${width} px · ${thema} · Auswahl, tatsächlicher Konflikt, Zielwechsel und eine Bestätigung`, async () => {
    await imPlan('tag', width, thema, async page => {
      const feld = await waehlen(page, 'rundgang')
      const gruppe = page.locator('[data-plan-verschieben]')
      const status = gruppe.getByRole('status')
      const knopf = gruppe.getByRole('button', { name: 'Verschieben' })
      assert.ok(await knopf.isDisabled())
      await feld.press('ArrowDown')
      await feld.press('ArrowDown')
      assert.equal(await feld.inputValue(), 'day-3')
      assert.deepEqual(await status.locator('dd').allTextContents(), ['Tag 2 · 10. Dez. 2026', 'Tag 3 · 11. Dez. 2026'])
      assert.match(await status.innerText(), /45 Min\. mit «Stadtmuseum»/)
      await bild(page, `tag-${width}-${thema}`)
      await feld.press('ArrowDown')
      assert.doesNotMatch(await status.innerText(), /Stadtmuseum/)
      await feld.press('Home')
      assert.equal(await status.textContent(), '')
      assert.ok(await knopf.isDisabled())
      await feld.press('ArrowDown')
      await feld.press('ArrowDown')
      const vorher = await protokoll(page)
      assert.ok(vorher.unveraendert)
      assert.equal(vorher.aufrufe.length, 0)
      await feld.press('Tab')
      assert.ok(await knopf.evaluate(el => el === document.activeElement && el.matches(':focus-visible')))
      await page.keyboard.press('Enter')
      await gruppe.waitFor({ state: 'detached' })
      const danach = await protokoll(page)
      assert.equal(danach.aufrufe.length, 1)
      assert.equal(danach.aufrufe[0]!.art, 'inhalt')
      assert.deepEqual(danach.punkte.find(p => p.id === 'rundgang'), {
        ...vorher.punkte.find(p => p.id === 'rundgang'), dayId: 'day-3', startsOn: '2026-12-11',
      })
    })
  })
}

test('Mehrtägige Unterkunft, Escape und Abbrechen ohne Schreibauftrag', async () => {
  await imPlan('hotel', 390, 'light', async page => {
    const feld = await waehlen(page, 'stay')
    await feld.selectOption('day-3')
    const gruppe = page.locator('[data-plan-verschieben]')
    assert.deepEqual(await gruppe.locator('dd').allTextContents(), ['Tag 2 · 10. – 13. Dez. 2026', 'Tag 3 · 11. – 14. Dez. 2026'])
    await bild(page, 'unterkunft')
    await feld.press('Escape')
    assert.ok(await page.locator('[data-plan-punkt="stay"] button[aria-expanded]').evaluate(el => el === document.activeElement))
    await (await waehlen(page, 'stay')).selectOption('day-4')
    await gruppe.getByRole('button', { name: 'Abbrechen' }).tap()
    assert.equal((await protokoll(page)).aufrufe.length, 0)
    assert.equal(await gruppe.count(), 0)
  })
})

for (const [fall, hinweis] of [['buchung', 'Buchung'], ['flug', 'Flugdaten'], ['frei', 'Noch ohne Tag']] as const) {
  test(`${fall} · nur die Platzierung ändert sich`, async () => {
    await imPlan(fall, 375, 'dark', async page => {
      const aktion = fall === 'frei' ? 'Einplanen' : 'Verschieben'
      if (fall === 'buchung') await waehlen(page, 'stay')
      else await page.getByRole('button', { name: aktion, exact: true }).tap()
      const gruppe = page.locator('[data-plan-verschieben]')
      await gruppe.getByRole('combobox').selectOption('day-3')
      const text = await gruppe.getByRole('status').innerText()
      assert.ok(text.includes(hinweis) && text.includes('Nur der Platz im Plan ändert sich'))
      await bild(page, fall)
      const vorher = await protokoll(page)
      assert.deepEqual(vorher.aufrufe, [])
      await gruppe.getByRole('button', { name: aktion }).tap()
      await gruppe.waitFor({ state: 'detached' })
      const danach = await protokoll(page)
      assert.deepEqual(danach.aufrufe, [{ art: 'platzierung', dayId: 'day-3' }])
      const id = fall === 'frei' ? 'frei' : 'stay'
      assert.deepEqual(danach.punkte.find(p => p.id === id), { ...vorher.punkte.find(p => p.id === id), dayId: 'day-3' })
    })
  })
}

test('Speicherfehler bleibt an der Auswahl, neuer Tag verwirft die alte Meldung', async () => {
  await imPlan('fehler', 390, 'light', async page => {
    const feld = await waehlen(page, 'rundgang')
    await feld.selectOption('day-3')
    const gruppe = page.locator('[data-plan-verschieben]')
    await gruppe.getByRole('button', { name: 'Verschieben' }).tap()
    await gruppe.getByRole('alert').waitFor()
    assert.match((await feld.getAttribute('aria-describedby'))!, /-vorschau .*?-fehler/)
    await feld.selectOption('day-4')
    assert.equal(await gruppe.getByRole('alert').count(), 0)
    assert.ok((await protokoll(page)).unveraendert)
    assert.equal((await protokoll(page)).aufrufe.length, 1)
  })
})
