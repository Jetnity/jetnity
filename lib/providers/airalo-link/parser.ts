// Fail-closed Parser für das dokumentierte Google-Merchant-XML.
// Keine erfundenen Länder, Kurse oder ergänzten Daten. P1-Währungs- und Datumsregeln bleiben.

import { BETRAG_NICHT_LESBAR, betragLesbar } from '@/lib/trips/bezeichnungen'
import { airaloP1KalenderdatumZulaessig, airaloP1WaehrungZulaessig } from '@/lib/trips/airalo-p1/vertrag'
import { airaloP2ZielZulaessig } from '@/lib/trips/airalo-p2-link/ziel'

export type AiraloP2Preis = {
  betrag: number
  waehrung: string
  roh: string
}

export type AiraloP2Datenmenge =
  | { art: 'volumen'; wert: number; einheit: 'MB' | 'GB' }
  | { art: 'unlimited'; belegt: true }
  | { art: 'unbekannt' }

export type AiraloP2FeedAngebot = {
  id: string
  titel: string
  marke: string
  ziel: string
  regulaer: AiraloP2Preis
  aktion: AiraloP2Preis | null
  aktionsende: string | null
  aktionsendeStatus: 'unbekannt' | 'gueltig' | 'abgelaufen' | 'ungueltig'
  aktionAlsKaufpreis: boolean
  verfuegbarkeit: 'verfuegbar' | 'nicht_verfuegbar' | 'unbekannt'
  daten: AiraloP2Datenmenge
  gueltigkeitTage: number | null
  netzbetreiber: string | null
  land: string | null
  region: string | null
  beschreibung: string | null
}

export type AiraloP2FeedDiagnose =
  | 'OK'
  | 'FORMAT'
  | 'LEER'
  | 'XXE'
  | 'KEINE_GUELTIGEN_SAETZE'

export type AiraloP2FeedLesung = {
  diagnose: AiraloP2FeedDiagnose
  angebote: AiraloP2FeedAngebot[]
  verworfen: number
  quelldatum: string | null
  aktualitaet: 'bestaetigt' | 'Aktualität nicht bestätigt'
}

const PREIS = /^(\d+(?:\.\d{1,2})?) ([A-Z]{3})$/

function textInhalt(block: string, namen: readonly string[]): string | null {
  for (const name of namen) {
    const muster = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i')
    const treffer = block.match(muster)
    if (!treffer) continue
    const roh = treffer[1]!.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim()
    if (roh !== '') return decodeXml(roh)
  }
  return null
}

function decodeXml(wert: string): string {
  return wert
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&')
}

function preisLesen(roh: string | null): AiraloP2Preis | null {
  if (!roh) return null
  const treffer = roh.trim().match(PREIS)
  if (!treffer) return null
  const betrag = Number(treffer[1])
  const waehrung = treffer[2]!
  if (!Number.isFinite(betrag) || betrag < 0) return null
  if (!airaloP1WaehrungZulaessig(waehrung)) return null
  if (betragLesbar(betrag, waehrung).includes(BETRAG_NICHT_LESBAR)) return null
  return { betrag, waehrung, roh: roh.trim() }
}

function datenAusTitel(titel: string): AiraloP2Datenmenge {
  if (/\bunlimited\b|\bunbegrenzt\b/i.test(titel)) return { art: 'unlimited', belegt: true }
  const treffer = titel.match(/\b(\d+(?:\.\d+)?)\s*(GB|MB)\b/i)
  if (!treffer) return { art: 'unbekannt' }
  const wert = Number(treffer[1])
  const einheit = treffer[2]!.toUpperCase() as 'MB' | 'GB'
  if (!Number.isFinite(wert) || wert <= 0) return { art: 'unbekannt' }
  return { art: 'volumen', wert, einheit }
}

function tageAusTitel(titel: string): number | null {
  const treffer = titel.match(/\b(\d+)\s*(?:days?|tage?)\b/i)
  if (!treffer) return null
  const tage = Number(treffer[1])
  return Number.isInteger(tage) && tage > 0 ? tage : null
}

function netzAusTitel(titel: string): string | null {
  const ohneDaten = titel
    .replace(/\b\d+(?:\.\d+)?\s*(?:GB|MB)\b/gi, ' ')
    .replace(/\b\d+\s*(?:days?|tage?)\b/gi, ' ')
    .replace(/\bunlimited\b|\bunbegrenzt\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return ohneDaten === '' ? null : ohneDaten
}

function verfuegbarkeitLesen(wert: string | null): AiraloP2FeedAngebot['verfuegbarkeit'] {
  if (!wert) return 'unbekannt'
  const normal = wert.trim().toLowerCase()
  if (normal === 'in stock' || normal === 'in_stock' || normal === 'verfügbar' || wert.trim() === 'verfuegbar') return 'verfuegbar'
  if (normal === 'out of stock' || normal === 'out_of_stock' || normal === 'nicht verfügbar') return 'nicht_verfuegbar'
  return 'unbekannt'
}

function angebotSchluessel(angebot: AiraloP2FeedAngebot): string {
  return JSON.stringify(angebot)
}

function satzLesen(block: string, heute: string): AiraloP2FeedAngebot | null {
  const id = textInhalt(block, ['g:id', 'id'])
  const titel = textInhalt(block, ['g:title', 'title'])
  const marke = textInhalt(block, ['g:brand', 'brand'])
  const ziel = textInhalt(block, ['g:link', 'link'])
  const regulaer = preisLesen(textInhalt(block, ['g:price', 'price']))
  if (!id || !titel || !marke || !ziel || !regulaer) return null
  if (marke !== 'Airalo') return null
  if (!airaloP2ZielZulaessig(ziel)) return null

  const aktionRoh = textInhalt(block, ['g:sale_price', 'sale_price'])
  const aktion = aktionRoh ? preisLesen(aktionRoh) : null
  if (aktionRoh && !aktion) return null
  if (aktion && aktion.waehrung !== regulaer.waehrung) return null

  const endeRoh = textInhalt(block, ['g:sale_price_effective_date', 'sale_price_effective_date'])
  let aktionsende: string | null = null
  let aktionsendeStatus: AiraloP2FeedAngebot['aktionsendeStatus'] = aktion ? 'unbekannt' : 'unbekannt'
  if (aktion && endeRoh) {
    const ende = endeRoh.includes('/') ? endeRoh.split('/')[1]?.slice(0, 10) ?? endeRoh : endeRoh.slice(0, 10)
    if (!airaloP1KalenderdatumZulaessig(ende)) {
      aktionsendeStatus = 'ungueltig'
    } else {
      aktionsende = ende
      aktionsendeStatus = ende < heute ? 'abgelaufen' : 'gueltig'
    }
  } else if (aktion) {
    aktionsendeStatus = 'unbekannt'
  }

  return {
    id,
    titel,
    marke,
    ziel,
    regulaer,
    aktion,
    aktionsende,
    aktionsendeStatus: aktion ? aktionsendeStatus : 'unbekannt',
    aktionAlsKaufpreis: Boolean(aktion && aktionsendeStatus === 'gueltig'),
    verfuegbarkeit: verfuegbarkeitLesen(textInhalt(block, ['g:availability', 'availability'])),
    daten: datenAusTitel(titel),
    gueltigkeitTage: tageAusTitel(titel),
    netzbetreiber: netzAusTitel(titel),
    land: null,
    region: null,
    beschreibung: textInhalt(block, ['g:description', 'description']),
  }
}

export function airaloP2FeedLesen(xml: unknown, heute = '2026-12-29'): AiraloP2FeedLesung {
  if (typeof xml !== 'string' || xml.trim() === '') {
    return { diagnose: 'LEER', angebote: [], verworfen: 0, quelldatum: null, aktualitaet: 'Aktualität nicht bestätigt' }
  }
  if (/<!DOCTYPE/i.test(xml) || /<!ENTITY/i.test(xml)) {
    return { diagnose: 'XXE', angebote: [], verworfen: 0, quelldatum: null, aktualitaet: 'Aktualität nicht bestätigt' }
  }
  if (!/<rss[\s>]|<feed[\s>]/i.test(xml) || !/<item[\s>]|<entry[\s>]/i.test(xml)) {
    return { diagnose: 'FORMAT', angebote: [], verworfen: 0, quelldatum: null, aktualitaet: 'Aktualität nicht bestätigt' }
  }

  const quellRoh = textInhalt(xml, ['lastBuildDate', 'updated', 'pubDate'])
  let quelldatum: string | null = null
  if (quellRoh) {
    const iso = quellRoh.slice(0, 10)
    quelldatum = airaloP1KalenderdatumZulaessig(iso) ? iso : null
  }

  const bloecke = [...xml.matchAll(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi)].map((treffer) => treffer[0]!)
  const gruppen = new Map<string, AiraloP2FeedAngebot[]>()
  let verworfen = 0
  for (const block of bloecke) {
    const satz = satzLesen(block, heute)
    if (!satz) {
      verworfen += 1
      continue
    }
    const liste = gruppen.get(satz.id) ?? []
    liste.push(satz)
    gruppen.set(satz.id, liste)
  }

  const angebote: AiraloP2FeedAngebot[] = []
  for (const liste of gruppen.values()) {
    const schluessel = new Set(liste.map(angebotSchluessel))
    if (schluessel.size !== 1) {
      verworfen += liste.length
      continue
    }
    angebote.push(liste[0]!)
  }

  return {
    diagnose: angebote.length === 0 ? 'KEINE_GUELTIGEN_SAETZE' : 'OK',
    angebote,
    verworfen,
    quelldatum,
    aktualitaet: quelldatum ? 'bestaetigt' : 'Aktualität nicht bestätigt',
  }
}

export function airaloP2PreisText(preis: AiraloP2Preis): string | null {
  if (!airaloP1WaehrungZulaessig(preis.waehrung)) return null
  const text = betragLesbar(preis.betrag, preis.waehrung)
  if (text.includes(BETRAG_NICHT_LESBAR)) return null
  if (preis.waehrung !== 'CHF' && text.startsWith('CHF ')) return null
  return text
}
