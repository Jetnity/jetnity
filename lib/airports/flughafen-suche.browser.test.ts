import assert from 'node:assert/strict'
import { after, before, test, type TestContext } from 'node:test'

import { build } from 'esbuild'
import type { Browser } from 'playwright'

import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import type { Messung } from './flughafen-suche.harness'

let browser: Browser
let skript: string

before(async () => {
  const bundle = await build({
    entryPoints: ['lib/airports/flughafen-suche.harness.tsx'],
    bundle: true, write: false, jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  skript = bundle.outputFiles[0]!.text
  browser = await motorStarten('chromium')
})
after(async () => { await browser?.close() })

async function formular(t: TestContext, leer = false) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  t.after(() => page.close())
  const origin = 'http://127.0.0.1'
  const fehler: string[] = []
  page.on('pageerror', error => fehler.push(error.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && url.pathname === '/') {
      return route.fulfill({ contentType: 'text/html', body: '<div id="root"></div>' })
    }
    if (url.origin === origin && url.pathname === '/api/search/airports') {
      return route.fulfill({ json: [
        { label: 'Ungültig', value: '12', description: 'Stadt' },
        { label: 'Zürich Airport · ZRH', value: 'ZRH', description: 'Zürich, Switzerland' },
      ] })
    }
    fehler.push(url.href)
    return route.abort()
  })
  t.after(() => assert.deepEqual(fehler, []))
  await page.goto(origin + (leer ? '/?leer' : '/'))
  await page.addScriptTag({ content: skript })
  const feld = page.getByRole('combobox', { name: 'Rückflug ab' })
  const messungen = async (): Promise<Messung[]> =>
    (await page.locator('output').textContent())!.trim().split('\n').map(zeile => JSON.parse(zeile))
  return { page, feld, messungen }
}

test('Externe Flughäfen stehen schon beim ersten Commit der Auswahl im Feld', async t => {
  const { page, messungen } = await formular(t, true)
  await page.getByRole('button', { name: 'Cusco' }).click()
  await page.getByRole('button', { name: 'Panama' }).click()
  assert.deepEqual(await messungen(), [
    { iata: null, name: null, text: '' },
    { iata: 'CUZ', name: 'Cusco (CUZ)', text: 'Cusco (CUZ)' },
    { iata: 'PTY', name: 'Panama City (PTY)', text: 'Panama City (PTY)' },
  ])
})

test('Vorbelegung, Freitext bei null, Tastaturauswahl und Löschen bleiben erhalten', async t => {
  const { page, feld, messungen } = await formular(t)
  assert.equal(await feld.inputValue(), 'Panama City (PTY)')
  await feld.fill('Zür')
  assert.equal(await feld.inputValue(), 'Zür')
  const option = page.getByRole('option', { name: /Zürich/ })
  const id = await option.getAttribute('id')
  assert.ok(id)
  assert.equal(await page.getByRole('option').count(), 1)
  assert.equal(await feld.getAttribute('aria-expanded'), 'true')
  await feld.press('ArrowDown')
  assert.equal(await feld.getAttribute('aria-activedescendant'), id)
  await feld.press('Enter')
  assert.equal(await feld.inputValue(), 'Zürich (ZRH)')
  assert.equal(await feld.getAttribute('aria-expanded'), 'false')
  assert.equal(await feld.getAttribute('aria-activedescendant'), null)
  assert.equal(await feld.evaluate(el => el === document.activeElement), true)
  await feld.clear()
  assert.equal(await feld.inputValue(), '')
  assert.deepEqual(await messungen(), [
    { iata: 'PTY', name: 'Panama City (PTY)', text: 'Panama City (PTY)' },
    { iata: null, name: null, text: 'Zür' },
    { iata: 'ZRH', name: 'Zürich (ZRH)', text: 'Zürich (ZRH)' },
    { iata: null, name: null, text: '' },
  ])
})
