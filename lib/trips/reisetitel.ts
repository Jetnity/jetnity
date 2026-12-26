// lib/trips/reisetitel.ts
//
// Lesbare Namen für Titel, Strecken und Aufzählungen. Nur Anzeige: Gespeicherter
// Titel, Etappennamen und Ortskennungen bleiben unverändert.

import { gespeicherteEtappeAnzeigen, titelFolgtDemErstenZiel } from '@/lib/places/titel-name'
import type { ReiseOrtQuelle } from '@/lib/trips/reise-orte'
import type { TripStage } from '@/types/trips'

/** «Panama, Kolumbien und Peru» oder «Rom, Neapel, Bari und 2 weitere». */
export function orteAufzaehlen(namen: readonly string[], sichtbar: number): string {
  const liste = namen.filter((name) => name.trim().length > 0)
  if (liste.length === 0) return ''
  if (liste.length > sichtbar) {
    const gezeigt = liste.slice(0, sichtbar - 1)
    return `${gezeigt.join(', ')} und ${liste.length - gezeigt.length} weitere`
  }
  if (liste.length === 1) return liste[0]!
  return `${liste.slice(0, -1).join(', ')} und ${liste.at(-1)}`
}

/** Abflughafen in Strecken: «Zürich» statt «Zürich Airport». Städte bleiben, wie sie sind. */
export function ortKurz(name: string, placeId: string | null): string {
  if (!placeId?.startsWith('airport:')) return gespeicherteEtappeAnzeigen({ name })
  const kurz = name.replace(/\s+(?:International\s+)?(?:Airport|Flughafen)$/i, '').trim()
  return kurz || name
}

type Strecke = { originName: string; originPlaceId: string | null; destinationName: string; destinationPlaceId: string | null }

/** Name eines Streckenendes, wie der Aufenthalt überall sonst heisst: «Panama-Stadt», nicht «Panama City». */
export function streckenende(reise: { stages: readonly TripStage[] }, name: string, placeId: string | null): string {
  const etappe = reise.stages.find((kandidat) => kandidat.name === name && (!placeId || !kandidat.placeId || kandidat.placeId === placeId))
  return etappe ? gespeicherteEtappeAnzeigen(etappe) : ortKurz(name, placeId)
}

/** «Zürich → Panama-Stadt», gleich in Übersicht, Reiseprüfung und Vorbelegung. */
export function streckenName(reise: { stages: readonly TripStage[] }, strecke: Strecke): string {
  return `${streckenende(reise, strecke.originName, strecke.originPlaceId)} → ${streckenende(reise, strecke.destinationName, strecke.destinationPlaceId)}`
}

/**
 * Titel für Reisekopf und Reiseliste.
 *
 * Ohne eigenen Titel trägt eine Reise den Namen ihres ersten Ziels. Bei mehreren
 * Zielen wäre «Panama» für Panama, Kolumbien und Peru irreführend; dann nennt die
 * Anzeige die Ziele. Ein selbst gewählter Titel bleibt immer stehen.
 */
export function reiseTitelAnzeigen(reise: { title: string; stages: ReiseOrtQuelle['stages'] }): string {
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const erste = etappen[0]
  if (!erste) return reise.title
  const namen = [...new Set(etappen.map((etappe) => gespeicherteEtappeAnzeigen(etappe)).filter(Boolean))]
  if (namen.length < 2) return reise.title
  if (!titelFolgtDemErstenZiel(reise.title.trim(), { name: erste.name, countryCode: erste.countryCode ?? null })) return reise.title
  return orteAufzaehlen(namen, 4)
}
