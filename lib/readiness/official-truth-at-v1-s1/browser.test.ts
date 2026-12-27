import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, test } from 'node:test'
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type {} from '@/lib/readiness/official-truth-at-v1-s1/isolated-harness'

const bilder = process.env.CI === 'true' ? null : '/opt/cursor/artifacts/at-v1-s1'
let browser: Browser
let context: BrowserContext
let page: Page
let server: Server
let origin: string

async function screenshot(name: string) {
  if (!bilder) return
  await page.screenshot({ path: `${bilder}/${name}`, fullPage: true })
}

async function open(theme: 'light' | 'dark', width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.emulateMedia({ colorScheme: theme })
  await page.goto(`${origin}?theme=${theme}`)
  await page.locator(`[data-workspace-theme="${theme}"]`).waitFor()
}

async function confirmCompleteScope() {
  await page.locator('#at-v1-s1-dokument').selectOption('swiss_passport')
  await page.locator('#at-v1-s1-gueltigkeit').selectOption('valid')
  await page.locator('#at-v1-s1-zweck').selectOption('tourism')
  await page.locator('#at-v1-s1-aufenthalt').selectOption('up_to_three_months')
  await page.locator('#at-v1-s1-einreiseweg').selectOption('direct_entry')
  await page.getByLabel('Nur Visumpflicht prüfen').check()
  await page.getByLabel('Dokument bestätigt').check()
  await page.getByLabel('Zweck bestätigt').check()
  await page.getByLabel('Dauer bestätigt').check()
  await page.getByLabel('Einreiseweg bestätigt').check()
}

before(async () => {
  if (bilder) mkdirSync(bilder, { recursive: true })
  const [css, js] = await Promise.all([
    projektCss(),
    bundeln(false, 'lib/readiness/official-truth-at-v1-s1/isolated-harness.tsx'),
  ])
  const html = dokument(css, `var __name=(target)=>target;void(async()=>{${js}})();`)
  server = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(html)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  try { browser = await chromium.launch() }
  catch (error) {
    if (!(error instanceof Error) || !error.message.includes("Executable doesn't exist")) throw error
    browser = await chromium.launch({ channel: 'chrome' })
  }
  context = await browser.newContext({ locale: 'de-CH' })
  page = await context.newPage()
  page.setDefaultTimeout(10_000)
})

after(async () => {
  await context.close()
  await browser.close()
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
})

describe('AT-V1-S1 isolierter Harness', () => {
  for (const theme of ['light', 'dark'] as const) {
    for (const [width, height] of [[390, 844], [1280, 960]] as const) {
      test(`${theme} ${width}x${height}: unbestätigt bleibt geschlossen, vollständiger Scope öffnet beide Flächen gleich`, { timeout: 45_000 }, async () => {
        await open(theme, width, height)
        assert.equal(await page.locator('[data-at-v1-s1-status="unavailable"]').count(), 2)
        assert.equal(await page.getByLabel('Dokument bestätigt').isChecked(), false)
        assert.equal(await page.getByLabel('Zweck bestätigt').isChecked(), false)
        assert.equal(await page.getByLabel('Dauer bestätigt').isChecked(), false)
        assert.equal(await page.getByLabel('Einreiseweg bestätigt').isChecked(), false)
        const overflowClosed = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        assert.ok(overflowClosed <= 1, `horizontal overflow ${overflowClosed}`)
        await screenshot(`${theme}-${width}x${height}-unbestaetigt.png`)

        await confirmCompleteScope()
        await page.locator('[data-at-v1-s1-surface="einreise"][data-at-v1-s1-status="research_visa_not_required"]').waitFor()
        await page.locator('[data-at-v1-s1-surface="workspace"][data-at-v1-s1-status="research_visa_not_required"]').waitFor()
        const einreise = await page.locator('[data-at-v1-s1-surface="einreise"]').innerText()
        const workspace = await page.locator('[data-at-v1-s1-surface="workspace"]').innerText()
        assert.match(einreise, /kein Visum/)
        assert.match(workspace, /kein Visum/)
        assert.match(einreise, /TESTDATEN/)
        assert.match(workspace, /TESTDATEN/)
        assert.doesNotMatch(einreise, /\bKI\b/)
        assert.doesNotMatch(workspace, /\bKI\b/)
        const overflowOpen = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        assert.ok(overflowOpen <= 1, `horizontal overflow ${overflowOpen}`)
        await screenshot(`${theme}-${width}x${height}-bestaetigt.png`)
      })
    }
  }
})
