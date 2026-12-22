import { MOBILITY_MODES, type MobilityMode, type Trip, type TripItem } from '@/types/trips'

function allePunkte(reise: Trip): TripItem[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
}

/**
 * Workspace-owned manual mobility contract.
 * `types/trips.ts` stays the installed four-mode pin. Own-car lives here until
 * a later storage release can widen the canonical file.
 */
const EIGENE_AUTOFAHRT_MODE = 'car' as const
export type EigeneAutofahrtMode = typeof EIGENE_AUTOFAHRT_MODE

export const WORKSPACE_MOBILITY_MODES = [...MOBILITY_MODES, EIGENE_AUTOFAHRT_MODE] as const
export type WorkspaceMobilityMode = (typeof WORKSPACE_MOBILITY_MODES)[number]

/** Search and provider options keep the installed four modes. Own-car is manual only. */
export const MOBILITY_SUCHE_MODI = MOBILITY_MODES
export type MobilitySucheMode = MobilityMode

/** In-process dependency for isolated adapters. No production caller supplies it. */
export const vorbereiteterAutofahrtvertrag = Symbol('Eigene Autofahrt V1')
export type Autofahrtvertrag = typeof vorbereiteterAutofahrtvertrag

export const AUTOFAHRT_GESPERRT =
  'Die eigene Autofahrt kann noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.'

export function eigeneAutofahrtAktiv(vertrag?: Autofahrtvertrag): boolean {
  return vertrag === vorbereiteterAutofahrtvertrag
}

export function workspaceMobilityModeLesen(wert: unknown): WorkspaceMobilityMode | null {
  return (WORKSPACE_MOBILITY_MODES as readonly string[]).includes(wert as string)
    ? (wert as WorkspaceMobilityMode)
    : null
}

/** Store a workspace mode on the existing transfer field without widening `types/trips.ts`. */
export function alsTripMobilitaetsmodus(mode: WorkspaceMobilityMode | null): MobilityMode | null {
  return mode as MobilityMode | null
}

export function istEigeneAutofahrt(mode: unknown): mode is EigeneAutofahrtMode {
  return mode === EIGENE_AUTOFAHRT_MODE
}

export function manuelleMobilitaetsmodi(vertrag?: Autofahrtvertrag): readonly WorkspaceMobilityMode[] {
  return eigeneAutofahrtAktiv(vertrag) ? WORKSPACE_MOBILITY_MODES : MOBILITY_SUCHE_MODI
}

export function autofahrtSchreibenPruefen(mode: unknown, vertrag?: Autofahrtvertrag): void {
  if (istEigeneAutofahrt(mode) && !eigeneAutofahrtAktiv(vertrag)) {
    throw new Error(AUTOFAHRT_GESPERRT)
  }
}

/** Ohne Vertrag darf ein vorhandenes `car` weder neu entstehen noch still verschwinden. */
export function autofahrtBestandsschutzPruefen(vorher: Trip | null, nachher: Trip, vertrag?: Autofahrtvertrag): void {
  if (eigeneAutofahrtAktiv(vertrag)) return
  const alt = new Map(autofahrtBestand(vorher))
  const neu = new Map(autofahrtBestand(nachher))
  for (const [id] of neu) {
    if (!alt.has(id)) throw new Error(AUTOFAHRT_GESPERRT)
  }
  for (const [id] of alt) {
    if (!neu.has(id)) throw new Error(AUTOFAHRT_GESPERRT)
  }
}

export function autofahrtOriginalschutzPruefen(original: TripItem, vertrag?: Autofahrtvertrag): void {
  if (istEigeneAutofahrt(original.mobilityMode) && !eigeneAutofahrtAktiv(vertrag)) {
    throw new Error(AUTOFAHRT_GESPERRT)
  }
}

export function autofahrtBestand(reise: Trip | null): readonly (readonly [string, EigeneAutofahrtMode])[] {
  if (!reise) return []
  return allePunkte(reise)
    .filter((punkt) => istEigeneAutofahrt(punkt.mobilityMode))
    .map((punkt) => [punkt.id, EIGENE_AUTOFAHRT_MODE] as const)
    .sort(([a], [b]) => a.localeCompare(b))
}

export function autofahrtUebernahmePruefen(reise: Trip): void {
  if (autofahrtBestand(reise).length) throw new Error(AUTOFAHRT_GESPERRT)
}
