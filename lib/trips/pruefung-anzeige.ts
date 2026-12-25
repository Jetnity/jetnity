import type { AuditDomain } from './trip-audit-v1/audit'

export const auditBereiche: Record<AuditDomain, string> = { lodging: 'Unterkunft', time: 'Zeiten', flights: 'Flüge', mobility: 'Verbindungen', stays: 'Aufenthalte und Tage', costs: 'Kosten', entry: 'Einreise und Dokumente' }
export const auditAbdeckung = { complete: 'Geprüft', partial: 'Teilweise prüfbar', unavailable: 'Noch nicht prüfbar', error: 'Prüfung fehlgeschlagen', not_run: 'Nicht geprüft' }
export const auditBefundStatus = { known_gap: 'Noch offen', proven_conflict: 'Passt nicht zusammen', possible_conflict: 'Bitte prüfen', not_evaluable: 'Nicht prüfbar', unknown: 'Unklar', missing_data: 'Angabe fehlt' }

export const zeitGruende = {
  missing_date: 'Einzelnen Terminen fehlt ein gespeichertes Datum. Der Reisetag ersetzt es nicht.',
  missing_start: 'Eine Anfangszeit fehlt.',
  missing_end: 'Eine Endzeit fehlt. Der nächste Termin ersetzt sie nicht.',
  missing_clock_context: 'Ein gemeinsamer Zeitbezug fehlt. Gleiche Uhrzeiten oder derselbe Reisetag reichen dafür nicht.',
  missing_timezone: 'Es liegen nur lokale Uhrzeiten vor. Zeitzone und mögliche Zeitumstellungen sind nicht geklärt.',
  ambiguous_local_time: 'Mehrere belegte Zeitvarianten sind möglich.',
  invalid_local_time: 'Ein Datum oder eine Uhrzeit ist ungültig.',
  conflicting_evidence: 'Zeitangaben widersprechen sich oder können nicht zuverlässig gelesen werden.',
  stale_evidence: 'Die zugrunde liegenden Zeitangaben sind nicht mehr aktuell.',
  incomplete_snapshot: 'Einträge oder ihre Reisetage sind unvollständig gespeichert.',
  unsupported_role: 'Notizen gelten nicht automatisch als feste Termine.',
  unknown_placement: 'Einträge ohne Reisetag sind mit dabei.',
  duplicate_identity: 'Widersprüchliche Einträge lassen sich nicht eindeutig abgleichen.',
  evaluation_error: 'Die Prüfung ist fehlgeschlagen.',
  work_limit: 'Die Reise überschreitet den Umfang dieser Prüfung. Nicht geprüfte Vergleiche bleiben offen.',
  date_mismatch: 'Ein gespeichertes Termindatum weicht vom angezeigten Reisetag ab. Geprüft wird das gespeicherte Datum.',
  estimate_only: 'Die Zeitangaben beruhen auf einer Schätzung.',
}
