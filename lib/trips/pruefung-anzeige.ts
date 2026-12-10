import type { AuditDomain } from './trip-audit-v1/audit'

export const auditBereiche: Record<AuditDomain, string> = { lodging: 'Unterkunftsnächte', time: 'Gespeicherte Zeiten', flights: 'Flugplanung', mobility: 'Verbindungsplanung', stays: 'Aufenthalte und Reisetage', costs: 'Gespeicherte Kosten', entry: 'Einreise und Reisedokumente' }
export const auditAbdeckung = { complete: 'Auswertung vollständig', partial: 'Teilweise bewertbar', unavailable: 'Derzeit nicht prüfbar', error: 'Auswertung fehlgeschlagen', not_run: 'Nicht ausgewertet' }
export const auditBefundStatus = { known_gap: 'Planungslücke', proven_conflict: 'Handlungsbedarf · belegter Konflikt', possible_conflict: 'Möglicher Konflikt', not_evaluable: 'Nicht bewertbar', unknown: 'Unbekannt', missing_data: 'Fehlende Angaben' }

export const zeitGruende = {
  missing_date: 'Einzelnen Terminen fehlt ein ausdrücklich gespeichertes Datum. Die Zuordnung zum Tag ergänzt es nicht.',
  missing_start: 'Eine Anfangszeit fehlt.',
  missing_end: 'Eine Endzeit fehlt. Der nächste Termin ersetzt sie nicht.',
  missing_clock_context: 'Ein gemeinsam belegter Zeitbezug fehlt. Gleiche Uhrzeiten oder derselbe Reisetag reichen dafür nicht.',
  missing_timezone: 'Es liegen nur lokale Uhrzeiten vor. Zeitzone und mögliche Zeitumstellungen sind nicht geklärt.',
  ambiguous_local_time: 'Mehrere belegte Zeitvarianten sind möglich.',
  invalid_local_time: 'Ein Datum oder eine Uhrzeit ist ungültig.',
  conflicting_evidence: 'Zeitangaben widersprechen sich oder können nicht zuverlässig gelesen werden.',
  stale_evidence: 'Die zugrunde liegenden Zeitangaben sind nicht mehr aktuell.',
  incomplete_snapshot: 'Die gespeicherten Einträge oder ihre Zuordnung sind unvollständig.',
  unsupported_role: 'Notizen gelten nicht automatisch als feste Termine.',
  unknown_placement: 'Punkte ohne Tageszuordnung wurden ebenfalls berücksichtigt.',
  duplicate_identity: 'Widersprüchliche Einträge lassen sich nicht eindeutig abgleichen.',
  evaluation_error: 'Die Auswertung ist fehlgeschlagen.',
  work_limit: 'Die Reise überschreitet den Umfang dieser Prüfung. Nicht geprüfte Vergleiche bleiben offen.',
  date_mismatch: 'Ein gespeichertes Termindatum weicht vom angezeigten Reisetag ab. Geprüft wird das gespeicherte Datum.',
  estimate_only: 'Die Zeitangaben beruhen auf einer Schätzung.',
}
