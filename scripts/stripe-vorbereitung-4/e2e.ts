import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'
import type { Page } from 'playwright'
import { preisAnzeige } from '@/lib/jetnity-pro/angebot-server'
import { TEST_KONTO, TEST_KONTO_FREMD } from '@/lib/abo/stripe/fixtures'
import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { WORKSPACE_THEME_KEY } from '@/lib/ui/workspace-theme-boot'
import { TESTPREISE, meldung, pruefstand } from './fixture'
import { ACTORS, createSyntheticSupabase } from '../admin-professional-slice-1/synthetic-supabase.mjs'
import type { Ansicht } from './demo'

const basis = 'http://127.0.0.1:3144'
const ausgabe = process.env.S4_BILDER
async function bild(page: Page, name: string) {
  const breite = await page.evaluate(() => document.documentElement.scrollWidth)
  assert.ok(breite <= page.viewportSize()!.width, name + ' · Überbreite ' + breite)
  if (!ausgabe) return
  mkdirSync(ausgabe, { recursive: true })
  await page.screenshot({ path: join(ausgabe, name + '.png'), fullPage: true })
}

test('S4 · lokaler Production-Build und isolierter Ablauf in Chromium', async t => {
  const auth = createSyntheticSupabase()
  auth.server.listen(54321, '127.0.0.1')
  await once(auth.server, 'listening')
  t.after(() => { auth.server.closeAllConnections(); auth.server.close() })
  const browser = await motorStarten('chromium')
  t.after(() => browser.close())
  const kontext = await browser.newContext({ serviceWorkers: 'block' })
  const stripe: string[] = []
  await kontext.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.hostname.includes('stripe')) stripe.push(url.hostname)
    return url.origin === basis ? route.continue() : route.abort()
  })
  const page = await kontext.newPage()
  page.setDefaultTimeout(12_000)
  const fehler: string[] = []
  page.on('pageerror', e => fehler.push(e.message))

  await t.test('Gast sieht beide Intervalle, keine Kaufaktion und kann ohne Zustimmung planen', async () => {
    for (const [pfad, ziel] of [['/account/abo?success=1', '/login'], ['/admin/payments', '/admin/login']]) {
      const antwort = await fetch(basis + pfad, { redirect: 'manual' })
      assert.equal(antwort.status, 307)
      assert.equal(new URL(antwort.headers.get('location')!, basis).pathname, ziel)
    }
    for (const pfad of ['/api/stripe/checkout', '/api/stripe/webhook', '/api/stripe/portal']) {
      const antwort = await fetch(basis + pfad, { method: 'POST', redirect: 'manual', body: '{}' })
      assert.ok([404, 405].includes(antwort.status), pfad + ' ' + antwort.status)
    }
    await page.goto(basis + '/preise')
    for (const thema of ['light', 'dark']) {
      await page.evaluate(([key, wert]) => localStorage.setItem(key, wert), [WORKSPACE_THEME_KEY, thema])
      await page.reload()
      assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-workspace-theme') ?? 'light'), thema)
      const inhalt = page.locator('main')
      await inhalt.getByText('Preis noch offen').waitFor()
      assert.doesNotMatch(await inhalt.innerText(), /\bKI\b|CHF|EUR|\d+[.,]\d+/)
      await inhalt.getByText('Jährlich', { exact: true }).click()
      await inhalt.getByText(/Jährlich abgerechnet/).waitFor()
      assert.equal(await inhalt.getByRole('button', { name: 'Noch nicht buchbar' }).isDisabled(), true)
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        const einzeilig = await inhalt.locator('fieldset label span').evaluateAll(spans => spans.every(span => {
          const bereich = document.createRange()
          bereich.selectNodeContents(span)
          return bereich.getClientRects().length === 1
        }))
        assert.ok(einzeilig, 'Intervall soll vollständig lesbar sein')
        await bild(page, 'preise-' + thema + '-' + width)
      }
      await inhalt.getByText('Monatlich', { exact: true }).click()
      await inhalt.getByText(/Monatlich abgerechnet/).waitFor()
    }
    await page.locator('main').getByRole('link', { name: 'Reise planen' }).click()
    await page.waitForURL(basis + '/planen')
    await page.locator('main').first().waitFor()
    assert.deepEqual(fehler, [])
  })

  await t.test('Kontoseite und Admin-Seite im Build mit synthetischer Auth-Sitzung und AAL2', async () => {
    const privat = await kontext.newPage()
    privat.setDefaultTimeout(12_000)
    const anmelden = (rolle: string, aal = 'aal2') => kontext.addCookies([{
      name: 'sb-127-auth-token', value: auth.session(rolle, aal), url: basis,
    }])
    await anmelden('user')
    await privat.goto(basis + '/account/abo?success=1&konto=' + ACTORS.admin)
    await privat.getByText(/Die Abo-Verwaltung ist derzeit geschlossen/).waitFor()
    assert.ok(await privat.getByRole('button', { name: 'Abo verwalten' }).isDisabled())
    assert.ok(await privat.getByRole('button', { name: 'Rechnungen ansehen' }).isDisabled())
    assert.doesNotMatch(await privat.locator('main').innerText(), /\bKI\b|Anfragen übrig|Aktiv ·/)
    await bild(privat, 'konto-gesperrt')
    await privat.goto(basis + '/admin/payments')
    await privat.waitForURL('**/unauthorized**')
    await anmelden('operator', 'aal1')
    await privat.goto(basis + '/admin/payments')
    await privat.waitForURL('**/admin/mfa**')
    await anmelden('operator')
    await privat.goto(basis + '/admin/payments')
    await privat.getByText(/Die Abo-Übersicht und die Webhook-Diagnose/).waitFor()
    assert.equal(await privat.locator('[aria-labelledby="abo-titel"] button').count(), 0)
    const profil = auth.state.rows.find(row => row.user_id === ACTORS.operator)!
    profil.status = 'banned'
    await privat.goto(basis + '/admin/payments')
    await privat.waitForURL('**/unauthorized**')
    assert.equal(auth.state.writeRequests, 0)
    await privat.close()
    await kontext.clearCookies()
  })

  await t.test('Testpreise, Kauf, Rückkehr, Kontingent, Portal, Webhook und Admin-Filter', async t => {
    const { db, adapter, webhook, konto, admin } = pruefstand()
    t.after(db.stop)
    await db.vorbereiten([TEST_KONTO, TEST_KONTO_FREMD])
    const kunde = konto(TEST_KONTO)
    const demo = await kontext.newPage()
    demo.setDefaultTimeout(12_000)
    demo.on('pageerror', e => fehler.push(e.message))
    const js = (await build({
      entryPoints: ['scripts/stripe-vorbereitung-4/demo.tsx'], bundle: true, write: false,
      platform: 'browser', format: 'iife', jsx: 'automatic', tsconfig: 'tsconfig.json',
      banner: { js: 'globalThis.process = { env: { NODE_ENV: "production" } };' },
      define: { 'process.env.NODE_ENV': '"production"' },
    })).outputFiles[0].text
    assert.doesNotMatch(js, /price_synthetisch|stripe_ereignis_verarbeiten|whsec_/)
    const css = await page.evaluate(() => Array.from(document.styleSheets, sheet => sheet.href).filter(Boolean))
    assert.ok(css.length)
    await demo.route(basis + '/synthetisch', route => route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html lang="de"><body><p>Synthetische Prüfung · keine Zahlung</p><div id="demo" data-white-mint="home"></div></body></html>',
    }))
    await demo.goto(basis + '/synthetisch')
    for (const url of css) if (url && url.startsWith(basis)) await demo.addStyleTag({ url })
    await demo.setViewportSize({ width: 390, height: 844 })
    const zeigen = (ansicht: Ansicht) => demo.evaluate(a => window.anzeigen(a), ansicht)
    const aktionen: string[] = []
    await demo.exposeFunction('auswahl', (wert: string) => { aktionen.push(wert) })
    await demo.addScriptTag({ content: js })
    await zeigen({ seite: 'preise', angebot: preisAnzeige(TESTPREISE) })
    await demo.getByText('Jährlich', { exact: true }).click()
    await demo.getByText(/Synthetischer Testpreis für ein Jahr/).waitFor()
    await demo.getByRole('button', { name: 'Jetnity Pro wählen' }).click()
    assert.equal(aktionen[0], 'jahr')
    const vorgang = await kunde.checkout({ tarif: 'jetnity-pro', intervall: aktionen.shift() })
    assert.ok(vorgang)
    const stand = adapter.abschliessen(vorgang.antwort.url)
    assert.ok(await vorgang.bestaetigen())
    await zeigen({ seite: 'konto', stand: await kunde.anzeige() })
    await demo.getByText(/kein Abo hinterlegt/).waitFor()
    const signiert = meldung(stand)
    assert.equal((await webhook.empfangen(signiert[0], 'ungueltig')).ok, false)
    assert.ok((await webhook.empfangen(...signiert)).ok)
    await zeigen({ seite: 'konto', stand: await kunde.anzeige() })
    await demo.getByText('Aktiv · Jährlich').waitFor()
    await demo.getByText(/Anfragen übrig/).waitFor()
    await bild(demo, 'konto-aktiv')
    await demo.getByRole('button', { name: 'Rechnungen ansehen' }).click()
    const rechnungen = await kunde.portal({ ziel: aktionen.shift() })
    assert.ok(rechnungen)
    assert.deepEqual(adapter.portalBenutzen(rechnungen.url, 'rechnung'), [{ intervall: 'jahr', zahlung: 'bezahlt' }])
    await demo.getByRole('button', { name: 'Abo verwalten' }).click()
    const portal = await kunde.portal({ ziel: aktionen.shift() })
    assert.ok(portal)
    adapter.portalBenutzen(portal.url, 'kuendigen')
    assert.ok((await webhook.empfangen(...meldung(stand))).ok)
    await zeigen({ seite: 'konto', stand: await kunde.anzeige() })
    await demo.getByText('Gekündigt · Jährlich').waitFor()
    await bild(demo, 'konto-auslaufend')
    const fremd = await konto(TEST_KONTO_FREMD).checkout({ tarif: 'jetnity-pro', intervall: 'monat' })
    assert.ok(fremd)
    const monat = adapter.abschliessen(fremd.antwort.url)
    assert.ok(await fremd.bestaetigen())
    adapter.aendern(monat.id, { status: 'past_due', zahlung: 'offen' })
    assert.ok((await webhook.empfangen(...meldung(monat, 'invoice.payment_failed'))).ok)
    await zeigen({ seite: 'admin', stand: await admin('operator', 'aal2') })
    await demo.getByText('Signatur · 1').waitFor()
    await demo.getByText('2 von 2 Abos').waitFor()
    await bild(demo, 'admin-mobil')
    await demo.setViewportSize({ width: 1280, height: 840 })
    await demo.getByLabel('Abo-Status').selectOption('auslaufend')
    await demo.getByText('1 von 2 Abos').waitFor()
    await demo.getByLabel('Konto suchen').fill('22222222')
    await demo.getByText('Keine passenden Abos.').waitFor()
    await demo.getByLabel('Abo-Status').selectOption('')
    await demo.getByLabel('Abrechnung').selectOption('monat')
    await demo.getByRole('combobox', { name: 'Zahlung', exact: true }).selectOption('offen')
    await demo.getByText('1 von 2 Abos').waitFor()
    await bild(demo, 'admin-filter')
    assert.deepEqual(fehler, [])
  })
  assert.deepEqual(stripe, [])
})
