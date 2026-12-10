import { ungeplantePunkteLesen } from '@/lib/trips/arbeitsbereich'
import { unterkunftAbdeckung, lueckenOhneFahrnaechte, type UnterkunftLuecke } from '@/lib/trips/naechte-abdeckung'
import { flugAbdeckung, type FlugAbschnitt } from '@/lib/trips/flug-abdeckung'
import { mobilitaetsAbdeckung, type Bewegungskante } from '@/lib/mobility/kanten'
import { f05AdjustFlightKnownGap, type F05FlightGapAdjustment } from './f05-ground-flight'
import { tripZeitpruefung, type Zeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import { AUDIT_LIMITS, boundedSnapshot, lodgingBudget, snapshotProblem } from './limits'
import { istGebucht } from '@/lib/trips/buchung'
import { datumKurz, mitSatzpunkt } from '@/lib/trips/datum-anzeige'
import type { Trip, TripItem } from '@/types/trips'

import type { AttentionAktion } from '@/lib/trips/attention'
import { aufenthaltsBelege, kantenBeleg, aufenthaltePruefen, flugteilePruefen, kostenPruefen, reisendePruefen, type AuditKontext } from './workspace-befunde'

export type AuditDomain = 'lodging' | 'time' | 'flights' | 'mobility' | 'stays' | 'costs' | 'entry'
type Source = 'unterkunftAbdeckung' | 'tripZeitpruefung' | 'flugAbdeckung' | 'mobilitaetsAbdeckung' | 'aufenthalte' | 'kostenbild' | 'reisevorbereitung'
type State = 'known_gap' | 'proven_conflict' | 'possible_conflict' | 'not_evaluable' | 'unknown' | 'missing_data'
type Coverage = 'complete' | 'partial' | 'unavailable' | 'error' | 'not_run'
type Pair = Zeitpruefung['pairs'][number]
export type AuditItemDetails = Pick<TripItem, 'startsOn' | 'startsAt' | 'endsOn' | 'endsAt'> & {
  title: string | null
}
export type AuditFinding = {
  id: string
  domain: AuditDomain
  state: State
  title: string
  detail: string
  source: Source
  refs: { travellerClientRef?: string; stageId?: string; itemIds?: string[]; dayIds?: string[]; sectionId?: string }
  ersetztHinweis?: string
  frist?: string
  aktion?: AttentionAktion
  items?: AuditItemDetails[]
  evidence: UnterkunftLuecke | Pair | { status: string; date?: string | null; reasons?: string[] }
}
export type AuditSection = {
  ersetztHinweis?: string
  domain: AuditDomain
  source: Source
  coverage: Coverage
  detail: string
  reasons: string[]
}
export type TripAuditReport = {
  contractVersion: 'trip-audit/v1' | 'trip-audit/v2'
  claimScope: 'stored_plan_only'
  tripId: string | null
  evaluation: 'complete' | 'partial' | 'incomplete'
  sections: AuditSection[]
  findings: AuditFinding[]
  findingCount: number
  omittedFindings: number
  limits: typeof AUDIT_LIMITS
  limitReasons: string[]
  time: {
    contractVersion: Zeitpruefung['contractVersion']
    coverage: Zeitpruefung['coverage']
    pairCounts: Record<Pair['state'], number>
  } | null
  notChecked: readonly string[]
}

const DOMAINS: readonly [AuditDomain, Source][] = [
  ['lodging', 'unterkunftAbdeckung'], ['time', 'tripZeitpruefung'],
  ['flights', 'flugAbdeckung'], ['mobility', 'mobilitaetsAbdeckung'],
]
const NOT_CHECKED = [
  'Einreise, Visa, offizielle Anforderungen, Sicherheit und Gesundheit',
  'Wetter, externe Fahr- und Flugpläne, Pünktlichkeit und tatsächliche Durchführung',
  'Anbieter, Preise, Verfügbarkeit und tatsächliche Buchungs- oder Ticketbestätigung',
  'Zahlungen und Vertragsbedingungen',
] as const
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0
const OFFEN_HINWEIS = 'Offene Abschnitte sind keine Aufforderung zu einer Buchung; die passende Reiseart bleibt deine Entscheidung.'
const naechte = (anzahl: number | null) => `${anzahl ?? 'unbekannt viele'} ${anzahl === 1 ? 'Nacht' : 'Nächte'}`

function abschnitte(selected: number, booked: number): string {
  if (selected === 0 && booked === 0) return 'Noch kein Abschnitt ausgewählt oder von dir als gebucht markiert.'
  return `${selected} ${selected === 1 ? 'Abschnitt' : 'Abschnitte'} ausgewählt; ${booked} von dir als gebucht markiert.`
}

/** Wording only; the counts are the canonical coverage of `tripZeitpruefung`. */
function zeitDetail(coverage: Zeitpruefung['coverage']): string {
  const schluss = 'Kein Gesamturteil über die Reise.'
  if (coverage.eligiblePairs === null) return `Die gespeicherten Zeiten konnten nicht ausgewertet werden. ${schluss}`
  if (coverage.state === 'not_run' && coverage.eligiblePairs === 0 && coverage.unassessedEvents === 0) {
    return `Noch nichts zu vergleichen: Im Plan stehen keine zwei Planpunkte mit festen Zeiten. ${schluss}`
  }
  const teile = [coverage.evaluatedPairs === 0
    ? 'Noch kein Zeitvergleich bewertet'
    : `${coverage.evaluatedPairs} ${coverage.evaluatedPairs === 1 ? 'Zeitvergleich' : 'Zeitvergleiche'} zwischen Planpunkten bewertet`]
  if (coverage.unevaluablePairs !== 0) teile.push(`${coverage.unevaluablePairs ?? 'unbekannt viele'} nicht bewertbar`)
  if (coverage.unassessedEvents !== 0) {
    teile.push(`${coverage.unassessedEvents ?? 'unbekannt viele'} ${coverage.unassessedEvents === 1 ? 'Zeitangabe' : 'Zeitangaben'} nicht einbezogen`)
  }
  return `${teile.join('; ')}. ${schluss}`
}
const id = (domain: AuditDomain, key: unknown) => JSON.stringify(['trip-audit/v1', domain, key])

/** Display only, from the validated bounded snapshot. Never use identity as a
 * missing name, infer a date from placement, or derive booking/timezone facts.
 */
export function storedItemDetails(item?: TripItem): AuditItemDetails {
  const title = item?.title?.trim()
  return {
    title: title && title !== item?.id ? title : null,
    startsOn: item?.startsOn ?? null, startsAt: item?.startsAt ?? null,
    endsOn: item?.endsOn ?? null, endsAt: item?.endsAt ?? null,
  }
}

/** Status mapping only; the caller supplies canonical determinations. In
 * particular covered_by_flight can never become a missing ground transfer.
 */
export function connectionFindingState(status: Bewegungskante['status'], determinable: boolean, date: string | null): State | null {
  if (!determinable || status === 'unknown') return 'unknown'
  if (status !== 'open') return null
  return date ? 'known_gap' : 'unknown'
}

/** Lossless pair evidence. No inference from times, labels or timezone guesses. */
export function temporalFinding(pair: Pair, days: string[]): AuditFinding | null {
  if (pair.state === 'no_proven_conflict') return null
  return {
    id: id('time', pair.eventIds), domain: 'time', state: pair.state,
    title: pair.state === 'proven_conflict' ? 'Belegter Konflikt im gespeicherten Plan'
      : pair.state === 'possible_conflict' ? 'Möglicher zeitlicher Konflikt' : 'Zeitlicher Vergleich nicht bewertbar',
    detail: pair.state === 'possible_conflict'
      ? 'Die gespeicherten Zeiten können sich überschneiden. Ein möglicher Konflikt ist nicht bewiesen.'
      : pair.state === 'proven_conflict' ? 'Die kanonische Zeitprüfung belegt eine Überschneidung dieser Planpunkte.'
        : 'Die gespeicherten Angaben reichen für diesen Vergleich nicht aus.',
    source: 'tripZeitpruefung', refs: { itemIds: [...pair.itemIds], dayIds: days }, evidence: pair,
  }
}

/** On-demand projection; no clock, I/O, persistence, mutation or revision cache.
 * An omitted/empty override has the SAME fallback semantics as the workspace.
 */
export function tripAuditV1(reise: Trip, ohneTag?: readonly TripItem[], kontext?: AuditKontext): TripAuditReport {
  const report: TripAuditReport = {
    contractVersion: kontext ? 'trip-audit/v2' : 'trip-audit/v1', claimScope: 'stored_plan_only', tripId: null,
    evaluation: 'incomplete', sections: [], findings: [], findingCount: 0, omittedFindings: 0,
    limits: { ...AUDIT_LIMITS }, limitReasons: [], time: null, notChecked: [...NOT_CHECKED],
  }
  const domains: typeof DOMAINS = kontext ? [...DOMAINS, ['stays', 'aufenthalte'], ['costs', 'kostenbild'], ['entry', 'reisevorbereitung']] : DOMAINS
  function unavailable(reason: string): TripAuditReport {
    report.limitReasons.push(reason)
    report.sections = domains.map(([domain, source]) => ({ domain, source, coverage: 'not_run',
      detail: 'Dieser Reisebestand konnte nicht vollständig ausgewertet werden.', reasons: [reason] }))
    return report
  }
  let view: Trip
  try {
    const bound = boundedSnapshot(reise) ?? boundedSnapshot(ohneTag)
    if (bound) return unavailable(bound)
    const selected = ungeplantePunkteLesen(reise, ohneTag)
    // A projection, not a write to Trip. Every reader sees exactly the inventory
    // already chosen by the workspace, including the temporal adapter's own list.
    view = { ...reise, ohneTag: [...selected] }
    const problem = snapshotProblem(view, selected)
    if (problem) return unavailable(problem)
    report.tripId = view.id
  } catch {
    return unavailable('invalid_snapshot')
  }

  // One local view of the already bounded inventory, not another item registry.
  const items = [...view.days.flatMap(day => day.items), ...view.ohneTag]
  const belege = kontext ? aufenthaltsBelege(view, items) : null
  const prioritaet = (fund: AuditFinding) => {
    const rang = { proven_conflict: 0, known_gap: 1, possible_conflict: 2, missing_data: 3, unknown: 4, not_evaluable: 5 }
    return rang[fund.state]
  }
  const passenderTag = (datum: string | null, stageId?: string | null) => {
    const treffer = view.days.filter(d => datum && d.dayDate === datum && (!stageId || d.stageId === stageId))
    return treffer.length === 1 ? [treffer[0]!.id] : []
  }
  const itemIndex = new Map(items.map(item => [item.id, item]))
  function add(finding: AuditFinding) {
    if (kontext && !finding.aktion && finding.domain !== 'costs' && finding.domain !== 'entry' && finding.state !== 'not_evaluable' && (finding.state !== 'unknown' || finding.refs.itemIds?.length)) {
      const itemId = finding.refs.itemIds?.[0]
      const tagId = finding.refs.dayIds?.[0]
      if (itemId || tagId) finding = { ...finding, aktion: { art: 'bereich', bereich: 'uebersicht',
        planZiel: itemId ? { art: 'item', id: itemId } : { art: 'tag', id: tagId! } } }
    }
    report.findingCount++
    let index = report.findings.length
    if (index >= AUDIT_LIMITS.findings) {
      report.omittedFindings++
      if (!kontext) return
      const worst = report.findings.reduce((i, f, j, list) => prioritaet(f) > prioritaet(list[i]!) ? j : i, 0)
      if (prioritaet(finding) >= prioritaet(report.findings[worst]!)) return
      index = worst
    }
    report.findings[index] = { ...finding, items: finding.refs.itemIds?.map(itemId => storedItemDetails(itemIndex.get(itemId))) }
  }
  function section(domain: AuditDomain, source: Source, run: () => Omit<AuditSection, 'domain' | 'source'>) {
    try { report.sections.push({ domain, source, ...run() }) }
    catch {
      report.sections.push({ domain, source, coverage: 'error', detail: 'Dieser Bereich konnte nicht ausgewertet werden.', reasons: ['evaluation_error'] })
    }
  }

  section('lodging', 'unterkunftAbdeckung', () => {
    const budget = lodgingBudget(view)
    if (budget) {
      report.limitReasons.push(budget)
      return { coverage: 'not_run', detail: 'Der Umfang der Unterkunftszeiträume überschreitet die Auswertungsgrenze.', reasons: [budget] }
    }
    const result = unterkunftAbdeckung(view, view.ohneTag)
    const unknown = result.aufenthalte.filter(stay => stay.status === 'unknown'
      || (view.stages.length > 0 && !stay.item.stageId)
      || (kontext && stay.item.stageId && !view.stages.some(stage => stage.id === stay.item.stageId)))
    const perioden = kontext ? result.zeitraeume.filter(z => z.stageId).sort((a,b) => compare(a.start,b.start)) : []
    const ueberlappendeEtappen = perioden.some((z, i) => i > 0 && perioden[i - 1]!.end > z.start)
    const safeGaps = result.bekannt && unknown.length === 0 && !ueberlappendeEtappen
    if (ueberlappendeEtappen) add({ id: id('lodging', 'etappendaten'), domain: 'lodging', state: 'possible_conflict',
      title: 'Die Zeiträume deiner Aufenthalte überschneiden sich', detail: 'Welche Nacht zu welchem Aufenthalt gehört, ist teilweise offen.',
      source: 'unterkunftAbdeckung', refs: {}, evidence: { status: 'stage_overlap' } })
    for (const stay of [...unknown].sort((a, b) => compare(a.item.id, b.item.id))) add({
      id: id('lodging', ['stay', stay.item.id]), domain: 'lodging', state: 'unknown', source: 'unterkunftAbdeckung',
      title: 'Unterkunftszeitraum oder Zuordnung unbekannt',
      detail: 'Dieser Aufenthalt lässt keine vollständige Aussage über fehlende Unterkunftsnächte zu.',
      refs: { itemIds: [stay.item.id], ...(stay.item.stageId ? { stageId: stay.item.stageId } : {}) },
      evidence: { status: stay.status, reasons: ['incomplete_stay'] },
    })
    const luecken = belege ? result.luecken.flatMap(luecke => luecke.stageId ? [luecke]
      : lueckenOhneFahrnaechte([luecke], belege.fahrnaechte)) : result.luecken
    if (kontext) {
      // Overlapping accommodation dates are certain; a conflict for the same traveller is not.
      const stays = result.aufenthalte.filter(s => s.status !== 'unknown' && s.start && s.end)
        .sort((a, b) => compare(a.start!, b.start!) || compare(a.item.id, b.item.id))
      let vorher: typeof stays[number] | undefined
      for (const stay of stays) {
        if (vorher && stay.start! < vorher.end!) add({ id: id('lodging', ['overlap', vorher.item.id, stay.item.id]),
          domain: 'lodging', state: 'possible_conflict', source: 'unterkunftAbdeckung',
          title: 'Zwei Unterkünfte überschneiden sich', detail: 'Beide Aufenthalte enthalten dieselbe Nacht. Prüfe, ob das für deine Reise so geplant ist.',
          refs: { itemIds: [vorher.item.id, stay.item.id] }, evidence: { status: 'overlap' } })
        if (!vorher || stay.end! > vorher.end!) vorher = stay
      }
    }
    const uebergang = (gap: UnterkunftLuecke) => result.bekannt && gap.stageId == null && view.stages.length > 0
    const uebergangsNaechte = luecken.filter(uebergang).reduce((summe, gap) => summe + gap.naechte, 0)
    const zuordnungUnbekannt = view.stages.length > 1 && !result.bekannt
    const unterwegs = result.luecken.reduce((n, g) => n + g.naechte, 0) - luecken.reduce((n, g) => n + g.naechte, 0)
    const nachtHinweis = unterwegs ? ` ${naechte(unterwegs)} mit gespeicherter Verbindung über Nacht.` : ''
    const aussenHinweis = result.ausserhalb.length === 0
      ? ''
      : ` ${result.ausserhalb.length} ${result.ausserhalb.length === 1 ? 'Etappenzeitraum liegt' : 'Etappenzeiträume liegen'} ausserhalb der Reise und ${result.ausserhalb.length === 1 ? 'zählt' : 'zählen'} nicht als zusätzliche Reisenächte.`
    if (safeGaps) for (const gap of luecken) {
      if (uebergang(gap)) {
        add({
          id: id('lodging', ['transition', gap.start, gap.end]), domain: 'lodging', state: 'unknown',
          title: 'Übergangsnacht ohne Unterkunftszuordnung',
          detail: `${datumKurz(gap.start)} bis ${datumKurz(gap.end)} · ${naechte(gap.naechte)} ausserhalb der Etappen. Daraus folgt keine Hotelpflicht und keine Buchung.`,
          source: 'unterkunftAbdeckung', refs: {}, evidence: { ...gap },
        })
        continue
      }
      add({
        id: id('lodging', [gap.stageId, gap.start, gap.end]), domain: 'lodging', state: 'known_gap',
        title: 'Geplante Unterkunftsnacht fehlt',
        detail: `${gap.stageName ?? 'Reise'}: ${datumKurz(gap.start)} bis ${datumKurz(gap.end)} · ${gap.naechte} ${gap.naechte === 1 ? 'Nacht' : 'Nächte'} ohne zugeordnete Unterkunft im Plan.`,
        source: 'unterkunftAbdeckung', refs: { ...(gap.stageId ? { stageId: gap.stageId } : {}), ...(kontext ? { dayIds: passenderTag(gap.start, gap.stageId) } : {}) }, evidence: { ...gap },
      })
    }
    const lodgingComplete = safeGaps && uebergangsNaechte === 0 && !zuordnungUnbekannt
    return {
      ...(lodgingComplete && result.luecken.length > 0 ? { ersetztHinweis: 'coverage:unterkunft' } : {}),
      coverage: lodgingComplete ? 'complete' : result.bekannt || zuordnungUnbekannt ? 'partial' : 'unavailable',
      detail: lodgingComplete
        ? `${result.naechteGesamt} ${result.naechteGesamt === 1 ? 'geplante Nacht' : 'geplante Nächte'}; ${result.naechteAusgewaehlt} mit ausgewählter Unterkunft; ${result.naechteGebucht} von dir als gebucht markiert. Keine externe Buchungsbestätigung geprüft.${aussenHinweis}${nachtHinweis}`
        : safeGaps && uebergangsNaechte > 0
          ? `${naechte(result.naechteGesamt)} im Reisekalender; ${uebergangsNaechte} davon Übergang ohne Unterkunftszuordnung und ohne angenommene Hotelpflicht; ${result.naechteAusgewaehlt} mit ausgewählter Unterkunft; ${result.naechteGebucht} von dir als gebucht markiert. Keine externe Buchungsbestätigung geprüft.${aussenHinweis}${nachtHinweis}`
          : zuordnungUnbekannt && result.kalenderNaechte !== null
            ? `${naechte(result.kalenderNaechte)} ${result.kalenderNaechte === 1 ? 'steht' : 'stehen'} im Reisekalender. Zu welcher Etappe sie gehören, steht noch nicht fest. Daraus folgt keine Hotelpflicht.`
            : 'Unterkunftsstand teilweise oder unbekannt. Fehlende Zeiträume oder Zuordnungen erlauben keine vollständige Nachtbilanz.',
      reasons: lodgingComplete ? [] : ['incomplete_lodging'],
    }
  })

  section('time', 'tripZeitpruefung', () => {
    const result = tripZeitpruefung(view, view.ohneTag)
    const pairCounts: Record<Pair['state'], number> = { proven_conflict: 0, possible_conflict: 0, not_evaluable: 0, no_proven_conflict: 0 }
    const days = new Map(result.events.map(event => [event.id, event.dayId]))
    for (const pair of result.pairs) {
      pairCounts[pair.state]++
      const dayIds = [...new Set(pair.eventIds.flatMap(eventId => days.get(eventId) ? [days.get(eventId)!] : []))].sort(compare)
      const finding = temporalFinding(pair, dayIds)
      if (finding) add(finding)
    }
    kontext?.zeitGeprueft?.(result)
    report.time = { contractVersion: result.contractVersion, coverage: { ...result.coverage, reasons: [...result.coverage.reasons] }, pairCounts }
    if (result.coverage.reasons.includes('work_limit')) report.limitReasons.push('temporal_work_limit')
    return { coverage: result.coverage.state,
      detail: zeitDetail(result.coverage),
      reasons: [...result.coverage.reasons] }
  })

  function connections(domain: 'flights' | 'mobility', source: Source, determinable: boolean,
    connections: readonly (FlugAbschnitt | Bewegungskante)[], unassigned: readonly TripItem[],
    adjustFlightGap?: (segment: FlugAbschnitt) => F05FlightGapAdjustment,
    besuche = { selected: 0, booked: 0, unknown: false }): Omit<AuditSection, 'domain' | 'source'> {
    let unknown = !determinable || unassigned.length > 0 || besuche.unknown
    let { selected, booked } = besuche
    let groundCount = 0
    let offen = 0
    for (const connection of [...connections].sort((a, b) => compare(a.id, b.id))) {
      const raw = connectionFindingState(connection.status, determinable && unassigned.length === 0, connection.date)
      const adjustment: F05FlightGapAdjustment = raw === 'known_gap' && domain === 'flights' && adjustFlightGap
        ? adjustFlightGap(connection as FlugAbschnitt)
        : { kind: 'keep' }
      const state = adjustment.kind === 'keep' ? raw : 'unknown'
      selected += Number(connection.status === 'selected')
      booked += Number(connection.status === 'booked')
      if (!state) continue
      if (state === 'unknown') unknown = true
      const place = `${connection.originName} → ${connection.destinationName} · ${connection.date ? datumKurz(connection.date) : 'Datum unbekannt'}`
      if (adjustment.kind === 'ground') {
        groundCount += 1
        add({ id: id(domain, connection.id), domain, state, source,
          title: 'Bodenverbindung geplant, Flugbedarf nicht belegt',
          detail: `${mitSatzpunkt(place)} Im Plan ist eine Bodenverbindung für diesen Abschnitt gespeichert. Ob ein Flug nötig ist, ist nicht belegt. ${adjustment.userMarkedBooked ? 'Die Bodenverbindung ist von dir als gebucht markiert. ' : 'Die Bodenverbindung ist ausgewählt, nicht als gebucht markiert. '}Das ist keine Anbieterbestätigung.`,
          refs: { sectionId: connection.id, itemIds: [adjustment.itemId] },
          evidence: { status: 'open', date: connection.date, reasons: [adjustment.userMarkedBooked ? 'ground_user_marked_booked' : 'ground_selected', 'flight_necessity_unknown'] } })
        continue
      }
      offen += 1
      add({ id: id(domain, connection.id), domain, state, source,
        title: state === 'unknown' ? 'Verbindung nicht vollständig bewertbar'
          : domain === 'flights' ? 'Kein Flug für diesen Abschnitt im Plan' : 'Keine Verbindung für diesen Abschnitt im Plan',
        detail: mitSatzpunkt(place),
        refs: { sectionId: connection.id, ...(kontext && connection.date
          ? { dayIds: passenderTag(connection.date) } : {}) },
        evidence: adjustment.kind === 'withhold'
          ? { status: connection.status, date: connection.date, reasons: ['flight_obligation_not_established'] }
          : { status: connection.status, date: connection.date } })
    }
    if (unassigned.length) add({ id: id(domain, 'unassigned'), domain, state: 'unknown', source,
      title: 'Planpunkte nicht eindeutig zugeordnet', detail: `${unassigned.length} gespeicherte Planpunkte lassen sich keinem Abschnitt eindeutig zuordnen.`,
      refs: { itemIds: unassigned.map(item => item.id).sort(compare) }, evidence: { status: 'unassigned' } })
    const groundSentence = groundCount > 0
      ? `${groundCount} ${groundCount === 1 ? 'Abschnitt hat eine gespeicherte Bodenverbindung' : 'Abschnitte haben eine gespeicherte Bodenverbindung'}; ein Flugbedarf ist daraus nicht belegt. `
      : ''
    const zaehlung = domain === 'mobility' && unknown && !selected && !booked && (unassigned.length || besuche.unknown)
      ? 'Wie viele Abschnitte ausgewählt oder als gebucht markiert sind, ist noch offen.'
      : abschnitte(selected, booked)
    return { coverage: !determinable ? 'unavailable' : unknown ? 'partial' : 'complete',
      detail: `${zaehlung} ${groundSentence}${unknown ? 'Die Zuordnung ist nicht vollständig bewertbar. ' : ''}${offen > 0 ? `${OFFEN_HINWEIS} ` : ''}Keine externe Bestätigung geprüft.`,
      reasons: unknown ? ['incomplete_connections'] : [] }
  }
  section('flights', 'flugAbdeckung', () => {
    if (belege) {
      return flugteilePruefen(view, items, belege, add)
    }
    const result = flugAbdeckung(view, view.ohneTag)
    let readMobility: ReturnType<typeof mobilitaetsAbdeckung> | null = null
    try { readMobility = mobilitaetsAbdeckung(view, view.ohneTag) } catch { readMobility = null }
    const mobility = readMobility
    if (!mobility) {
      return connections('flights', 'flugAbdeckung', result.bestimmbar, result.abschnitte, result.unzugeordnet)
    }
    return connections('flights', 'flugAbdeckung', result.bestimmbar, result.abschnitte, result.unzugeordnet,
      (segment) => f05AdjustFlightKnownGap(segment, result, mobility))
  })
  section('mobility', 'mobilitaetsAbdeckung', () => {
    const result = mobilitaetsAbdeckung(view, view.ohneTag)
    if (belege) {
      // The canonical edge uses the arrival date. A night ferry may depart
      // the day before. Count each actual visit transition once, including returns.
      const bestaetigt = new Set<TripItem>()
      const uebergaenge = belege.uebergaenge
      const ersetzteKanten = new Set(uebergaenge.map(u => `connection:${u.von.stage.id}:${u.nach.stage.id}`))
      const rest = result.kanten.filter(k => {
        if (ersetzteKanten.has(k.id)) return false
        if (belege.mitTagen.length && k.art !== 'connection') {
          const besuch = k.art === 'return' ? belege.mitTagen.at(-1)! : belege.mitTagen[0]!
          return k.id === `${k.art}:${besuch.stage.id}`
        }
        return true
      })
      const kanten = rest.map(k => {
        if (!k.date) return k
        const kandidaten = belege.wege.filter(w => kantenBeleg(view, k, w, belege))
        const offen = { ...k, status: 'unknown' as const, mobilityItem: null, flightItem: null }
        // A name can keep an incomplete candidate open, but cannot confirm it.
        const moeglich = belege.wege.filter(({ teil }) =>
          (!teil.ab?.name || teil.ab.name.trim().toLocaleLowerCase('de-CH') === k.originName.trim().toLocaleLowerCase('de-CH')) &&
          (!teil.an?.name || teil.an.name.trim().toLocaleLowerCase('de-CH') === k.destinationName.trim().toLocaleLowerCase('de-CH')))
        const kandidat = kandidaten.length === 1 ? kandidaten[0] : undefined
        if (!kandidat) return k.mobilityItem || kandidaten.length || moeglich.length ? offen : k
        const konkurrenz = moeglich.some(w => {
          const datum = k.art === 'return' ? w.teil.ab?.datum : w.teil.an?.datum
          return w !== kandidat && (!datum || datum === k.date)
        })
        if (konkurrenz || result.unzugeordnet.some(i => i !== kandidat.item && (!i.startsOn || i.startsOn === k.date)) ||
          items.some(i => i.kind === 'flight' && i !== kandidat.item && i.startsOn === k.date)) return offen
        if (k.mobilityItem) return kandidat.item === k.mobilityItem ? k : offen
        if (kandidat.item.kind !== 'flight') return offen
        const flug = kandidat.item
        const status: Bewegungskante['status'] = istGebucht(flug) ? 'booked' : 'selected'
        return { ...k, status, flightItem: flug }
      })
      let selected = 0, booked = 0
      for (const { weg } of uebergaenge) {
        if (!weg) continue
        bestaetigt.add(weg.item)
        if (istGebucht(weg.item)) booked++
        else selected++
      }
      return connections('mobility', 'mobilitaetsAbdeckung', result.bestimmbar, kanten,
        result.unzugeordnet.filter(item => !bestaetigt.has(item)), undefined,
        { selected, booked, unknown: uebergaenge.some(u => u.unklar) || kanten.some(k => k.status === 'unknown') })
    }
    return connections('mobility', 'mobilitaetsAbdeckung', result.bestimmbar, result.kanten, result.unzugeordnet)
  })
  if (kontext && belege) {
    report.notChecked = ['Rechtliche Beurteilung der Einreise, Sicherheit und Gesundheit', ...NOT_CHECKED.slice(1)]
    section('stays', 'aufenthalte', () => aufenthaltePruefen(view, items, belege, add))
    section('costs', 'kostenbild', () => kostenPruefen(view, kontext, add))
    section('entry', 'reisevorbereitung', () => reisendePruefen(view, kontext, add))
  }
  if (report.omittedFindings) report.limitReasons.push('output_limit')
  report.evaluation = report.limitReasons.length || report.sections.some(s => s.coverage === 'error' || s.coverage === 'not_run')
    ? 'incomplete' : report.sections.some(s => s.coverage !== 'complete') ? 'partial' : 'complete'
  // Fixed domain order above, lexical order within domain; no priority score.
  report.findings.sort((a, b) => (kontext ? prioritaet(a) - prioritaet(b) : 0) || domains.findIndex(d => d[0] === a.domain) - domains.findIndex(d => d[0] === b.domain) || compare(a.id, b.id))
  return report
}
