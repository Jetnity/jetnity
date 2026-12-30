import { strict as assert } from 'node:assert'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'
import type { Page } from 'playwright'
import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { SCHLUESSEL } from '@/lib/trips/gastspeicher'
import { beispielposition } from '@/scripts/rp07-kartenpins-prep-1/fixture'

const ordner = 'scripts/rp07-kartenpins-prep-1'
const ausgabe = process.env.RP07_NACHWEIS
const url = 'http://127.0.0.1/rp07'
const nativ = 'http://127.0.0.1/planung'

async function dokument(einstieg: 'ansicht' | 'planung') {
  const laden = createRequire(import.meta.url)
  const postcss = laden('postcss') as (plugins: unknown[]) => {
    process: (css: string, opts: { from: string }) => Promise<{ css: string }>
  }
  const config = laden(join(process.cwd(), 'tailwind.config.js'))
  const from = join(process.cwd(), 'styles/globals.css')
  const content = [ordner + '/*.tsx', 'components/trips/PlanpunktEditor.tsx', 'components/trips/reiseplan/knoepfe.ts']
  const { css } = await postcss([laden('tailwindcss/nesting')(), laden('tailwindcss')({ ...config, content })])
    .process(readFileSync(from, 'utf8'), { from })
  const result = await build({
    entryPoints: [ordner + '/' + einstieg + '.tsx'], platform: 'browser', format: 'iife', jsx: 'automatic',
    write: false, bundle: true, minify: true, metafile: true, define: { 'process.env.NODE_ENV': '"production"' },
  })
  const moduleImBuild = Object.keys(result.metafile.inputs)
  assert.ok(!moduleImBuild.some(m => /privacybee|api\/reisekarte|supabase-js|leaflet/.test(m)))
  if (einstieg === 'planung') {
    assert.ok(moduleImBuild.includes('components/trips/PlanpunktEditor.tsx'))
    assert.ok(moduleImBuild.includes('lib/trips/gastspeicher.ts'))
    assert.ok(!moduleImBuild.some(m => m.startsWith('lib/maps/') || m.startsWith('lib/trips/rp07-')))
  } else {
    assert.ok(!moduleImBuild.includes('lib/trips/gastspeicher.ts'))
  }
  return `<!doctype html><html lang="de-CH"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
    <title>Jetnity · Lokale Prüfung</title><style>${css.replaceAll('</style', '<\\/style')}</style></head>
    <body><div id="root"></div><script>${result.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></body></html>`
}

async function bild(page: Page, name: string) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    'Überbreite bei ' + name)
  if (ausgabe) await page.screenshot({ path: join(ausgabe, name + '.png'), fullPage: true, animations: 'disabled' })
}

test('RP-07 · isolierte Prüfung mit Chromium', async t => {
  const html = await dokument('ansicht')
  const planung = await dokument('planung')
  if (ausgabe) {
    mkdirSync(ausgabe, { recursive: true })
    writeFileSync(join(ausgabe, 'RP-07-Vorschau.html'), html)
  }
  const browser = await motorStarten('chromium')
  t.after(() => browser.close())
  const fehler: string[] = []
  async function oeffnen(breite: number, pfad = url) {
    const context = await browser.newContext({
      viewport: { width: breite, height: 860 }, hasTouch: breite < 768, isMobile: breite < 768,
      serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'de-CH',
    })
    await context.route('**/*', route => {
      if (route.request().url() !== pfad || route.request().resourceType() !== 'document') {
        fehler.push('Unerwarteter Netzwerkversuch')
        return route.abort()
      }
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: pfad === url ? html : planung })
    })
    const page = await context.newPage()
    page.setDefaultTimeout(8000)
    page.on('pageerror', e => fehler.push(e.message))
    page.on('console', m => { if (m.type() === 'error') fehler.push(m.text().slice(0, 100)) })
    await page.goto(pfad)
    await page.getByRole('heading', { level: 1 }).waitFor()
    return page
  }
  const marker = (p: Page) => p.getByRole('group', { name: 'Positionen im Gradnetz' }).getByRole('button')
  const detail = (p: Page) => p.locator('[data-detail]')
  const knopf = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' })

  async function pruefeMarkierungen(p: Page) {
    // Die neue Grösse muss den ResizeObserver und den nächsten Render erreicht haben.
    await p.evaluate(() => new Promise<void>(fertig => requestAnimationFrame(() => requestAnimationFrame(() => fertig()))))
    await p.waitForFunction(() => {
      const feld = document.querySelector('[role="group"]')!
      const grenze = feld.getBoundingClientRect()
      return Array.from(feld.querySelectorAll('button')).every(b => {
        const box = b.getBoundingClientRect()
        return box.left >= grenze.left && box.right <= grenze.right &&
          box.top >= grenze.top && box.bottom <= grenze.bottom
      })
    })
    assert.ok(await p.locator('button,select').evaluateAll(ziele => ziele.every(z => {
      const { width, height, x, y } = z.getBoundingClientRect()
      return width >= 44 && height >= 44 && x >= 0 && y >= 0 && x + width <= innerWidth + 1
    })))
    const orte = await marker(p).evaluateAll(knopfe => knopfe.map(k => {
      const { x, y } = k.getBoundingClientRect()
      return { x, y }
    }))
    assert.ok(orte[1].y < orte[2].y && orte[2].y < orte[0].y && orte[3].x < orte[2].x && orte[2].x < orte[0].x)
    for (const [i, a] of orte.entries()) for (const b of orte.slice(i + 1)) {
      assert.ok(Math.abs(a.x - b.x) >= 44 || Math.abs(a.y - b.y) >= 44, 'Überlappende Ziele')
    }
  }

  for (const breite of [320, 390, 1440]) {
    await t.test('Gradnetz, Trefferflächen, Liste und beide Farbschemata bei ' + breite + ' px', async () => {
      const p = await oeffnen(breite)
      await p.getByText('4 von 5 bestätigt').waitFor()
      assert.equal(await marker(p).count(), 4)
      await pruefeMarkierungen(p)
      const hotel = knopf(p, 'Position von Normandy Hotel')
      if (breite < 768) await hotel.tap()
      else { await hotel.focus(); await p.keyboard.press('Enter') }
      const position = beispielposition('normandy')
      await detail(p).getByText('Normandy Hotel').waitFor()
      assert.ok((await detail(p).innerText()).includes(position.lat + '°, ' + position.lng + '°'))
      assert.equal(await knopf(p, /^Normandy Hotel/).getAttribute('aria-pressed'), 'true')
      await bild(p, 'paris-hell-' + breite)
      await knopf(p, 'Dunkel anzeigen').click()
      await knopf(p, 'Hell anzeigen').waitFor()
      await bild(p, 'paris-dunkel-' + breite)
      await p.evaluate(() => { document.documentElement.style.fontSize = '200%' })
      await pruefeMarkierungen(p)
      if (breite === 320) await bild(p, 'gradnetz-grosse-schrift')
      await p.evaluate(() => { document.documentElement.style.fontSize = '' })
      await knopf(p, /^Spaziergang an der Seine/).click()
      await detail(p).getByText(/fehlt eine bestätigte Position/).waitFor()
      assert.doesNotMatch(await detail(p).innerText(), /°/)
      assert.equal(await p.locator('[role="group"] [aria-pressed="true"]').count(), 0)
      assert.deepEqual(await p.context().cookies(), [])
      assert.deepEqual(await p.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0])
      await p.context().close()
    })
  }

  await t.test('Tagesbezug, ungeplante Einträge, Listenmodus und doppelte Schriftgrösse', async () => {
    const p = await oeffnen(390)
    const tage = p.getByLabel('Reisetag')
    for (const wert of ['d1', 'd2']) {
      await tage.selectOption(wert)
      await p.getByText('3 von 3 bestätigt').waitFor()
      assert.equal(await knopf(p, 'Position von Normandy Hotel').count(), 1)
      assert.equal(await knopf(p, 'Position von Treffpunkt der Gruppe').count(), wert === 'd1' ? 0 : 1)
    }
    await tage.selectOption('ohne')
    await p.getByText('0 von 1 bestätigt').waitFor()
    assert.equal(await marker(p).count(), 0)
    await knopf(p, 'Nur Liste').tap()
    await tage.selectOption('alle')
    await knopf(p, /^Pyramide du Louvre/).click()
    await detail(p).getByText('Pyramide du Louvre').waitFor()
    assert.equal(await p.getByRole('group').count(), 0)
    await p.evaluate(() => { document.documentElement.style.fontSize = '200%' })
    await bild(p, 'liste-grosse-schrift')
    await p.context().close()
  })

  await t.test('Änderung, gemeinsamer Ort, Löschen, Konflikt, neue Fassung und Rücksetzen ohne Speicherung', async () => {
    const p = await oeffnen(390)
    await knopf(p, 'Zum Louvre verlegen').tap()
    await detail(p).getByText('Treffpunkt der Gruppe').waitFor()
    const gemeinsam = knopf(p, 'Position von Pyramide du Louvre und Treffpunkt der Gruppe')
    assert.equal(await marker(p).count(), 3)
    await gemeinsam.tap()
    await detail(p).getByText('Pyramide du Louvre').waitFor()
    await gemeinsam.tap()
    await detail(p).getByText('Treffpunkt der Gruppe').waitFor()
    await knopf(p, 'Position entfernen').tap()
    await p.getByText('3 von 5 bestätigt').waitFor()
    assert.equal(await gemeinsam.count(), 0)
    assert.equal(await knopf(p, 'Position von Pyramide du Louvre').count(), 1)
    await knopf(p, 'Widerspruch simulieren').tap()
    await detail(p).getByText(/stimmen nicht überein/).waitFor()
    assert.doesNotMatch(await detail(p).innerText(), /°/)
    await bild(p, 'widerspruch')
    await knopf(p, 'Zurücksetzen').tap()
    await knopf(p, 'Reise ändern').tap()
    await p.getByText('1 von 5 bestätigt').waitFor()
    assert.equal(await marker(p).count(), 1)
    assert.equal(await p.getByText(/Erneut bestätigen/).count(), 3)
    await bild(p, 'veraltet')
    await knopf(p, 'Zum Louvre verlegen').tap()
    await p.getByText('2 von 5 bestätigt').waitFor()
    assert.deepEqual(await p.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0])
    await p.reload()
    await p.getByText('4 von 5 bestätigt').waitFor()
    assert.equal(await marker(p).count(), 4)
    assert.deepEqual(await p.context().cookies(), [])
    await p.context().close()
  })

  await t.test('Native Gastplanung ohne Karte und optionale Cookies mit echtem Editor und Gastspeicher', async () => {
    const p = await oeffnen(390, nativ)
    const titel = 'Frühstück am Fluss'
    const speicher = () => p.evaluate(() => Object.keys(localStorage))
    assert.deepEqual(await speicher(), [SCHLUESSEL.aktiv])
    await knopf(p, 'Eintrag hinzufügen').tap()
    await p.getByLabel('Titel', { exact: true }).fill(titel)
    await knopf(p, 'Speichern').tap()
    await p.getByText(titel, { exact: true }).waitFor()
    await p.reload()
    await p.getByText(titel, { exact: true }).waitFor()
    await bild(p, 'gast-ohne-karte')
    assert.equal(await p.locator('iframe,canvas,[data-detail]').count(), 0)
    assert.deepEqual(await p.context().cookies(), [])
    assert.deepEqual(await speicher(), [SCHLUESSEL.aktiv])
    const roh = await p.evaluate(key => localStorage.getItem(key)!, SCHLUESSEL.aktiv)
    assert.doesNotMatch(roh, /rp07|etappenOrtId|einzelpunkt|bestaetigt|normandy|orsay/i)
    await knopf(p, titel + ' entfernen').tap()
    await p.getByText(titel, { exact: true }).waitFor({ state: 'detached' })
    await p.reload()
    await knopf(p, 'Eintrag hinzufügen').waitFor()
    assert.equal(await p.getByText(titel, { exact: true }).count(), 0)
    assert.deepEqual(await p.context().cookies(), [])
    await p.context().close()
  })
  assert.deepEqual(fehler, [])
})
