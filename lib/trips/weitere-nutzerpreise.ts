import { z } from 'zod'
import { istManuellerFlug } from '@/lib/trips/flug-manuell'
import { manuellBearbeitbar } from '@/lib/trips/manuelle-reisedaten'
import { PREISZEITPUNKT_GESPERRT, preiszeitpunktAktiv, type PlanpunktMitPreisnachweis, type Preiszeitpunktvertrag } from '@/lib/trips/preiszeitpunkt-herkunft'
import { MAX_PREIS } from '@/lib/trips/unterkunft-nutzerpreis'
import type { Trip, TripItem, TripItemKind } from '@/types/trips'

/**
 * Prepared user-price contract for manually recorded flights and activities.
 * Reuses existing trip_items.price_amount / price_currency.
 * Stay prices stay on #1348 userStayPrice. Notes stay without a price contract.
 * types/trips.ts remains the installed pin.
 */
export const vorbereiteterWeitereNutzerpreiseVertrag = Symbol('Weitere manuelle Nutzerpreise V1')
export type WeitereNutzerpreiseVertrag = typeof vorbereiteterWeitereNutzerpreiseVertrag

export const WEITERE_NUTZERPREISE_GESPERRT =
  'Eigene Gesamtpreise für Flüge und Aktivitäten können noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.'

export const weitereNutzerpreisSchema = z.object({
  priceAmount: z.number().finite('Bitte einen gültigen Betrag eingeben.').min(0, 'Der Betrag darf nicht negativ sein.')
    .max(MAX_PREIS, 'Der Betrag ist zu gross.')
    .refine((value) => Math.abs(Math.round(value * 100) / 100 - value) < 1e-8, 'Bitte höchstens zwei Nachkommastellen eingeben.')
    .nullable(),
  priceCurrency: z.string().regex(/^[A-Z]{3}$/, 'Bitte eine Währung mit drei Buchstaben angeben.').nullable(),
}).strict().refine((value) => (value.priceAmount === null) === (value.priceCurrency === null), 'Betrag und Währung gehören zusammen.')

export type WeitereNutzerpreis = z.infer<typeof weitereNutzerpreisSchema>

export function weitereNutzerpreiseAktiv(vertrag?: WeitereNutzerpreiseVertrag): boolean {
  return vertrag === vorbereiteterWeitereNutzerpreiseVertrag
}

function weitereNutzerpreisArt(kind: TripItemKind): boolean {
  return kind === 'flight' || kind === 'activity'
}

export function nutzerpreisBearbeitbar(punkt: TripItem): boolean {
  if (punkt.kind === 'flight') {
    return istManuellerFlug(punkt) && punkt.bookingStatus !== 'booked'
  }
  if (punkt.kind === 'activity') {
    return manuellBearbeitbar(punkt) && punkt.bookingStatus !== 'booked'
      && punkt.bookingSource == null && punkt.bookingConfirmedAt == null
  }
  return false
}

export function weitereNutzerpreisLesen(input: unknown): WeitereNutzerpreis {
  return weitereNutzerpreisSchema.parse(input)
}

function allePunkte(reise: Trip): TripItem[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
}

function weitereNutzerpreisBestand(reise: Trip | null): readonly (readonly [string, string, string])[] {
  if (!reise) return []
  return allePunkte(reise)
    .filter((punkt) => weitereNutzerpreisArt(punkt.kind)
      && punkt.provider == null && punkt.externalRef == null && punkt.bookingUrl == null
      && (punkt.priceAmount != null || punkt.priceCurrency != null))
    .map((punkt) => [
      punkt.id,
      punkt.priceAmount == null ? '' : String(punkt.priceAmount),
      punkt.priceCurrency ?? '',
    ] as const)
    .sort(([a], [b]) => a.localeCompare(b))
}

export function weitereNutzerpreisSchreibenPruefen(
  punkt: TripItem,
  eingabe: unknown,
  vertrag?: WeitereNutzerpreiseVertrag,
): WeitereNutzerpreis {
  if (!weitereNutzerpreiseAktiv(vertrag) || !nutzerpreisBearbeitbar(punkt)) {
    throw new Error(WEITERE_NUTZERPREISE_GESPERRT)
  }
  try {
    return weitereNutzerpreisLesen(eingabe)
  } catch {
    throw new Error('Bitte prüfe Betrag und Währung. Ohne Betrag bleibt der Preis offen. 0 bedeutet kostenlos.')
  }
}

export function weitereNutzerpreisAnwenden(punkt: TripItem, preis: WeitereNutzerpreis): TripItem {
  return { ...punkt, priceAmount: preis.priceAmount, priceCurrency: preis.priceCurrency }
}

export function weitereNutzerpreisBestandsschutzPruefen(
  vorher: Trip | null,
  nachher: Trip,
  vertrag?: WeitereNutzerpreiseVertrag,
): void {
  if (weitereNutzerpreiseAktiv(vertrag)) {
    for (const punkt of allePunkte(nachher)) {
      if (!weitereNutzerpreisArt(punkt.kind)) continue
      const original = vorher ? allePunkte(vorher).find((item) => item.id === punkt.id) : undefined
      const geaendert = !original
        || original.priceAmount !== punkt.priceAmount
        || original.priceCurrency !== punkt.priceCurrency
      if (geaendert && !nutzerpreisBearbeitbar(original ?? punkt) && (punkt.priceAmount != null || punkt.priceCurrency != null)) {
        throw new Error(WEITERE_NUTZERPREISE_GESPERRT)
      }
      if (original && !nutzerpreisBearbeitbar(original)
        && (original.priceAmount !== punkt.priceAmount || original.priceCurrency !== punkt.priceCurrency)) {
        throw new Error(WEITERE_NUTZERPREISE_GESPERRT)
      }
    }
    return
  }
  const alt = new Map(weitereNutzerpreisBestand(vorher).map(([id, betrag, waehrung]) => [id, `${betrag}|${waehrung}`]))
  const neu = new Map(weitereNutzerpreisBestand(nachher).map(([id, betrag, waehrung]) => [id, `${betrag}|${waehrung}`]))
  for (const [id, wert] of neu) {
    if (alt.get(id) !== wert) throw new Error(WEITERE_NUTZERPREISE_GESPERRT)
  }
  for (const [id] of alt) {
    if (!neu.has(id)) throw new Error(WEITERE_NUTZERPREISE_GESPERRT)
  }
}

export function weitereNutzerpreisUebernahmePruefen(reise: Trip): void {
  if (weitereNutzerpreisBestand(reise).length) throw new Error(WEITERE_NUTZERPREISE_GESPERRT)
}

export function nachweisFuerWeitereNutzerpreise(kind: TripItemKind): boolean {
  return weitereNutzerpreisArt(kind)
}

/** Without the prepared timestamp contract, a changed price may not keep old evidence. */
export function weitereNutzerpreisNachweisbindungPruefen(
  original: TripItem,
  neu: { priceAmount?: number | null; priceCurrency?: string | null },
  preiszeitpunktvertrag?: Preiszeitpunktvertrag,
): void {
  if (original.priceAmount === (neu.priceAmount ?? null) && original.priceCurrency === (neu.priceCurrency ?? null)) return
  if (preiszeitpunktAktiv(preiszeitpunktvertrag)) return
  const nachweis = original as PlanpunktMitPreisnachweis
  if (nachweis.priceOrigin || nachweis.priceAsOf) throw new Error(PREISZEITPUNKT_GESPERRT)
}
