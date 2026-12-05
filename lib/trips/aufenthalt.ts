import type { Trip, TripItem, TripStage } from '@/types/trips'
import { inventar } from '@/lib/trips/trip-plan-integrated/day'
import { leistungsstand } from '@/lib/trips/angebot-buchung-anzeige'
import { naechteZwischen } from '@/lib/hotels/quartier-kontext'
import { kalendertagUtc } from '@/lib/trips/tage'

export const AUFENTHALT_TEILE = ['ankommen', 'bleiben', 'unternehmen', 'weiterreisen'] as const
export type AufenthaltTeil = typeof AUFENTHALT_TEILE[number]
type Ende = { name: string | null; placeId: string | null; countryCode?: string | null; datum: string | null }

function name(value: string | null) { return value?.normalize('NFC').trim().toLocaleLowerCase('de-CH') ?? '' }
function ortPasst(stage: TripStage, ende: Ende) {
  if (ende.countryCode && stage.countryCode && ende.countryCode !== stage.countryCode) return false
  if (ende.placeId && stage.placeId) return ende.placeId === stage.placeId
  return !!name(ende.name) && name(ende.name) === name(stage.name)
}

/** Contiguous stays, including repeated visits to the same stored stage. No new IDs are persisted. */
function aufenthalte(reise: Trip) {
  const result: { stage: TripStage; dayIds: string[]; daten: string[] }[] = []
  const tage = new Map(reise.days.map(day => [day.dayIndex, day]))
  for (const day of [...reise.days].sort((a, b) => a.dayIndex - b.dayIndex)) {
    const stage = reise.stages.filter(s => s.id === day.stageId)
    if (stage.length !== 1) continue
    const last = result.at(-1)
    const vorher = tage.get(day.dayIndex - 1)
    const lauf = last?.stage.id === stage[0]!.id && vorher?.stageId === day.stageId ? last : null
    const ziel = lauf ?? { stage: stage[0]!, dayIds: [], daten: [] }
    ziel.dayIds.push(day.id)
    if (day.dayDate && kalendertagUtc(day.dayDate) !== null) ziel.daten.push(day.dayDate)
    if (!lauf) result.push(ziel)
  }
  for (const stage of reise.stages) if (!result.some(r => r.stage.id === stage.id)) result.push({ stage, dayIds: [], daten: [] })
  return result
}

function enden(item: TripItem): { ab: Ende; an: Ende } | null {
  if (item.kind === 'transfer' && item.mobilityEvidence === 'user') return {
    ab: { name: item.originName, placeId: item.originPlaceId, datum: item.startsOn },
    an: { name: item.destinationName, placeId: item.destinationPlaceId, datum: item.endsOn },
  }
  // Rental pickup/drop-off is not a journey. A flight title is not an itinerary.
  if (item.kind !== 'flight') return null
  const segmente = item.routeItinerary?.legs.flatMap(leg => leg.segments)
  const first = segmente?.[0]; const last = segmente?.at(-1)
  if (!first || !last) return null
  return {
    ab: { name: first.origin.city, countryCode: first.origin.countryCode, placeId: null, datum: first.departureDate },
    an: { name: last.destination.city, countryCode: last.destination.countryCode, placeId: null, datum: last.arrivalDate },
  }
}

/** Views contain original objects, never copies that could be saved/costed twice. */
export function aufenthaltTeile(reise: Trip, stageId: string, dayId?: string | null) {
  const inventory = inventar(reise)
  const laeufe = aufenthalte(reise)
  const passend = laeufe.filter(lauf => lauf.stage.id === stageId && (!dayId || lauf.dayIds.includes(dayId)))
  const lauf = passend.length === 1 ? passend[0] : null
  const teile: Record<AufenthaltTeil, TripItem[]> = { ankommen: [], bleiben: [], unternehmen: [], weiterreisen: [] }
  const offen: TripItem[] = []
  if (!lauf) return { teile, offen, mehrdeutig: true }
  const zuordnen = (ende: Ende) => {
    const kandidaten = laeufe.filter(l => ortPasst(l.stage, ende))
    const nachDatum = ende.datum ? kandidaten.filter(l => {
      if (kalendertagUtc(ende.datum) === null) return false
      const mehrfach = laeufe.filter(a => a.stage.id === l.stage.id).length > 1
      const von = (!mehrfach && l.stage.arrivalDate) || l.daten[0]
      const bis = (!mehrfach && l.stage.departureDate) || l.daten.at(-1)
      return !!von && !!bis && ende.datum! >= von && ende.datum! <= bis
    }) : kandidaten
    return nachDatum.length === 1 ? nachDatum[0] : null
  }
  for (const item of inventory.items) {
    const zuhause = item.stageId === stageId || (!item.stageId && !!item.dayId && lauf.dayIds.includes(item.dayId))
    const inDiesemLauf = item.dayId ? lauf.dayIds.includes(item.dayId) : laeufe.filter(l => l.stage.id === stageId).length === 1
    const ende = enden(item)
    let zugeordnet = false
    if (ende) {
      if (zuordnen(ende.ab) === lauf) { teile.weiterreisen.push(item); zugeordnet = true }
      if (zuordnen(ende.an) === lauf) { teile.ankommen.push(item); zugeordnet = true }
    } else if (zuhause && inDiesemLauf) {
      if (item.kind === 'stay') { teile.bleiben.push(item); zugeordnet = true }
      if (item.kind === 'activity' || item.kind === 'note') { teile.unternehmen.push(item); zugeordnet = true }
    }
    if (zuhause && inDiesemLauf && !zugeordnet) offen.push(item)
  }
  for (const [teil, items] of Object.entries(teile)) items.sort((a, b) =>
    (teil === 'ankommen' ? a.endsOn ?? '' : a.startsOn ?? '').localeCompare(teil === 'ankommen' ? b.endsOn ?? '' : b.startsOn ?? '') || a.position - b.position || a.id.localeCompare(b.id))
  return { teile, offen, mehrdeutig: inventory.ambiguous.length > 0 }
}

export function planungsstand(item: TripItem, reise: Trip): string {
  if (leistungsstand(item) === 'vom_nutzer_markiert') return 'Selbst als gebucht markiert · extern nicht bestätigt'
  return item.dayId && reise.days.some(day => day.id === item.dayId) ? 'Eingeplant · nicht gebucht' : 'Gemerkt · noch nicht eingeplant'
}

export function unterkunftNaechte(item: TripItem): number | null {
  return item.kind === 'stay' ? naechteZwischen(item.startsOn, item.endsOn) : null
}

/** A cross-date-line flight may deliberately have no legacy arrival summary.
 * Keep the actual local itinerary dates; do not replace them with device time. */
export function abschnittsZeit(item: TripItem, ankunft: boolean) {
  if (item.kind === 'flight') {
    const segmente = item.routeItinerary?.legs.flatMap(leg => leg.segments)
    const segment = ankunft ? segmente?.at(-1) : segmente?.[0]
    if (segment) return ankunft ? { datum: segment.arrivalDate, uhrzeit: segment.arrivalTime }
      : { datum: segment.departureDate, uhrzeit: segment.departureTime }
  }
  return ankunft ? { datum: item.endsOn, uhrzeit: item.endsAt } : { datum: item.startsOn, uhrzeit: item.startsAt }
}
