import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { build } from 'esbuild'
import type { Browser, Page } from 'playwright'

import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type { reisen } from '@/scripts/workspace-rp-03-native-prep-1/reisen'
import type { vorschau } from '@/scripts/workspace-rp-03-native-prep-1/harness'

declare global {
  interface Window {
    rp03: { vorschau: typeof vorschau }
    unveraendert: () => boolean
  }
}

const ordner = 'scripts/workspace-rp-03-native-prep-1'
let browser: Browser
let css: string
let js: string
before(async () => {
  const result = await build({
    entryPoints: [join(ordner, 'harness.tsx')], platform: 'browser',
    format: 'iife', globalName: 'rp03', jsx: 'automatic', bundle: true, write: false, metafile: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const dateien = Object.keys(result.metafile.inputs)
  assert.ok(dateien.includes('components/trips/PlanpunktEditor.tsx'))
  assert.ok(dateien.includes('components/trips/ReisedatenFelder.tsx'))
  assert.deepEqual(dateien.filter(p => /^(app\/|lib\/(auth|supabase|privacy|providers)\/|widgets\/)/.test(p)), [])
  js = result.outputFiles[0].text
  css = await projektCss() + '\n' + readFileSync(join(ordner, 'verbindungen.css'), 'utf8')
  browser = await motorStarten('chromium')
  console.log('Chromium', browser.version(), 'Originaleditor, gesperrter Netzwerkzugriff')
}, { timeout: 120_000 })
after(async () => { await browser?.close() })

async function bild(page: Page, name: string) {
  const ziel = process.env.RP03_EVIDENCE_DIR
  if (!ziel) return
  mkdirSync(ziel, { recursive: true })
  await page.screenshot({ path: join(ziel, name + '.png'), fullPage: true })
}

async function breitentest(page: Page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontaler Überlauf')
  assert.deepEqual(await page.locator('a,iframe,[src]').allTextContents(), [])
  assert.doesNotMatch(await page.locator('body').innerText(), /\bKI\b|\bkm\b|Fahrzeit:|Route bestätigt/)
}

async function pruefen(fall: keyof typeof reisen, breite: number, testlauf: (page: Page) => Promise<void>, dunkel = false) {
  const context = await browser.newContext({ viewport: { width: breite, height: 850 }, locale: 'de-CH', serviceWorkers: 'block', reducedMotion: 'reduce' })
  const page = await context.newPage()
  const fehler: string[] = []
  const extern: string[] = []
  page.setDefaultTimeout(8_000)
  page.on('pageerror', e => fehler.push(e.message))
  await context.route('**/*', route => {
    if (route.request().url() !== 'https://rp03.invalid/' || !route.request().isNavigationRequest()) {
      extern.push(route.request().url())
      return route.abort()
    }
    const thema = dunkel ? 'dark' : 'light'
    return route.fulfill({
      contentType: 'text/html', headers: { 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'" },
      body: `<!doctype html><html lang="de" data-workspace-theme="${thema}"><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style>
        <body class="workspace-shell" data-workspace-theme="${thema}"><main class="workspace-content" id="plan"></main></body></html>`,
    })
  })
  try {
    await page.goto('https://rp03.invalid/')
    await page.addScriptTag({ content: js })
    await page.evaluate(name => {
      window.unveraendert = window.rp03.vorschau(document.getElementById('plan')!, name)
    }, fall)
    await page.locator('[data-rp03] h1').waitFor()
    await testlauf(page)
    await breitentest(page)
    assert.ok(await page.evaluate(() => window.unveraendert() && !localStorage.length && !sessionStorage.length && !document.cookie))
    assert.deepEqual(await context.cookies(), [])
    assert.deepEqual(extern, [])
    assert.deepEqual(fehler, [])
    console.log(fall, breite, dunkel ? 'dunkel' : 'hell', 'unverändert, 0 Fremdabrufe, 0 Speicherwerte')
  } finally {
    if (fehler.length) console.error(fehler)
    await context.close()
  }
}

for (const breite of [320, 390, 768, 1280]) {
  test(`${breite} px · Verlauf, Suche und offene Wege ohne optionale Cookies`, async () => {
    await pruefen('stadtbesuch', breite, async page => {
      const plan = page.locator('[data-rp03]')
      assert.equal(await plan.locator('[data-stand="eingetragen"]').count(), 1)
      assert.ok(await plan.locator('[data-stand="offen"]').count() >= 2)
      assert.match(await plan.innerText(), /Kunstmuseum → Spaziergang am Rhein/)
      await breitentest(page)
      await bild(page, `plan-${breite}`)
      const suche = page.getByRole('searchbox')
      await suche.fill('bAHn')
      assert.equal(await page.locator('article').count(), 1)
      await page.getByRole('button', { name: 'Nur offene Wege' }).click()
      assert.equal(await page.locator('article').count(), 0)
      await suche.clear()
      assert.equal(await page.locator('[data-stand="eingetragen"]').count(), 0)
      await page.locator('article button').first().click()
      await page.getByRole('form').waitFor()
      await breitentest(page)
      await page.keyboard.press('Escape')
      await plan.locator('article').first().waitFor()
    }, breite === 320 || breite === 768)
  })
}

test('Tastatur öffnet und schliesst den Originaleditor, Fokus kehrt zum Auslöser zurück', async () => {
  await pruefen('zweiStoppsBekannteOrte', 1280, async page => {
    const knopf = page.locator('article button').first()
    await page.keyboard.press('Tab')
    assert.ok(await page.getByRole('searchbox').evaluate(el => el === document.activeElement))
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    assert.ok(await knopf.evaluate(el => el === document.activeElement && getComputedStyle(el).outlineStyle !== 'none'))
    await page.keyboard.press('Enter')
    await page.locator('[data-erstes-feld]:focus').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('article button:focus').waitFor()
    assert.ok(await knopf.evaluate(el => el === document.activeElement))
    assert.equal(await page.locator('[data-stand="entwurf"]').count(), 0)
  })
})

test('Handy · manuelle Tagesverbindung mit Kosten, Fehlerkorrektur und lokaler Vorschau', async () => {
  await pruefen('stadtbesuch', 390, async page => {
    await page.getByRole('button', { name: /Planen für Kunstmuseum/ }).click()
    const form = page.getByRole('form')
    const feld = (name: string) => form.getByLabel(name, { exact: true })
    assert.equal(await feld('Von').inputValue(), '')
    assert.equal(await feld('Nach').inputValue(), '')
    await form.locator('[data-erstes-feld]').selectOption('bus')
    await feld('Von').fill('Museum')
    await feld('Nach').fill('Rheinpromenade')
    await feld('Abfahrtszeit').fill('12:05')
    await feld('Ankunftszeit').fill('12:25')
    await form.getByText('Weitere Angaben', { exact: true }).first().click()
    await feld('Preis').fill('7.50')
    await feld('Währung').fill('CHF')
    await bild(page, 'editor-390')
    await feld('Ankunftszeit').fill('11:45')
    const speichern = form.getByRole('button', { name: 'Speichern' })
    await speichern.click()
    await form.getByRole('alert').waitFor()
    await bild(page, 'fehler-390')
    await feld('Ankunftszeit').fill('12:25')
    await breitentest(page)
    await speichern.click()
    const entwurf = page.locator('[data-stand="entwurf"]')
    await entwurf.waitFor()
    const text = await entwurf.innerText()
    for (const wert of ['Bus', 'Museum', 'Rheinpromenade', '12:05', '12:25', 'CHF 7.50']) assert.ok(text.includes(wert), wert)
    await bild(page, 'entwurf-390')
    await page.getByRole('button', { name: 'Entwurf verwerfen' }).click()
    await entwurf.waitFor({ state: 'detached' })
    assert.equal(await page.getByRole('button', { name: /Planen für Kunstmuseum/ }).count(), 1)
  })
})

test('Nur Datum, gleichnamige Orte und verkürzte Agenda erzeugen keine falschen Zusagen', async () => {
  await pruefen('flugNurUeberDatum', 1280, async page => {
    const erste = page.locator('article').first()
    assert.equal(await erste.getAttribute('data-stand'), 'pruefen')
    assert.equal(await erste.locator('button').count(), 0)
  })
  await pruefen('gleichnamigeOrte', 390, async page => {
    assert.match(await page.locator('main').innerText(), /Mehrere Orte/)
    assert.equal(await page.locator('article button').count(), 0)
    await bild(page, 'orte-390')
  })
  await pruefen('mehrAlsDreiEintraege', 390, async page => {
    assert.match(await page.locator('main').innerText(), /länger als die Vorschau/)
  })
})

test('Weiterreise wählt die richtige Etappe, Nachtzug und strukturierter Flug zeigen nur Originalzeiten', async () => {
  await pruefen('wiederholterAufenthalt', 1280, async page => {
    const karte = page.locator('article').nth(1)
    await karte.getByRole('button', { name: /Planen für Weiterreise/ }).click()
    const form = page.getByRole('form')
    assert.equal(await form.getByLabel('Von', { exact: true }).inputValue(), 'Basel')
    assert.equal(await form.getByLabel('Nach', { exact: true }).inputValue(), 'Bern')
    await form.locator('[data-erstes-feld]').selectOption('rail')
    await form.getByLabel('Abfahrtszeit', { exact: true }).fill('08:30')
    await form.getByLabel('Ankunftszeit', { exact: true }).fill('09:45')
    await form.getByRole('button', { name: 'Speichern' }).click()
    await page.locator('[data-stand="entwurf"]').waitFor()
    assert.equal(await karte.getAttribute('data-stand'), 'entwurf')
    assert.match(await karte.innerText(), /Bahn/)
    assert.doesNotMatch(await karte.innerText(), /CHF|Preis im Plan|Eigene Kosten/)
    await bild(page, 'weiterreise-1280')
  })
  await pruefen('nachtzug', 768, async page => {
    const zug = page.locator('article').filter({ hasText: 'Nachtzug Wien' })
    assert.equal(await zug.count(), 1)
    assert.match(await zug.innerText(), /23:10[\s\S]*2027 06:05/)
  })
  await pruefen('strukturierterFlug', 390, async page => {
    const flug = await page.locator('article').filter({ hasText: 'NRT–LAX' }).innerText()
    assert.match(flug, /00:30[\s\S]*18:30/)
    assert.doesNotMatch(flug, /12:34/)
  })
})
