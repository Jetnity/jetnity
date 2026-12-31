import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import type { Browser, Page } from 'playwright'

import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { pruefen } from '@/scripts/workspace-rp06-reihenfolge-prep-1/harness'

let browser: Browser
let seite: string
before(async () => {
  assert.equal(typeof pruefen, 'function')
  const js = await bundeln(false, 'scripts/workspace-rp06-reihenfolge-prep-1/harness.tsx')
  const css = readFileSync('scripts/workspace-rp06-reihenfolge-prep-1/reihenfolge.css', 'utf8')
  seite = dokument((await projektCss()) + '\n' + css, js)
  browser = await motorStarten('chromium')
  console.log('Chromium', browser.version(), '· synthetische Ablehnung optionaler Zwecke')
}, { timeout: 120_000 })
after(async () => { await browser?.close() })

async function protokoll(page: Page) {
  return JSON.parse(await page.locator('#protokoll').innerText()) as {
    writes: number; revision: number; ids: string[]
  }
}

async function bild(page: Page, name: string) {
  const gruppe = page.locator('[data-rp-folge]')
  assert.ok(await gruppe.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth))
  assert.ok(await gruppe.evaluate(el => Array.from(el.querySelectorAll('select, button')).every(k => {
    const rect = k.getBoundingClientRect()
    return rect.height >= 44 && rect.width >= 44 && rect.left >= 0 && rect.right <= innerWidth
  })))
  const ziel = process.env.RP06_ORDER_EVIDENCE_DIR
  if (!ziel) return
  mkdirSync(ziel, { recursive: true })
  await gruppe.evaluate(el => el.scrollIntoView({ block: 'center' }))
  await page.screenshot({ fullPage: true, path: join(ziel, name + '.png') })
}

async function imPlan(fall: string, width: number, thema: 'light' | 'dark', ablauf: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale: 'de-CH',
    colorScheme: thema, reducedMotion: 'reduce', serviceWorkers: 'block', hasTouch: width < 600 })
  const page = await context.newPage()
  const fehler: string[] = []
  page.on('pageerror', error => fehler.push(error.message))
  page.setDefaultTimeout(6000)
  const url = 'https://rp06-folge.invalid/'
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
    assert.equal(await page.locator('a,iframe,img,form,script[src]').count(), 0)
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

const alt = ['boot', 'stadt', 'markt', 'meer']
const neu = ['boot', 'markt', 'meer', 'stadt']
const zeile = (page: Page, i: number) => page.locator('[data-platz]').nth(i)
const griff = (page: Page, i: number) => zeile(page, i).locator('[data-griff]')
const titel = (page: Page) => page.locator('[data-platz] strong').allTextContents()
const knopf = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const status = (page: Page) => page.getByRole('status')

async function bestaetigen(page: Page) {
  assert.deepEqual(await protokoll(page), { writes: 0, revision: 1, ids: alt })
  await knopf(page, 'Übernehmen').click()
  await knopf(page, 'Rückgängig').waitFor()
  assert.deepEqual(await protokoll(page), { writes: 1, revision: 2, ids: neu })
  assert.equal(await status(page).innerText(), 'Reihenfolge gespeichert.')
  await knopf(page, 'Rückgängig').press('Enter')
  await status(page).filter({ hasText: 'wiederhergestellt' }).waitFor()
  assert.deepEqual(await protokoll(page), { writes: 2, revision: 3, ids: alt })
  assert.equal(await knopf(page, 'Rückgängig').count(), 0)
}

test('Tab, Pfeile, Pos1, Ende, Escape und Rücknahme mit sichtbarem Fokus am bewegten Eintrag', async () => {
  await imPlan('tasten', 1024, 'light', async page => {
    await page.keyboard.press('Tab')
    const fokus = async (index: number) => {
      await page.locator(`[data-platz="${index}"] [data-griff]:focus-visible`).waitFor()
      assert.ok(await griff(page, index).evaluate(el => parseFloat(getComputedStyle(el).outlineWidth) >= 2))
    }
    await fokus(1)
    await page.keyboard.press('ArrowUp')
    assert.equal(await knopf(page, 'Übernehmen').count(), 0)
    await page.keyboard.press('ArrowDown')
    await fokus(2)
    assert.match(await status(page).innerText(), /Vorschau · Altstadt erkunden von Platz 2 auf Platz 3/)
    await page.keyboard.press('Home')
    await fokus(1)
    assert.equal(await knopf(page, 'Übernehmen').count(), 0)
    await page.keyboard.press('End')
    await fokus(3)
    await page.keyboard.press('Escape')
    assert.deepEqual(await protokoll(page), { writes: 0, revision: 1, ids: alt })
    assert.equal(await knopf(page, 'Übernehmen').count(), 0)
    await griff(page, 1).press('End')
    await fokus(3)
    await bild(page, 'tasten')
    await bestaetigen(page)
  })
})

test('Der zweite Klick auf Übernehmen darf die bestätigte Reihenfolge nicht zurücknehmen', async () => {
  await imPlan('doppelklick', 1024, 'light', async page => {
    await griff(page, 1).press('End')
    await knopf(page, 'Übernehmen').click()
    const undo = knopf(page, 'Rückgängig')
    await undo.waitFor()
    // Den Folge-Klick nach dem Knopfwechsel unabhängig von der Geschwindigkeit der CI auslösen.
    await undo.dispatchEvent('click', { detail: 2 })
    assert.equal(await status(page).innerText(), 'Reihenfolge gespeichert.')
    assert.deepEqual(await protokoll(page), { writes: 1, revision: 2, ids: neu })
    await undo.click()
    await status(page).filter({ hasText: 'wiederhergestellt' }).waitFor()
    assert.deepEqual(await protokoll(page), { writes: 2, revision: 3, ids: alt })
  })
})

test('Echtes Ziehen im Browser, geschützte und fremde Ziele, Abbruch, Einfügen und Inverse', async () => {
  await imPlan('ziehen', 1024, 'dark', async page => {
    const start = await griff(page, 1).boundingBox()
    assert.ok(start)
    assert.equal(await zeile(page, 0).locator('button').count(), 0)
    assert.match(await zeile(page, 0).innerText(), /Als gebucht markiert/)
    const ziehen = async (ziel: number) => {
      const ende = await zeile(page, ziel).boundingBox()
      assert.ok(ende)
      await page.mouse.move(start.x + 20, start.y + 20)
      await page.mouse.down()
      await page.mouse.move(ende.x + 50, ende.y + 20, { steps: 8 })
    }
    await ziehen(0)
    await page.mouse.up()
    assert.equal(await knopf(page, 'Übernehmen').count(), 0)
    await ziehen(3)
    await page.mouse.move(1, 1)
    await page.mouse.up()
    assert.equal(await knopf(page, 'Übernehmen').count(), 0)
    await ziehen(3)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    assert.equal(await knopf(page, 'Übernehmen').count(), 0)
    await ziehen(3)
    await page.locator('[data-platz="3"][data-ziel]').waitFor()
    await bild(page, 'ziehen')
    await page.mouse.up()
    assert.deepEqual(await titel(page), ['Boot nach Split', 'Zum Fischmarkt', 'Am Meer spazieren', 'Altstadt erkunden'])
    await bild(page, 'abgelegt')
    await bestaetigen(page)
  })
})

for (const [breite, thema] of [[320, 'light'], [390, 'dark']] as const) {
  test(`${breite} px · ${thema} · gleichwertige Touch-Bedienung, Platzwahl und Abbruch`, async () => {
    await imPlan('mobil', breite, thema, async page => {
      assert.ok(await zeile(page, 1).getByRole('button', { name: /nach oben$/ }).isDisabled())
      await zeile(page, 1).getByRole('button', { name: /nach unten$/ }).tap()
      assert.match(await zeile(page, 2).innerText(), /Bisher Platz 2/)
      await knopf(page, 'Abbrechen').tap()
      assert.equal(await knopf(page, 'Übernehmen').count(), 0)
      await griff(page, 1).tap()
      const wahl = page.getByRole('combobox')
      assert.deepEqual(await wahl.locator('option').allTextContents(), ['Platz 2 · Altstadt erkunden', 'Platz 3 · Zum Fischmarkt', 'Platz 4 · Am Meer spazieren'])
      await wahl.selectOption('3')
      assert.match(await zeile(page, 3).innerText(), /Altstadt erkunden/)
      await bild(page, `mobil-${breite}-${thema}`)
      await bestaetigen(page)
    })
  })
}

test('Langer Titel bei 320 px und direkter Platzwahl ohne horizontalen Überlauf', async () => {
  await imPlan('lang', 320, 'dark', async page => {
    await griff(page, 1).press('Enter')
    await page.locator('select:focus').waitFor()
    await bild(page, 'langer-titel')
    await page.getByRole('combobox').selectOption('3')
    await bild(page, 'langer-titel-vorschau')
  })
})

for (const fall of ['verloren', 'konflikt', 'wechsel']) {
  test(`${fall} · keine verfrühte Bestätigung, kein versehentlicher Zweitschreibvorgang`, async () => {
    await imPlan(fall, 800, 'light', async page => {
      await griff(page, 1).press('End')
      if (fall === 'wechsel') await knopf(page, 'Externe Änderung').click()
      else await knopf(page, 'Übernehmen').click()
      await page.getByRole('alert').waitFor()
      assert.equal(await knopf(page, 'Rückgängig').count(), 0)
      assert.deepEqual((await protokoll(page)).ids, alt)
      if (fall === 'verloren') {
        assert.equal(await knopf(page, 'Übernehmen').count(), 0)
        assert.ok(await griff(page, 1).isDisabled())
        await knopf(page, 'Stand prüfen').click()
        await knopf(page, 'Rückgängig').waitFor()
        assert.deepEqual(await protokoll(page), { writes: 1, revision: 2, ids: neu })
      } else {
        assert.ok(await knopf(page, 'Übernehmen').isDisabled())
        await knopf(page, 'Abbrechen').click()
        assert.equal(await griff(page, 1).isDisabled(), fall === 'konflikt')
        assert.equal((await protokoll(page)).writes, fall === 'wechsel' ? 0 : 1)
      }
    })
  })
}

test('Chromium-Touch · Abbruch und Ziehen über den sichtbaren Fensterrand', async () => {
  await imPlan('touch', 390, 'light', async page => {
    await page.setViewportSize({ width: 390, height: 460 })
    const cdp = await page.context().newCDPSession(page)
    const start = await griff(page, 1).boundingBox()
    assert.ok(start && start.y + 20 < 460)
    const punkt = { x: start.x + 20, y: start.y + 20 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punkt] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: punkt.x, y: punkt.y + 34 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    assert.equal(await knopf(page, 'Übernehmen').count(), 0)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punkt] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: punkt.x, y: 442 }] })
    await page.waitForFunction(() => window.scrollY > 0 &&
      document.querySelector('[data-rp-folge]')!.getBoundingClientRect().bottom <= innerHeight)
    console.log('Touch · Fenster um', await page.evaluate(() => window.scrollY), 'px gescrollt')
    const ende = await zeile(page, 3).boundingBox()
    assert.ok(ende && ende.y > 0 && ende.y < 420)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: punkt.x, y: ende.y + 15 }] })
    await page.locator('[data-platz="3"][data-ziel]').waitFor()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
    await knopf(page, 'Übernehmen').waitFor()
    assert.match(await zeile(page, 3).innerText(), /Altstadt erkunden/)
    await bild(page, 'touch-verschoben')
    await bestaetigen(page)
  })
})
