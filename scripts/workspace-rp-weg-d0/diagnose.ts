// RP-WEG-D0 – lesende Diagnose über den bestehenden Reisegraphen.
//
// Wiederverwendet Chronologie, etappenAgenda, Strecken und Kartenprojektion.
// Erfindet keine Position, keine Wegezeit, keine zweite Tagesreihenfolge
// und keine zweite Eintragskopie. Schreibt den Graphen nicht.

import { mobilitaetsAbdeckung } from '@/lib/mobility/kanten'
import { reiseKarteninhalt } from '@/lib/maps/reisekarte'
import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import { dauerFuerPunkt } from '@/lib/trips/endpunkt-zeitzonen'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { planStrecken } from '@/lib/trips/reiseplan'
import type { Trip, TripDay, TripItem } from '@/types/trips'

import {
  allePunkte,
  RP_WEG_D0_ZUSTAND,
  type KandidatStand,
  type OrtLesart,
  type ReiseDiagnose,
  type TagesDiagnose,
  type WegKandidat,
} from './typen'

export const AGENDA_VORSCHAU_GRENZE =
  'etappenAgenda liefert höchstens drei Vorschauzeilen. Die vollständige Tagesreihenfolge ist über den öffentlichen Vertrag nicht eindeutig verfügbar.'

function leerOrt(): OrtLesart {
  return { name: null, placeId: null, quelle: 'fehlt', latitude: null, longitude: null }
}

function ortAus(
  name: string | null | undefined,
  placeId: string | null | undefined,
  quelle: OrtLesart['quelle'],
): OrtLesart {
  const sauber = name?.trim() || null
  if (placeId) return { name: sauber, placeId, quelle, latitude: null, longitude: null }
  if (sauber) return { name: sauber, placeId: null, quelle: 'name', latitude: null, longitude: null }
  return leerOrt()
}

function nameSchluessel(name: string | null): string {
  return name?.trim().toLocaleLowerCase('de-CH') ?? ''
}

/** Abfahrts- bzw. Startort. Kein Ersatz durch das Ziel. */
export function startOrt(punkt: TripItem): OrtLesart {
  if (punkt.kind === 'transfer' || punkt.kind === 'flight' || punkt.kind === 'rental_car') {
    return ortAus(punkt.originName, punkt.originPlaceId, punkt.originPlaceId ? 'item.originPlaceId' : 'name')
  }
  return leerOrt()
}

/** Ankunfts- bzw. Zielort. Kein Ersatz durch den Start. */
export function zielOrt(punkt: TripItem): OrtLesart {
  if (punkt.kind === 'transfer' || punkt.kind === 'flight' || punkt.kind === 'rental_car') {
    return ortAus(
      punkt.destinationName,
      punkt.destinationPlaceId,
      punkt.destinationPlaceId ? 'item.destinationPlaceId' : 'name',
    )
  }
  return leerOrt()
}

function gleichnamigOhneId(reise: Trip, name: string | null): boolean {
  const schluessel = nameSchluessel(name)
  if (!schluessel) return false
  const stages = reise.stages.filter((stage) => nameSchluessel(stage.name) === schluessel)
  if (stages.length > 1 && stages.some((stage) => !stage.placeId)) return true
  if (nameSchluessel(reise.origin) === schluessel && !reise.originPlaceId && stages.length > 0) return true
  return false
}

function standFuerPaar(reise: Trip, von: OrtLesart, nach: OrtLesart): { stand: KandidatStand; hinweis: string } {
  if (von.quelle === 'fehlt' || nach.quelle === 'fehlt') {
    return { stand: 'ort_fehlt', hinweis: 'Mindestens ein richtungsbezogener Endpunkt fehlt. Es wird kein anderer Endpunkt eingesetzt.' }
  }
  if (gleichnamigOhneId(reise, von.name) || gleichnamigOhneId(reise, nach.name)) {
    return { stand: 'mehrdeutig', hinweis: 'Gleichnamige Orte ohne Place-ID werden nicht zugeordnet.' }
  }
  if (von.placeId && nach.placeId) {
    if (von.placeId === nach.placeId) {
      return { stand: 'offen', hinweis: 'Beide Enden nennen denselben Ort. Ein Weg dazwischen ist nicht belegt.' }
    }
    return { stand: 'eindeutig', hinweis: 'Beide Enden tragen verschiedene Place-IDs. Das ist ein Verbindungskandidat, keine Route.' }
  }
  if (von.name && nach.name && nameSchluessel(von.name) === nameSchluessel(nach.name) && (!von.placeId || !nach.placeId)) {
    return { stand: 'mehrdeutig', hinweis: 'Gleicher Name ohne beidseitige Place-ID bleibt unbelegt.' }
  }
  return { stand: 'unklar', hinweis: 'Ohne Place-ID bleibt die Zuordnung unklar. Namen allein belegen keinen Ort.' }
}

function leererKandidat(
  teil: Pick<WegKandidat, 'id' | 'art' | 'tagId' | 'vonStoppId' | 'nachStoppId' | 'von' | 'nach' | 'stand' | 'hinweis'> &
    Partial<Pick<WegKandidat, 'vonEtappeId' | 'nachEtappeId' | 'kanteId' | 'originalEintragId'>>,
): WegKandidat {
  return {
    vonEtappeId: null,
    nachEtappeId: null,
    kanteId: null,
    originalEintragId: null,
    dauerMinuten: null,
    ...teil,
  }
}

function tageskandidaten(reise: Trip, tagId: string, items: readonly TripItem[]): WegKandidat[] {
  const kandidaten: WegKandidat[] = []
  for (let index = 0; index < items.length - 1; index += 1) {
    const links = items[index]!
    const rechts = items[index + 1]!
    const von = zielOrt(links)
    const nach = startOrt(rechts)
    const urteil = standFuerPaar(reise, von, nach)
    kandidaten.push(leererKandidat({
      id: `tag:${tagId}:${links.id}->${rechts.id}`,
      art: 'tagesstopp',
      tagId,
      vonStoppId: links.id,
      nachStoppId: rechts.id,
      vonEtappeId: links.stageId,
      nachEtappeId: rechts.stageId,
      von,
      nach,
      stand: urteil.stand,
      hinweis: urteil.hinweis,
    }))
  }
  return kandidaten
}

function kantenStoppIds(kanteId: string): { vonStoppId: string; nachStoppId: string; vonEtappeId: string | null; nachEtappeId: string | null } | null {
  if (kanteId.startsWith('outbound:')) {
    const nach = kanteId.slice('outbound:'.length)
    return nach ? { vonStoppId: 'trip-origin', nachStoppId: nach, vonEtappeId: null, nachEtappeId: nach } : null
  }
  if (kanteId.startsWith('return:')) {
    const von = kanteId.slice('return:'.length)
    return von ? { vonStoppId: von, nachStoppId: 'trip-origin', vonEtappeId: von, nachEtappeId: null } : null
  }
  if (kanteId.startsWith('connection:')) {
    const rest = kanteId.slice('connection:'.length)
    const trenner = rest.indexOf(':')
    if (trenner < 1 || trenner === rest.length - 1) return null
    const von = rest.slice(0, trenner)
    const nach = rest.slice(trenner + 1)
    return { vonStoppId: von, nachStoppId: nach, vonEtappeId: von, nachEtappeId: nach }
  }
  return null
}

function eindeutigeEtappeNachId(reise: Trip, stageId: string | null): string | null {
  if (!stageId) return null
  return reise.stages.filter((stage) => stage.id === stageId).length === 1 ? stageId : null
}

function gleichnamigeAufenthaltsluecken(reise: Trip): WegKandidat[] {
  const etappen = [...reise.stages].sort((links, rechts) => links.position - rechts.position || links.id.localeCompare(rechts.id))
  const luecken: WegKandidat[] = []
  for (let index = 1; index < etappen.length; index += 1) {
    const von = etappen[index - 1]!
    const nach = etappen[index]!
    if (nameSchluessel(von.name) === '' || nameSchluessel(von.name) !== nameSchluessel(nach.name)) continue
    if (von.placeId && nach.placeId && von.placeId !== nach.placeId) continue
    if (von.placeId && nach.placeId && von.placeId === nach.placeId) continue
    luecken.push(leererKandidat({
      id: `aufenthalt:gleichnamig:${von.id}:${nach.id}`,
      art: 'aufenthalt',
      tagId: null,
      vonStoppId: von.id,
      nachStoppId: nach.id,
      vonEtappeId: von.id,
      nachEtappeId: nach.id,
      von: ortAus(von.name, von.placeId, von.placeId ? 'stage.placeId' : 'name'),
      nach: ortAus(nach.name, nach.placeId, nach.placeId ? 'stage.placeId' : 'name'),
      stand: 'mehrdeutig',
      hinweis: 'Zwei gleichnamige Aufenthalte ohne unterscheidbare Place-IDs. Die bestehende Kantenbildung kann die Strecke überspringen. Es gibt keine unbelegte Zuordnung.',
    }))
  }
  return luecken
}

function aufenthaltskandidaten(reise: Trip): WegKandidat[] {
  const vorhanden = planStrecken(reise).map((strecke) => {
    const ids = kantenStoppIds(strecke.kante.id)
    const vonEtappeId = eindeutigeEtappeNachId(reise, ids?.vonEtappeId ?? null)
    const nachEtappeId = eindeutigeEtappeNachId(reise, ids?.nachEtappeId ?? null)
    const von = ortAus(
      strecke.kante.originName,
      strecke.kante.originPlaceId,
      strecke.kante.originPlaceId ? (vonEtappeId ? 'stage.placeId' : 'trip.originPlaceId') : 'name',
    )
    const nach = ortAus(
      strecke.kante.destinationName,
      strecke.kante.destinationPlaceId,
      strecke.kante.destinationPlaceId ? (nachEtappeId ? 'stage.placeId' : 'trip.originPlaceId') : 'name',
    )
    const namensurteil = standFuerPaar(reise, von, nach)
    let stand: KandidatStand = strecke.stand
    let hinweis = `Bestehende Planstrecke ${strecke.art} bleibt ${strecke.stand}.`
    if (!ids) {
      stand = 'unklar'
      hinweis = 'Die Kantenkennung ist nicht eindeutig lesbar. Es wird keine Stoppidentität behauptet.'
    } else if (namensurteil.stand === 'mehrdeutig') {
      stand = 'mehrdeutig'
      hinweis = namensurteil.hinweis
    } else if (strecke.stand === 'offen') {
      hinweis = 'Für diese Strecke zwischen Aufenthalten ist noch nichts eingetragen.'
    } else if (strecke.stand === 'unklar') {
      hinweis = 'Die vorhandene Strecke ist noch nicht eindeutig zugeordnet.'
    } else if (strecke.stand === 'eingetragen') {
      hinweis = 'Die vorhandene Strecke ist eingetragen. Die Diagnose ändert den Originaleintrag nicht.'
    }
    return leererKandidat({
      id: `aufenthalt:${strecke.kante.id}`,
      art: 'aufenthalt',
      tagId: null,
      vonStoppId: ids?.vonStoppId ?? `unklar:${strecke.kante.id}:von`,
      nachStoppId: ids?.nachStoppId ?? `unklar:${strecke.kante.id}:nach`,
      vonEtappeId,
      nachEtappeId,
      kanteId: strecke.kante.id,
      von,
      nach,
      stand,
      originalEintragId: strecke.eintrag?.id ?? null,
      hinweis,
    })
  })
  return [...vorhanden, ...gleichnamigeAufenthaltsluecken(reise)]
}

function tagesdiagnose(reise: Trip, tag: TripDay, agendaTag: ReturnType<typeof etappenAgenda>[number]): TagesDiagnose {
  const vollstaendig = agendaTag.anzahl <= 3 && agendaTag.vorschau.length === agendaTag.anzahl
  const folge = agendaTag.vorschau.map((eintrag) => eintrag.punkt)
  return {
    tagId: tag.id,
    dayIndex: tag.dayIndex,
    leer: agendaTag.anzahl === 0,
    agendaAnzahl: agendaTag.anzahl,
    vorschauIds: folge.map((punkt) => punkt.id),
    agendaLabels: agendaTag.vorschau.map((eintrag) => eintrag.label),
    datumUngueltig: agendaTag.datumUngueltig,
    reihenfolgeQuelle: 'etappenAgenda.vorschau',
    reihenfolgeVollstaendig: vollstaendig,
    architekturgrenze: vollstaendig ? null : AGENDA_VORSCHAU_GRENZE,
    stoppIds: folge.map((punkt) => punkt.id),
    kandidaten: !vollstaendig || agendaTag.anzahl < 2 ? [] : tageskandidaten(reise, tag.id, folge),
  }
}

export function wegDiagnoseLesen(reise: Trip): ReiseDiagnose {
  const vorher = JSON.stringify(reise)
  const chronologie = chronologischeLaeufe(reise)
  const agenda = etappenAgenda(reise.days)
  const karten = reiseKarteninhalt(reise)
  const originalEintragIds = allePunkte(reise).map((punkt) => punkt.id)
  const tagesdiagnosen: TagesDiagnose[] = agenda.map((agendaTag) => {
    const kanonisch = reise.days.find((eintrag) => eintrag.id === agendaTag.id)
    if (!kanonisch) {
      return {
        tagId: agendaTag.id,
        dayIndex: agendaTag.index,
        leer: agendaTag.anzahl === 0,
        agendaAnzahl: agendaTag.anzahl,
        vorschauIds: agendaTag.vorschau.map((eintrag) => eintrag.punkt.id),
        agendaLabels: agendaTag.vorschau.map((eintrag) => eintrag.label),
        datumUngueltig: agendaTag.datumUngueltig,
        reihenfolgeQuelle: 'etappenAgenda.vorschau',
        reihenfolgeVollstaendig: false,
        architekturgrenze: 'Der Agenda-Tag hat keine kanonische Entsprechung in reise.days.',
        stoppIds: [],
        kandidaten: [],
      }
    }
    return tagesdiagnose(reise, kanonisch, agendaTag)
  })

  const diagnose: ReiseDiagnose = {
    zustand: RP_WEG_D0_ZUSTAND,
    reiseId: reise.id,
    chronologieGueltig: chronologie.gueltig,
    tagesdiagnosen,
    aufenthaltskandidaten: aufenthaltskandidaten(reise),
    originalEintragIds,
    kartenHotelBesuchOhnePosition: karten.orte
      .filter((ort) => (ort.art === 'Hotel' || ort.art === 'Besuch') && ort.position === null)
      .map((ort) => ort.id),
  }

  if (JSON.stringify(reise) !== vorher) {
    throw new Error('Die Diagnose hat den Reisegraphen verändert.')
  }
  return diagnose
}

export function dauerBleibtOffen(punkt: TripItem): boolean {
  const dauer = dauerFuerPunkt(punkt)
  return dauer.art === 'offen'
}

export function kantenDauerImmerLeer(reise: Trip): boolean {
  return mobilitaetsAbdeckung(reise, reise.ohneTag).kanten.every((kante) => kante.durationMinutes === null)
}
