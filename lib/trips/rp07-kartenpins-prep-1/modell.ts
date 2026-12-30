// RP-07 · reine Lesung eines vollständigen Reisegraphs. Kein Produktimport, keine Ablage.
import { istPosition, type Position } from '@/lib/maps/reisekarte'
import { tripMapStops } from '@/lib/maps/trip-map'
import { ortAufloesen } from '@/lib/places/aufloesen'
import { istOrtId, ortId, ORT_TYPEN, type Ort } from '@/lib/places/domain'
import { manuellBearbeitbar } from '@/lib/trips/manuelle-reisedaten'
import { reiseSchema } from '@/lib/trips/schema'
import type { Trip, TripDay, TripItem, TripSource, TripStage } from '@/types/trips'
import { gleicherStand, letzteBelege, schluessel, type Bezug } from './vertrag'

type Herkunft = 'etappe' | 'katalog' | 'einzelpunkt'
type Befund =
  | { status: 'bestaetigt'; position: Position; herkunft: Herkunft }
  | { status: 'fehlt' | 'veraltet' | 'widerspruch'; position: null; herkunft: null }

type Ziel = {
  bezug: Bezug
  titel: string
  tage: string[]
}
export type Eintrag = Ziel & Befund
type Pin = Ziel & Extract<Befund, { status: 'bestaetigt' }>
type Sicht = {
  zustand: 'PREPARED_DISABLED'
  fehler: null | 'reise' | 'belege'
  eintraege: Eintrag[]
  pins: Pin[]
}

function offen(status: 'fehlt' | 'veraltet' | 'widerspruch'): Befund {
  return { status, position: null, herkunft: null }
}

function bestaetigt(herkunft: Herkunft, p: Position): Befund {
  return { status: 'bestaetigt', herkunft, position: { lat: p.lat, lng: p.lng } }
}

function gleich(a: Position, b: Position) {
  return a.lat === b.lat && a.lng === b.lng
}

function eindeutig(zeilen: { id: string }[]) {
  return zeilen.every(z => z.id.trim() === z.id && z.id.length > 0) &&
    new Set(zeilen.map(z => z.id)).size === zeilen.length
}

function identitaetPasst(ort: Ort) {
  if (!istOrtId(ort.id) || !ORT_TYPEN.includes(ort.typ)) return false
  if (ort.typ === 'airport') {
    return ort.source === 'ourairports' && ort.iata === ort.sourceId && ort.id === 'airport:' + ort.iata
  }
  return ort.source === 'geonames' && ort.id === ortId(ort.source, ort.sourceId)
}

// Etappen ohne Place-ID dürfen ein gespeichertes manuelles Koordinatenpaar haben.
// Der Katalog darf widersprechen, ergänzt aber nie fehlende Etappenkoordinaten.
function gueltigesZiel(id: string | null) {
  return id === null || (istOrtId(id) && !id.startsWith('airport:'))
}

function etappenPosition(s: TripStage, p: Position | null, katalog: Ort | undefined): Befund {
  if (!gueltigesZiel(s.placeId)) return offen('widerspruch')
  if (!p) return offen(s.latitude === null && s.longitude === null ? 'fehlt' : 'widerspruch')
  if (katalog) {
    // Der Ortsvertrag prüft nur den per ID gefundenen Datensatz auf Widersprüche.
    const hinweis = { name: s.name, countryCode: s.countryCode, rolle: 'ziel' as const }
    if (ortAufloesen([katalog], hinweis).status !== 'eindeutig') return offen('widerspruch')
    if (p.lat !== katalog.lat || p.lng !== katalog.lon) return offen('veraltet')
  }
  return bestaetigt('etappe', p)
}

// Nur die schon gebundene Place-ID des jeweiligen Endes darf den passenden
// aufgelösten Ort lesen. Ortsnamen und die Etappe sind keine Ersatzquelle.
function endpunkt(id: string, name: string | null, ort: Ort | undefined): Befund {
  if (!istOrtId(id)) return offen('widerspruch')
  if (!ort) return offen('fehlt')
  const rolle = ort.typ === 'airport' ? 'abreise' : 'ziel'
  if (name && ortAufloesen([ort], { name, rolle }).status !== 'eindeutig') return offen('widerspruch')
  if (ort.lat === null && ort.lon === null) return offen('fehlt')
  const p = { lat: ort.lat, lng: ort.lon }
  return istPosition(p) ? bestaetigt('katalog', p) : offen('widerspruch')
}

function zugehoerigeTage(item: TripItem, tage: TripDay[]) {
  const { startsOn, endsOn, stageId, dayId } = item
  // Eine Unterkunft bleibt ein Eintrag, auch über mehrere Tage. Keine
  // Tageszuweisung allein über gleiche Ortsnamen oder ein passendes Datum.
  return tage.filter(tag => tag.id === dayId ||
    (item.kind === 'stay' && stageId && tag.stageId === stageId && tag.dayDate &&
      startsOn && endsOn && tag.dayDate >= startsOn && tag.dayDate <= endsOn))
    .map(tag => tag.id)
}

/** `orte` enthält nur bereits aufgelöste Ortsfakten. Die Belege sind eine
 * isolierte, synthetische Eingabe, keine Autorisierung oder Browser-API. */
export function kartenpins(
  reise: Trip, quelle: TripSource, belege: unknown = [], orte: readonly Ort[] = [],
): Sicht {
  const sicht: Sicht = { zustand: 'PREPARED_DISABLED', fehler: null, eintraege: [], pins: [] }
  const letzte = letzteBelege(belege)
  if (!letzte) return { ...sicht, fehler: 'belege' }
  const gelesen = reiseSchema.safeParse(reise)
  if (!gelesen.success || (quelle !== 'guest' && quelle !== 'account')) return { ...sicht, fehler: 'reise' }
  const graph = gelesen.data
  const { stages, days, ohneTag, revision } = graph
  const reiseStand = { quelle, reiseId: graph.id, revision, updatedAt: graph.updatedAt }
  const alle = [...days.flatMap(tag => tag.items), ...ohneTag]
  if (!eindeutig([graph]) || !eindeutig(stages) || !eindeutig(days) || !eindeutig(alle)) {
    return { ...sicht, fehler: 'reise' }
  }

  const katalog = new Map<string, Ort>()
  const konflikt = new Set<string>()
  for (const ort of orte) {
    if (katalog.has(ort.id) || !identitaetPasst(ort)) konflikt.add(ort.id)
    katalog.set(ort.id, ort)
  }
  const etappen = new Map(stages.map(s => [s.id, s]))
  const stops = tripMapStops(graph)
  const gesehen = new Map<string, Position>()
  for (const stop of stops) {
    const ort = etappen.get(stop.stageId)!.placeId
    if (!ort || !stop.position) continue
    const zuvor = gesehen.get(ort)
    if (zuvor && !gleich(zuvor, stop.position)) konflikt.add(ort)
    gesehen.set(ort, stop.position)
  }

  const pruefen = (b: Bezug, basis: Befund): Befund => {
    if (b.placeId && konflikt.has(b.placeId)) return offen('widerspruch')
    const stand = letzte.get(schluessel(b))
    if (!stand) return basis
    const { beleg } = stand
    if (stand.konflikt || beleg.bezug.revision > revision) return offen('widerspruch')
    if (beleg.aktion === 'entfernt') return offen('fehlt')
    if (!gleicherStand(b, beleg.bezug)) return offen('veraltet')
    if (basis.status === 'widerspruch') return basis
    if (b.art === 'stage' || b.placeId !== null) {
      // Ein abweichender oder gelöschter Originalort kann nicht über einen
      // alten Beleg oder eine zweite Koordinatenquelle reaktiviert werden.
      return basis.position && gleich(basis.position, beleg.position) ? basis : offen('veraltet')
    }
    return bestaetigt('einzelpunkt', beleg.position)
  }

  function aufnehmen(ziel: Ziel, basis: Befund) {
    const eintrag = { ...ziel, ...pruefen(ziel.bezug, basis) }
    sicht.eintraege.push(eintrag)
    if (eintrag.status === 'bestaetigt') sicht.pins.push(eintrag)
  }

  for (const stop of stops) {
    const s = etappen.get(stop.stageId)!
    const bezug: Bezug = {
      ...reiseStand, art: 'stage', id: s.id, rolle: 'ort', tagId: null,
      etappeId: s.id, etappenOrtId: s.placeId, placeId: s.placeId, rowVersion: null,
    }
    aufnehmen({ bezug, titel: stop.name, tage: stop.dayIds },
      etappenPosition(s, stop.position, s.placeId ? katalog.get(s.placeId) : undefined))
  }

  const tage = [...days].sort((a, b) => a.dayIndex - b.dayIndex)
  function punkt(item: TripItem, tag: TripDay | null) {
    const { kind, id, dayId, stageId, title } = item
    if (kind === 'flight') return
    const strecke = kind === 'transfer' || kind === 'rental_car'
    if ((strecke || kind === 'note') && !manuellBearbeitbar(item)) return
    const etappeId = stageId ?? tag?.stageId ?? null
    const etappenOrtId = etappeId ? etappen.get(etappeId)!.placeId : null
    const unklar = dayId !== (tag?.id ?? null) || (tag && stageId && tag.stageId !== stageId) ||
      !gueltigesZiel(etappenOrtId)
    const gemeinsam = {
      ...reiseStand, art: kind, id, tagId: dayId, etappeId, etappenOrtId,
      rowVersion: item.rowVersion ?? null,
    }
    const tageIds = zugehoerigeTage(item, tage)
    if (!strecke) {
      aufnehmen({ bezug: { ...gemeinsam, rolle: 'ort', placeId: null }, titel: title, tage: tageIds },
        offen(unklar ? 'widerspruch' : 'fehlt'))
      return
    }
    for (const rolle of ['start', 'ziel'] as const) {
      const placeId = rolle === 'start' ? item.originPlaceId : item.destinationPlaceId
      const name = rolle === 'start' ? item.originName : item.destinationName
      const titel = (rolle === 'start' ? 'Start' : 'Ziel') + ' · ' + (name || title)
      aufnehmen({ bezug: { ...gemeinsam, rolle, placeId }, titel, tage: tageIds },
        unklar ? offen('widerspruch') : placeId !== null ? endpunkt(placeId, name, katalog.get(placeId)) : offen('fehlt'))
    }
  }

  for (const tag of tage) for (const item of tag.items) punkt(item, tag)
  for (const item of ohneTag) punkt(item, null)
  return sicht
}
