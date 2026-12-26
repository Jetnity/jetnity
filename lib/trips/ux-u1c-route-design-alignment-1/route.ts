// Presentation rows for the compact route.
// Reads N12 runs and existing mobility edges. Does not sort or write the trip.

import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { mobilitaetsAbdeckung } from '@/lib/mobility/kanten'
import {
  chronologischeLaeufe,
  type ChronologieLesart,
  type ChronologischerLauf,
} from '@/lib/trips/n12-chronology-1/laeufe'
import type { Trip } from '@/types/trips'

export type RouteLaufZeile = {
  art: 'lauf'
  schluessel: string
  stageId: string | null
  name: string
  lesart: ChronologieLesart
  tagIds: string[]
}

export type RouteKanteZeile = {
  art: 'kante'
  occurrenceKey: string
  kanteId: string
  vonId: string
  nachId: string
  vonSchluessel: string
  nachSchluessel: string
  rueckTagId: string
  tagIds: string[]
  titel: string
  waehlbar: boolean
  mehrdeutig: boolean
}

export type RouteZeile = RouteLaufZeile | RouteKanteZeile

export type KanteAufloesung =
  | { art: 'keine' }
  | { art: 'eindeutig'; occurrenceKey: string; zeile: RouteKanteZeile }
  | { art: 'mehrdeutig' }
  | { art: 'nicht-verfuegbar' }

function laufZeile(lauf: ChronologischerLauf): RouteLaufZeile {
  return {
    art: 'lauf',
    schluessel: lauf.schluessel,
    stageId: lauf.stageId,
    name: lauf.lesart === 'ziel'
      ? gespeicherteEtappeAnzeigen({ name: lauf.name, countryCode: lauf.countryCode })
      : lauf.name,
    lesart: lauf.lesart,
    tagIds: lauf.tage.map((tag) => tag.id),
  }
}

export function routeModell(reise: Trip): { gueltig: boolean; zeilen: RouteZeile[] } {
  const chronologie = chronologischeLaeufe(reise)
  if (!chronologie.gueltig) return { gueltig: false, zeilen: [] }
  const kanten = mobilitaetsAbdeckung(reise, reise.ohneTag).kanten
  const laeufe = chronologie.laeufe
  const kanditaten: RouteKanteZeile[] = []
  for (let index = 0; index < laeufe.length - 1; index += 1) {
    const links = laeufe[index]
    const rechts = laeufe[index + 1]
    if (!links || !rechts) continue
    if (links.lesart !== 'ziel' || rechts.lesart !== 'ziel') continue
    if (!links.stageId || !rechts.stageId || links.stageId === rechts.stageId) continue
    const kanteId = `connection:${links.stageId}:${rechts.stageId}`
    const kante = kanten.find((eintrag) => eintrag.art === 'connection' && eintrag.id === kanteId)
    if (!kante) continue
    const linksZeile = laufZeile(links)
    const rechtsZeile = laufZeile(rechts)
    kanditaten.push({
      art: 'kante',
      occurrenceKey: `${links.schluessel}=>${rechts.schluessel}`,
      kanteId,
      vonId: links.stageId,
      nachId: rechts.stageId,
      vonSchluessel: links.schluessel,
      nachSchluessel: rechts.schluessel,
      rueckTagId: rechtsZeile.tagIds[0] ?? linksZeile.tagIds[0] ?? '',
      tagIds: [...linksZeile.tagIds, ...rechtsZeile.tagIds],
      titel: `${kante.originName} → ${kante.destinationName}`,
      waehlbar: true,
      mehrdeutig: false,
    })
  }
  const anzahl = new Map<string, number>()
  for (const kante of kanditaten) anzahl.set(kante.kanteId, (anzahl.get(kante.kanteId) ?? 0) + 1)
  for (const kante of kanditaten) {
    if ((anzahl.get(kante.kanteId) ?? 0) > 1) {
      kante.waehlbar = false
      kante.mehrdeutig = true
    }
  }
  const zeilen: RouteZeile[] = []
  for (let index = 0; index < laeufe.length; index += 1) {
    const lauf = laeufe[index]
    if (!lauf) continue
    zeilen.push(laufZeile(lauf))
    for (const kante of kanditaten) {
      if (kante.vonSchluessel === lauf.schluessel) zeilen.push(kante)
    }
  }
  return { gueltig: true, zeilen }
}

export function kanteAufloesen(zeilen: readonly RouteZeile[], kanteId: string | null | undefined): KanteAufloesung {
  if (!kanteId) return { art: 'keine' }
  const treffer = zeilen.filter((zeile): zeile is RouteKanteZeile => zeile.art === 'kante' && zeile.kanteId === kanteId)
  if (treffer.length > 1 || treffer.some((zeile) => zeile.mehrdeutig)) return { art: 'mehrdeutig' }
  const einzige = treffer[0]
  if (einzige?.waehlbar) return { art: 'eindeutig', occurrenceKey: einzige.occurrenceKey, zeile: einzige }
  return { art: 'nicht-verfuegbar' }
}

export function backToTopEntscheidung(fixedBottomNav: boolean, offsetPx: number | null): 'standard' | 'frei' | 'verborgen' {
  if (!fixedBottomNav) return 'standard'
  if (offsetPx == null || !(offsetPx > 0)) return 'verborgen'
  return 'frei'
}

/** Inline bottom only outside the released shell. Inside `.workspace-page` the shell CSS is the only spacing owner. */
export function backToTopInlineAbstand(
  imWorkspace: boolean,
  lage: 'standard' | 'frei' | 'verborgen',
  offsetPx: number | null,
): string | undefined {
  if (imWorkspace || lage !== 'frei' || offsetPx == null || !(offsetPx > 0)) return undefined
  return `calc(${offsetPx}px + 0.75rem)`
}
