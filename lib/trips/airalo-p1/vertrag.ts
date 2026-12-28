// Interner normalisierter AIRALO-P1-Tarifvertrag.
// Kein angenommenes Airalo-Feed-Schema. Nur synthetische, bereits normalisierte Sätze.

import { istKatalogLand, type Iso3166Alpha2 } from '@/lib/country/katalog'
import { BETRAG_NICHT_LESBAR, betragLesbar } from '@/lib/trips/bezeichnungen'

export const AIRALO_P1_ANBIETER = 'Airalo' as const

export type AiraloP1Datenmenge =
  | { art: 'volumen'; wert: number; einheit: 'MB' | 'GB' }
  | { art: 'unlimited'; belegt: true }

export type AiraloP1Abdeckung =
  | { art: 'land'; code: Iso3166Alpha2 }
  | { art: 'gebiet'; name: string; laender: readonly Iso3166Alpha2[] }

export type AiraloP1Verfuegbarkeit = 'verfuegbar' | 'nicht_verfuegbar'

export type AiraloP1Angebot = {
  id: string
  anbieter: typeof AIRALO_P1_ANBIETER
  abdeckung: AiraloP1Abdeckung
  daten: AiraloP1Datenmenge
  gueltigkeitTage: number
  betrag: number
  waehrung: string
  preisstand: string | null
  verfuegbarkeit: AiraloP1Verfuegbarkeit
  netzbetreiber: string | null
  affiliateZielReferenz: string | null
}

export type AiraloP1Pruefung =
  | { ok: true; angebot: AiraloP1Angebot }
  | { ok: false; grund: string }

const ISO_DATUM = /^\d{4}-\d{2}-\d{2}$/
const ISO_WAEHRUNG = /^[A-Z]{3}$/
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/

function alsSatz(wert: unknown): Record<string, unknown> | null {
  if (wert === null || typeof wert !== 'object' || Array.isArray(wert)) return null
  if (Object.getPrototypeOf(wert) !== Object.prototype && Object.getPrototypeOf(wert) !== null) return null
  return wert as Record<string, unknown>
}

function text(wert: unknown): string | null {
  if (typeof wert !== 'string') return null
  const sauber = wert.trim()
  return sauber === '' ? null : sauber
}

function katalogListe(wert: unknown): Iso3166Alpha2[] | null {
  if (!Array.isArray(wert) || wert.length === 0) return null
  const gesehen = new Set<Iso3166Alpha2>()
  const liste: Iso3166Alpha2[] = []
  for (const eintrag of wert) {
    if (typeof eintrag !== 'string' || !istKatalogLand(eintrag) || gesehen.has(eintrag)) return null
    gesehen.add(eintrag)
    liste.push(eintrag)
  }
  return liste
}

function abdeckungLesen(wert: unknown): AiraloP1Abdeckung | null {
  const satz = alsSatz(wert)
  if (!satz) return null
  if (satz.art === 'land') {
    if (typeof satz.code !== 'string' || !istKatalogLand(satz.code)) return null
    return { art: 'land', code: satz.code }
  }
  if (satz.art === 'gebiet') {
    const name = text(satz.name)
    const laender = katalogListe(satz.laender)
    if (!name || !laender) return null
    return { art: 'gebiet', name, laender }
  }
  return null
}

function datenLesen(wert: unknown): AiraloP1Datenmenge | null {
  const satz = alsSatz(wert)
  if (!satz) return null
  if (satz.art === 'unlimited') {
    return satz.belegt === true ? { art: 'unlimited', belegt: true } : null
  }
  if (satz.art === 'volumen') {
    if (typeof satz.wert !== 'number' || !Number.isFinite(satz.wert) || satz.wert <= 0) return null
    if (satz.einheit !== 'MB' && satz.einheit !== 'GB') return null
    return { art: 'volumen', wert: satz.wert, einheit: satz.einheit }
  }
  return null
}

export function airaloP1AngebotLesen(wert: unknown): AiraloP1Pruefung {
  const satz = alsSatz(wert)
  if (!satz) return { ok: false, grund: 'SATZ' }
  const id = text(satz.id)
  if (!id || !ID.test(id)) return { ok: false, grund: 'ID' }
  if (satz.anbieter !== AIRALO_P1_ANBIETER) return { ok: false, grund: 'ANBIETER' }
  const abdeckung = abdeckungLesen(satz.abdeckung)
  if (!abdeckung) return { ok: false, grund: 'ABDECKUNG' }
  const daten = datenLesen(satz.daten)
  if (!daten) return { ok: false, grund: 'DATEN' }
  if (typeof satz.gueltigkeitTage !== 'number' || !Number.isInteger(satz.gueltigkeitTage) || satz.gueltigkeitTage <= 0) {
    return { ok: false, grund: 'GUELTIGKEIT' }
  }
  if (typeof satz.betrag !== 'number' || !Number.isFinite(satz.betrag) || satz.betrag < 0) {
    return { ok: false, grund: 'BETRAG' }
  }
  if (typeof satz.waehrung !== 'string' || !ISO_WAEHRUNG.test(satz.waehrung)) {
    return { ok: false, grund: 'WAEHRUNG' }
  }
  if (betragLesbar(satz.betrag, satz.waehrung).includes(BETRAG_NICHT_LESBAR)) {
    return { ok: false, grund: 'BETRAG' }
  }
  let preisstand: string | null = null
  if (satz.preisstand != null) {
    if (typeof satz.preisstand !== 'string' || !ISO_DATUM.test(satz.preisstand)) {
      return { ok: false, grund: 'PREISSTAND' }
    }
    preisstand = satz.preisstand
  }
  if (satz.verfuegbarkeit !== 'verfuegbar' && satz.verfuegbarkeit !== 'nicht_verfuegbar') {
    return { ok: false, grund: 'VERFUEGBARKEIT' }
  }
  let netzbetreiber: string | null = null
  if (satz.netzbetreiber != null) {
    netzbetreiber = text(satz.netzbetreiber)
    if (!netzbetreiber) return { ok: false, grund: 'NETZBETREIBER' }
  }
  let affiliateZielReferenz: string | null = null
  if (satz.affiliateZielReferenz != null) {
    affiliateZielReferenz = text(satz.affiliateZielReferenz)
    if (!affiliateZielReferenz) return { ok: false, grund: 'ZIEL' }
  }

  return {
    ok: true,
    angebot: {
      id,
      anbieter: AIRALO_P1_ANBIETER,
      abdeckung,
      daten,
      gueltigkeitTage: satz.gueltigkeitTage,
      betrag: satz.betrag,
      waehrung: satz.waehrung,
      preisstand,
      verfuegbarkeit: satz.verfuegbarkeit,
      netzbetreiber,
      affiliateZielReferenz,
    },
  }
}

export function airaloP1AngeboteLesen(werte: unknown): AiraloP1Angebot[] {
  if (!Array.isArray(werte)) return []
  const gelesen: AiraloP1Angebot[] = []
  const ids = new Set<string>()
  for (const wert of werte) {
    const pruefung = airaloP1AngebotLesen(wert)
    if (!pruefung.ok || ids.has(pruefung.angebot.id)) continue
    ids.add(pruefung.angebot.id)
    gelesen.push(pruefung.angebot)
  }
  return gelesen
}

export function airaloP1AbdeckungTrifft(abdeckung: AiraloP1Abdeckung, land: Iso3166Alpha2): boolean {
  if (abdeckung.art === 'land') return abdeckung.code === land
  return abdeckung.laender.includes(land)
}

export function airaloP1AngeboteFuerLand(angebote: readonly AiraloP1Angebot[], land: Iso3166Alpha2): AiraloP1Angebot[] {
  return angebote.filter((angebot) => angebot.verfuegbarkeit === 'verfuegbar' && airaloP1AbdeckungTrifft(angebot.abdeckung, land))
}
