import { kanonisch } from '../direct/bestaetigung'
import { zeitpaarIdentitaet } from '../zeitpaar-identitaet'
import type { AuditFinding, TripAuditReport } from '@/lib/trips/trip-audit-v1/audit'
import type { Zeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import type { Trip } from '@/types/trips'
import type { Kostenbild } from '@/lib/trips/kostenbild'

export type Urteil = 'neu' | 'verschaerft' | 'verbessert' | 'behoben' | 'vorhanden' | 'offen'
type Stand = { reise: Trip; audit: TripAuditReport; zeit: Zeitpruefung | null; kosten: Kostenbild }
type Paar = Zeitpruefung['pairs'][number]
type Zeile = { id: string; urteil: Urteil; fund: AuditFinding; davor?: AuditFinding; danach?: AuditFinding }

function zeitIndex(stand: Stand) {
  const index = new Map<string, Paar>()
  if (!stand.zeit || stand.zeit.coverage.reasons.includes('work_limit')) return index
  const { grouped, unsafe } = zeitpaarIdentitaet(stand.zeit)
  for (const [key, rows] of grouped) {
    const p = rows[0]!
    if (rows.length === 1 && p.itemIds[0] !== p.itemIds[1] && p.itemIds.every(id => !unsafe.has(id))) index.set(key, p)
  }
  return index
}

function zeitUrteil(a?: Paar, b?: Paar): Urteil {
  if (!a || !b || a.ruleId !== b.ruleId || kanonisch(a.basisRefs) !== kanonisch(b.basisRefs) || a.comparisonBasis !== b.comparisonBasis ||
    a.state === 'not_evaluable' || b.state === 'not_evaluable') return 'offen'
  if (a.state === 'no_proven_conflict') return 'neu'
  if (b.state === 'no_proven_conflict') return 'behoben'
  if (a.state !== b.state) return b.state === 'proven_conflict' ? 'verschaerft' : 'verbessert'
  return menge(a.overlapMinutes, b.overlapMinutes)
}

function menge(a: number | null, b: number | null): Urteil {
  if (a === b) return 'vorhanden'
  if (a === null || b === null) return 'offen'
  return b > a ? 'verschaerft' : 'verbessert'
}

function schluessel(f: AuditFinding) {
  const e = f.evidence
  if ('itemIds' in e) return JSON.stringify(['zeit', [...e.itemIds].sort()])
  if ('naechte' in e) return JSON.stringify(['nacht', e.stageId, e.start])
  return f.id
}

function index(stand: Stand) {
  const result = new Map<string, AuditFinding[]>()
  for (const fund of stand.audit.findings) {
    const key = schluessel(fund)
    const rows = result.get(key) ?? []
    rows.push(fund)
    result.set(key, rows)
  }
  return result
}

/** A missing warning needs positive evidence that its original subject was
 * actually tested. Section-wide coverage alone cannot prove that. */
function pruefbar(f: AuditFinding, s: Stand): boolean {
  const e = f.evidence
  if (s.audit.limitReasons.length) return false
  if ('naechte' in e) {
    if (s.audit.sections.find(x => x.domain === 'lodging')?.coverage !== 'complete') return false
    const stage = s.reise.stages.find(x => x.id === e.stageId)
    const start = e.stageId ? stage?.arrivalDate : s.reise.startDate
    const end = e.stageId ? stage?.departureDate : s.reise.endDate
    // A shifted, split or shortened gap is not a removed problem.
    return !!start && !!end && start <= e.start && end >= e.end &&
      !s.audit.findings.some(x => 'naechte' in x.evidence && x.evidence.stageId === e.stageId &&
        x.evidence.start < e.end && e.start < x.evidence.end)
  }
  if (!('status' in e)) return false
  if (e.status === 'budget') return !!s.kosten.budget?.vergleich
  const id = f.refs.itemIds?.[0]
  const item = id && [...s.reise.days.flatMap(d => d.items), ...s.reise.ohneTag].find(i => i.id === id)
  if (!item) return false
  const tag = s.reise.days.find(d => d.id === item.dayId)
  if (e.status === 'termin') return !!tag?.dayDate && !!item.startsOn && tag.dayDate === item.startsOn
  if (e.status === 'grenzen') return !!s.reise.startDate && !!s.reise.endDate && !!item.startsOn && !!item.endsOn
  if (e.status === 'ort') return !!tag?.stageId && tag.stageId === item.stageId && s.reise.stages.some(x => x.id === item.stageId)
  return false
}

function beleg(f: AuditFinding, stand: Stand) {
  const e = f.evidence
  const ids = new Set(f.refs.itemIds)
  const punktDaten = [...stand.reise.days.flatMap(d => d.items), ...stand.reise.ohneTag]
    .filter(p => ids.has(p.id)).map(p => [p.id,p.stageId,p.startsOn,p.startsAt,p.endsOn,p.endsAt])
  const tage = stand.reise.days.filter(d => f.refs.dayIds?.includes(d.id)).map(d => [d.id,d.stageId,d.dayDate])
  const grenzen = 'status' in e && e.status === 'grenzen' ? [stand.reise.startDate,stand.reise.endDate] : []
  return kanonisch([e, f.refs, punktDaten, tage, grenzen])
}

function vergleichen(a: AuditFinding | undefined, b: AuditFinding | undefined, links: Stand, rechts: Stand): Urteil {
  const f = (b ?? a)!
  if (!a || !b) {
    const anderer = a ? rechts : links
    if (f.state === 'not_evaluable' || f.state === 'unknown') return 'offen'
    if (pruefbar(f, anderer)) return a ? 'behoben' : 'neu'
    // Nights after a dated, extended journey were outside the former trip.
    if (!a && 'naechte' in f.evidence && links.reise.endDate && f.evidence.start >= links.reise.endDate &&
      rechts.audit.sections.some(s => s.domain === 'lodging' && s.coverage === 'complete')) return 'neu'
    return 'offen'
  }
  if (a.state !== b.state) return 'offen'
  if ('naechte' in a.evidence && 'naechte' in b.evidence && a.state === 'known_gap') return menge(a.evidence.naechte, b.evidence.naechte)
  if ('status' in a.evidence && a.evidence.status === 'budget') {
    const x = links.kosten.budget?.vergleich, y = rechts.kosten.budget?.vergleich
    if (x && y) return menge(-x.rest, -y.rest)
  }
  if (f.state === 'not_evaluable' || f.state === 'unknown') return 'offen'
  return beleg(a, links) === beleg(b, rechts) ? 'vorhanden' : 'offen'
}

export function befundVergleich(links: Stand, rechts: Stand): Zeile[] {
  const a = index(links), b = index(rechts)
  const x = zeitIndex(links), y = zeitIndex(rechts)
  const rows: Zeile[] = []
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const left = a.get(key) ?? [], right = b.get(key) ?? []
    if (left.length > 1 || right.length > 1) {
      // Segment IDs distinguish rows for display within one snapshot only.
      for (const f of left) rows.push({ id: JSON.stringify(['vorher',f.id]), urteil:'offen', fund:f, davor:f })
      for (const f of right) rows.push({ id: JSON.stringify(['nachher',f.id]), urteil:'offen', fund:f, danach:f })
      continue
    }
    const fund = (right[0] ?? left[0])!
    let urteil: Urteil = 'offen'
    const ausgefallen = [links,rechts].some(s => s.audit.limitReasons.length ||
      s.audit.sections.some(section => section.domain === fund.domain && ['error','not_run'].includes(section.coverage)))
    if (!ausgefallen) {
      if ('itemIds' in fund.evidence) {
        const pair = JSON.stringify([...fund.evidence.itemIds].sort())
        urteil = zeitUrteil(x.get(pair), y.get(pair))
        if (urteil === 'vorhanden' && left[0] && right[0] && beleg(left[0],links) !== beleg(right[0],rechts)) urteil = 'offen'
      } else urteil = vergleichen(left[0], right[0], links, rechts)
    }
    rows.push({ id: key, urteil, fund, davor: left[0], danach: right[0] })
  }
  return rows
}
