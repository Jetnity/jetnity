import { datumKurz } from '@/lib/trips/datum-anzeige'
import type { Trip, TripDay } from '@/types/trips'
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

type AufgeloesterTag = {
  id: string
  tag: TripDay | null
  ort: string | null
}

function tagAufloesen(reise: Trip, id: string): AufgeloesterTag {
  const tag = reise.days.find((eintrag) => eintrag.id === id) ?? null
  const ort = tag?.stageId ? reise.stages.find((etappe) => etappe.id === tag.stageId)?.name ?? null : null
  return { id, tag, ort }
}

function ortNameMehrdeutig(reise: Trip, ort: string): boolean {
  const ids = new Set(reise.stages.filter((etappe) => etappe.name === ort).map((etappe) => etappe.id))
  if (ids.size > 1) return true
  let laeufe = 0
  let imLauf = false
  for (const tag of reise.days) {
    const hier = Boolean(tag.stageId && ids.has(tag.stageId))
    if (hier && !imLauf) laeufe += 1
    imLauf = hier
  }
  return laeufe > 1
}

function tagBrauchtNummer(reise: Trip, eintrag: AufgeloesterTag, geschwister: readonly AufgeloesterTag[]): boolean {
  if (!eintrag.tag) return false
  if (!eintrag.tag.dayDate || !eintrag.ort) return true
  if (ortNameMehrdeutig(reise, eintrag.ort)) return true
  return geschwister.filter((other) => other.tag?.dayDate === eintrag.tag?.dayDate && other.ort === eintrag.ort).length > 1
}

function tagKurz(reise: Trip, eintrag: AufgeloesterTag, geschwister: readonly AufgeloesterTag[]): string {
  if (!eintrag.tag) return 'Reisetag nicht gefunden'
  const teile: string[] = []
  if (tagBrauchtNummer(reise, eintrag, geschwister)) teile.push(`Tag ${eintrag.tag.dayIndex}`)
  teile.push(eintrag.tag.dayDate ? datumKurz(eintrag.tag.dayDate) : 'Datum offen')
  if (eintrag.ort) teile.push(eintrag.ort)
  return teile.join(' · ')
}

/** Sichtbare Tagesbezüge aus gespeicherten Reisetagen. Keine Ableitung aus Befundtext oder Etappendaten. */
export function routeHinweisTagesbezug(finding: AuditFinding, reise: Trip): string | null {
  const ids = finding.refs.dayIds
  if (!ids?.length) return null
  const aufgeloest = ids.map((id) => tagAufloesen(reise, id))
  const texte = aufgeloest.map((eintrag) => tagKurz(reise, eintrag, aufgeloest))
  if (texte.length === 1) return `Reisetag: ${texte[0]}`
  return `Reisetage: ${texte.slice(0, -1).join(', ')} und ${texte.at(-1)}`
}

function aktionFuerTag(reise: Trip, id: string, geschwister: readonly AufgeloesterTag[]): string {
  const ziel = tagAufloesen(reise, id)
  if (!ziel.tag) return 'Reisetag öffnen'
  const nummer = tagBrauchtNummer(reise, ziel, geschwister)
  if (ziel.tag.dayDate && ziel.ort && !nummer) return `Reisetag ${datumKurz(ziel.tag.dayDate)} in ${ziel.ort} öffnen`
  if (ziel.tag.dayDate && ziel.ort) return `Reisetag ${datumKurz(ziel.tag.dayDate)} in ${ziel.ort}, Tag ${ziel.tag.dayIndex} öffnen`
  if (ziel.tag.dayDate) return nummer
    ? `Reisetag ${datumKurz(ziel.tag.dayDate)}, Tag ${ziel.tag.dayIndex} öffnen`
    : `Reisetag ${datumKurz(ziel.tag.dayDate)} öffnen`
  if (ziel.ort) return `Tag ${ziel.tag.dayIndex} in ${ziel.ort} ohne Datum öffnen`
  return `Tag ${ziel.tag.dayIndex} ohne Datum öffnen`
}

export function routeHinweisAktionText(finding: AuditFinding, reise: Trip): string | null {
  if (!finding.aktion) return null
  if (finding.aktion.planZiel?.art === 'item') return 'Planpunkt ansehen'
  if (finding.aktion.planZiel?.art === 'tag') {
    const ids = finding.refs.dayIds ?? []
    const zielId = finding.aktion.planZiel.id
    const geschwister = (ids.includes(zielId) ? ids : [...ids, zielId]).map((id) => tagAufloesen(reise, id))
    return aktionFuerTag(reise, zielId, geschwister)
  }
  if (finding.aktion.preparationZiel) return 'Reisedokumente öffnen'
  return 'Planung öffnen'
}
