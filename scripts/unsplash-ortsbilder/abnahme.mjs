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
//   node scripts/unsplash-ortsbilder/abnahme.mjs --modus ohne-budget ...   (Server mit UNSPLASH_VORSATZ_OHNE_BUDGET=1:
//                                       kein gemeinsamer Speicher angeschlossen, der echte Build muss fail-closed sein)
//   node scripts/unsplash-ortsbilder/abnahme.mjs --nur datenquellen --base http://127.0.0.1:3470
//                                       prüft nur die zwei gerenderten Unsplash-Links auf /datenquellen, ohne Fotoabruf.
//   node scripts/unsplash-ortsbilder/abnahme.mjs --browser webkit --base https://127.0.0.1:3480 ...
//                                       Playwright-WebKit (Safari-Engine) über den TLS-Vorsatz `scripts/premium-redesign-a/tls-proxy.mjs`
//                                       (der Build sendet `upgrade-insecure-requests`; WebKit nimmt Loopback davon nicht aus). Das ist
//                                       eine Simulation der Engine, **kein** Safari auf einem Mac oder iPhone und kein VoiceOver.
//
// Jede Messung steht als PASS oder FAIL im Protokoll. Ein nicht gemessener Wert ist nie PASS.
// Kontrast: Text mindestens 4,5 : 1, grosse Titel (ab 24 px, fett ab 18,66 px) mindestens 3 : 1, ungerundet, am
// schlechtesten Pixel jeder Textzeile (Text ausgeblendet, Textschatten aus: bewusst die strengere Messung).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { join } from 'node:path'
import { chromium, webkit } from 'playwright'
import { TESTBILDNAMEN, testbild, testbilder } from './testbild.mjs'

// Node-`fetch` prüft Zertifikate selbst. Playwrights `ignoreHTTPSErrors` gilt nur im Browser. Für den TLS-Vorsatz
// (selbst erzeugtes Zertifikat, nur Loopback) darf die Prüfung der Client-Eingaben das Zertifikat auslassen; jede
// andere Adresse bleibt geprüft.
function lokalAbrufen(url) {
  const ziel = new URL(url)
  const loopback = ziel.hostname === '127.0.0.1' || ziel.hostname === 'localhost' || ziel.hostname === '::1'
  const senden = ziel.protocol === 'https:' ? httpsRequest : httpRequest
  return new Promise((resolve, reject) => {
    const anfrage = senden(url, { method: 'GET', rejectUnauthorized: !(ziel.protocol === 'https:' && loopback) }, (antwort) => {
      antwort.resume()
      antwort.on('end', () => resolve({ status: antwort.statusCode ?? 0 }))
    })
    anfrage.on('error', reject)
    anfrage.end()
  })
}

function argument(name, standard) {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : standard
}

const MODUS = ['ausfall', 'ohne-budget'].includes(argument('modus', 'normal')) ? argument('modus', 'normal') : 'normal'
const BROWSER = argument('browser', 'chromium') === 'webkit' ? 'webkit' : 'chromium'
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
const BREITEN_ETAPPEN = [
  { name: '320', width: 320, height: 640, telefon: true },
  { name: '390', width: 390, height: 844, telefon: true },
  { name: '1280', width: 1280, height: 800, telefon: false },
]
const WEG_VERWENDET = '/api/travel-images/verwendet'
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

function salzburg() {
  const graz = laden('graz')
  const roh = structuredClone(graz.roh)
  roh.title = 'Salzburg Wochenende'
  roh.stages = roh.stages.map((etappe) => ({ ...etappe, name: 'Salzburg', countryCode: 'AT', placeId: 'geonames:2766824', latitude: 47.79941, longitude: 13.04399 }))
  return { ...graz, roh: JSON.stringify(roh) }
}

function aufrufeLesen() {
  return existsSync(AUFRUFE) ? readFileSync(AUFRUFE, 'utf8').trim().split('\n').filter(Boolean).map((zeile) => JSON.parse(zeile)) : []
}

/** Fotos, die der Server seit `ab` (Zeilen des Protokolls) an Unsplash gemeldet hat. */
function meldungenSeit(ab) {
  return aufrufeLesen().slice(ab).filter((eintrag) => eintrag.ping).map((eintrag) => eintrag.foto)
}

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

/** Läuft im Browser: jede Etappenkachel (Liste) mit Miniatur, Foto oder Motiv, ⓘ und Geometrie. */
function etappenMessen({ nennung }) {
  const rechteck = (element) => {
    if (!element) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }
  }
  const schneidet = (a, b) => Boolean(a && b && a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b)
  const flaeche = (a, b) => (schneidet(a, b) ? (Math.min(a.r, b.r) - Math.max(a.x, b.x)) * (Math.min(a.b, b.b) - Math.max(a.y, b.y)) : 0)
  return {
    dokumentBreite: document.documentElement.scrollWidth,
    fensterBreite: window.innerWidth,
    zeilen: [...document.querySelectorAll('[data-et-stage-zeile]')].map((zeile) => {
      const kachel = zeile.querySelector('button.et-stage')
      const miniatur = kachel?.querySelector('.et-thumb')
      const bild = miniatur?.querySelector('img') ?? null
      const knoepfe = [...zeile.querySelectorAll('.bildnachweis-knopf')]
      const knopf = knoepfe[0] ?? null
      const huelle = knopf?.closest('.bildnachweis') ?? null
      const scheibe = rechteck(knopf?.querySelector('svg'))
      const thumb = rechteck(miniatur)
      const knopfR = rechteck(knopf)
      const textzeilen = []
      const sichtbar = []
      const walker = document.createTreeWalker(zeile, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const knoten = walker.currentNode
        if (!knoten.textContent?.trim()) continue
        const element = knoten.parentElement
        if (!element || element.closest('svg, .sr-only, [hidden], .bildnachweis')) continue
        sichtbar.push(knoten.textContent.trim())
        const bereich = document.createRange()
        bereich.selectNodeContents(knoten)
        for (const z of bereich.getClientRects()) if (z.width > 1 && z.height > 1) textzeilen.push({ x: z.x, y: z.y, r: z.right, b: z.bottom })
      }
      return {
        titel: kachel?.querySelector('.et-tiletext b')?.textContent ?? null,
        hatMiniatur: Boolean(miniatur),
        bild: bild ? { src: bild.getAttribute('src'), alt: bild.getAttribute('alt'), geladen: bild.complete && bild.naturalWidth > 0, referrer: bild.getAttribute('referrerpolicy') } : null,
        motive: kachel?.querySelectorAll('[data-ortsmotiv]').length ?? 0,
        knoepfe: knoepfe.length,
        verschachtelt: kachel ? kachel.querySelectorAll('a, button, [role="button"], input, select, textarea, [tabindex]').length : -1,
        nachweisImKnopf: Boolean(kachel?.querySelector('.bildnachweis')),
        nachweisGeschwister: Boolean(huelle && huelle.parentElement === zeile),
        ecke: huelle?.getAttribute('data-ecke') ?? null,
        kachel: rechteck(kachel),
        thumb,
        knopf: knopfR,
        scheibe,
        knopfImFenster: Boolean(knopfR && knopfR.x >= -0.5 && knopfR.r <= window.innerWidth + 0.5 && knopfR.y >= -0.5),
        scheibeInMiniatur: Boolean(scheibe && thumb && scheibe.x >= thumb.x - 6 && scheibe.r <= thumb.r + 6 && scheibe.y >= thumb.y - 6 && scheibe.b <= thumb.b + 6),
        scheibeUeberText: textzeilen.some((z) => schneidet(z, scheibe)),
        trefferUeberText: Math.round(textzeilen.reduce((summe, z) => summe + flaeche(z, knopfR), 0)),
        anteilMiniatur: knopfR && thumb ? flaeche(knopfR, thumb) / (thumb.w * thumb.h) : null,
        sichtbareNennung: new RegExp(nennung).test(sichtbar.join(' ')),
        sichtbarerText: sichtbar.join(' ').replace(/\s+/g, ' ').slice(0, 200),
      }
    }),
  }
}

/** Läuft im Browser: Detailkopf einer Etappe (Miniatur und ⓘ nebeneinander). */
function etappenDetailMessen() {
  const kopf = document.querySelector('.et-detail-title')
  if (!kopf) return null
  const thumb = kopf.querySelector('.et-thumb')
  const knoepfe = kopf.querySelectorAll('.bildnachweis-knopf')
  return {
    bild: Boolean(thumb?.querySelector('img')),
    geladen: Boolean(thumb?.querySelector('img') && thumb.querySelector('img').complete && thumb.querySelector('img').naturalWidth > 0),
    motive: kopf.querySelectorAll('[data-ortsmotiv]').length,
    knoepfe: knoepfe.length,
    ineinander: Boolean(thumb?.querySelector('a, button, .bildnachweis')),
    dokumentBreite: document.documentElement.scrollWidth,
    fensterBreite: window.innerWidth,
  }
}

/** Läuft im Browser: Kontrast aus berechneten Farben (nur wo der Grund eine einfarbige Fläche ist), je Textelement. */
function textKontrastBerechnet(wurzelSelektor) {
  const leuchtdichte = ([r, g, b]) => {
    const l = [r, g, b].map((k) => {
      const v = k / 255
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
  }
  const lesen = (farbe) => {
    const t = farbe.match(/rgba?\(([^)]+)\)/)
    if (!t) return null
    const z = t[1].split(/[ ,/]+/).filter(Boolean).map(Number)
    return { r: z[0], g: z[1], b: z[2], a: z[3] ?? 1 }
  }
  const mischen = (vorn, hinten) => ({ r: vorn.r * vorn.a + hinten.r * (1 - vorn.a), g: vorn.g * vorn.a + hinten.g * (1 - vorn.a), b: vorn.b * vorn.a + hinten.b * (1 - vorn.a) })
  const werte = []
  for (const wurzel of document.querySelectorAll(wurzelSelektor)) {
    const walker = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const knoten = walker.currentNode
      if (!knoten.textContent?.trim()) continue
      const element = knoten.parentElement
      if (!element || element.closest('svg, .sr-only, [hidden]')) continue
      const stil = getComputedStyle(element)
      if (stil.visibility === 'hidden' || stil.display === 'none') continue
      let farbeVorn = lesen(stil.color)
      let grund = null
      let ungemessen = false
      for (let el = element; el; el = el.parentElement) {
        const s = getComputedStyle(el)
        if (s.backgroundImage && s.backgroundImage !== 'none') { ungemessen = true; break }
        const f = lesen(s.backgroundColor)
        if (f && f.a > 0) {
          grund = grund ? { ...mischen(grund, f), a: 1 } : f
          if (f.a >= 1) break
        }
      }
      if (!farbeVorn || ungemessen || !grund || grund.a < 1) {
        werte.push({ text: knoten.textContent.trim().slice(0, 40), roh: null })
        continue
      }
      const vorn = mischen(farbeVorn, grund)
      const lv = leuchtdichte([vorn.r, vorn.g, vorn.b])
      const lh = leuchtdichte([grund.r, grund.g, grund.b])
      const gross = parseFloat(stil.fontSize) >= 24 || (parseFloat(stil.fontSize) >= 18.66 && Number(stil.fontWeight) >= 600)
      werte.push({ text: knoten.textContent.trim().slice(0, 40), roh: (Math.max(lv, lh) + 0.05) / (Math.min(lv, lh) + 0.05), gross })
    }
  }
  return werte
}

async function neuerKontext(browser, breite, thema, reise, netz, bildDaten, optionen = {}) {
  const kontext = await browser.newContext({
    viewport: { width: breite.width, height: breite.height },
    isMobile: breite.telefon,
    hasTouch: breite.telefon,
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: true,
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
    if (anfrage.method() === 'POST' && new URL(url).origin === BASIS && new URL(url).pathname === WEG_VERWENDET) {
      let inhalt = null
      try { inhalt = JSON.parse(anfrage.postData() ?? '') } catch { /* ungültig bleibt null */ }
      let foto = null
      try { foto = JSON.parse(Buffer.from(String(inhalt?.meldung).split('.')[0], 'base64url').toString('utf8'))[0] } catch { /* Kennung nicht lesbar */ }
      netz.verwendet.push({ foto, felder: inhalt ? Object.keys(inhalt) : null, cookie: Boolean(anfrage.headers().cookie), typ: anfrage.headers()['content-type'] ?? '' })
    }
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
  const pfade = ['/@erikatestbild', '/', '/license']
  for (const [index, name] of ['Fotograf', 'Unsplash', 'Unsplash-Lizenz'].entries()) {
    const adresse = feld.links[index]?.href
    const url = adresse ? new URL(adresse) : null
    urteil(
      `${marke}: ${name} hat das richtige Ziel und beide UTM-Parameter genau einmal`,
      url?.origin === 'https://unsplash.com' && url.pathname === pfade[index] &&
        JSON.stringify(url.searchParams.getAll('utm_source')) === '["jetnity"]' &&
        JSON.stringify(url.searchParams.getAll('utm_medium')) === '["referral"]',
      adresse ?? 'Link fehlt',
    )
  }
  urteil(
    `${marke}: Fotograf, Unsplash und Lizenz verlinkt (neuer Tab, noopener noreferrer, UTM)`,
    feld.links.length === 3 &&
      feld.links.every((link) => link.ziel === '_blank' && /noopener/.test(link.rel) && /noreferrer/.test(link.rel)),
    JSON.stringify(feld.links.map((link) => link.href)),
  )
  const feldKontrast = await seite.evaluate(textKontrastBerechnet, '.bildnachweis-feld:not([hidden])')
  const feldGemessen = feldKontrast.filter((w) => w.roh != null)
  urteil(
    `${marke}: Kontrast der Nennung im Feld (berechnet) ≥ ${GRENZE_TEXT} : 1`,
    feldKontrast.length > 0 && feldGemessen.length === feldKontrast.length && feldGemessen.every((w) => w.roh >= GRENZE_TEXT),
    `${feldGemessen.length}/${feldKontrast.length} gemessen, schlechtester ${feldGemessen.length ? Math.min(...feldGemessen.map((w) => w.roh)).toFixed(2) : '–'}`,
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
  const browser = BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: CHROME })
  const bildDaten = await testbild(browser)
  const netz = { alle: [], bilder: [], fremd: [], verwendet: [], schluesselGesendet: 0, direkt: 0, geprueft: 0, schluesselInAntwort: 0, adresseInAntwort: 0 }
  const messwerte = []
  const kontrastZeilen = []
  const deckungen = []
  const normal = MODUS === 'normal'

  if (!NUR || NUR === 'datenquellen') {
    const kontext = await browser.newContext({ serviceWorkers: 'block' })
    try {
      // Für diesen Linknachweis ist keine Fremdanfrage erforderlich.
      await kontext.route('**/*', route => new URL(route.request().url()).origin === new URL(BASIS).origin ? route.continue() : route.abort())
      const seite = await kontext.newPage()
      await seite.goto(`${BASIS}/datenquellen`, { waitUntil: 'domcontentloaded' })
      await seite.locator('#unsplash').waitFor()
      const links = await seite.locator('#unsplash a').evaluateAll(elemente => elemente.map(a => ({ name: a.textContent.trim(), href: a.href })))
      urteil('Datenquellen: genau zwei Unsplash-Links', links.length === 2)
      for (const [name, pfad] of [['Unsplash', '/'], ['Unsplash-Lizenz', '/license']]) {
        const treffer = links.filter(link => link.name === name)
        const url = treffer.length === 1 ? new URL(treffer[0].href) : null
        urteil(
          `Datenquellen: ${name} hat das richtige Ziel und beide UTM-Parameter genau einmal`,
          url?.origin === 'https://unsplash.com' && url.pathname === pfad &&
            JSON.stringify(url.searchParams.getAll('utm_source')) === '["jetnity"]' &&
            JSON.stringify(url.searchParams.getAll('utm_medium')) === '["referral"]',
          treffer.length === 1 ? treffer[0].href : 'Link fehlt oder ist mehrfach vorhanden',
        )
      }
      await seite.locator('#unsplash').screenshot({ path: join(AUS, 'datenquellen-unsplash-links.png') })
    } finally {
      await kontext.close()
    }
    if (NUR === 'datenquellen') return teilergebnis(browser)
  }

  // ----- 0. Gemeldet wird nur, was der Browser tatsächlich dargestellt hat -----
  // Erste Phase auf frischem Server (die Meldung wird je Foto und Instanz nur einmal gesendet): «Entdecken» zeigt die Karten
  // für Bali (BaliGut3) und Amsterdam (AmsGut1). Das zweite Bali-Foto (BaliGut4) ist das Foto des Heros der Startseite und
  // steht auf dieser Seite nirgends.
  if (normal && !NUR) {
    const protokollAb = aufrufeLesen().length
    const postsAb = netz.verwendet.length
    const kontext = await neuerKontext(browser, BREITEN[1], 'light', null, netz, bildDaten)
    const seite = await kontext.newPage()
    netzBeobachten(seite, netz)
    await seite.goto(`${BASIS}/entdecken`, { waitUntil: 'domcontentloaded' })
    await seite.waitForSelector('main ul > li:has(article)', { timeout: 30_000 })
    await seite.waitForTimeout(800)
    await bilderWarten(seite, 'main ul > li:has(article) img')
    await seite.waitForTimeout(2000)
    const beiBrowser = netz.verwendet.slice(postsAb)
    const beiServer = meldungenSeit(protokollAb).sort()
    urteil('Meldung «Download»: der Browser meldet genau die zwei dargestellten Fotos (Bali, Amsterdam), je eines', JSON.stringify(beiBrowser.map((e) => e.foto).sort()) === JSON.stringify(['AmsGut1', 'BaliGut3']), JSON.stringify(beiBrowser.map((e) => e.foto)))
    urteil('Meldung «Download»: der Server meldet genau diese zwei an Unsplash, nicht das nur im Hero der Startseite verwendete Foto (BaliGut4)', JSON.stringify(beiServer) === JSON.stringify(['AmsGut1', 'BaliGut3']), JSON.stringify(beiServer))
    urteil('Meldung «Download»: Inhalt nur die Kennung (ein Feld «meldung»), JSON, ohne Cookies', beiBrowser.length > 0 && beiBrowser.every((e) => e.felder?.length === 1 && e.felder[0] === 'meldung' && /application\/json/.test(e.typ) && !e.cookie), JSON.stringify(beiBrowser.map((e) => e.felder)))
    await kontext.close()
  }

  // ----- 1. Reisekopf im Arbeitsbereich -----
  const reisen = normal
    ? [
        { name: 'foto', reise: alsRoh(laden('graz')), erwartet: { art: 'unsplash', alt: 'Foto von Graz, Österreich', breite: 1600 } },
        // Lissabon: nur ein Foto ohne Ortsbezug (wird nicht gezeigt). Zermatt: keine Treffer. Beide bleiben beim Motiv.
        { name: 'ohne-treffer-lissabon', reise: alsRoh(laden('lissabon')), erwartet: { art: 'motiv' } },
        { name: 'ohne-treffer-zermatt', reise: alsRoh(laden('zermatt')), erwartet: { art: 'motiv' } },
        // Salzburg: ein gutes Foto, dessen Bilddatei nie lädt (404). Es wird nie dargestellt, also auch nie gemeldet.
        { name: 'bild-laedt-nicht-salzburg', reise: salzburg(), erwartet: { art: 'motiv' }, optionen: { kaputt: ['salzkaputt1'] } },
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
        const kontext = await neuerKontext(browser, breite, thema, szenario.reise, netz, bildDaten, szenario.optionen ?? {})
        const seite = await kontext.newPage()
        netzBeobachten(seite, netz)
        const bilderVorher = netz.bilder.length
        const anfragenVorher = netz.alle.length
        const postsVorher = netz.verwendet.length
        await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
        // Der Fotokopf steht seit ADR-0285 nur noch in «Organisieren».
        await seite.goto(`${BASIS}/reisen/${szenario.reise.id}?ansicht=organisieren`, { waitUntil: 'domcontentloaded' })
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
        if (art === 'motiv' && !szenario.optionen?.kaputt) urteil(`${marke}: kein Foto angefragt, das Motiv ist die ganze Antwort`, netz.bilder.length === bilderVorher, `Unsplash-Bilder ${netz.bilder.length - bilderVorher}`)
        if (szenario.optionen?.kaputt) {
          urteil(`${marke}: die Bilddatei wurde angefragt (404) und das Motiv ist an ihre Stelle getreten`, netz.bilder.length > bilderVorher, `Unsplash-Bilder ${netz.bilder.length - bilderVorher}`)
          urteil(`${marke}: nie dargestellt, nie gemeldet (kein POST des Browsers, keine Meldung an Unsplash)`, netz.verwendet.length === postsVorher && !meldungenSeit(0).includes('SalzKaputt1'), `POST ${netz.verwendet.length - postsVorher}, Meldungen ${JSON.stringify(meldungenSeit(0))}`)
        }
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

  // ----- 2b. Etappen im Reiseplan: Miniaturen (Liste, Detail) mit eigenem ⓘ oder neutralem Motiv -----
  // Die Reise Wien → Graz: Wien hat in den Testdaten kein Foto (Motiv), Graz ein Foto. Die Variante «klein-kaputt» lässt
  // jede kleine Bilddatei (720 px, Miniatur) mit 404 scheitern. Dass der Reisekopf (1600 px) davon unberührt bleibt, prüft
  // 2c an einer Reise, deren Kopf selbst ein Foto trägt (hier zeigt der Kopf Wien: Motiv).
  const etappenReise = alsRoh(laden('wien-graz'))
  const etappenVarianten = normal ? [{ name: 'foto' }, { name: 'klein-kaputt', kaputt: ['w=720'] }] : [{ name: 'motiv' }]
  for (const variante of etappenVarianten) {
    for (const breite of BREITEN_ETAPPEN) {
      for (const thema of THEMEN) {
        const marke = `etappen-${variante.name}-${breite.name}-${thema}`
        if (NUR && !marke.includes(NUR)) continue
        const kontext = await neuerKontext(browser, breite, thema, etappenReise, netz, bildDaten, { kaputt: variante.kaputt })
        const seite = await kontext.newPage()
        netzBeobachten(seite, netz)
        const anfragenVorher = netz.alle.length
        await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
        await seite.goto(`${BASIS}/reisen/${etappenReise.id}?ansicht=plan`, { waitUntil: 'domcontentloaded' })
        await seite.waitForSelector('[data-et-stage-zeile]', { timeout: 30_000 })
        await seite.waitForTimeout(normal ? 1500 : 2500)
        await bilderWarten(seite, '[data-et-stage-zeile]')
        const g = await seite.evaluate(etappenMessen, { nennung: SICHTBARE_NENNUNG.source })
        messwerte.push({ marke, ...g })
        urteil(`${marke}: kein horizontales Scrollen`, g.dokumentBreite <= g.fensterBreite, `Dokument ${g.dokumentBreite}/${g.fensterBreite}`)
        urteil(`${marke}: zwei Etappenkacheln (Wien, Graz)`, g.zeilen.length === 2 && /Wien/.test(g.zeilen[0].titel ?? '') && /Graz/.test(g.zeilen[1].titel ?? ''), JSON.stringify(g.zeilen.map((z) => z.titel)))
        const [wien, graz] = g.zeilen
        for (const [name, zeile] of [['Wien', wien], ['Graz', graz]]) {
          urteil(`${marke}: ${name}: in der Kachel kein weiteres bedienbares Element, das ⓘ nie im Knopf`, zeile && zeile.verschachtelt === 0 && !zeile.nachweisImKnopf, `bedienbar ${zeile?.verschachtelt}`)
          urteil(`${marke}: ${name}: keine sichtbare Nennung (Foto, Unsplash, Illustration, Bildnachweis)`, zeile && !zeile.sichtbareNennung, zeile?.sichtbarerText)
        }
        const zeigtFoto = normal && variante.name === 'foto'
        urteil(
          `${marke}: Wien ohne Foto → Miniatur ist das neutrale Motiv (kein Bild, kein ⓘ)`,
          wien.hatMiniatur && wien.motive === 1 && !wien.bild && wien.knoepfe === 0,
          `Motive ${wien.motive}, Bild ${Boolean(wien.bild)}, ⓘ ${wien.knoepfe}`,
        )
        if (zeigtFoto) {
          urteil(`${marke}: Graz: Miniatur ist das Foto (geladen, dekorativ alt="", ohne Referrer, 720 px vom Bild-Netzwerk, nicht über den Bildserver)`,
            Boolean(graz.bild?.geladen) && graz.bild.alt === '' && graz.bild.referrer === 'no-referrer' && graz.bild.src.startsWith('https://images.unsplash.com/') && new URL(graz.bild.src).searchParams.get('w') === '720' && graz.motive === 0,
            `${graz.bild?.src?.slice(0, 80)}`)
          urteil(`${marke}: Graz: genau ein ⓘ zum Foto, als Geschwister der Kachel (Ecke ${graz.ecke})`, graz.knoepfe === 1 && graz.nachweisGeschwister && graz.ecke === 'miniatur', `ⓘ ${graz.knoepfe}, Geschwister ${graz.nachweisGeschwister}`)
          urteil(`${marke}: Graz: Trefferfläche des ⓘ mindestens ${MIN_KNOPF} px, im Fenster`, (graz.knopf?.w ?? 0) >= MIN_KNOPF && (graz.knopf?.h ?? 0) >= MIN_KNOPF && graz.knopfImFenster, `${graz.knopf?.w}×${graz.knopf?.h}`)
          urteil(`${marke}: Graz: sichtbare Scheibe klein (höchstens 24 px) und in der Ecke der Miniatur`, (graz.scheibe?.w ?? 99) <= 24 && graz.scheibeInMiniatur, `${graz.scheibe?.w?.toFixed(1)} px`)
          urteil(`${marke}: Graz: ⓘ überdeckt keinen Text (Scheibe) und seine Trefferfläche keinen Text der Kachel`, !graz.scheibeUeberText && graz.trefferUeberText === 0, `Scheibe über Text ${graz.scheibeUeberText}, Treffer über Text ${graz.trefferUeberText} px²`)
          console.log(`INFO  ${marke}: Graz: die Trefferfläche des ⓘ deckt ${Math.round((graz.anteilMiniatur ?? 0) * 100)} % der Miniatur; der Rest der Kachel öffnet die Etappe`)
        } else {
          urteil(
            `${marke}: Graz ${normal ? '(Miniatur lädt nicht)' : '(Unsplash nicht verfügbar)'} → neutrales Motiv statt Foto, kein ⓘ, kein kaputtes Bild`,
            graz.hatMiniatur && graz.motive === 1 && !graz.bild && graz.knoepfe === 0,
            `Motive ${graz.motive}, Bild ${Boolean(graz.bild)}, ⓘ ${graz.knoepfe}`,
          )
        }
        nurUnsplashBilder(marke, netz, anfragenVorher)

        const kontrastKachel = await seite.evaluate(textKontrastBerechnet, '[data-et-stage-zeile] button.et-stage')
        const gemessen = kontrastKachel.filter((w) => w.roh != null)
        urteil(
          `${marke}: Kontrast des Kachel-Textes (berechnet, einfarbiger Grund) ≥ ${GRENZE_TEXT} : 1`,
          kontrastKachel.length > 0 && gemessen.length === kontrastKachel.length && gemessen.every((w) => w.roh >= (w.gross ? GRENZE_TITEL : GRENZE_TEXT)),
          `${gemessen.length}/${kontrastKachel.length} gemessen, schlechtester ${gemessen.length ? Math.min(...gemessen.map((w) => w.roh)).toFixed(2) : '–'}`,
        )
        await seite.screenshot({ path: join(AUS, `${marke}.png`) })
        await seite.locator('[data-et-stage-zeile]').first().scrollIntoViewIfNeeded()
        await seite.locator('.et-board, [data-trip-atlas]').first().screenshot({ path: join(AUS, `${marke}-liste.png`) }).catch(() => undefined)

        if (zeigtFoto) {
          const kn = '[data-et-stage-zeile] .bildnachweis-knopf'
          await nachweisPruefen(seite, marke, kn, breite.telefon, AUS)
          urteil(`${marke}: ⓘ öffnet nicht die Etappe (kein Wechsel in die Detailansicht)`, (await seite.locator('.et-back').count()) === 0)

          // Tastatur: Kachel, dann ⓘ als nächster Halt; Enter öffnet, Escape schliesst und lässt den Fokus am ⓘ.
          await seite.locator('[data-et-stage-zeile]').nth(1).locator('button.et-stage').focus()
          await seite.keyboard.press('Tab')
          const halt = await seite.evaluate(() => {
            const el = document.activeElement
            const stil = el ? getComputedStyle(el) : null
            return { knopf: Boolean(el?.classList.contains('bildnachweis-knopf')), inZeile: Boolean(el?.closest('[data-et-stage-zeile]')), outline: stil ? `${stil.outlineStyle} ${stil.outlineWidth}` : '', name: el?.getAttribute('aria-label') ?? '' }
          })
          urteil(`${marke}: Tastatur: nach der Kachel ist das ⓘ der nächste Halt, mit sichtbarem Fokus und Namen`, halt.knopf && halt.inZeile && !/^none/.test(halt.outline) && parseFloat(halt.outline.split(' ')[1]) >= 2 && halt.name.length > 0, `${halt.outline}, «${halt.name}»`)
          await seite.keyboard.press('Enter')
          await seite.waitForTimeout(200)
          const offen = await seite.evaluate(() => ({ expanded: document.activeElement?.getAttribute('aria-expanded'), feld: Boolean([...document.querySelectorAll('.bildnachweis-feld')].find((el) => !el.hidden)) }))
          urteil(`${marke}: Tastatur: Enter öffnet die Nennung (aria-expanded, Feld sichtbar), Fokus bleibt am ⓘ`, offen.expanded === 'true' && offen.feld)
          await seite.keyboard.press('Escape')
          await seite.waitForTimeout(200)
          const zu = await seite.evaluate(() => ({ knopf: Boolean(document.activeElement?.classList.contains('bildnachweis-knopf')), feld: Boolean([...document.querySelectorAll('.bildnachweis-feld')].find((el) => !el.hidden)) }))
          urteil(`${marke}: Tastatur: Escape schliesst und lässt den Fokus am ⓘ`, zu.knopf && !zu.feld)
          await seite.keyboard.press('Shift+Tab')
          urteil(`${marke}: Tastatur: Umschalt+Tab führt zurück zur Kachel`, await seite.evaluate(() => document.activeElement?.classList.contains('et-stage') ?? false))

          // Detailansicht: Miniatur und ⓘ nebeneinander.
          await seite.locator('[data-et-stage-zeile]').nth(1).locator('button.et-stage').click()
          await seite.waitForSelector('.et-detail-title', { timeout: 10_000 })
          await seite.waitForTimeout(600)
          const detail = await seite.evaluate(etappenDetailMessen)
          urteil(`${marke}: Detailansicht Graz: Foto mit genau einem ⓘ daneben, nichts ineinander, kein Scrollen`, Boolean(detail) && detail.bild && detail.geladen && detail.knoepfe === 1 && detail.motive === 0 && !detail.ineinander && detail.dokumentBreite <= detail.fensterBreite, JSON.stringify(detail))
          if (thema === 'light') await seite.screenshot({ path: join(AUS, `${marke}-detail.png`) })
          await nachweisPruefen(seite, `${marke}-detail`, '.et-detail-title .bildnachweis-knopf', breite.telefon, AUS)
          await seite.locator('.et-back').first().click()
          await seite.waitForSelector('[data-et-stage-zeile]', { timeout: 10_000 })
          await seite.locator('[data-et-stage-zeile]').nth(0).locator('button.et-stage').click()
          await seite.waitForSelector('.et-detail-title', { timeout: 10_000 })
          const detailWien = await seite.evaluate(etappenDetailMessen)
          urteil(`${marke}: Detailansicht Wien: neutrales Motiv, kein ⓘ`, Boolean(detailWien) && !detailWien.bild && detailWien.motive === 1 && detailWien.knoepfe === 0, JSON.stringify(detailWien))
          await seite.locator('.et-back').first().click()
          await seite.waitForSelector('[data-et-stage-zeile]', { timeout: 10_000 })
          if (thema === 'light') {
            const sk = await scheibenKontrast(seite, '[data-et-stage-zeile] .bildnachweis-knopf')
            urteil(`${marke}: Zeichen des ⓘ weiss auf Scheibe ≥ ${GRENZE_TEXT} : 1`, Boolean(sk) && sk.verhaeltnis >= GRENZE_TEXT, `${sk?.verhaeltnis.toFixed(2)}`)
          }
        }

        // Schrift auf 200 %: kein Überlauf, ⓘ im Fenster, nichts übereinander.
        if (thema === 'light') {
          await seite.evaluate(() => { document.documentElement.style.fontSize = '200%' })
          await seite.waitForTimeout(400)
          const gross = await seite.evaluate(etappenMessen, { nennung: SICHTBARE_NENNUNG.source })
          const fotoKachel = gross.zeilen[1]
          urteil(`${marke}: Schrift 200 %: kein horizontales Scrollen`, gross.dokumentBreite <= gross.fensterBreite, `Dokument ${gross.dokumentBreite}/${gross.fensterBreite}`)
          if (zeigtFoto) urteil(`${marke}: Schrift 200 %: ⓘ im Fenster, Scheibe überdeckt keinen Text, in der Kachel nichts Verschachteltes`, fotoKachel.knoepfe === 1 && fotoKachel.knopfImFenster && !fotoKachel.scheibeUeberText && fotoKachel.verschachtelt === 0, `ⓘ ${fotoKachel.knoepfe}, Scheibe über Text ${fotoKachel.scheibeUeberText}`)
          await seite.screenshot({ path: join(AUS, `${marke}-200.png`) })
          await seite.evaluate(() => { document.documentElement.style.fontSize = '' })
        }
        await kontext.close()
      }
    }
  }

  if (NUR && NUR !== 'bilder') return teilergebnis(browser)

  // ----- 2c. Eine kleine Bilddatei fällt aus, die grosse nicht: der Zustand gilt je Bilddatei, nicht je Ort -----
  // Reise Graz im Plan: der Reisekopf trägt das Foto (1600 px) mit ⓘ; jede Miniatur (720 px) scheitert mit 404 und wird
  // zum neutralen Motiv ohne ⓘ. Der Kopf darf davon nichts merken.
  if (normal) {
    const grazReise = alsRoh(laden('graz'))
    for (const thema of THEMEN) {
      for (const breite of BREITEN_ETAPPEN.filter((b) => b.name !== '1280')) {
        const marke = `etappen-grosse-datei-bleibt-${breite.name}-${thema}`
        if (NUR && !marke.includes(NUR)) continue
        const kontext = await neuerKontext(browser, breite, thema, grazReise, netz, bildDaten, { kaputt: ['w=720'] })
        const seite = await kontext.newPage()
        netzBeobachten(seite, netz)
        const postsVorher = netz.verwendet.length
        await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
        await seite.goto(`${BASIS}/reisen/${grazReise.id}?ansicht=plan`, { waitUntil: 'domcontentloaded' })
        await seite.waitForSelector('[data-et-stage-zeile]', { timeout: 30_000 })
        await seite.waitForTimeout(2000)
        const liste = await seite.evaluate(etappenMessen, { nennung: SICHTBARE_NENNUNG.source })
        urteil(`${marke}: jede Miniatur fiel aufs neutrale Motiv zurück (kein Bild, kein ⓘ, kein kaputtes Bild)`, liste.zeilen.length > 0 && liste.zeilen.every((z) => z.hatMiniatur && z.motive === 1 && !z.bild && z.knoepfe === 0), JSON.stringify(liste.zeilen.map((z) => ({ m: z.motive, b: Boolean(z.bild), k: z.knoepfe }))))
        const knoepfe = await seite.locator('.bildnachweis-knopf').count()
        urteil(`${marke}: im Reiseplan steht kein ⓘ, weil dort kein Foto steht`, knoepfe === 0, `${knoepfe}`)
        const imPlan = netz.verwendet.slice(postsVorher).map((e) => e.foto)
        urteil(`${marke}: im Reiseplan meldet der Browser kein nicht dargestelltes Foto`, imPlan.length === 0, JSON.stringify(imPlan))
        if (thema === 'light') await seite.screenshot({ path: join(AUS, `${marke}.png`) })
        // Der Fotokopf steht seit ADR-0285 nur noch in «Organisieren». Er muss sein Foto trotz der kaputten Miniatur behalten.
        await seite.goto(`${BASIS}/reisen/${grazReise.id}?ansicht=organisieren`, { waitUntil: 'domcontentloaded' })
        await seite.waitForSelector('.reisekopf h1', { timeout: 30_000 })
        await seite.waitForTimeout(2000)
        await bilderWarten(seite, '.reisekopf')
        const kopf = await seite.evaluate(flaechenMessen, { selektor: '.reisekopf', bild: '.reisekopf-grund img', nennung: SICHTBARE_NENNUNG.source })
        const k = kopf.flaechen[0]
        urteil(`${marke}: der Reisekopf (1600 px) behält sein Foto und sein ⓘ`, Boolean(k?.bild?.geladen) && k.knoepfe === 1 && k.motive === 0 && new URL(k.bild.src).searchParams.get('w') === '1600', `Bild ${Boolean(k?.bild?.geladen)}, ⓘ ${k?.knoepfe}, Motive ${k?.motive}`)
        const gemeldet = netz.verwendet.slice(postsVorher).map((e) => e.foto)
        urteil(`${marke}: der Browser meldet das dargestellte Foto des Kopfes höchstens einmal und kein nicht dargestelltes`, gemeldet.length <= 1 && gemeldet.every((f) => f === 'GrazGut4'), JSON.stringify(gemeldet))
        await kontext.close()
      }
    }
  }

  // ----- 3. Foto lädt nicht: stiller Rückfall auf das neutrale Motiv -----
  if (normal && !NUR) {
    for (const seiteDef of seiten) {
      const kontext = await neuerKontext(browser, BREITEN[1], 'light', null, netz, bildDaten, { kaputt: ['amsgut1'] })
      const seite = await kontext.newPage()
      netzBeobachten(seite, netz)
      const postsAb = netz.verwendet.length
      await seite.goto(`${BASIS}${seiteDef.pfad}`, { waitUntil: 'domcontentloaded' })
      await seite.waitForSelector(seiteDef.karten, { timeout: 30_000 })
      await seite.waitForTimeout(800)
      await bilderWarten(seite, seiteDef.kartenBild)
      await seite.waitForTimeout(1200)
      const gesendet = netz.verwendet.slice(postsAb).map((e) => e.foto)
      urteil(
        `${seiteDef.name}: der Browser meldet nur Fotos, die geladen wurden (nie das fehlerhafte Amsterdam-Foto), je Foto einmal`,
        gesendet.length > 0 && !gesendet.includes('AmsGut1') && new Set(gesendet).size === gesendet.length,
        JSON.stringify(gesendet),
      )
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
      { name: 'reisekopf', flaeche: FLAECHEN.reisekopf, reise: graz, pfad: () => `/reisen/${graz.id}?ansicht=organisieren`, warten: '.reisekopf h1', bild: '.reisekopf-grund img', themen: THEMEN },
      { name: 'hero', flaeche: FLAECHEN.hero, reise: null, pfad: () => '/', warten: '.hs-hero h1', bild: '.hs-hero-bild img', themen: ['light'] },
      { name: 'reisekopf-motiv', flaeche: FLAECHEN.reisekopf, reise: zermatt, pfad: () => `/reisen/${zermatt.id}?ansicht=organisieren`, warten: '.reisekopf h1', bild: null, themen: THEMEN },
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
  const protokoll = aufrufeLesen()
  const reservierungen = protokoll.filter((eintrag) => eintrag.reservierung)
  const aufrufeRoh = protokoll.filter((eintrag) => !eintrag.reservierung)
  const aufrufe = aufrufeRoh.filter((eintrag) => !eintrag.ping)
  const meldungen = aufrufeRoh.filter((eintrag) => eintrag.ping)
  const orte = existsSync(ORTE) ? readFileSync(ORTE, 'utf8').trim().split('\n').filter(Boolean).map((zeile) => JSON.parse(zeile)) : []
  const suchen = aufrufe.map((aufruf) => aufruf.suche).sort()
  const ohneBudget = MODUS === 'ohne-budget'
  const erwarteteSuchen = ohneBudget
    ? []
    : normal
      ? ['Amsterdam Netherlands', 'Bali Indonesia', 'Graz Austria', 'Lissabon Portugal', 'Salzburg Austria', 'Wien Austria', 'Zermatt Switzerland']
      : ['Amsterdam Netherlands', 'Bali Indonesia', 'Graz Austria', 'Lissabon Portugal', 'Wien Austria', 'Zermatt Switzerland']
  urteil('Zwischenspeicher: je Ort genau eine Suche trotz vieler Seitenaufrufe und frischer Browser', JSON.stringify(suchen) === JSON.stringify(erwarteteSuchen), JSON.stringify(suchen))
  const gelesen = [...new Set(orte.map((eintrag) => eintrag.filter))].sort()
  const erwarteteLesungen = ['in.(geonames:1650535)', 'in.(geonames:2267057)', 'in.(geonames:2657928)', 'in.(geonames:2759794)', 'in.(geonames:2761369)', 'in.(geonames:2778067)']
  if (normal) erwarteteLesungen.splice(2, 0, 'in.(geonames:2657896)', 'in.(geonames:2766824)')
  urteil(
    'Ortsabfrage: nur lesend, nur die belegten Orte',
    orte.every((eintrag) => eintrag.methode === 'GET' && eintrag.pfad === '/rest/v1/places') && (ohneBudget || JSON.stringify(gelesen) === JSON.stringify(erwarteteLesungen.sort())),
    JSON.stringify(gelesen),
  )
  if (ohneBudget) {
    urteil('fail-closed: ohne angeschlossenen gemeinsamen Speicher kein einziger Aufruf an api.unsplash.com, keine Reservierung, keine Meldung, keine Bilddatei von Unsplash', aufrufeRoh.length === 0 && reservierungen.length === 0 && netz.verwendet.length === 0 && netz.bilder.length === 0, `Aufrufe ${aufrufeRoh.length}, Reservierungen ${reservierungen.length}, POST ${netz.verwendet.length}, Bilder ${netz.bilder.length}`)
  } else {
    urteil('Anfrage an Unsplash: Schlüssel im Kopf Authorization, nie in der Adresse', aufrufeRoh.length > 0 && aufrufeRoh.every((aufruf) => aufruf.authorization === 'ok' && aufruf.schluesselInAdresse === false), `${aufrufeRoh.length} Aufrufe`)
    urteil('Anfrage an Unsplash: Querformat, hoher Filter, 12 Treffer', aufrufe.every((aufruf) => aufruf.parameter.orientation === 'landscape' && aufruf.parameter.content_filter === 'high' && aufruf.parameter.per_page === '12'))
    urteil(
      'Gemeinsames Stundenbudget: jeder Aufruf an Unsplash (Suche und Meldung zusammen) hatte genau eine Reservierung, zusammen höchstens 40 (Testdoppelgänger im Prozess, kein Nachweis für Preview)',
      reservierungen.length === aufrufeRoh.length && aufrufeRoh.length <= 40,
      `${aufrufe.length} Suchen + ${meldungen.length} Meldungen = ${aufrufeRoh.length} Aufrufe, ${reservierungen.length} Reservierungen`,
    )
  }
  if (normal) {
    const gemeldet = meldungen.map((eintrag) => eintrag.foto).sort()
    urteil(
      'Meldung «Download» an Unsplash: genau einmal je tatsächlich dargestelltes Foto (Graz, Bali ×2, Amsterdam), nie ein verworfenes oder nicht geladenes (Salzburg)',
      JSON.stringify(gemeldet) === JSON.stringify(['AmsGut1', 'BaliGut3', 'BaliGut4', 'GrazGut4']),
      JSON.stringify(gemeldet),
    )
    urteil('Meldung an Unsplash: Schlüssel im Kopf, Parameter der API (ixid) erhalten, nie ein Foto ohne Zuordnung', meldungen.every((m) => m.authorization === 'ok' && m.schluesselInAdresse === false && Boolean(m.parameter.ixid)), `${meldungen.length} Meldungen`)
    urteil('Browser: jede Meldung nur mit Kennung im Inhalt (ein Feld), JSON, ohne Cookies, nie eine Anfrage an api.unsplash.com', netz.verwendet.length > 0 && netz.verwendet.every((e) => e.felder?.length === 1 && e.felder[0] === 'meldung' && /application\/json/.test(e.typ) && !e.cookie), `${netz.verwendet.length} POST`)
  } else {
    urteil('Ausfall und fail-closed: Fotos werden nicht gezeigt, also auch nicht gemeldet', meldungen.length === 0 && netz.verwendet.length === 0, `${meldungen.length} Meldungen, ${netz.verwendet.length} POST`)
  }
  urteil('Browser: nie eine Anfrage direkt an api.unsplash.com', netz.direkt === 0, `${netz.direkt}`)
  urteil('Browser: nie eine Fremdanfrage ausser dem Unsplash-CDN', netz.fremd.length === 0, netz.fremd.slice(0, 3).join(', '))
  urteil('Browser: Schlüssel in keiner Anfrage', netz.schluesselGesendet === 0, `${netz.alle.length} Anfragen`)
  urteil('Browser: Schlüssel in keiner Antwort (Dokument, Skript, Stil, API)', netz.schluesselInAntwort === 0 && netz.geprueft > 50, `${netz.geprueft} Antworten geprüft`)
  urteil('Browser: Adresse der Download-Meldung und api.unsplash.com in keiner Antwort', netz.adresseInAntwort === 0, `${netz.adresseInAntwort}`)
  const serverlog = existsSync(SERVERLOG) ? readFileSync(SERVERLOG, 'utf8') : ''
  urteil('Serverprotokoll enthält den Schlüssel nicht', !serverlog.includes(SCHLUESSEL), `${serverlog.length} Zeichen`)

  // Eingaben des Clients erzeugen nie eine Suche.
  const vorher = aufrufeLesen().length
  const abfragen = [
    '/api/travel-images?place=geonames:999999999&country=AT',
    '/api/travel-images?place=geonames:2778067&country=DE',
    '/api/travel-images?place=geonames:2778067&country=AT&name=Paris',
    '/api/travel-images?place=Paris&country=FR',
    '/api/travel-images?place=geonames:1%3B%20drop&country=AT',
  ]
  const status = []
  for (const abfrage of abfragen) {
    const antwort = await lokalAbrufen(`${BASIS}${abfrage}`)
    status.push(`${antwort.status}`)
  }
  const nachher = aufrufeLesen().length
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
