import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'
import { chromium, webkit, type Browser, type BrowserContext, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type {} from '@/lib/ui/preiszeitpunkt-herkunft/isolated-harness'
import type {} from '@/lib/ui/preiszeitpunkt-herkunft/produkt-harness'

const browserNamen = process.env.PREISZEIT_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const
const browsers: Partial<Record<(typeof browserNamen)[number], Browser>> = {}
const seiten: Partial<Record<(typeof browserNamen)[number], { context: BrowserContext; page: Page }>> = {}
const bilder = process.env.CI === 'true' ? null : '/opt/cursor/artifacts/preiszeitpunkt-herkunft'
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
    bundeln(false, 'lib/ui/preiszeitpunkt-herkunft/isolated-harness.tsx'),
    bundeln(false, 'lib/ui/preiszeitpunkt-herkunft/produkt-harness.tsx'),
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

describe('Preiszeitpunkt und Herkunft Sichtprüfung', () => {
  for (const name of browserNamen) {
    for (const theme of ['light', 'dark'] as const) {
      for (const [width, height] of matrix) {
        test(`${name} ${theme} ${width}x${height}: isolierte Nachweise und Produktpfad`, { timeout: 45_000 }, async () => {
          const page = await seite(name, width, height, theme)
          await page.goto(`${isolatedOrigin}?theme=${theme}`)
          await page.locator(`[data-workspace-theme="${theme}"]`).waitFor()
          await page.getByText('Nutzerangabe').first().waitFor()
          await page.getByText('Preisstand: 23.12.2026').waitFor()
          await page.getByText('Preiszeitpunkt unbekannt').first().waitFor()
          await page.getByText('Herkunft unbekannt').waitFor()
          assert.equal(await page.locator('[data-fall="anbieter"]').getByText('Gespeicherter Anbieterpreis').count(), 0)
          assert.equal(await page.locator('[data-fall="anbieter"]').getByText('Abgerufen am').count(), 0)
          await page.locator('[data-fall="anbieter"] [data-w3-preisstand="unbekannt"]').waitFor()
          const kosten = page.locator('[data-workspace-kosten="summen"]')
          assert.equal(await kosten.locator('details[open]').count(), 0)
          await kosten.getByText('Gespeicherte Beträge je Währung · Preisstand unbekannt · keine Live-Preise').waitFor()
          await kosten.locator('summary').filter({ hasText: 'Beträge ansehen' }).click()
          await kosten.locator('details[open] [data-preis]').first().waitFor()
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          assert.ok(overflow <= 1, `horizontal overflow ${overflow}`)
          await screenshot(page, `${name}-${theme}-${width}x${height}-isoliert.png`)

          await page.goto(`${produktOrigin}?theme=${theme}`)
          await page.locator('[data-planpunkt-editor]').waitFor()
          assert.equal(await page.locator('[data-preiszeitpunkt-feld]').count(), 0)
          await page.locator('[data-w3-preisstand="unbekannt"]').waitFor()
          const produktOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          assert.ok(produktOverflow <= 1, `horizontal overflow ${produktOverflow}`)
          await screenshot(page, `${name}-${theme}-${width}x${height}-produkt.png`)
        })
      }
    }

    test(`${name}: Bearbeitung, Validierung, Tastatur und 200% Schrift`, { timeout: 60_000 }, async () => {
      const page = await seite(name, 390, 900)
      await page.goto(isolatedOrigin)
      await page.getByRole('button', { name: 'Fähre bearbeiten' }).click()
      await page.locator('[data-preiszeitpunkt-feld]').waitFor()
      await page.locator('[data-preiszeitpunkt-feld] input').fill('2026-12-22')
      await page.getByRole('button', { name: 'Speichern' }).click()
      await page.getByText('Preisstand: 22.12.2026').waitFor()
      await page.keyboard.press('Tab')
      await screenshot(page, `${name}-isoliert-390-bearbeitet.png`)

      await page.setViewportSize({ width: 1280, height: 960 })
      await page.goto(`${isolatedOrigin}?font=200`)
      await page.getByText('Nutzerangabe').first().waitFor()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      assert.ok(overflow <= 1, `horizontal overflow ${overflow}`)
      await screenshot(page, `${name}-isoliert-1280-200.png`)

      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`${produktOrigin}?font=200`)
      await page.locator('[data-planpunkt-editor]').waitFor()
      assert.equal(await page.locator('[data-preiszeitpunkt-feld]').count(), 0)
      await screenshot(page, `${name}-produkt-390-200.png`)
    })
  }
})
