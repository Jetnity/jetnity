#!/usr/bin/env node
/**
 * Browser-Abnahme RP-02-P2: Chromium und WebKit, Hell/Dunkel,
 * 320/390/1024/1440, 200 % Schrift. Schreibt nur nach /tmp bzw. Evidence-Dir.
 */
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import * as esbuild from 'esbuild'
import { chromium, webkit } from 'playwright'

const ROOT = process.cwd()
const AUSGABE = process.env.RP02_P2_EVIDENCE_DIR || join(tmpdir(), 'rp02-p2-abnahme')
mkdirSync(AUSGABE, { recursive: true })

async function projektCss() {
  const verlangen = createRequire(import.meta.url)
  const postcss = verlangen('postcss')
  const nesting = verlangen('tailwindcss/nesting')
  const tailwindcss = verlangen('tailwindcss')
  const autoprefixer = verlangen('autoprefixer')
  const from = join(ROOT, 'styles/globals.css')
  const config = verlangen(join(ROOT, 'tailwind.config.js'))
  const ergebnis = await postcss([nesting(), tailwindcss(config), autoprefixer()]).process(readFileSync(from, 'utf8'), { from })
  return `${ergebnis.css.replaceAll('</style', '<\\/style')}\n${readFileSync(join(ROOT, 'components/trips/reiseplan/etappen.css'), 'utf8')}`
}

async function bundeln() {
  const gebaut = await esbuild.build({
    absWorkingDir: ROOT,
    entryPoints: ['lib/trips/rp02-p2/harness.tsx'],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    outfile: join(mkdtempSync(join(tmpdir(), 'rp02-p2-abnahme-')), 'harness.js'),
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: 'var __name=(target)=>target;globalThis.process=globalThis.process||{env:{NODE_ENV:"production"}};globalThis.global=globalThis;' },
    plugins: [{
      name: 'isolated-itinerary-server-actions',
      setup(build) {
        const files = {
          '@/lib/reiseaenderung/aktionen': [
            'manuelleAenderungVorschau', 'manuelleAenderungUebernehmen', 'manuelleAenderungRueckgaengig', 'aenderungErzeugen',
            'aenderungErzeugenGast', 'aenderungOrteAufloesen', 'aenderungUebernehmen',
          ],
          '@/lib/places/aktionen': ['ortBestaetigen', 'reiseorteBestaetigen'],
          '@/lib/saved-offers/actions': ['savedOffersList', 'savedRentalOfferStates', 'saveManualOffer', 'saveRentalOffer', 'removeSavedOffer'],
          '@/lib/saved-offers/plan-actions': ['savedOfferTrips', 'savedOfferDays', 'savedOfferToPlan'],
        }
        build.onResolve({ filter: /^@\/lib\/((reiseaenderung|places)\/aktionen|saved-offers\/(actions|plan-actions))$/ }, (args) => ({
          path: args.path, namespace: 'itinerary-server-action',
        }))
        build.onLoad({ filter: /.*/, namespace: 'itinerary-server-action' }, (args) => ({
          contents: files[args.path].map((name) => `export async function ${name}() { throw new Error("Unexpected server action: ${name}") }`).join('\n'),
          loader: 'js',
        }))
      },
    }, {
      name: 'rp02-p2-shims',
      setup(build) {
        build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'rp02-leer' }))
        build.onResolve({ filter: /^next\// }, (args) => ({ path: args.path, namespace: 'rp02-leer' }))
        build.onResolve({ filter: /^@\// }, (args) => build.resolve(join(ROOT, args.path.slice(2)), { resolveDir: ROOT, kind: args.kind }))
        build.onLoad({ filter: /.*/, namespace: 'rp02-leer' }, () => ({
          contents: 'export default function(){return null};export const useRouter=()=>({push(){},replace(){}});export const usePathname=()=>"/";export const useSearchParams=()=>new URLSearchParams();',
          loader: 'js',
        }))
      },
    }],
  })
  const js = gebaut.outputFiles[0]?.text
  if (!js) throw new Error('Harness leer')
  return js
}

const BREITEN = [
  { name: '320', width: 320, height: 568 },
  { name: '390', width: 390, height: 844 },
  { name: '1024', width: 1024, height: 900 },
  { name: '1440', width: 1440, height: 900 },
]
const THEMEN = ['light', 'dark']
const SCHRIFTEN = ['16', '32']
const MOTOREN = [
  { name: 'chromium', starten: () => chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] }) },
  { name: 'webkit', starten: () => webkit.launch({ headless: true }) },
]

const css = await projektCss()
const js = await bundeln()
const dokument = `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`
const server = createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
  res.end(dokument)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

const zeilen = []
let fehl = 0

for (const motor of MOTOREN) {
  const browser = await motor.starten()
  try {
    for (const thema of THEMEN) {
      for (const breite of BREITEN) {
        for (const schrift of SCHRIFTEN) {
          const page = await browser.newPage({ viewport: { width: breite.width, height: breite.height } })
          const name = `${motor.name}-${thema}-${breite.name}-${schrift}`
          try {
            await page.goto(`${origin}/?thema=${thema}&schrift=${schrift}`, { waitUntil: 'networkidle' })
            await page.waitForSelector('[data-rp02-route-tage] [data-timeline-tag]')
            const messung = await page.evaluate(() => {
              const sichtbar = (el) => el instanceof HTMLElement && el.offsetParent !== null
              const kontrast = (vorne, hinten) => {
                const kanal = (wert) => {
                  const anteil = wert / 255
                  return anteil <= 0.04045 ? anteil / 12.92 : ((anteil + 0.055) / 1.055) ** 2.4
                }
                const hell = (farbe) => 0.2126 * kanal(farbe[0]) + 0.7152 * kanal(farbe[1]) + 0.0722 * kanal(farbe[2])
                const a = hell(vorne), b = hell(hinten)
                return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
              }
              const farbe = (wert) => {
                const treffer = wert.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/)
                return treffer ? { rgb: [Number(treffer[1]), Number(treffer[2]), Number(treffer[3])], a: treffer[4] == null ? 1 : Number(treffer[4]) } : null
              }
              const ueber = (vorne, hinten) => vorne.rgb.map((wert, index) => Math.round(wert * vorne.a + hinten.rgb[index] * (1 - vorne.a)))
              const tage = [...document.querySelectorAll('[data-rp02-route-tage] [data-timeline-tag]')]
              const leer = document.querySelector('[data-timeline-tag="rp02-day-2"] [data-plan-tag-frei]')
              const fuenf = document.querySelector('[data-timeline-tag="rp02-day-5"]')
              const stopps = [...(fuenf?.querySelectorAll('[data-plan-tag-stopp]') ?? [])].filter(sichtbar).map((el) => el.textContent?.trim() ?? '')
              const restBreit = fuenf?.querySelector('[data-plan-tag-weitere]')
              const restSchmal = fuenf?.querySelector('[data-plan-tag-weitere-schmal]')
              const restEl = [restBreit, restSchmal].find((el) => el && sichtbar(el))
              const probe = document.querySelector('[data-timeline-tag="rp02-day-1"] [data-plan-tag-stopp], [data-timeline-tag="rp02-day-2"] [data-plan-tag-frei]')
              const chip = document.querySelector('[data-timeline-tag="rp02-day-1"]')
              const schrift = probe ? parseFloat(getComputedStyle(probe).fontSize) : 0
              const textFarbe = probe ? farbe(getComputedStyle(probe).color) : null
              const chipStil = chip ? getComputedStyle(chip) : null
              const rahmen = chipStil ? farbe(chipStil.borderTopColor) : null
              const flaeche = chipStil ? farbe(chipStil.backgroundColor) : null
              const textKontrast = textFarbe && flaeche ? kontrast(ueber(textFarbe, flaeche), flaeche.rgb) : 0
              const rahmenKontrast = rahmen && flaeche ? kontrast(ueber(rahmen, flaeche), flaeche.rgb) : 0
              const box = chip?.getBoundingClientRect()
              return {
                tage: tage.length,
                leer: leer?.textContent?.trim() ?? '',
                stopps,
                rest: restEl?.textContent?.trim() ?? '',
                schrift,
                textKontrast,
                rahmenKontrast,
                ziel: Boolean(box && box.width >= 44 && box.height >= 44),
                overflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
                rp01: document.querySelectorAll('[data-in-deiner-reise]').length,
              }
            })
            const stoppSoll = messung.stopps.length
            const restSoll = stoppSoll === 1 ? '4 weitere' : '2 weitere'
            const chip = page.locator('[data-timeline-tag="rp02-day-3"]')
            await chip.focus()
            const fokus = await chip.evaluate((el) => el === document.activeElement)
            await chip.click()
            await page.waitForSelector('[data-timeline-tag="rp02-day-3"][aria-current="date"]')
            const aktuell = await page.locator('[aria-current="date"]').count()
            const aufenthalt = await page.locator('[data-plan-tag-streifen] [data-timeline-tag]').count()
            const ok = messung.tage === 8 && messung.leer === 'Noch frei' && (stoppSoll === 1 || stoppSoll === 3)
              && messung.stopps.every(Boolean) && messung.rest === restSoll && messung.schrift >= 12
              && messung.textKontrast >= 4.5 && messung.rahmenKontrast >= 3 && messung.ziel
              && messung.overflow && messung.rp01 === 1 && fokus && aktuell === 1 && aufenthalt === 3
            if (!ok) fehl += 1
            if (breite.name === '390' && schrift === '16') {
              await page.screenshot({ path: join(AUSGABE, `${name}.png`), fullPage: false })
            }
            zeilen.push({ name, ok, ...messung, fokus, aktuell, aufenthalt, restSoll, stoppSoll })
            console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)
          } catch (fehler) {
            fehl += 1
            zeilen.push({ name, ok: false, fehler: fehler instanceof Error ? fehler.message : String(fehler) })
            console.log(`FAIL  ${name}  ${fehler instanceof Error ? fehler.message : fehler}`)
          } finally {
            await page.close()
          }
        }
      }
    }
  } finally {
    await browser.close()
  }
}

await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
writeFileSync(join(AUSGABE, 'matrix.json'), JSON.stringify({ fehl, zeilen }, null, 2))
console.log(`Matrix: ${zeilen.length - fehl}/${zeilen.length} PASS`)
console.log(`Evidence: ${AUSGABE}`)
if (fehl > 0) process.exitCode = 1
