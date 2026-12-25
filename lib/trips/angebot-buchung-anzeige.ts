// W3: read-only presentation. The current TripItem contract accepts only user
// booking evidence. Provider names, references, links, prices, free text and
// bookingConfirmedAt/rowVersion do not prove a provider booking or a price time.
import type { TripItem } from '@/types/trips'
import { kannBuchungMarkieren } from '@/lib/trips/buchung'

export const W3_STATUS_TEXT = {
  unverbindliches_angebot: 'Noch nicht gebucht',
  vom_nutzer_markiert: 'Von dir als gebucht markiert',
  anbieter_bestaetigt: 'Vom Anbieter bestätigte Buchung',
} as const

// Reserved label: NO reachable producer of provider confirmation in this slice.
export type W3Leistungsstand = keyof typeof W3_STATUS_TEXT
export type AktuellerLeistungsstand = Exclude<W3Leistungsstand, 'anbieter_bestaetigt'>

export const W3_STATUS_ERKLAERUNG: Record<AktuellerLeistungsstand, string | undefined> = {
  unverbindliches_angebot: undefined,
  vom_nutzer_markiert: 'Jetnity prüft keine Buchung beim Anbieter.',
}

export function leistungsstand(punkt: Pick<TripItem, 'kind' | 'bookingStatus' | 'bookingSource'>): AktuellerLeistungsstand {
  return kannBuchungMarkieren(punkt) && punkt.bookingStatus === 'booked' && punkt.bookingSource === 'user'
    ? 'vom_nutzer_markiert'
    : 'unverbindliches_angebot'
}

/** Eigene Aktivitäten und Notizen haben nichts zu buchen. «Noch nicht gebucht» wäre dort eine falsche Aufforderung. */
export function leistungsstandText(punkt: Pick<TripItem, 'kind' | 'bookingStatus' | 'bookingSource' | 'provider' | 'bookingUrl'>): string {
  const stand = leistungsstand(punkt)
  const ohneBuchung = punkt.kind === 'note' || (punkt.kind === 'activity' && !punkt.provider && !punkt.bookingUrl)
  return stand === 'unverbindliches_angebot' && ohneBuchung ? 'Geplant' : W3_STATUS_TEXT[stand]
}

export const W3_PREIS_UNBEKANNT = 'Preis beim Anbieter prüfen, er kann sich ändern'

// The actual matching provider-search response supplies this timestamp.
// It is the start of the search, not a live-price claim or guarantee.
export function suchzeitText(zeit: number | null | undefined): string | null {
  if (typeof zeit !== 'number' || !Number.isSafeInteger(zeit) || zeit <= 0) return null
  const datum = new Date(zeit)
  if (!Number.isFinite(datum.getTime())) return null
  return new Intl.DateTimeFormat('de-CH', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Zurich',
  }).format(datum) + ' Uhr (Schweiz)'
}

export function preisstandText(suchzeit?: number | null): string {
  const zeit = suchzeitText(suchzeit)
  return zeit ? `Preis aus Suche vom ${zeit}, er kann sich ändern` : W3_PREIS_UNBEKANNT
}
