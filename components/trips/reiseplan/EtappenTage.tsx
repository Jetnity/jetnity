'use client'

import { useId, useMemo, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, TriangleAlert } from 'lucide-react'

import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import { ART_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import { datumKurz } from '@/lib/trips/datum-anzeige'
import { eintraegeText, type Ueberschneidung } from '@/lib/trips/reiseplan'
import type { TripDay } from '@/types/trips'
import { NEBENKNOPF } from './knoepfe'

const SICHTBARE_TAGE = 7

/** Die Tage eines Aufenthalts als Agenda. Jede Zeile öffnet ihren Tag. */
export default function EtappenTage({ days, konflikte, aktion, onDay, onVerteilen }: {
  days: readonly TripDay[]
  konflikte: ReadonlyMap<string, readonly Ueberschneidung[]>
  aktion?: ReactNode
  onDay: (id: string) => void
  onVerteilen?: () => void
}) {
  const titelId = useId()
  const tage = useMemo(() => etappenAgenda(days), [days])
  const inhalt = useMemo(() => new Map(days.map((tag) => [tag.id, tag.items])), [days])
  const weitere = tage.slice(SICHTBARE_TAGE)
  const mehrereJahre = new Set(tage.flatMap((tag) => tag.iso ? [tag.iso.slice(0, 4)] : [])).size > 1

  const tagesliste = (auswahl: typeof tage) => (
    <ol className="divide-y divide-border">
      {auswahl.map((tag) => {
        const nummer = `Tag ${tag.index}`
        const rest = tag.anzahl - tag.vorschau.length
        return (
          <li key={tag.id}>
            <button type="button" data-aufenthalt-tag={tag.id} onClick={() => onDay(tag.id)} className="flex min-h-14 w-full min-w-0 items-start gap-4 px-4 py-3 text-left hover:bg-muted/60">
              <span className="w-[5.25rem] shrink-0">
                <span className="block text-body font-semibold text-foreground">{tag.iso ? datumKurz(tag.iso) : nummer}</span>
                <span className="block text-meta text-muted-foreground">
                  {tag.wochentag ?? (tag.datumUngueltig ? 'Datum prüfen' : 'Datum offen')}{mehrereJahre && tag.iso ? ` ${tag.iso.slice(0, 4)}` : ''}
                </span>
              </span>
              <span className="grid min-w-0 flex-1 gap-0.5 text-body">
                {tag.title && tag.title !== nummer ? <span className="font-semibold text-foreground [overflow-wrap:anywhere]">{tag.title}</span> : null}
                {tag.vorschau.map(({ punkt, uhrzeit, label }) => (
                  <span key={punkt.id} className="text-foreground [overflow-wrap:anywhere]">
                    {uhrzeit || label === 'Zeit prüfen' ? <span className="tabular-nums text-muted-foreground">{label} </span> : null}
                    {punkt.title.trim() || ART_BEZEICHNUNG[punkt.kind]}
                  </span>
                ))}
                {tag.anzahl === 0 ? <span className="text-muted-foreground">Noch frei</span> : null}
                {rest > 0 ? <span className="text-meta text-muted-foreground">und {rest === 1 ? 'ein weiterer Eintrag' : `${rest} weitere Einträge`}</span> : null}
                {inhalt.get(tag.id)?.some((punkt) => konflikte.has(punkt.id)) ? (
                  <span className="mt-0.5 flex items-center gap-1.5 text-meta font-medium text-status-achtung"><TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />Zeiten überschneiden sich</span>
                ) : null}
              </span>
              <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="sr-only">{tag.datumText ? `${nummer}, ${tag.datumText}` : ''}{tag.anzahl > 0 ? `, ${eintraegeText(tag.anzahl)}` : ''}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )

  return (
    <section aria-labelledby={titelId} data-aufenthalt-teil="unternehmen" className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h3 id={titelId} className="text-title text-foreground">Tag für Tag</h3>
        {aktion}
      </div>
      {tage.length === 0 ? (
        <div className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-card border border-dashed border-input p-5">
          <p className="min-w-0 text-body text-muted-foreground">Diesem Ziel sind noch keine Reisetage zugeteilt.</p>
          {onVerteilen ? <button type="button" onClick={onVerteilen} className={NEBENKNOPF}>Tage verteilen</button> : null}
        </div>
      ) : (
        <div className="mt-3 overflow-hidden rounded-card border border-border bg-card">
          {tagesliste(tage.slice(0, SICHTBARE_TAGE))}
          {weitere.length > 0 ? (
            <details className="group border-t border-border">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-foreground hover:bg-muted/60 [&::-webkit-details-marker]:hidden">
                {weitere.length === 1 ? 'Ein weiterer Tag' : `${weitere.length} weitere Tage`}
                <ChevronDown className="h-4 w-4 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="border-t border-border">{tagesliste(weitere)}</div>
            </details>
          ) : null}
        </div>
      )}
    </section>
  )
}
