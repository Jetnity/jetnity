// MERKLISTE-M1A – isolierter Such- und Verbindungshinweis-Vertrag.
//
// Trennt konkret gemerkte Angebote, ausdrücklich gespeicherte Suchen und
// Verbindungshinweise. Speichert keine Provider-Tokens, keine unnötigen
// personenbezogenen Daten und erfindet keine Abfahrt, Verfügbarkeit oder
// Buchungsbestätigung. Es gibt keine Schreibfunktion für das Konto.
//
// Konkrete Angebote behalten die kanonische Referenz aus
// `offerReference()`. Such- und Hinweisidentitäten bleiben davon getrennt.
// Aufnahme in die In-Memory-Liste verlangt einen ausdrücklichen Merkentscheid.

import { createHash } from 'node:crypto'

import { FLUG_KABINEN, type FlugKabine as BookingKabine } from '@/lib/flights/domain'
import { normal, type Ort as OmioOrt } from '@/lib/providers/omio/katalog'
import { timetableAnfrageSchema, timetableLink } from '@/lib/providers/twelve-go/timetable/schema'
import { offerInput, safeOfferUrl } from '@/lib/saved-offers/contract'
import { MERKLISTE_M1A_ZUSTAND } from '@/lib/saved-offers/merkliste-m1-1/zustand'
import { offerReference } from '@/lib/saved-offers/reference'

const STAY_WAEHRUNGEN = ['CHF', 'EUR', 'USD', 'GBP', 'CAD', 'AUD'] as const
const FLUG_ARTEN = ['einfach', 'retour', 'gabel'] as const
const OMIO_MODI = ['train', 'bus', 'flight', 'ferry'] as const
const ANGEBOTS_KATEGORIEN = ['stay', 'flight', 'activity', 'rental_car', 'transfer'] as const
const ANGEBOTS_QUELLEN = ['manual', 'discovercars'] as const

export type MerkFamilie = 'konkretes_angebot' | 'suche' | 'verbindungshinweis'
export type SuchArt = 'unterkunftssuche' | 'flugsuche'
export type HinweisArt = 'omio' | 'twelve_go'
export type AngebotsKategorie = (typeof ANGEBOTS_KATEGORIEN)[number]
export type AngebotsQuelle = (typeof ANGEBOTS_QUELLEN)[number]
export type StayWaehrung = (typeof STAY_WAEHRUNGEN)[number]
export type FlugArt = (typeof FLUG_ARTEN)[number]
export type FlugSuchweg = 'booking' | 'travelpayouts'
export type FlugKabine = BookingKabine
export type TravelpayoutsKabine = FlugKabine
export type OmioModus = (typeof OMIO_MODI)[number]
export type TwelveGoModus = 'train' | 'bus' | 'avia' | 'van' | 'ferry' | 'charter'
export type TwelveGoLand = 'TH' | 'MY' | 'KH' | 'VN' | 'SG'
export type StayPreisfilter = 'total' | 'nightly'

export type MerkWahrheit = {
  preisGeprueft: false
  verfuegbarkeitGeprueft: false
  buchungBestaetigt: false
  abfahrtBestaetigt: false
  reservierung: false
  hinweis: string
}

export type KonkretesAngebot = {
  familie: 'konkretes_angebot'
  kategorie: AngebotsKategorie
  titel: string
  url: string
  source: AngebotsQuelle
  offerId: string | null
  startsOn: string | null
  endsOn: string | null
  startsAt: string | null
  endsAt: string | null
}

export type Unterkunftssuche = {
  familie: 'suche'
  art: 'unterkunftssuche'
  ort: string
  adresse: string
  anreise: string
  abreise: string
  erwachsene: number
  kinder: number
  zimmer: number
  waehrung: StayWaehrung
  sterne: 0 | 1 | 2 | 3 | 4 | 5
  bewertung: 0 | 6 | 7 | 8 | 9
  preisdarstellung: StayPreisfilter
  latitude: number | null
  longitude: number | null
  umgebung: boolean
}

export type TravelpayoutsFlugsuche = {
  familie: 'suche'
  art: 'flugsuche'
  suchweg: 'travelpayouts'
  flugArt: FlugArt
  von: string
  nach: string
  rueckflugAb: string | null
  hin: string
  rueck: string | null
  erwachsene: number
  kinder: number
  babys: number
  kabine: TravelpayoutsKabine
}

export type BookingFlugsuche = {
  familie: 'suche'
  art: 'flugsuche'
  suchweg: 'booking'
  flugArt: FlugArt
  von: string
  nach: string
  rueckflugAb: string | null
  hin: string
  rueck: string | null
  gaeste: number
  kabine: FlugKabine
  direkt: boolean
  waehrung: string
}

export type Flugsuche = TravelpayoutsFlugsuche | BookingFlugsuche

export type OmioHinweis = {
  familie: 'verbindungshinweis'
  art: 'omio'
  vonId: string
  nachId: string
  von: string
  nach: string
  datum: string
  modus: OmioModus
}

export type TwelveGoHinweis = {
  familie: 'verbindungshinweis'
  art: 'twelve_go'
  land: TwelveGoLand
  von: string
  nach: string
  modus: TwelveGoModus
  vonPlaceId: string
  nachPlaceId: string
}

export type MerkEintrag =
  | KonkretesAngebot
  | Unterkunftssuche
  | Flugsuche
  | OmioHinweis
  | TwelveGoHinweis

export type MerkPruefung =
  | { ok: true; eintrag: MerkEintrag; identitaet: string; wahrheit: MerkWahrheit; beschriftung: string }
  | { ok: false; grund: string }

export type MerkAufnahme =
  | { ok: true; liste: MerkEintrag[]; aufgenommen: boolean; identitaet: string; bestehend: MerkEintrag | null }
  | { ok: false; grund: string }

export type MerkKontext = {
  omioRegister: { places: readonly OmioOrt[] }
}

const VERBOTENE_SCHLUESSEL =
  /^(access_?token|refresh_?token|api_?key|authorization|password|secret|token|email|e_mail|telefon|phone|vorname|nachname|name|passnummer|passport|mrz|geburtsdatum|adresse_person)$/i

const ERFUNDENE_WAHRHEIT =
  /^(abfahrt|abfahrtszeit|departures?|verfuegbar|verfuegbarkeit|availability|buchung|buchungsbestaetigung|booking_status|bookingStatus|reservierung|bestaetigt|confirmed|preis|price|aktuellerPreis)$/i

const DATUM = /^\d{4}-\d{2}-\d{2}$/
const ZEIT = /^([01]\d|2[0-3]):[0-5]\d$/
const IATA = /^[A-Z]{3}$/
const OMIO_ORT_ID = /^[A-Za-z0-9:_-]{1,80}$/

function istObjekt(wert: unknown): wert is Record<string, unknown> {
  return !!wert && typeof wert === 'object' && !Array.isArray(wert)
}

function text(wert: unknown, max: number): string | null {
  if (typeof wert !== 'string') return null
  const norm = wert.normalize('NFC').trim()
  if (!norm || norm.length > max) return null
  return norm
}

function ganzzahl(wert: unknown): number | null {
  return typeof wert === 'number' && Number.isInteger(wert) ? wert : null
}

function datumGueltig(wert: unknown): wert is string {
  if (typeof wert !== 'string' || !DATUM.test(wert)) return false
  const t = Date.parse(wert + 'T12:00:00Z')
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === wert
}

function zeitOderNull(wert: unknown): string | null | undefined {
  if (wert === undefined || wert === null) return null
  return typeof wert === 'string' && ZEIT.test(wert) ? wert : undefined
}

function datumOderNull(wert: unknown): string | null | undefined {
  if (wert === undefined || wert === null) return null
  return datumGueltig(wert) ? wert : undefined
}

function ortSchluessel(name: string): string {
  return name.normalize('NFC').toLocaleLowerCase('de-CH').replace(/[ -]+/g, ' ').trim()
}

function optionaleKoordinate(wert: unknown, max: number): number | null | undefined {
  if (wert === undefined || wert === null) return null
  if (typeof wert !== 'number' || !Number.isFinite(wert) || Math.abs(wert) > max) return undefined
  return wert
}

function konkreteAngebotsUrl(wert: unknown): string | null {
  if (typeof wert !== 'string') return null
  const url = safeOfferUrl(wert)
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (/\/embed(\.|\/|$)/i.test(parsed.pathname)) return null
    if (parsed.hostname === 'flights.booking.com' || parsed.hostname.endsWith('.booking.com') && /\/flights(\/|$)/i.test(parsed.pathname)) return null
    if (parsed.hostname === 'omio.sjv.io' || parsed.hostname === 'www.omio.com' || parsed.hostname === 'omio.com') return null
    if (timetableLink(url)) return null
    if (parsed.hostname === '12go.asia') return null
  } catch {
    return null
  }
  return url
}

function verboteneFelder(wert: unknown, pfad = ''): string | null {
  if (Array.isArray(wert)) {
    for (let i = 0; i < wert.length; i++) {
      const fund = verboteneFelder(wert[i], `${pfad}[${i}]`)
      if (fund) return fund
    }
    return null
  }
  if (!istObjekt(wert)) return null
  for (const [schluessel, inhalt] of Object.entries(wert)) {
    const stelle = pfad ? `${pfad}.${schluessel}` : schluessel
    if (VERBOTENE_SCHLUESSEL.test(schluessel)) return `Unzulässiges Feld: ${stelle}`
    if (ERFUNDENE_WAHRHEIT.test(schluessel)) return `Erfundene oder ungeprüfte Angabe: ${stelle}`
    const fund = verboteneFelder(inhalt, stelle)
    if (fund) return fund
  }
  return null
}

export function merkWahrheit(eintrag: MerkEintrag): MerkWahrheit {
  if (eintrag.familie === 'suche') {
    return {
      preisGeprueft: false,
      verfuegbarkeitGeprueft: false,
      buchungBestaetigt: false,
      abfahrtBestaetigt: false,
      reservierung: false,
      hinweis:
        eintrag.art === 'unterkunftssuche'
          ? 'Gespeicherte Unterkunftssuche, kein einzelnes Hotel und keine Verfügbarkeit.'
          : 'Gespeicherte Flugsuche, keine einzelne Verbindung und keine Abfahrt.',
    }
  }
  if (eintrag.familie === 'verbindungshinweis') {
    return {
      preisGeprueft: false,
      verfuegbarkeitGeprueft: false,
      buchungBestaetigt: false,
      abfahrtBestaetigt: false,
      reservierung: false,
      hinweis:
        eintrag.art === 'omio'
          ? 'Omio-Verbindungshinweis mit Richtwerten, keine bestätigte Abfahrt und keine Reservierung.'
          : '12Go-Fahrplanhinweis der Zielregion, nicht für einen bestimmten Reisetag und keine Reservierung.',
    }
  }
  return {
    preisGeprueft: false,
    verfuegbarkeitGeprueft: false,
    buchungBestaetigt: false,
    abfahrtBestaetigt: false,
    reservierung: false,
    hinweis: 'Konkretes Angebot als Referenz, Preis und Verfügbarkeit ungeprüft, nicht gebucht.',
  }
}

export function merkBeschriftung(eintrag: MerkEintrag): string {
  if (eintrag.familie === 'suche' && eintrag.art === 'unterkunftssuche') {
    return `Unterkunftssuche in ${eintrag.ort}`
  }
  if (eintrag.familie === 'suche' && eintrag.art === 'flugsuche') {
    return `Flugsuche ${eintrag.von}–${eintrag.nach}`
  }
  if (eintrag.familie === 'verbindungshinweis' && eintrag.art === 'omio') {
    return `Omio-Verbindungshinweis ${eintrag.von} → ${eintrag.nach}`
  }
  if (eintrag.familie === 'verbindungshinweis' && eintrag.art === 'twelve_go') {
    return `12Go-Fahrplanhinweis ${eintrag.von} → ${eintrag.nach}`
  }
  return `Konkretes Angebot: ${eintrag.titel}`
}

function angebotTiming(eintrag: KonkretesAngebot) {
  return {
    starts_on: eintrag.startsOn,
    ends_on: eintrag.endsOn,
    starts_at: eintrag.startsAt,
    ends_at: eintrag.endsAt,
  }
}

function identitaetsTeile(eintrag: MerkEintrag): unknown[] {
  if (eintrag.familie === 'suche' && eintrag.art === 'unterkunftssuche') {
    return [
      'suche',
      'unterkunftssuche',
      ortSchluessel(eintrag.adresse),
      eintrag.latitude,
      eintrag.longitude,
      eintrag.anreise,
      eintrag.abreise,
      eintrag.erwachsene,
      eintrag.kinder,
      eintrag.zimmer,
      eintrag.waehrung,
      eintrag.sterne,
      eintrag.bewertung,
      eintrag.preisdarstellung,
      eintrag.umgebung,
    ]
  }
  if (eintrag.familie === 'suche' && eintrag.art === 'flugsuche' && eintrag.suchweg === 'travelpayouts') {
    return [
      'suche',
      'flugsuche',
      'travelpayouts',
      eintrag.flugArt,
      eintrag.von,
      eintrag.nach,
      eintrag.rueckflugAb,
      eintrag.hin,
      eintrag.rueck,
      eintrag.erwachsene,
      eintrag.kinder,
      eintrag.babys,
      eintrag.kabine,
    ]
  }
  if (eintrag.familie === 'suche' && eintrag.art === 'flugsuche' && eintrag.suchweg === 'booking') {
    return [
      'suche',
      'flugsuche',
      'booking',
      eintrag.flugArt,
      eintrag.von,
      eintrag.nach,
      eintrag.rueckflugAb,
      eintrag.hin,
      eintrag.rueck,
      eintrag.gaeste,
      eintrag.kabine,
      eintrag.direkt,
      eintrag.waehrung,
    ]
  }
  if (eintrag.familie === 'verbindungshinweis' && eintrag.art === 'omio') {
    return ['verbindungshinweis', 'omio', eintrag.vonId, eintrag.nachId, eintrag.datum, eintrag.modus]
  }
  if (eintrag.familie === 'verbindungshinweis' && eintrag.art === 'twelve_go') {
    return [
      'verbindungshinweis',
      'twelve_go',
      eintrag.land,
      eintrag.vonPlaceId,
      eintrag.nachPlaceId,
      eintrag.modus,
    ]
  }
  return ['unbekannt']
}

export function merkIdentitaet(eintrag: MerkEintrag): string {
  if (eintrag.familie === 'konkretes_angebot') {
    const ref = eintrag.source === 'discovercars' ? eintrag.offerId : eintrag.url
    if (!ref) return ''
    return offerReference(eintrag.source, ref, angebotTiming(eintrag))
  }
  return createHash('sha256').update(JSON.stringify(identitaetsTeile(eintrag))).digest('hex')
}

export function istDuplikat(a: MerkEintrag, b: MerkEintrag): boolean {
  return merkIdentitaet(a) === merkIdentitaet(b)
}

function konkreteAngebotLesen(roh: Record<string, unknown>): MerkPruefung {
  const kategorie = roh.kategorie
  if (typeof kategorie !== 'string' || !(ANGEBOTS_KATEGORIEN as readonly string[]).includes(kategorie)) {
    return { ok: false, grund: 'Unbekannte Angebotskategorie.' }
  }
  const source = roh.source === undefined ? 'manual' : roh.source
  if (typeof source !== 'string' || !(ANGEBOTS_QUELLEN as readonly string[]).includes(source)) {
    return { ok: false, grund: 'Unbekannte Angebotsquelle.' }
  }
  const titel = text(roh.titel, 200)
  if (!titel) return { ok: false, grund: 'Bitte benenne das konkrete Angebot.' }
  const url = konkreteAngebotsUrl(roh.url)
  if (!url) return { ok: false, grund: 'Bitte verwende den HTTPS-Link zum konkreten Angebot, ohne Zugangsdaten oder Suchseite.' }
  const startsOn = datumOderNull(roh.startsOn)
  const endsOn = datumOderNull(roh.endsOn)
  const startsAt = zeitOderNull(roh.startsAt)
  const endsAt = zeitOderNull(roh.endsAt)
  if (startsOn === undefined || endsOn === undefined) return { ok: false, grund: 'Ungültiges Angebotsdatum.' }
  if (startsAt === undefined || endsAt === undefined) return { ok: false, grund: 'Ungültige Angebotszeit.' }
  const parsed = offerInput.safeParse({
    category: kategorie,
    title: titel,
    url,
    destination: null,
    starts_on: startsOn,
    ends_on: endsOn,
    starts_at: startsAt,
    ends_at: endsAt,
    start_timezone: null,
    end_timezone: null,
  })
  if (!parsed.success) return { ok: false, grund: parsed.error.issues[0]?.message ?? 'Das konkrete Angebot ist ungültig.' }
  const offerId = source === 'discovercars' ? text(roh.offerId, 300) : null
  if (source === 'discovercars' && kategorie !== 'rental_car') {
    return { ok: false, grund: 'DiscoverCars gilt nur für Mietwagen.' }
  }
  if (source === 'discovercars' && !offerId) return { ok: false, grund: 'DiscoverCars-Angebote brauchen die bestehende Angebotskennung.' }
  if (source === 'manual' && roh.offerId !== undefined && roh.offerId !== null) {
    return { ok: false, grund: 'Manuelle Angebote verwenden die bestehende URL-Referenz.' }
  }
  const eintrag: KonkretesAngebot = {
    familie: 'konkretes_angebot',
    kategorie: parsed.data.category,
    titel: parsed.data.title,
    url: parsed.data.url,
    source: source as AngebotsQuelle,
    offerId,
    startsOn: parsed.data.starts_on,
    endsOn: parsed.data.ends_on,
    startsAt: parsed.data.starts_at,
    endsAt: parsed.data.ends_at,
  }
  return fertig(eintrag)
}

function unterkunftssucheLesen(roh: Record<string, unknown>): MerkPruefung {
  const ort = text(roh.ort, 200)
  const adresse = text(roh.adresse, 300)
  if (!ort || !adresse) return { ok: false, grund: 'Bitte wähle ein Reiseziel mit der bestehenden Stay22-Adresse.' }
  if (!datumGueltig(roh.anreise) || !datumGueltig(roh.abreise) || roh.abreise <= roh.anreise) {
    return { ok: false, grund: 'Bitte wähle eine gültige An- und Abreise. Die Abreise muss nach der Anreise liegen.' }
  }
  const erwachsene = ganzzahl(roh.erwachsene)
  const kinder = ganzzahl(roh.kinder)
  const zimmer = ganzzahl(roh.zimmer)
  if (
    erwachsene === null ||
    kinder === null ||
    zimmer === null ||
    erwachsene < 1 ||
    erwachsene > 9 ||
    kinder < 0 ||
    kinder > 8 ||
    zimmer < 1 ||
    zimmer > Math.min(8, erwachsene)
  ) {
    return { ok: false, grund: 'Bitte prüfe Erwachsene, Kinder und Zimmer.' }
  }
  if (typeof roh.waehrung !== 'string' || !(STAY_WAEHRUNGEN as readonly string[]).includes(roh.waehrung)) {
    return { ok: false, grund: 'Bitte wähle eine der angebotenen Währungen.' }
  }
  const sterne = roh.sterne === undefined ? 0 : roh.sterne
  const bewertung = roh.bewertung === undefined ? 0 : roh.bewertung
  const preisdarstellung = roh.preisdarstellung === undefined ? 'total' : roh.preisdarstellung
  if (![0, 1, 2, 3, 4, 5].includes(sterne as number) || ![0, 6, 7, 8, 9].includes(bewertung as number) || (preisdarstellung !== 'total' && preisdarstellung !== 'nightly')) {
    return { ok: false, grund: 'Bitte überprüfe die Suchfilter.' }
  }
  const latitude = optionaleKoordinate(roh.latitude, 90)
  const longitude = optionaleKoordinate(roh.longitude, 180)
  if (latitude === undefined || longitude === undefined) return { ok: false, grund: 'Ungültige Suchkoordinaten.' }
  if ((latitude === null) !== (longitude === null)) return { ok: false, grund: 'Suchkoordinaten müssen vollständig sein.' }
  if (roh.umgebung !== undefined && typeof roh.umgebung !== 'boolean') {
    return { ok: false, grund: 'Die Stay22-Suchumgebung muss ausdrücklich gesetzt sein.' }
  }
  if (roh.kartenorte !== undefined || roh.reise !== undefined || roh.trip !== undefined) {
    return { ok: false, grund: 'Karten-POIs und der Reisegraph gehören nicht in die gespeicherte Unterkunftssuche.' }
  }
  const eintrag: Unterkunftssuche = {
    familie: 'suche',
    art: 'unterkunftssuche',
    ort,
    adresse,
    anreise: roh.anreise,
    abreise: roh.abreise,
    erwachsene,
    kinder,
    zimmer,
    waehrung: roh.waehrung as StayWaehrung,
    sterne: sterne as Unterkunftssuche['sterne'],
    bewertung: bewertung as Unterkunftssuche['bewertung'],
    preisdarstellung,
    latitude,
    longitude,
    umgebung: roh.umgebung === true,
  }
  return fertig(eintrag)
}

function flugGrunddaten(roh: Record<string, unknown>):
  | { ok: true; flugArt: FlugArt; von: string; nach: string; rueckflugAb: string | null; hin: string; rueck: string | null }
  | { ok: false; grund: string } {
  const flugArt = roh.flugArt
  if (typeof flugArt !== 'string' || !(FLUG_ARTEN as readonly string[]).includes(flugArt)) {
    return { ok: false, grund: 'Bitte wähle eine gültige Flugart.' }
  }
  const von = typeof roh.von === 'string' ? roh.von.trim().toUpperCase() : ''
  const nach = typeof roh.nach === 'string' ? roh.nach.trim().toUpperCase() : ''
  const rueckflugAbRoh = roh.rueckflugAb === undefined || roh.rueckflugAb === null ? null : roh.rueckflugAb
  const rueckflugAb = typeof rueckflugAbRoh === 'string' ? rueckflugAbRoh.trim().toUpperCase() : rueckflugAbRoh
  if (!IATA.test(von) || !IATA.test(nach) || (flugArt === 'gabel' && (typeof rueckflugAb !== 'string' || !IATA.test(rueckflugAb)))) {
    return { ok: false, grund: 'Bitte wähle alle Flughäfen aus den Vorschlägen.' }
  }
  if (von === nach || (flugArt === 'gabel' && von === rueckflugAb)) {
    return { ok: false, grund: 'Abflug und Ankunft müssen verschieden sein.' }
  }
  if (flugArt !== 'gabel' && rueckflugAb !== null) {
    return { ok: false, grund: 'Ein abweichender Rückflughafen gehört nur zur Gabelflug-Suche.' }
  }
  if (!datumGueltig(roh.hin)) return { ok: false, grund: 'Bitte wähle gültige Flugtermine.' }
  const rueck = roh.rueck === undefined || roh.rueck === null ? null : roh.rueck
  if (flugArt === 'einfach') {
    if (rueck !== null) return { ok: false, grund: 'Eine einfache Flugsuche hat kein Rückflugdatum.' }
  } else if (!datumGueltig(rueck) || rueck < roh.hin) {
    return { ok: false, grund: 'Bitte wähle gültige Flugtermine. Der Rückflug darf nicht vor dem Hinflug liegen.' }
  }
  return {
    ok: true,
    flugArt: flugArt as FlugArt,
    von,
    nach,
    rueckflugAb: flugArt === 'gabel' ? (rueckflugAb as string) : null,
    hin: roh.hin,
    rueck: flugArt === 'einfach' ? null : (rueck as string),
  }
}

function flugsucheLesen(roh: Record<string, unknown>): MerkPruefung {
  if (roh.suchweg !== 'booking' && roh.suchweg !== 'travelpayouts') {
    return { ok: false, grund: 'Bitte unterscheide Booking.com und Travelpayouts als Suchweg.' }
  }
  const grund = flugGrunddaten(roh)
  if (!grund.ok) return grund
  if (roh.suchweg === 'travelpayouts') {
    if (roh.direkt !== undefined || roh.waehrung !== undefined || roh.gaeste !== undefined) {
      return { ok: false, grund: 'Travelpayouts unterstützt Direktflugfilter, Währung und Booking-Gästezahl nicht.' }
    }
    const erwachsene = ganzzahl(roh.erwachsene)
    const kinder = ganzzahl(roh.kinder)
    const babys = ganzzahl(roh.babys)
    if (
      erwachsene === null ||
      kinder === null ||
      babys === null ||
      erwachsene < 1 ||
      kinder < 0 ||
      babys < 0 ||
      erwachsene + kinder + babys > 9 ||
      babys > erwachsene
    ) {
      return { ok: false, grund: 'Wähle bis zu 9 Reisende und höchstens ein Baby pro Erwachsenen.' }
    }
    if (typeof roh.kabine !== 'string' || !(FLUG_KABINEN as readonly string[]).includes(roh.kabine)) {
      return { ok: false, grund: 'Bitte wähle eine gültige Reiseklasse.' }
    }
    const eintrag: TravelpayoutsFlugsuche = {
      familie: 'suche',
      art: 'flugsuche',
      suchweg: 'travelpayouts',
      flugArt: grund.flugArt,
      von: grund.von,
      nach: grund.nach,
      rueckflugAb: grund.rueckflugAb,
      hin: grund.hin,
      rueck: grund.rueck,
      erwachsene,
      kinder,
      babys,
      kabine: roh.kabine as TravelpayoutsKabine,
    }
    return fertig(eintrag)
  }
  if (roh.erwachsene !== undefined || roh.kinder !== undefined || roh.babys !== undefined) {
    return { ok: false, grund: 'Booking.com speichert die vorhandene Gästezahl, keine Travelpayouts-Aufteilung.' }
  }
  const gaeste = ganzzahl(roh.gaeste)
  if (gaeste === null || gaeste < 1 || gaeste > 9) {
    return { ok: false, grund: 'Bitte wähle zwischen einem und neun Erwachsenen.' }
  }
  if (typeof roh.kabine !== 'string' || !(FLUG_KABINEN as readonly string[]).includes(roh.kabine)) {
    return { ok: false, grund: 'Bitte wähle eine von Booking.com unterstützte Kabinenklasse.' }
  }
  if (typeof roh.direkt !== 'boolean') return { ok: false, grund: 'Der Booking.com-Direktflugfilter muss erhalten bleiben.' }
  if (typeof roh.waehrung !== 'string' || !/^[A-Z]{3}$/.test(roh.waehrung)) {
    return { ok: false, grund: 'Die Booking.com-Währung muss erhalten bleiben.' }
  }
  const eintrag: BookingFlugsuche = {
    familie: 'suche',
    art: 'flugsuche',
    suchweg: 'booking',
    flugArt: grund.flugArt,
    von: grund.von,
    nach: grund.nach,
    rueckflugAb: grund.rueckflugAb,
    hin: grund.hin,
    rueck: grund.rueck,
    gaeste,
    kabine: roh.kabine as FlugKabine,
    direkt: roh.direkt,
    waehrung: roh.waehrung,
  }
  return fertig(eintrag)
}

function omioKatalogOrt(orte: unknown, id: string, name: string): OmioOrt | null {
  if (!Array.isArray(orte)) return null
  const treffer = orte.filter((ort): ort is OmioOrt => {
    if (!istObjekt(ort) || typeof ort.id !== 'string' || typeof ort.name !== 'string') return false
    return ort.id === id
  })
  if (treffer.length !== 1) return null
  if (normal(treffer[0]!.name) !== normal(name)) return null
  return treffer[0]!
}

function omioLesen(roh: Record<string, unknown>, kontext?: MerkKontext): MerkPruefung {
  if (roh.katalogOrte !== undefined || roh.omioRegister !== undefined) {
    return { ok: false, grund: 'Der Omio-Katalog gehört nicht in den Merkeintrag.' }
  }
  if (!kontext || !Array.isArray(kontext.omioRegister?.places)) {
    return { ok: false, grund: 'Omio-Hinweise brauchen einen getrennten Katalog-Referenzkontext.' }
  }
  const vonId = text(roh.vonId, 80)
  const nachId = text(roh.nachId, 80)
  const von = text(roh.von, 80)
  const nach = text(roh.nach, 80)
  if (!vonId || !nachId || !OMIO_ORT_ID.test(vonId) || !OMIO_ORT_ID.test(nachId)) {
    return { ok: false, grund: 'Omio-Hinweise brauchen die bestehenden Katalog-Ortsidentitäten.' }
  }
  if (!von || !nach) return { ok: false, grund: 'Bitte wähle Abfahrts- und Ankunftsort.' }
  if (vonId === nachId) return { ok: false, grund: 'Abfahrt und Ankunft müssen verschieden sein.' }
  const vonOrt = omioKatalogOrt(kontext.omioRegister.places, vonId, von)
  const nachOrt = omioKatalogOrt(kontext.omioRegister.places, nachId, nach)
  if (!vonOrt || !nachOrt) {
    return { ok: false, grund: 'Omio-Ort und Katalog-ID müssen eindeutig zusammengehören.' }
  }
  if (!datumGueltig(roh.datum)) return { ok: false, grund: 'Bitte wähle ein gültiges Reisedatum.' }
  if (typeof roh.modus !== 'string' || !(OMIO_MODI as readonly string[]).includes(roh.modus)) {
    return { ok: false, grund: 'Bitte wähle Zug, Bus, Flug oder Fähre.' }
  }
  const eintrag: OmioHinweis = {
    familie: 'verbindungshinweis',
    art: 'omio',
    vonId: vonOrt.id,
    nachId: nachOrt.id,
    von: vonOrt.name,
    nach: nachOrt.name,
    datum: roh.datum,
    modus: roh.modus as OmioModus,
  }
  return fertig(eintrag)
}

function twelveGoLesen(roh: Record<string, unknown>): MerkPruefung {
  if (roh.datum !== undefined && roh.datum !== null) {
    return { ok: false, grund: 'Ein 12Go-Fahrplanhinweis gilt nicht für einen bestimmten Reisetag.' }
  }
  if (typeof roh.modus !== 'string') return { ok: false, grund: 'Bitte wähle ein 12Go-Verkehrsmittel.' }
  const anfrage = timetableAnfrageSchema.safeParse({
    country: roh.land,
    from: roh.von,
    to: roh.nach,
    fromPlaceId: roh.vonPlaceId,
    toPlaceId: roh.nachPlaceId,
  })
  if (!anfrage.success) {
    return { ok: false, grund: '12Go-Hinweise brauchen die geprüfte Zuordnung von Ortsidentität, Name und Land.' }
  }
  const modus = roh.modus
  if (!['train', 'bus', 'avia', 'van', 'ferry', 'charter'].includes(modus)) {
    return { ok: false, grund: 'Bitte wähle ein 12Go-Verkehrsmittel.' }
  }
  const eintrag: TwelveGoHinweis = {
    familie: 'verbindungshinweis',
    art: 'twelve_go',
    land: anfrage.data.country,
    von: anfrage.data.from,
    nach: anfrage.data.to,
    modus: modus as TwelveGoModus,
    vonPlaceId: anfrage.data.fromPlaceId,
    nachPlaceId: anfrage.data.toPlaceId,
  }
  return fertig(eintrag)
}

function fertig(eintrag: MerkEintrag): MerkPruefung {
  return {
    ok: true,
    eintrag,
    identitaet: merkIdentitaet(eintrag),
    wahrheit: merkWahrheit(eintrag),
    beschriftung: merkBeschriftung(eintrag),
  }
}

export function merkEintragPruefen(roh: unknown, kontext?: MerkKontext): MerkPruefung {
  if (!istObjekt(roh)) return { ok: false, grund: 'Der Merkeintrag ist unvollständig.' }
  const verboten = verboteneFelder(roh)
  if (verboten) return { ok: false, grund: verboten }
  if (roh.familie === 'konkretes_angebot') return konkreteAngebotLesen(roh)
  if (roh.familie === 'suche' && roh.art === 'unterkunftssuche') return unterkunftssucheLesen(roh)
  if (roh.familie === 'suche' && roh.art === 'flugsuche') return flugsucheLesen(roh)
  if (roh.familie === 'verbindungshinweis' && roh.art === 'omio') return omioLesen(roh, kontext)
  if (roh.familie === 'verbindungshinweis' && roh.art === 'twelve_go') return twelveGoLesen(roh)
  return { ok: false, grund: 'Unbekannte Merkart. Angebot, Suche und Verbindungshinweis bleiben getrennt.' }
}

export function merkenVorbereiten(eingabe: unknown, kontext?: MerkKontext): MerkPruefung {
  if (!istObjekt(eingabe)) return { ok: false, grund: 'Nur ein ausdrücklich gespeicherter Eintrag ist zulässig.' }
  const verboten = verboteneFelder(eingabe)
  if (verboten) return { ok: false, grund: verboten }
  if (eingabe.ausdruecklich !== true) {
    return { ok: false, grund: 'Nur ausdrücklich gespeicherte Suchen und Hinweise sind zulässig.' }
  }
  if (eingabe.quelle === 'widget_ansicht' || eingabe.quelle === 'iframe') {
    return { ok: false, grund: 'Das blosse Anzeigen eines Anbieterrahmens merkt keine Suche.' }
  }
  return merkEintragPruefen(eingabe.eintrag, kontext)
}

export function listeAufnehmen(liste: readonly MerkEintrag[], eingabe: unknown, kontext?: MerkKontext): MerkAufnahme {
  const geprueft = merkenVorbereiten(eingabe, kontext)
  if (!geprueft.ok) return geprueft
  const bestehend = liste.find((eintrag) => istDuplikat(eintrag, geprueft.eintrag)) ?? null
  if (bestehend) {
    return { ok: true, liste: [...liste], aufgenommen: false, identitaet: geprueft.identitaet, bestehend }
  }
  return {
    ok: true,
    liste: [...liste, geprueft.eintrag],
    aufgenommen: true,
    identitaet: geprueft.identitaet,
    bestehend: null,
  }
}

export function merklisteM1aZustand(): typeof MERKLISTE_M1A_ZUSTAND {
  return MERKLISTE_M1A_ZUSTAND
}

export function kontoPersistenz(): { zustand: typeof MERKLISTE_M1A_ZUSTAND; geschrieben: false; grund: string } {
  return {
    zustand: MERKLISTE_M1A_ZUSTAND,
    geschrieben: false,
    grund: 'Die Kontopersistenz ist nicht Teil von MERKLISTE-M1A.',
  }
}
