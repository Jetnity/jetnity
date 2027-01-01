import { kanonisch } from '@/lib/reiseaenderung/direct/bestaetigung'
import type { Trip } from '@/types/trips'
import { neuOrdnen } from './modell'

// Nur der lokale Adapter hält das Symbol. JSON, Modell- und URL-Eingaben können
// keine Berechtigung für diesen manuellen Zweig enthalten.
export const vorbereiteteTagesfolge = Symbol('RP-06 Tagesfolge')
export type Tagesfolge = {
  vertrag: typeof vorbereiteteTagesfolge
  mutationId: string
  tagId: string
  ids: readonly string[]
  stand: string
  ziel: string
}

/** Synchron direkt vor dem vorhandenen Gastschreiber. Die frische Lesung ist
 * massgeblich, selbst wenn eine Zeile ohne Revisionswechsel verändert wurde. */
export function folgeAnwenden(aktuell: Trip, folge: Tagesfolge, mutationId: string) {
  if (folge?.vertrag !== vorbereiteteTagesfolge || folge.mutationId !== mutationId ||
    kanonisch(aktuell) !== folge.stand) return null
  const graph = neuOrdnen(aktuell, folge.tagId, folge.ids)
  return graph && kanonisch(graph) === folge.ziel ? graph : null
}
