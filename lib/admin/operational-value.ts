// Wie eine Zahl der Betriebsübersicht sagt, woher sie kommt oder warum sie fehlt.
//
// ADR-0040 trennt Fehler und Leere. Ein blosser Strich trennt sie auf der
// Startseite aber nicht: Er stand für „abgelehnt“, „nicht angeschlossen“ und
// „nie geprüft“ zugleich. Jeder Wert trägt deshalb seinen Stand.

export const OPERATIONAL_STATES = ['measured', 'no-data', 'unavailable', 'not-enabled', 'not-checked'] as const

export type OperationalState = (typeof OPERATIONAL_STATES)[number]

export const OPERATIONAL_STATE_LABEL: Record<OperationalState, string> = {
  measured: 'Gemessen',
  'no-data': 'Keine Einträge',
  unavailable: 'Nicht verfügbar',
  'not-enabled': 'Nicht aktiviert',
  'not-checked': 'Nicht geprüft',
}

export const OPERATIONAL_STATE_MEANING: Record<OperationalState, string> = {
  measured: 'Die Quelle hat diesen Wert geliefert. Auch eine 0 ist dann gemessen.',
  'no-data': 'Die Quelle hat geantwortet und enthält im genannten Zeitraum keine Einträge.',
  unavailable: 'Die Quelle hat keinen brauchbaren Wert geliefert, etwa wegen eines Fehlers oder fehlender Berechtigung.',
  'not-enabled': 'Die Funktion oder Quelle ist in dieser Umgebung nicht eingeschaltet.',
  'not-checked': 'Dafür gibt es keine Prüfung. Das ist weder gut noch schlecht.',
}

export type OperationalValue = {
  label: string
  /** Die Zahl nur bei `measured`, sonst ein Strich. Nie eine Ersatz-Null. */
  value: string
  state: OperationalState
  hint: string
}

export function withoutValue(
  label: string,
  state: Exclude<OperationalState, 'measured'>,
  hint: string,
): OperationalValue {
  return { label, value: '–', state, hint }
}
