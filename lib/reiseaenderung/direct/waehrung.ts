/** Closed allowlist for manual trip-currency edits. Not an FX table. */
export const MANUELLE_REISE_WAEHRUNGEN = ['CHF', 'EUR', 'USD', 'GBP'] as const
export type ManuelleReiseWaehrung = (typeof MANUELLE_REISE_WAEHRUNGEN)[number]

export function istManuelleReiseWaehrung(wert: unknown): wert is ManuelleReiseWaehrung {
  return typeof wert === 'string' && (MANUELLE_REISE_WAEHRUNGEN as readonly string[]).includes(wert)
}

/** Select options: allowlist plus the current stored code so an exotic value can stay unchanged. */
export function manuelleWaehrungsOptionen(aktuell: string | null | undefined): string[] {
  const basis: string[] = [...MANUELLE_REISE_WAEHRUNGEN]
  if (aktuell && !istManuelleReiseWaehrung(aktuell)) basis.unshift(aktuell)
  return basis
}
