// lib/trips/reise-halte.ts
//
// Aufenthalte einer Reise in der Reihenfolge des Plans. Eine Ableitung für Titelfläche und
// «Deine Route», damit beide dieselben Orte in derselben Reihenfolge nennen.

import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { naechteHalboffen } from '@/lib/trips/naechte-abdeckung'
import type { Trip, TripDay, TripStage } from '@/types/trips'

export type Halt = { schluessel: string; etappe: TripStage; tage: readonly TripDay[] }

/** Ein zweiter Besuch ist ein eigener Halt. Ziele ohne Tage folgen danach. */
export function halteAus(reise: Trip): Halt[] {
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const chronologie = chronologischeLaeufe(reise)
  const besucht: Halt[] = chronologie.gueltig
    ? chronologie.laeufe.flatMap((lauf) => {
      const etappe = lauf.lesart === 'ziel' ? etappen.find((kandidat) => kandidat.id === lauf.stageId) : undefined
      return etappe ? [{ schluessel: lauf.schluessel, etappe, tage: lauf.tage }] : []
    })
    : []
  const mitTagen = new Set(besucht.map((halt) => halt.etappe.id))
  return [...besucht, ...etappen.filter((etappe) => !mitTagen.has(etappe.id)).map((etappe) => ({ schluessel: etappe.id, etappe, tage: [] }))]
}

/** «4 Nächte» nur mit gespeicherter An- und Abreise des Ziels, sonst `null`. */
export function naechteText({ arrivalDate, departureDate }: Pick<TripStage, 'arrivalDate' | 'departureDate'>): string | null {
  const naechte = arrivalDate && departureDate ? naechteHalboffen(arrivalDate, departureDate).length : 0
  return naechte > 0 ? `${naechte} ${naechte === 1 ? 'Nacht' : 'Nächte'}` : null
}
