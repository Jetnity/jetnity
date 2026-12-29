import { atlasServerActions } from '@/scripts/trip-plan-browser/server-actions'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer, type Server } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import type { AddressInfo } from 'node:net'

import * as esbuild from 'esbuild'
import { chromium, webkit, type Browser, type Page } from 'playwright'

import { mountRp02P3Harness } from '@/lib/trips/rp02-p3/harness'

test('der RP-02-P3-Harness bleibt der esbuild-Einstieg', () => {
  assert.equal(typeof mountRp02P3Harness, 'function')
})

const BROWSER_ARGS = ['--no-sandbox', '--disable-dev-shm-usage']
const ARTEN = [
  ['activity', 'Aktivität'],
  ['stay', 'Unterkunft'],
  ['flight', 'Flug'],
  ['transfer', 'Verbindung'],
  ['rental_car', 'Mietwagen'],
  ['note', 'Notiz'],
] as const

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
  return `${ergebnis.css.replaceAll('</style', '<\\/style')}\n${readFileSync('components/trips/reiseplan/etappen.css', 'utf8')}\n${readFileSync('styles/white-mint.css', 'utf8')}`
}

async function bundeln(): Promise<string> {
  const gebaut = await esbuild.build({
    absWorkingDir: process.cwd(),
    entryPoints: ['lib/trips/rp02-p3/harness.tsx'],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    outfile: join(mkdtempSync(join(tmpdir(), 'rp02-p3-')), 'harness.js'),
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: 'var __name=(target)=>target;globalThis.process=globalThis.process||{env:{NODE_ENV:"production"}};globalThis.global=globalThis;' },
    plugins: [atlasServerActions,
      {
        name: 'rp02-p3-shims',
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
  if (!js) throw new Error('RP-02-P3 harness bundle was empty')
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

function rgb(wert: string) {
  const treffer = wert.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  return treffer ? [Number(treffer[1]), Number(treffer[2]), Number(treffer[3])] as const : null
}

function nah(ist: readonly [number, number, number] | null, soll: readonly [number, number, number], toleranz = 12) {
  return Boolean(ist && ist.every((kanal, index) => Math.abs(kanal - soll[index]!) <= toleranz))
}

async function themaFarben(page: Page, thema: 'light' | 'dark') {
  const messung = await page.evaluate(() => {
    const schale = document.querySelector('.workspace-shell')
    const karte = document.querySelector('[data-rp02-p3-schnellwahl]')
    const titel = document.querySelector('#rp02-p3-schnellwahl-titel')
    const art = document.querySelector('[data-rp02-p3-art="activity"]')
    return {
      html: document.documentElement.getAttribute('data-workspace-theme'),
      schale: schale ? getComputedStyle(schale).backgroundColor : '',
      karte: karte ? getComputedStyle(karte).backgroundColor : '',
      titel: titel ? getComputedStyle(titel).color : '',
      art: art ? getComputedStyle(art).color : '',
      artGrund: art ? getComputedStyle(art).backgroundColor : '',
    }
  })
  const canvas = thema === 'dark' ? [17, 21, 20] as const : [242, 247, 244] as const
  const card = thema === 'dark' ? [26, 31, 29] as const : [255, 255, 255] as const
  const ink = thema === 'dark' ? [241, 244, 242] as const : [26, 36, 33] as const
  assert.equal(messung.html, thema)
  assert.equal(nah(rgb(messung.schale), canvas), true, JSON.stringify(messung))
  assert.equal(nah(rgb(messung.karte), card), true, JSON.stringify(messung))
  assert.equal(nah(rgb(messung.titel), ink), true, JSON.stringify(messung))
  assert.equal(nah(rgb(messung.art), ink), true, JSON.stringify(messung))
  assert.equal(nah(rgb(messung.artGrund), card), true, JSON.stringify(messung))
}

async function sichtbarImViewport(page: Page, selector: string) {
  const lage = await page.locator(selector).evaluate((el) => {
    const kasten = el.getBoundingClientRect()
    return { top: kasten.top, bottom: kasten.bottom, height: kasten.height, view: window.innerHeight }
  })
  assert.ok(lage.height > 0, selector)
  assert.ok(lage.bottom > 0 && lage.top < lage.view, `${selector} ${JSON.stringify(lage)}`)
}

async function viewportBild(page: Page, name: string) {
  const ziel = process.env.RP02_P3_EVIDENCE_DIR?.trim()
  if (!ziel) return
  mkdirSync(ziel, { recursive: true })
  await page.screenshot({ path: `${ziel}/${name}.png`, fullPage: false })
}

async function stand(page: Page) {
  return page.evaluate(() => ({
    writes: window.__rp02p3?.writes ?? [],
    graph: window.__rp02p3?.graph() ?? '',
  }))
}

describe('RP-02-P3 Schnelleinträge', { timeout: 240_000 }, () => {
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

  async function oeffnen(motor: Browser, width: number, height: number, suche = '?tag=rp02-p3-day-2') {
    const page = await motor.newPage({ viewport: { width, height } })
    const netz: string[] = []
    page.on('request', (request) => {
      if (request.resourceType() === 'fetch' || request.resourceType() === 'xhr') netz.push(request.url())
    })
    await page.goto(`${origin}/${suche}`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-plan-hinzufuegen]')
    return { page, netz }
  }

  test('P301 alle sechs Typen sind über die Schnellwahl erreichbar', async () => {
    const { page, netz } = await oeffnen(browser, 1280, 800)
    try {
      await page.locator('[data-plan-hinzufuegen]').click()
      await page.locator('[data-rp02-p3-schnellwahl]').waitFor()
      assert.equal(await page.locator('[data-rp02-p3-schnellwahl]').getAttribute('role'), 'region')
      assert.equal(await page.locator('[data-rp02-p3-schnellwahl]').getAttribute('aria-modal'), null)
      assert.equal(await page.locator('[data-plan-hinzufuegen]').getAttribute('aria-expanded'), 'true')
      assert.equal(await page.locator('[data-plan-hinzufuegen]').getAttribute('aria-controls'), 'rp02-p3-schnellwahl')
      assert.equal(await page.locator('[data-rp02-p3-art]').count(), 6)
      for (const [kind, name] of ARTEN) {
        assert.equal(await page.locator(`[data-rp02-p3-art="${kind}"]`).innerText(), name)
      }
      assert.equal(await page.locator('form[aria-label="Neuer Eintrag"]').count(), 0)
      assert.equal(await overflowFrei(page), true)
      assert.deepEqual(netz, [])
    } finally {
      await page.close()
    }
  })

  test('P302 Editor öffnet mit gewähltem Typ und dem aktuellen Reisetag', async () => {
    const { page } = await oeffnen(browser, 768, 900)
    try {
      for (const [kind, name] of ARTEN) {
        await page.locator('[data-plan-hinzufuegen]').click()
        await page.locator(`[data-rp02-p3-art="${kind}"]`).click()
        const form = page.locator('form[aria-label="Neuer Eintrag"]')
        await form.waitFor()
        assert.equal(await form.locator(`input[type="radio"][value="${kind}"]`).isChecked(), true, name)
        const tagWahl = form.getByLabel('Tag im Plan')
        if (await tagWahl.count() === 0) await form.getByText('Weitere Angaben', { exact: true }).click()
        assert.equal(await form.getByLabel('Tag im Plan').inputValue(), 'rp02-p3-day-2')
        await form.getByRole('button', { name: 'Abbrechen', exact: true }).click()
        await page.locator('[data-plan-hinzufuegen]').waitFor()
      }
      assert.deepEqual((await stand(page)).writes, [])
    } finally {
      await page.close()
    }
  })

  test('P303 Abbrechen der Schnellwahl und des Editors ändert keine Reisedaten', async () => {
    const { page } = await oeffnen(browser, 390, 844)
    try {
      const vorher = await stand(page)
      await page.locator('[data-plan-hinzufuegen]').click()
      await page.locator('[data-rp02-p3-abbrechen]').click()
      await page.locator('[data-rp02-p3-schnellwahl]').waitFor({ state: 'detached' })
      await page.locator('[data-plan-hinzufuegen]').click()
      await page.locator('[data-rp02-p3-art="note"]').click()
      await page.locator('form[aria-label="Neuer Eintrag"]').waitFor()
      await page.getByRole('button', { name: 'Abbrechen', exact: true }).click()
      const nachher = await stand(page)
      assert.equal(nachher.graph, vorher.graph)
      assert.deepEqual(nachher.writes, [])
    } finally {
      await page.close()
    }
  })

  test('P304 die Typwahl speichert nicht automatisch', async () => {
    const { page } = await oeffnen(browser, 375, 812)
    try {
      await page.locator('[data-plan-hinzufuegen]').click()
      await page.locator('[data-rp02-p3-art="stay"]').click()
      await page.locator('form[aria-label="Neuer Eintrag"]').waitFor()
      assert.deepEqual((await stand(page)).writes, [])
      await page.getByRole('button', { name: 'Abbrechen', exact: true }).click()
    } finally {
      await page.close()
    }
  })

  test('P305 Verbindungsaktion Eintragen öffnet weiter den bestehenden Editor', async () => {
    const { page } = await oeffnen(browser, 1280, 800, '?tag=rp02-p3-day-1')
    try {
      await page.getByRole('button', { name: 'Überblick', exact: true }).click()
      const eintragen = page.locator('[data-aufenthalt-ergaenzen="weiterreisen"], [data-aufenthalt-ergaenzen="ankommen"]').first()
      await eintragen.waitFor()
      await eintragen.click()
      assert.equal(await page.locator('[data-rp02-p3-schnellwahl]').count(), 0)
      const form = page.locator('form[aria-label="Neuer Eintrag"]')
      await form.waitFor()
      const art = await form.locator('input[type="radio"]:checked').inputValue()
      assert.equal(art === 'flight' || art === 'transfer', true)
      assert.deepEqual((await stand(page)).writes, [])
    } finally {
      await page.close()
    }
  })

  test('P306 Tastatur, sichtbarer Fokus und Fokusrückkehr', async () => {
    const { page } = await oeffnen(browser, 1280, 800)
    try {
      const plus = page.locator('[data-plan-hinzufuegen]')
      await plus.focus()
      await page.keyboard.press('Enter')
      await page.locator('[data-rp02-p3-schnellwahl]').waitFor()
      assert.equal(await page.locator('[data-rp02-p3-art="activity"]').evaluate((el) => el === document.activeElement), true)
      await sichtbarImViewport(page, '[data-rp02-p3-art="activity"]')
      const fokus = await page.locator('[data-rp02-p3-art="activity"]').evaluate((el) => {
        const stil = getComputedStyle(el)
        return { outline: stil.outlineStyle, width: stil.outlineWidth }
      })
      assert.notEqual(fokus.outline, 'none')
      assert.notEqual(fokus.width, '0px')
      await page.keyboard.press('ArrowRight')
      assert.equal(await page.locator('[data-rp02-p3-art="stay"]').evaluate((el) => el === document.activeElement), true)
      await page.keyboard.press('Escape')
      await page.locator('[data-rp02-p3-schnellwahl]').waitFor({ state: 'detached' })
      await page.waitForFunction(() => document.activeElement?.matches('[data-plan-hinzufuegen]'))
      await plus.focus()
      await page.keyboard.press('Enter')
      await page.locator('[data-rp02-p3-art="activity"]').waitFor()
      await page.keyboard.press('Enter')
      const editor = page.locator('form[aria-label="Neuer Eintrag"]')
      await editor.waitFor()
      await editor.locator('[data-erstes-feld]').waitFor()
      await page.keyboard.press('Escape')
      await editor.waitFor({ state: 'detached' })
      await page.waitForFunction(() => document.activeElement?.matches('[data-plan-hinzufuegen]'))
    } finally {
      await page.close()
    }
  })

  test('P3R104 Schnellwahl bleibt bei belegtem langem Tag im Viewport', async () => {
    const { page } = await oeffnen(browser, 390, 700, '?tag=rp02-p3-day-1')
    try {
      assert.equal(await page.locator('[data-plan-punkt], [data-plan-timeline] li').count() > 3, true)
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.locator('[data-plan-hinzufuegen]').click()
      await page.locator('[data-rp02-p3-schnellwahl]').waitFor()
      await sichtbarImViewport(page, '[data-rp02-p3-schnellwahl]')
      await sichtbarImViewport(page, '[data-rp02-p3-art="activity"]')
      assert.equal(await page.locator('[data-rp02-p3-art="activity"]').evaluate((el) => el === document.activeElement), true)
    } finally {
      await page.close()
    }
  })

  test('P3R103 Tageswechsel schliesst eine offene Schnellwahl', async () => {
    const { page } = await oeffnen(browser, 768, 900, '?tag=rp02-p3-day-1')
    try {
      await page.locator('[data-plan-hinzufuegen]').click()
      await page.locator('[data-rp02-p3-schnellwahl]').waitFor()
      await page.locator('[data-plan-tag-naechster]').click()
      await page.waitForSelector('[data-timeline-tag="rp02-p3-day-2"][aria-current="date"]')
      assert.equal(await page.locator('[data-rp02-p3-schnellwahl]').count(), 0)
      await page.getByRole('button', { name: 'Ganze Route', exact: true }).click()
      await page.locator('[data-plan-hinzufuegen]').click()
      await page.locator('[data-rp02-p3-schnellwahl]').waitFor()
      await page.locator('[data-rp02-p3-abbrechen]').click()
      await page.waitForFunction(() => document.activeElement?.matches('[data-plan-hinzufuegen]'))
    } finally {
      await page.close()
    }
  })

  test('P308 Tagesnavigation und Planbestand bleiben bedienbar', async () => {
    const { page } = await oeffnen(browser, 390, 844, '?tag=rp02-p3-day-1')
    try {
      assert.match(await page.locator('[data-plan-tag-datum]').innerText(), /Mai|Tag/)
      assert.equal(await page.locator('[data-plan-punkt], [data-plan-timeline]').count() > 0, true)
      await page.locator('[data-plan-tag-naechster]').click()
      await page.waitForSelector('[data-timeline-tag="rp02-p3-day-2"][aria-current="date"]')
      await page.locator('[data-timeline-tag="rp02-p3-day-1"]').click()
      await page.waitForSelector('[data-timeline-tag="rp02-p3-day-1"][aria-current="date"]')
      await page.getByRole('button', { name: 'Ganze Route', exact: true }).click()
      await page.locator('[data-rp02-route-tage] [data-timeline-tag]').first().waitFor()
      assert.equal(await page.locator('[data-rp02-route-tage] [data-timeline-tag]').count(), 3)
      assert.equal(await overflowFrei(page), true)
    } finally {
      await page.close()
    }
  })

  test('P307 Chromium-Matrix 1280/768/390/375 hell und dunkel', async () => {
    for (const thema of ['light', 'dark'] as const) {
      for (const breite of [1280, 768, 390, 375] as const) {
        const { page } = await oeffnen(browser, breite, 844, `?tag=rp02-p3-day-2&thema=${thema}`)
        try {
          await page.locator('[data-plan-hinzufuegen]').click()
          await page.locator('[data-rp02-p3-schnellwahl]').waitFor()
          await themaFarben(page, thema)
          await sichtbarImViewport(page, '[data-rp02-p3-schnellwahl]')
          await sichtbarImViewport(page, '[data-rp02-p3-art="activity"]')
          await viewportBild(page, `chromium_${breite}_${thema}`)
          assert.equal(await page.locator('[data-rp02-p3-art]').count(), 6)
          const ziel = await page.locator('[data-rp02-p3-art="activity"]').boundingBox()
          assert.ok(ziel && ziel.height >= 44 && ziel.width >= 44)
          assert.equal(await overflowFrei(page), true)
        } finally {
          await page.close()
        }
      }
    }
  })

  test('WebKit zeigt dieselbe Schnellwahl bei 390 px und dunklem Thema', async (t) => {
    if (process.env.RP02_P3_WEBKIT !== '1') {
      t.skip('NOT_RUN_IN_CI: WebKit nur mit RP02_P3_WEBKIT=1. Pflicht-CI bleibt Chromium. Volle WebKit-Matrix lokal für P307.')
      return
    }
    const motor = await webkit.launch({ headless: true })
    try {
      for (const thema of ['light', 'dark'] as const) {
        for (const breite of [1280, 768, 390, 375] as const) {
          const page = await motor.newPage({ viewport: { width: breite, height: 844 } })
          try {
            await page.goto(`${origin}/?tag=rp02-p3-day-2&thema=${thema}`, { waitUntil: 'networkidle' })
            await page.locator('[data-plan-hinzufuegen]').click()
            await page.locator('[data-rp02-p3-schnellwahl]').waitFor()
            await themaFarben(page, thema)
            await sichtbarImViewport(page, '[data-rp02-p3-schnellwahl]')
            await sichtbarImViewport(page, '[data-rp02-p3-art="activity"]')
            await viewportBild(page, `webkit_${breite}_${thema}`)
            assert.equal(await page.locator('[data-rp02-p3-art]').count(), 6)
            assert.equal(await overflowFrei(page), true)
          } finally {
            await page.close()
          }
        }
      }
    } finally {
      await motor.close()
    }
  })
})
