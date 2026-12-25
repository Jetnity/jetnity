'use client'

import { useId, useState } from 'react'
import { tripAuditV1, type AuditFinding, type AuditSection, type TripAuditReport } from '@/lib/trips/trip-audit-v1/audit'
import { auditAbdeckung, auditBereiche, auditBefundStatus } from '@/lib/trips/pruefung-anzeige'
import { datumMitJahr } from '@/lib/trips/datum-anzeige'
import type { AttentionAktion } from '@/lib/trips/attention'
import type { Trip, TripItem } from '@/types/trips'

const BUTTON = 'inline-flex min-h-11 max-w-full items-center rounded-full border border-input bg-card px-4 py-2 text-left text-sm font-semibold text-foreground hover:bg-muted'
const PAGE_SIZE = 6

function Tag({ wert }: { wert: string | null }) {
  if (!wert) return <>Datum offen</>
  const lesbar = datumMitJahr(wert)
  return lesbar ? <time dateTime={wert}>{lesbar}</time> : <>{wert}</>
}

type AktionOeffnen = (aktion: AttentionAktion, ausloeser: HTMLElement, fund: string) => void

export function TripAuditFinding({ finding, onAktion, rueckkehr = false }: { finding: AuditFinding; onAktion?: AktionOeffnen; rueckkehr?: boolean }) {
  const mehrereAktionen = finding.domain !== 'costs' && finding.aktion?.planZiel?.art === 'item' && (finding.items?.length ?? 0) > 1
  const pair = 'comparisonBasis' in finding.evidence ? finding.evidence : null
  return (
    <li data-audit-fund="" data-audit-rueckkehr={rueckkehr || undefined} className="min-w-0 rounded-control bg-muted p-4">
      <p className="text-meta text-muted-foreground">{auditBefundStatus[finding.state]}</p>
      <h5 className="mt-0.5 text-body font-semibold text-foreground">{finding.title}</h5>
      <p className="mt-0.5 text-body text-muted-foreground">{finding.detail}</p>
      {finding.items?.length ? (
        <ul className="mt-2 space-y-2 text-meta text-muted-foreground">
          {finding.items.map((item, index) => (
            <li key={finding.refs.itemIds?.[index] ?? index}>
              {onAktion && finding.refs.itemIds?.[index] && mehrereAktionen ? (
                <button type="button" data-schritt-rueckkehr={index} className={BUTTON} onClick={e => onAktion({ art: 'bereich', bereich: 'uebersicht',
                  planZiel: { art: 'item', id: finding.refs.itemIds![index]! } }, e.currentTarget, finding.id)}>{item.title ?? 'Eintrag ansehen'}</button>
              ) : <p className="font-semibold text-foreground">{item.title ?? 'Ohne Bezeichnung'}</p>}
              <p>Beginn: <Tag wert={item.startsOn} /> · {item.startsAt ?? 'Uhrzeit offen'}</p>
              <p>Ende: <Tag wert={item.endsOn} /> · {item.endsAt ?? 'Uhrzeit offen'}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {pair ? (
        <p className="mt-2 text-meta text-muted-foreground">
          Verglichen: {{ instant: 'Zeitpunkte', civil_only: 'Ortszeiten ohne bestätigte Zeitzone', estimate: 'Schätzung', none: 'nicht ausreichend' }[pair.comparisonBasis]}.
        </p>
      ) : null}
      {finding.aktion && onAktion && !mehrereAktionen ? (
        <button type="button" data-schritt-rueckkehr="oeffnen" className={`${BUTTON} mt-3`} onClick={e => onAktion(finding.aktion!, e.currentTarget, finding.id)}>
          {finding.aktion.planZiel?.art === 'item' ? 'Eintrag ansehen' : finding.aktion.planZiel?.art === 'tag' ? 'Reisetag öffnen'
            : finding.aktion.preparationZiel ? 'Reisedokumente öffnen' : 'Planung öffnen'}
        </button>
      ) : null}
    </li>
  )
}

/** «Grenze oder Fehler» only when one exists; a section with nothing to evaluate yet is neither. */
export function auditBerichtStatus(report: Pick<TripAuditReport, 'evaluation' | 'limitReasons' | 'sections'>): string {
  if (report.evaluation === 'incomplete') {
    return report.limitReasons.length || report.sections.some(section => section.coverage === 'error')
      ? 'Ein Teil deines Plans konnte nicht geprüft werden.'
      : 'Für mindestens einen Bereich stehen noch keine Angaben im Plan.'
  }
  return report.evaluation === 'partial' ? 'Ein Teil deines Plans lässt sich noch nicht prüfen.'
    : 'Alle gespeicherten Angaben wurden geprüft.'
}

export function auditBereichStatus(section: AuditSection, report: TripAuditReport): string {
  if (section.coverage !== 'complete') return auditAbdeckung[section.coverage]
  if (section.domain === 'entry') return 'Vorhandene Einreisehinweise geprüft'
  if (report.omittedFindings || report.findings.some(f => f.domain === section.domain)) return auditAbdeckung.complete
  return 'Nichts Auffälliges gefunden'
}

function Results({ report, onAktion, rueckkehrFund }: { report: TripAuditReport; onAktion?: AktionOeffnen; rueckkehrFund?: string }) {
  const [visible, setVisible] = useState(() => Math.max(PAGE_SIZE, report.findings.findIndex(f => f.id === rueckkehrFund) + 1))
  const shown = report.findings.slice(0, visible)
  return (
    <div className="mt-5 grid min-w-0 gap-5 border-t border-border pt-5 [&_p]:max-w-prose">
      <p role="status" className="text-body text-foreground">{auditBerichtStatus(report)}</p>
      {report.limitReasons.length ? (
        <p className="text-body text-muted-foreground">
          {report.omittedFindings > 0 ? `${report.omittedFindings} weitere Befunde sind nicht enthalten. ` : ''}
          Nicht geprüfte Angaben bleiben offen. Höchstens {report.limits.findings} Befunde werden angezeigt.
        </p>
      ) : null}
      <div className="grid min-w-0 gap-x-8 gap-y-5 lg:grid-cols-2">
        {report.sections.map(section => (
          <section key={section.domain} aria-label={auditBereiche[section.domain]} className="min-w-0">
            <h4 className="text-body font-semibold text-foreground">{auditBereiche[section.domain]}</h4>
            <p className="text-meta text-muted-foreground">{auditBereichStatus(section, report)}</p>
            <p className="mt-1 text-body text-muted-foreground">{section.detail}</p>
            {shown.some(finding => finding.domain === section.domain) ? (
              <ul className="mt-3 grid min-w-0 gap-2">
                {shown.filter(finding => finding.domain === section.domain).map(finding => <TripAuditFinding key={finding.id} finding={finding} onAktion={onAktion} rueckkehr={finding.id === rueckkehrFund} />)}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
      <div className="min-w-0">
        <p aria-live="polite" className="text-meta text-muted-foreground">
          {report.findingCount === 0 ? 'Keine einzelnen Befunde.' : `${shown.length} von ${report.findingCount} Befunden angezeigt.`}
        </p>
        {shown.length < report.findings.length ? (
          <button type="button" className={`${BUTTON} mt-2`} onClick={() => setVisible(count => count + PAGE_SIZE)}>
            Weitere anzeigen
          </button>
        ) : null}
      </div>
      <section aria-label="Nicht geprüft" className="min-w-0">
        <h4 className="text-body font-semibold text-foreground">Das prüft Jetnity nicht</h4>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-meta text-muted-foreground">
          {report.notChecked.map(scope => <li key={scope}>{scope}</li>)}
        </ul>
      </section>
    </div>
  )
}

function CurrentResults({ reise, ungeplantePunkte }: { reise: Trip; ungeplantePunkte?: readonly TripItem[] }) {
  // Intentionally no memo/effect/cache: same-revision and in-place content changes
  // must be reflected on every parent render. This component mounts only on click.
  return <Results report={tripAuditV1(reise, ungeplantePunkte)} />
}

/** «Reise prüfen»: der ganze Bericht auf Wunsch. Offene Schritte stehen unter «Als Nächstes», nicht hier. */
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
        {open && bericht ? <Results report={bericht} onAktion={onAktion} rueckkehrFund={rueckkehrFund} /> : open ? <CurrentResults reise={reise} ungeplantePunkte={ungeplantePunkte} /> : null}
      </div>
    </section>
  )
}
