import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'
import { chromium, webkit, type Browser, type BrowserContext, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type {} from '@/lib/ui/abschnittsunterlagen/isolated-harness'
import type {} from '@/lib/ui/abschnittsunterlagen/produkt-harness'

const browserNamen = process.env.UNTERLAGEN_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const
const browsers: Partial<Record<(typeof browserNamen)[number], Browser>> = {}
const seiten: Partial<Record<(typeof browserNamen)[number], { context: BrowserContext; page: Page }>> = {}
const bilder = process.env.CI === 'true' ? null : '/opt/cursor/artifacts/abschnittsunterlagen'
let server: Server
let isolatedOrigin: string
let produktOrigin: string

async function screenshot(page: Page, name: string) {
  if (!bilder) return
  await page.screenshot({ path: `${bilder}/${name}`, fullPage: true })
}

async function seite(name: (typeof browserNamen)[number], width: number, height: number, theme: 'light' | 'dark' = 'light') {
  let stand = seiten[name]
  if (!stand) {
    const context = await browsers[name]!.newContext({ viewport: { width, height }, locale: 'de-CH', colorScheme: theme })
    const page = await context.newPage()
    page.setDefaultTimeout(10_000)
    stand = { context, page }
    seiten[name] = stand
  }
  await stand.page.setViewportSize({ width, height })
  await stand.page.emulateMedia({ colorScheme: theme })
  return stand.page
}

before(async () => {
  if (bilder) mkdirSync(bilder, { recursive: true })
  const [css, isolatedJs, produktJs] = await Promise.all([
    projektCss(),
    bundeln(false, 'lib/ui/abschnittsunterlagen/isolated-harness.tsx'),
    bundeln(false, 'lib/ui/abschnittsunterlagen/produkt-harness.tsx'),
  ])
  const isolatedHtml = dokument(css, `var __name=(target)=>target;void(async()=>{${isolatedJs}})();`)
  const produktHtml = dokument(css, `var __name=(target)=>target;void(async()=>{${produktJs}})();`)
  server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(path === '/isoliert' ? isolatedHtml : produktHtml)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  isolatedOrigin = `${origin}/isoliert`
  produktOrigin = `${origin}/produkt`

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

const PDF = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a])

describe('Abschnittsunterlagen Sichtprüfung', () => {
  for (const name of browserNamen) {
    for (const theme of ['light', 'dark'] as const) {
      for (const [width, height] of matrix) {
        test(`${name} ${theme} ${width}x${height}: isolierte Nachweise und Produktpfad`, { timeout: 45_000 }, async () => {
          const page = await seite(name, width, height, theme)
          await page.goto(`${isolatedOrigin}?theme=${theme}&fall=leer`)
          await page.locator(`[data-workspace-theme="${theme}"]`).waitFor()
          await page.getByText('Keine Unterlagen.').first().waitFor()
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          assert.ok(overflow <= 1, `horizontal overflow ${overflow}`)
          await screenshot(page, `${name}-${theme}-${width}x${height}-isoliert-leer.png`)

          await page.goto(`${isolatedOrigin}?theme=${theme}&fall=mehrere`)
          await page.getByText('flugticket-test.pdf').waitFor()
          await page.getByText('hotel-test.jpg').waitFor()
          const mehrOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          assert.ok(mehrOverflow <= 1, `horizontal overflow ${mehrOverflow}`)
          await screenshot(page, `${name}-${theme}-${width}x${height}-isoliert-mehrere.png`)

          await page.goto(`${produktOrigin}?theme=${theme}`)
          await page.locator('[data-planpunkt-editor]').waitFor()
          assert.equal(await page.locator('[data-abschnittsunterlagen]').count(), 0)
          assert.equal(await page.getByRole('button', { name: 'Unterlage auswählen' }).count(), 0)
          const produktOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          assert.ok(produktOverflow <= 1, `horizontal overflow ${produktOverflow}`)
          await screenshot(page, `${name}-${theme}-${width}x${height}-produkt.png`)
        })
      }
    }

    test(`${name}: lange Namen, Auswahl, Abbruch, Fehler, Entfernen, Tastatur und 200% Schrift`, { timeout: 90_000 }, async () => {
      const page = await seite(name, 390, 900)
      await page.goto(`${isolatedOrigin}?fall=lang`)
      await page.locator('[data-abschnittsunterlagen="roundtrip"]').waitFor()
      const langOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      assert.ok(langOverflow <= 1, `horizontal overflow ${langOverflow}`)
      await screenshot(page, `${name}-isoliert-390-lang.png`)

      await page.goto(`${isolatedOrigin}?fall=leer`)
      const flug = page.locator('[data-abschnittsunterlagen="roundtrip"]')
      const auswahlKnopf = flug.getByRole('button', { name: 'Unterlage auswählen' })
      const treffer = await auswahlKnopf.boundingBox()
      assert.ok(treffer && treffer.width >= 44 && treffer.height >= 44, 'Auswahlknopf unter 44px')
      await auswahlKnopf.click()
      await flug.locator('input[type="file"]').setInputFiles({
        name: 'flugticket-test.pdf',
        mimeType: 'application/pdf',
        buffer: PDF,
      })
      await flug.getByText('Ausgewählt: flugticket-test.pdf').waitFor()
      await screenshot(page, `${name}-isoliert-390-ausgewaehlt.png`)
      await flug.getByRole('button', { name: 'Auswahl abbrechen' }).click()
      await flug.getByText('Auswahl abgebrochen.').waitFor()
      assert.equal(await flug.getByText('Ausgewählt: flugticket-test.pdf').count(), 0)
      const fokus = await page.evaluate(() => document.activeElement?.textContent ?? '')
      assert.match(fokus, /Unterlage auswählen/)

      await page.goto(`${isolatedOrigin}?fall=fehler`)
      const fehlerFlug = page.locator('[data-abschnittsunterlagen="roundtrip"]')
      await fehlerFlug.locator('input[type="file"]').setInputFiles({
        name: 'neu-test.pdf',
        mimeType: 'application/pdf',
        buffer: PDF,
      })
      await fehlerFlug.getByRole('button', { name: 'Speichern' }).click()
      await fehlerFlug.getByText('Speichern fehlgeschlagen.').waitFor()
      assert.equal(await fehlerFlug.getByText('Unterlage verfügbar.').count(), 0)
      await screenshot(page, `${name}-isoliert-390-speichern-fehler.png`)
      await fehlerFlug.getByRole('button', { name: 'Speichern' }).click()
      await fehlerFlug.getByText('neu-test.pdf').waitFor()
      await fehlerFlug.getByText('Unterlage verfügbar.').waitFor()
      await screenshot(page, `${name}-isoliert-390-speichern-retry.png`)

      await page.goto(`${isolatedOrigin}?fall=leer`)
      const gross = page.locator('[data-abschnittsunterlagen="roundtrip"]')
      await gross.locator('input[type="file"]').setInputFiles({
        name: 'zu-gross-test.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)]),
      })
      await gross.getByText('Die Dateigrösse ist ungültig.').waitFor()
      assert.equal(await gross.getByText('Ausgewählt: zu-gross-test.pdf').count(), 0)

      await page.goto(`${isolatedOrigin}?fall=loeschfehler`)
      const loesch = page.locator('[data-abschnittsunterlagen="stay"]')
      await loesch.getByRole('button', { name: 'Entfernen' }).click()
      await loesch.getByText('Entfernen fehlgeschlagen.').waitFor()
      await loesch.getByText('hotel-test.jpg').waitFor()
      await screenshot(page, `${name}-isoliert-390-entfernen-fehler.png`)

      await page.goto(`${isolatedOrigin}?fall=mehrere`)
      const stay = page.locator('[data-abschnittsunterlagen="stay"]')
      await stay.getByRole('button', { name: 'Öffnen' }).click()
      await stay.getByText('Unterlage geöffnet.').waitFor()
      await stay.getByRole('button', { name: 'Entfernen' }).click()
      await stay.getByText('Unterlage entfernt.').waitFor()
      await page.keyboard.press('Tab')
      await screenshot(page, `${name}-isoliert-390-entfernt.png`)

      await page.setViewportSize({ width: 1280, height: 960 })
      await page.goto(`${isolatedOrigin}?font=200&fall=mehrere`)
      await page.getByText('flugticket-test.pdf').waitFor()
      const fontOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      assert.ok(fontOverflow <= 1, `horizontal overflow ${fontOverflow}`)
      await screenshot(page, `${name}-isoliert-1280-200.png`)

      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`${isolatedOrigin}?font=200&fall=lang`)
      const kompaktOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      assert.ok(kompaktOverflow <= 1, `horizontal overflow ${kompaktOverflow}`)
      await screenshot(page, `${name}-isoliert-390-200.png`)

      await page.goto(`${produktOrigin}?font=200`)
      await page.locator('[data-planpunkt-editor]').waitFor()
      assert.equal(await page.locator('[data-abschnittsunterlagen]').count(), 0)
      await screenshot(page, `${name}-produkt-390-200.png`)
    })
  }
})
