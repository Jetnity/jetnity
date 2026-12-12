import { z } from 'zod'
import { manuellBearbeitbar } from './manuelle-reisedaten'
import type { Trip, TripDay, TripItem } from '@/types/trips'

/** Same numeric(12,2) ceiling as the existing trip price, stored as whole minor units. */
export const MAX_PREIS = 9_999_999_999.99
export const nutzerpreisSchema = z.object({
  version: z.literal(1),
  source: z.literal('user'),
  scope: z.literal('stay_total'),
  amountMinor: z.number().int().min(0).max(Math.round(MAX_PREIS * 100)),
  currency: z.string().regex(/^[A-Z]{3}$/),
}).strict()

export type UnterkunftNutzerpreis = z.infer<typeof nutzerpreisSchema>
/** Additive view at the price-aware read/edit boundaries. Legacy trips have no additional fields. */
export type PlanpunktMitNutzerpreis = TripItem & { userStayPrice?: UnterkunftNutzerpreis }
export type ReiseMitNutzerpreis = Omit<Trip, 'days' | 'ohneTag'> & {
  days: (Omit<TripDay, 'items'> & { items: PlanpunktMitNutzerpreis[] })[]
  ohneTag: PlanpunktMitNutzerpreis[]
}

/** In-process dependency for isolated adapters. No production caller supplies it. */
export const vorbereiteterPreisvertrag = Symbol('Unterkunftspreis V1')
export type Preisvertrag = typeof vorbereiteterPreisvertrag
export const PREIS_GESPERRT = 'Der eigene Unterkunftspreis kann noch nicht sicher im Konto gespeichert werden. Dein Entwurf bleibt erhalten.'

export function preisBearbeitbar(punkt: TripItem) {
  return punkt.kind === 'stay' && manuellBearbeitbar(punkt) && punkt.bookingStatus === 'unconfirmed' &&
    punkt.bookingSource == null && punkt.bookingConfirmedAt == null && punkt.priceAmount === null && punkt.priceCurrency === null
}

export function preisEingabe(betrag: string, waehrung: string):
  | { ok: true; preis: UnterkunftNutzerpreis | null }
  | { ok: false; feld: 'betrag' | 'waehrung'; meldung: string } {
  const wert = betrag.trim()
  const currency = waehrung.trim().toUpperCase()
  if (!wert && !currency) return { ok: true, preis: null }
  if (!wert) return { ok: false, feld: 'betrag', meldung: 'Bitte gib den Gesamtbetrag an oder entferne die Währung.' }
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(wert))
    return { ok: false, feld: 'betrag', meldung: 'Bitte gib einen nicht negativen Betrag mit höchstens zwei Nachkommastellen an.' }
  const [ganz, rest = ''] = wert.split(/[.,]/)
  const amountMinor = Number(ganz) * 100 + Number(rest.padEnd(2, '0'))
  if (!Number.isSafeInteger(amountMinor) || amountMinor > Math.round(MAX_PREIS * 100))
    return { ok: false, feld: 'betrag', meldung: 'Der Gesamtbetrag ist zu gross.' }
  if (!/^[A-Z]{3}$/.test(currency))
    return { ok: false, feld: 'waehrung', meldung: 'Bitte gib die Währung mit drei Buchstaben an, zum Beispiel CHF.' }
  return { ok: true, preis: { version: 1, source: 'user', scope: 'stay_total', amountMinor, currency } }
}
