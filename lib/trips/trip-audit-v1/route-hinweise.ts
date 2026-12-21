import type { AuditFinding, AuditSection, TripAuditReport } from './audit'

/** Fachlicher Ausschnitt der Routekarte. Keine zweite Auswertung. */
export const ROUTE_HINWEIS_DOMAINS = ['stays', 'mobility', 'flights', 'time'] as const
export type RouteHinweisDomain = (typeof ROUTE_HINWEIS_DOMAINS)[number]

export const ROUTE_HINWEIS_SICHTBAR = 3

export type RouteHinweiseSicht = {
  bericht: TripAuditReport
  sections: AuditSection[]
  findings: AuditFinding[]
  fehlendeBereiche: RouteHinweisDomain[]
}

const DOMAIN_SET = new Set<string>(ROUTE_HINWEIS_DOMAINS)

/** Reine Filterung des bereits erzeugten Berichts. Reihenfolge, IDs und Originale bleiben. */
export function routeHinweiseAusBericht(bericht: TripAuditReport): RouteHinweiseSicht {
  return {
    bericht,
    sections: bericht.sections.filter((section) => DOMAIN_SET.has(section.domain)),
    findings: bericht.findings.filter((finding) => DOMAIN_SET.has(finding.domain)),
    fehlendeBereiche: ROUTE_HINWEIS_DOMAINS.filter((domain) => !bericht.sections.some((section) => section.domain === domain)),
  }
}

/** Einordnung ohne positives Gesamturteil. Globale Grenzen bleiben sichtbar. */
export function routeHinweisEinordnung(sicht: RouteHinweiseSicht): string {
  const { bericht, sections, findings, fehlendeBereiche } = sicht
  const bereichGrenze = sections.some((section) => section.coverage === 'error' || section.coverage === 'not_run')
  if (bericht.limitReasons.length || bericht.omittedFindings > 0 || bereichGrenze || fehlendeBereiche.length > 0) {
    return 'Die Prüfung dieser Verbindungen und Zeitangaben ist unvollständig. Nicht ausgewertete oder nicht enthaltene Angaben bleiben offen. Das ist keine Bestätigung, dass die Reise durchführbar ist.'
  }
  if (bericht.evaluation !== 'complete' || sections.some((section) => section.coverage !== 'complete')) {
    return 'Dein gespeicherter Plan ist in diesen Bereichen nur teilweise bewertbar. Das ist keine Bestätigung, dass die Reise durchführbar ist.'
  }
  if (findings.length === 0) {
    return 'In den ausgewerteten Angaben zu Aufenthalten, Verbindungen, Flügen und Zeiten wurden keine Einzelhinweise ausgegeben. Das ist keine Bestätigung, dass die Reise durchführbar ist.'
  }
  return 'Die Hinweise stammen aus der bestehenden Prüfung deines gespeicherten Plans. Das ist keine Bestätigung, dass die Reise durchführbar ist.'
}

export function routeHinweisVergleichsgrundlage(finding: AuditFinding): string | null {
  if (!('comparisonBasis' in finding.evidence)) return null
  return {
    instant: 'Zeitpunkte',
    civil_only: 'Ortszeiten ohne bestätigte Zeitzone',
    estimate: 'Schätzung',
    none: 'nicht ausreichend',
  }[finding.evidence.comparisonBasis]
}

export function routeHinweisAktionText(finding: AuditFinding): string | null {
  if (!finding.aktion) return null
  if (finding.aktion.planZiel?.art === 'item') return 'Planpunkt ansehen'
  if (finding.aktion.planZiel?.art === 'tag') return 'Reisetag öffnen'
  if (finding.aktion.preparationZiel) return 'Reisedokumente öffnen'
  return 'Planung öffnen'
}
