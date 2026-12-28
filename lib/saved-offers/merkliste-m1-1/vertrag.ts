// MERKLISTE-M1A – isolierter Such- und Verbindungshinweis-Vertrag.
//
// Trennt konkret gemerkte Angebote, ausdrücklich gespeicherte Suchen und
// Verbindungshinweise. Speichert keine Provider-Tokens, keine unnötigen
// personenbezogenen Daten und erfindet keine Abfahrt, Verfügbarkeit oder
// Buchungsbestätigung. Es gibt keine Schreibfunktion für das Konto.

import { createHash } from 'node:crypto'

import { MERKLISTE_M1A_ZUSTAND } from '@/lib/saved-offers/merkliste-m1-1/zustand'

const STAY_WAEHRUNGEN = ['CHF', 'EUR', 'USD', 'GBP', 'CAD', 'AUD'] as const
const FLUG_ARTEN = ['einfach', 'retour', 'gabel'] as const
const OMIO_MODI = ['train', 'bus', 'flight', 'ferry'] as const
const TWELVE_GO_MODI = ['train', 'bus', 'avia', 'van', 'ferry', 'charter'] as const
const TWELVE_GO_LAENDER = ['TH', 'MY', 'KH', 'VN', 'SG'] as const
const ANGEBOTS_KATEGORIEN = ['stay', 'flight', 'activity', 'rental_car', 'transfer'] as const

export type MerkFamilie = 'konkretes_angebot' | 'suche' | 'verbindungshinweis'
export type SuchArt = 'unterkunftssuche' | 'flugsuche'
export type HinweisArt = 'omio' | 'twelve_go'
export type AngebotsKategorie = (typeof ANGEBOTS_KATEGORIEN)[number]
export type StayWaehrung = (typeof STAY_WAEHRUNGEN)[number]
export type FlugArt = (typeof FLUG_ARTEN)[number]
export type FlugKabine = 'economy' | 'business'
export type OmioModus = (typeof OMIO_MODI)[number]
export type TwelveGoModus = (typeof TWELVE_GO_MODI)[number]
export type TwelveGoLand = (typeof TWELVE_GO_LAENDER)[number]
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
  startsOn: string | null
  endsOn: string | null
}

export type Unterkunftssuche = {
  familie: 'suche'
  art: 'unterkunftssuche'
  ort: string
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
}

export type Flugsuche = {
  familie: 'suche'
  art: 'flugsuche'
  flugArt: FlugArt
  von: string
  nach: string
  rueckflugAb: string | null
  hin: string
  rueck: string | null
  erwachsene: number
  kinder: number
  babys: number
  kabine: FlugKabine
}

export type OmioHinweis = {
  familie: 'verbindungshinweis'
  art: 'omio'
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
  vonPlaceId: string | null
  nachPlaceId: string | null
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

const VERBOTENE_SCHLUESSEL =
  /^(access_?token|refresh_?token|api_?key|authorization|password|secret|token|email|e_mail|telefon|phone|vorname|nachname|name|passnummer|passport|mrz|geburtsdatum|adresse_person)$/i

const ERFUNDENE_WAHRHEIT =
  /^(abfahrt|abfahrtszeit|departures?|verfuegbar|verfuegbarkeit|availability|buchung|buchungsbestaetigung|booking_status|bookingStatus|reservierung|bestaetigt|confirmed|preis|price|aktuellerPreis)$/i

const DATUM = /^\d{4}-\d{2}-\d{2}$/
const IATA = /^[A-Z]{3}$/
const PLACE_ID = /^geonames:\d+$/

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

function ortSchluessel(name: string): string {
  return name.normalize('NFC').toLocaleLowerCase('de-CH').replace(/[ -]+/g, ' ').trim()
}

function optionaleKoordinate(wert: unknown, max: number): number | null | undefined {
  if (wert === undefined || wert === null) return null
  if (typeof wert !== 'number' || !Number.isFinite(wert) || Math.abs(wert) > max) return undefined
  return wert
}

function sichereAngebotsUrl(wert: unknown): string | null {
  if (typeof wert !== 'string' || wert.length > 2048 || /[\s\\]/.test(wert)) return null
  try {
    const u = new URL(wert)
    if (u.protocol !== 'https:' || u.username || u.password || u.port || !u.hostname.includes('.') || u.hostname.endsWith('.local') || /^[\d.]+$/.test(u.hostname) || u.hostname.startsWith('[')) return null
    if ([...u.searchParams.keys()].some((k) => /^(access_?token|refresh_?token|api_?key|authorization|password|secret|code)$/i.test(k))) return null
    if (u.pathname === '/' || /\/(search|searchresults|embed)(\.|\/|$)/i.test(u.pathname)) return null
    u.hash = ''
    return u.href
  } catch {
    return null
  }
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

function identitaetsTeile(eintrag: MerkEintrag): unknown[] {
  if (eintrag.familie === 'konkretes_angebot') {
    return ['konkretes_angebot', eintrag.kategorie, eintrag.url, eintrag.startsOn, eintrag.endsOn]
  }
  if (eintrag.familie === 'suche' && eintrag.art === 'unterkunftssuche') {
    return [
      'suche',
      'unterkunftssuche',
      ortSchluessel(eintrag.ort),
      eintrag.anreise,
      eintrag.abreise,
      eintrag.erwachsene,
      eintrag.kinder,
      eintrag.zimmer,
      eintrag.waehrung,
      eintrag.sterne,
      eintrag.bewertung,
      eintrag.preisdarstellung,
      eintrag.latitude,
      eintrag.longitude,
    ]
  }
  if (eintrag.familie === 'suche' && eintrag.art === 'flugsuche') {
    return [
      'suche',
      'flugsuche',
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
  if (eintrag.familie === 'verbindungshinweis' && eintrag.art === 'omio') {
    return ['verbindungshinweis', 'omio', ortSchluessel(eintrag.von), ortSchluessel(eintrag.nach), eintrag.datum, eintrag.modus]
  }
  return [
    'verbindungshinweis',
    'twelve_go',
    eintrag.land,
    ortSchluessel(eintrag.von),
    ortSchluessel(eintrag.nach),
    eintrag.modus,
    eintrag.vonPlaceId,
    eintrag.nachPlaceId,
  ]
}

export function merkIdentitaet(eintrag: MerkEintrag): string {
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
  const titel = text(roh.titel, 200)
  if (!titel) return { ok: false, grund: 'Bitte benenne das konkrete Angebot.' }
  const url = sichereAngebotsUrl(roh.url)
  if (!url) return { ok: false, grund: 'Bitte verwende den HTTPS-Link zum konkreten Angebot, ohne Zugangsdaten oder Suchseite.' }
  const startsOn = roh.startsOn === undefined || roh.startsOn === null ? null : roh.startsOn
  const endsOn = roh.endsOn === undefined || roh.endsOn === null ? null : roh.endsOn
  if (startsOn !== null && !datumGueltig(startsOn)) return { ok: false, grund: 'Ungültiges Anfangsdatum.' }
  if (endsOn !== null && !datumGueltig(endsOn)) return { ok: false, grund: 'Ungültiges Enddatum.' }
  const eintrag: KonkretesAngebot = {
    familie: 'konkretes_angebot',
    kategorie: kategorie as AngebotsKategorie,
    titel,
    url,
    startsOn,
    endsOn,
  }
  return fertig(eintrag)
}

function unterkunftssucheLesen(roh: Record<string, unknown>): MerkPruefung {
  const ort = text(roh.ort, 200)
  if (!ort) return { ok: false, grund: 'Bitte wähle ein Reiseziel aus.' }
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
  const eintrag: Unterkunftssuche = {
    familie: 'suche',
    art: 'unterkunftssuche',
    ort,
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
  }
  return fertig(eintrag)
}

function flugsucheLesen(roh: Record<string, unknown>): MerkPruefung {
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
  if (roh.kabine !== 'economy' && roh.kabine !== 'business') return { ok: false, grund: 'Bitte wähle Economy oder Business.' }
  const eintrag: Flugsuche = {
    familie: 'suche',
    art: 'flugsuche',
    flugArt: flugArt as FlugArt,
    von,
    nach,
    rueckflugAb: flugArt === 'gabel' ? (rueckflugAb as string) : null,
    hin: roh.hin,
    rueck: flugArt === 'einfach' ? null : (rueck as string),
    erwachsene,
    kinder,
    babys,
    kabine: roh.kabine,
  }
  return fertig(eintrag)
}

function omioLesen(roh: Record<string, unknown>): MerkPruefung {
  const von = text(roh.von, 80)
  const nach = text(roh.nach, 80)
  if (!von || !nach) return { ok: false, grund: 'Bitte wähle Abfahrts- und Ankunftsort.' }
  if (ortSchluessel(von) === ortSchluessel(nach)) return { ok: false, grund: 'Abfahrt und Ankunft müssen verschieden sein.' }
  if (!datumGueltig(roh.datum)) return { ok: false, grund: 'Bitte wähle ein gültiges Reisedatum.' }
  if (typeof roh.modus !== 'string' || !(OMIO_MODI as readonly string[]).includes(roh.modus)) {
    return { ok: false, grund: 'Bitte wähle Zug, Bus, Flug oder Fähre.' }
  }
  const eintrag: OmioHinweis = {
    familie: 'verbindungshinweis',
    art: 'omio',
    von,
    nach,
    datum: roh.datum,
    modus: roh.modus as OmioModus,
  }
  return fertig(eintrag)
}

function twelveGoLesen(roh: Record<string, unknown>): MerkPruefung {
  if (roh.datum !== undefined && roh.datum !== null) {
    return { ok: false, grund: 'Ein 12Go-Fahrplanhinweis gilt nicht für einen bestimmten Reisetag.' }
  }
  const von = text(roh.von, 80)
  const nach = text(roh.nach, 80)
  if (!von || !nach) return { ok: false, grund: 'Bitte wähle Abfahrts- und Ankunftsort.' }
  if (ortSchluessel(von) === ortSchluessel(nach)) return { ok: false, grund: 'Abfahrt und Ankunft müssen verschieden sein.' }
  if (typeof roh.land !== 'string' || !(TWELVE_GO_LAENDER as readonly string[]).includes(roh.land)) {
    return { ok: false, grund: 'Bitte wähle ein geprüftes 12Go-Land.' }
  }
  if (typeof roh.modus !== 'string' || !(TWELVE_GO_MODI as readonly string[]).includes(roh.modus)) {
    return { ok: false, grund: 'Bitte wähle ein 12Go-Verkehrsmittel.' }
  }
  const vonPlaceId = roh.vonPlaceId === undefined || roh.vonPlaceId === null ? null : roh.vonPlaceId
  const nachPlaceId = roh.nachPlaceId === undefined || roh.nachPlaceId === null ? null : roh.nachPlaceId
  if (vonPlaceId !== null && (typeof vonPlaceId !== 'string' || !PLACE_ID.test(vonPlaceId))) {
    return { ok: false, grund: 'Unbekannte Ortskennung.' }
  }
  if (nachPlaceId !== null && (typeof nachPlaceId !== 'string' || !PLACE_ID.test(nachPlaceId))) {
    return { ok: false, grund: 'Unbekannte Ortskennung.' }
  }
  if (vonPlaceId && nachPlaceId && vonPlaceId === nachPlaceId) {
    return { ok: false, grund: 'Abfahrt und Ankunft müssen verschieden sein.' }
  }
  const eintrag: TwelveGoHinweis = {
    familie: 'verbindungshinweis',
    art: 'twelve_go',
    land: roh.land as TwelveGoLand,
    von,
    nach,
    modus: roh.modus as TwelveGoModus,
    vonPlaceId,
    nachPlaceId,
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

export function merkEintragPruefen(roh: unknown): MerkPruefung {
  if (!istObjekt(roh)) return { ok: false, grund: 'Der Merkeintrag ist unvollständig.' }
  const verboten = verboteneFelder(roh)
  if (verboten) return { ok: false, grund: verboten }
  if (roh.familie === 'konkretes_angebot') return konkreteAngebotLesen(roh)
  if (roh.familie === 'suche' && roh.art === 'unterkunftssuche') return unterkunftssucheLesen(roh)
  if (roh.familie === 'suche' && roh.art === 'flugsuche') return flugsucheLesen(roh)
  if (roh.familie === 'verbindungshinweis' && roh.art === 'omio') return omioLesen(roh)
  if (roh.familie === 'verbindungshinweis' && roh.art === 'twelve_go') return twelveGoLesen(roh)
  return { ok: false, grund: 'Unbekannte Merkart. Angebot, Suche und Verbindungshinweis bleiben getrennt.' }
}

export function merkenVorbereiten(eingabe: unknown): MerkPruefung {
  if (!istObjekt(eingabe)) return { ok: false, grund: 'Nur ein ausdrücklich gespeicherter Eintrag ist zulässig.' }
  const verboten = verboteneFelder(eingabe)
  if (verboten) return { ok: false, grund: verboten }
  if (eingabe.ausdruecklich !== true) {
    return { ok: false, grund: 'Nur ausdrücklich gespeicherte Suchen und Hinweise sind zulässig.' }
  }
  if (eingabe.quelle === 'widget_ansicht' || eingabe.quelle === 'iframe') {
    return { ok: false, grund: 'Das blosse Anzeigen eines Anbieterrahmens merkt keine Suche.' }
  }
  return merkEintragPruefen(eingabe.eintrag)
}

export function listeAufnehmen(liste: readonly MerkEintrag[], roh: unknown): MerkAufnahme {
  const geprueft = merkEintragPruefen(roh)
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
