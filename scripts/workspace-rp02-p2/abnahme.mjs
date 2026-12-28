#!/usr/bin/env node
/**
 * Browser-Abnahme RP-02-P2: Chromium und WebKit, Hell/Dunkel,
 * 320/390/1024/1440, 200 % Schrift. Schreibt nur nach /tmp bzw. Evidence-Dir.
 *
 * R2: Sollwerte für sichtbare Stopps und Restanzahl kommen aus der
 * Containerbreite `.et-atlas` und dem Breakpoint 30rem, nicht aus der Messung.
 */
import { execFileSync } from 'node:child_process'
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

const TAG_ANZAHL = {
  'rp02-day-1': 1,
  'rp02-day-2': 0,
  'rp02-day-3': 1,
  'rp02-day-5': 5,
}

function restText(anzahl) {
  if (anzahl <= 0) return ''
  return anzahl === 1 ? '1 weiterer' : `${anzahl} weitere`
}

function sollwerte(schmal) {
  const sichtbarMax = schmal ? 1 : 3
  const tag = (id) => {
    const anzahl = TAG_ANZAHL[id]
    const sichtbar = Math.min(sichtbarMax, anzahl)
    return { anzahl, sichtbar, rest: restText(Math.max(0, anzahl - sichtbar)) }
  }
  return {
    schmal,
    sichtbarMax,
    day1: tag('rp02-day-1'),
    day2: tag('rp02-day-2'),
    day3: tag('rp02-day-3'),
    day5: tag('rp02-day-5'),
  }
}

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

const MESSUNG = () => {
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
  const flaecheHinter = (el) => {
    let knoten = el.parentElement
    while (knoten) {
      const wert = farbe(getComputedStyle(knoten).backgroundColor)
      if (wert && wert.a > 0.01) return wert
      knoten = knoten.parentElement
    }
    return farbe(getComputedStyle(document.body).backgroundColor) || { rgb: [255, 255, 255], a: 1 }
  }
  const chipMessen = (chip) => {
    if (!(chip instanceof HTMLElement)) return null
    const stil = getComputedStyle(chip)
    const fill = farbe(stil.backgroundColor)
    const rahmen = farbe(stil.borderTopColor)
    const hinter = flaecheHinter(chip)
    const texte = [...chip.querySelectorAll('span')].filter((el) => sichtbar(el) && (el.textContent ?? '').trim())
    const schriftMin = texte.length ? Math.min(...texte.map((el) => parseFloat(getComputedStyle(el).fontSize))) : 0
    const textKontrastMin = fill && texte.length
      ? Math.min(...texte.map((el) => {
        const text = farbe(getComputedStyle(el).color)
        return text ? kontrast(ueber(text, fill), fill.rgb) : 0
      }))
      : 0
    const rahmenSichtbar = Boolean(rahmen && rahmen.a >= 0.05)
    const rahmenKontrast = fill && hinter
      ? (rahmenSichtbar && rahmen
        ? Math.min(kontrast(ueber(rahmen, fill), fill.rgb), kontrast(ueber(rahmen, hinter), hinter.rgb))
        : kontrast(ueber(fill, hinter), hinter.rgb))
      : 0
    const box = chip.getBoundingClientRect()
    return {
      id: chip.getAttribute('data-timeline-tag'),
      zustand: chip.getAttribute('aria-current') === 'date' ? 'ausgewaehlt' : (chip.getAttribute('data-plan-tag-leer') === 'ja' ? 'leer' : 'befuellt'),
      schriftMin,
      textKontrastMin,
      rahmenKontrast,
      rahmenArt: rahmenSichtbar ? 'border' : 'fill',
      zielBreite: box.width,
      zielHoehe: box.height,
      ziel: box.width >= 44 && box.height >= 44,
    }
  }
  const tagMessen = (id) => {
    const chip = document.querySelector(`[data-rp02-route-tage] [data-timeline-tag="${id}"], [data-plan-tag-streifen] [data-timeline-tag="${id}"]`)
    const stopps = [...(chip?.querySelectorAll('[data-plan-tag-stopp]') ?? [])].filter(sichtbar).map((el) => el.textContent?.trim() ?? '')
    const restEl = [...(chip?.querySelectorAll('[data-plan-tag-weitere], [data-plan-tag-weitere-schmal]') ?? [])].find((el) => sichtbar(el))
    return {
      id,
      leer: chip?.querySelector('[data-plan-tag-frei]')?.textContent?.trim() ?? '',
      stopps,
      rest: restEl?.textContent?.trim() ?? '',
      chip: chipMessen(chip),
    }
  }
  const atlas = document.querySelector('.et-atlas')
  const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize)
  const containerBreite = atlas instanceof HTMLElement ? atlas.getBoundingClientRect().width : 0
  const breakpointPx = 30 * remPx
  return {
    remPx,
    containerBreite,
    breakpointPx,
    schmal: containerBreite > 0 && containerBreite <= breakpointPx,
    tage: document.querySelectorAll('[data-rp02-route-tage] [data-timeline-tag]').length,
    day1: tagMessen('rp02-day-1'),
    day2: tagMessen('rp02-day-2'),
    day5: tagMessen('rp02-day-5'),
    overflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    rp01: document.querySelectorAll('[data-in-deiner-reise]').length,
    touchPunkte: navigator.maxTouchPoints,
  }
}

function tagStimmt(mess, soll) {
  if (soll.anzahl === 0) return mess.leer === 'Noch frei' && mess.stopps.length === 0 && mess.rest === ''
  return mess.stopps.length === soll.sichtbar && mess.stopps.every(Boolean) && mess.rest === soll.rest
}

function chipStimmt(chip, schriftSoll) {
  return Boolean(chip && chip.schriftMin >= schriftSoll && chip.textKontrastMin >= 4.5 && chip.rahmenKontrast >= 3 && chip.ziel)
}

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
          const context = await browser.newContext({
            viewport: { width: breite.width, height: breite.height },
            hasTouch: true,
          })
          const page = await context.newPage()
          const name = `${motor.name}-${thema}-${breite.name}-${schrift}`
          try {
            await page.goto(`${origin}/?thema=${thema}&schrift=${schrift}`, { waitUntil: 'networkidle' })
            await page.waitForSelector('[data-rp02-route-tage] [data-timeline-tag]')
            const vorher = await page.evaluate(MESSUNG)
            const soll = sollwerte(vorher.schmal)
            const schriftSoll = schrift === '32' ? 24 : 12
            const chip = page.locator('[data-rp02-route-tage] [data-timeline-tag="rp02-day-3"]')
            await chip.focus()
            const fokus = await chip.evaluate((el) => el === document.activeElement)
            await page.keyboard.press('Enter')
            await page.waitForSelector('[data-timeline-tag="rp02-day-3"][aria-current="date"]')
            const nachTastatur = await page.evaluate(MESSUNG)
            const ausgewaehlt = await page.evaluate(() => {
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
              const flaecheHinter = (el) => {
                let knoten = el.parentElement
                while (knoten) {
                  const wert = farbe(getComputedStyle(knoten).backgroundColor)
                  if (wert && wert.a > 0.01) return wert
                  knoten = knoten.parentElement
                }
                return farbe(getComputedStyle(document.body).backgroundColor) || { rgb: [255, 255, 255], a: 1 }
              }
              const chip = document.querySelector('[data-timeline-tag="rp02-day-3"][aria-current="date"]')
              if (!(chip instanceof HTMLElement)) return null
              const stil = getComputedStyle(chip)
              const fill = farbe(stil.backgroundColor)
              const rahmen = farbe(stil.borderTopColor)
              const hinter = flaecheHinter(chip)
              const texte = [...chip.querySelectorAll('span')].filter((el) => sichtbar(el) && (el.textContent ?? '').trim())
              const schriftMin = texte.length ? Math.min(...texte.map((el) => parseFloat(getComputedStyle(el).fontSize))) : 0
              const textKontrastMin = fill && texte.length
                ? Math.min(...texte.map((el) => {
                  const text = farbe(getComputedStyle(el).color)
                  return text ? kontrast(ueber(text, fill), fill.rgb) : 0
                }))
                : 0
              const rahmenSichtbar = Boolean(rahmen && rahmen.a >= 0.05)
              const rahmenKontrast = fill && hinter
                ? (rahmenSichtbar && rahmen
                  ? Math.min(kontrast(ueber(rahmen, fill), fill.rgb), kontrast(ueber(rahmen, hinter), hinter.rgb))
                  : kontrast(ueber(fill, hinter), hinter.rgb))
                : 0
              const box = chip.getBoundingClientRect()
              return {
                id: 'rp02-day-3',
                zustand: 'ausgewaehlt',
                schriftMin,
                textKontrastMin,
                rahmenKontrast,
                rahmenArt: rahmenSichtbar ? 'border' : 'fill',
                zielBreite: box.width,
                zielHoehe: box.height,
                ziel: box.width >= 44 && box.height >= 44,
              }
            })
            const aktuellNachTastatur = await page.locator('[aria-current="date"]').count()
            const aufenthalt = await page.locator('[data-plan-tag-streifen] [data-timeline-tag]').count()
            await page.locator('[data-plan-tag-streifen] [data-timeline-tag="rp02-day-5"]').tap()
            await page.waitForSelector('[data-plan-tag-streifen] [data-timeline-tag="rp02-day-5"][aria-current="date"]')
            const touchAktiv = await page.locator('[data-timeline-tag="rp02-day-5"][aria-current="date"]').count()
            const chips = [vorher.day1.chip, vorher.day2.chip, vorher.day5.chip, ausgewaehlt]
            const schriftMin = Math.min(...chips.map((chipWert) => chipWert?.schriftMin ?? 0))
            const textKontrastMin = Math.min(...chips.map((chipWert) => chipWert?.textKontrastMin ?? 0))
            const rahmenKontrastMin = Math.min(...chips.map((chipWert) => chipWert?.rahmenKontrast ?? 0))
            const zielMinBreite = Math.min(...chips.map((chipWert) => chipWert?.zielBreite ?? 0))
            const zielMinHoehe = Math.min(...chips.map((chipWert) => chipWert?.zielHoehe ?? 0))
            const ok = vorher.tage === 8
              && vorher.schmal === soll.schmal
              && tagStimmt(vorher.day1, soll.day1)
              && tagStimmt(vorher.day2, soll.day2)
              && tagStimmt(vorher.day5, soll.day5)
              && chips.every((chipWert) => chipStimmt(chipWert, schriftSoll))
              && vorher.overflow && vorher.rp01 === 1
              && fokus && aktuellNachTastatur === 1 && aufenthalt === 3
              && nachTastatur.overflow && touchAktiv === 1
            if (!ok) fehl += 1
            if (breite.name === '390' && schrift === '16') {
              await page.screenshot({ path: join(AUSGABE, `${name}.png`), fullPage: false })
            }
            zeilen.push({
              name,
              ok,
              containerBreite: vorher.containerBreite,
              remPx: vorher.remPx,
              breakpointPx: vorher.breakpointPx,
              schmal: vorher.schmal,
              sichtbarMax: soll.sichtbarMax,
              day1: vorher.day1,
              day2: vorher.day2,
              day5: vorher.day5,
              soll,
              chips,
              schriftMin,
              textKontrastMin,
              rahmenKontrastMin,
              zielMinBreite,
              zielMinHoehe,
              schriftSoll,
              fokus,
              aktuellNachTastatur,
              aufenthalt,
              hasTouch: true,
              touchPunkte: vorher.touchPunkte,
              touchAktiv,
              overflow: vorher.overflow,
              rp01: vorher.rp01,
            })
            console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  container=${vorher.containerBreite.toFixed(1)} breakpoint=${vorher.breakpointPx} schmal=${vorher.schmal} stopps=${vorher.day5.stopps.length}/${soll.day5.sichtbar} rest=${vorher.day5.rest || '-'} schrift=${schriftMin} text=${textKontrastMin.toFixed(2)} rahmen=${rahmenKontrastMin.toFixed(2)} ziel=${zielMinBreite.toFixed(1)}x${zielMinHoehe.toFixed(1)} touch=${touchAktiv}`)
          } catch (fehler) {
            fehl += 1
            zeilen.push({ name, ok: false, fehler: fehler instanceof Error ? fehler.message : String(fehler) })
            console.log(`FAIL  ${name}  ${fehler instanceof Error ? fehler.message : fehler}`)
          } finally {
            await context.close()
          }
        }
      }
    }
  } finally {
    await browser.close()
  }
}

await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()
const tree = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { cwd: ROOT, encoding: 'utf8' }).trim()
writeFileSync(join(AUSGABE, 'matrix.json'), JSON.stringify({ head, tree, fehl, zeilen }, null, 2))
console.log(`Matrix: ${zeilen.length - fehl}/${zeilen.length} PASS`)
console.log(`Head: ${head}`)
console.log(`Tree: ${tree}`)
console.log(`Evidence: ${AUSGABE}`)
if (fehl > 0) process.exitCode = 1
