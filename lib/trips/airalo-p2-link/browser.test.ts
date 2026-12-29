import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer, type Server } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import type { AddressInfo } from 'node:net'

import { renderToStaticMarkup } from 'react-dom/server'
import Seite from '@/app/airalo-feed-preview/page'
import { einmalig } from '@/scripts/airalo-p2-link/operator'
import { AIRALO_P2_SNAPSHOT_ORDNER, AIRALO_P2_SNAPSHOT_PFAD } from '@/lib/providers/airalo-link/quelle'
import { AIRALO_P2_SYNTHETISCHES_XML } from './fixture'
import * as esbuild from 'esbuild'
import { chromium, webkit, type Browser } from 'playwright'

import { mountAiraloP2Harness } from '@/lib/trips/airalo-p2-link/harness'
import { mountAiraloP2OrganisierenHarness } from '@/lib/trips/airalo-p2-link/organisieren-harness'
import { mountAiraloP2PreviewHarness } from '@/lib/trips/airalo-p2-link/preview-harness'

test('die AIRALO-P2-Harnesses bleiben der esbuild-Einstieg', () => {
  assert.equal(typeof mountAiraloP2Harness, 'function')
  assert.equal(typeof mountAiraloP2OrganisierenHarness, 'function')
  assert.equal(typeof mountAiraloP2PreviewHarness, 'function')
})

const BROWSER_ARGS = ['--no-sandbox', '--disable-dev-shm-usage']
const BREITEN = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 375, height: 812 },
] as const
const THEMEN = ['light', 'dark'] as const
const ARTIFACTS = existsSync('/opt/cursor/artifacts')
  ? '/opt/cursor/artifacts/airalo-p2-link'
  : join(tmpdir(), 'airalo-p2-link')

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
    readFileSync('components/trips/organisieren/esim-link/esim-link.css', 'utf8'),
    readFileSync('components/trips/organisieren/esim/esim.css', 'utf8'),
    readFileSync('components/trips/organisieren/hotelsuche.css', 'utf8'),
    readFileSync('components/trips/organisieren/fluege/flugsuche.css', 'utf8'),
    readFileSync('components/trips/organisieren/suchleiste/suchleiste.css', 'utf8'),
  ].join('\n')
}

async function bundeln(einstieg: string): Promise<string> {
  const gebaut = await esbuild.build({
    absWorkingDir: process.cwd(),
    entryPoints: [einstieg],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    outfile: join(mkdtempSync(join(tmpdir(), 'airalo-p2-')), 'harness.js'),
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: 'var __name=(target)=>target;globalThis.process=globalThis.process||{env:{NODE_ENV:"production"}};globalThis.global=globalThis;' },
    plugins: [{
      name: 'airalo-p2-alias',
      setup(build) {
        build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'empty', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^node:crypto$/ }, () => ({ path: 'crypto', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^node:/ }, () => ({ path: 'node', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^next\/dynamic$/ }, () => ({ path: 'dynamic', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /^next\// }, () => ({ path: 'next', namespace: 'airalo-leer' }))
        build.onResolve({ filter: /\.css$/ }, (args) => ({ path: args.path, namespace: 'airalo-css' }))
        build.onResolve({ filter: /^@\// }, (args) => build.resolve(join(process.cwd(), args.path.slice(2)), {
          resolveDir: process.cwd(),
          kind: args.kind,
        }))
        build.onLoad({ filter: /.*/, namespace: 'airalo-css' }, () => ({ contents: 'export default {}', loader: 'js' }))
        build.onLoad({ filter: /.*/, namespace: 'airalo-leer' }, (args) => {
          const stubModules: Record<string, string> = {
            dynamic: 'export default function dynamic(){return function Dynamisch(){return null}}',
            link: 'import { createElement } from "react"; export default function Link(props){ return createElement("a", { href: props.href || "#", className: props.className, "aria-label": props["aria-label"], "aria-current": props["aria-current"], onClick: props.onClick }, props.children) }',
            crypto: 'const hash=()=>({update(){return this},digest(){return ""}});export const createHmac=()=>hash();export const createHash=()=>hash();export const timingSafeEqual=()=>false;export const randomUUID=()=>"00000000-0000-4000-8000-000000000000";export default {}',
            next: 'export const cookies=()=>({get(){return undefined}});export const revalidatePath=()=>{};export const redirect=()=>{};export const permanentRedirect=()=>{};export const notFound=()=>{};export const useRouter=()=>({push(){},replace(){},back(){},refresh(){},prefetch(){}});export const usePathname=()=>"/reisen/trip-airalo-p2-synth";export const useParams=()=>({tripId:"trip-airalo-p2-synth"});export const useSearchParams=()=>new URLSearchParams(typeof location==="undefined"?"":location.search);export default function NextLeer(){return null}',
            node: 'export default {}',
            empty: 'export default {}',
          }
          return { contents: stubModules[args.path] ?? 'export default {}', loader: 'js', resolveDir: process.cwd() }
        })
      },
    }],
  })
  const js = gebaut.outputFiles[0]?.text
  if (!js) throw new Error(`AIRALO-P2 harness bundle was empty: ${einstieg}`)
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
    if (!istCiKontext()) throw new Error('Lokaler Vollabnahmelauf: Chromium fehlt.')
    return chromium.launch({ headless: true, channel: 'chrome', args: BROWSER_ARGS })
  }
}

async function webkitStarten(): Promise<Browser> {
  try {
    return await webkit.launch({ headless: true })
  } catch (fehler) {
    if (!browserFehlt(fehler)) throw fehler
    if (!istCiKontext()) throw new Error('Lokaler Vollabnahmelauf: WebKit fehlt.')
    throw fehler
  }
}

function fremdesNetz(url: string): boolean {
  return /airalo\.com|travelpayouts\.com|tp\.media|pxf\.io/i.test(url)
}

describe('AIRALO-P2 isolierter Harness', { timeout: 480_000, concurrency: 1 }, () => {
  let chromiumBrowser: Browser
  let webkitBrowser: Browser | null = null
  let server: Server
  let origin: string
  let linkDokument = ''
  let previewDokument = ''
  let snapshotDokument = ''
  let organisierenDokument = ''

  before(async () => {
    mkdirSync(ARTIFACTS, { recursive: true })
    const css = await projektCss()
    linkDokument = html(css, await bundeln('lib/trips/airalo-p2-link/harness.tsx'))
    previewDokument = html(css, await bundeln('lib/trips/airalo-p2-link/preview-harness.tsx'))
    organisierenDokument = html(css, await bundeln('lib/trips/airalo-p2-link/organisieren-harness.tsx'))
    const pfad = AIRALO_P2_SNAPSHOT_PFAD
    mkdirSync(AIRALO_P2_SNAPSHOT_ORDNER, { recursive: true, mode: 0o700 })
    try { unlinkSync(pfad) } catch { /* erster Lauf ohne bestehende Datei */ }
    const umgebung = { VERCEL_ENV: 'preview', AIRALO_P2_PREVIEW: '1', AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso' }
    await einmalig(pfad, {
      umgebung: { ...umgebung, AIRALO_P2_FEED_URL: 'https://www.airalo.com/synthetic' },
      jetzt: () => new Date('2026-12-29T12:00:00Z'),
      fetchImpl: async () => new Response(AIRALO_P2_SYNTHETISCHES_XML.replace('11.50', '72.45')),
    })
    const env = process.env
    try {
      process.env = { ...env, ...umgebung, NODE_ENV: 'test', AIRALO_P2_SNAPSHOT: pfad }
      snapshotDokument = html(css, '').replace('<div id="root"></div>', renderToStaticMarkup(await Seite()))
    } finally {
      process.env = env
    }
    server = createServer((req, res) => {
      const url = req.url ?? '/'
      const dokument = url === '/snapshot' ? snapshotDokument : url.startsWith('/preview') ? previewDokument : url.startsWith('/organisieren') ? organisierenDokument : linkDokument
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

  async function oeffnen(motor: Browser, width: number, height: number, pfad: string) {
    const page = await motor.newPage({ viewport: { width, height } })
    const netz: string[] = []
    page.on('request', (request) => {
      if (fremdesNetz(request.url())) netz.push(request.url())
    })
    await page.goto(`${origin}${pfad}`, { waitUntil: 'networkidle' })
    return { page, netz }
  }

  for (const [name, motorLesen] of [['chromium', () => chromiumBrowser], ['webkit', () => webkitBrowser]] as const) {
    for (const breite of BREITEN) {
      for (const thema of THEMEN) {
        test(`${name} ${breite.width}px ${thema}: Linkfläche, Fokus, kein Überlauf`, async (t) => {
          const motor = motorLesen()
          if (!motor) {
            if (!istCiKontext()) throw new Error('Lokaler Vollabnahmelauf: WebKit fehlt.')
            t.skip('NOT_RUN_IN_CI: Playwright-WebKit fehlt auf diesem Runner. Lokale Exact-Head-Matrix bleibt Chromium und WebKit.')
            return
          }
          const { page, netz } = await oeffnen(motor, breite.width, breite.height, `/?thema=${thema}`)
          try {
            await page.waitForSelector('[data-airalo-p2]')
            assert.equal(await page.locator('#airalo-p2-titel').innerText(), 'Internet unterwegs')
            assert.equal(await page.getByText('Airalo').count() > 0, true)
            assert.equal(await page.locator('[data-airalo-p2-cta]').innerText(), 'eSIM-Angebote ansehen')
            assert.equal(await page.locator('[data-airalo-p2-hinweis]').innerText(), 'Partnerangebot · Jetnity kann eine Provision erhalten.')
            assert.equal(await page.locator('[data-airalo-p2-land="JP"]').count() > 0, true)
            const sichtbar = await page.locator('body').innerText()
            assert.equal(sichtbar.includes('USD'), false)
            assert.equal(sichtbar.includes('tp.media'), false)
            assert.equal(/\bKI\b/.test(sichtbar), false)
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true)
            await page.locator('[data-airalo-p2-cta]').focus()
            assert.equal(await page.locator('[data-airalo-p2-cta]').evaluate((el) => el === document.activeElement), true)
            const kasten = await page.locator('[data-airalo-p2-cta]').boundingBox()
            assert.ok(kasten && kasten.height >= 44)
            assert.deepEqual(netz, [])
            await page.screenshot({ path: `${ARTIFACTS}/link-${name}-${breite.width}-${thema}.png`, fullPage: true })
          } finally {
            await page.close()
          }
        })

        test(`${name} ${breite.width}px ${thema}: Feed-Preview Fixture ohne Weiterleitung`, async (t) => {
          const motor = motorLesen()
          if (!motor) {
            if (!istCiKontext()) throw new Error('Lokaler Vollabnahmelauf: WebKit fehlt.')
            t.skip('NOT_RUN_IN_CI: Playwright-WebKit fehlt auf diesem Runner. Lokale Exact-Head-Matrix bleibt Chromium und WebKit.')
            return
          }
          const { page, netz } = await oeffnen(motor, breite.width, breite.height, `/preview?thema=${thema}`)
          try {
            await page.waitForSelector('[data-airalo-p2-preview="FIXTURE"]')
            assert.equal((await page.locator('[data-airalo-p2-status]').innerText()).includes('FIXTURE'), true)
            assert.equal(await page.locator('[data-airalo-p2-frische]').innerText(), 'Aktualität nicht bestätigt')
            assert.match(await page.locator('[data-airalo-p2-preis]').first().innerText(), /USD|EUR/)
            assert.equal((await page.locator('[data-airalo-p2-preis]').first().innerText()).includes('CHF'), false)
            assert.equal(await page.locator('a[href*="airalo.com"], a[href*="tp.media"]').count(), 0)
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true)
            assert.deepEqual(netz, [])
            await page.screenshot({ path: `${ARTIFACTS}/preview-${name}-${breite.width}-${thema}.png`, fullPage: true })
            if (breite.width === 1440 || breite.width === 390) {
              await page.goto(origin + '/snapshot')
              await page.evaluate(wert => {
                document.documentElement.classList.toggle('dark', wert === 'dark')
                document.documentElement.setAttribute('data-workspace-theme', wert)
              }, thema)
              const inhalt = await page.locator('[data-airalo-p2-preview="SNAPSHOT"]').innerText()
              assert.match(inhalt, /USD 72.45/)
              assert.match(inhalt, /Ende 2026-01-31/)
              assert.doesNotMatch(inhalt, /Synthetic Mobile|11\.50/)
              assert.deepEqual(netz, [])
              assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
              await page.screenshot({ path: `${ARTIFACTS}/snapshot-${name}-${breite.width}-${thema}.png`, fullPage: true })
            }
          } finally {
            await page.close()
          }
        })
      }
    }
  }

  test('Produktmodus bleibt unsichtbar, auch bei manipuliertem Aktivierungsversuch', async () => {
    const { page, netz } = await oeffnen(chromiumBrowser, 390, 844, '/?modus=produkt&aktivieren=1&airalo=1&flag=1')
    try {
      await page.waitForSelector('[data-airalo-p2-produkt]')
      assert.equal(await page.locator('[data-airalo-p2]').count(), 0)
      assert.equal(await page.getByText('Internet unterwegs').count(), 0)
      assert.equal(await page.getByText('eSIM-Angebote ansehen').count(), 0)
      assert.deepEqual(netz, [])
      await page.screenshot({ path: `${ARTIFACTS}/produkt-deaktiviert-390.png`, fullPage: true })
    } finally {
      await page.close()
    }
  })

  test('Organisieren bleibt ohne sichtbare Airalo-Fläche und mit fünf Tabs', async () => {
    const { page, netz } = await oeffnen(chromiumBrowser, 1280, 800, '/organisieren?flag=1')
    try {
      await page.waitForSelector('[data-airalo-p2-organisieren]')
      assert.equal(await page.locator('[role="tab"]').count(), 5)
      assert.equal(await page.locator('[data-airalo-p2]').count(), 0)
      assert.equal(await page.getByText('Internet unterwegs').count(), 0)
      assert.deepEqual(netz, [])
    } finally {
      await page.close()
    }
  })

  test('fehlende Einwilligung zeigt keinen Affiliate-Hinweis und keine Navigation', async () => {
    const { page, netz } = await oeffnen(chromiumBrowser, 390, 844, '/?einwilligung=fehlend')
    try {
      await page.waitForSelector('[data-airalo-p2]')
      assert.equal(await page.locator('[data-airalo-p2-hinweis]').count(), 0)
      await page.locator('[data-airalo-p2-cta]').click()
      assert.equal(await page.locator('[data-airalo-p2-blockiert]').getAttribute('data-airalo-p2-blockiert'), 'EINWILLIGUNG')
      assert.equal(await page.locator('[data-airalo-p2]').getAttribute('data-airalo-p2-navigation'), '')
      assert.deepEqual(netz, [])
    } finally {
      await page.close()
    }
  })

  test('Widerruf zwischen Darstellung und Aktion schliesst die Affiliate-Weiterleitung', async () => {
    const { page } = await oeffnen(chromiumBrowser, 768, 1024, '/?einwilligung=erteilt&widerruf=1')
    try {
      await page.waitForSelector('[data-airalo-p2]')
      assert.equal(await page.locator('[data-airalo-p2-hinweis]').count(), 0)
      await page.locator('[data-airalo-p2-cta]').click()
      assert.equal(await page.locator('[data-airalo-p2]').getAttribute('data-airalo-p2-navigation'), '')
      assert.equal(await page.locator('[data-airalo-p2-blockiert]').getAttribute('data-airalo-p2-blockiert'), 'EINWILLIGUNG')
    } finally {
      await page.close()
    }
  })

  test('Mehrländerreise braucht eine lokale Länderwahl; unbekannte Ziele werden nicht geraten', async () => {
    const mehr = await oeffnen(chromiumBrowser, 768, 1024, '/?fall=mehr')
    try {
      await mehr.page.waitForSelector('[data-airalo-p2-land="JP"]')
      assert.equal(await mehr.page.locator('[data-airalo-p2-land]').count(), 2)
      await mehr.page.locator('[data-airalo-p2-land="TH"]').click()
      assert.equal(await mehr.page.locator('[data-airalo-p2-kontext="TH"]').count(), 1)
    } finally {
      await mehr.page.close()
    }
    const fehlend = await oeffnen(chromiumBrowser, 390, 844, '/?fall=fehlend')
    try {
      await fehlend.page.waitForSelector('[data-airalo-p2-ohne-land]')
      assert.equal(await fehlend.page.locator('[data-airalo-p2-land]').count(), 0)
    } finally {
      await fehlend.page.close()
    }
  })
})
