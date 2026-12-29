// Suchentwurf für die vorhandene Stay22-Hotelsuche.
// Keine neue Reise-, Alters- oder Zimmerwahrheit und kein zweiter Suchpfad.
// `travellers` bleibt eine Kopfzahl. `party` hat kein Geburtsdatum.

import { tageUtc } from '@/lib/activities/zeit'
import { hotelZeitraumAusEtappe } from '@/lib/hotels/reisegraph'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import type { Trip, TripStage } from '@/types/trips'

export const HOTEL_ERWACHSENE_MAX = 9
export const HOTEL_KINDER_MAX = 8
export const HOTEL_ZIMMER_MAX = 8

export const HOTEL_BELEGUNG_FEHLT = 'Bitte wähle Erwachsene, Kinder und Zimmer.'
export const HOTEL_BELEGUNG_UNGUELTIG =
  'Bitte prüfe Gäste und Zimmer: höchstens neun Erwachsene und in jedem Zimmer mindestens eine erwachsene Person.'
// Kinderalter und Zimmeraufteilung überträgt der Anbieterlink nicht. Der Hinweis sagt, wo sie hingehören.
export const HOTEL_HINWEIS_ALTER = 'Das Alter der Kinder gibst du beim Anbieter an.'
export const HOTEL_HINWEIS_ZIMMER = 'Wer in welchem Zimmer schläft, gibst du beim Anbieter an.'
export const HOTEL_HINWEIS_BEIDES = 'Das Alter der Kinder und die Aufteilung auf die Zimmer gibst du beim Anbieter an.'

export type HotelTerminHerkunft = 'etappe' | 'einzelreise' | 'unvollstaendig' | 'ungueltig' | 'offen'

export type HotelSuchtermine = {
  anreise: string
  abreise: string
  herkunft: HotelTerminHerkunft
}

export type HotelBelegungsfelder = {
  erwachsene: number | null
  kinder: number | null
  zimmer: number | null
}

export type HotelSuchvorlage = HotelSuchtermine & HotelBelegungsfelder & {
  reisende: number | null
}

type ReiseFuerTermine = Pick<Trip, 'startDate' | 'endDate' | 'stages'>
type EtappeFuerTermine = Pick<TripStage, 'arrivalDate' | 'departureDate'>

function kalender(wert: string | null | undefined): string {
  return wert && tageUtc(wert) !== null ? wert : ''
}

/** Kopfzahl der Reise. Kein Erwachsenenbeleg und keine Party-Ableitung. */
export function hotelKopfzahl(travellers: number): number | null {
  return Number.isInteger(travellers) && travellers > 0 ? travellers : null
}

/**
 * Check-in und Check-out nur aus `hotelZeitraumAusEtappe`.
 * Mehrere Etappen erhalten nie den ganzen Reisezeitraum.
 * Eine unvollständige eigene Grenze bleibt sichtbar; eine ungültige Spanne nicht.
 */
export function hotelSuchtermine(reise: ReiseFuerTermine, etappe?: EtappeFuerTermine): HotelSuchtermine {
  if (!etappe) return { anreise: '', abreise: '', herkunft: 'offen' }
  const zeitraum = hotelZeitraumAusEtappe(reise, etappe)
  if (zeitraum) {
    const eigene = etappe.arrivalDate === zeitraum.checkIn && etappe.departureDate === zeitraum.checkOut
    return {
      anreise: zeitraum.checkIn,
      abreise: zeitraum.checkOut,
      herkunft: eigene ? 'etappe' : 'einzelreise',
    }
  }
  const anreise = kalender(etappe.arrivalDate)
  const abreise = kalender(etappe.departureDate)
  if (anreise && abreise) return { anreise: '', abreise: '', herkunft: 'ungueltig' }
  if (anreise || abreise) return { anreise, abreise, herkunft: 'unvollstaendig' }
  return { anreise: '', abreise: '', herkunft: 'offen' }
}

/** Nur, wenn an den Daten etwas zu tun ist. Übernommene Reisedaten stehen im Feld und brauchen keinen Satz. */
export function hotelTerminHinweis(herkunft: HotelTerminHerkunft): string | null {
  switch (herkunft) {
    case 'etappe':
    case 'einzelreise':
      return null
    case 'unvollstaendig':
      return 'Für diesen Aufenthalt fehlt noch die An- oder Abreise.'
    case 'ungueltig':
      return 'Die Daten dieses Aufenthalts passen nicht zum Reisezeitraum. Bitte prüfe An- und Abreise.'
    case 'offen':
      return 'Wähle An- und Abreise für diesen Aufenthalt.'
  }
}

function mehrfachBesucht(reise: ReiseFuerTermine, etappe: TripStage): boolean {
  const name = etappe.name.trim().toLocaleLowerCase('de')
  return reise.stages.filter((s) => s.name.trim().toLocaleLowerCase('de') === name).length > 1
}

/** Ziel in einem Auswahlfeld, neben dem die Daten schon stehen: Nur wiederholte Orte brauchen dort ihren Zeitraum. */
export function etappenAuswahlName(reise: ReiseFuerTermine, etappe: TripStage): string {
  return mehrfachBesucht(reise, etappe) ? hotelEtappenName(reise, etappe) : gespeicherteEtappeAnzeigen(etappe)
}

/** Gleiche Zielnamen bleiben in der Auswahl unterscheidbar, ohne eine zweite Suche. */
export function hotelEtappenName(reise: ReiseFuerTermine, etappe: TripStage): string {
  const wiederholt = mehrfachBesucht(reise, etappe)
  const termine = hotelSuchtermine(reise, etappe)
  const zeit = etappenZeitraumAnzeigen(termine.anreise, termine.abreise)
  const sichtbar = gespeicherteEtappeAnzeigen(etappe)
  const basis = wiederholt ? `${etappe.position}. ${sichtbar}` : sichtbar
  return zeit ? `${basis} · ${zeit}` : basis
}

/**
 * Vorbelegung der Suche. Erwachsene, Kinder und Zimmer bleiben offen:
 * weder `travellers` noch `party` belegen ein Alter oder eine Zimmeraufteilung.
 */
export function hotelSuchvorlage(
  reise: ReiseFuerTermine & Pick<Trip, 'travellers' | 'party'>,
  etappe?: EtappeFuerTermine,
): HotelSuchvorlage {
  return {
    ...hotelSuchtermine(reise, etappe),
    erwachsene: null,
    kinder: null,
    zimmer: null,
    reisende: hotelKopfzahl(reise.travellers),
  }
}

export function hotelBelegungZurueck(): HotelBelegungsfelder {
  return { erwachsene: null, kinder: null, zimmer: null }
}

/** Nutzerwahl übernehmen. Ein Zimmer über der Erwachsenenzahl wird auf diese begrenzt. */
export function hotelBelegungSetzen(
  aktuell: HotelBelegungsfelder,
  patch: Partial<HotelBelegungsfelder>,
): HotelBelegungsfelder {
  const erwachsene = patch.erwachsene !== undefined ? patch.erwachsene : aktuell.erwachsene
  const kinder = patch.kinder !== undefined ? patch.kinder : aktuell.kinder
  let zimmer = patch.zimmer !== undefined ? patch.zimmer : aktuell.zimmer
  if (erwachsene !== null && zimmer !== null && zimmer > Math.min(HOTEL_ZIMMER_MAX, erwachsene)) {
    zimmer = Math.min(HOTEL_ZIMMER_MAX, erwachsene)
  }
  return { erwachsene, kinder, zimmer }
}

function hotelBelegungVollstaendig(
  wert: HotelBelegungsfelder,
): wert is { erwachsene: number; kinder: number; zimmer: number } {
  return wert.erwachsene !== null && wert.kinder !== null && wert.zimmer !== null
}

export function hotelAnbieterHinweis(wert: { kinder: number; zimmer: number }): string | null {
  if (wert.kinder > 0 && wert.zimmer > 1) return HOTEL_HINWEIS_BEIDES
  if (wert.kinder > 0) return HOTEL_HINWEIS_ALTER
  if (wert.zimmer > 1) return HOTEL_HINWEIS_ZIMMER
  return null
}

const personen = (anzahl: number) => `${anzahl} ${anzahl === 1 ? 'Person' : 'Personen'}`

/** Was an der Belegung noch zu wählen oder beim Anbieter anzugeben ist. Die Kopfzahl der Reise belegt kein Alter. */
export function hotelBelegungHinweis(reisende: number | null, belegung: HotelBelegungsfelder): string | null {
  if (!hotelBelegungVollstaendig(belegung)) {
    const gruppe = reisende === null ? '' : `Deine Reise ist für ${personen(reisende)}. `
    const wahl = reisende !== null && reisende > 1
      ? 'Wähle, wie viele davon Erwachsene und Kinder sind und wie viele Zimmer ihr braucht.'
      : 'Wähle Gäste und Zimmer für diese Suche.'
    const grenze = reisende !== null && reisende > HOTEL_ERWACHSENE_MAX ? ' Eine Suche fasst bis zu neun Erwachsene.' : ''
    return `${gruppe}${wahl}${grenze}`
  }
  // The trip's headcount is not an adult/child allocation. A hotel search
  // may intentionally cover a subset, so disagreement is advisory, not a gate.
  const suchGaeste = belegung.erwachsene + belegung.kinder
  const abweichung = reisende !== null && suchGaeste !== reisende
    ? `Deine Reise ist für ${personen(reisende)}, diese Suche für ${personen(suchGaeste)}.`
    : null
  return [abweichung, hotelAnbieterHinweis(belegung)].filter(Boolean).join(' ') || null
}

export function hotelGaesteText(reisende: number | null, belegung: HotelBelegungsfelder): string {
  if (!hotelBelegungVollstaendig(belegung)) {
    if (reisende === null) return 'Belegung offen'
    return `${reisende} ${reisende === 1 ? 'Person' : 'Personen'} · Belegung offen`
  }
  const erwachsen = belegung.erwachsene === 1 ? '1 Erwachsener' : `${belegung.erwachsene} Erwachsene`
  return `${erwachsen}, ${belegung.kinder === 1 ? '1 Kind' : `${belegung.kinder} Kinder`}`
}

/** Feldtext der Suchleiste. Was noch fehlt, wird genannt; die Kinderzahl steht bei null nur im Zähler. */
export function hotelBelegungText(belegung: HotelBelegungsfelder): string {
  const offen = [
    belegung.erwachsene === null ? 'Erwachsene' : null, belegung.kinder === null ? 'Kinder' : null, belegung.zimmer === null ? 'Zimmer' : null,
  ].filter(name => name !== null)
  if (offen.length === 3) return 'Belegung offen'
  if (offen.length > 0) return `Noch offen: ${offen.join(', ')}`
  const erwachsene = belegung.erwachsene === 1 ? '1 Erwachsener' : `${belegung.erwachsene} Erwachsene`
  return belegung.kinder === 0
    ? `${erwachsene}, ${belegung.zimmer} Zimmer`
    : `${hotelGaesteText(null, belegung)} · ${belegung.zimmer} Zimmer`
}

export function hotelBelegungPruefen(wert: HotelBelegungsfelder):
  | { ok: true; erwachsene: number; kinder: number; zimmer: number; anbieterHinweis: string | null }
  | { ok: false; fehler: string } {
  if (!hotelBelegungVollstaendig(wert)) return { ok: false, fehler: HOTEL_BELEGUNG_FEHLT }
  const { erwachsene, kinder, zimmer } = wert
  if (
    !Number.isInteger(erwachsene) || erwachsene < 1 || erwachsene > HOTEL_ERWACHSENE_MAX ||
    !Number.isInteger(kinder) || kinder < 0 || kinder > HOTEL_KINDER_MAX ||
    !Number.isInteger(zimmer) || zimmer < 1 || zimmer > Math.min(HOTEL_ZIMMER_MAX, erwachsene)
  ) {
    return { ok: false, fehler: HOTEL_BELEGUNG_UNGUELTIG }
  }
  return { ok: true, erwachsene, kinder, zimmer, anbieterHinweis: hotelAnbieterHinweis(wert) }
}

/** Entwurf einer Etappe. Ein Wechsel liest nie den Entwurf einer anderen Etappe. */
export function hotelEtappenEntwurf<T>(entwuerfe: Readonly<Record<string, T>>, stageId: string, vorlage: T): T {
  return entwuerfe[stageId] ?? vorlage
}

export function hotelEtappenMerken<T>(
  entwuerfe: Readonly<Record<string, T>>,
  stageId: string,
  vorlage: T,
  patch: Partial<T>,
): Record<string, T> {
  return { ...entwuerfe, [stageId]: { ...hotelEtappenEntwurf(entwuerfe, stageId, vorlage), ...patch } }
}
