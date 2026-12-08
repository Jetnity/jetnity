import type { AttentionAbleitung, AttentionPunkt } from '@/lib/trips/attention'
import { travellerSlots } from '@/lib/readiness/party'
import { officialFehlendeAngabenText } from '@/lib/readiness/bezeichnungen'
import { datumKurz } from '@/lib/trips/datum-anzeige'
import { kalendertagUtc } from '@/lib/trips/tage'
import type { Trip } from '@/types/trips'
import type { AuditFinding, TripAuditReport } from './audit'

function fundTitel(fund: AuditFinding) {
  if (fund.domain === 'entry' && 'status' in fund.evidence && fund.evidence.status === 'missing_traveller_facts') {
    return [fund.title, fund.detail].join(' · ')
  }
  if (fund.domain === 'lodging' && 'start' in fund.evidence) {
    return [fund.title, fund.evidence.stageName, datumKurz(fund.evidence.start)].filter(Boolean).join(' · ')
  }
  if (fund.domain === 'mobility' && fund.refs.sectionId) return `${fund.title} · ${fund.detail}`
  const namen = fund.domain === 'costs' ? [] : fund.items?.flatMap(item => item.title ? [item.title] : []) ?? []
  return [fund.title, ...namen.slice(0, 2)].join(' · ')
}

/** Project the retained findings; overview and report share IDs, evidence and navigation. */
export function naechsteSchritte(attention: AttentionAbleitung, report: TripAuditReport, reise: Trip, heute: string): AttentionAbleitung {
  const befundAm = new Map<string, AuditFinding>()
  const punkte: AttentionPunkt[] = []
  const tage = new Map(reise.days.map(t => [t.id, t.dayDate]))
  const vollErfasst = report.tripId === reise.id && report.evaluation !== 'incomplete' && !report.omittedFindings && !report.limitReasons.length &&
    !report.sections.some(s => s.coverage === 'error' || s.coverage === 'not_run')
  const ersetzt = new Set(vollErfasst ? [...report.findings, ...report.sections].map(b => b.ersetztHinweis) : [])
  const personenOhneNationalitaet = travellerSlots(reise).filter(s => s.applicable && s.missingFacts.includes('nationality'))
  const dokumentBefunde = report.findings.filter(f => 'status' in f.evidence && f.evidence.status === 'missing_traveller_facts')
  const nationalitaetErsetzt = vollErfasst && personenOhneNationalitaet.length > 0 &&
    personenOhneNationalitaet.every(s => dokumentBefunde.some(f => f.refs.travellerClientRef === s.clientRef &&
      'status' in f.evidence && f.evidence.reasons?.includes('nationality')))
  for (const punkt of attention.punkte) {
    if (ersetzt.has(punkt.id)) continue
    // The trip-wide fallback can overlap the per-person nationality findings.
    // Destination, dates and credential-specific official evaluations keep their own scope.
    if (punkt.signal === 'official.insufficient_context' && punkt.fehlenderKontext?.length) {
      const rest = punkt.id === 'official:insufficient_context' && nationalitaetErsetzt
        ? punkt.fehlenderKontext.filter(f => f !== 'nationality') : punkt.fehlenderKontext
      if (!rest.length) continue
      const nurReisekontext = rest.every(f => f === 'travel_dates' || f === 'destination_country' ||
        f === 'origin_country' || f === 'transit_itinerary')
      punkte.push({ ...punkt, fehlenderKontext: rest,
        titel: rest.length === punkt.fehlenderKontext.length ? punkt.titel : `Offizielle Prüfung · ${officialFehlendeAngabenText(rest)}`,
        aktion: nurReisekontext ? null : punkt.aktion })
      continue
    }
    if (['ungeprueft', 'unavailable', 'unknown'].includes(punkt.lage)) punkte.push({ ...punkt, aktion: null })
    else punkte.push(punkt)
  }
  if (report.limitReasons.length || report.sections.some(s => s.coverage === 'error')) {
    punkte.push({ id: 'audit:begrenzt', signal: 'audit.limits', ebene: 'reise', schwere: 'hinweis', lage: 'unavailable',
      titel: 'Die gespeicherten Angaben konnten nur teilweise ausgewertet werden.', aktion: null })
  }
  for (const fund of report.findings) {
    befundAm.set(fund.id, fund)
    const lage = { proven_conflict: 'warning', possible_conflict: 'warning', not_evaluable: 'unavailable',
      missing_data: 'insufficient_context', unknown: 'unknown', known_gap: 'known_gap' } as const
    punkte.push({ id: fund.id, signal: `audit.${fund.domain}`, ebene: fund.domain === 'entry' ? 'person'
      : fund.refs.itemIds?.length ? 'item' : fund.refs.dayIds?.length ? 'tag' : 'reise',
      schwere: fund.state === 'proven_conflict' ? 'blockierend' : 'hinweis', lage: lage[fund.state],
      titel: fundTitel(fund), aktion: fund.aktion ?? null })
  }
  const heuteUtc = kalendertagUtc(heute)
  function rang(punkt: AttentionPunkt): number {
    if (!punkt.aktion || punkt.lage === 'unavailable') return 5
    if (punkt.schwere === 'blockierend') return 0
    const fund = befundAm.get(punkt.id)
    const datum = fund?.frist ?? fund?.refs.dayIds?.map(id => tage.get(id)).find(Boolean)
    const am = datum ? kalendertagUtc(datum) : null
    if (am !== null && heuteUtc !== null && (am >= heuteUtc || fund?.frist) && am - heuteUtc <= 86_400_000) return 1
    if (punkt.lage === 'warning' || punkt.lage === 'known_gap' || punkt.lage === 'stale') return 2
    return punkt.lage === 'insufficient_context' ? 3 : 4
  }
  punkte.sort((a, b) => rang(a) - rang(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const limit = 3
  return { ...attention, punkte, leerstand: punkte.some(p => p.aktion) ? null : attention.leerstand,
    sichtbar: punkte.slice(0, limit), weitere: punkte.slice(limit) }
}
