import assert from 'node:assert/strict'
import { after, before, test, type TestContext } from 'node:test'

import { build } from 'esbuild'
import type { Browser } from 'playwright'

import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
// Der Browser lädt das Formular über esbuild. Die Typabhängigkeit hält den Einstieg statisch sichtbar.
import type {} from './reise-laenderwahl.harness'

let browser: Browser
let skript: string

before(async () => {
  const bundle = await build({
    entryPoints: ['lib/readiness/reise-laenderwahl.harness.tsx'],
    bundle: true, write: false, jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  skript = bundle.outputFiles[0]!.text
  browser = await motorStarten('chromium')
})
after(async () => { await browser?.close() })

async function formular(t: TestContext) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const fehler: string[] = []
  t.after(async () => {
    await page.close()
    assert.deepEqual(fehler, [])
  })
  page.on('pageerror', error => fehler.push(error.message))
  await page.route('**/*', route => {
    fehler.push(route.request().url())
    return route.abort()
  })
  await page.setContent('<!doctype html><html lang="de"><body><div id="root"></div></body></html>')
  await page.addScriptTag({ content: skript })
  const knopf = (name: string) => page.getByRole('button', { name, exact: true })
  const aktiv = (name: string) => knopf(name).evaluate(el => el === document.activeElement)
  return { page, knopf, aktiv }
}

for (const [ausloeser, suche] of [
  ['Anderes Land', 'Zielland suchen'],
  ['Weiteren Pass hinzufügen', 'Passland suchen'],
] as const) {
  test(suche + ': Escape gibt den Fokus beim Schliessen zurück und überlässt ihn danach der nächsten Aktion', async t => {
    const { page, knopf } = await formular(t)
    const trigger = knopf(ausloeser)
    await trigger.press('Enter')
    const feld = page.getByRole('combobox', { name: suche })
    assert.equal(await feld.evaluate(el => el === document.activeElement), true)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowUp')

    // Beide Zeitpunkte im Browser erfassen. Ein späterer Playwright-Lesezugriff würde die Lücke verdecken.
    const messung = await trigger.evaluateHandle(button => {
      const dialog = document.getElementById(button.getAttribute('aria-controls')!)!
      const weiter = document.getElementById('weiter')!
      const beimEntfernen = new Promise<boolean>(resolve => {
        const observer = new MutationObserver(() => {
          if (dialog.isConnected) return
          observer.disconnect()
          resolve(document.activeElement === button)
          weiter.focus()
        })
        observer.observe(document.body, { childList: true, subtree: true })
      })
      const nachRadix = new Promise<boolean>(resolve => {
        dialog.addEventListener('focusScope.autoFocusOnUnmount', () => {
          queueMicrotask(() => resolve(document.activeElement === weiter))
        }, { once: true })
      })
      return { beimEntfernen, nachRadix }
    })
    await page.keyboard.press('Escape')
    assert.deepEqual(await messung.evaluate(async m => ({
      ausloeserAktiv: await m.beimEntfernen, folgefokusErhalten: await m.nachRadix,
    })), { ausloeserAktiv: true, folgefokusErhalten: true })
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
  })
}

test('Nach Escape funktionieren Tab, Shift+Tab und erneutes Öffnen ohne Umweg', async t => {
  const { page, knopf, aktiv } = await formular(t)
  await knopf('Anderes Land').press('Enter')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  assert.equal(await aktiv('Pass Schweiz entfernen'), true)
  await page.keyboard.press('Shift+Tab')
  assert.equal(await aktiv('Anderes Land'), true)
  await page.keyboard.press('Enter')
  const feld = page.getByRole('combobox', { name: 'Zielland suchen' })
  assert.equal(await feld.evaluate(el => el === document.activeElement), true)
  await feld.fill('Portugal')
  await page.keyboard.press('Enter')
  assert.equal(await knopf('Portugal').getAttribute('aria-pressed'), 'true')
  await knopf('Portugal entfernen').press('Enter')
  assert.equal(await aktiv('Anderes Land'), true)
})

test('Passauswahl: vor der verzögerten Radix-Rückgabe erneut mit Enter öffnen und Japan hinzufügen', async t => {
  const { page, knopf, aktiv } = await formular(t)
  await knopf('Pass Kroatien entfernen').click()
  const trigger = knopf('Weiteren Pass hinzufügen')
  const feld = page.getByRole('combobox', { name: 'Passland suchen' })
  await trigger.click()
  await feld.fill('Kroatien')
  const option = page.getByRole('option', { name: /Kroatien/ })
  await option.scrollIntoViewIfNeeded()
  const box = await option.boundingBox()
  assert.ok(box)

  // Die beiden echten Aktionen vor den nächsten Timer legen. Radix führt den
  // Fokus-Callback des alten Dialogs erst im darauf folgenden Task aus.
  const zeit = new Date('2026-12-30T12:00:00Z')
  await page.clock.install({ time: zeit })
  await page.clock.pauseAt(new Date(zeit.getTime() + 1000))
  await feld.evaluate(el => {
    el.closest('[role=dialog]')!.addEventListener('focusScope.autoFocusOnUnmount', () => {
      document.body.dataset.alterDialogAbgebaut = 'ja'
    }, { once: true })
  })
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  assert.equal(await page.locator('[data-pass="HR"]').count(), 1)
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
  const zustand = () => trigger.evaluate(el => ({
    offen: el.getAttribute('aria-expanded'),
    felder: document.querySelectorAll('[aria-label="Passland suchen"][role=combobox]').length,
    fokus: document.activeElement === el ? 'Auslöser' : document.activeElement?.getAttribute('aria-label'),
  }))
  t.diagnostic('Nach der Auswahl ' + JSON.stringify(await zustand()))
  await trigger.press('Enter')
  assert.equal(await feld.evaluate(el => el === document.activeElement), true)
  t.diagnostic('Nach Enter ' + JSON.stringify(await zustand()))
  assert.equal(await page.locator('body').getAttribute('data-alter-dialog-abgebaut'), null)
  await page.clock.runFor(1)
  assert.equal(await page.locator('body').getAttribute('data-alter-dialog-abgebaut'), 'ja')
  t.diagnostic('Nach dem alten Radix-Callback ' + JSON.stringify(await zustand()))
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true')
  assert.equal(await feld.evaluate(el => el === document.activeElement), true)
  await page.clock.resume()
  await feld.fill('Japan')
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('[data-pass="JP"]').count(), 1)
  await knopf('Pass Japan entfernen').press('Enter')
  assert.equal(await aktiv('Weiteren Pass hinzufügen'), true)
})
