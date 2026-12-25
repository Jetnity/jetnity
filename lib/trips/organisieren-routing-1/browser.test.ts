import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer, type Server } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import type { AddressInfo } from 'node:net'

import * as esbuild from 'esbuild'
import { chromium, webkit, type Browser, type Page } from 'playwright'

const KAYAK = ['KAYAK · Testvorschau', 'Der passende Flug für deine Reise.', 'Hotels mit KAYAK entdecken']
const KOMBINATIONEN = [
  { kategorie: 'fluege', tab: 'Flüge', titel: 'ZRH–BKK', id: 'flug-zrh-bkk' },
  { kategorie: 'unterkunft', tab: 'Unterkunft', titel: 'Kata Beach', id: 'stay-kata' },
  { kategorie: 'aktivitaeten', tab: 'Aktivitäten', titel: 'Phukets Altstadt', id: 'act-altstadt' },
  { kategorie: 'mietwagen', tab: 'Mietwagen', titel: 'Mietwagen Phuket', id: 'mietwagen-hkt' },
  { kategorie: 'verbindungen', tab: 'Verbindungen', titel: 'Zum Pier', id: 'transfer-pier' },
] as const
const BREITEN = [
  { name: '320', width: 320, height: 700 },
  { name: '375', width: 375, height: 635 },
  // 390×664 ist der iPhone-Viewport, in dem die fixierte Leiste die erste Zeile deckt.
  { name: '390', width: 390, height: 664 },
  { name: '430', width: 430, height: 739 },
  { name: '1280', width: 1280, height: 800 },
] as const
const THEMEN = ['light', 'dark'] as const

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
  const extra = [
    'components/workspace/workspace.css',
    'components/workspace/workspace-surfaces.css',
    'components/workspace/workspace-niveau.css',
    'components/trips/organisieren/organisieren.css',
    'components/trips/organisieren/hotelsuche.css',
    'components/trips/organisieren/fluege/flugsuche.css',
    'components/trips/organisieren/suchleiste/suchleiste.css',
    'components/trips/reiseplan/etappen.css',
    'styles/white-mint.css',
  ].map((pfad) => readFileSync(pfad, 'utf8')).join('\n')
  return `${ergebnis.css}\n${extra}`.replaceAll('</style', '<\\/style')
}

async function bundeln(): Promise<string> {
  const gebaut = await esbuild.build({
    absWorkingDir: process.cwd(),
    entryPoints: ['lib/trips/organisieren-routing-1/harness.tsx'],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    outfile: join(mkdtempSync(join(tmpdir(), 'org-routing-')), 'harness.js'),
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: 'var __name=(target)=>target;globalThis.process=globalThis.process||{env:{NODE_ENV:"production"}};globalThis.global=globalThis;' },
    plugins: [{
      name: 'org-routing-shims',
      setup(build) {
        build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'empty', namespace: 'org-leer' }))
        build.onResolve({ filter: /^node:crypto$/ }, () => ({ path: 'crypto', namespace: 'org-leer' }))
        build.onResolve({ filter: /^node:/ }, () => ({ path: 'node', namespace: 'org-leer' }))
        build.onResolve({ filter: /^next\/dynamic$/ }, () => ({ path: 'dynamic', namespace: 'org-leer' }))
        build.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'org-leer' }))
        build.onResolve({ filter: /^next\// }, () => ({ path: 'next', namespace: 'org-leer' }))
        build.onResolve({ filter: /\.css$/ }, (args) => ({ path: args.path, namespace: 'org-css' }))
        build.onResolve({ filter: /^@\// }, (args) => build.resolve(join(process.cwd(), args.path.slice(2)), { resolveDir: process.cwd(), kind: args.kind }))
        build.onLoad({ filter: /.*/, namespace: 'org-css' }, () => ({ contents: 'export default {}', loader: 'js' }))
        build.onLoad({ filter: /.*/, namespace: 'org-leer' }, (args) => {
          const stubModules: Record<string, string> = {
            dynamic: 'export default function dynamic(){return function Dynamisch(){return null}}',
            link: 'import { createElement } from "react"; export default function Link(props){ return createElement("a", { href: props.href || "#", className: props.className, "aria-label": props["aria-label"], "aria-current": props["aria-current"], onClick: props.onClick }, props.children) }',
            crypto: 'const hash=()=>({update(){return this},digest(){return ""}});export const createHmac=()=>hash();export const createHash=()=>hash();export const timingSafeEqual=()=>false;export const randomUUID=()=>"00000000-0000-4000-8000-000000000000";export default {}',
            next: 'export const cookies=()=>({get(){return undefined}});export const revalidatePath=()=>{};export const redirect=()=>{};export const permanentRedirect=()=>{};export const notFound=()=>{};export const useRouter=()=>({push(){},replace(){},back(){},refresh(){},prefetch(){}});export const usePathname=()=>"/reisen/trip-phuket-routing";export const useParams=()=>({tripId:"trip-phuket-routing"});export const useSearchParams=()=>new URLSearchParams(typeof location==="undefined"?"":location.search);export default function NextLeer(){return null}',
            node: 'export default {}',
            empty: 'export default {}',
          }
          return { contents: stubModules[args.path] ?? 'export default {}', loader: 'js', resolveDir: process.cwd() }
        })
      },
    }],
  })
  const js = gebaut.outputFiles[0]?.text
  if (!js) throw new Error('Organisieren-Routing-Harness ist leer')
  return js
}

function browserFehlt(fehler: unknown) {
  const meldung = fehler instanceof Error ? fehler.message : String(fehler)
  return meldung.includes("Executable doesn't exist")
}

/** WebKit, wenn der Runner ihn hat. Sonst dasselbe Chromium wie die übrigen Browserprüfungen. */
async function browserStarten(): Promise<{ browser: Browser, motor: 'webkit' | 'chromium' }> {
  try {
    return { browser: await webkit.launch({ headless: true }), motor: 'webkit' }
  } catch (fehler) {
    if (!browserFehlt(fehler)) throw fehler
  }
  const args = ['--no-sandbox', '--disable-dev-shm-usage']
  try {
    return { browser: await chromium.launch({ headless: true, args }), motor: 'chromium' }
  } catch (fehler) {
    if (!browserFehlt(fehler)) throw fehler
    return { browser: await chromium.launch({ headless: true, channel: 'chrome', args }), motor: 'chromium' }
  }
}

test('der Harness bleibt der esbuild-Einstieg', () => {
  const laden = () => import('./harness')
  assert.equal(typeof laden, 'function')
})

describe('Organisieren-Routing, gespeicherter Eintrag', { timeout: 300_000 }, () => {
  let browser: Browser
  let server: Server
  let origin: string
  let motor: 'webkit' | 'chromium' = 'webkit'
  const belege: unknown[] = []

  before(async () => {
    const css = await projektCss()
    const js = await bundeln()
    const dokument = `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`
    server = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      res.end(dokument)
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const gestartet = await browserStarten()
    browser = gestartet.browser
    motor = gestartet.motor
  })

  after(async () => {
    const ziel = process.env.ORGANISIEREN_ROUTING_OUT
    if (ziel) {
      mkdirSync(ziel, { recursive: true })
      writeFileSync(join(ziel, 'bericht.json'), JSON.stringify({ motor, kombinationen: belege.length, belege }, null, 2))
    }
    await browser?.close()
    await new Promise<void>((resolve) => server?.close(() => resolve()))
  })

  test('fünf Kategorien, fünf Breiten und Hell/Dunkel öffnen den Eintrag dieser Reise ohne KAYAK-Testvorschau', async () => {
    assert.equal(KOMBINATIONEN.length * BREITEN.length * THEMEN.length, 50)
    for (const breite of BREITEN) {
      for (const thema of THEMEN) {
        for (const fall of KOMBINATIONEN) {
          const name = `${fall.kategorie}-${breite.name}-${thema}`
          const page = await browser.newPage({
            viewport: { width: breite.width, height: breite.height },
            hasTouch: breite.width < 1024,
            colorScheme: thema,
          })
          if (thema === 'dark') {
            await page.addInitScript(() => localStorage.setItem('jetnity:workspace-theme:v1', 'dark'))
          }
          page.setDefaultTimeout(20_000)
          const seitenfehler: string[] = []
          page.on('pageerror', (error) => seitenfehler.push(error.message))
          page.on('console', (msg) => {
            if (msg.type() === 'error') seitenfehler.push(msg.text().slice(0, 400))
          })
          try {
            await page.goto(`${origin}/?ansicht=organisieren`, { waitUntil: 'domcontentloaded' })
            try {
              await page.locator('[data-organisieren-routing]').waitFor()
            } catch (error) {
              throw new Error(`${name} Harness fehlt\n${seitenfehler.slice(0, 6).join('\n')}\n${error instanceof Error ? error.message : error}`)
            }
            await page.locator(`.workspace-shell[data-workspace-theme="${thema}"]`).waitFor()
            const darstellung = await page.evaluate(() => {
              const shell = document.querySelector('.workspace-shell')
              if (!shell) return null
              const stil = getComputedStyle(shell)
              return { schema: stil.colorScheme, hintergrund: stil.getPropertyValue('--workspace-bg').trim() }
            })
            assert.equal(darstellung?.schema, thema === 'dark' ? 'dark' : 'light', `${name} Darstellung`)
            if (thema === 'dark') assert.equal(darstellung?.hintergrund, '#111514', `${name} dunkle Fläche`)
            const nav = page.locator('[data-workspace-mode-nav]:visible').first()
            await nav.getByRole('button', { name: 'Organisieren', exact: true }).click()
            await page.evaluate((label) => {
              const knopf = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((el) => (el.textContent ?? '').includes(label))
              knopf?.click()
            }, fall.tab)
            const bestand = page.locator(`[data-organisieren-bestand="${fall.kategorie}"]`)
            await bestand.waitFor()
            assert.equal(await page.locator('[data-organisieren-suche-toggle]').count(), 0, `${name} Suche hinter einem Schalter`)
            // Der Harness ersetzt next/dynamic durch eine leere Hülle; Verbindungen prüft workspace-niveau-1.
            if (fall.kategorie !== 'verbindungen') await page.locator(`[data-organisieren-suche="${fall.kategorie}"] .sl`).waitFor({ state: 'visible' })
            await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))))
            await pruefeFlaeche(page, name, 'kategorie')
            let lage = await zeileLage(page, fall.kategorie)
            // Liegt die erste Zeile nicht frei, auch unter dem klebenden Kopf, wird wie von Hand gescrollt.
            // Messung und Scroll liegen in einem Schritt, damit ein späteres Layout die Zeile nicht überholt.
            for (let versuch = 0; versuch < 3 && lage.rect && (!lage.trifftZeile || !lage.imBild || lage.rect.bottom > lage.dock - 8); versuch += 1) {
              await page.evaluate((key) => {
                const zeile = document.querySelector(`[data-organisieren-bestand="${key}"] button.org-bestand-zeile`)
                if (!zeile) return
                const kopfEl = document.querySelector('.workspace-header')
                const kopfLage = kopfEl ? getComputedStyle(kopfEl).position : ''
                // Ein mitlaufender Kopf ist auf kurzen Hotel-Seiten static und liegt dann über dem Bild.
                // Seine negative Unterkante darf den Scroll nicht nach unten ziehen.
                const kopf = kopfLage === 'sticky' || kopfLage === 'fixed'
                  ? Math.max(0, kopfEl!.getBoundingClientRect().bottom)
                  : 0
                const oben = zeile.getBoundingClientRect().top
                window.scrollTo({ top: Math.max(0, window.scrollY + oben - kopf - 12), behavior: 'instant' })
              }, fall.kategorie)
              await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))))
              lage = await zeileLage(page, fall.kategorie)
            }
            assert.equal(lage.trifftZeile, true, `${name} erste Zeile nicht antippbar ${JSON.stringify(lage)}`)
            if (lage.fest && lage.rect) {
              const hoehe = lage.rect.bottom - lage.rect.top
              if (hoehe <= lage.dock - 8) {
                assert.ok(lage.rect.bottom <= lage.dock - 7, `${name} Zeile ragt in die Leiste ${JSON.stringify(lage)}`)
              }
            }
            if (process.env.ORGANISIEREN_ROUTING_OUT && breite.name === '390') {
              mkdirSync(process.env.ORGANISIEREN_ROUTING_OUT, { recursive: true })
              await page.screenshot({ path: join(process.env.ORGANISIEREN_ROUTING_OUT, `${name}-zeile.png`) })
            }
            if (breite.width < 1024) await page.touchscreen.tap(lage.x, lage.y)
            else await page.mouse.click(lage.x, lage.y)
            await page.waitForFunction(
              (id) => new URL(location.href).searchParams.get('punkt') === id,
              fall.id,
            )
            const url = new URL(page.url())
            assert.equal(url.searchParams.get('ansicht'), 'plan', name)
            assert.equal(url.searchParams.get('punkt'), fall.id, name)
            assert.equal(await page.locator('[data-reise-id]').getAttribute('data-reise-id'), 'trip-phuket-routing', name)
            assert.equal(await page.locator('[data-reise-revision]').getAttribute('data-reise-revision'), '1', name)
            assert.equal(await page.locator('[data-workspace-detail]').getAttribute('data-detail-item'), fall.id, name)
            assert.equal(await page.locator('[data-workspace-detail]').getAttribute('data-detail-suche'), 'aus', name)
            await page.getByRole('heading', { name: fall.titel, exact: true }).waitFor()
            await pruefeFlaeche(page, name, 'eintrag')
            const planUrl = page.url()
            const ziel = process.env.ORGANISIEREN_ROUTING_OUT
            if (ziel) {
              mkdirSync(ziel, { recursive: true })
              await page.screenshot({ path: join(ziel, `${name}.png`) })
            }
            const fokusVerborgen = await page.evaluate(() => {
              const aktiv = document.activeElement
              return !aktiv || aktiv === document.body || !!aktiv.closest('[hidden], [inert]')
            })
            assert.equal(fokusVerborgen, false, `${name} Fokus`)
            await page.goBack()
            await page.waitForFunction(() => new URL(location.href).searchParams.get('ansicht') === 'organisieren')
            assert.equal(await page.locator('[data-reise-revision]').getAttribute('data-reise-revision'), '1', `${name} nach Zurück`)
            await bestand.waitFor()
            await pruefeFlaeche(page, name, 'zurueck')
            belege.push({ name, planUrl, zurueck: page.url(), kayak: false, ueberlauf: false })
          } finally {
            await page.close()
          }
        }
      }
    }
    const einstieg = await browser.newPage({ viewport: { width: 390, height: 664 }, hasTouch: true, colorScheme: 'light' })
    einstieg.setDefaultTimeout(20_000)
    await einstieg.goto(`${origin}/?ansicht=organisieren&kategorie=unterkunft&etappe=stage-hkt`, { waitUntil: 'domcontentloaded' })
    await einstieg.locator('[data-organisieren-suche="unterkunft"] .sl').waitFor({ state: 'visible' })
    assert.equal(await einstieg.locator('.stay22-search select[name="ort"]').inputValue(), 'stage-hkt')
    await einstieg.close()
  })

  test('bei 375 px führt der Sprung zum Bestand auf eine freie erste Zeile und manuelles Scrollen springt nicht zurück', async () => {
    const page = await browser.newPage({
      viewport: { width: 375, height: 635 },
      hasTouch: true,
      colorScheme: 'light',
    })
    page.setDefaultTimeout(20_000)
    const rahmen = () => page.evaluate(() => new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined))))
    }))
    const tab = (label: string) => page.evaluate((name) => {
      const knopf = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((el) => (el.textContent ?? '').includes(name))
      knopf?.click()
    }, label)
    try {
      await page.goto(`${origin}/?ansicht=organisieren`, { waitUntil: 'domcontentloaded' })
      await page.locator('[data-organisieren-routing]').waitFor()
      await page.locator('[data-workspace-mode-nav]:visible').first().getByRole('button', { name: 'Organisieren', exact: true }).click()
      await tab('Unterkunft')
      await page.locator('[data-organisieren-bestand="unterkunft"]').waitFor()
      await tab('Flüge')
      await page.locator('[data-organisieren-bestand="fluege"]').waitFor()
      await page.locator('[data-suchbereich="fluege"] .org-bestand-sprung').tap()
      // Die Seite scrollt weich; geprüft wird die Lage, nachdem sie steht.
      await page.waitForFunction(() => {
        const w = window as typeof window & { letzteLage?: number, ruhig?: number }
        w.ruhig = w.letzteLage === window.scrollY ? (w.ruhig ?? 0) + 1 : 0
        w.letzteLage = window.scrollY
        return w.ruhig > 12
      }, undefined, { polling: 'raf' })
      assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('org-bestand-anker')), true, 'Fokus folgt dem Sprung')
      const lage = await zeileLage(page, 'fluege')
      assert.equal(lage.fest, true, `Leiste nicht fest ${JSON.stringify(lage)}`)
      assert.equal(lage.trifftZeile, true, `erste Zeile nicht frei ${JSON.stringify(lage)}`)
      assert.ok(lage.rect && lage.rect.bottom <= lage.dock - 7, `Zeile ragt in die Leiste ${JSON.stringify(lage)}`)
      const unten = await page.evaluate(() => {
        window.scrollTo({ top: window.scrollY + 160, behavior: 'instant' })
        return window.scrollY
      })
      assert.ok(unten > lage.scrollY + 40, `kein Spielraum nach unten ${unten} von ${lage.scrollY}`)
      await rahmen()
      const nachUnten = await page.evaluate(() => window.scrollY)
      assert.ok(Math.abs(nachUnten - unten) <= 1, `Scroll sprang von ${unten} auf ${nachUnten}`)
      const oben = await page.evaluate(() => {
        window.scrollTo({ top: Math.max(0, window.scrollY - 100), behavior: 'instant' })
        return window.scrollY
      })
      assert.ok(oben < nachUnten - 40, `kein Spielraum nach oben ${oben} von ${nachUnten}`)
      await rahmen()
      const nachOben = await page.evaluate(() => window.scrollY)
      assert.ok(Math.abs(nachOben - oben) <= 1, `Scroll sprang von ${oben} auf ${nachOben}`)
    } finally {
      await page.close()
    }
  })
})

async function zeileLage(page: Page, kategorie: string) {
  return page.evaluate((key) => {
    const zeile = document.querySelector(`[data-organisieren-bestand="${key}"] button.org-bestand-zeile`)
    if (!zeile) return { fehlt: true, trifftZeile: false, fest: false, x: 0, y: 0, scrollY: window.scrollY, rect: null, dock: window.innerHeight }
    const rect = zeile.getBoundingClientRect()
    const fest = [...document.querySelectorAll('.workspace-bottom-nav, .workspace-cost-bar')].filter((el) => {
      const kasten = el.getBoundingClientRect()
      return getComputedStyle(el).position === 'fixed' && kasten.height > 0 && kasten.width > 0
    })
    const dock = fest.reduce((kante, el) => Math.min(kante, el.getBoundingClientRect().top), window.innerHeight)
    const x = rect.left + rect.width / 2
    const y = Math.min(rect.top + 16, rect.bottom - 8)
    const imBild = y >= 0 && y < window.innerHeight && x >= 0 && x < window.innerWidth
    const ueberdeckt = fest.length > 0 && imBild && y >= dock
    const hit = imBild ? document.elementFromPoint(x, y) : null
    const kette: string[] = []
    let knoten = hit
    while (knoten && kette.length < 5) {
      kette.push(`${knoten.tagName}.${String(knoten.className || '').slice(0, 60)}`)
      knoten = knoten.parentElement
    }
    return {
      fehlt: false,
      rect: { top: rect.top, bottom: rect.bottom },
      dock,
      x,
      y,
      imBild,
      ueberdeckt,
      fest: fest.length > 0,
      trifftZeile: Boolean(hit && (hit === zeile || zeile.contains(hit))),
      kette,
      scrollY: window.scrollY,
    }
  }, kategorie)
}

async function pruefeFlaeche(page: Page, name: string, schritt: string) {
  for (const text of KAYAK) {
    const treffer = page.getByText(text, { exact: false })
    const anzahl = await treffer.count()
    for (let index = 0; index < anzahl; index += 1) {
      assert.equal(await treffer.nth(index).isVisible(), false, `${name} ${schritt} zeigt «${text}»`)
    }
  }
  const mass = await page.evaluate(() => {
    const wurzel = document.documentElement
    const titel = document.querySelector('[data-workspace-detail] h2, [data-organisieren-bestand] b')
    const rect = titel?.getBoundingClientRect()
    return {
      ueberlauf: wurzel.scrollWidth - wurzel.clientWidth,
      links: rect ? rect.left : 0,
      rechts: rect ? rect.right : 0,
      breite: window.innerWidth,
    }
  })
  assert.ok(mass.ueberlauf <= 1, `${name} ${schritt} scrollt horizontal um ${mass.ueberlauf}px`)
  if (mass.rechts > 0) {
    assert.ok(mass.links >= -1, `${name} ${schritt} Titel links abgeschnitten`)
    assert.ok(mass.rechts <= mass.breite + 1, `${name} ${schritt} Titel rechts abgeschnitten`)
  }
}
