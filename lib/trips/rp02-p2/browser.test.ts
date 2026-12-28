import { atlasServerActions } from '@/scripts/trip-plan-browser/server-actions'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer, type Server } from 'node:http'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import type { AddressInfo } from 'node:net'

import * as esbuild from 'esbuild'
import { chromium, webkit, type Browser, type Page } from 'playwright'

import { mountRp02P2Harness } from '@/lib/trips/rp02-p2/harness'

test('der RP-02-P2-Harness bleibt der esbuild-Einstieg', () => {
  assert.equal(typeof mountRp02P2Harness, 'function')
})

const BROWSER_ARGS = ['--no-sandbox', '--disable-dev-shm-usage']

async function projektCss(): Promise<string> {
  const verlangen = createRequire(import.meta.url)
  const postcss = verlangen('postcss') as (plugins: unknown[]) => {
    process: (css: string, opts: { from: string }) => Promise<{ css: string }>
  }
  const nesting = verlangen('tailwindcss/nesting') as () => unknown
  const tailwindcss = verlangen('tailwindcss') as (config: unknown) => unknown
  const autoprefixer = verlangen('autoprefixer') as () => unknown
  const from = join(process.cwd(), 'styles/globals.css')
  const config = verlangen(join(process.cwd(), 'tailwind.config.js')) as unknown
  const ergebnis = await postcss([nesting(), tailwindcss(config), autoprefixer()]).process(readFileSync(from, 'utf8'), { from })
  return `${ergebnis.css.replaceAll('</style', '<\\/style')}\n${readFileSync('components/trips/reiseplan/etappen.css', 'utf8')}`
}

async function bundeln(): Promise<string> {
  const gebaut = await esbuild.build({
    absWorkingDir: process.cwd(),
    entryPoints: ['lib/trips/rp02-p2/harness.tsx'],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    outfile: join(mkdtempSync(join(tmpdir(), 'rp02-p2-')), 'harness.js'),
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: 'var __name=(target)=>target;globalThis.process=globalThis.process||{env:{NODE_ENV:"production"}};globalThis.global=globalThis;' },
    plugins: [atlasServerActions,
      {
        name: 'rp02-p2-shims',
        setup(build) {
          build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'rp02-leer' }))
          build.onResolve({ filter: /^next\// }, (args) => ({ path: args.path, namespace: 'rp02-leer' }))
          build.onResolve({ filter: /^@\// }, (args) => build.resolve(join(process.cwd(), args.path.slice(2)), {
            resolveDir: process.cwd(),
            kind: args.kind,
          }))
          build.onLoad({ filter: /.*/, namespace: 'rp02-leer' }, () => ({
            contents: 'export default function(){return null};export const useRouter=()=>({push(){},replace(){}});export const usePathname=()=>"/";export const useSearchParams=()=>new URLSearchParams();',
            loader: 'js',
          }))
        },
      },
    ],
  })
  const js = gebaut.outputFiles[0]?.text
  if (!js) throw new Error('RP-02-P2 harness bundle was empty')
  return js
}

function html(css: string, js: string) {
  return `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`
}

async function chromiumStarten() {
  try {
    return await chromium.launch({ headless: true, args: BROWSER_ARGS })
  } catch (fehler) {
    const meldung = fehler instanceof Error ? fehler.message : String(fehler)
    if (!meldung.includes("Executable doesn't exist")) throw fehler
    return chromium.launch({ headless: true, channel: 'chrome', args: BROWSER_ARGS })
  }
}

async function overflowFrei(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)
}

describe('RP-02-P2 Tagesnavigation', { timeout: 240_000 }, () => {
  let browser: Browser
  let server: Server
  let origin: string
  let dokument = ''

  before(async () => {
    const css = await projektCss()
    const js = await bundeln()
    dokument = html(css, js)
    server = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      res.end(dokument)
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    browser = await chromiumStarten()
  })

  after(async () => {
    await browser?.close()
    if (server) await new Promise<void>((resolve, reject) => server.close((fehler) => (fehler ? reject(fehler) : resolve())))
  })

  async function oeffnen(motor: Browser, width: number, height: number, suche = '') {
    const page = await motor.newPage({ viewport: { width, height } })
    const netz: string[] = []
    page.on('request', (request) => {
      if (request.resourceType() === 'fetch' || request.resourceType() === 'xhr') netz.push(request.url())
    })
    await page.goto(`${origin}/${suche}`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-plan-tag-streifen]')
    return { page, netz }
  }

  test('Route zeigt alle acht Tage, Vorschau, Rest und leere Tage', async () => {
    const { page, netz } = await oeffnen(browser, 1440, 900)
    try {
      assert.equal(await page.locator('[data-rp02-route-tage] [data-timeline-tag]').count(), 8)
      assert.equal(await page.locator('[data-in-deiner-reise]').count(), 1)
      assert.match(await page.locator('[data-in-deiner-reise]').innerText(), /In deiner Reise/)
      assert.equal(await page.locator('[data-timeline-tag="rp02-day-2"] [data-plan-tag-frei]').innerText(), 'Noch frei')
      assert.equal(await page.locator('[data-timeline-tag="rp02-day-5"] [data-plan-tag-stopp]').count(), 3)
      assert.equal(await page.locator('[data-timeline-tag="rp02-day-5"] [data-plan-tag-weitere]').innerText(), '2 weitere')
      assert.equal(await page.locator('[data-timeline-tag="rp02-day-1"]').getAttribute('data-plan-tag-leer'), null)
      assert.match(await page.locator('[data-timeline-tag="rp02-day-1"]').innerText(), /ZRH–MXP/)
      assert.equal(await overflowFrei(page), true)
      assert.deepEqual(netz, [])
    } finally {
      await page.close()
    }
  })

  test('Chip öffnet den kanonischen Tag, Aufenthalt bleibt auf seinen Tagen', async () => {
    const { page } = await oeffnen(browser, 390, 844)
    try {
      await page.locator('[data-timeline-tag="rp02-day-5"]').click()
      await page.waitForSelector('[data-timeline-tag="rp02-day-5"][aria-current="date"]')
      assert.equal(await page.locator('[data-plan-tag-streifen]').count(), 1)
      const aufenthaltstage = await page.locator('[data-plan-tag-streifen] [data-timeline-tag]').evaluateAll((knoten) => knoten.map((el) => el.getAttribute('data-timeline-tag')))
      assert.deepEqual(aufenthaltstage, ['rp02-day-3', 'rp02-day-4', 'rp02-day-5'])
      assert.equal(await page.locator('[data-plan-ueberblick]').count(), 1)
      await page.locator('[data-timeline-tag="rp02-day-5"]').focus()
      assert.equal(await page.locator('[data-timeline-tag="rp02-day-5"]').evaluate((el) => el === document.activeElement), true)
      await page.keyboard.press('Enter')
      assert.equal(await page.locator('[data-timeline-tag="rp02-day-5"][aria-current="date"]').count(), 1)
    } finally {
      await page.close()
    }
  })

  test('Tastatur, Touchhöhe und Streifen-Scroll bleiben bedienbar', async () => {
    const { page } = await oeffnen(browser, 320, 568, '?schrift=32')
    try {
      const chip = page.locator('[data-timeline-tag="rp02-day-1"]')
      const box = await chip.boundingBox()
      assert.ok(box && box.height >= 44 && box.width >= 44)
      await chip.focus()
      await page.keyboard.press('Tab')
      const fokus = await page.evaluate(() => document.activeElement?.getAttribute('data-timeline-tag'))
      assert.equal(fokus, 'rp02-day-2')
      await page.locator('[data-timeline-tag="rp02-day-8"]').scrollIntoViewIfNeeded()
      const streifen = page.locator('[data-plan-tag-streifen]')
      assert.equal(await streifen.evaluate((el) => el.scrollWidth > el.clientWidth), true)
      assert.equal(await overflowFrei(page), true)
      const sichtbar = await page.locator('[data-timeline-tag="rp02-day-5"] [data-plan-tag-stopp]').evaluateAll((knoten) => knoten.filter((el) => (el as HTMLElement).offsetParent !== null).length)
      assert.equal(sichtbar, 1)
      assert.equal(await page.locator('[data-timeline-tag="rp02-day-5"] [data-plan-tag-weitere-schmal]').innerText(), '4 weitere')
      await page.locator('[data-timeline-tag="rp02-day-2"]').focus()
      await page.keyboard.press('Enter')
      await page.waitForSelector('[data-timeline-tag="rp02-day-2"][aria-current="date"]')
      assert.equal(await page.locator('[data-timeline-tag="rp02-day-2"][aria-current="date"]').count(), 1)
    } finally {
      await page.close()
    }
  })

  test('Touch-Tap in einem Touch-Kontext öffnet den kanonischen Tag', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
    const page = await context.newPage()
    try {
      await page.goto(`${origin}/`, { waitUntil: 'networkidle' })
      await page.waitForSelector('[data-rp02-route-tage] [data-timeline-tag]')
      assert.equal(await page.evaluate(() => navigator.maxTouchPoints > 0), true)
      await page.locator('[data-rp02-route-tage] [data-timeline-tag="rp02-day-5"]').tap()
      await page.waitForSelector('[data-timeline-tag="rp02-day-5"][aria-current="date"]')
      assert.equal(await page.locator('[data-timeline-tag="rp02-day-5"][aria-current="date"]').count(), 1)
      assert.equal(await page.locator('[data-plan-tag-streifen] [data-timeline-tag]').count(), 3)
      assert.equal(await overflowFrei(page), true)
    } finally {
      await context.close()
    }
  })

  test('ungültige Chronologie behält den Fallback ohne erfundene Vorschau', async () => {
    const { page } = await oeffnen(browser, 390, 844, '?chronologie=ungueltig')
    try {
      assert.equal(await page.locator('[data-rp02-vorschau="fallback"]').count(), 1)
      assert.equal(await page.locator('[data-plan-tag-frei]').count(), 0)
      assert.equal(await page.locator('[data-plan-chronologie-hinweis]').count(), 1)
    } finally {
      await page.close()
    }
  })

  test('Restanzahl folgt der sichtbaren Vorschau bei 0, 1, 2, 3 und 5 Einträgen', async () => {
    const breit = await oeffnen(browser, 1440, 900, '?rest=1')
    try {
      assert.equal(await breit.page.locator('[data-timeline-tag="rp02-day-7"] [data-plan-tag-frei]').innerText(), 'Noch frei')
      assert.equal(await breit.page.locator('[data-timeline-tag="rp02-day-1"] [data-plan-tag-stopp]').count(), 1)
      assert.equal(await breit.page.locator('[data-timeline-tag="rp02-day-1"] [data-plan-tag-weitere]').count(), 0)
      assert.equal(await breit.page.locator('[data-timeline-tag="rp02-day-2"] [data-plan-tag-stopp]').count(), 2)
      assert.equal(await breit.page.locator('[data-timeline-tag="rp02-day-2"] [data-plan-tag-weitere]').count(), 0)
      assert.equal(await breit.page.locator('[data-timeline-tag="rp02-day-4"] [data-plan-tag-stopp]').count(), 3)
      assert.equal(await breit.page.locator('[data-timeline-tag="rp02-day-4"] [data-plan-tag-weitere]').count(), 0)
      assert.equal(await breit.page.locator('[data-timeline-tag="rp02-day-5"] [data-plan-tag-weitere]').innerText(), '2 weitere')
    } finally {
      await breit.page.close()
    }
    const schmal = await oeffnen(browser, 320, 568, '?rest=1')
    try {
      assert.equal(await schmal.page.locator('[data-timeline-tag="rp02-day-7"] [data-plan-tag-frei]').innerText(), 'Noch frei')
      const sichtbar = async (id: string) => schmal.page.locator(`[data-timeline-tag="${id}"] [data-plan-tag-stopp]`).evaluateAll((knoten) => knoten.filter((el) => (el as HTMLElement).offsetParent !== null).length)
      assert.equal(await sichtbar('rp02-day-1'), 1)
      assert.equal(await schmal.page.locator('[data-timeline-tag="rp02-day-1"] [data-plan-tag-weitere-schmal]').count(), 0)
      assert.equal(await sichtbar('rp02-day-2'), 1)
      assert.equal(await schmal.page.locator('[data-timeline-tag="rp02-day-2"] [data-plan-tag-weitere-schmal]').innerText(), '1 weiterer')
      assert.equal(await sichtbar('rp02-day-4'), 1)
      assert.equal(await schmal.page.locator('[data-timeline-tag="rp02-day-4"] [data-plan-tag-weitere-schmal]').innerText(), '2 weitere')
      assert.equal(await sichtbar('rp02-day-5'), 1)
      assert.equal(await schmal.page.locator('[data-timeline-tag="rp02-day-5"] [data-plan-tag-weitere-schmal]').innerText(), '4 weitere')
    } finally {
      await schmal.page.close()
    }
  })

  test('WebKit zeigt dieselbe Routevorschau bei 390 px und dunklem Thema', async (t) => {
    if (process.env.RP02_P2_WEBKIT !== '1') {
      t.skip('NOT_RUN_IN_CI: WebKit nur mit RP02_P2_WEBKIT=1. Pflicht-CI bleibt Chromium. Vollmatrix: scripts/workspace-rp02-p2/abnahme.mjs.')
      return
    }
    const motor = await webkit.launch({ headless: true })
    try {
      const { page } = await oeffnen(motor, 390, 844, '?thema=dark')
      try {
        assert.equal(await page.locator('[data-workspace-theme="dark"]').count() > 0, true)
        assert.equal(await page.locator('[data-rp02-route-tage] [data-timeline-tag]').count(), 8)
        assert.equal(await page.locator('[data-timeline-tag="rp02-day-4"] [data-plan-tag-frei]').innerText(), 'Noch frei')
        await page.locator('[data-timeline-tag="rp02-day-3"]').click()
        await page.waitForSelector('[data-timeline-tag="rp02-day-3"][aria-current="date"]')
        assert.equal(await overflowFrei(page), true)
      } finally {
        await page.close()
      }
    } finally {
      await motor.close()
    }
  })
})
