// lib/trips/trip-plan-premium-experience-4.ts
//
// Reine Darstellungshilfe für den Reiseplan.
// Keine Reisewahrheit, keine URL-Regel, kein Provider, keine Sortierung.

export type PlanTagRef = {
  id: string
  dayIndex: number
}

export type PlanTagNavigator = {
  /** Kanonische Tagesnummer, nicht eine neu erfundene Zählung. */
  index: number
  gesamt: number
  text: string
  vorherId: string | null
  naechsterId: string | null
}

/** Sichtbare Reihenfolge der übergebenen Gruppen, ohne sie neu zu sortieren. */
export function planTageFolgen(etappen: readonly { tage: readonly PlanTagRef[] }[]): PlanTagRef[] {
  return etappen.flatMap((etappe) => etappe.tage.map((tag) => ({ id: tag.id, dayIndex: tag.dayIndex })))
}

/**
 * Vor/Zurück folgt der Timeline-Reihenfolge.
 * Der Text behält die kanonische `dayIndex`-Nummer.
 * Ein unbekannter Tag liefert `null`, statt still auf Tag 1 zu springen.
 */
export function planTagNavigator(tage: readonly PlanTagRef[], aktivId: string): PlanTagNavigator | null {
  if (tage.length === 0) return null
  const stelle = tage.findIndex((tag) => tag.id === aktivId)
  if (stelle < 0) return null
  const tag = tage[stelle]
  return {
    index: tag.dayIndex,
    gesamt: tage.length,
    text: `Tag ${tag.dayIndex} von ${tage.length}`,
    vorherId: stelle > 0 ? tage[stelle - 1].id : null,
    naechsterId: stelle < tage.length - 1 ? tage[stelle + 1].id : null,
  }
}

export type TagStreifenEingabe = {
  scrollLeft: number
  clientWidth: number
  scrollWidth: number
  buttonOffset: number
  buttonWidth: number
  luft?: number
}

/**
 * Horizontalziel, damit der gewählte Tag im Streifen vollständig sichtbar bleibt.
 * `null`, wenn er schon im Fenster liegt. Die Seite selbst wird nicht bewegt.
 */
export function tagStreifenZiel(eingabe: TagStreifenEingabe): number | null {
  const luft = eingabe.luft ?? 4
  const links = eingabe.buttonOffset
  const rechts = eingabe.buttonOffset + eingabe.buttonWidth
  const fensterLinks = eingabe.scrollLeft
  const fensterRechts = eingabe.scrollLeft + eingabe.clientWidth
  if (links >= fensterLinks + luft && rechts <= fensterRechts - luft) return null

  const roh = eingabe.buttonOffset - (eingabe.clientWidth - eingabe.buttonWidth) / 2
  const max = Math.max(0, eingabe.scrollWidth - eingabe.clientWidth)
  return Math.min(max, Math.max(0, Math.round(roh)))
}
