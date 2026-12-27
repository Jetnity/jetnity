// RP-WEG-D0 – lesende Diagnose über den bestehenden Reisegraphen.
//
// Wiederverwendet Chronologie, Agenda, Strecken und Kartenprojektion.
// Erfindet keine Position, keine Wegezeit und keine zweite Eintragskopie.
// Schreibt den Graphen nicht.

import { mobilitaetsAbdeckung } from '@/lib/mobility/kanten'
import { reiseKarteninhalt } from '@/lib/maps/reisekarte'
import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import { dauerFuerPunkt } from '@/lib/trips/endpunkt-zeitzonen'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { planStrecken } from '@/lib/trips/reiseplan'
import { lokalePlanzeit } from '@/lib/trips/trip-timeline-core-1'
import type { Trip, TripItem } from '@/types/trips'

import {
  allePunkte,
  RP_WEG_D0_ZUSTAND,
  type KandidatStand,
  type OrtLesart,
  type ReiseDiagnose,
  type TagesDiagnose,
  type WegKandidat,
} from './typen'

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

/** Stopp-Ort eines Planpunkts. Item-Koordinaten gibt es nicht. */
export function startOrt(punkt: TripItem): OrtLesart {
  if (punkt.kind === 'transfer' || punkt.kind === 'flight' || punkt.kind === 'rental_car') {
    return ortAus(punkt.originName, punkt.originPlaceId, punkt.originPlaceId ? 'item.originPlaceId' : 'name')
  }
  return leerOrt()
}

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
    return { stand: 'ort_fehlt', hinweis: 'Mindestens ein Stopp hat keinen belegten Ort. Es wird keine Position ergänzt.' }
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

/** Dieselbe Sortierung wie `etappenAgenda`, aber für alle Einträge, nicht nur die Vorschau. */
export function tagesstoppFolge(items: readonly TripItem[], tagesdatum: string | null): TripItem[] {
  return [...items].sort((links, rechts) => {
    const linksZeit = lokalePlanzeit(links.startsAt)
    const rechtsZeit = lokalePlanzeit(rechts.startsAt)
    return Number(!linksZeit) - Number(!rechtsZeit)
      || (links.startsOn ?? tagesdatum ?? '').localeCompare(rechts.startsOn ?? tagesdatum ?? '')
      || (linksZeit ?? '').localeCompare(rechtsZeit ?? '')
      || links.position - rechts.position
      || links.id.localeCompare(rechts.id)
  })
}

function tageskandidaten(reise: Trip, tagId: string, items: readonly TripItem[]): WegKandidat[] {
  const kandidaten: WegKandidat[] = []
  for (let index = 0; index < items.length - 1; index += 1) {
    const links = items[index]!
    const rechts = items[index + 1]!
    const von = zielOrt(links).quelle === 'fehlt' ? startOrt(links) : zielOrt(links)
    const nach = startOrt(rechts).quelle === 'fehlt' ? zielOrt(rechts) : startOrt(rechts)
    const urteil = standFuerPaar(reise, von, nach)
    kandidaten.push({
      id: `tag:${tagId}:${links.id}->${rechts.id}`,
      art: 'tagesstopp',
      tagId,
      vonStoppId: links.id,
      nachStoppId: rechts.id,
      von,
      nach,
      stand: urteil.stand,
      dauerMinuten: null,
      originalEintragId: null,
      hinweis: urteil.hinweis,
    })
  }
  return kandidaten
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
    luecken.push({
      id: `aufenthalt:gleichnamig:${von.id}:${nach.id}`,
      art: 'aufenthalt',
      tagId: null,
      vonStoppId: von.id,
      nachStoppId: nach.id,
      von: ortAus(von.name, von.placeId, von.placeId ? 'stage.placeId' : 'name'),
      nach: ortAus(nach.name, nach.placeId, nach.placeId ? 'stage.placeId' : 'name'),
      stand: 'mehrdeutig',
      dauerMinuten: null,
      originalEintragId: null,
      hinweis: 'Zwei gleichnamige Aufenthalte ohne unterscheidbare Place-IDs. Die bestehende Kantenbildung kann die Strecke überspringen. Es gibt keine unbelegte Zuordnung.',
    })
  }
  return luecken
}

function aufenthaltskandidaten(reise: Trip): WegKandidat[] {
  const vorhanden = planStrecken(reise).map((strecke) => {
    const vonStage = reise.stages.find((stage) => stage.placeId && stage.placeId === strecke.kante.originPlaceId)
      ?? reise.stages.find((stage) => stage.name === strecke.kante.originName)
    const nachStage = reise.stages.find((stage) => stage.placeId && stage.placeId === strecke.kante.destinationPlaceId)
      ?? reise.stages.find((stage) => stage.name === strecke.kante.destinationName)
    const von = ortAus(
      strecke.kante.originName,
      strecke.kante.originPlaceId,
      strecke.kante.originPlaceId ? (vonStage ? 'stage.placeId' : 'trip.originPlaceId') : 'name',
    )
    const nach = ortAus(
      strecke.kante.destinationName,
      strecke.kante.destinationPlaceId,
      strecke.kante.destinationPlaceId ? (nachStage ? 'stage.placeId' : 'trip.originPlaceId') : 'name',
    )
    const namensurteil = standFuerPaar(reise, von, nach)
    let stand: KandidatStand = strecke.stand
    let hinweis = `Bestehende Planstrecke ${strecke.art} bleibt ${strecke.stand}.`
    if (namensurteil.stand === 'mehrdeutig') {
      stand = 'mehrdeutig'
      hinweis = namensurteil.hinweis
    } else if (strecke.stand === 'offen') {
      hinweis = 'Für diese Strecke zwischen Aufenthalten ist noch nichts eingetragen.'
    } else if (strecke.stand === 'unklar') {
      hinweis = 'Die vorhandene Strecke ist noch nicht eindeutig zugeordnet.'
    } else if (strecke.stand === 'eingetragen') {
      hinweis = 'Die vorhandene Strecke ist eingetragen. Die Diagnose ändert den Originaleintrag nicht.'
    }
    return {
      id: `aufenthalt:${strecke.kante.id}`,
      art: 'aufenthalt' as const,
      tagId: null,
      vonStoppId: strecke.kante.originPlaceId ?? strecke.kante.originName,
      nachStoppId: strecke.kante.destinationPlaceId ?? strecke.kante.destinationName,
      von,
      nach,
      stand,
      dauerMinuten: null,
      originalEintragId: strecke.eintrag?.id ?? null,
      hinweis,
    }
  })
  return [...vorhanden, ...gleichnamigeAufenthaltsluecken(reise)]
}

export function wegDiagnoseLesen(reise: Trip): ReiseDiagnose {
  const vorher = JSON.stringify(reise)
  const chronologie = chronologischeLaeufe(reise)
  const agenda = etappenAgenda(reise.days)
  const karten = reiseKarteninhalt(reise)
  const originalEintragIds = allePunkte(reise).map((punkt) => punkt.id)
  const tagesdiagnosen: TagesDiagnose[] = agenda.map((tag) => {
    const kanonisch = reise.days.find((eintrag) => eintrag.id === tag.id)
    const folge = tagesstoppFolge(kanonisch?.items ?? [], tag.iso)
    return {
      tagId: tag.id,
      dayIndex: tag.index,
      leer: tag.anzahl === 0,
      stoppIds: folge.map((punkt) => punkt.id),
      kandidaten: tag.anzahl < 2 ? [] : tageskandidaten(reise, tag.id, folge),
    }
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
