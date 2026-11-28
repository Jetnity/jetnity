#!/usr/bin/env node
// scripts/unsplash-ortsbilder/abnahme.mjs
//
// Browser-Abnahme der Unsplash-Ortsbilder im Arbeitsbereich gegen einen lokalen Production-Build
// (`next build` + `next start`) mit synthetischen Gastreisen aus `scripts/premium-redesign-a/fixtures.ts`.
//
// Was hier echt ist: Route `/api/travel-images`, Ortsabfrage (gegen den Loopback-Ersatz `orte-server.mjs`),
// Suche, Plausibilitätsprüfung, Zwischenspeicher, Reisekopf, Nachweis und CSS.
// Was Testdaten sind: die Antworten der Unsplash-API (`vorsatz.mjs`; es gibt keinen Schlüssel und keine
// externe Anfrage), die Bilddatei hinter `images.unsplash.com` (ein künstliches Testbild, `testbild.mjs`, im
// Browser umgeleitet) und der erfundene Fotograf «Erika Testbild».
//
//   node scripts/unsplash-ortsbilder/abnahme.mjs --base http://127.0.0.1:3470 --out /tmp/uo/shots \
//     --fixtures /tmp/pra/fixtures --aufrufe /tmp/unsplash-ortsbilder/aufrufe.jsonl \
//     --orte /tmp/unsplash-ortsbilder/orte.jsonl --server /tmp/unsplash-ortsbilder/server.log
//
// Jede Messung steht als PASS oder FAIL im Protokoll. Ein nicht gemessener Wert ist nie PASS.
// Kontrastgrenze 4,5 : 1 für alle Texte im Reisekopf, ungerundet, am schlechtesten Pixel.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { testbild } from './testbild.mjs'

function argument(name, standard) {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : standard
}

const BASIS = argument('base', 'http://127.0.0.1:3470')
const AUS = argument('out', '/tmp/unsplash-ortsbilder/shots')
const FIXTURES = argument('fixtures', '/tmp/pra/fixtures')
const AUFRUFE = argument('aufrufe', '/tmp/unsplash-ortsbilder/aufrufe.jsonl')
const ORTE = argument('orte', '/tmp/unsplash-ortsbilder/orte.jsonl')
const SERVERLOG = argument('server', '/tmp/unsplash-ortsbilder/server.log')
const SCHLUESSEL = process.env.UNSPLASH_TEST_KEY ?? 'lokal-testschluessel-4711-nur-fixture'
const CHROME = process.env.CHROME_PFAD ?? '/opt/google/chrome/chrome'
const BILDER_ORDNER = 'public/images/organisieren'
const THEMA_SCHLUESSEL = 'jetnity:workspace-theme:v1'
const GRENZE = 4.5

const BREITEN = [
  { name: '390', width: 390, height: 844, telefon: true },
  { name: '1440', width: 1440, height: 900, telefon: false },
]
const THEMEN = ['light', 'dark']

const urteile = []
function urteil(name, bestanden, detail = '') {
  urteile.push({ name, ergebnis: bestanden ? 'PASS' : 'FAIL', detail })
  console.log(`${bestanden ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

function laden(name) {
  const datei = JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'))
  return { id: datei.id, schluessel: datei.schluessel, roh: JSON.parse(datei.roh) }
}

function bali() {
  const graz = laden('graz')
  const roh = structuredClone(graz.roh)
  roh.title = 'Zwei Wochen Bali'
  roh.stages = roh.stages.map((etappe) => ({ ...etappe, name: 'Bali', countryCode: 'ID', placeId: 'geonames:1650535', latitude: -8.33333, longitude: 115.16667 }))
  return { ...graz, roh: JSON.stringify(roh) }
}

function szenarien() {
  const graz = laden('graz')
  const lissabon = laden('lissabon')
  const zermatt = laden('zermatt')
  return [
    { name: 'foto', reise: { ...graz, roh: JSON.stringify(graz.roh) }, erwartet: { art: 'unsplash', alt: 'Foto von Graz, Österreich', text: 'Foto: Erika Testbild auf Unsplash' } },
    { name: 'illustration', reise: bali(), erwartet: { art: 'illustration', alt: /^KI-Illustration:/, text: 'KI-Illustration, kein Foto' } },
    { name: 'katalog', reise: { ...lissabon, roh: JSON.stringify(lissabon.roh) }, erwartet: { art: null, bild: '/images/organisieren/lisbon-commons.jpg' } },
    { name: 'neutral', reise: { ...zermatt, roh: JSON.stringify(zermatt.roh) }, erwartet: { art: null, bild: '/images/organisieren/reiseatlas.webp' } },
  ]
}

/** Läuft im Browser: sammelt alle sichtbaren Textzeilen des Reisekopfs und macht sie unsichtbar für die Aufnahme. */
async function textVorbereiten() {
  const kopf = document.querySelector('.reisekopf')
  if (!kopf) return { fehler: 'kein Reisekopf' }
  kopf.scrollIntoView({ block: 'center', behavior: 'instant' })
  await new Promise((fertig) => requestAnimationFrame(() => requestAnimationFrame(fertig)))
  const kopfRahmen = kopf.getBoundingClientRect()
  const farbeLesen = (farbe) => {
    const treffer = farbe.match(/rgba?\(([^)]+)\)/)
    if (!treffer) return null
    const teile = treffer[1].split(/[ ,/]+/).filter(Boolean).map(Number)
    return { r: teile[0], g: teile[1], b: teile[2], a: teile[3] ?? 1 }
  }
  const elemente = []
  const walker = document.createTreeWalker(kopf, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const knoten = walker.currentNode
    if (!knoten.textContent || !knoten.textContent.trim()) continue
    const element = knoten.parentElement
    if (!element || element.closest('svg, .sr-only, [hidden]')) continue
    if (element.closest('[aria-hidden="true"]') && !element.closest('.reisekopf-nennung')) continue
    const rahmen = element.getBoundingClientRect()
    if (rahmen.width <= 2 && rahmen.height <= 2) continue
    if (element.closest('details:not([open])') && !element.closest('summary')) continue
    const stil = getComputedStyle(element)
    if (stil.visibility === 'hidden' || stil.display === 'none') continue
    const bereich = document.createRange()
    bereich.selectNodeContents(knoten)
    const zeilen = [...bereich.getClientRects()].filter((r) => r.width > 1 && r.height > 1)
    const farbe = farbeLesen(stil.color)
    if (!zeilen.length || !farbe) continue
    elemente.push({
      text: knoten.textContent.trim().slice(0, 48),
      groesse: parseFloat(stil.fontSize),
      nennung: Boolean(element.closest('.reisekopf-nennung')),
      farbe,
      zeilen: zeilen.map((r) => ({ x: r.x - kopfRahmen.x, y: r.y - kopfRahmen.y, w: r.width, h: r.height })),
    })
  }
  const ersatz = document.createElement('style')
  ersatz.id = 'abnahme-text-aus'
  ersatz.textContent = '.reisekopf *, .reisekopf { transition: none !important; animation: none !important; color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; }'
  document.head.append(ersatz)
  await new Promise((fertig) => requestAnimationFrame(() => requestAnimationFrame(fertig)))
  return { elemente }
}

async function pixelKontrast(seite, elemente, png) {
  return seite.evaluate(
    async ({ liste, base64 }) => {
      const bild = new Image()
      bild.src = `data:image/png;base64,${base64}`
      await bild.decode()
      const leinwand = document.createElement('canvas')
      leinwand.width = bild.width
      leinwand.height = bild.height
      const kontext = leinwand.getContext('2d', { willReadFrequently: true })
      kontext.drawImage(bild, 0, 0)
      const leuchtdichte = (r, g, b) => {
        const l = [r, g, b].map((k) => {
          const v = k / 255
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
      }
      return liste.map((eintrag) => {
        let schlechtester = Infinity
        for (const zeile of eintrag.zeilen) {
          const x = Math.max(0, Math.floor(zeile.x))
          const y = Math.max(0, Math.floor(zeile.y))
          const w = Math.min(leinwand.width - x, Math.ceil(zeile.w))
          const h = Math.min(leinwand.height - y, Math.ceil(zeile.h))
          if (w <= 0 || h <= 0) continue
          const daten = kontext.getImageData(x, y, w, h).data
          for (let i = 0; i < daten.length; i += 4) {
            const a = eintrag.farbe.a
            const r = eintrag.farbe.r * a + daten[i] * (1 - a)
            const g = eintrag.farbe.g * a + daten[i + 1] * (1 - a)
            const b = eintrag.farbe.b * a + daten[i + 2] * (1 - a)
            const lv = leuchtdichte(r, g, b)
            const lh = leuchtdichte(daten[i], daten[i + 1], daten[i + 2])
            const verhaeltnis = (Math.max(lv, lh) + 0.05) / (Math.min(lv, lh) + 0.05)
            if (verhaeltnis < schlechtester) schlechtester = verhaeltnis
          }
        }
        return { text: eintrag.text, nennung: eintrag.nennung, groesse: eintrag.groesse, roh: Number.isFinite(schlechtester) ? schlechtester : null }
      })
    },
    { liste: elemente, base64: png.toString('base64') },
  )
}

/** Schlechtester Kontrast je Textzeile des Reisekopfs im aktuellen Zustand. */
async function kopfKontrast(seite) {
  const vorbereitung = await seite.evaluate(textVorbereiten)
  if (vorbereitung.fehler) return { fehler: vorbereitung.fehler, werte: [] }
  const png = await seite.locator('.reisekopf').screenshot()
  await seite.evaluate(() => document.getElementById('abnahme-text-aus')?.remove())
  await seite.waitForTimeout(350)
  return { werte: await pixelKontrast(seite, vorbereitung.elemente, png) }
}

/** Läuft im Browser: Geometrie von Reisekopf, Nennung und ⓘ. */
function geometrie() {
  const rechteck = (element) => {
    if (!element) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }
  }
  const schneiden = (a, b) => Boolean(a && b && a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b)
  const kopf = document.querySelector('.reisekopf')
  const nennung = document.querySelector('.reisekopf-nennung')
  const knopf = document.querySelector('.reisekopf .bildnachweis-knopf')
  const bild = document.querySelector('.reisekopf-grund img')
  const grund = document.querySelector('.reisekopf-grund')
  const kopfR = rechteck(kopf)
  const nennungR = rechteck(nennung)
  const sichtbareKnoten = (wurzel) => {
    const knoten = []
    if (!wurzel) return knoten
    const walker = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const text = walker.currentNode
      if (text.textContent && !text.parentElement?.closest('.sr-only')) knoten.push(text)
    }
    return knoten
  }
  const zeilen = sichtbareKnoten(nennung).flatMap((text) => {
    const bereich = document.createRange()
    bereich.selectNodeContents(text)
    return [...bereich.getClientRects()].filter((r) => r.width > 1 && r.height > 1).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }))
  })
  return {
    dokumentBreite: document.documentElement.scrollWidth,
    fensterBreite: window.innerWidth,
    koerperBreite: document.body.scrollWidth,
    kopf: kopfR,
    kopfUeberlauf: kopf ? kopf.scrollWidth - kopf.clientWidth : null,
    nennung: nennungR,
    nennungText: nennung ? sichtbareKnoten(nennung).map((text) => text.textContent).join('').replace(/\s+/g, ' ').trim() : null,
    nennungSchrift: nennung ? parseFloat(getComputedStyle(nennung).fontSize) : null,
    nennungUeberlauf: nennung ? nennung.scrollWidth - nennung.clientWidth : null,
    nennungKuerzung: nennung ? getComputedStyle(nennung).textOverflow : null,
    nennungInKopf: Boolean(nennungR && kopfR && nennungR.x >= kopfR.x - 0.5 && nennungR.r <= kopfR.r + 0.5 && nennungR.y >= kopfR.y - 0.5 && nennungR.b <= kopfR.b + 0.5),
    nennungSchneidetKnopf: zeilen.some((zeile) => schneiden(zeile, rechteck(knopf))),
    nennungLetzteZeileRechts: zeilen.length ? Math.max(...zeilen.map((zeile) => zeile.r)) : null,
    knopf: rechteck(knopf),
    knopfInKopf: Boolean(rechteck(knopf) && kopfR && rechteck(knopf).r <= kopfR.r + 0.5 && rechteck(knopf).b <= kopfR.b + 0.5),
    nennungArt: nennung?.getAttribute('data-bildnennung') ?? null,
    links: nennung
      ? [...nennung.querySelectorAll('a')].map((a) => ({ text: a.childNodes[0]?.textContent?.trim() ?? '', href: a.href, ziel: a.target, rel: a.rel, hoehe: a.getBoundingClientRect().height }))
      : [],
    bildAlt: bild ? bild.getAttribute('alt') : null,
    bildSrc: bild ? bild.getAttribute('src') : null,
    bildGeladen: bild ? bild.complete && bild.naturalWidth > 0 : null,
    grundVersteckt: grund ? grund.getAttribute('aria-hidden') : null,
    thema: document.querySelector('[data-workspace-theme]')?.getAttribute('data-workspace-theme') ?? null,
  }
}

async function neuerKontext(browser, breite, thema, reise, netz, bildDaten) {
  const kontext = await browser.newContext({
    viewport: { width: breite.width, height: breite.height },
    isMobile: breite.telefon,
    hasTouch: breite.telefon,
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
    deviceScaleFactor: 1,
  })
  await kontext.addInitScript(
    ({ schluessel, wert, themaSchluessel, wunsch }) => {
      try {
        localStorage.setItem(schluessel, wert)
        if (wunsch === 'dark') localStorage.setItem(themaSchluessel, 'dark')
      } catch { /* ignorieren */ }
    },
    { schluessel: reise.schluessel, wert: reise.roh, themaSchluessel: THEMA_SCHLUESSEL, wunsch: thema },
  )
  await kontext.route('https://images.unsplash.com/**', (route) => {
    netz.bilder.push(route.request().url())
    return route.fulfill({ status: 200, contentType: 'image/jpeg', body: bildDaten })
  })
  await kontext.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => {
    const url = route.request().url()
    if (url.startsWith('https://images.unsplash.com/')) return route.fallback()
    netz.fremd.push(url)
    return route.abort()
  })
  return kontext
}

function netzBeobachten(seite, netz) {
  seite.on('request', (anfrage) => {
    const url = anfrage.url()
    netz.alle.push(url)
    if (url.includes(SCHLUESSEL) || JSON.stringify(anfrage.headers()).includes(SCHLUESSEL) || (anfrage.postData() ?? '').includes(SCHLUESSEL)) netz.schluesselGesendet += 1
    if (new URL(url).hostname === 'api.unsplash.com') netz.direkt += 1
  })
  seite.on('response', async (antwort) => {
    try {
      const url = new URL(antwort.url())
      if (url.origin !== BASIS) return
      const typ = antwort.request().resourceType()
      if (!['document', 'script', 'xhr', 'fetch', 'stylesheet'].includes(typ)) return
      netz.geprueft += 1
      if ((await antwort.text()).includes(SCHLUESSEL)) netz.schluesselInAntwort += 1
    } catch { /* Antwort nicht lesbar (z. B. Weiterleitung): nicht gezählt */ }
  })
}

async function main() {
  mkdirSync(AUS, { recursive: true })
  const browser = await chromium.launch({ executablePath: CHROME })
  const bildDaten = await testbild(browser)
  const netz = { alle: [], bilder: [], fremd: [], schluesselGesendet: 0, direkt: 0, geprueft: 0, schluesselInAntwort: 0 }
  const messwerte = []
  const kontrastZeilen = []

  for (const szenario of szenarien()) {
    for (const breite of BREITEN) {
      for (const thema of THEMEN) {
        const marke = `${szenario.name}-${breite.name}-${thema}`
        const kontext = await neuerKontext(browser, breite, thema, szenario.reise, netz, bildDaten)
        const seite = await kontext.newPage()
        netzBeobachten(seite, netz)
        const bilderVorher = netz.bilder.length
        await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
        await seite.goto(`${BASIS}/reisen/${szenario.reise.id}`, { waitUntil: 'domcontentloaded' })
        await seite.waitForSelector('.reisekopf h1', { timeout: 30_000 })
        if (szenario.erwartet.art) await seite.waitForSelector('[data-bildnennung]', { timeout: 20_000 }).catch(() => undefined)
        else await seite.waitForTimeout(2500)
        await seite.waitForFunction(() => {
          const bild = document.querySelector('.reisekopf-grund img')
          return !bild || (bild.complete && bild.naturalWidth > 0)
        }, undefined, { timeout: 15_000 }).catch(() => undefined)
        await seite.waitForTimeout(600)
        await seite.evaluate(() => window.scrollTo(0, 0))
        const g = await seite.evaluate(geometrie)
        messwerte.push({ marke, ...g })

        urteil(`${marke}: gewünschtes Thema gesetzt (${thema})`, g.thema === thema, `gemessen ${g.thema}`)
        urteil(`${marke}: kein horizontales Scrollen`, g.dokumentBreite <= g.fensterBreite && g.koerperBreite <= g.fensterBreite && (g.kopfUeberlauf ?? 0) <= 0, `Dokument ${g.dokumentBreite}/${g.fensterBreite}, Kopf-Überlauf ${g.kopfUeberlauf}`)

        const art = szenario.erwartet.art
        if (art) {
          urteil(`${marke}: Nennung vorhanden (${art})`, g.nennungArt === art, `gemessen ${g.nennungArt}`)
          urteil(`${marke}: Text der Nennung`, g.nennungText === szenario.erwartet.text, `«${g.nennungText}»`)
          urteil(`${marke}: Nennung 12 px oder grösser`, (g.nennungSchrift ?? 0) >= 12, `${g.nennungSchrift}px`)
          urteil(`${marke}: Nennung nicht gekürzt und nicht überlaufend`, (g.nennungUeberlauf ?? 1) <= 0 && g.nennungKuerzung === 'clip', `Überlauf ${g.nennungUeberlauf}, text-overflow ${g.nennungKuerzung}`)
          urteil(`${marke}: Nennung liegt im Reisekopf`, g.nennungInKopf)
          urteil(`${marke}: Nennung überlappt das ⓘ nicht`, !g.nennungSchneidetKnopf && g.knopfInKopf)
          if (typeof szenario.erwartet.alt === 'string') urteil(`${marke}: Alt-Text «${szenario.erwartet.alt}»`, g.bildAlt === szenario.erwartet.alt && g.grundVersteckt === null, `gemessen «${g.bildAlt}», aria-hidden ${g.grundVersteckt}`)
          else urteil(`${marke}: Alt-Text beginnt mit «KI-Illustration:»`, szenario.erwartet.alt.test(g.bildAlt ?? '') && g.grundVersteckt === null, `gemessen «${g.bildAlt}»`)
          urteil(`${marke}: Alt-Text ohne ß`, !/ß/.test(g.bildAlt ?? ''))
          if (art === 'unsplash') {
            const hostOk = (g.bildSrc ?? '').startsWith('https://images.unsplash.com/') && new URL(g.bildSrc).searchParams.get('w') === '1600'
            urteil(`${marke}: Reisekopf-Bild vom Unsplash-CDN mit 1600 px Breite`, hostOk, g.bildSrc ?? '')
            const [fotograf, plattform] = g.links
            urteil(
              `${marke}: Fotograf und Unsplash verlinkt (neuer Tab, noopener, UTM)`,
              g.links.length === 2 &&
                fotograf.href.startsWith('https://unsplash.com/@erikatestbild') && fotograf.href.includes('utm_source=jetnity') && fotograf.href.includes('utm_medium=referral') &&
                plattform.href.startsWith('https://unsplash.com/') && plattform.href.includes('utm_source=jetnity') &&
                g.links.every((link) => link.ziel === '_blank' && /noopener/.test(link.rel) && /noreferrer/.test(link.rel)),
              JSON.stringify(g.links.map((link) => link.href)),
            )
          } else {
            urteil(`${marke}: Illustration aus dem freigegebenen Bestand, nicht als Foto`, g.bildSrc === '/images/bali.png', g.bildSrc ?? '')
          }
        } else {
          urteil(`${marke}: Bild ${szenario.erwartet.bild}, keine Nennung, kein Unsplash-Bild geladen`, g.nennungArt === null && g.bildSrc === szenario.erwartet.bild && netz.bilder.length === bilderVorher, `Bild ${g.bildSrc}, Unsplash-Bilder ${netz.bilder.length - bilderVorher}`)
          urteil(`${marke}: Katalogbild bleibt dekorativ (alt leer)`, g.bildAlt === '' && g.grundVersteckt === 'true', `alt «${g.bildAlt}», aria-hidden ${g.grundVersteckt}`)
        }

        await seite.screenshot({ path: join(AUS, `${marke}.png`) })

        if (art) {
          const kontrast = await kopfKontrast(seite)
          const zeilen = kontrast.werte
          const gemessen = zeilen.filter((w) => w.roh != null)
          const schlechtester = gemessen.length ? Math.min(...gemessen.map((w) => w.roh)) : null
          const nennungsZeilen = gemessen.filter((w) => w.nennung)
          const schlechtesteNennung = nennungsZeilen.length ? Math.min(...nennungsZeilen.map((w) => w.roh)) : null
          kontrastZeilen.push({ marke, schlechtester, schlechtesteNennung, zeilen: zeilen.length, ungemessen: zeilen.filter((w) => w.roh == null).map((w) => w.text) })
          urteil(
            `${marke}: Kontrast aller Texte im Reisekopf ≥ ${GRENZE} : 1 (Pixel)`,
            schlechtester != null && schlechtester >= GRENZE && zeilen.every((w) => w.roh != null) && nennungsZeilen.length > 0,
            `schlechtester ${schlechtester?.toFixed(2)}, Nennung ${schlechtesteNennung?.toFixed(2)}, ${zeilen.length} Zeilen`,
          )
        }

        if (art === 'unsplash' || art === 'illustration') {
          await seite.locator('.reisekopf .bildnachweis-knopf').click()
          await seite.waitForSelector('.bildnachweis-feld:not([hidden])')
          const feld = await seite.evaluate(() => {
            const el = document.querySelector('.bildnachweis-feld')
            const r = el.getBoundingClientRect()
            const sichtbar = (knoten) => {
              const kopie = knoten.cloneNode(true)
              kopie.querySelectorAll('.sr-only').forEach((x) => x.remove())
              return kopie.textContent.replace(/\s+/g, ' ').trim()
            }
            const text = [...el.querySelectorAll('dl > div')].map((zeile) => `${sichtbar(zeile.querySelector('dt'))} ${sichtbar(zeile.querySelector('dd'))}`).join(' | ')
            return { x: r.x, r: r.right, b: r.bottom, text, dokumentBreite: document.documentElement.scrollWidth, fensterBreite: window.innerWidth, links: [...el.querySelectorAll('a')].map((a) => a.href) }
          })
          urteil(`${marke}: geöffnetes ⓘ liegt im Fenster, kein horizontales Scrollen`, feld.x >= 0 && feld.r <= feld.fensterBreite && feld.dokumentBreite <= feld.fensterBreite, `x ${Math.round(feld.x)}, rechts ${Math.round(feld.r)} von ${feld.fensterBreite}`)
          if (art === 'unsplash') {
            urteil(`${marke}: ⓘ nennt Urheber (verlinkt), Quelle «Unsplash», Lizenz`, /Urheber Erika Testbild/.test(feld.text) && /Quelle Unsplash/.test(feld.text) && /Lizenz Unsplash-Lizenz/.test(feld.text) && feld.links.some((link) => link === 'https://unsplash.com/license'), feld.text)
          } else {
            urteil(`${marke}: ⓘ nennt «KI-Illustration, kein Foto»`, /KI-Illustration, kein Foto/.test(feld.text), feld.text.slice(0, 120))
          }
          await seite.screenshot({ path: join(AUS, `${marke}-nachweis.png`) })
          await seite.keyboard.press('Escape')
        }
        await kontext.close()
      }
    }
  }

  // Kontrast der neuen Nennungszeile auf jedem mitgelieferten Reisebild (schlechtester Pixel), 320/390/1440 px.
  const bilder = readdirSync(BILDER_ORDNER).filter((datei) => /\.(webp|jpg|jpeg|png)$/i.test(datei)).sort()
  const graz = szenarien()[0].reise
  const alleBilder = []
  for (const breite of [{ name: '320', width: 320, height: 640, telefon: true }, ...BREITEN]) {
    for (const thema of THEMEN) {
      const kontext = await neuerKontext(browser, breite, thema, graz, netz, bildDaten)
      const seite = await kontext.newPage()
      await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
      await seite.goto(`${BASIS}/reisen/${graz.id}`, { waitUntil: 'domcontentloaded' })
      await seite.waitForSelector('[data-bildnennung="unsplash"]', { timeout: 20_000 })
      await seite.waitForTimeout(800)
      for (const datei of bilder) {
        await seite.evaluate(async (pfad) => {
          const bild = document.querySelector('.reisekopf-grund img')
          bild.removeAttribute('srcset')
          bild.src = pfad
          await bild.decode().catch(() => undefined)
        }, `/images/organisieren/${datei}`)
        const kontrast = await kopfKontrast(seite)
        const gemessen = kontrast.werte.filter((w) => w.roh != null)
        const nennung = gemessen.filter((w) => w.nennung)
        alleBilder.push({
          breite: breite.name,
          thema,
          bild: datei,
          schlechtester: gemessen.length ? Math.min(...gemessen.map((w) => w.roh)) : null,
          schlechtesteNennung: nennung.length ? Math.min(...nennung.map((w) => w.roh)) : null,
          zeilen: kontrast.werte.length,
          ungemessen: kontrast.werte.filter((w) => w.roh == null).length,
        })
      }
      await kontext.close()
    }
  }
  const gemesseneBilder = alleBilder.filter((e) => e.schlechtesteNennung != null)
  const schlechtesterBild = gemesseneBilder.reduce((a, b) => (b.schlechtesteNennung < a.schlechtesteNennung ? b : a), gemesseneBilder[0])
  urteil(
    `Nennungszeile: Kontrast ≥ ${GRENZE} : 1 auf allen ${bilder.length} mitgelieferten Reisebildern (320/390/1440 px, hell und dunkel)`,
    gemesseneBilder.length === alleBilder.length && alleBilder.length > 0 && alleBilder.every((e) => e.schlechtester != null && e.schlechtester >= GRENZE && e.ungemessen === 0),
    `schlechtester Wert der Nennung ${schlechtesterBild?.schlechtesteNennung?.toFixed(2)} (${schlechtesterBild?.breite} px, ${schlechtesterBild?.thema}, ${schlechtesterBild?.bild}); schlechtester Wert aller Zeilen ${Math.min(...alleBilder.map((e) => e.schlechtester ?? 0)).toFixed(2)}; ${alleBilder.length} Messungen`,
  )

  // Schlüssel, Aufrufe und Zwischenspeicher.
  const aufrufe = existsSync(AUFRUFE) ? readFileSync(AUFRUFE, 'utf8').trim().split('\n').filter(Boolean).map((zeile) => JSON.parse(zeile)) : []
  const orte = existsSync(ORTE) ? readFileSync(ORTE, 'utf8').trim().split('\n').filter(Boolean).map((zeile) => JSON.parse(zeile)) : []
  const suchen = aufrufe.map((aufruf) => aufruf.suche).sort()
  urteil('Zwischenspeicher: je Ort genau eine Suche trotz vieler Seitenaufrufe und frischer Browser', JSON.stringify(suchen) === JSON.stringify(['Bali Indonesia', 'Graz Austria']), JSON.stringify(suchen))
  const gelesen = orte.map((eintrag) => eintrag.filter).sort()
  urteil(
    'Ortsabfrage: je Ort genau eine Lesung der Referenz (nur lesend), nie für Ziele mit Katalogbild',
    JSON.stringify(gelesen) === JSON.stringify(['in.(geonames:1650535)', 'in.(geonames:2657896)', 'in.(geonames:2778067)']) && orte.every((eintrag) => eintrag.methode === 'GET' && eintrag.pfad === '/rest/v1/places'),
    JSON.stringify(gelesen),
  )
  urteil('Anfrage an Unsplash: Schlüssel im Kopf Authorization, nie in der Adresse', aufrufe.length > 0 && aufrufe.every((aufruf) => aufruf.authorization === 'ok' && aufruf.schluesselInAdresse === false), `${aufrufe.length} Aufrufe`)
  urteil('Anfrage an Unsplash: Querformat, hoher Filter, 12 Treffer', aufrufe.every((aufruf) => aufruf.parameter.orientation === 'landscape' && aufruf.parameter.content_filter === 'high' && aufruf.parameter.per_page === '12'))
  urteil('Browser: nie eine Anfrage direkt an api.unsplash.com', netz.direkt === 0, `${netz.direkt}`)
  urteil('Browser: nie eine Fremdanfrage ausser dem Unsplash-CDN', netz.fremd.length === 0, netz.fremd.slice(0, 3).join(', '))
  urteil('Browser: Schlüssel in keiner Anfrage', netz.schluesselGesendet === 0, `${netz.alle.length} Anfragen`)
  urteil('Browser: Schlüssel in keiner Antwort (Dokument, Skript, Stil, API)', netz.schluesselInAntwort === 0 && netz.geprueft > 50, `${netz.geprueft} Antworten geprüft`)
  const serverlog = existsSync(SERVERLOG) ? readFileSync(SERVERLOG, 'utf8') : ''
  urteil('Serverprotokoll enthält den Schlüssel nicht', !serverlog.includes(SCHLUESSEL), `${serverlog.length} Zeichen`)

  // Eingaben des Clients erzeugen nie eine Suche.
  const vorher = aufrufe.length
  const abfragen = [
    '/api/travel-images?place=geonames:999999999&country=AT',
    '/api/travel-images?place=geonames:2778067&country=DE',
    '/api/travel-images?place=geonames:2778067&country=AT&name=Paris',
    '/api/travel-images?place=Paris&country=FR',
    '/api/travel-images?place=geonames:1%3B%20drop&country=AT',
  ]
  const status = []
  for (const abfrage of abfragen) {
    const antwort = await fetch(`${BASIS}${abfrage}`)
    status.push(`${antwort.status}`)
  }
  const nachher = existsSync(AUFRUFE) ? readFileSync(AUFRUFE, 'utf8').trim().split('\n').filter(Boolean).length : 0
  urteil('Eingaben: unbekannter Ort, Land-Widerspruch, fremder Name, ungültige Kennung ergeben keine Suche', nachher === vorher, `Aufrufe ${vorher} → ${nachher}, Status ${status.join('/')}`)

  await browser.close()
  const bericht = {
    basis: BASIS,
    grenze: GRENZE,
    hinweis: 'Antworten der Unsplash-API, Bilddatei und Fotograf sind Testdaten (vorsatz.mjs, testbild.mjs, «Erika Testbild»).',
    urteile,
    messwerte,
    kontrastAlleBilder: alleBilder,
    netz: { anfragen: netz.alle.length, unsplashBilder: netz.bilder.length, geprueft: netz.geprueft },
  }
  writeFileSync(join(AUS, 'messwerte.json'), JSON.stringify(bericht, null, 2))
  const durchgefallen = urteile.filter((eintrag) => eintrag.ergebnis !== 'PASS')
  console.log(`\n${urteile.length - durchgefallen.length} von ${urteile.length} Urteilen PASS, ${durchgefallen.length} FAIL`)
  if (durchgefallen.length) process.exitCode = 1
}

void main()
