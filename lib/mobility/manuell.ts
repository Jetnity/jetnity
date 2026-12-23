// lib/mobility/manuell.ts
//
// Manuelle Mobilität ist eine Nutzerangabe, kein Providerfakt.
// Keine Booking-URL, keine Providerbestätigung aus dem Browser.

import { mobilityManuellSchema, mobilityTitelAus, type MobilityManuellEingabe } from '@/lib/mobility/schema'
import { autofahrtSchreibenPruefen, AUTOFAHRT_GESPERRT, eigeneAutofahrtAktiv, type Autofahrtvertrag } from '@/lib/trips/eigene-autofahrt'
import { ZEITZONE_GESPERRT, zeitzonenSchreibenPruefen, type Endpunktzeitzonenvertrag, type PlanpunktMitEndpunktzeitzonen } from '@/lib/trips/endpunkt-zeitzonen'
import { unbestaetigteBuchung } from '@/lib/trips/buchung'
import { leereMietwagen } from '@/lib/trips/mietwagen-felder'
import { alsTripMobilitaetsmodus } from '@/lib/trips/eigene-autofahrt'
import type { Trip } from '@/types/trips'

export function mobilityManuellLesen(wert: unknown, autofahrtvertrag?: Autofahrtvertrag, zeitzonenvertrag?: Endpunktzeitzonenvertrag):
  | { ok: true; eingabe: MobilityManuellEingabe }
  | { ok: false; meldung: string } {
  const geprueft = mobilityManuellSchema.safeParse(wert)
  if (!geprueft.success) {
    return { ok: false, meldung: geprueft.error.issues[0]?.message ?? 'Die Angaben sind unvollständig.' }
  }
  try {
    autofahrtSchreibenPruefen(geprueft.data.mode, autofahrtvertrag)
  } catch {
    return { ok: false, meldung: AUTOFAHRT_GESPERRT }
  }
  try {
    zeitzonenSchreibenPruefen('transfer', geprueft.data.departureTimeZone, geprueft.data.arrivalTimeZone, zeitzonenvertrag)
  } catch (fehler) {
    return { ok: false, meldung: fehler instanceof Error ? fehler.message : ZEITZONE_GESPERRT }
  }
  if (geprueft.data.mode === 'car' && !eigeneAutofahrtAktiv(autofahrtvertrag)) {
    return { ok: false, meldung: AUTOFAHRT_GESPERRT }
  }
  return { ok: true, eingabe: geprueft.data }
}

export function mobilityManuellZuPunkt(
  eingabe: MobilityManuellEingabe,
  ids: { id: string; dayId: string | null; stageId: string | null; position: number },
): PlanpunktMitEndpunktzeitzonen {
  return {
    id: ids.id,
    dayId: ids.dayId,
    stageId: ids.stageId,
    kind: 'transfer',
    title: mobilityTitelAus(eingabe),
    note: eingabe.note,
    position: ids.position,
    startsOn: eingabe.startsOn,
    startsAt: eingabe.startsAt,
    endsOn: eingabe.endsOn,
    endsAt: eingabe.endsAt,
    priceAmount: eingabe.priceAmount,
    priceCurrency: eingabe.priceCurrency,
    provider: null,
    externalRef: null,
    bookingUrl: null,
    ...unbestaetigteBuchung(),
    mobilityMode: alsTripMobilitaetsmodus(eingabe.mode),
    originPlaceId: eingabe.originPlaceId,
    destinationPlaceId: eingabe.destinationPlaceId,
    originName: eingabe.originName,
    destinationName: eingabe.destinationName,
    connectionRef: eingabe.connectionRef,
    mobilityChanges: eingabe.mobilityChanges,
    mobilityEvidence: 'user',
    ...leereMietwagen(),
    ...(eingabe.departureTimeZone != null || eingabe.arrivalTimeZone != null ? {
      departureTimeZone: eingabe.departureTimeZone ?? null,
      arrivalTimeZone: eingabe.arrivalTimeZone ?? null,
    } : {}),
  }
}

export function mobilityZugehoerigkeitPruefen(
  reise: Pick<Trip, 'days' | 'stages'>,
  dayId: string | null,
  stageId: string | null,
): { ok: true } | { ok: false; meldung: string } {
  if (dayId && !reise.days.some((tag) => tag.id === dayId)) {
    return { ok: false, meldung: 'Dieser Tag gehört nicht zur Reise.' }
  }
  if (stageId && !reise.stages.some((etappe) => etappe.id === stageId)) {
    return { ok: false, meldung: 'Diese Etappe gehört nicht zur Reise.' }
  }
  return { ok: true }
}
