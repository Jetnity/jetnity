'use client'

import { useState, type ComponentType } from 'react'
import { ArrowRightLeft, BedDouble, CalendarRange, Check, IdCard, PartyPopper, Plane, Ticket, TriangleAlert } from 'lucide-react'

import type { Reiseschritt, Reiseschritte as Stand, SchrittAktion, SchrittSymbol } from '@/lib/trips/reiseschritte'
import { cn } from '@/lib/utils'

const SYMBOL: Record<SchrittSymbol, ComponentType<{ className?: string }>> = {
  flug: Plane,
  verbindung: ArrowRightLeft,
  unterkunft: BedDouble,
  aktivitaet: Ticket,
  kalender: CalendarRange,
  dokument: IdCard,
  warnung: TriangleAlert,
}

const SICHTBAR = 4

export type SchrittWaehlen = (aktion: SchrittAktion, ausloeser: HTMLElement) => void

/**
 * «Als Nächstes»: jeder offene Punkt der Reise steht genau hier und nur einmal, mit
 * höchstens zwei Handlungen. Der erste Schritt trägt die Hauptaktion der Seite.
 * Was schon geplant ist, steht als ruhige Zeile darunter statt als eigene Karte.
 */
export default function Reiseschritte({
  stand,
  onSchritt,
  weitereBeimStart = false,
}: {
  stand: Stand
  onSchritt: SchrittWaehlen
  weitereBeimStart?: boolean
}) {
  const [offen, setOffen] = useState(weitereBeimStart)
  const { schritte, fertig, vergangen } = stand
  if (vergangen) return null
  const sichtbar = offen ? schritte : schritte.slice(0, SICHTBAR)
  const weitere = schritte.length - SICHTBAR

  return (
    <section aria-labelledby="als-naechstes-titel" data-workspace-attention="integrated" className="min-w-0">
      <h2 id="als-naechstes-titel" className="text-title text-foreground">Als Nächstes</h2>
      <p className="mt-1 text-body text-muted-foreground">
        {schritte.length === 0 ? 'Dein Plan ist vollständig.' : 'Das bringt deine Reise jetzt weiter.'}
      </p>

      <div className="mt-4 overflow-hidden rounded-card border border-border bg-card">
        {schritte.length === 0 ? (
          <div className="flex items-start gap-4 p-5 sm:p-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-status-ok-soft text-status-ok">
              <PartyPopper className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-subtitle text-foreground">Alles Wichtige ist geplant</h3>
              <p className="mt-1 text-body text-muted-foreground">Prüfe vor der Abreise noch einmal deine Buchungen, Zeiten und Reisedokumente.</p>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {sichtbar.map((schritt, index) => (
              <Schritt key={schritt.id} schritt={schritt} zuerst={index === 0} onSchritt={onSchritt} />
            ))}
          </ul>
        )}

        {weitere > 0 ? (
          <button
            type="button"
            aria-expanded={offen}
            onClick={() => setOffen((bisher) => !bisher)}
            className="flex min-h-12 w-full items-center justify-center border-t border-border px-5 py-2 text-sm font-semibold text-foreground hover:bg-muted"
          >
            {offen ? 'Weniger anzeigen' : weitere === 1 ? '1 weiteren Schritt anzeigen' : `${weitere} weitere Schritte anzeigen`}
          </button>
        ) : null}

        {fertig.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border bg-muted/60 px-5 py-3.5 text-meta text-foreground sm:px-6" data-reiseschritte-fertig="">
            <span className="text-muted-foreground">Schon geplant</span>
            <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
              {fertig.map((bereich) => (
                <li key={bereich.id} className="inline-flex items-center gap-1.5 font-medium">
                  <Check className="h-4 w-4 shrink-0 text-status-ok" strokeWidth={2.5} aria-hidden="true" />
                  {bereich.text}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function Schritt({ schritt, zuerst, onSchritt }: { schritt: Reiseschritt; zuerst: boolean; onSchritt: SchrittWaehlen }) {
  const Symbol = SYMBOL[schritt.symbol]
  return (
    <li
      data-reiseschritt={schritt.id}
      data-reiseschritt-dringend={schritt.dringend || undefined}
      className="grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-4 sm:p-5 md:grid-cols-[2.75rem_minmax(0,1fr)_auto] md:items-center md:px-6"
    >
      <span className={cn(
        'flex h-11 w-11 items-center justify-center rounded-full',
        schritt.dringend ? 'bg-status-achtung-soft text-status-achtung' : 'bg-muted text-foreground',
      )}>
        <Symbol className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 self-center">
        <h3 className="text-subtitle text-foreground [overflow-wrap:anywhere]">{schritt.titel}</h3>
        {schritt.zeilen.map((zeile) => (
          <p key={zeile} className="mt-0.5 text-body leading-6 text-muted-foreground [overflow-wrap:anywhere]">{zeile}</p>
        ))}
      </div>
      {schritt.haupt || schritt.neben ? (
        <div className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 md:col-start-3 md:gap-x-2 md:flex-row-reverse">
          {schritt.haupt ? (
            <button
              type="button"
              data-attention-punkt={schritt.id}
              data-schritt-rueckkehr={schritt.id}
              onClick={(ereignis) => onSchritt(schritt.haupt!, ereignis.currentTarget)}
              className={cn(
                'inline-flex min-h-11 max-w-full items-center justify-center rounded-full px-5 py-2 text-sm font-semibold',
                zuerst ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'border border-input bg-card text-foreground hover:bg-muted',
              )}
            >
              {schritt.haupt.label}
            </button>
          ) : null}
          {schritt.neben ? (
            <button
              type="button"
              data-attention-punkt={schritt.id}
              data-schritt-rueckkehr={`${schritt.id}:neben`}
              onClick={(ereignis) => onSchritt(schritt.neben!, ereignis.currentTarget)}
              className="inline-flex min-h-11 max-w-full items-center rounded-full px-1 py-2 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:bg-muted md:px-3"
            >
              {schritt.neben.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}
