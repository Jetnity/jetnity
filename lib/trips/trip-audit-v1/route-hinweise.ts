import type { TripAuditReport } from './audit'

/** Fachlicher Ausschnitt der Routenprüfung. Keine zweite Auswertung. */
const ROUTE_HINWEIS_DOMAINS = ['stays', 'mobility', 'flights', 'time'] as const

const DOMAIN_SET = new Set<string>(ROUTE_HINWEIS_DOMAINS)

/** Reine Filterung des bereits erzeugten Berichts. Reihenfolge, IDs und Originale bleiben. */
export function routeHinweiseAusBericht(bericht: TripAuditReport) {
  return {
    bericht,
    sections: bericht.sections.filter((section) => DOMAIN_SET.has(section.domain)),
    findings: bericht.findings.filter((finding) => DOMAIN_SET.has(finding.domain)),
    fehlendeBereiche: ROUTE_HINWEIS_DOMAINS.filter((domain) => !bericht.sections.some((section) => section.domain === domain)),
  }
}
