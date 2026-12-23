import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'
import { chromium, webkit, type Browser, type BrowserContext, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type {} from '@/lib/ui/flugnummer-segment/isolated-harness'
import type {} from '@/lib/ui/flugnummer-segment/produkt-harness'

const browserNamen = process.env.FLUGNUMMER_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const
const browsers: Partial<Record<(typeof browserNamen)[number], Browser>> = {}
const bilder = process.env.CI === 'true' ? null : '/opt/cursor/artifacts/flugnummer-segment'
let server: Server
let origin: string
let isolatedOrigin: string
let produktOrigin: string

async function screenshot(page: Page, name: string) {
  if (!bilder) return
  await page.screenshot({ path: `${bilder}/${name}`, fullPage: true })
}

before(async () => {
  if (bilder) mkdirSync(bilder, { recursive: true })
  const [css, isolatedJs, produktJs] = await Promise.all([
    projektCss(),
    bundeln(false, 'lib/ui/flugnummer-segment/isolated-harness.tsx'),
    bundeln(false, 'lib/ui/flugnummer-segment/produkt-harness.tsx'),
  ])
  const isolatedHtml = dokument(css, `var __name=(target)=>target;void(async()=>{${isolatedJs}})();`)
  const produktHtml = dokument(css, `var __name=(target)=>target;void(async()=>{${produktJs}})();`)
  server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(path === '/isoliert' ? isolatedHtml : produktHtml)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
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
}, { timeout: 90_000 })

after(async () => {
  for (const browser of Object.values(browsers)) await browser?.close()
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
})

describe('Flugnummer Browser', { concurrency: 1 }, () => {
  for (const name of browserNamen) {
    for (const theme of ['light', 'dark'] as const) {
      for (const [width, height] of [[320, 900], [390, 900], [768, 900], [1280, 960], [1280, 680]] as const) {
        test(`${name} ${theme} ${width}x${height}: normaler Produktpfad ohne Flugnummernfeld`, { timeout: 30_000 }, async () => {
          const context: BrowserContext = await browsers[name]!.newContext({ viewport: { width, height }, locale: 'de-CH', colorScheme: theme })
          const page = await context.newPage()
          page.setDefaultTimeout(10_000)
          try {
            await page.goto(`${produktOrigin}?theme=${theme}`)
            await page.locator(`[data-workspace-theme="${theme}"]`).waitFor()
            await page.locator('[data-flug-editor]').waitFor()
            await page.getByRole('button', { name: 'Flugroute ändern' }).click()
            assert.equal(await page.locator('[data-flugnummer-feld]').count(), 0)
            assert.equal(await page.getByLabel('Flugnummer, optional').count(), 0)
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
            assert.ok(overflow <= 1, `horizontal overflow ${overflow}`)
            await screenshot(page, `${name}-${theme}-${width}x${height}-produkt.png`)
          } finally {
            await context.close()
          }
        })
      }
    }

    test(`${name}: isolierte Segmente, Validierung und 200% Schrift`, { timeout: 60_000 }, async () => {
      const context: BrowserContext = await browsers[name]!.newContext({ viewport: { width: 390, height: 900 }, locale: 'de-CH' })
      const page = await context.newPage()
      page.setDefaultTimeout(15_000)
      try {
        await page.goto(isolatedOrigin)
        await page.getByRole('button', { name: 'Flugroute ändern' }).click()
        await page.locator('[data-flugnummer-feld]').first().waitFor()
        assert.equal(await page.locator('[data-flugnummer-feld]').count(), 2)
        assert.equal(await page.locator('[data-flugnummer-feld] input').nth(0).inputValue(), 'EK 88')
        await page.locator('[data-flugnummer-feld] input').nth(1).fill('EK-372')
        await page.getByRole('button', { name: 'Speichern' }).click()
        await page.locator('[id$="-flightNumber-fehler"]').waitFor()
        await page.locator('[data-flugnummer-feld] input').nth(1).fill('EK 372')
        await page.getByRole('button', { name: 'Speichern' }).click()
        await page.getByText('Flugroute gespeichert.').waitFor()
        await page.getByText('Verbindung im Detail').click()
        await page.getByText('Flugnummer EK 88').waitFor()
        await page.getByText('Flugnummer EK 372').waitFor()
        await page.keyboard.press('Tab')
        await screenshot(page, `${name}-isoliert-390.png`)
      } finally {
        await context.close()
      }
      const gross = await browsers[name]!.newContext({ viewport: { width: 1280, height: 960 }, locale: 'de-CH' })
      const page2 = await gross.newPage()
      page2.setDefaultTimeout(15_000)
      try {
        await page2.addInitScript(() => { document.documentElement.style.fontSize = '200%' })
        await page2.goto(isolatedOrigin)
        await page2.getByRole('button', { name: 'Flugroute ändern' }).click()
        await page2.locator('[data-flugnummer-feld]').first().waitFor()
        const overflow = await page2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        assert.ok(overflow <= 1, `horizontal overflow ${overflow}`)
        await screenshot(page2, `${name}-isoliert-1280-200.png`)
      } finally {
        await gross.close()
      }
    })
  }
})
