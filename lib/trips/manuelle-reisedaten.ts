import { z } from 'zod'
import '@/lib/validierung/zod-meldungen'
import { VEHICLE_CLASSES, TRANSMISSIONS, type MobilityMode, type TripItem, type TripItemKind } from '@/types/trips'
import { alsTripMobilitaetsmodus, WORKSPACE_MOBILITY_MODES, workspaceMobilityModeLesen } from '@/lib/trips/eigene-autofahrt'

const text = (max: number) => z.string().trim().max(max, `Bitte höchstens ${max} Zeichen eingeben.`).transform(value => value || null).nullable()

/** Only existing trip_items fields. No provider, booking, time-zone or document claims. */
export const manuelleReisedatenSchema = z.object({
  priceAmount: z.number().finite('Bitte einen gültigen Betrag eingeben.').min(0, 'Der Betrag darf nicht negativ sein.').max(9_999_999_999.99, 'Der Betrag ist zu gross.')
    .refine(value => Math.abs(Math.round(value * 100) / 100 - value) < 1e-8, 'Bitte höchstens zwei Nachkommastellen eingeben.').nullable(),
  priceCurrency: z.string().regex(/^[A-Z]{3}$/, 'Bitte eine Währung mit drei Buchstaben angeben.').nullable(),
  mobilityMode: z.enum(WORKSPACE_MOBILITY_MODES).nullable(),
  originName: text(120), destinationName: text(120),
  originPlaceId: text(80), destinationPlaceId: text(80),
  connectionRef: text(40), mobilityChanges: z.number().int('Bitte eine ganze Anzahl eingeben.').min(0, 'Bitte mindestens 0 eingeben.').max(20, 'Bitte höchstens 20 Umstiege eingeben.').nullable(),
  rentalSupplier: text(120), vehicleClass: z.enum(VEHICLE_CLASSES).nullable(), transmission: z.enum(TRANSMISSIONS).nullable(),
}).strict().refine(value => (value.priceAmount === null) === (value.priceCurrency === null), 'Betrag und Währung gehören zusammen.')

export type ManuelleReisedaten = z.infer<typeof manuelleReisedatenSchema>

export function reisedatenLesen(item?: TripItem): ManuelleReisedaten {
  return {
    priceAmount: item?.priceAmount ?? null, priceCurrency: item?.priceCurrency ?? null,
    mobilityMode: workspaceMobilityModeLesen(item?.mobilityMode) ?? null,
    originName: item?.originName ?? null, destinationName: item?.destinationName ?? null,
    originPlaceId: item?.originPlaceId ?? null, destinationPlaceId: item?.destinationPlaceId ?? null,
    connectionRef: item?.connectionRef ?? null, mobilityChanges: item?.mobilityChanges ?? null,
    rentalSupplier: item?.rentalSupplier ?? null, vehicleClass: item?.vehicleClass ?? null, transmission: item?.transmission ?? null,
  }
}

/** Reject cross-kind facts, instead of silently discarding them. Missing fields stay missing. */
export function reisedatenFuer(kind: TripItemKind, input: unknown, termine?: { startsOn?: string | null; endsOn?: string | null }): Partial<TripItem> {
  const v = manuelleReisedatenSchema.parse(input)
  if (kind !== 'transfer' && kind !== 'rental_car') throw new Error('Zusätzliche Reise- und Preisangaben können hier nur für Verbindungen und Mietwagen gespeichert werden.')
  if (kind !== 'transfer' && (v.mobilityMode || v.connectionRef || v.mobilityChanges !== null)) throw new Error('Verbindungsangaben gehören zu einem Reiseabschnitt.')
  if (kind !== 'transfer' && kind !== 'rental_car' && (v.originName || v.destinationName || v.originPlaceId || v.destinationPlaceId)) throw new Error('Start und Ziel gehören zu einem Reiseabschnitt oder Mietwagen.')
  if (kind !== 'rental_car' && (v.rentalSupplier || v.vehicleClass || v.transmission)) throw new Error('Mietwagenangaben gehören zu einem Mietwagen.')
  return { ...v,
    mobilityMode: alsTripMobilitaetsmodus(v.mobilityMode) as MobilityMode | null,
    ...(kind === 'transfer' ? { mobilityEvidence: v.mobilityMode || v.originName || v.destinationName || v.originPlaceId || v.destinationPlaceId ? 'user' as const : null } : {}),
    ...(kind === 'rental_car' ? { rentalEvidence: v.rentalSupplier || v.vehicleClass || v.transmission || v.originName || v.destinationName || v.originPlaceId || v.destinationPlaceId || termine?.startsOn || termine?.endsOn ? 'user' as const : null } : {}),
  }
}

export function ortsbindungPruefen(daten: ManuelleReisedaten | undefined, original?: TripItem) {
  if (!daten) return
  for (const seite of ['origin', 'destination'] as const) {
    const id = `${seite}PlaceId` as const; const name = `${seite}Name` as const
    if (daten[id] !== null && (!original || daten[id] !== original[id] || daten[name] !== original[name])) {
      throw new Error('Eine geänderte Ortsangabe braucht eine neue Zuordnung. Bitte gib den Ortsnamen erneut ein.')
    }
  }
}

export function manuellBearbeitbar(item: TripItem): boolean {
  return item.kind !== 'flight' && item.provider == null && item.externalRef == null && item.bookingUrl == null
    && (item.kind === 'activity' || item.kind === 'note' || item.bookingStatus !== 'booked')
}
