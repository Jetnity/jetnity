import { istKommerziell } from '@/lib/reiseaenderung/geschuetzt'
import { autofahrtBestandsschutzPruefen, istEigeneAutofahrt } from '@/lib/trips/eigene-autofahrt'
import { zeitzonenBestandsschutzPruefen, type PlanpunktMitEndpunktzeitzonen } from '@/lib/trips/endpunkt-zeitzonen'
import { manuellBearbeitbar } from '@/lib/trips/manuelle-reisedaten'
import { preisnachweisBestandsschutzPruefen, type PlanpunktMitPreisnachweis } from '@/lib/trips/preiszeitpunkt-herkunft'
import { reiseSchema } from '@/lib/trips/schema'
import { lokalePlanzeit, tagesTimelineAbleiten } from '@/lib/trips/trip-timeline-core-1'
import type { PlanpunktMitNutzerpreis } from '@/lib/trips/unterkunft-nutzerpreis'
import { weitereNutzerpreisBestandsschutzPruefen } from '@/lib/trips/weitere-nutzerpreise'
import type { Trip, TripDay, TripItem } from '@/types/trips'

/** Nur die Position im selben Tag ist veränderbar. Uhrzeiten sind keine Sortierwerte zum Überschreiben. */
function fest(p: PlanpunktMitEndpunktzeitzonen & PlanpunktMitNutzerpreis & PlanpunktMitPreisnachweis, tag: TripDay) {
  if (p.bookingStatus === 'booked') return 'Als gebucht markiert'
  if (p.kind === 'flight' || p.routeItinerary) return 'Flug'
  if (istKommerziell(p) || !manuellBearbeitbar(p) || istEigeneAutofahrt(p.mobilityMode)
    || p.bookingStatus !== 'unconfirmed' || p.bookingSource != null || p.bookingConfirmedAt != null
    || p.userStayPrice || p.priceCurrency != null || p.priceOrigin != null || p.priceAsOf != null) {
    return 'Geschützte Angaben'
  }
  if (p.departureTimeZone != null || p.arrivalTimeZone != null) return 'Zeitzone hinterlegt'
  if (p.stageId && p.stageId !== tag.stageId) return 'Andere Etappe'
  if ((p.endsOn && !p.startsOn) || [p.startsOn, p.endsOn].some(d => d !== null && d !== tag.dayDate)) return 'Anderer Zeitraum'
  if ((p.startsAt !== null && !lokalePlanzeit(p.startsAt)) ||
    (p.endsAt !== null && (!p.startsAt || !lokalePlanzeit(p.endsAt) || p.endsAt <= p.startsAt))) return 'Zeitangaben prüfen'
  return null
}

function eindeutig(eintraege: readonly { id: string }[]) {
  return new Set(eintraege.map(e => e.id)).size === eintraege.length
}

export type Platz = {
  punkt: TripItem
  zeit: string | null
  grund: string | null
  /** Indizes der freien Plätze mit demselben Zeitschlüssel in der Tagesansicht. */
  plaetze: readonly number[]
}

function timeline(tag: TripDay) {
  return tagesTimelineAbleiten(tag.items).flatMap(gruppe => gruppe.punkte)
}

export function tagesordnung(reise: Trip, tagId: string) {
  // Das Leseschema darf Altbestände ergänzen. Für einen Schreibentwurf
  // müssen die relevanten Originalwerte bereits im Graphen stehen.
  if (!reiseSchema.safeParse(reise).success || !Number.isInteger(reise.revision) || reise.revision >= 1_000_000_000
    || !Array.isArray(reise.days) || !Array.isArray(reise.stages) || !Array.isArray(reise.ohneTag)
    || !reise.days.every(t => Array.isArray(t.items))) return null
  const tag = reise.days.find(t => t.id === tagId)
  if (!tag || !eindeutig(reise.days) || !eindeutig(reise.stages)
    || !eindeutig([...reise.days.flatMap(t => t.items), ...reise.ohneTag])
    || reise.days.some(t => t.items.some(p => p.dayId !== t.id)) || reise.ohneTag.some(p => p.dayId !== null)
    || tag.items.some(p => !Number.isInteger(p.position) || !p.kind)) return null

  const zeilen = timeline(tag)
  const gruppen = new Map<string | null, number[]>()
  const reihen: Platz[] = zeilen.map(({ punkt, zeit }, index) => {
    const gleicherPlatz = (nachbar: number) => zeilen[nachbar]?.zeit === zeit && zeilen[nachbar]?.punkt.position === punkt.position
    const grund = fest(punkt, tag) ?? (gleicherPlatz(index - 1) || gleicherPlatz(index + 1) ? 'Platz nicht eindeutig' : null)
    if (grund) return { punkt, zeit, grund, plaetze: [] }
    const plaetze = gruppen.get(zeit) ?? []
    plaetze.push(index)
    gruppen.set(zeit, plaetze)
    return { punkt, zeit, grund, plaetze }
  })
  for (const reihe of reihen) {
    if (reihe.plaetze.length === 1) reihe.grund = reihe.zeit ? 'Feste Uhrzeit' : 'Kein weiterer freier Platz'
  }
  return { tag, reihen, ids: reihen.map(r => r.punkt.id) }
}

export type Tagesordnung = NonNullable<ReturnType<typeof tagesordnung>>

/** Einfügen statt Tauschen. Feste Plätze dazwischen werden übersprungen. */
export function einordnen(plan: Tagesordnung, ids: readonly string[], von: number, nach: number): readonly string[] {
  const reihe = plan.reihen[von]
  if (!reihe || reihe.grund || von === nach || !reihe.plaetze.includes(nach)) return ids
  const frei = reihe.plaetze.map(i => ids[i]!)
  frei.splice(reihe.plaetze.indexOf(von), 1)
  frei.splice(reihe.plaetze.indexOf(nach), 0, ids[von]!)
  const neu = [...ids]
  reihe.plaetze.forEach((i, n) => { neu[i] = frei[n]! })
  return neu
}

/** Vertrauensgrenze. Nur eine vollständige Permutation bekannter IDs, nie Felder vom Client. */
export function neuOrdnen(reise: Trip, tagId: string, ids: readonly string[]): Trip | null {
  const plan = tagesordnung(reise, tagId)
  if (!plan || !Array.isArray(ids) || ids.length !== plan.ids.length || new Set(ids).size !== ids.length) return null
  const quelle = new Map(plan.reihen.map(r => [r.punkt.id, r]))
  const ersatz = new Map<string, TripItem>()
  for (const [index, id] of ids.entries()) {
    const von = quelle.get(id)
    const ziel = plan.reihen[index]!
    if (!von) return null
    if (von === ziel) continue
    if (von.grund || ziel.grund || von.zeit !== ziel.zeit) return null
    ersatz.set(ziel.punkt.id, { ...von.punkt, position: ziel.punkt.position })
  }
  if (!ersatz.size) return null

  // Die Speicherreihenfolge kann von der lokalen Zeitachse abweichen. Jeder
  // ursprüngliche Arrayplatz behält seine Positionsnummer, auch bei Lücken.
  const tag = { ...plan.tag, items: plan.tag.items.map(p => ersatz.get(p.id) ?? p) }
  if (timeline(tag).some(({ punkt }, i) => punkt.id !== ids[i])) return null
  const nachher = { ...reise, days: reise.days.map(t => t === plan.tag ? tag : t) }
  zeitzonenBestandsschutzPruefen(reise, nachher)
  autofahrtBestandsschutzPruefen(reise, nachher)
  preisnachweisBestandsschutzPruefen(reise, nachher)
  weitereNutzerpreisBestandsschutzPruefen(reise, nachher)
  return nachher
}
