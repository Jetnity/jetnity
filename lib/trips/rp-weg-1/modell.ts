// RP-WEG-P1 – isoliertes, rein lesendes Weg-Verbinder-Modell.
//
// Liest ausschliesslich den bestehenden Reisegraphen über
// `chronologischeLaeufe()`, `etappenAgenda()` und `planStrecken()`.
// Ein Weg-Kandidat ist keine bestätigte Route, keine Buchung und keine
// Verkehrsmittelentscheidung. Es entstehen keine Routen, Distanzen oder Zeiten.
//
// Das Modell schreibt den Graphen nicht, kopiert keine Planpunkte und
// erfindet keine Ersatzidentitäten.

import { routeFactsFuerPunkt } from '@/lib/route/ableitung'
import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { planStrecken, type PlanStrecke, type StreckenStand } from '@/lib/trips/reiseplan'
import { lokalePlanzeit } from '@/lib/trips/trip-timeline-core-1'
import type { Trip, TripDay, TripItem, TripItemBookingStatus, TripStage } from '@/types/trips'

import { RP_WEG_1_ZUSTAND } from '@/lib/trips/rp-weg-1/zustand'

export const AGENDA_VORSCHAU_GRENZE =
  'etappenAgenda liefert höchstens drei Vorschauzeilen. Bei mehr als drei Einträgen bleibt der vollständige Wegverlauf offen. Es entsteht kein eigener Ersatzsortierer.'

export type OrtQuelle =
  | 'item.originPlaceId'
  | 'item.destinationPlaceId'
  | 'stage.placeId'
  | 'trip.originPlaceId'
  | 'name'
  | 'fehlt'

export type OrtLesart = {
  name: string | null
  placeId: string | null
  quelle: OrtQuelle
}

export type Ortsstand = 'moeglich' | 'ort_fehlt' | 'mehrdeutig' | 'unklar' | 'gleicher_ort'

export type Zeitstand =
  | 'gesichert'
  | 'chronologie_ungueltig'
  | 'zeit_ungeklaert'
  | 'reihenfolge_offen'
  | 'ohne_tagesbezug'

export type WegKandidat = {
  id: string
  art: 'tagesstopp' | 'aufenthalt'
  tagId: string | null
  vonEintragId: string | null
  nachEintragId: string | null
  vonEtappeId: string | null
  nachEtappeId: string | null
  vonPlaceId: string | null
  nachPlaceId: string | null
  kanteId: string | null
  kantenreferenzGueltig: boolean
  von: OrtLesart
  nach: OrtLesart
  ortsstand: Ortsstand
  zuordnungStand: StreckenStand | null
  /** `PlanStrecke.belegt`. Eine nur datumsbezogene Zuordnung bleibt `false`. */
  belegt: boolean | null
  /**
   * Abgeleitete Zuordnung. Nur wahr, wenn die Kantenreferenz gültig und die
   * Quelle belegt ist. Ungültige Referenzen behaupten keine belegte Zuordnung.
   */
  zuordnungBelegt: boolean | null
  buchungStatus: TripItemBookingStatus | null
  originalEintragId: string | null
  zeitstand: Zeitstand
  zeitlichGesichert: boolean
  dauerMinuten: null
  distanzMeter: null
  hinweis: string
}

export type TagesWeg = {
  tagId: string
  dayIndex: number
  leer: boolean
  agendaAnzahl: number
  vorschauEintragIds: string[]
  agendaLabels: string[]
  datumUngueltig: boolean
  reihenfolgeQuelle: 'etappenAgenda.vorschau'
  reihenfolgeVollstaendig: boolean
  wegverlaufOffen: boolean
  architekturgrenze: string | null
  kandidaten: WegKandidat[]
}

export type WegModell =
  | {
      zustand: typeof RP_WEG_1_ZUSTAND
      reiseId: string
      chronologieGueltig: true
      tage: TagesWeg[]
      aufenthalte: WegKandidat[]
      originalEintragIds: string[]
    }
  | {
      zustand: typeof RP_WEG_1_ZUSTAND
      reiseId: string
      chronologieGueltig: false
      grund: 'tageskennung' | 'tagesindex'
      tage: []
      aufenthalte: WegKandidat[]
      originalEintragIds: string[]
    }

type AgendaTag = ReturnType<typeof etappenAgenda>[number]
type AgendaEintrag = AgendaTag['vorschau'][number]

function allePunkte(reise: Trip): TripItem[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
}

function leerOrt(): OrtLesart {
  return { name: null, placeId: null, quelle: 'fehlt' }
}

function ortAus(
  name: string | null | undefined,
  placeId: string | null | undefined,
  quelle: OrtQuelle,
): OrtLesart {
  const sauber = name?.trim() || null
  if (placeId) return { name: sauber, placeId, quelle }
  if (sauber) return { name: sauber, placeId: null, quelle: 'name' }
  return leerOrt()
}

function nameSchluessel(name: string | null): string {
  return name?.trim().toLocaleLowerCase('de-CH') ?? ''
}

function istMobilitaet(punkt: TripItem): boolean {
  return punkt.kind === 'transfer' || punkt.kind === 'flight' || punkt.kind === 'rental_car'
}

/** Startort. Kein Ersatz durch das Ziel. */
export function startOrt(punkt: TripItem): OrtLesart {
  if (!istMobilitaet(punkt)) return leerOrt()
  return ortAus(punkt.originName, punkt.originPlaceId, punkt.originPlaceId ? 'item.originPlaceId' : 'name')
}

/** Zielort. Kein Ersatz durch den Start. */
export function zielOrt(punkt: TripItem): OrtLesart {
  if (!istMobilitaet(punkt)) return leerOrt()
  return ortAus(
    punkt.destinationName,
    punkt.destinationPlaceId,
    punkt.destinationPlaceId ? 'item.destinationPlaceId' : 'name',
  )
}

function gleichnamigOhneEindeutigeId(reise: Trip, name: string | null): boolean {
  const schluessel = nameSchluessel(name)
  if (!schluessel) return false
  const stages = reise.stages.filter((stage) => nameSchluessel(stage.name) === schluessel)
  if (stages.length > 1 && stages.some((stage) => !stage.placeId)) return true
  if (nameSchluessel(reise.origin) === schluessel && !reise.originPlaceId && stages.length > 0) return true
  return false
}

function ortsurteil(reise: Trip, von: OrtLesart, nach: OrtLesart): { ortsstand: Ortsstand; hinweis: string } {
  if (von.quelle === 'fehlt' || nach.quelle === 'fehlt') {
    return {
      ortsstand: 'ort_fehlt',
      hinweis: 'Mindestens ein richtungsbezogener Endpunkt fehlt. Es wird kein anderer Endpunkt eingesetzt.',
    }
  }
  if (gleichnamigOhneEindeutigeId(reise, von.name) || gleichnamigOhneEindeutigeId(reise, nach.name)) {
    return {
      ortsstand: 'mehrdeutig',
      hinweis: 'Gleichnamige Orte ohne eindeutige Place-ID bleiben ungeklärt.',
    }
  }
  if (von.placeId && nach.placeId) {
    if (von.placeId === nach.placeId) {
      return {
        ortsstand: 'gleicher_ort',
        hinweis: 'Beide Enden nennen dieselbe Place-ID. Ein Weg dazwischen ist nicht belegt.',
      }
    }
    return {
      ortsstand: 'moeglich',
      hinweis: 'Zwei verschiedene belegte Place-IDs können einen möglichen Weg-Kandidaten begründen. Das ist keine Route.',
    }
  }
  if (von.name && nach.name && nameSchluessel(von.name) === nameSchluessel(nach.name) && (!von.placeId || !nach.placeId)) {
    return {
      ortsstand: 'mehrdeutig',
      hinweis: 'Gleicher Name ohne beidseitige Place-ID bleibt unbelegt.',
    }
  }
  return {
    ortsstand: 'unklar',
    hinweis: 'Ohne Place-ID bleibt die Zuordnung unklar. Namen allein belegen keinen Ort.',
  }
}

function eindeutigeEtappe(reise: Trip, stageId: string | null): TripStage | null {
  if (!stageId) return null
  const treffer = reise.stages.filter((stage) => stage.id === stageId)
  return treffer.length === 1 ? treffer[0]! : null
}

function isoTag(wert: string | null | undefined): string | null {
  return wert && /^\d{4}-\d{2}-\d{2}$/.test(wert) ? wert : null
}

function strukturierteSegmente(punkt: TripItem) {
  if (punkt.kind !== 'flight' || !punkt.routeItinerary) return null
  const facts = routeFactsFuerPunkt(punkt)
  if (facts.quelle !== 'flight_itinerary' || facts.segments.length === 0) return null
  return facts.segments
}

/** Belegte Startzeit. Eine reine Endzeit ist keine Startzeit. */
function startzeit(punkt: TripItem): { tag: string | null; uhrzeit: string | null } {
  if (punkt.kind === 'flight' && punkt.routeItinerary) {
    const segmente = strukturierteSegmente(punkt)
    if (!segmente) return { tag: null, uhrzeit: null }
    const erstes = segmente[0]!
    return { tag: isoTag(erstes.departureDate), uhrzeit: lokalePlanzeit(erstes.departureTime) }
  }
  return { tag: isoTag(punkt.startsOn), uhrzeit: lokalePlanzeit(punkt.startsAt) }
}

/** Belegte Endzeit des vorhergehenden Eintrags. Eine Startzeit ersetzt sie nicht. */
function endzeit(punkt: TripItem): { tag: string | null; uhrzeit: string | null } {
  if (punkt.kind === 'flight' && punkt.routeItinerary) {
    const segmente = strukturierteSegmente(punkt)
    if (!segmente) return { tag: null, uhrzeit: null }
    const letztes = segmente[segmente.length - 1]!
    return { tag: isoTag(letztes.arrivalDate), uhrzeit: lokalePlanzeit(letztes.arrivalTime) }
  }
  return { tag: isoTag(punkt.endsOn), uhrzeit: lokalePlanzeit(punkt.endsAt) }
}

function zeitFuerPaar(
  chronologieGueltig: boolean,
  links: AgendaEintrag,
  rechts: AgendaEintrag,
  tagesdatum: string | null,
  datumUngueltig: boolean,
): Zeitstand {
  if (!chronologieGueltig) return 'chronologie_ungueltig'
  if (datumUngueltig || !tagesdatum) return 'zeit_ungeklaert'
  if (links.label === 'Zeit prüfen' || rechts.label === 'Zeit prüfen') return 'zeit_ungeklaert'

  const ende = endzeit(links.punkt)
  const start = startzeit(rechts.punkt)
  // Fehlende Endpunktdaten werden nicht durch das Tagesdatum ersetzt.
  if (!ende.tag || !start.tag) return 'zeit_ungeklaert'
  if (!ende.uhrzeit || !start.uhrzeit) return 'zeit_ungeklaert'
  if (ende.tag > start.tag) return 'zeit_ungeklaert'
  if (ende.tag === start.tag && ende.uhrzeit > start.uhrzeit) return 'zeit_ungeklaert'
  // Lokale Uhrzeiten haben keinen Zeitzonen- oder Clock-Kontext.
  // P1 vergibt deshalb keine positive zeitliche Freigabe.
  return 'zeit_ungeklaert'
}

type Ortsreferenz = 'bestaetigt' | 'offen' | 'widerspruch'

/**
 * Place-IDs entscheiden. Einseitig fehlende oder widersprüchliche IDs werden
 * nicht durch Namensgleichheit bestätigt. Beidseitig fehlende IDs bleiben offen.
 */
function ortsreferenz(
  placeId: string | null | undefined,
  zielPlaceId: string | null | undefined,
): Ortsreferenz {
  if (placeId && zielPlaceId) return placeId === zielPlaceId ? 'bestaetigt' : 'widerspruch'
  if (placeId || zielPlaceId) return 'widerspruch'
  return 'offen'
}

function endpunkteOhneWiderspruch(links: Ortsreferenz, rechts: Ortsreferenz): boolean {
  return links !== 'widerspruch' && rechts !== 'widerspruch'
}

function kanteGegenKanon(
  reise: Trip,
  strecke: PlanStrecke,
): {
  vonEtappeId: string | null
  nachEtappeId: string | null
  gueltig: boolean
} {
  const kante = strecke.kante
  if (kante.art === 'outbound') {
    const treffer = reise.stages.filter((stage) => kante.id === `outbound:${stage.id}`)
    if (treffer.length !== 1) return { vonEtappeId: null, nachEtappeId: null, gueltig: false }
    const stage = treffer[0]!
    const originStand = ortsreferenz(reise.originPlaceId, kante.originPlaceId)
    const zielStand = ortsreferenz(stage.placeId, kante.destinationPlaceId)
    const gueltig = endpunkteOhneWiderspruch(originStand, zielStand)
    return {
      vonEtappeId: null,
      nachEtappeId: gueltig ? stage.id : null,
      gueltig,
    }
  }
  if (kante.art === 'return') {
    const treffer = reise.stages.filter((stage) => kante.id === `return:${stage.id}`)
    if (treffer.length !== 1) return { vonEtappeId: null, nachEtappeId: null, gueltig: false }
    const stage = treffer[0]!
    const startStand = ortsreferenz(stage.placeId, kante.originPlaceId)
    const zielStand = ortsreferenz(reise.originPlaceId, kante.destinationPlaceId)
    const gueltig = endpunkteOhneWiderspruch(startStand, zielStand)
    return {
      vonEtappeId: gueltig ? stage.id : null,
      nachEtappeId: null,
      gueltig,
    }
  }
  if (kante.art === 'connection') {
    const paare: Array<{ von: TripStage; nach: TripStage }> = []
    for (const von of reise.stages) {
      for (const nach of reise.stages) {
        if (kante.id === `connection:${von.id}:${nach.id}`) paare.push({ von, nach })
      }
    }
    if (paare.length !== 1) return { vonEtappeId: null, nachEtappeId: null, gueltig: false }
    const { von, nach } = paare[0]!
    if (!eindeutigeEtappe(reise, von.id) || !eindeutigeEtappe(reise, nach.id)) {
      return { vonEtappeId: null, nachEtappeId: null, gueltig: false }
    }
    const startStand = ortsreferenz(von.placeId, kante.originPlaceId)
    const zielStand = ortsreferenz(nach.placeId, kante.destinationPlaceId)
    const gueltig = endpunkteOhneWiderspruch(startStand, zielStand)
    return {
      vonEtappeId: gueltig ? von.id : null,
      nachEtappeId: gueltig ? nach.id : null,
      gueltig,
    }
  }
  return { vonEtappeId: null, nachEtappeId: null, gueltig: false }
}

function leererKandidat(
  teil: Pick<
    WegKandidat,
    | 'id'
    | 'art'
    | 'tagId'
    | 'vonEintragId'
    | 'nachEintragId'
    | 'vonEtappeId'
    | 'nachEtappeId'
    | 'von'
    | 'nach'
    | 'ortsstand'
    | 'zeitstand'
    | 'hinweis'
  > &
    Partial<
      Pick<
        WegKandidat,
        | 'kanteId'
        | 'kantenreferenzGueltig'
        | 'zuordnungStand'
        | 'belegt'
        | 'zuordnungBelegt'
        | 'buchungStatus'
        | 'originalEintragId'
      >
    >,
): WegKandidat {
  return {
    vonPlaceId: teil.von.placeId,
    nachPlaceId: teil.nach.placeId,
    kanteId: null,
    kantenreferenzGueltig: false,
    zuordnungStand: null,
    belegt: null,
    zuordnungBelegt: null,
    buchungStatus: null,
    originalEintragId: null,
    zeitlichGesichert: false,
    dauerMinuten: null,
    distanzMeter: null,
    ...teil,
  }
}

function tageskandidaten(
  reise: Trip,
  tagId: string,
  eintraege: readonly AgendaEintrag[],
  tagesdatum: string | null,
  datumUngueltig: boolean,
): WegKandidat[] {
  const kandidaten: WegKandidat[] = []
  for (let index = 0; index < eintraege.length - 1; index += 1) {
    const links = eintraege[index]!
    const rechts = eintraege[index + 1]!
    const von = zielOrt(links.punkt)
    const nach = startOrt(rechts.punkt)
    const urteil = ortsurteil(reise, von, nach)
    const zeitstand = zeitFuerPaar(true, links, rechts, tagesdatum, datumUngueltig)
    const vonEtappe = eindeutigeEtappe(reise, links.punkt.stageId)
    const nachEtappe = eindeutigeEtappe(reise, rechts.punkt.stageId)
    kandidaten.push(leererKandidat({
      id: `tag:${tagId}:${links.punkt.id}->${rechts.punkt.id}`,
      art: 'tagesstopp',
      tagId,
      vonEintragId: links.punkt.id,
      nachEintragId: rechts.punkt.id,
      vonEtappeId: vonEtappe?.id ?? null,
      nachEtappeId: nachEtappe?.id ?? null,
      von,
      nach,
      ortsstand: urteil.ortsstand,
      zeitstand,
      hinweis: urteil.hinweis,
    }))
  }
  return kandidaten
}

function tagesweg(
  reise: Trip,
  tag: TripDay,
  agendaTag: AgendaTag,
): TagesWeg {
  const vollstaendig = agendaTag.anzahl <= 3 && agendaTag.vorschau.length === agendaTag.anzahl
  const folge = agendaTag.vorschau
  return {
    tagId: tag.id,
    dayIndex: tag.dayIndex,
    leer: agendaTag.anzahl === 0,
    agendaAnzahl: agendaTag.anzahl,
    vorschauEintragIds: folge.map((eintrag) => eintrag.punkt.id),
    agendaLabels: folge.map((eintrag) => eintrag.label),
    datumUngueltig: agendaTag.datumUngueltig,
    reihenfolgeQuelle: 'etappenAgenda.vorschau',
    reihenfolgeVollstaendig: vollstaendig,
    wegverlaufOffen: !vollstaendig,
    architekturgrenze: vollstaendig ? null : AGENDA_VORSCHAU_GRENZE,
    kandidaten: !vollstaendig || agendaTag.anzahl < 2
      ? []
      : tageskandidaten(reise, tag.id, folge, agendaTag.iso, agendaTag.datumUngueltig),
  }
}

function aufenthaltskandidaten(reise: Trip, chronologieGueltig: boolean): WegKandidat[] {
  const vorhanden = planStrecken(reise).map((strecke) => {
    const referenz = kanteGegenKanon(reise, strecke)
    const von = ortAus(
      strecke.kante.originName,
      strecke.kante.originPlaceId,
      strecke.kante.originPlaceId
        ? (strecke.art === 'outbound' ? 'trip.originPlaceId' : 'stage.placeId')
        : 'name',
    )
    const nach = ortAus(
      strecke.kante.destinationName,
      strecke.kante.destinationPlaceId,
      strecke.kante.destinationPlaceId
        ? (strecke.art === 'return' ? 'trip.originPlaceId' : 'stage.placeId')
        : 'name',
    )
    const urteil = ortsurteil(reise, von, nach)
    const original = strecke.eintrag
    const zeitstand: Zeitstand = !chronologieGueltig
      ? 'chronologie_ungueltig'
      : strecke.datum
        ? 'ohne_tagesbezug'
        : 'zeit_ungeklaert'

    let hinweis = urteil.hinweis
    if (!referenz.gueltig) {
      hinweis = 'Die Kantenkennung oder ein Ortsendpunkt widerspricht den kanonischen Etappen. Die Referenz bleibt unklar.'
    } else if (strecke.belegt) {
      hinweis = `${urteil.hinweis} Die vorhandene Strecke ist belegt. Buchung, Ortsidentität und Zuordnungsbeleg bleiben getrennt.`
    } else if (strecke.eintrag) {
      hinweis = `${urteil.hinweis} Ein Eintrag ist nur datumsbezogen zugeordnet und belegt die Strecke nicht.`
    } else if (strecke.stand === 'offen' || strecke.stand === 'unklar') {
      hinweis = `${urteil.hinweis} Die vorhandene Strecke bleibt ${strecke.stand}.`
    }

    return leererKandidat({
      id: `aufenthalt:${strecke.kante.id}`,
      art: 'aufenthalt',
      tagId: null,
      vonEintragId: original?.id ?? null,
      nachEintragId: original?.id ?? null,
      vonEtappeId: referenz.vonEtappeId,
      nachEtappeId: referenz.nachEtappeId,
      kanteId: strecke.kante.id,
      kantenreferenzGueltig: referenz.gueltig,
      von,
      nach,
      ortsstand: referenz.gueltig ? urteil.ortsstand : 'unklar',
      zuordnungStand: strecke.stand,
      belegt: strecke.belegt,
      zuordnungBelegt: referenz.gueltig ? strecke.belegt : false,
      buchungStatus: original?.bookingStatus ?? null,
      originalEintragId: original?.id ?? null,
      zeitstand,
      hinweis,
    })
  })

  return [...vorhanden, ...gleichnamigeAufenthaltsluecken(reise, chronologieGueltig)]
}

function gleichnamigeAufenthaltsluecken(reise: Trip, chronologieGueltig: boolean): WegKandidat[] {
  const etappen = [...reise.stages].sort((links, rechts) => links.position - rechts.position || links.id.localeCompare(rechts.id))
  const luecken: WegKandidat[] = []
  for (let index = 1; index < etappen.length; index += 1) {
    const von = etappen[index - 1]!
    const nach = etappen[index]!
    if (!eindeutigeEtappe(reise, von.id) || !eindeutigeEtappe(reise, nach.id)) continue
    if (nameSchluessel(von.name) === '' || nameSchluessel(von.name) !== nameSchluessel(nach.name)) continue
    if (von.placeId && nach.placeId) continue
    luecken.push(leererKandidat({
      id: `aufenthalt:gleichnamig:${von.id}:${nach.id}`,
      art: 'aufenthalt',
      tagId: null,
      vonEintragId: null,
      nachEintragId: null,
      vonEtappeId: von.id,
      nachEtappeId: nach.id,
      von: ortAus(von.name, von.placeId, von.placeId ? 'stage.placeId' : 'name'),
      nach: ortAus(nach.name, nach.placeId, nach.placeId ? 'stage.placeId' : 'name'),
      ortsstand: 'mehrdeutig',
      zeitstand: chronologieGueltig ? 'ohne_tagesbezug' : 'chronologie_ungueltig',
      hinweis: 'Zwei gleichnamige Aufenthalte ohne unterscheidbare Place-IDs. Die bestehende Kantenbildung kann die Strecke überspringen. Es gibt keine unbelegte Zuordnung.',
    }))
  }
  return luecken
}

function kanonischeTage(chronologie: Extract<ReturnType<typeof chronologischeLaeufe>, { gueltig: true }>): TripDay[] {
  return chronologie.laeufe.flatMap((lauf) => lauf.tage)
}

/**
 * Liest mögliche Weg-Kandidaten aus dem bestehenden Reisegraphen.
 * Ungültige Chronologie bleibt sichtbar und erzeugt keine zeitlich gesicherte Verbindung.
 */
export function wegKandidatenLesen(reise: Trip): WegModell {
  const vorher = JSON.stringify(reise)
  const chronologie = chronologischeLaeufe(reise)
  const originalEintragIds = allePunkte(reise).map((punkt) => punkt.id)

  if (!chronologie.gueltig) {
    const modell: WegModell = {
      zustand: RP_WEG_1_ZUSTAND,
      reiseId: reise.id,
      chronologieGueltig: false,
      grund: chronologie.grund,
      tage: [],
      aufenthalte: aufenthaltskandidaten(reise, false),
      originalEintragIds,
    }
    if (JSON.stringify(reise) !== vorher) {
      throw new Error('Das Weg-Modell hat den Reisegraphen verändert.')
    }
    return modell
  }

  const agendaNachId = new Map(etappenAgenda(reise.days).map((eintrag) => [eintrag.id, eintrag]))
  const tage: TagesWeg[] = []
  for (const kanonisch of kanonischeTage(chronologie)) {
    const agendaTag = agendaNachId.get(kanonisch.id)
    if (!agendaTag) {
      tage.push({
        tagId: kanonisch.id,
        dayIndex: kanonisch.dayIndex,
        leer: kanonisch.items.length === 0,
        agendaAnzahl: kanonisch.items.length,
        vorschauEintragIds: [],
        agendaLabels: [],
        datumUngueltig: false,
        reihenfolgeQuelle: 'etappenAgenda.vorschau',
        reihenfolgeVollstaendig: false,
        wegverlaufOffen: true,
        architekturgrenze: 'Der kanonische Chronologietag hat keine Agenda-Entsprechung.',
        kandidaten: [],
      })
      continue
    }
    tage.push(tagesweg(reise, kanonisch, agendaTag))
  }

  const modell: WegModell = {
    zustand: RP_WEG_1_ZUSTAND,
    reiseId: reise.id,
    chronologieGueltig: true,
    tage,
    aufenthalte: aufenthaltskandidaten(reise, true),
    originalEintragIds,
  }
  if (JSON.stringify(reise) !== vorher) {
    throw new Error('Das Weg-Modell hat den Reisegraphen verändert.')
  }
  return modell
}
