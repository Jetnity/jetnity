import type { Trip, TripItem, TripStage } from '@/types/trips'
import { inventar } from '@/lib/trips/trip-plan-integrated/day'
import { leistungsstand } from '@/lib/trips/angebot-buchung-anzeige'
import { naechteZwischen } from '@/lib/hotels/quartier-kontext'
import { kalendertagUtc } from '@/lib/trips/tage'
import { segmenteInBewiesenerReihenfolge } from '@/lib/route/chronologie'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'

export type AufenthaltTeil = 'ankommen' | 'bleiben' | 'unternehmen' | 'weiterreisen'
type Ende = { name: string | null; placeId: string | null; countryCode?: string | null; airportCode?: string | null; datum: string | null }
type Ortszeit = { datum: string | null; uhrzeit: string | null }
export type AufenthaltEintrag = {
  item: TripItem
  zeit: Ortszeit
  flugteil?: number
  verbindung?: string
  hinweis?: string
  /** Ort und Tag passen nicht zusammen, oder die Reihenfolge der Flüge ist unklar. */
  widerspruch?: boolean
}

function name(value: string | null) { return value?.normalize('NFC').trim().toLocaleLowerCase('de-CH') ?? '' }
function ortPasst(stage: TripStage, ende: Ende) {
  if (ende.countryCode && stage.countryCode && ende.countryCode !== stage.countryCode) return false
  if (ende.placeId && stage.placeId) return ende.placeId === stage.placeId
  return !!name(ende.name) && name(ende.name) === name(stage.name)
}

/** Contiguous stays, including repeated visits to the same stored stage. No new IDs are persisted. */
export function aufenthalte(reise: Trip) {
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

export function aufenthaltsAbschnitte(item: TripItem): { ab: Ende | null; an: Ende | null; flugteil?: number; verbindung?: string; hinweis?: string }[] {
  if (item.kind === 'transfer' && item.mobilityEvidence === 'user') return [{
    ab: { name: item.originName, placeId: item.originPlaceId, datum: item.startsOn },
    an: { name: item.destinationName, placeId: item.destinationPlaceId, datum: item.endsOn },
  }]
  // Rental pickup/drop-off is not a journey. A flight title is not an itinerary.
  if (item.kind !== 'flight') return []
  // A leg's endpoints describe a visit; intermediate connections are not stays.
  // Never join an outbound leg to the return leg across the destination stay.
  return item.routeItinerary?.legs.map((leg, flugteil) => {
    const segmente = segmenteInBewiesenerReihenfolge(leg.segments)
    const first = segmente?.[0]; const last = segmente?.at(-1)
    if (!first || !last) return { ab: null, an: null, flugteil,
      hinweis: `Die Reihenfolge der Flüge in Teil ${flugteil + 1} ist nicht eindeutig.` }
    return {
      ab: { name: first.origin.city, airportCode: first.origin.airportCode, countryCode: first.origin.countryCode, placeId: null, datum: first.departureDate },
      an: { name: last.destination.city, airportCode: last.destination.airportCode, countryCode: last.destination.countryCode, placeId: null, datum: last.arrivalDate },
      flugteil,
      verbindung: `Flugteil ${flugteil + 1}: ${first.origin.city ?? first.origin.airportCode ?? 'Start offen'} → ${last.destination.city ?? last.destination.airportCode ?? 'Ziel offen'}`,
    }
  }) ?? []
}

export function zielaufenthalt(laeufe: ReturnType<typeof aufenthalte>, ende: Ende) {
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

/** View-only context references the original item. It never creates a stored/costed copy. */
export function aufenthaltTeile(reise: Trip, stageId: string, dayId?: string | null) {
  const inventory = inventar(reise)
  const laeufe = aufenthalte(reise)
  const passend = laeufe.filter(lauf => lauf.stage.id === stageId && (!dayId || lauf.dayIds.includes(dayId)))
  const lauf = passend.length === 1 ? passend[0] : null
  const teile: Record<AufenthaltTeil, AufenthaltEintrag[]> = { ankommen: [], bleiben: [], unternehmen: [], weiterreisen: [] }
  const offen: AufenthaltEintrag[] = []
  if (!lauf) return { teile, offen, mehrdeutig: true }
  for (const item of inventory.items) {
    const tag = reise.days.find(day => day.id === item.dayId)
    const ortWiderspruch = !!item.stageId && !!item.dayId && tag?.stageId !== item.stageId
    const amTag = !!item.dayId && lauf.dayIds.includes(item.dayId)
    const zuhause = item.stageId === stageId || (!item.stageId && !!item.dayId && lauf.dayIds.includes(item.dayId))
    const inDiesemLauf = item.dayId ? lauf.dayIds.includes(item.dayId) : laeufe.filter(l => l.stage.id === stageId).length === 1
    const wege = aufenthaltsAbschnitte(item)
    let zugeordnet = false
    for (const weg of wege) {
      const ansicht = { item, flugteil: weg.flugteil, verbindung: weg.verbindung }
      if (!weg.ab || !weg.an) {
        if ((zuhause && inDiesemLauf) || (ortWiderspruch && (zuhause || amTag))) {
          offen.push({ ...ansicht, zeit: { datum: null, uhrzeit: null }, hinweis: weg.hinweis, widerspruch: true })
          zugeordnet = true
        }
        continue
      }
      if (zielaufenthalt(laeufe, weg.ab) === lauf) { teile.weiterreisen.push({ ...ansicht, zeit: abschnittsZeit(item, false, weg.flugteil) }); zugeordnet = true }
      if (zielaufenthalt(laeufe, weg.an) === lauf) { teile.ankommen.push({ ...ansicht, zeit: abschnittsZeit(item, true, weg.flugteil) }); zugeordnet = true }
    }
    if (!wege.length && zuhause && inDiesemLauf) {
      const ansicht = { item, zeit: abschnittsZeit(item, false) }
      if (item.kind === 'stay') { teile.bleiben.push(ansicht); zugeordnet = true }
      if (item.kind === 'activity' || item.kind === 'note') { teile.unternehmen.push(ansicht); zugeordnet = true }
    }
    // Moving only the day is permitted and deliberately preserves stage/place facts.
    // Keep a conflicting placement visible at both the stored place and its new day.
    if (!zugeordnet && ((zuhause && inDiesemLauf) || (ortWiderspruch && (zuhause || amTag)))) {
      const etappe = reise.stages.find(stage => stage.id === item.stageId)
      const tagesEtappe = reise.stages.find(stage => stage.id === tag?.stageId)
      const ort = etappe ? `Gehört zu ${gespeicherteEtappeAnzeigen(etappe)}` : 'Der Ort ist nicht mehr in der Reise'
      const lage = !tag ? 'der Tag ist nicht mehr in der Reise.' : tagesEtappe ? `liegt aber an einem Tag in ${gespeicherteEtappeAnzeigen(tagesEtappe)}.` : 'liegt aber an einem Tag ohne Ziel.'
      offen.push({ item, zeit: abschnittsZeit(item, false), ...(ortWiderspruch ? { hinweis: `${ort}, ${lage}`, widerspruch: true } : {}) })
    }
  }
  for (const items of [...Object.values(teile), offen]) items.sort((a, b) =>
    (a.zeit.datum ?? '\uffff').localeCompare(b.zeit.datum ?? '\uffff')
    || (a.zeit.uhrzeit ?? '\uffff').localeCompare(b.zeit.uhrzeit ?? '\uffff')
    || a.item.position - b.item.position || a.item.id.localeCompare(b.item.id) || (a.flugteil ?? 0) - (b.flugteil ?? 0))
  return { teile, offen, mehrdeutig: inventory.ambiguous.length > 0 }
}

export function planungsstand(item: TripItem, reise: Trip): string {
  if (leistungsstand(item) === 'vom_nutzer_markiert') return 'Von dir als gebucht markiert'
  return item.dayId && reise.days.some((day) => day.id === item.dayId) ? 'Eingeplant · noch nicht gebucht' : 'Gemerkt · noch nicht eingeplant'
}

export function unterkunftNaechte(item: TripItem): number | null {
  return item.kind === 'stay' ? naechteZwischen(item.startsOn, item.endsOn) : null
}

/** A cross-date-line flight may deliberately have no legacy arrival summary.
 * Keep the actual local itinerary dates; do not replace them with device time. */
export function abschnittsZeit(item: TripItem, ankunft: boolean, flugteil?: number): Ortszeit {
  if (item.kind === 'flight') {
    const leg = flugteil === undefined ? (ankunft ? item.routeItinerary?.legs.at(-1) : item.routeItinerary?.legs[0]) : item.routeItinerary?.legs[flugteil]
    const segmente = leg ? segmenteInBewiesenerReihenfolge(leg.segments) : null
    const segment = ankunft ? segmente?.at(-1) : segmente?.[0]
    if (segment) return ankunft ? { datum: segment.arrivalDate, uhrzeit: segment.arrivalTime }
      : { datum: segment.departureDate, uhrzeit: segment.departureTime }
    if (leg) return { datum: null, uhrzeit: null }
  }
  return ankunft ? { datum: item.endsOn, uhrzeit: item.endsAt } : { datum: item.startsOn, uhrzeit: item.startsAt }
}
