// lib/trips/reiseplan.ts
//
// Lesbare Zeilen für den Reiseplan: Strecken zwischen den Aufenthalten, Einträge
// eines Tages, Überschneidungen am Eintrag und das Verschieben auf einen anderen Tag.
//
// Reine Darstellung über den vorhandenen Ableitungen. Was offen, gebucht oder
// überschnitten ist, entscheiden weiterhin `mobilitaetsAbdeckung`, `leistungsstand`
// und `tripZeitpruefung`.

import { dauerLesbar } from '@/lib/flights/zeit'
import { MOBILITY_MODE_BEZEICHNUNG } from '@/lib/mobility/domain'
import { TRANSMISSION_BEZEICHNUNG, VEHICLE_CLASS_BEZEICHNUNG } from '@/lib/rental-cars/domain'
import { mobilitaetsAbdeckung, type BewegungsArt, type Bewegungskante } from '@/lib/mobility/kanten'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { routeFactsFuerPunkt } from '@/lib/route/ableitung'
import { routeKompaktOhneCode } from '@/lib/route/anzeige'
import { abschnittsZeit } from '@/lib/trips/aufenthalt'
import { ART_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import { datumKurz, datumMitWochentag, etappenZeitraumAnzeigen, kalendertagNummer, tagKurz } from '@/lib/trips/datum-anzeige'
import { istEigeneAutofahrt } from '@/lib/trips/eigene-autofahrt'
import { dauerFuerPunkt } from '@/lib/trips/endpunkt-zeitzonen'
import { manuellBearbeitbar, reisedatenLesen } from '@/lib/trips/manuelle-reisedaten'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { naechteHalboffen } from '@/lib/trips/naechte-abdeckung'
import { ortKurz } from '@/lib/trips/reisetitel'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import { datumVerschieben } from '@/lib/trips/tage'
import { lokalePlanzeit } from '@/lib/trips/trip-timeline-core-1'
import { manuellerInhaltSchema, type PlanAenderung } from '@/lib/trips/trip-plan-integrated/manual'
import type { Zeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import type { RouteZeile } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import type { Trip, TripDay, TripItem, TripStage } from '@/types/trips'

export type StreckenStand = 'eingetragen' | 'offen' | 'unklar'

export type PlanStrecke = {
  kante: Bewegungskante
  art: BewegungsArt
  von: string
  nach: string
  datum: string | null
  /** Der Eintrag zu dieser Strecke, sonst der einzige Flug an ihrem Datum. */
  eintrag: TripItem | null
  /** `true`, wenn der Eintrag diese Strecke selbst nennt. Nur dann steht sein Verkehrsmittel da. */
  belegt: boolean
  stand: StreckenStand
  /** Bei «unklar»: Flüge und Verbindungen um dieses Datum, die gemeint sein könnten. */
  kandidaten: TripItem[]
}

function endeName(reise: Trip, name: string, placeId: string | null): string {
  const etappe = reise.stages.find((kandidat) => kandidat.name === name && (!placeId || !kandidat.placeId || kandidat.placeId === placeId))
  return etappe ? gespeicherteEtappeAnzeigen(etappe) : ortKurz(name, placeId)
}

/** Ohne Datum kann ein Eintrag zu jeder Strecke gehören. Ein Tag Abstand deckt Nachtfahrten ab. */
function liegtNahe(punkt: TripItem, datum: string | null): boolean {
  const ziel = kalendertagNummer(datum)
  const termine = [punkt.startsOn, punkt.endsOn].map(kalendertagNummer).filter((nummer) => nummer !== null)
  return ziel === null || termine.length === 0 || termine.some((nummer) => Math.abs(nummer - ziel) <= 1)
}

function selberOrt(name: string | null | undefined, placeId: string | null | undefined, zielName: string, zielPlaceId: string | null): boolean {
  if (placeId && zielPlaceId) return placeId === zielPlaceId
  const klein = (wert: string | null | undefined) => wert?.trim().toLocaleLowerCase('de-CH') ?? ''
  return klein(name) !== '' && klein(name) === klein(zielName)
}

/** Eine Verbindung mit genau diesem Start und Ziel, etwa eine Nachtfähre mit Abfahrt am Vortag. */
function nenntStrecke(punkt: TripItem, kante: Bewegungskante): boolean {
  return punkt.kind === 'transfer' && liegtNahe(punkt, kante.date)
    && selberOrt(punkt.originName, punkt.originPlaceId, kante.originName, kante.originPlaceId)
    && selberOrt(punkt.destinationName, punkt.destinationPlaceId, kante.destinationName, kante.destinationPlaceId)
}

/**
 * Strecken in Reisereihenfolge. Ein Flug ohne gespeicherte Route belegt keine Strecke,
 * steht aber als Eintrag an ihrem Datum da, statt dass dort «offen» behauptet wird.
 */
export function planStrecken(reise: Trip, ohneTag: readonly TripItem[] = reise.ohneTag): PlanStrecke[] {
  const { kanten } = mobilitaetsAbdeckung(reise, ohneTag)
  const verkehr = [...reise.days.flatMap((tag) => tag.items), ...(ohneTag.length > 0 ? ohneTag : reise.ohneTag)]
    .filter((punkt) => punkt.kind === 'flight' || punkt.kind === 'transfer')
  const belege = new Map(kanten.map((kante) => {
    const genannt = verkehr.filter((punkt) => nenntStrecke(punkt, kante))
    return [kante.id, kante.mobilityItem ?? kante.flightItem ?? (genannt.length === 1 ? genannt[0]! : null)] as const
  }))
  const zugeordnet = new Set([...belege.values()].map((eintrag) => eintrag?.id))
  const frei = verkehr.filter((punkt) => !zugeordnet.has(punkt.id))
  return kanten.map((kante) => {
    const beleg = belege.get(kante.id) ?? null
    const kandidaten = beleg || kante.status !== 'unknown' ? [] : frei.filter((punkt) => liegtNahe(punkt, kante.date))
    const amDatum = kante.date && kanten.filter((andere) => andere.date === kante.date).length === 1
      ? kandidaten.filter((punkt) => punkt.kind === 'flight' && [punkt.startsOn, punkt.endsOn].includes(kante.date)) : []
    const eintrag = beleg ?? (amDatum.length === 1 ? amDatum[0]! : null)
    return {
      kante,
      art: kante.art,
      von: endeName(reise, kante.originName, kante.originPlaceId),
      nach: endeName(reise, kante.destinationName, kante.destinationPlaceId),
      datum: kante.date,
      eintrag,
      belegt: beleg !== null,
      stand: eintrag ? 'eingetragen' : kandidaten.length > 0 ? 'unklar' : 'offen',
      kandidaten: eintrag ? [] : kandidaten,
    }
  })
}

const STRECKE_OFFEN: Record<BewegungsArt, string> = { outbound: 'Hinreise', connection: 'Weiterreise', return: 'Rückreise' }

/** «Bahn nach Cartagena», ohne belegten Eintrag «Weiterreise nach Cartagena». Nie ein geratenes Verkehrsmittel. */
export function streckenTitel({ art, nach, eintrag, belegt }: Pick<PlanStrecke, 'art' | 'nach' | 'eintrag' | 'belegt'>): string {
  const mittel = belegt && eintrag && (eintrag.kind === 'flight' || eintrag.mobilityMode) ? eintragArt(eintrag) : STRECKE_OFFEN[art]
  return `${mittel} nach ${nach}`
}

/** Die Strecken direkt vor und nach einem Aufenthalt, in der Reihenfolge der Route. */
export function streckenUmAufenthalt(
  route: readonly RouteZeile[],
  strecken: readonly PlanStrecke[],
  stageId: string,
  tagId: string | null,
): { hin: PlanStrecke | null; weiter: PlanStrecke | null } {
  const stelle = route.findIndex((zeile) => zeile.art === 'lauf' && zeile.stageId === stageId && (tagId === null || zeile.tagIds.includes(tagId)))
  if (stelle < 0) return { hin: null, weiter: null }
  const lesen = (zeile: RouteZeile | undefined, rand: BewegungsArt) => {
    if (!zeile) return strecken.find((strecke) => strecke.art === rand) ?? null
    if (zeile.art !== 'kante' || zeile.mehrdeutig) return null
    return strecken.find((strecke) => strecke.kante.id === zeile.kanteId) ?? null
  }
  return { hin: lesen(route[stelle - 1], 'outbound'), weiter: lesen(route[stelle + 1], 'return') }
}

export type Tagesgruppe = { schluessel: string; name: string | null; tage: TripDay[] }

/** Reisetage für eine Auswahlliste, gebündelt nach Aufenthalt. */
export function tageNachAufenthalt(reise: Trip): Tagesgruppe[] {
  const chronologie = chronologischeLaeufe(reise)
  if (!chronologie.gueltig) return [{ schluessel: 'alle', name: null, tage: reise.days }]
  return chronologie.laeufe.map((lauf) => ({
    schluessel: lauf.schluessel,
    name: lauf.lesart === 'ziel' ? gespeicherteEtappeAnzeigen(lauf) : 'Ohne Ziel',
    tage: lauf.tage,
  }))
}

/** «Tag 3 · Mo, 8. Feb.» */
export function tagText(tag: Pick<TripDay, 'dayIndex' | 'dayDate'>): string {
  return [`Tag ${tag.dayIndex}`, tagKurz(tag.dayDate)].filter(Boolean).join(' · ')
}

/** Der einzige Reisetag mit diesem Datum. Zwei Treffer oder keiner ergeben keinen Tag. */
function tagAm(reise: Trip, datum: string | null): TripDay | null {
  const treffer = datum ? reise.days.filter((tag) => tag.dayDate === datum) : []
  return treffer.length === 1 ? treffer[0]! : null
}

/** Vorbelegung für «Verbindung eintragen» an einer offenen Strecke. Nur bekannte Angaben. */
export function streckeVorgabe(reise: Trip, strecke: PlanStrecke, ersatzTagId?: string): EintragVorgabe | null {
  const tagId = tagAm(reise, strecke.datum)?.id ?? ersatzTagId
  if (!tagId) return null
  const { kante } = strecke
  return {
    kind: strecke.art === 'connection' ? 'transfer' : 'flight',
    tagId,
    titel: `${strecke.von} → ${strecke.nach}`,
    von: { name: kante.originName, placeId: kante.originPlaceId },
    nach: { name: kante.destinationName, placeId: kante.destinationPlaceId },
  }
}

/** «6. – 12. Feb. · 6 Nächte». Bei einem zweiten Besuch zählen nur die Tage dieses Aufenthalts. */
export function aufenthaltText(etappe: TripStage | undefined, tage: readonly TripDay[], mehrfach = false): string {
  const ankunft = mehrfach ? null : etappe?.arrivalDate ?? null
  const abreise = mehrfach ? null : etappe?.departureDate ?? null
  const zeitraum = etappenZeitraumAnzeigen(tage[0]?.dayDate ?? ankunft, abreise ?? tage.at(-1)?.dayDate)
  if (!zeitraum) return tage.length > 0 ? tageText(tage.length) : 'Dauer noch offen'
  const naechte = ankunft && abreise ? naechteHalboffen(ankunft, abreise).length : 0
  return naechte > 0 ? `${zeitraum} · ${naechteText(naechte)}` : `${zeitraum} · ${tageText(tage.length)}`
}

export function tageText(anzahl: number): string {
  return `${anzahl} ${anzahl === 1 ? 'Tag' : 'Tage'}`
}

function naechteText(anzahl: number): string {
  return `${anzahl} ${anzahl === 1 ? 'Nacht' : 'Nächte'}`
}

export function eintraegeText(anzahl: number): string {
  return `${anzahl} ${anzahl === 1 ? 'Eintrag' : 'Einträge'}`
}

/** Bahn, Bus oder Fähre, wo die Person es angegeben hat; sonst die Art des Eintrags. */
export function eintragArt(punkt: Pick<TripItem, 'kind' | 'mobilityMode'>): string {
  if (punkt.kind !== 'transfer') return ART_BEZEICHNUNG[punkt.kind]
  // Bestand kann das vorbereitete «Eigenes Auto» tragen, das der Typ noch nicht nennt.
  const modus = punkt.mobilityMode as keyof typeof MOBILITY_MODE_BEZEICHNUNG | null
  return modus ? MOBILITY_MODE_BEZEICHNUNG[modus] ?? 'Verbindung' : 'Verbindung'
}

function uhrzeitMitTag(uhrzeit: string | null, datum: string | null, bezug: string | null): string | null {
  const zeit = lokalePlanzeit(uhrzeit)
  const anderesDatum = datum && datum !== bezug ? datumKurz(datum) : null
  return [anderesDatum, zeit].filter(Boolean).join(', ') || null
}

/**
 * Was unter dem Titel eines Eintrags steht: Art, Strecke oder Zeitraum, Ende.
 * Fehlende Angaben fehlen einfach; nichts wird ergänzt.
 */
export function eintragZeile(punkt: TripItem, tagesdatum: string | null, mitArt = true): string {
  const beginn = punkt.startsOn ?? tagesdatum
  const teile: (string | null)[] = [mitArt ? eintragArt(punkt) : null]
  if (punkt.kind === 'flight') {
    teile.push(routeKompaktOhneCode(routeFactsFuerPunkt(punkt)) || null)
  } else if (punkt.originName || punkt.destinationName) {
    teile.push([punkt.originName ?? 'Start offen', punkt.destinationName ?? 'Ziel offen'].map((ort) => ortKurz(ort, null)).join(' → '))
  }
  if (punkt.kind === 'stay') {
    const naechte = punkt.startsOn && punkt.endsOn ? naechteHalboffen(punkt.startsOn, punkt.endsOn).length : 0
    teile.push(naechte > 0 ? etappenZeitraumAnzeigen(punkt.startsOn, punkt.endsOn) : null, naechte > 0 ? naechteText(naechte) : null)
  } else {
    const ende = uhrzeitMitTag(punkt.endsAt, punkt.endsOn, beginn)
    const wort = punkt.kind === 'flight' || punkt.kind === 'transfer' ? 'Ankunft' : punkt.kind === 'rental_car' ? 'Rückgabe' : 'bis'
    teile.push(ende ? `${wort} ${ende}` : null)
  }
  // Ein Termin, der nicht am angezeigten Tag liegt, steht mit seinem Datum da.
  if (punkt.kind !== 'stay' && punkt.startsOn && tagesdatum && punkt.startsOn !== tagesdatum) teile.push(`gespeichert für ${datumKurz(punkt.startsOn)}`)
  return teile.filter(Boolean).join(' · ')
}

export type Eintragsfakt = { name: string; wert: string }

/** Die Angaben eines Eintrags für sein Detail. Was nicht gespeichert ist, erscheint nicht. */
export function eintragFakten(punkt: TripItem, tag: TripDay | null): Eintragsfakt[] {
  const termin = (datum: string | null, uhrzeit: string | null) => [datumMitWochentag(datum), lokalePlanzeit(uhrzeit)].filter(Boolean).join(', ')
  const ort = (name: string | null | undefined) => name ? ortKurz(name, null) : null
  const beginn = punkt.startsOn ?? tag?.dayDate ?? null
  const fakten: [string, string | null | undefined][] = []
  if (punkt.kind === 'activity' || punkt.kind === 'note') {
    const bis = punkt.endsOn && punkt.endsOn !== beginn ? termin(punkt.endsOn, punkt.endsAt) : lokalePlanzeit(punkt.endsAt)
    fakten.push(['Wann', [termin(beginn, punkt.startsAt), bis].filter(Boolean).join(' – ')])
  } else if (punkt.kind === 'stay') {
    const naechte = punkt.startsOn && punkt.endsOn ? naechteHalboffen(punkt.startsOn, punkt.endsOn).length : 0
    fakten.push(['Check-in', termin(punkt.startsOn, punkt.startsAt)], ['Check-out', termin(punkt.endsOn, punkt.endsAt)], ['Dauer', naechte > 0 ? naechteText(naechte) : null])
  } else if (punkt.kind === 'rental_car') {
    const klasse = punkt.vehicleClass ? VEHICLE_CLASS_BEZEICHNUNG[punkt.vehicleClass] : null
    fakten.push(
      ['Abholung', [termin(punkt.startsOn, punkt.startsAt), ort(punkt.originName)].filter(Boolean).join(' · ')],
      ['Rückgabe', [termin(punkt.endsOn, punkt.endsAt), ort(punkt.destinationName)].filter(Boolean).join(' · ')],
      ['Vermieter', punkt.rentalSupplier],
      ['Fahrzeug', [klasse, punkt.transmission ? TRANSMISSION_BEZEICHNUNG[punkt.transmission] : null].filter(Boolean).join(' · ')],
    )
  } else {
    const ab = punkt.kind === 'flight' ? abschnittsZeit(punkt, false) : { datum: beginn, uhrzeit: punkt.startsAt }
    const an = punkt.kind === 'flight' ? abschnittsZeit(punkt, true) : { datum: punkt.endsOn, uhrzeit: punkt.endsAt }
    const dauer = dauerFuerPunkt(punkt)
    fakten.push(
      ['Strecke', punkt.originName || punkt.destinationName ? `${ort(punkt.originName) ?? 'Start offen'} → ${ort(punkt.destinationName) ?? 'Ziel offen'}` : null],
      [punkt.kind === 'flight' ? 'Abflug' : 'Abfahrt', termin(ab.datum ?? beginn, ab.uhrzeit)],
      ['Ankunft', termin(an.datum, an.uhrzeit)],
      ['Reisedauer', dauer.art === 'bestimmt' ? dauerLesbar(dauer.minuten) : null],
      ['Verbindung', punkt.connectionRef],
      ['Umstiege', punkt.mobilityChanges == null ? null : punkt.mobilityChanges === 0 ? 'Direkt' : String(punkt.mobilityChanges)],
    )
  }
  // Der Tag steht nur da, wenn er nicht schon aus dem Datum hervorgeht.
  if (!tag) fakten.push(['Tag im Plan', 'Noch ohne Tag'])
  else if (!beginn || (punkt.startsOn && tag.dayDate && punkt.startsOn !== tag.dayDate)) fakten.push(['Tag im Plan', tagText(tag)])
  return fakten.flatMap(([name, wert]) => wert ? [{ name, wert }] : [])
}

export type Ueberschneidung = { andereId: string; titel: string; sicher: boolean; minuten: number | null }

function minuten(uhrzeit: string | null): number | null {
  const zeit = lokalePlanzeit(uhrzeit)
  return zeit === null ? null : Number(zeit.slice(0, 2)) * 60 + Number(zeit.slice(3))
}

/** Beginn und Ende einer Aktivität am selben Kalendertag, sonst `null`. */
function aktivitaetZeitraum(punkt: TripItem, tag: TripDay): [number, number] | null {
  const beginn = minuten(punkt.startsAt)
  const ende = minuten(punkt.endsAt)
  const amTag = (datum: string | null) => datum === null || datum === tag.dayDate
  if (punkt.kind !== 'activity' || beginn === null || ende === null || ende <= beginn) return null
  return amTag(punkt.startsOn) && amTag(punkt.endsOn) ? [beginn, ende] : null
}

/**
 * Überschneidungen je Eintrag. Verbindungen und Flüge kommen aus der bestehenden
 * Zeitprüfung, die nur bei gleichem belegtem Zeitbezug urteilt. Zwei Aktivitäten am
 * selben Tag und Ort teilen dieselbe Ortszeit; dort genügen deine eigenen Uhrzeiten.
 */
export function ueberschneidungenJeEintrag(pruefung: Zeitpruefung, punkte: readonly TripItem[], tage: readonly TripDay[] = []): ReadonlyMap<string, Ueberschneidung[]> {
  const titel = new Map(punkte.map((punkt) => [punkt.id, punkt.title.trim() || ART_BEZEICHNUNG[punkt.kind]]))
  const ergebnis = new Map<string, Ueberschneidung[]>()
  const merken = (eigene: string, andere: string, sicher: boolean, dauer: number | null) => {
    const liste = ergebnis.get(eigene) ?? []
    if (!titel.has(andere) || liste.some((eintrag) => eintrag.andereId === andere)) return
    ergebnis.set(eigene, [...liste, { andereId: andere, titel: titel.get(andere)!, sicher, minuten: dauer }])
  }
  for (const paar of pruefung.pairs) {
    const [a, b] = paar.itemIds
    if (a === b || paar.reasons.includes('date_mismatch')) continue
    const sicher = paar.state === 'proven_conflict'
    if (!sicher && !(paar.state === 'possible_conflict' && paar.comparisonBasis === 'civil_only')) continue
    merken(a, b, sicher, sicher ? paar.overlapMinutes : null)
    merken(b, a, sicher, sicher ? paar.overlapMinutes : null)
  }
  for (const tag of tage) {
    const zeiten = tag.items.flatMap((punkt) => {
      const zeitraum = aktivitaetZeitraum(punkt, tag)
      return zeitraum ? [{ id: punkt.id, ort: punkt.stageId ?? tag.stageId, von: zeitraum[0], bis: zeitraum[1] }] : []
    })
    zeiten.forEach((a, stelle) => zeiten.slice(stelle + 1).forEach((b) => {
      const dauer = Math.min(a.bis, b.bis) - Math.max(a.von, b.von)
      if (dauer <= 0 || a.id === b.id || a.ort !== b.ort) return
      merken(a.id, b.id, true, dauer)
      merken(b.id, a.id, true, dauer)
    }))
  }
  return ergebnis
}

export function ueberschneidungText({ titel, sicher, minuten }: Ueberschneidung): string {
  if (!sicher) return `Könnte sich mit «${titel}» überschneiden`
  return `Überschneidet sich ${minuten ? `um ${minuten} Min. ` : ''}mit «${titel}»`
}

/**
 * Verschiebt einen Eintrag auf einen anderen Reisetag.
 *
 * Eigene Einträge nehmen ihr Datum mit, solange es zum bisherigen Tag passt; Dauer und
 * Uhrzeit bleiben. Gebuchte Einträge und solche mit Anbieterangaben wechseln nur den
 * Platz im Plan, ihre Angaben schützt `punktAendern`.
 */
export function verschiebeAenderung(punkt: TripItem, von: TripDay | null, nach: TripDay): PlanAenderung {
  const bisher = kalendertagNummer(von?.dayDate)
  const neu = kalendertagNummer(nach.dayDate)
  const datumFolgt = punkt.startsOn !== null && punkt.startsOn === von?.dayDate && bisher !== null && neu !== null
  if (punkt.kind === 'flight' || !datumFolgt || !manuellBearbeitbar(punkt) || istEigeneAutofahrt(punkt.mobilityMode)) {
    return { art: 'platzierung', dayId: nach.id }
  }
  const inhalt = manuellerInhaltSchema.safeParse({
    kind: punkt.kind,
    title: punkt.title,
    note: punkt.note,
    startsOn: nach.dayDate,
    startsAt: punkt.startsAt,
    endsOn: datumVerschieben(punkt.endsOn, neu - bisher),
    endsAt: punkt.endsAt,
    ...(punkt.kind === 'transfer' || punkt.kind === 'rental_car' ? { reisedaten: reisedatenLesen(punkt) } : {}),
  })
  // Alte Einträge mit unvollständigen Zeiten bleiben verschiebbar, ohne dass etwas umgedeutet wird.
  return inhalt.success ? { art: 'inhalt', dayId: nach.id, inhalt: inhalt.data } : { art: 'platzierung', dayId: nach.id }
}

/** Der eine Eintrag, der seit `bekannt` dazugekommen ist. */
export function neuerEintrag(reise: Trip, bekannt: ReadonlySet<string>): TripItem | null {
  const neu = [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag].filter((punkt) => !bekannt.has(punkt.id))
  return neu.length === 1 ? neu[0]! : null
}

export function alleEintragIds(reise: Trip): ReadonlySet<string> {
  return new Set([...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag].map((punkt) => punkt.id))
}
