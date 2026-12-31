'use client'

import { useId, useState } from 'react'
import { Check, ChevronRight, TriangleAlert } from 'lucide-react'
import { tripAuditV1, type AuditFinding, type AuditSection, type TripAuditReport } from '@/lib/trips/trip-audit-v1/audit'
import { auditAbdeckung, auditBereiche, auditBefundStatus } from '@/lib/trips/pruefung-anzeige'
import { datumMitJahr } from '@/lib/trips/datum-anzeige'
import type { AttentionAktion } from '@/lib/trips/attention'
import { cn } from '@/lib/utils'
import type { Trip, TripItem } from '@/types/trips'

const BUTTON = 'inline-flex min-h-11 max-w-full items-center rounded-full border border-input bg-card px-4 py-2 text-left text-sm font-semibold text-foreground hover:bg-muted'
const JE_BEREICH = 6

const VERGLICHEN = {
  instant: 'Verglichen mit Zeitzonen.',
  civil_only: 'Verglichen nach Ortszeiten, ohne Zeitzone.',
  estimate: 'Verglichen nach einer Schätzung.',
  none: null,
} as const

const istWiderspruch = (fund: AuditFinding) => fund.state === 'proven_conflict' || fund.state === 'possible_conflict'

/** Was fehlt, steht als offen da. Nichts wird aus dem Reisetag ergänzt. */
function Zeitpunkt({ datum, uhrzeit }: { datum: string | null; uhrzeit: string | null }) {
  if (!datum && !uhrzeit) return <>offen</>
  const lesbar = datumMitJahr(datum)
  return <>{!datum ? 'Datum offen' : lesbar ? <time dateTime={datum}>{lesbar}</time> : datum}, {uhrzeit ?? 'Uhrzeit offen'}</>
}

type AktionOeffnen = (aktion: AttentionAktion, ausloeser: HTMLElement, fund: string) => void

const mehrereZiele = (fund: AuditFinding) => fund.domain !== 'costs' && fund.aktion?.planZiel?.art === 'item' && (fund.items?.length ?? 0) > 1

function Kopf({ finding }: { finding: AuditFinding }) {
  return (
    <>
      <p className={cn('text-meta', istWiderspruch(finding) ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{auditBefundStatus[finding.state]}</p>
      <h5 className="mt-0.5 text-body font-semibold text-foreground">{finding.title}</h5>
      <p className="mt-0.5 max-w-prose text-body text-muted-foreground">{finding.detail}</p>
    </>
  )
}

/** Die betroffenen Einträge. Mehrere davon öffnen sich einzeln, sonst trägt der Befund den Knopf. */
function Eintraege({ finding, onAktion }: { finding: AuditFinding; onAktion?: AktionOeffnen }) {
  return (
    <ul className="grid gap-1.5 text-meta text-muted-foreground">
      {finding.items?.map((item, index) => {
        const itemId = finding.refs.itemIds?.[index]
        // Für fehlende Preise zählt nur der Eintrag, nicht sein Termin.
        const zeit = finding.domain === 'costs' ? null
          : <>Beginn: <Zeitpunkt datum={item.startsOn} uhrzeit={item.startsAt} /> · Ende: <Zeitpunkt datum={item.endsOn} uhrzeit={item.endsAt} /></>
        return (
          <li key={index}>
            {onAktion && itemId && mehrereZiele(finding) ? (
              <>
                <button type="button" data-schritt-rueckkehr={index} className={BUTTON} onClick={e => onAktion({ art: 'bereich', bereich: 'uebersicht',
                  planZiel: { art: 'item', id: itemId } }, e.currentTarget, finding.id)}>{item.title ?? 'Eintrag ansehen'}</button>
                {zeit ? <p className="mt-1">{zeit}</p> : null}
              </>
            ) : <p><strong className="font-semibold text-foreground">{item.title ?? 'Ohne Bezeichnung'}</strong>{zeit ? <> · {zeit}</> : null}</p>}
          </li>
        )
      })}
    </ul>
  )
}

export function TripAuditFinding({ finding, onAktion, rueckkehr = false }: { finding: AuditFinding; onAktion?: AktionOeffnen; rueckkehr?: boolean }) {
  const verglichen = 'comparisonBasis' in finding.evidence ? VERGLICHEN[finding.evidence.comparisonBasis] : null
  return (
    <li data-audit-fund="" data-audit-rueckkehr={rueckkehr || undefined} className="flex min-w-0 flex-col items-start gap-3 rounded-control bg-muted p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <Kopf finding={finding} />
        {finding.items?.length ? <div className="mt-2"><Eintraege finding={finding} onAktion={onAktion} /></div> : null}
        {verglichen ? <p className="mt-2 text-meta text-muted-foreground">{verglichen}</p> : null}
      </div>
      {finding.aktion && onAktion && !mehrereZiele(finding) ? (
        <button type="button" data-schritt-rueckkehr="oeffnen" className={cn(BUTTON, 'shrink-0')} onClick={e => onAktion(finding.aktion!, e.currentTarget, finding.id)}>
          {finding.aktion.planZiel?.art === 'item' ? 'Eintrag ansehen' : finding.aktion.planZiel?.art === 'tag' ? 'Reisetag öffnen'
            : finding.aktion.preparationZiel ? 'Reisedokumente öffnen' : 'Planung öffnen'}
        </button>
      ) : null}
    </li>
  )
}

/** «Konnte nicht geprüft werden» nur bei einer Grenze oder einem Fehler. Ein Bereich ohne Angaben ist keines von beiden. */
export function auditBerichtStatus(report: Pick<TripAuditReport, 'evaluation' | 'limitReasons' | 'sections'>): string {
  if (report.evaluation === 'incomplete') {
    return report.limitReasons.length || report.sections.some(section => section.coverage === 'error')
      ? 'Ein Teil deines Plans konnte nicht geprüft werden.'
      : 'Für mindestens einen Bereich stehen noch keine Angaben im Plan.'
  }
  return report.evaluation === 'partial' ? 'Ein Teil deines Plans lässt sich noch nicht prüfen.'
    : 'Alle gespeicherten Angaben wurden geprüft.'
}

/**
 * Häkchen nur, wenn der Bereich ganz geprüft ist und der Bericht nichts dazu nennt. Die
 * Einreise bekommt keines: Dort heisst «geprüft» auch, dass ein Visum nötig sein kann.
 */
export function auditBereichUnauffaellig(section: AuditSection, report: Pick<TripAuditReport, 'findings' | 'omittedFindings'>): boolean {
  return section.coverage === 'complete' && section.domain !== 'entry' && report.omittedFindings === 0
    && !report.findings.some(fund => fund.domain === section.domain)
}

/** Gleichlautende Befunde ohne eigene Handlung teilen sich Titel und Text. Jeder bleibt eine eigene Zeile. */
function gleichlautende(befunde: readonly AuditFinding[]): AuditFinding[][] {
  const gruppen = new Map<string, AuditFinding[]>()
  for (const fund of befunde) {
    const schluessel = fund.aktion || !fund.items?.length ? fund.id : JSON.stringify([fund.state, fund.title, fund.detail])
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), fund])
  }
  return [...gruppen.values()]
}

/** Der Bericht ordnet gleiche Befunde nach Kennung. Gelesen werden sie in der Folge der Reisetage. */
function inReisefolge(befunde: readonly AuditFinding[], tage: Trip['days']): AuditFinding[] {
  const nummer = new Map(tage.map(tag => [tag.id, tag.dayIndex]))
  const erster = (fund: AuditFinding) => Math.min(...(fund.refs.dayIds ?? []).map(id => nummer.get(id) ?? Infinity), Infinity)
  return [...new Set(befunde.map(fund => fund.state))].flatMap(state =>
    befunde.filter(fund => fund.state === state).sort((a, b) => erster(a) === erster(b) ? 0 : erster(a) - erster(b)))
}

function Bereich({ section, report, tage, onAktion, rueckkehrFund }: { section: AuditSection; report: TripAuditReport; tage: Trip['days']; onAktion?: AktionOeffnen; rueckkehrFund?: string }) {
  const befunde = inReisefolge(report.findings.filter(fund => fund.domain === section.domain), tage)
  const rueckkehrIndex = befunde.findIndex(fund => fund.id === rueckkehrFund)
  const widerspruch = befunde.some(istWiderspruch)
  const [offen, setOffen] = useState(widerspruch || rueckkehrIndex >= 0)
  const [sichtbar, setSichtbar] = useState(Math.max(JE_BEREICH, rueckkehrIndex + 1))
  const gezeigt = befunde.slice(0, sichtbar)
  // Sagt der einzige Befund schon dasselbe, steht der Satz nicht zweimal da.
  const doppelt = befunde.length === 1 && section.detail === `${befunde[0]!.title}. ${befunde[0]!.detail}`
  return (
    <li>
      <details open={offen} onToggle={ereignis => setOffen(ereignis.currentTarget.open)} data-audit-bereich={section.domain} className="group">
        <summary className="grid min-h-14 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto_auto] [&::-webkit-details-marker]:hidden">
          <h4 className="min-w-0 text-body font-semibold text-foreground">{auditBereiche[section.domain]}</h4>
          <span className="col-start-1 row-start-2 inline-flex min-w-0 items-center gap-1.5 text-meta text-muted-foreground sm:col-start-2 sm:row-start-1">
            {widerspruch ? <TriangleAlert className="h-4 w-4 shrink-0 text-status-achtung" aria-hidden="true" /> : null}
            {auditBereichUnauffaellig(section, report) ? <Check className="h-4 w-4 shrink-0 text-status-ok" strokeWidth={2.5} aria-hidden="true" data-audit-haken="" /> : null}
            <span>{auditAbdeckung[section.coverage]}{befunde.length > 0 ? ` · ${befunde.length} ${befunde.length === 1 ? 'Hinweis' : 'Hinweise'}` : ''}</span>
          </span>
          <ChevronRight className="col-start-2 row-span-2 row-start-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none sm:col-start-3 sm:row-span-1" aria-hidden="true" />
        </summary>
        <div className="grid min-w-0 gap-3 pb-5 pt-1">
          {doppelt ? null : <p className="max-w-prose text-body text-muted-foreground">{section.detail}</p>}
          {gezeigt.length > 0 ? (
            <ul className="grid min-w-0 gap-2">
              {gleichlautende(gezeigt).map(gruppe => gruppe.length === 1
                ? <TripAuditFinding key={gruppe[0]!.id} finding={gruppe[0]!} onAktion={onAktion} rueckkehr={gruppe[0]!.id === rueckkehrFund} />
                : (
                  <li key={gruppe[0]!.id} className="min-w-0 rounded-control bg-muted p-4">
                    <Kopf finding={gruppe[0]!} />
                    <ul className="mt-3 grid gap-3">
                      {gruppe.map(fund => <li key={fund.id} data-audit-fund="" className="min-w-0 border-t border-border pt-3"><Eintraege finding={fund} /></li>)}
                    </ul>
                  </li>
                ))}
            </ul>
          ) : null}
          {befunde.length > JE_BEREICH ? (
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
              {gezeigt.length < befunde.length ? (
                <button type="button" className={BUTTON} onClick={() => setSichtbar(anzahl => anzahl + JE_BEREICH)}>Weitere anzeigen</button>
              ) : null}
              <p aria-live="polite" className="text-meta text-muted-foreground">{gezeigt.length} von {befunde.length} angezeigt.</p>
            </div>
          ) : null}
        </div>
      </details>
    </li>
  )
}

function Results({ report, tage, onAktion, rueckkehrFund }: { report: TripAuditReport; tage: Trip['days']; onAktion?: AktionOeffnen; rueckkehrFund?: string }) {
  return (
    <div className="mt-5 grid min-w-0 gap-4 border-t border-border pt-5">
      <p role="status" className="max-w-prose text-body text-foreground">{auditBerichtStatus(report)}</p>
      {report.limitReasons.length ? (
        <p className="max-w-prose text-body text-muted-foreground">
          {report.omittedFindings > 0 ? `${report.omittedFindings} weitere Hinweise sind nicht enthalten. ` : ''}
          Nicht geprüfte Angaben bleiben offen. Höchstens {report.limits.findings} Hinweise werden angezeigt.
        </p>
      ) : null}
      <ul className="min-w-0 divide-y divide-border border-y border-border">
        {report.sections.map(section => <Bereich key={section.domain} section={section} report={report} tage={tage} onAktion={onAktion} rueckkehrFund={rueckkehrFund} />)}
      </ul>
      <section aria-label="Nicht geprüft" className="min-w-0 pt-1">
        <h4 className="text-body font-semibold text-foreground">Das prüft Jetnity nicht</h4>
        <ul className="mt-1.5 max-w-prose list-disc space-y-1 pl-5 text-meta text-muted-foreground">
          {report.notChecked.map(scope => <li key={scope}>{scope}</li>)}
        </ul>
      </section>
    </div>
  )
}

function CurrentResults({ reise, ungeplantePunkte }: { reise: Trip; ungeplantePunkte?: readonly TripItem[] }) {
  // Intentionally no memo/effect/cache: same-revision and in-place content changes
  // must be reflected on every parent render. This component mounts only on click.
  return <Results report={tripAuditV1(reise, ungeplantePunkte)} tage={reise.days} />
}

/** «Reise prüfen»: der ganze Bericht auf Wunsch. Offene Schritte stehen unter «Noch zu erledigen», nicht hier. */
export default function TripAuditV1Panel({ reise, ungeplantePunkte, bericht, onAktion, rueckkehrFund }: { rueckkehrFund?: string; bericht?: TripAuditReport; onAktion?: AktionOeffnen; reise: Trip; ungeplantePunkte?: readonly TripItem[] }) {
  const [open, setOpen] = useState(Boolean(rueckkehrFund))
  const controls = useId()
  return (
    <section aria-label="Reise prüfen" data-workspace-audit="integrated" className="min-w-0 max-w-full rounded-card border border-border bg-card p-5 [overflow-wrap:anywhere] sm:p-6">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="text-subtitle text-foreground">Passt alles zusammen?</h3>
          <p className="mt-0.5 max-w-prose text-body text-muted-foreground">Jetnity vergleicht Tage, Nächte, Strecken, Zeiten und Dokumente in deinem Plan.</p>
        </div>
        <button type="button" aria-expanded={open} aria-controls={controls} onClick={() => setOpen(value => !value)} className={BUTTON}>
          {open ? 'Prüfung schliessen' : 'Reise prüfen'}
        </button>
      </div>
      <div id={controls} hidden={!open}>
        {open && bericht ? <Results report={bericht} tage={reise.days} onAktion={onAktion} rueckkehrFund={rueckkehrFund} />
          : open ? <CurrentResults reise={reise} ungeplantePunkte={ungeplantePunkte} /> : null}
      </div>
    </section>
  )
}
