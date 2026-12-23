import type { FlugRouteItinerary, RouteSegment } from '@/lib/route/domain'
import {
  FLUGNUMMER_UNGUELTIG,
  flugnummerAngabeLesen,
  flugnummerLesen,
} from '@/lib/route/flugnummer'
import type { Trip, TripItem } from '@/types/trips'

export {
  FLUGNUMMER_UNGUELTIG,
  flugnummerAngabeLesen,
  flugnummerLesen,
  type FlugnummerAngabe,
} from '@/lib/route/flugnummer'

/**
 * Workspace-owned optional flight number per existing flight segment.
 * `lib/route/domain.ts` stays the Official-Truth pin. The number is a user
 * claim, never a provider confirmation, PNR, ticket number or booking id.
 */
export const vorbereiteterFlugnummernvertrag = Symbol('Flugnummer je Segment V1')
export type Flugnummernvertrag = typeof vorbereiteterFlugnummernvertrag

export const FLUGNUMMER_GESPERRT =
  'Flugnummern können noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.'

export type RouteSegmentMitFlugnummer = RouteSegment & {
  flightNumber?: string | null
}

export type FlugRouteItineraryMitFlugnummer = {
  v: 1
  type: 'flight_route_itinerary'
  legs: { segments: RouteSegmentMitFlugnummer[] }[]
}

export function flugnummernAktiv(vertrag?: Flugnummernvertrag): boolean {
  return vertrag === vorbereiteterFlugnummernvertrag
}

export function segmentFlugnummer(segment: RouteSegment | null | undefined): string | null {
  if (!segment) return null
  return flugnummerLesen((segment as RouteSegmentMitFlugnummer).flightNumber)
}

export function itineraryFlugnummern(itinerary: FlugRouteItinerary | null | undefined): readonly (string | null)[] {
  if (!itinerary) return []
  return itinerary.legs.flatMap((leg) => leg.segments.map((segment) => segmentFlugnummer(segment)))
}

function allePunkte(reise: Trip): TripItem[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
}

export function flugnummernBestand(reise: Trip | null): readonly (readonly [string, string])[] {
  if (!reise) return []
  return allePunkte(reise)
    .filter((punkt) => punkt.kind === 'flight')
    .map((punkt) => [punkt.id, itineraryFlugnummern(punkt.routeItinerary).map((nummer) => nummer ?? '').join('|')] as const)
    .filter(([, wert]) => wert.replace(/\|/g, '') !== '')
    .sort(([a], [b]) => a.localeCompare(b))
}

function flugnummerSchreibenPruefen(
  segments: readonly { flightNumber?: unknown }[],
  vertrag?: Flugnummernvertrag,
): void {
  for (const segment of segments) {
    const art = flugnummerAngabeLesen(segment.flightNumber)
    if (art === 'fehlend') continue
    if (!flugnummernAktiv(vertrag)) throw new Error(FLUGNUMMER_GESPERRT)
    if (art === 'ungueltig') throw new Error(FLUGNUMMER_UNGUELTIG)
  }
}

function gleicheLage(vorher: RouteSegment | undefined, nachher: RouteSegment): boolean {
  return Boolean(
    vorher
    && vorher.origin.airportCode === nachher.origin.airportCode
    && vorher.destination.airportCode === nachher.destination.airportCode,
  )
}

/**
 * Attach optional numbers to a rebuilt itinerary.
 * Missing keeps the previous number of the same original segment identity.
 * Null and empty clear only with the prepared contract.
 */
export function flugnummernAnwenden(
  bisher: FlugRouteItinerary | null | undefined,
  neu: FlugRouteItinerary,
  eingabe: readonly { origin: string; destination: string; flightNumber?: unknown }[],
  vertrag?: Flugnummernvertrag,
): FlugRouteItinerary {
  flugnummerSchreibenPruefen(eingabe, vertrag)
  const vorher = bisher?.legs[0]?.segments ?? []
  const legs = neu.legs.map((leg, legIndex) => ({
    segments: leg.segments.map((segment, index) => {
      const angegeben = eingabe[index]
      const art = flugnummerAngabeLesen(angegeben?.flightNumber)
      let nummer: string | null = null
      if (!flugnummernAktiv(vertrag) || art === 'fehlend') {
        const original = legIndex === 0 ? vorher[index] : undefined
        nummer = gleicheLage(original, segment) ? segmentFlugnummer(original) : null
      } else if (art === 'wert') {
        nummer = flugnummerLesen(angegeben?.flightNumber)
      }
      return nummer ? { ...segment, flightNumber: nummer } : segment
    }),
  }))
  return { ...neu, legs }
}

export function flugnummernBestandsschutzPruefen(
  vorher: Trip | null,
  nachher: Trip,
  vertrag?: Flugnummernvertrag,
): void {
  if (flugnummernAktiv(vertrag)) return
  const alt = new Map(flugnummernBestand(vorher))
  const neu = new Map(flugnummernBestand(nachher))
  for (const [id, wert] of neu) {
    if (alt.get(id) !== wert) throw new Error(FLUGNUMMER_GESPERRT)
  }
  for (const [id] of alt) {
    if (!neu.has(id)) throw new Error(FLUGNUMMER_GESPERRT)
  }
}

export function flugnummernUebernahmePruefen(reise: Trip): void {
  if (flugnummernBestand(reise).length) throw new Error(FLUGNUMMER_GESPERRT)
}

export function flugnummerAnzeige(nummer: string | null): string | null {
  return nummer ? `Flugnummer ${nummer}` : null
}
