import type { Trip, TripItem } from '@/types/trips'
import { GRENZEN } from '@/lib/trips/schema'

/** Stricter computational admission bounds; not travel policy. Per snapshot unless noted. */
export const LIMITS = Object.freeze({
  items: Math.min(100, GRENZEN.punkteJeReise), days: GRENZEN.reisetageJeReise,
  stages: GRENZEN.etappenJeReise, events: 140, pairsAcrossSnapshots: 19_460,
  nodesAcrossSnapshots: 40_000, textAcrossSnapshots: 200_000,
  string: 2048, depth: 20, objectKeys: 100, array: 1000,
  nightSpan: GRENZEN.reisedauerInTagen, nightWorkAcrossSnapshots: 40_000,
  claims: 256, refsPerClaim: 24, summaries: 64, summaryText: 512, outputCharacters: 160_000,
})
export const items = (trip: Trip): TripItem[] => [...trip.days.flatMap(d => d.items), ...trip.ohneTag]

export function workAllowed(a: Trip, b: Trip): boolean {
  let pairs = 0, nights = 0
  for (const trip of [a, b]) {
    const all = items(trip)
    const events = all.reduce((n, p) => n + (p.kind === 'flight' && p.routeItinerary
      ? p.routeItinerary.legs.reduce((sum, leg) => sum + leg.segments.length, 0) : 1), 0)
    if (events > LIMITS.events) return false
    pairs += events * (events - 1) / 2
    // Computational guard only; coverage itself stays exclusively in unterkunftAbdeckung.
    for (const [start, end] of [[trip.startDate, trip.endDate], ...trip.stages.map(s => [s.arrivalDate, s.departureDate]),
      ...all.filter(p => p.kind === 'stay').map(p => [p.startsOn, p.endsOn])]) {
      if (!start || !end) continue
      const span = Math.max(0, (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000)
      if (!Number.isFinite(span) || span > LIMITS.nightSpan) return false
      nights += span * 2 // Canonical required-night inventory is traversed twice.
    }
  }
  return pairs <= LIMITS.pairsAcrossSnapshots && nights <= LIMITS.nightWorkAcrossSnapshots
}
