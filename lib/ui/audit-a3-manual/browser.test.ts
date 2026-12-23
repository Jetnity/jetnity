import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'
import { chromium, webkit, type Browser, type BrowserContext, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

const browserNamen = ['chromium', 'webkit'] as const
const browsers: Partial<Record<(typeof browserNamen)[number], Browser>> = {}
const seiten: Partial<Record<(typeof browserNamen)[number], { context: BrowserContext; page: Page }>> = {}
const bilder = '/opt/cursor/artifacts/audit-a3-b04'
let server: Server
let origin = ''

async function screenshot(page: Page, name: string) {
  await page.screenshot({ path: `${bilder}/${name}`, fullPage: true })
}

async function seite(name: (typeof browserNamen)[number], width: number, height: number, theme: 'light' | 'dark' = 'light') {
  let stand = seiten[name]
  if (!stand) {
    const context = await browsers[name]!.newContext({ viewport: { width, height }, locale: 'de-CH', colorScheme: theme })
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    stand = { context, page }
    seiten[name] = stand
  }
  await stand.page.setViewportSize({ width, height })
  await stand.page.emulateMedia({ colorScheme: theme })
  return stand.page
}

before(async () => {
  mkdirSync(bilder, { recursive: true })
  const [css, js] = await Promise.all([
    projektCss(),
    bundeln(false, 'lib/ui/audit-a3-manual/harness.tsx'),
  ])
  const html = dokument(css, `var __name=(target)=>target;void(async()=>{${js}})();`)
  server = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(html)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  for (const name of browserNamen) {
    if (name === 'webkit') browsers[name] = await webkit.launch()
    else {
      try { browsers[name] = await chromium.launch() }
      catch (e) {
        if (!(e instanceof Error) || !e.message.includes("Executable doesn't exist")) throw e
        browsers[name] = await chromium.launch({ channel: 'chrome' })
      }
    }
  }
})

after(async () => {
  for (const stand of Object.values(seiten)) await stand?.context.close()
  for (const browser of Object.values(browsers)) await browser?.close()
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
})

const matrix = [
  [320, 720],
  [390, 844],
  [768, 960],
  [1280, 960],
  [1280, 680],
] as const

test('Login/Register/Callback titles stay without duplicated Jetnity suffix', () => {
  assert.match(readFileSync('app/(public)/login/page.tsx', 'utf8'), /title:\s*'Login'/)
  assert.doesNotMatch(readFileSync('app/(public)/login/page.tsx', 'utf8'), /Login – Jetnity/)
  assert.match(readFileSync('app/(public)/register/page.tsx', 'utf8'), /title:\s*'Registrieren'/)
  assert.doesNotMatch(readFileSync('app/(public)/register/page.tsx', 'utf8'), /Registrieren – Jetnity/)
  assert.match(readFileSync('app/auth/callback/page.tsx', 'utf8'), /title:\s*'Anmeldung wird abgeschlossen'/)
  assert.doesNotMatch(readFileSync('app/auth/callback/page.tsx', 'utf8'), /– Jetnity/)
})

describe('Audit A3 B04 Browser', () => {
  for (const name of browserNamen) {
    for (const theme of ['light', 'dark'] as const) {
      for (const [width, height] of matrix) {
        test(`${name} ${theme} ${width}x${height}: Stammdaten und Produktpreispfad`, { timeout: 60_000 }, async () => {
          const page = await seite(name, width, height, theme)
          await page.goto(`${origin}/?fall=stammdaten&theme=${theme}`)
          await page.locator('[data-fall="stammdaten"]').waitFor()
          const waehrung = page.locator('label').filter({ hasText: /^Währung/ }).locator('select')
          await page.getByRole('spinbutton', { name: /Reisendenzahl/ }).waitFor()
          await page.getByRole('textbox', { name: /Abreiseort/ }).waitFor()
          await waehrung.waitFor()
          const codes = await waehrung.locator('option').allTextContents()
          assert.deepEqual(codes.filter((c) => ['CHF', 'EUR', 'USD', 'GBP'].includes(c)).sort(), ['CHF', 'EUR', 'GBP', 'USD'])
          assert.ok(!codes.includes('THB'))
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          assert.ok(overflow <= 1, `stammdaten overflow ${overflow}`)
          await screenshot(page, `${name}-${theme}-${width}x${height}-stammdaten.png`)

          await page.goto(`${origin}/?fall=preise-produkt&theme=${theme}`)
          await page.locator('[data-fall="preise-produkt"]').waitFor()
          await page.getByRole('button', { name: 'Aktivität öffnen' }).click()
          await page.locator('[data-planpunkt-editor]').waitFor()
          assert.equal(await page.locator('[data-weitere-nutzerpreis]').count(), 0)
          assert.equal(await page.locator('[data-flug-nutzerpreis]').count(), 0)
          await screenshot(page, `${name}-${theme}-${width}x${height}-preise-produkt.png`)
        })
      }
    }

    test(`${name}: Währung/Budget Vorschau, Abbruch und isolierte Preisfelder`, { timeout: 90_000 }, async () => {
      const page = await seite(name, 390, 900)
      await page.goto(`${origin}/?fall=stammdaten`)
      const waehrung = page.locator('label').filter({ hasText: /^Währung/ }).locator('select')
      await waehrung.selectOption('EUR')
      await page.getByRole('button', { name: 'Auswirkungen ansehen' }).click()
      const vorschauHeading = page.getByRole('heading', { name: 'Auswirkungen prüfen' })
      await vorschauHeading.waitFor({ timeout: 20_000 })
      if (await page.getByRole('alert').count()) {
        assert.fail(`Vorschau unerwartet abgelehnt: ${await page.getByRole('alert').first().innerText()}`)
      }
      // Diff lines live inside collapsed <details>; open Grunddaten before asserting.
      await page.getByText(/Grunddaten und Zeitraum/i).first().click()
      await page.getByText(/Budgetwährung: CHF → EUR/i).waitFor()
      await page.getByText(/keine Umrechnung|nicht umgerechnet/i).first().waitFor()
      await screenshot(page, `${name}-stammdaten-waehrung-vorschau.png`)
      await page.getByRole('button', { name: 'Zurück zur Eingabe' }).click()
      await page.getByRole('button', { name: 'Auswirkungen ansehen' }).waitFor()

      await waehrung.selectOption('EUR')
      await page.getByRole('button', { name: 'Auswirkungen ansehen' }).click()
      await vorschauHeading.waitFor({ timeout: 20_000 })
      await page.getByRole('button', { name: 'Änderung ausdrücklich übernehmen' }).click()
      await page.getByRole('heading', { name: 'Änderung gespeichert und bestätigt' }).waitFor({ timeout: 20_000 })
      await screenshot(page, `${name}-stammdaten-waehrung-bestaetigt.png`)
      await page.getByRole('button', { name: 'Änderung rückgängig' }).click()
      await page.getByRole('button', { name: 'Ja, Änderung rückgängig machen' }).click()
      await page.getByText(/Änderung rückgängig gemacht/i).first().waitFor({ timeout: 20_000 })
      await screenshot(page, `${name}-stammdaten-waehrung-ruecknahme.png`)

      await page.goto(`${origin}/?fall=preise-isoliert`)
      await page.locator('[data-fall="preise-isoliert"]').waitFor()
      await page.getByText('Eigener Gesamtpreis').first().waitFor()
      await page.getByRole('button', { name: 'Aktivität öffnen' }).click()
      await page.locator('[data-planpunkt-editor] [data-weitere-nutzerpreis]').waitFor()
      await page.getByRole('button', { name: 'Aufenthalt öffnen' }).click()
      await page.locator('[data-planpunkt-editor]').waitFor()
      await screenshot(page, `${name}-preise-isoliert.png`)
    })

    test(`${name}: Global-Error ohne Root-Layout, ohne Stack; 200% Schrift`, { timeout: 60_000 }, async () => {
      const page = await seite(name, 390, 844)
      await page.goto(`${origin}/?fall=global-error`)
      await page.locator('[data-fall="global-error"]').waitFor()
      const body = await page.locator('[data-fall="global-error"]').innerText()
      assert.match(body, /Das hat gerade nicht funktioniert/)
      assert.doesNotMatch(body, /INTERNER_STACKTRACE|at GlobalError|node_modules|TypeError/)
      assert.match(body, /Fehler-ID/)
      await screenshot(page, `${name}-global-error.png`)

      await page.setViewportSize({ width: 1280, height: 960 })
      await page.goto(`${origin}/?fall=stammdaten&font=200`)
      await page.getByRole('spinbutton', { name: /Reisendenzahl/ }).waitFor()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      assert.ok(overflow <= 1, `200% overflow ${overflow}`)
      await screenshot(page, `${name}-stammdaten-1280-200.png`)

      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`${origin}/?fall=stammdaten&font=200`)
      await page.getByRole('textbox', { name: /Abreiseort/ }).waitFor()
      await screenshot(page, `${name}-stammdaten-390-200.png`)
    })
  }
})
