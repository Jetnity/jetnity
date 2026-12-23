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

function segmentSchluessel(segment: RouteSegment): string | null {
  const origin = segment.origin.airportCode
  const destination = segment.destination.airportCode
  if (!origin || !destination) return null
  return [
    origin,
    destination,
    segment.departureDate ?? '',
    segment.departureTime ?? '',
    segment.arrivalDate ?? '',
    segment.arrivalTime ?? '',
  ].join('\u001f')
}

function alleSegmente(itinerary: FlugRouteItinerary | null | undefined): RouteSegment[] {
  return itinerary?.legs.flatMap((leg) => [...leg.segments]) ?? []
}

export function flugnummernBestand(reise: Trip | null): readonly (readonly [string, string])[] {
  if (!reise) return []
  return allePunkte(reise)
    .filter((punkt) => punkt.kind === 'flight')
    .map((punkt) => [punkt.id, itineraryFlugnummern(punkt.routeItinerary).map((nummer) => nummer ?? '').join('|')] as const)
    .filter(([, wert]) => wert.replace(/\|/g, '') !== '')
    .sort(([a], [b]) => a.localeCompare(b))
}

function itineraryBestandsschutz(
  vorher: FlugRouteItinerary | null | undefined,
  nachher: FlugRouteItinerary | null | undefined,
): void {
  const alt = alleSegmente(vorher)
  const neu = alleSegmente(nachher)
  const zuordnung = eindeutigeZuordnung(alt, neu, true)
  for (const [index, segment] of neu.entries()) {
    const original = zuordnung[index]! >= 0 ? alt[zuordnung[index]!] : undefined
    if (segmentFlugnummer(segment) !== (original ? segmentFlugnummer(original) : null)) {
      throw new Error(FLUGNUMMER_GESPERRT)
    }
  }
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

function eindeutigeZuordnung(
  vorher: readonly RouteSegment[],
  nachher: readonly RouteSegment[],
  erhalten: boolean,
): readonly number[] {
  const vorherSchluessel = vorher.map(segmentSchluessel)
  const nachherSchluessel = nachher.map(segmentSchluessel)
  const zuordnung = nachherSchluessel.map(() => -1)
  const benutzt = new Set<number>()
  for (const [neuIndex, schluessel] of nachherSchluessel.entries()) {
    if (!schluessel) continue
    const treffer = vorherSchluessel.flatMap((wert, index) => wert === schluessel ? [index] : [])
    const nummeriert = treffer.some((index) => segmentFlugnummer(vorher[index]))
    if (erhalten && treffer.length > 1 && nummeriert) throw new Error(FLUGNUMMER_GESPERRT)
    if (treffer.length === 1) {
      if (benutzt.has(treffer[0]!)) throw new Error(FLUGNUMMER_GESPERRT)
      benutzt.add(treffer[0]!)
      zuordnung[neuIndex] = treffer[0]!
    }
  }
  if (vorher.length === nachher.length) {
    for (const [index, segment] of nachher.entries()) {
      if (zuordnung[index]! >= 0 || benutzt.has(index)) continue
      const original = vorher[index]
      if (!original) continue
      // Numbered segments keep identity only through the full key.
      // Position plus airports must not carry a stored number across a date or time change.
      if (segmentFlugnummer(original)) continue
      if (
        original.origin.airportCode === segment.origin.airportCode
        && original.destination.airportCode === segment.destination.airportCode
      ) {
        benutzt.add(index)
        zuordnung[index] = index
      }
    }
  }
  if (erhalten) {
    for (const [altIndex, segment] of vorher.entries()) {
      if (segmentFlugnummer(segment) && !benutzt.has(altIndex)) throw new Error(FLUGNUMMER_GESPERRT)
    }
  }
  return zuordnung
}

/**
 * Attach optional numbers to a rebuilt itinerary.
 * Missing keeps the previous number of the same original segment identity.
 * Identity is the airport pair plus departure and arrival date/time.
 * Position alone is not identity. Unclear assignment fails closed.
 * Null and empty clear only with the prepared contract.
 */
export function flugnummernAnwenden(
  bisher: FlugRouteItinerary | null | undefined,
  neu: FlugRouteItinerary,
  eingabe: readonly { origin: string; destination: string; flightNumber?: unknown }[],
  vertrag?: Flugnummernvertrag,
): FlugRouteItinerary {
  flugnummerSchreibenPruefen(eingabe, vertrag)
  const vorher = alleSegmente(bisher)
  const nachher = alleSegmente(neu)
  const erhalten = !flugnummernAktiv(vertrag)
    || eingabe.some((segment) => flugnummerAngabeLesen(segment.flightNumber) === 'fehlend')
  const zuordnung = eindeutigeZuordnung(vorher, nachher, erhalten)
  let lauf = 0
  const legs = neu.legs.map((leg) => ({
    segments: leg.segments.map((segment) => {
      const index = lauf
      lauf += 1
      const angegeben = eingabe[index]
      const art = flugnummerAngabeLesen(angegeben?.flightNumber)
      let nummer: string | null = null
      if (!flugnummernAktiv(vertrag) || art === 'fehlend') {
        const original = zuordnung[index]! >= 0 ? vorher[zuordnung[index]!] : undefined
        nummer = original ? segmentFlugnummer(original) : null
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
  const alt = new Map((vorher ? allePunkte(vorher) : [])
    .filter((punkt) => punkt.kind === 'flight')
    .map((punkt) => [punkt.id, punkt.routeItinerary] as const))
  const neu = allePunkte(nachher).filter((punkt) => punkt.kind === 'flight')
  for (const punkt of neu) {
    itineraryBestandsschutz(alt.get(punkt.id), punkt.routeItinerary)
    alt.delete(punkt.id)
  }
  for (const itinerary of alt.values()) {
    if (alleSegmente(itinerary).some((segment) => segmentFlugnummer(segment))) {
      throw new Error(FLUGNUMMER_GESPERRT)
    }
  }
}

export function flugnummernUebernahmePruefen(reise: Trip): void {
  if (flugnummernBestand(reise).length) throw new Error(FLUGNUMMER_GESPERRT)
}

export function flugnummerAnzeige(nummer: string | null): string | null {
  return nummer ? `Flugnummer ${nummer}` : null
}
