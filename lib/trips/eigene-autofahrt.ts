import type { MobilityMode, Trip, TripItem } from '@/types/trips'

function allePunkte(reise: Trip): TripItem[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
}

/** Search and provider options keep the installed four modes. Own-car is manual only. */
export const MOBILITY_SUCHE_MODI = ['rail', 'bus', 'ferry', 'transfer'] as const
export type MobilitySucheMode = (typeof MOBILITY_SUCHE_MODI)[number]


/** In-process dependency for isolated adapters. No production caller supplies it. */
export const vorbereiteterAutofahrtvertrag = Symbol('Eigene Autofahrt V1')
export type Autofahrtvertrag = typeof vorbereiteterAutofahrtvertrag

export const AUTOFAHRT_GESPERRT =
  'Die eigene Autofahrt kann noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.'

export function eigeneAutofahrtAktiv(vertrag?: Autofahrtvertrag): boolean {
  return vertrag === vorbereiteterAutofahrtvertrag
}

export function manuelleMobilitaetsmodi(vertrag?: Autofahrtvertrag): readonly MobilityMode[] {
  return eigeneAutofahrtAktiv(vertrag)
    ? (['rail', 'bus', 'ferry', 'transfer', 'car'] as const)
    : MOBILITY_SUCHE_MODI
}

export function autofahrtSchreibenPruefen(mode: unknown, vertrag?: Autofahrtvertrag): void {
  if (mode === 'car' && !eigeneAutofahrtAktiv(vertrag)) {
    throw new Error(AUTOFAHRT_GESPERRT)
  }
}

export function autofahrtBestand(reise: Trip | null): readonly (readonly [string, 'car'])[] {
  if (!reise) return []
  return allePunkte(reise)
    .filter((punkt): punkt is TripItem & { mobilityMode: 'car' } => punkt.mobilityMode === 'car')
    .map((punkt) => [punkt.id, 'car'] as const)
    .sort(([a], [b]) => a.localeCompare(b))
}

export function autofahrtUebernahmePruefen(reise: Trip): void {
  if (autofahrtBestand(reise).length) throw new Error(AUTOFAHRT_GESPERRT)
}
