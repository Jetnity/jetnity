import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer, type Server } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import type { AddressInfo } from 'node:net'

import * as esbuild from 'esbuild'
import { chromium, webkit, type Browser, type Page } from 'playwright'

import { mountAiraloP1Harness } from '@/lib/trips/airalo-p1/harness'
import { mountAiraloP1OrganisierenHarness } from '@/lib/trips/airalo-p1/organisieren-harness'

test('der AIRALO-P1-Harness bleibt der esbuild-Einstieg', () => {
  assert.equal(typeof mountAiraloP1Harness, 'function')
  assert.equal(typeof mountAiraloP1OrganisierenHarness, 'function')
})

const BROWSER_ARGS = ['--no-sandbox', '--disable-dev-shm-usage']
const BREITEN = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 375, height: 812 },
] as const
const THEMEN = ['light', 'dark'] as const
const ARTIFACTS = existsSync('/opt/cursor/artifacts')
  ? '/opt/cursor/artifacts/airalo-p1'
  : join(tmpdir(), 'airalo-p1')

function browserFehlt(fehler: unknown) {
  const meldung = fehler instanceof Error ? fehler.message : String(fehler)
  return meldung.includes("Executable doesn't exist")
}

function istCiKontext() {
  return process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true'
}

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
  return [
    ergebnis.css.replaceAll('</style', '<\\/style'),
    readFileSync('styles/white-mint.css', 'utf8'),
    readFileSync('components/trips/organisieren/organisieren.css', 'utf8'),
    readFileSync('components/trips/organisieren/esim/esim.css', 'utf8'),
    readFileSync('components/trips/organisieren/hotelsuche.css', 'utf8'),
    readFileSync('components/trips/organisieren/fluege/flugsuche.css', 'utf8'),
    readFileSync('components/trips/organisieren/suchleiste/suchleiste.css', 'utf8'),
    readFileSync('styles/white-mint.css', 'utf8'),
  ].join('\n')
}

async function bundeln(): Promise<string> {
  const gebaut = await esbuild.build({
    absWorkingDir: process.cwd(),
    entryPoints: ['lib/trips/airalo-p1/harness.tsx'],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    outfile: join(mkdtempSync(join(tmpdir(), 'airalo-p1-')), 'harness.js'),
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: 'var __name=(target)=>target;globalThis.process=globalThis.process||{env:{NODE_ENV:"production"}};globalThis.global=globalThis;' },
    plugins: [{
      name: 'airalo-p1-alias',
      setup(build) {
        build.onResolve({ filter: /^@\// }, (args) => build.resolve(join(process.cwd(), args.path.slice(2)), {
          resolveDir: process.cwd(),
          kind: args.kind,
        }))
      },
    }],
  })
  const js = gebaut.outputFiles[0]?.text
  if (!js) throw new Error('AIRALO-P1 harness bundle was empty')
  return js
}

async function organisierenBundeln(): Promise<string> {
  const gebaut = await esbuild.build({
    absWorkingDir: process.cwd(),
    entryPoints: ['lib/trips/airalo-p1/organisieren-harness.tsx'],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    outfile: join(mkdtempSync(join(tmpdir(), 'airalo-p1-org-')), 'harness.js'),
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: 'var __name=(target)=>target;globalThis.process=globalThis.process||{env:{NODE_ENV:"production"}};globalThis.global=globalThis;' },
    plugins: [{
      name: 'airalo-p1-org-shims',
      setup(build) {
        build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'empty', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^node:crypto$/ }, () => ({ path: 'crypto', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^node:/ }, () => ({ path: 'node', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^next\/dynamic$/ }, () => ({ path: 'dynamic', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^next\// }, () => ({ path: 'next', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /\.css$/ }, (args) => ({ path: args.path, namespace: 'airalo-css' }))
        build.onResolve({ filter: /^@\// }, (args) => build.resolve(join(process.cwd(), args.path.slice(2)), { resolveDir: process.cwd(), kind: args.kind }))
        build.onLoad({ filter: /.*/, namespace: 'airalo-css' }, () => ({ contents: 'export default {}', loader: 'js' }))
        build.onLoad({ filter: /.*/, namespace: 'airalo-leer' }, (args) => {
          const stubModules: Record<string, string> = {
            dynamic: 'export default function dynamic(){return function Dynamisch(){return null}}',
            link: 'import { createElement } from "react"; export default function Link(props){ return createElement("a", { href: props.href || "#", className: props.className, "aria-label": props["aria-label"], "aria-current": props["aria-current"], onClick: props.onClick }, props.children) }',
            crypto: 'const hash=()=>({update(){return this},digest(){return ""}});export const createHmac=()=>hash();export const createHash=()=>hash();export const timingSafeEqual=()=>false;export const randomUUID=()=>"00000000-0000-4000-8000-000000000000";export default {}',
            next: 'export const cookies=()=>({get(){return undefined}});export const revalidatePath=()=>{};export const redirect=()=>{};export const permanentRedirect=()=>{};export const notFound=()=>{};export const useRouter=()=>({push(){},replace(){},back(){},refresh(){},prefetch(){}});export const usePathname=()=>"/reisen/trip-airalo-p1-synth";export const useParams=()=>({tripId:"trip-airalo-p1-synth"});export const useSearchParams=()=>new URLSearchParams(typeof location==="undefined"?"":location.search);export default function NextLeer(){return null}',
            node: 'export default {}',
            empty: 'export default {}',
          }
          return { contents: stubModules[args.path] ?? 'export default {}', loader: 'js', resolveDir: process.cwd() }
        })
      },
    }],
  })
  const js = gebaut.outputFiles[0]?.text
  if (!js) throw new Error('AIRALO-P1 Organisieren-Harness ist leer')
  return js
}

function html(css: string, js: string) {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`
}

async function chromiumStarten() {
  try {
    return await chromium.launch({ headless: true, args: BROWSER_ARGS })
  } catch (fehler) {
    if (!browserFehlt(fehler)) throw fehler
    if (!istCiKontext()) {
      throw new Error('Lokaler Vollabnahmelauf: Chromium fehlt.')
    }
    return chromium.launch({ headless: true, channel: 'chrome', args: BROWSER_ARGS })
  }
}

async function webkitStarten(): Promise<Browser> {
  try {
    return await webkit.launch({ headless: true })
  } catch (fehler) {
    if (!browserFehlt(fehler)) throw fehler
    if (!istCiKontext()) {
      throw new Error('Lokaler Vollabnahmelauf: WebKit fehlt.')
    }
    throw fehler
  }
}

function fremdesNetz(url: string): boolean {
  return /airalo\.com|travelpayouts\.com|tp\.media/i.test(url)
}

async function kontrast(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => {
    const farbe = (wert: string) => {
      const m = wert.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] as const : [0, 0, 0] as const
    }
    const lin = (kanal: number) => {
      const x = kanal / 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    }
    const lum = (rgb: readonly [number, number, number]) => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2])
    const stil = getComputedStyle(el)
    let hinter = el.parentElement
    let hintergrund = stil.backgroundColor
    while (hinter && (hintergrund === 'rgba(0, 0, 0, 0)' || hintergrund === 'transparent')) {
      hintergrund = getComputedStyle(hinter).backgroundColor
      hinter = hinter.parentElement
    }
    const l1 = lum(farbe(stil.color))
    const l2 = lum(farbe(hintergrund))
    const hell = Math.max(l1, l2)
    const dunkel = Math.min(l1, l2)
    return (hell + 0.05) / (dunkel + 0.05)
  })
}

describe('AIRALO-P1 isolierter Harness', { timeout: 360_000 }, () => {
  let chromiumBrowser: Browser
  let webkitBrowser: Browser | null = null
  let server: Server
  let origin: string
  let dokument = ''

  before(async () => {
    mkdirSync(ARTIFACTS, { recursive: true })
    dokument = html(await projektCss(), await bundeln())
    server = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      res.end(dokument)
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    chromiumBrowser = await chromiumStarten()
    try {
      webkitBrowser = await webkitStarten()
    } catch (fehler) {
      if (!(istCiKontext() && browserFehlt(fehler))) throw fehler
      webkitBrowser = null
    }
  })

  after(async () => {
    await chromiumBrowser?.close()
    await webkitBrowser?.close()
    if (server) await new Promise<void>((resolve, reject) => server.close((fehler) => (fehler ? reject(fehler) : resolve())))
  })

  async function oeffnen(motor: Browser, width: number, height: number, suche = '') {
    const page = await motor.newPage({ viewport: { width, height } })
    const netz: string[] = []
    page.on('request', (request) => {
      if (fremdesNetz(request.url())) netz.push(request.url())
    })
    await page.goto(`${origin}/${suche}`, { waitUntil: 'networkidle' })
    return { page, netz }
  }

  for (const [name, motorLesen] of [['chromium', () => chromiumBrowser], ['webkit', () => webkitBrowser]] as const) {
    for (const breite of BREITEN) {
      for (const thema of THEMEN) {
        test(`${name} ${breite.width}px ${thema}: Tariffläche, Kontrast, Fokus, kein Überlauf`, async (t) => {
          const motor = motorLesen()
          if (!motor) {
            if (!istCiKontext()) throw new Error('Lokaler Vollabnahmelauf: WebKit fehlt.')
            t.skip('NOT_RUN_IN_CI: Playwright-WebKit fehlt auf diesem Runner. Lokale Exact-Head-Matrix bleibt Chromium und WebKit.')
            return
          }
          const { page, netz } = await oeffnen(motor, breite.width, breite.height, `?thema=${thema}`)
          try {
            await page.waitForSelector('[data-airalo-p1]')
            assert.equal(await page.locator('#airalo-p1-titel').innerText(), 'Internet unterwegs')
            assert.equal(await page.locator('[data-airalo-p1-angebot]').count() > 0, true)
            assert.match(await page.locator('[data-airalo-p1-preis]').first().innerText(), /USD|EUR/)
            assert.equal((await page.locator('[data-airalo-p1-preis]').first().innerText()).includes('CHF'), false)
            assert.equal(await page.locator('[data-airalo-p1-hinweis]').first().innerText(), 'Kauf und Aktivierung bei Airalo. Jetnity kann eine Provision erhalten.')
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true)
            assert.equal(await kontrast(page, '#airalo-p1-titel') >= 4.5, true)
            assert.equal(await kontrast(page, '[data-airalo-p1-hinweis]') >= 4.5, true)
            await page.locator('[data-airalo-p1-kauf]').first().focus()
            assert.equal(await page.locator('[data-airalo-p1-kauf]').first().evaluate((el) => el === document.activeElement), true)
            await page.keyboard.press('Tab')
            await page.keyboard.press('Shift+Tab')
            assert.equal(await page.locator('[data-airalo-p1-kauf]').first().evaluate((el) => el === document.activeElement), true)
            const kasten = await page.locator('[data-airalo-p1-kauf]').first().boundingBox()
            assert.ok(kasten && kasten.height >= 44)
            assert.deepEqual(netz, [])
            if (breite.width === 1440 || breite.width === 390) {
              await page.screenshot({ path: `${ARTIFACTS}/${name}-${breite.width}-${thema}.png`, fullPage: true })
            }
          } finally {
            await page.close()
          }
        })
      }
    }
  }

  test('Produktmodus bleibt unsichtbar, auch bei manipuliertem Aktivierungsversuch', async () => {
    const { page, netz } = await oeffnen(chromiumBrowser, 390, 844, '?modus=produkt&aktivieren=1&airalo=1&flag=true')
    try {
      await page.waitForSelector('[data-airalo-p1-produkt]')
      assert.equal(await page.locator('[data-airalo-p1]').count(), 0)
      assert.equal(await page.locator('[data-airalo-p1-kauf]').count(), 0)
      assert.equal(await page.getByText('Internet unterwegs').count(), 0)
      assert.equal(await page.getByText('Bei Airalo kaufen').count(), 0)
      await page.screenshot({ path: `${ARTIFACTS}/produkt-deaktiviert-390.png`, fullPage: true })
      assert.deepEqual(netz, [])
    } finally {
      await page.close()
    }
  })

  test('Mehrländerreise braucht eine lokale Länderwahl; Duplikate erscheinen einmal', async () => {
    const { page } = await oeffnen(chromiumBrowser, 768, 1024, '?fall=mehr')
    try {
      await page.waitForSelector('[data-airalo-p1-land="JP"]')
      assert.equal(await page.locator('[data-airalo-p1-land]').count(), 2)
      assert.equal(await page.locator('[data-airalo-p1-angebot]').count(), 0)
      await page.locator('[data-airalo-p1-land="JP"]').focus()
      await page.keyboard.press('Enter')
      await page.waitForSelector('[data-airalo-p1-angebot="synth-jp-3gb-7"]')
      await page.locator('[data-airalo-p1-land="TH"]').focus()
      await page.keyboard.press('Space')
      await page.waitForSelector('[data-airalo-p1-angebot="synth-th-5gb-30"]')
      assert.equal(await page.locator('[data-airalo-p1-angebot="synth-jp-3gb-7"]').count(), 0)
    } finally {
      await page.close()
    }
    const fehlend = await oeffnen(chromiumBrowser, 390, 844, '?fall=fehlend')
    try {
      await fehlend.page.waitForSelector('[data-airalo-p1-ohne-land]')
      assert.equal(await fehlend.page.locator('[data-airalo-p1-angebot]').count(), 0)
    } finally {
      await fehlend.page.close()
    }
  })

  test('Kauf-CTA navigiert nur synthetisch bei erteilter Einwilligung', async () => {
    const { page, netz } = await oeffnen(chromiumBrowser, 390, 844, '?einwilligung=erteilt')
    try {
      await page.waitForSelector('[data-airalo-p1-kauf]')
      await page.locator('[data-airalo-p1-kauf]').first().focus()
      await page.keyboard.press('Enter')
      await page.waitForSelector('[data-airalo-p1-navigation="https://airalo-p1.invalid/synthetisch/angebot-jp-1"]')
      assert.equal(page.url().startsWith(origin), true)
      assert.deepEqual(netz, [])
    } finally {
      await page.close()
    }
  })

  for (const einwilligung of ['fehlend', 'verweigert', 'unbekannt', 'widerrufen'] as const) {
    test(`Einwilligung ${einwilligung} verhindert die Weiterleitung`, async () => {
      const { page, netz } = await oeffnen(chromiumBrowser, 375, 812, `?einwilligung=${einwilligung}`)
      try {
        await page.waitForSelector('[data-airalo-p1-kauf]')
        await page.locator('[data-airalo-p1-kauf]').first().focus()
        await page.keyboard.press('Space')
        await page.waitForSelector('[data-airalo-p1-blockiert="EINWILLIGUNG"]')
        assert.equal(await page.locator('[data-airalo-p1]').getAttribute('data-airalo-p1-navigation'), '')
        assert.match(await page.locator('[data-airalo-p1-sperre]').innerText(), /Kauf nicht möglich/)
        await page.screenshot({ path: `${ARTIFACTS}/kauf-gesperrt-${einwilligung}.png`, fullPage: true })
        assert.deepEqual(netz, [])
      } finally {
        await page.close()
      }
    })
  }

  test('ungültige Fixtures erscheinen nicht als Tarif', async () => {
    const { page } = await oeffnen(chromiumBrowser, 1440, 900, '?ungueltig=1')
    try {
      await page.waitForSelector('[data-airalo-p1-angebot]')
      assert.equal(await page.locator('[data-airalo-p1-angebot="ohne-pflicht"]').count(), 0)
      assert.equal(await page.locator('[data-airalo-p1-angebot="erfundenes-land"]').count(), 0)
    } finally {
      await page.close()
    }
  })
})

describe('AIRALO-P1 eingebundenes Organisieren', { timeout: 240_000 }, () => {
  let browser: Browser
  let server: Server
  let origin: string
  let dokument = ''

  before(async () => {
    mkdirSync(ARTIFACTS, { recursive: true })
    dokument = html(await projektCss(), await organisierenBundeln())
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

  async function oeffnen(suche = '') {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    const netz: string[] = []
    const alle: string[] = []
    page.on('request', (request) => {
      alle.push(request.url())
      if (fremdesNetz(request.url())) netz.push(request.url())
    })
    await page.addInitScript(() => {
      window.localStorage.setItem('airalo-p1', 'an')
      ;(window as Window & { AIRALO_P1?: unknown }).AIRALO_P1 = true
    })
    await page.goto(`${origin}/${suche}`, { waitUntil: 'networkidle' })
    return { page, netz, alle }
  }

  test('fünf Tabs bleiben erreichbar und die eSIM-Fläche bleibt unsichtbar', async () => {
    const { page, netz, alle } = await oeffnen('?aktivieren=1&airalo=1&flag=1&speicher=1')
    try {
      await page.waitForSelector('[data-workspace-organisieren]')
      for (const name of ['Flüge', 'Unterkunft', 'Aktivitäten', 'Mietwagen', 'Verbindungen']) {
        const tab = page.getByRole('tab', { name })
        await tab.focus()
        await page.keyboard.press('Enter')
        assert.equal(await tab.getAttribute('aria-selected'), 'true', name)
      }
      assert.equal(await page.locator('[data-airalo-p1]').count(), 0)
      assert.equal(await page.locator('[data-airalo-p1-kauf]').count(), 0)
      assert.equal(await page.getByText('Internet unterwegs').count(), 0)
      assert.equal(await page.getByText('Bei Airalo kaufen').count(), 0)
      await page.screenshot({ path: `${ARTIFACTS}/organisieren-produkt-deaktiviert-390.png`, fullPage: true })
      assert.deepEqual(netz, [])
      assert.equal(alle.some((url) => fremdesNetz(url)), false)
    } finally {
      await page.close()
    }
  })
})
