#!/usr/bin/env node
// scripts/unsplash-ortsbilder/abnahme.mjs
//
// Browser-Abnahme der Unsplash-Ortsbilder (ADR-0254, ADR-0255, ADR-0256) gegen einen lokalen Production-Build
// (`next build` + `next start`): Reisekopf im Arbeitsbereich (synthetische Gastreisen aus
// `scripts/premium-redesign-a/fixtures.ts`), Hero der Startseite, Inspirationskarten der Startseite und von Entdecken.
//
// Was hier echt ist: die Routen und Seiten von Jetnity, die Ortsabfrage (gegen den Loopback-Ersatz `orte-server.mjs`),
// Suche, Plausibilitätsprüfung, Zwischenspeicher, die Meldung des Fotos an Unsplash, das ⓘ, CSS und der Verlauf.
// Was Testdaten sind: die Antworten der Unsplash-API (`vorsatz.mjs`; es gibt keinen Schlüssel und keine externe
// Anfrage), die Bilddatei hinter `images.unsplash.com` (künstliche Testbilder, `testbild.mjs`, im Browser umgeleitet)
// und der erfundene Fotograf «Erika Testbild».
//
// Es gibt genau eine Bildquelle (Unsplash). Wo kein Foto gezeigt wird (kein passender Treffer, Ausfall, Foto lädt nicht),
// steht das neutrale Jetnity-Motiv `.jet-motiv`: still, ohne ⓘ, ohne Nennung, ohne Bilddatei. Die Abnahme prüft beides.
//
//   node scripts/unsplash-ortsbilder/abnahme.mjs --modus normal --base http://127.0.0.1:3470 --out /tmp/uo/shots
//   node scripts/unsplash-ortsbilder/abnahme.mjs --modus ausfall ...   (Server mit UNSPLASH_VORSATZ_MODUS=ausfall)
//
// Jede Messung steht als PASS oder FAIL im Protokoll. Ein nicht gemessener Wert ist nie PASS.
// Kontrast: Text mindestens 4,5 : 1, grosse Titel (ab 24 px, fett ab 18,66 px) mindestens 3 : 1, ungerundet, am
// schlechtesten Pixel jeder Textzeile (Text ausgeblendet, Textschatten aus: bewusst die strengere Messung).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { TESTBILDNAMEN, testbild, testbilder } from './testbild.mjs'

function argument(name, standard) {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : standard
}

const MODUS = argument('modus', 'normal') === 'ausfall' ? 'ausfall' : 'normal'
const BASIS = argument('base', 'http://127.0.0.1:3470')
const AUS = argument('out', `/tmp/unsplash-ortsbilder/shots-${MODUS}`)
const FIXTURES = argument('fixtures', '/tmp/pra/fixtures')
const AUFRUFE = argument('aufrufe', '/tmp/unsplash-ortsbilder/aufrufe.jsonl')
const ORTE = argument('orte', '/tmp/unsplash-ortsbilder/orte.jsonl')
const SERVERLOG = argument('server', '/tmp/unsplash-ortsbilder/server.log')
const SCHLUESSEL = process.env.UNSPLASH_TEST_KEY ?? 'lokal-testschluessel-4711-nur-fixture'
const NUR = argument('nur', '')
const CSS_DATEI = argument('css', '')
const CHROME = process.env.CHROME_PFAD ?? '/opt/google/chrome/chrome'
const THEMA_SCHLUESSEL = 'jetnity:workspace-theme:v1'
const GRENZE_TEXT = 4.5
const GRENZE_TITEL = 3
const MIN_KNOPF = 44

const BREITEN = [
  { name: '390', width: 390, height: 844, telefon: true },
  { name: '1440', width: 1440, height: 900, telefon: false },
]
const THEMEN = ['light', 'dark']
/** Testbilder, von denen für Reisekopf und Hero ein Abnahmebild entsteht (die übrigen werden nur gemessen). */
const TESTBILD_AUFNAHMEN = ['schnee', 'struktur', 'sonnenuntergang', 'gruen']
/** Ortsbilder dürfen nur vom Bild-Netzwerk von Unsplash kommen: kein Katalogbild und keine Illustration aus `/images/`, kein Commons, kein Bildserver. Marke, Symbole und Kartenbild (`/images/reiseatlas/`) sind keine Ortsbilder. */
const FREMDE_BILDDATEI = /\/images\/(?!reiseatlas\/)|\/_next\/image|wikimedia|wikipedia/i
const SICHTBARE_NENNUNG = /Unsplash|Foto:|Foto von|KI-Illustration|Illustration|Bildnachweis|Fotograf|Erika Testbild/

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

const alsRoh = (reise) => ({ ...reise, roh: JSON.stringify(reise.roh) })

/** Flächen, die ein Bild mit ⓘ tragen. `ueberzug` blendet den Verlauf zur Messung der Deckung aus. */
const FLAECHEN = {
  reisekopf: {
    titel: 'Reisekopf',
    selektor: '.reisekopf',
    bild: '.reisekopf-grund img',
    bildGrund: '.reisekopf-grund',
    verlaufFarbe: '--reisekopf-verlauf',
    textZone: '.reisekopf',
  },
  hero: {
    titel: 'Hero',
    selektor: '.hs-hero',
    bild: '.hs-hero-bild img',
    bildGrund: '.hs-hero-bild',
    verlaufFarbe: '--jet-brand-900',
    textZone: '.hs-hero',
  },
}

/** Läuft im Browser: macht die Texte einer Fläche unsichtbar für die Aufnahme und liefert ihre Zeilen samt Grösse und Farbe. */
async function textVorbereiten(selektor) {
  const flaeche = document.querySelector(selektor)
  if (!flaeche) return { fehler: 'keine Fläche' }
  flaeche.scrollIntoView({ block: 'start', behavior: 'instant' })
  await new Promise((fertig) => requestAnimationFrame(() => requestAnimationFrame(fertig)))
  const rahmen = flaeche.getBoundingClientRect()
  const farbeLesen = (farbe) => {
    const treffer = farbe.match(/rgba?\(([^)]+)\)/)
    if (!treffer) return null
    const teile = treffer[1].split(/[ ,/]+/).filter(Boolean).map(Number)
    return { r: teile[0], g: teile[1], b: teile[2], a: teile[3] ?? 1 }
  }
  const elemente = []
  const walker = document.createTreeWalker(flaeche, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const knoten = walker.currentNode
    if (!knoten.textContent || !knoten.textContent.trim()) continue
    const element = knoten.parentElement
    if (!element || element.closest('svg, .sr-only, [hidden], .bildnachweis')) continue
    if (element.closest('[aria-hidden="true"]')) continue
    const r = element.getBoundingClientRect()
    if (r.width <= 2 && r.height <= 2) continue
    const stil = getComputedStyle(element)
    if (stil.visibility === 'hidden' || stil.display === 'none' || element.checkVisibility?.({ contentVisibilityAuto: true, visibilityProperty: true }) === false) continue
    const bereich = document.createRange()
    bereich.selectNodeContents(knoten)
    const zeilen = [...bereich.getClientRects()].filter((z) => z.width > 1 && z.height > 1)
    const farbe = farbeLesen(stil.color)
    if (!zeilen.length || !farbe) continue
    elemente.push({
      text: knoten.textContent.trim().slice(0, 48),
      groesse: parseFloat(stil.fontSize),
      fett: Number(stil.fontWeight) >= 600,
      farbe,
      zeilen: zeilen.map((z) => ({ x: z.x - rahmen.x, y: z.y - rahmen.y, w: z.width, h: z.height })),
    })
  }
  const ersatz = document.createElement('style')
  ersatz.id = 'abnahme-text-aus'
  ersatz.textContent = `${selektor} *, ${selektor} { transition: none !important; animation: none !important; color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; caret-color: transparent !important; }`
  document.head.append(ersatz)
  await new Promise((fertig) => requestAnimationFrame(() => requestAnimationFrame(fertig)))
  return { elemente }
}

/** Läuft im Browser: schlechtester Kontrast je Textzeile aus der Aufnahme ohne Text. */
async function pixelKontrast({ liste, base64 }) {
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
    const gross = eintrag.groesse >= 24 || (eintrag.groesse >= 18.66 && eintrag.fett)
    return { text: eintrag.text, groesse: eintrag.groesse, gross, roh: Number.isFinite(schlechtester) ? schlechtester : null }
  })
}

/** Schlechtester Kontrast je Textzeile der Fläche im aktuellen Zustand. */
async function flaechenKontrast(seite, flaeche) {
  const vorbereitung = await seite.evaluate(textVorbereiten, flaeche.selektor)
  if (vorbereitung.fehler) return { fehler: vorbereitung.fehler, werte: [] }
  const png = await seite.locator(flaeche.selektor).first().screenshot()
  await seite.evaluate(() => document.getElementById('abnahme-text-aus')?.remove())
  await seite.waitForTimeout(250)
  const werte = await seite.evaluate(pixelKontrast, { liste: vorbereitung.elemente, base64: png.toString('base64') })
  return { werte }
}

function kontrastUrteil(werte) {
  const gemessen = werte.filter((w) => w.roh != null)
  const verfehlt = gemessen.filter((w) => w.roh < (w.gross ? GRENZE_TITEL : GRENZE_TEXT))
  const text = gemessen.filter((w) => !w.gross)
  const titel = gemessen.filter((w) => w.gross)
  return {
    bestanden: werte.length > 0 && gemessen.length === werte.length && verfehlt.length === 0 && text.length > 0 && titel.length > 0,
    schlechtesterText: text.length ? Math.min(...text.map((w) => w.roh)) : null,
    schlechtesterTitel: titel.length ? Math.min(...titel.map((w) => w.roh)) : null,
    zeilen: werte.length,
    verfehlt: verfehlt.map((w) => `${w.text} ${w.roh.toFixed(2)}`),
  }
}

/**
 * Der Hero ist auf dem Telefon höher als das Fenster; eine Elementaufnahme zeigt den Teil ausserhalb des Fensters ohne
 * Verlauf. Für Aufnahme und Deckung wird das Fenster deshalb kurz hoch gestellt (die Breite und damit der Umbruch bleiben).
 */
async function mitVollerHoehe(seite, aufgabe) {
  const alt = seite.viewportSize()
  await seite.setViewportSize({ width: alt.width, height: Math.max(alt.height, 1600) })
  await seite.waitForTimeout(200)
  try {
    return await aufgabe()
  } finally {
    await seite.setViewportSize(alt)
    await seite.waitForTimeout(200)
  }
}

/** Stellen (Anteil der Breite, Anteil der Höhe), an denen die Deckung gemessen wird: nur dort, wo kein deckendes Bauteil liegt. */
const STELLEN_WAAGRECHT = [[0.1, 0.5], [0.5, 0.5], [0.9, 0.5]]
const STELLEN_HERO_TELEFON = [[0.5, 0.03], [0.5, 0.3], [0.5, 0.97]]

/**
 * Effektive Deckung des Verlaufs: Foto ausgeblendet und der Grund weiss, dann ist jedes Pixel `weiss · (1 − α) + Farbe · α`
 * und α unabhängig vom Foto ablesbar. Symbole, Schaltflächen, Suchfeld und Zusagen sind dafür ausgeblendet, damit nur der
 * Verlauf gemessen wird.
 */
async function deckung(seite, flaeche, stellen = STELLEN_WAAGRECHT) {
  const vorbereitung = await seite.evaluate(textVorbereiten, flaeche.selektor)
  if (vorbereitung.fehler) return null
  await seite.evaluate((regel) => {
    const stil = document.createElement('style')
    stil.id = 'abnahme-weiss'
    stil.textContent = regel
    document.head.append(stil)
  }, `${flaeche.bild}, ${flaeche.selektor} :is(svg, button, summary, a, input, form, .hs-suchkarte, .hs-chip, .bildnachweis) { visibility: hidden !important } ${flaeche.selektor}, ${flaeche.bildGrund} { background: #fff !important }`)
  await seite.waitForTimeout(250)
  const aufnahme = await seite.locator(flaeche.selektor).first().screenshot()
  await seite.evaluate(() => {
    document.getElementById('abnahme-weiss')?.remove()
    document.getElementById('abnahme-text-aus')?.remove()
  })
  await seite.waitForTimeout(250)
  const farbe = await seite.evaluate((name) => {
    const wert = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || getComputedStyle(document.querySelector('.reisekopf, .hs-hero') ?? document.body).getPropertyValue(name).trim()
    return wert.split(/\s+/).map(Number)
  }, flaeche.verlaufFarbe)
  return seite.evaluate(
    async ({ base64, grundfarbe, orte }) => {
      const bild = new Image()
      bild.src = `data:image/png;base64,${base64}`
      await bild.decode()
      const leinwand = document.createElement('canvas')
      leinwand.width = bild.width
      leinwand.height = bild.height
      const kontext = leinwand.getContext('2d', { willReadFrequently: true })
      kontext.drawImage(bild, 0, 0)
      return orte.map(([anteil, hoehenAnteil]) => {
        const x = Math.max(0, Math.round(bild.width * anteil) - 6)
        const y = Math.max(0, Math.min(bild.height - 12, Math.round(bild.height * hoehenAnteil) - 6))
        const daten = kontext.getImageData(x, y, 12, 12).data
        let summe = 0
        let anzahl = 0
        for (let i = 0; i < daten.length; i += 4) {
          for (let k = 0; k < 3; k += 1) {
            summe += (255 - daten[i + k]) / (255 - grundfarbe[k])
            anzahl += 1
          }
        }
        return { anteil, hoehe: hoehenAnteil, alpha: anzahl ? Math.max(0, Math.min(1, summe / anzahl)) : null }
      })
    },
    { base64: aufnahme.toString('base64'), grundfarbe: farbe, orte: stellen },
  )
}

/** Läuft im Browser: Geometrie, sichtbarer Text und ⓘ jeder Fläche, die `selektor` trifft. */
function flaechenMessen({ selektor, bild, nennung }) {
  const rechteck = (element) => {
    if (!element) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }
  }
  const schneiden = (a, b) => Boolean(a && b && a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b)
  const flaechen = [...document.querySelectorAll(selektor)]
  return {
    dokumentBreite: document.documentElement.scrollWidth,
    fensterBreite: window.innerWidth,
    thema: document.querySelector('[data-workspace-theme]')?.getAttribute('data-workspace-theme') ?? null,
    flaechen: flaechen.map((flaeche) => {
      const bildElement = flaeche.querySelector(bild) ?? flaeche.querySelector('img')
      const knoepfe = [...flaeche.querySelectorAll('.bildnachweis-knopf')]
      const knopf = knoepfe[0] ?? null
      const huelle = knopf?.closest('.bildnachweis') ?? null
      const scheibe = knopf?.querySelector('svg') ?? null
      const bildR = rechteck(bildElement)
      const zeilen = []
      const walker = document.createTreeWalker(flaeche, NodeFilter.SHOW_TEXT)
      const sichtbar = []
      while (walker.nextNode()) {
        const knoten = walker.currentNode
        if (!knoten.textContent?.trim()) continue
        const element = knoten.parentElement
        if (!element || element.closest('svg, .sr-only, [hidden]')) continue
        const stil = getComputedStyle(element)
        if (stil.visibility === 'hidden' || stil.display === 'none' || element.checkVisibility?.({ contentVisibilityAuto: true, visibilityProperty: true }) === false) continue
        sichtbar.push(knoten.textContent.trim())
        const bereich = document.createRange()
        bereich.selectNodeContents(knoten)
        for (const z of bereich.getClientRects()) if (z.width > 1 && z.height > 1) zeilen.push({ x: z.x, y: z.y, r: z.right, b: z.bottom })
      }
      const scheibeR = rechteck(scheibe)
      const knopfR = rechteck(knopf)
      const motivElement = flaeche.querySelector('[data-ortsmotiv]')
      const motivStil = motivElement ? getComputedStyle(motivElement) : null
      return {
        bildAnzahl: flaeche.querySelectorAll('img').length,
        motive: flaeche.querySelectorAll('[data-ortsmotiv]').length,
        motiv: motivElement
          ? {
              rect: rechteck(motivElement),
              ariaHidden: motivElement.getAttribute('aria-hidden') === 'true',
              alt: motivElement.getAttribute('alt'),
              hintergrund: motivStil.backgroundImage,
              flaecheRect: rechteck(motivElement.parentElement),
              flaechenBreite: rechteck(flaeche).w,
            }
          : null,
        bild: bildElement
          ? {
              src: bildElement.getAttribute('src'),
              aktuell: bildElement.currentSrc,
              alt: bildElement.getAttribute('alt'),
              geladen: bildElement.complete && bildElement.naturalWidth > 0,
              breite: bildElement.naturalWidth,
              rect: bildR,
            }
          : null,
        knoepfe: knoepfe.length,
        knopf: knopfR,
        scheibe: scheibeR,
        scheibeBreite: scheibeR?.w ?? null,
        ecke: huelle?.getAttribute('data-ecke') ?? null,
        richtung: huelle?.getAttribute('data-richtung') ?? null,
        knopfImBild: Boolean(knopfR && bildR && knopfR.x >= bildR.x - 0.5 && knopfR.r <= bildR.r + 0.5 && knopfR.y >= bildR.y - 0.5 && knopfR.b <= bildR.b + 0.5),
        knopfImFenster: Boolean(knopfR && knopfR.x >= 0 && knopfR.r <= window.innerWidth + 0.5),
        scheibeUeberText: zeilen.some((zeile) => schneiden(zeile, scheibeR)),
        sichtbarerText: sichtbar.join(' ').replace(/\s+/g, ' ').slice(0, 400),
        sichtbareNennung: new RegExp(nennung).test(sichtbar.join(' ')),
        aria: knopf?.getAttribute('aria-label') ?? null,
      }
    }),
  }
}

/** Läuft im Browser: Text und Links des geöffneten Feldes, ohne Text für Screenreader. */
function feldMessen() {
  const feld = [...document.querySelectorAll('.bildnachweis-feld')].find((el) => !el.hidden)
  if (!feld) return null
  const r = feld.getBoundingClientRect()
  const sichtbar = (knoten) => {
    const kopie = knoten.cloneNode(true)
    kopie.querySelectorAll('.sr-only').forEach((x) => x.remove())
    return kopie.textContent.replace(/\s+/g, ' ').trim()
  }
  return {
    x: r.x,
    y: r.y,
    r: r.right,
    b: r.bottom,
    text: sichtbar(feld),
    links: [...feld.querySelectorAll('a')].map((a) => ({ text: sichtbar(a), href: a.href, ziel: a.target, rel: a.rel })),
    dokumentBreite: document.documentElement.scrollWidth,
    fensterBreite: window.innerWidth,
    fensterHoehe: window.innerHeight,
  }
}

/** Läuft im Browser: Kontrast von Weiss auf der Scheibe des ⓘ, gemessen am Foto dahinter (Zeichen ausgeblendet). */
async function scheibeMessen(selektor) {
  const knopf = document.querySelector(selektor)
  if (!knopf) return { fehler: 'kein Knopf' }
  const stil = document.createElement('style')
  stil.id = 'abnahme-zeichen-aus'
  stil.textContent = `${selektor} svg * { stroke: transparent !important }`
  document.head.append(stil)
  await new Promise((fertig) => requestAnimationFrame(() => requestAnimationFrame(fertig)))
  const r = knopf.querySelector('svg').getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
}

async function scheibenKontrast(seite, selektor) {
  const r = await seite.evaluate(scheibeMessen, selektor)
  if (r.fehler) return null
  const png = await seite.screenshot({ clip: { x: Math.max(0, r.x), y: Math.max(0, r.y), width: r.w, height: r.h } })
  await seite.evaluate(() => document.getElementById('abnahme-zeichen-aus')?.remove())
  return seite.evaluate(async (base64) => {
    const bild = new Image()
    bild.src = `data:image/png;base64,${base64}`
    await bild.decode()
    const leinwand = document.createElement('canvas')
    leinwand.width = bild.width
    leinwand.height = bild.height
    const kontext = leinwand.getContext('2d', { willReadFrequently: true })
    kontext.drawImage(bild, 0, 0)
    const mx = bild.width / 2
    const my = bild.height / 2
    const radius = Math.min(bild.width, bild.height) / 2
    const leuchtdichte = (rr, gg, bb) => {
      const l = [rr, gg, bb].map((k) => {
        const v = k / 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
    }
    let hellster = 0
    const daten = kontext.getImageData(0, 0, bild.width, bild.height).data
    for (let y = 0; y < bild.height; y += 1) {
      for (let x = 0; x < bild.width; x += 1) {
        if ((x - mx) ** 2 + (y - my) ** 2 > (radius * 0.75) ** 2) continue
        const i = (y * bild.width + x) * 4
        hellster = Math.max(hellster, leuchtdichte(daten[i], daten[i + 1], daten[i + 2]))
      }
    }
    return { verhaeltnis: (1 + 0.05) / (hellster + 0.05) }
  }, png.toString('base64'))
}

async function neuerKontext(browser, breite, thema, reise, netz, bildDaten, optionen = {}) {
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
        if (schluessel) localStorage.setItem(schluessel, wert)
        if (wunsch === 'dark') localStorage.setItem(themaSchluessel, 'dark')
      } catch { /* ignorieren */ }
    },
    { schluessel: reise?.schluessel ?? null, wert: reise?.roh ?? null, themaSchluessel: THEMA_SCHLUESSEL, wunsch: thema },
  )
  if (CSS_DATEI) {
    await kontext.addInitScript(({ css }) => {
      document.addEventListener('DOMContentLoaded', () => {
        const stil = document.createElement('style')
        stil.textContent = css
        document.head.append(stil)
      })
    }, { css: readFileSync(CSS_DATEI, 'utf8') })
  }
  await kontext.route('https://images.unsplash.com/**', (route) => {
    const url = route.request().url()
    netz.bilder.push(url)
    if (optionen.kaputt && optionen.kaputt.some((teil) => url.includes(teil))) return route.fulfill({ status: 404, contentType: 'text/plain', body: 'nicht gefunden' })
    const vorlage = /photo-vorlage-([a-z]+)/.exec(url)?.[1]
    return route.fulfill({ status: 200, contentType: 'image/jpeg', body: (vorlage && optionen.vorlagen?.[vorlage]) || bildDaten })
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
      const text = await antwort.text()
      if (text.includes(SCHLUESSEL)) netz.schluesselInAntwort += 1
      if (/api\.unsplash\.com|download_location|\/photos\/[A-Za-z0-9_-]+\/download/.test(text)) netz.adresseInAntwort += 1
    } catch { /* Antwort nicht lesbar (z. B. Weiterleitung): nicht gezählt */ }
  })
}

/** Wartet, bis alle Bilder der Fläche geladen sind (liegende Bilder werden zuvor in den Blick gerollt). */
async function bilderWarten(seite, selektor) {
  await seite.evaluate(async (wurzel) => {
    for (const element of document.querySelectorAll(wurzel)) {
      element.scrollIntoView({ block: 'center', behavior: 'instant' })
      await new Promise((fertig) => setTimeout(fertig, 120))
    }
  }, selektor)
  await seite
    .waitForFunction(
      (wurzel) => [...document.querySelectorAll(`${wurzel} img`)].every((bild) => bild.complete && bild.naturalWidth > 0),
      selektor,
      { timeout: 15_000 },
    )
    .catch(() => undefined)
  await seite.waitForTimeout(500)
  await seite.evaluate(() => window.scrollTo(0, 0))
  await seite.waitForTimeout(150)
}

/** Öffnet und schliesst das ⓘ einer Fläche so, wie es die Eingabeart zulässt, und misst das Feld. */
async function nachweisPruefen(seite, marke, knopfSelektor, telefon, aus) {
  const knopf = seite.locator(knopfSelektor).first()
  await knopf.scrollIntoViewIfNeeded()
  const zuErst = await seite.evaluate(feldMessen)
  urteil(`${marke}: Feld ist zu Beginn geschlossen`, zuErst === null)
  if (telefon) await knopf.tap()
  else {
    await knopf.hover()
    await seite.waitForSelector('.bildnachweis-feld:not([hidden])', { timeout: 3000 }).catch(() => undefined)
  }
  const feld = await seite.evaluate(feldMessen)
  urteil(`${marke}: ${telefon ? 'Antippen' : 'Darüberfahren'} öffnet das Feld`, feld !== null)
  if (!feld) return
  urteil(`${marke}: Feld liegt im Fenster, kein horizontales Scrollen`, feld.x >= 0 && feld.r <= feld.fensterBreite && feld.dokumentBreite <= feld.fensterBreite, `x ${Math.round(feld.x)}, rechts ${Math.round(feld.r)} von ${feld.fensterBreite}`)
  urteil(`${marke}: Feld liegt vertikal im Fenster`, feld.y >= -0.5 && feld.b <= feld.fensterHoehe + 0.5, `oben ${Math.round(feld.y)}, unten ${Math.round(feld.b)} von ${feld.fensterHoehe}`)
  urteil(`${marke}: Feld nennt «Foto von Erika Testbild auf Unsplash»`, feld.text.startsWith('Foto von Erika Testbild auf Unsplash'), feld.text.slice(0, 90))
  const [fotograf, plattform, lizenz] = feld.links
  urteil(
    `${marke}: Fotograf, Unsplash und Lizenz verlinkt (neuer Tab, noopener noreferrer, UTM)`,
    feld.links.length === 3 &&
      fotograf.href.startsWith('https://unsplash.com/@erikatestbild') && fotograf.href.includes('utm_source=jetnity') && fotograf.href.includes('utm_medium=referral') &&
      plattform.href.startsWith('https://unsplash.com/') && plattform.href.includes('utm_source=jetnity') &&
      lizenz.href === 'https://unsplash.com/license' &&
      feld.links.every((link) => link.ziel === '_blank' && /noopener/.test(link.rel) && /noreferrer/.test(link.rel)),
    JSON.stringify(feld.links.map((link) => link.href)),
  )
  await seite.screenshot({ path: join(aus, `${marke}-nachweis.png`) })
  if (telefon) {
    await seite.mouse.click(8, 8)
    await seite.waitForTimeout(250)
    urteil(`${marke}: Tippen daneben schliesst das Feld`, (await seite.evaluate(feldMessen)) === null)
  } else {
    await knopf.click()
    await seite.mouse.move(2, 2)
    await seite.waitForTimeout(500)
    urteil(`${marke}: Klick hält das Feld offen, auch wenn die Maus weg ist`, (await seite.evaluate(feldMessen)) !== null)
    await seite.keyboard.press('Escape')
    await seite.waitForTimeout(200)
    const fokus = await seite.evaluate(() => document.activeElement?.classList.contains('bildnachweis-knopf') ?? false)
    urteil(`${marke}: Escape schliesst das Feld und gibt den Fokus an das ⓘ zurück`, (await seite.evaluate(feldMessen)) === null && fokus)
  }
}

/** Das neutrale Jetnity-Motiv: still, dekorativ, ohne Datei, ohne ⓘ, ohne Nennung. */
function motivUrteile(name, f) {
  urteil(`${name}: neutrales Motiv statt Foto (kein Bild, kein ⓘ)`, f.bildAnzahl === 0 && f.knoepfe === 0 && f.motive === 1, `Bilder ${f.bildAnzahl}, ⓘ ${f.knoepfe}, Motive ${f.motive}`)
  const m = f.motiv
  urteil(
    `${name}: Motiv füllt die Fläche (${m ? `${Math.round(m.rect.w)}×${Math.round(m.rect.h)}` : '–'})`,
    Boolean(m) &&
      m.rect.w >= m.flaecheRect.w - 1 &&
      m.rect.h >= m.flaecheRect.h - 1 &&
      m.rect.w > 0 &&
      m.rect.h > 0 &&
      m.flaecheRect.w >= m.flaechenBreite * 0.95,
    m ? `Bildfläche ${Math.round(m.flaecheRect.w)}×${Math.round(m.flaecheRect.h)} in ${Math.round(m.flaechenBreite)} px breiter Fläche` : 'kein Motiv',
  )
  urteil(
    `${name}: Motiv ist dekorativ und besteht aus Verläufen ohne Bilddatei (aria-hidden, kein Alt-Text, kein url())`,
    Boolean(m) && m.ariaHidden && m.alt === null && /gradient/.test(m.hintergrund) && !/url\(/.test(m.hintergrund),
    m ? m.hintergrund.slice(0, 70) : 'kein Motiv',
  )
  urteil(`${name}: keine sichtbare Nennung (Foto, Unsplash, Illustration, Bildnachweis)`, !f.sichtbareNennung, f.sichtbarerText.slice(0, 120))
}

/** Gemeinsame Messungen für jede Fläche: Scrollen, Foto mit ⓘ oder neutrales Motiv, keine sichtbare Nennung. */
function flaechenUrteile(marke, g, erwartung, anzahl) {
  urteil(`${marke}: kein horizontales Scrollen`, g.dokumentBreite <= g.fensterBreite, `Dokument ${g.dokumentBreite}/${g.fensterBreite}`)
  urteil(`${marke}: ${anzahl} Fläche(n) gefunden`, g.flaechen.length === anzahl, `${g.flaechen.length}`)
  g.flaechen.forEach((f, index) => {
    const name = g.flaechen.length > 1 ? `${marke} #${index + 1}` : marke
    if (erwartung.art(index) === 'motiv') {
      motivUrteile(name, f)
      return
    }
    urteil(`${name}: Bild geladen, nicht leer oder kaputt`, Boolean(f.bild?.geladen), `${f.bild?.aktuell?.slice(0, 80)}`)
    urteil(`${name}: genau ein ⓘ je Bild, kein Motiv daneben`, f.knoepfe === 1 && f.bildAnzahl === 1 && f.motive === 0, `ⓘ ${f.knoepfe}, Bilder ${f.bildAnzahl}, Motive ${f.motive}`)
    urteil(`${name}: Trefferfläche des ⓘ mindestens ${MIN_KNOPF} px, im Bild und im Fenster`, (f.knopf?.w ?? 0) >= MIN_KNOPF && (f.knopf?.h ?? 0) >= MIN_KNOPF && f.knopfImBild && f.knopfImFenster, `${f.knopf?.w}×${f.knopf?.h}`)
    urteil(`${name}: sichtbare Scheibe klein (höchstens 24 px) und dezent`, (f.scheibeBreite ?? 99) <= 24, `${f.scheibeBreite?.toFixed(1)} px`)
    urteil(`${name}: ⓘ liegt in der Bildecke (${f.ecke})`, Boolean(f.ecke) && f.knopfImBild)
    urteil(`${name}: ⓘ überdeckt keinen Text`, !f.scheibeUeberText)
    urteil(`${name}: keine sichtbare Nennung (Foto, Unsplash, Illustration, Bildnachweis)`, !f.sichtbareNennung, f.sichtbarerText.slice(0, 120))
    if (erwartung.bildPruefung) erwartung.bildPruefung(name, f)
  })
}

/** Seit `vorher` wurde keine Bilddatei ausser vom Unsplash-Netzwerk geladen (kein Katalog-, Commons- oder Illustrationsbild). */
function nurUnsplashBilder(marke, netz, vorher) {
  const fremd = netz.alle.slice(vorher).filter((url) => FREMDE_BILDDATEI.test(url) && !url.startsWith('https://images.unsplash.com/'))
  urteil(`${marke}: keine Bilddatei ausser vom Unsplash-Bildnetzwerk geladen`, fremd.length === 0, fremd.slice(0, 3).join(', '))
}

const FOTO_ERWARTUNG = (alt, breite) => (name, f) => {
  const quelle = f.bild?.src ?? ''
  urteil(`${name}: Foto vom Unsplash-CDN mit ${breite} px Breite`, quelle.startsWith('https://images.unsplash.com/') && new URL(quelle).searchParams.get('w') === String(breite), quelle.slice(0, 100))
  if (alt) urteil(`${name}: Alt-Text «${alt}»`, f.bild?.alt === alt, `gemessen «${f.bild?.alt}»`)
  urteil(`${name}: Alt-Text in Schweizer Schreibweise (kein ß)`, !/ß/.test(f.bild?.alt ?? ''))
}
async function teilergebnis(browser) {
  await browser.close()
  const durch = urteile.filter((eintrag) => eintrag.ergebnis !== 'PASS')
  console.log(`\n${urteile.length - durch.length} von ${urteile.length} Urteilen PASS, ${durch.length} FAIL (Auswahl «${NUR}», kein vollständiger Lauf)`)
  if (durch.length) process.exitCode = 1
}

async function main() {
  mkdirSync(AUS, { recursive: true })
  const browser = await chromium.launch({ executablePath: CHROME })
  const bildDaten = await testbild(browser)
  const netz = { alle: [], bilder: [], fremd: [], schluesselGesendet: 0, direkt: 0, geprueft: 0, schluesselInAntwort: 0, adresseInAntwort: 0 }
  const messwerte = []
  const kontrastZeilen = []
  const deckungen = []
  const normal = MODUS === 'normal'

  // ----- 1. Reisekopf im Arbeitsbereich -----
  const reisen = normal
    ? [
        { name: 'foto', reise: alsRoh(laden('graz')), erwartet: { art: 'unsplash', alt: 'Foto von Graz, Österreich', breite: 1600 } },
        // Lissabon: nur ein Foto ohne Ortsbezug (wird nicht gezeigt). Zermatt: keine Treffer. Beide bleiben beim Motiv.
        { name: 'ohne-treffer-lissabon', reise: alsRoh(laden('lissabon')), erwartet: { art: 'motiv' } },
        { name: 'ohne-treffer-zermatt', reise: alsRoh(laden('zermatt')), erwartet: { art: 'motiv' } },
      ]
    : [
        { name: 'ausfall-graz', reise: alsRoh(laden('graz')), erwartet: { art: 'motiv' } },
        { name: 'ausfall-bali', reise: bali(), erwartet: { art: 'motiv' } },
      ]

  for (const szenario of reisen) {
    for (const breite of BREITEN) {
      for (const thema of THEMEN) {
        const marke = `reisekopf-${szenario.name}-${breite.name}-${thema}`
        if (NUR && !marke.includes(NUR)) continue
        const kontext = await neuerKontext(browser, breite, thema, szenario.reise, netz, bildDaten)
        const seite = await kontext.newPage()
        netzBeobachten(seite, netz)
        const bilderVorher = netz.bilder.length
        const anfragenVorher = netz.alle.length
        await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
        await seite.goto(`${BASIS}/reisen/${szenario.reise.id}`, { waitUntil: 'domcontentloaded' })
        await seite.waitForSelector('.reisekopf h1', { timeout: 30_000 })
        if (szenario.erwartet.art === 'unsplash') await seite.waitForSelector('.reisekopf-grund img[src^="https://images.unsplash.com/"]', { timeout: 20_000 }).catch(() => undefined)
        else await seite.waitForTimeout(2500)
        await bilderWarten(seite, '.reisekopf')
        const g = await seite.evaluate(flaechenMessen, { selektor: '.reisekopf', bild: '.reisekopf-grund img', nennung: SICHTBARE_NENNUNG.source })
        messwerte.push({ marke, ...g })
        urteil(`${marke}: gewünschtes Thema gesetzt (${thema})`, g.thema === thema, `gemessen ${g.thema}`)
        const art = szenario.erwartet.art
        flaechenUrteile(marke, g, {
          art: () => (art === 'unsplash' ? 'foto' : 'motiv'),
          bildPruefung: art === 'unsplash' ? FOTO_ERWARTUNG(szenario.erwartet.alt, szenario.erwartet.breite) : undefined,
        }, 1)
        if (art === 'motiv') urteil(`${marke}: kein Foto angefragt, das Motiv ist die ganze Antwort`, netz.bilder.length === bilderVorher, `Unsplash-Bilder ${netz.bilder.length - bilderVorher}`)
        nurUnsplashBilder(marke, netz, anfragenVorher)
        await seite.screenshot({ path: join(AUS, `${marke}.png`) })
        await seite.locator('.reisekopf').first().screenshot({ path: join(AUS, `${marke}-kopf.png`) })

        const kontrast = await flaechenKontrast(seite, FLAECHEN.reisekopf)
        const k = kontrastUrteil(kontrast.werte)
        kontrastZeilen.push({ marke, ...k })
        urteil(`${marke}: Kontrast Reisekopf (Text ≥ ${GRENZE_TEXT} : 1, Titel ≥ ${GRENZE_TITEL} : 1)`, k.bestanden, `Text ${k.schlechtesterText?.toFixed(2)}, Titel ${k.schlechtesterTitel?.toFixed(2)}, ${k.zeilen} Zeilen${k.verfehlt.length ? `, verfehlt: ${k.verfehlt.join('; ')}` : ''}`)

        if (art === 'unsplash') {
          await seite.evaluate(() => document.querySelector('.reisekopf details[data-reiseoptionen]')?.setAttribute('open', ''))
          await seite.waitForTimeout(250)
          const offen = kontrastUrteil((await flaechenKontrast(seite, FLAECHEN.reisekopf)).werte)
          urteil(`${marke}: Kontrast Reisekopf mit geöffneten Reiseoptionen (Text ≥ ${GRENZE_TEXT} : 1)`, offen.bestanden, `Text ${offen.schlechtesterText?.toFixed(2)}, Titel ${offen.schlechtesterTitel?.toFixed(2)}, ${offen.zeilen} Zeilen${offen.verfehlt.length ? `, verfehlt: ${offen.verfehlt.join('; ')}` : ''}`)
          await seite.locator('.reisekopf').first().screenshot({ path: join(AUS, `${marke}-optionen.png`) })
          await seite.evaluate(() => document.querySelector('.reisekopf details[data-reiseoptionen]')?.removeAttribute('open'))
          await seite.waitForTimeout(150)
        }

        if (thema === 'light' && art === 'unsplash') {
          const d = await deckung(seite, FLAECHEN.reisekopf)
          if (d) {
            deckungen.push({ marke, deckung: d })
            const [links, , rechts] = d.map((e) => e.alpha)
            const ok = breite.telefon ? d.every((e) => e.alpha != null && e.alpha > 0.3 && e.alpha <= 0.9) : links != null && rechts != null && links >= 0.6 && rechts <= 0.2
            urteil(`${marke}: Verlauf statt Fläche (Deckung 10 % / 50 % / 90 %: ${d.map((e) => e.alpha?.toFixed(2)).join(' / ')})`, ok, breite.telefon ? 'Telefon: höchstens 0,90 überall (der Text füllt die Breite; links nominal 0,88)' : 'Desktop: links ≥ 0,60, rechts ≤ 0,20')
          }
        }
        if (art === 'unsplash') {
          await nachweisPruefen(seite, marke, '.reisekopf .bildnachweis-knopf', breite.telefon, AUS)
        }
        if (art === 'unsplash' && thema === 'light') {
          const sk = await scheibenKontrast(seite, '.reisekopf .bildnachweis-knopf')
          urteil(`${marke}: Zeichen des ⓘ weiss auf Scheibe ≥ ${GRENZE_TEXT} : 1`, Boolean(sk) && sk.verhaeltnis >= GRENZE_TEXT, `${sk?.verhaeltnis.toFixed(2)}`)
        }
        await kontext.close()
      }
    }
  }

  // ----- 2. Startseite und Entdecken -----
  const seiten = [
    {
      name: 'startseite',
      pfad: '/',
      hero: true,
      karten: '#entdecken ul > li',
      kartenBild: '#entdecken ul > li img',
      anzahl: 4,
      kartenRahmen: '#entdecken',
    },
    { name: 'entdecken', pfad: '/entdecken', hero: false, karten: 'main ul > li:has(article)', kartenBild: 'main ul > li:has(article) img', anzahl: 4, kartenRahmen: 'main ul:has(article)' },
  ]

  for (const seiteDef of seiten) {
    for (const breite of BREITEN) {
      for (const thema of THEMEN) {
        const marke = `${seiteDef.name}-${breite.name}-${thema}`
        if (NUR && !marke.includes(NUR)) continue
        const kontext = await neuerKontext(browser, breite, thema, null, netz, bildDaten)
        const seite = await kontext.newPage()
        netzBeobachten(seite, netz)
        const anfragenVorher = netz.alle.length
        await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
        await seite.goto(`${BASIS}${seiteDef.pfad}`, { waitUntil: 'domcontentloaded' })
        await seite.waitForSelector(seiteDef.hero ? '.hs-hero h1' : seiteDef.karten, { timeout: 30_000 })
        await seite.waitForTimeout(800)

        if (seiteDef.hero) {
          await bilderWarten(seite, '.hs-hero')
          const h = await seite.evaluate(flaechenMessen, { selektor: '.hs-hero', bild: '.hs-hero-bild img', nennung: SICHTBARE_NENNUNG.source })
          messwerte.push({ marke: `${marke}-hero`, ...h })
          flaechenUrteile(`${marke} Hero`, h, {
            art: () => (normal ? 'foto' : 'motiv'),
            bildPruefung: normal
              ? (name, f) => {
                  FOTO_ERWARTUNG('Foto von Bali, Indonesien', 1600)(name, f)
                  urteil(`${name}: Foto kommt direkt vom Bild-Netzwerk, nicht über den Bildserver von Jetnity`, !(f.bild?.aktuell ?? '').includes('/_next/image'), f.bild?.aktuell?.slice(0, 80))
                }
              : undefined,
          }, 1)
          await seite.screenshot({ path: join(AUS, `${marke}-hero.png`) })
          await mitVollerHoehe(seite, () => seite.locator('.hs-hero').first().screenshot({ path: join(AUS, `${marke}-hero-flaeche.png`) }))
          const kontrast = await flaechenKontrast(seite, FLAECHEN.hero)
          const k = kontrastUrteil(kontrast.werte)
          kontrastZeilen.push({ marke: `${marke}-hero`, ...k })
          urteil(`${marke} Hero: Kontrast (Text ≥ ${GRENZE_TEXT} : 1, Titel ≥ ${GRENZE_TITEL} : 1)`, k.bestanden, `Text ${k.schlechtesterText?.toFixed(2)}, Titel ${k.schlechtesterTitel?.toFixed(2)}, ${k.zeilen} Zeilen${k.verfehlt.length ? `, verfehlt: ${k.verfehlt.join('; ')}` : ''}`)
          if (thema === 'light' && normal) {
            const d = await mitVollerHoehe(seite, () => deckung(seite, FLAECHEN.hero, breite.telefon ? STELLEN_HERO_TELEFON : STELLEN_WAAGRECHT))
            if (d) {
              deckungen.push({ marke: `${marke}-hero`, deckung: d })
              const [erste, mitte, letzte] = d.map((e) => e.alpha)
              const ok = breite.telefon
                ? d.every((e) => e.alpha != null) && erste <= 0.25 && mitte >= 0.6 && mitte <= 0.9 && letzte > 0.3 && letzte < mitte
                : erste != null && letzte != null && erste >= 0.6 && letzte <= 0.2
              urteil(
                `${marke} Hero: Verlauf statt Fläche (Deckung ${breite.telefon ? 'Streifen / beim Text / unten' : '10 % / 50 % / 90 %'}: ${d.map((e) => e.alpha?.toFixed(2)).join(' / ')})`,
                ok,
                breite.telefon ? 'Telefon: oben ein Streifen nur mit Foto (höchstens 0,25), beim Text 0,60 bis 0,90, unten lichter' : 'Desktop: links ≥ 0,60, rechts ≤ 0,20',
              )
            }
            await nachweisPruefen(seite, `${marke}-hero`, '.hs-hero .bildnachweis-knopf', breite.telefon, AUS)
            const sk = await scheibenKontrast(seite, '.hs-hero .bildnachweis-knopf')
            urteil(`${marke} Hero: Zeichen des ⓘ weiss auf Scheibe ≥ ${GRENZE_TEXT} : 1`, Boolean(sk) && sk.verhaeltnis >= GRENZE_TEXT, `${sk?.verhaeltnis.toFixed(2)}`)
          }
        }

        await bilderWarten(seite, seiteDef.kartenBild)
        const kartenMessung = await seite.evaluate(flaechenMessen, { selektor: seiteDef.karten, bild: 'img', nennung: SICHTBARE_NENNUNG.source })
        messwerte.push({ marke: `${marke}-karten`, ...kartenMessung })
        // Bali und Amsterdam haben ein plausibles Foto; Lissabon (Foto ohne Ortsbezug) und Zermatt (keine Treffer) bleiben beim Motiv.
        const kartenArt = (index) => (normal && [0, 3].includes(index) ? 'foto' : 'motiv')
        flaechenUrteile(`${marke} Karten`, kartenMessung, {
          art: kartenArt,
          bildPruefung: (name, f) => {
            const quelle = f.bild?.src ?? ''
            const alt = f.bild?.alt ?? ''
            urteil(`${name}: Foto vom Unsplash-CDN mit 720 px Breite, ohne Bildserver`, quelle.startsWith('https://images.unsplash.com/') && new URL(quelle).searchParams.get('w') === '720' && !(f.bild?.aktuell ?? '').includes('/_next/image'), quelle.slice(0, 100))
            urteil(`${name}: Alt-Text in Schweizer Schreibweise («${alt}»)`, /^Foto von (Bali|Amsterdam), /.test(alt) && !/ß/.test(alt))
          },
        }, seiteDef.anzahl)
        nurUnsplashBilder(`${marke} Karten`, netz, anfragenVorher)
        await seite.locator(seiteDef.kartenRahmen).first().scrollIntoViewIfNeeded()
        await seite.waitForTimeout(300)
        await seite.screenshot({ path: join(AUS, `${marke}-karten.png`) })
        await seite.locator(seiteDef.kartenRahmen).first().screenshot({ path: join(AUS, `${marke}-karten-flaeche.png`) })

        if (thema === 'light' && normal) {
          await nachweisPruefen(seite, `${marke}-karte`, `${seiteDef.karten} .bildnachweis-knopf`, breite.telefon, AUS)
        }
        await kontext.close()
      }
    }
  }

  if (NUR && NUR !== 'bilder') return teilergebnis(browser)

  // ----- 3. Foto lädt nicht: stiller Rückfall auf das neutrale Motiv -----
  if (normal && !NUR) {
    for (const seiteDef of seiten) {
      const kontext = await neuerKontext(browser, BREITEN[1], 'light', null, netz, bildDaten, { kaputt: ['amsgut1'] })
      const seite = await kontext.newPage()
      netzBeobachten(seite, netz)
      await seite.goto(`${BASIS}${seiteDef.pfad}`, { waitUntil: 'domcontentloaded' })
      await seite.waitForSelector(seiteDef.karten, { timeout: 30_000 })
      await seite.waitForTimeout(800)
      await bilderWarten(seite, seiteDef.kartenBild)
      await seite.waitForTimeout(1200)
      const k = await seite.evaluate(flaechenMessen, { selektor: seiteDef.karten, bild: 'img', nennung: SICHTBARE_NENNUNG.source })
      const amsterdam = k.flaechen[3]
      urteil(
        `${seiteDef.name}: Foto lädt nicht (Amsterdam) → still das neutrale Motiv, kein kaputtes Bild, kein ⓘ für ein Foto, das nicht zu sehen ist`,
        amsterdam?.motive === 1 && amsterdam.bildAnzahl === 0 && amsterdam.knoepfe === 0 && !amsterdam.sichtbareNennung,
        `Motive ${amsterdam?.motive}, Bilder ${amsterdam?.bildAnzahl}, ⓘ ${amsterdam?.knoepfe}`,
      )
      urteil(`${seiteDef.name}: die übrigen Fotos bleiben mit ⓘ stehen (Bali ×1 ausser Amsterdam: ⓘ ${k.flaechen.filter((f) => f.knoepfe === 1).length})`, k.flaechen[0].knoepfe === 1 && k.flaechen[0].bild?.geladen === true)
      await seite.screenshot({ path: join(AUS, `${seiteDef.name}-foto-laedt-nicht.png`) })
      await kontext.close()
    }
  }

  // ----- 4. Kontrast auf den Testbildern (Reisekopf, Hero) und auf dem neutralen Motiv (Reisekopf) -----
  const bilder = TESTBILDNAMEN
  const alleBilder = []
  if (normal) {
    const vorlagen = await testbilder(browser)
    const graz = alsRoh(laden('graz'))
    const zermatt = alsRoh(laden('zermatt'))
    for (const ziel of [
      { name: 'reisekopf', flaeche: FLAECHEN.reisekopf, reise: graz, pfad: () => `/reisen/${graz.id}`, warten: '.reisekopf h1', bild: '.reisekopf-grund img', themen: THEMEN },
      { name: 'hero', flaeche: FLAECHEN.hero, reise: null, pfad: () => '/', warten: '.hs-hero h1', bild: '.hs-hero-bild img', themen: ['light'] },
      { name: 'reisekopf-motiv', flaeche: FLAECHEN.reisekopf, reise: zermatt, pfad: () => `/reisen/${zermatt.id}`, warten: '.reisekopf h1', bild: null, themen: THEMEN },
    ]) {
      for (const breite of [{ name: '320', width: 320, height: 640, telefon: true }, ...BREITEN]) {
        for (const thema of ziel.themen) {
          const kontext = await neuerKontext(browser, breite, thema, ziel.reise, netz, bildDaten, { vorlagen })
          const seite = await kontext.newPage()
          await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
          await seite.goto(`${BASIS}${ziel.pfad()}`, { waitUntil: 'domcontentloaded' })
          await seite.waitForSelector(ziel.warten, { timeout: 30_000 })
          if (ziel.bild) await seite.waitForSelector(`${ziel.bild}[src^="https://images.unsplash.com/"]`, { timeout: 20_000 }).catch(() => undefined)
          else await seite.waitForTimeout(2500)
          await seite.waitForTimeout(800)
          for (const vorlage of ziel.bild ? bilder : ['motiv']) {
            if (ziel.bild) {
              await seite.evaluate(async ({ adresse, selektor }) => {
                const bild = document.querySelector(selektor)
                bild.removeAttribute('srcset')
                bild.src = adresse
                await bild.decode().catch(() => undefined)
              }, { adresse: `https://images.unsplash.com/photo-vorlage-${vorlage}?w=1600`, selektor: ziel.bild })
            }
            const kontrast = await flaechenKontrast(seite, ziel.flaeche)
            if (breite.name !== '320' && (ziel.bild ? TESTBILD_AUFNAHMEN.includes(vorlage) : true)) {
              await seite.locator(ziel.flaeche.selektor).first().screenshot({ path: join(AUS, `testbild-${ziel.name}-${breite.name}-${thema}-${vorlage}.png`) })
            }
            const gemessen = kontrast.werte.filter((w) => w.roh != null)
            const text = gemessen.filter((w) => !w.gross)
            const titel = gemessen.filter((w) => w.gross)
            const verfehlt = gemessen.filter((w) => w.roh < (w.gross ? GRENZE_TITEL : GRENZE_TEXT))
            alleBilder.push({
              flaeche: ziel.name,
              breite: breite.name,
              thema,
              bild: vorlage,
              schlechtesterText: text.length ? Math.min(...text.map((w) => w.roh)) : null,
              schlechtesterTitel: titel.length ? Math.min(...titel.map((w) => w.roh)) : null,
              zeilen: kontrast.werte.length,
              ungemessen: kontrast.werte.filter((w) => w.roh == null).length,
              verfehlt: verfehlt.length,
              verfehltZeilen: verfehlt.map((w) => `${w.text} ${w.roh.toFixed(2)}`),
            })
          }
          await kontext.close()
        }
      }
    }
    for (const name of ['reisekopf', 'hero', 'reisekopf-motiv']) {
      const teil = alleBilder.filter((e) => e.flaeche === name)
      const schlechtesterText = teil.reduce((a, b) => ((b.schlechtesterText ?? 99) < (a.schlechtesterText ?? 99) ? b : a), teil[0])
      const schlechtesterTitel = teil.reduce((a, b) => ((b.schlechtesterTitel ?? 99) < (a.schlechtesterTitel ?? 99) ? b : a), teil[0])
      const was = name === 'reisekopf-motiv' ? 'auf dem neutralen Motiv' : `auf allen ${bilder.length} Testbildern (${bilder.join(', ')})`
      urteil(
        `${name}: Kontrast ${was} (320/390/1440 px${name === 'hero' ? '' : ', hell und dunkel'}): Text ≥ ${GRENZE_TEXT}, Titel ≥ ${GRENZE_TITEL}`,
        teil.length > 0 && teil.every((e) => e.verfehlt === 0 && e.ungemessen === 0 && e.schlechtesterText != null && e.schlechtesterTitel != null),
        `${teil.length} Messungen; schlechtester Text ${schlechtesterText?.schlechtesterText?.toFixed(2)} (${schlechtesterText?.breite} px, ${schlechtesterText?.bild}); schlechtester Titel ${schlechtesterTitel?.schlechtesterTitel?.toFixed(2)} (${schlechtesterTitel?.breite} px, ${schlechtesterTitel?.bild}); durchgefallen ${teil.filter((e) => e.verfehlt > 0).length}${teil.some((e) => e.verfehlt > 0) ? ` [${teil.filter((e) => e.verfehlt > 0).slice(0, 4).map((e) => `${e.breite}/${e.bild}: ${e.verfehltZeilen.join(', ')}`).join(' | ')}]` : ''}`,
      )
    }
  }

  if (NUR) return teilergebnis(browser)

  // ----- 5. Schlüssel, Aufrufe, Zwischenspeicher, Meldung an Unsplash -----
  const aufrufeRoh = existsSync(AUFRUFE) ? readFileSync(AUFRUFE, 'utf8').trim().split('\n').filter(Boolean).map((zeile) => JSON.parse(zeile)) : []
  const aufrufe = aufrufeRoh.filter((eintrag) => !eintrag.ping)
  const meldungen = aufrufeRoh.filter((eintrag) => eintrag.ping)
  const orte = existsSync(ORTE) ? readFileSync(ORTE, 'utf8').trim().split('\n').filter(Boolean).map((zeile) => JSON.parse(zeile)) : []
  const suchen = aufrufe.map((aufruf) => aufruf.suche).sort()
  const erwarteteSuchen = normal
    ? ['Amsterdam Netherlands', 'Bali Indonesia', 'Graz Austria', 'Lissabon Portugal', 'Zermatt Switzerland']
    : ['Amsterdam Netherlands', 'Bali Indonesia', 'Graz Austria', 'Lissabon Portugal', 'Zermatt Switzerland']
  urteil('Zwischenspeicher: je Ort genau eine Suche trotz vieler Seitenaufrufe und frischer Browser', JSON.stringify(suchen) === JSON.stringify(erwarteteSuchen), JSON.stringify(suchen))
  const gelesen = [...new Set(orte.map((eintrag) => eintrag.filter))].sort()
  const erwarteteLesungen = ['in.(geonames:1650535)', 'in.(geonames:2267057)', 'in.(geonames:2657928)', 'in.(geonames:2759794)', 'in.(geonames:2778067)']
  if (normal) erwarteteLesungen.splice(2, 0, 'in.(geonames:2657896)')
  urteil(
    'Ortsabfrage: nur lesend, nur die belegten Orte',
    JSON.stringify(gelesen) === JSON.stringify(erwarteteLesungen.sort()) && orte.every((eintrag) => eintrag.methode === 'GET' && eintrag.pfad === '/rest/v1/places'),
    JSON.stringify(gelesen),
  )
  urteil('Anfrage an Unsplash: Schlüssel im Kopf Authorization, nie in der Adresse', aufrufeRoh.length > 0 && aufrufeRoh.every((aufruf) => aufruf.authorization === 'ok' && aufruf.schluesselInAdresse === false), `${aufrufeRoh.length} Aufrufe`)
  urteil('Anfrage an Unsplash: Querformat, hoher Filter, 12 Treffer', aufrufe.every((aufruf) => aufruf.parameter.orientation === 'landscape' && aufruf.parameter.content_filter === 'high' && aufruf.parameter.per_page === '12'))
  if (normal) {
    const gemeldet = meldungen.map((eintrag) => eintrag.foto).sort()
    urteil(
      'Meldung «Download» an Unsplash: genau einmal je gezeigtes Foto, serverseitig (Graz, Bali ×2, Amsterdam)',
      JSON.stringify(gemeldet) === JSON.stringify(['AmsGut1', 'BaliGut3', 'BaliGut4', 'GrazGut4']),
      JSON.stringify(gemeldet),
    )
    urteil('Meldung an Unsplash: Schlüssel im Kopf, Parameter der API (ixid) erhalten, nie ein Foto ohne Zuordnung', meldungen.every((m) => m.authorization === 'ok' && m.schluesselInAdresse === false && Boolean(m.parameter.ixid)), `${meldungen.length} Meldungen`)
  } else {
    urteil('Ausfall: Fotos werden nicht gezeigt, also auch nicht gemeldet', meldungen.length === 0, `${meldungen.length} Meldungen`)
  }
  urteil('Browser: nie eine Anfrage direkt an api.unsplash.com', netz.direkt === 0, `${netz.direkt}`)
  urteil('Browser: nie eine Fremdanfrage ausser dem Unsplash-CDN', netz.fremd.length === 0, netz.fremd.slice(0, 3).join(', '))
  urteil('Browser: Schlüssel in keiner Anfrage', netz.schluesselGesendet === 0, `${netz.alle.length} Anfragen`)
  urteil('Browser: Schlüssel in keiner Antwort (Dokument, Skript, Stil, API)', netz.schluesselInAntwort === 0 && netz.geprueft > 50, `${netz.geprueft} Antworten geprüft`)
  urteil('Browser: Adresse der Download-Meldung und api.unsplash.com in keiner Antwort', netz.adresseInAntwort === 0, `${netz.adresseInAntwort}`)
  const serverlog = existsSync(SERVERLOG) ? readFileSync(SERVERLOG, 'utf8') : ''
  urteil('Serverprotokoll enthält den Schlüssel nicht', !serverlog.includes(SCHLUESSEL), `${serverlog.length} Zeichen`)

  // Eingaben des Clients erzeugen nie eine Suche.
  const vorher = aufrufeRoh.length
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
    modus: MODUS,
    basis: BASIS,
    grenzen: { text: GRENZE_TEXT, titel: GRENZE_TITEL },
    hinweis: 'Antworten der Unsplash-API, Bilddatei und Fotograf sind Testdaten (vorsatz.mjs, testbild.mjs, «Erika Testbild»).',
    urteile,
    messwerte,
    kontrast: kontrastZeilen,
    deckung: deckungen,
    kontrastTestbilder: alleBilder,
    netz: { anfragen: netz.alle.length, unsplashBilder: netz.bilder.length, geprueft: netz.geprueft },
  }
  writeFileSync(join(AUS, 'messwerte.json'), JSON.stringify(bericht, null, 2))
  const durchgefallen = urteile.filter((eintrag) => eintrag.ergebnis !== 'PASS')
  console.log(`\n${urteile.length - durchgefallen.length} von ${urteile.length} Urteilen PASS, ${durchgefallen.length} FAIL`)
  if (durchgefallen.length) process.exitCode = 1
}

void main()
