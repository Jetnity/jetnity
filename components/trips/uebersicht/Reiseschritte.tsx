'use client'

import { useId, useState, type ComponentType } from 'react'
import { ArrowRightLeft, BedDouble, CalendarRange, Check, CircleHelp, IdCard, PartyPopper, Plane, Ticket, TriangleAlert } from 'lucide-react'

import type { Reiseschritt, Reiseschritte as Stand, SchrittAktion, SchrittSymbol } from '@/lib/trips/reiseschritte'
import { cn } from '@/lib/utils'
import Klappbereich from './Klappbereich'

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
 * «Noch zu erledigen»: jeder offene Punkt der Reise steht genau hier und nur einmal, mit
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
  const restId = useId()
  const { schritte, fertig, vollstaendig, vergangen } = stand
  const rest = schritte.slice(SICHTBAR)

  return (
    <Klappbereich bereich="erledigen" titel="Noch zu erledigen" zusatz={vergangen ? null : schritte.length || null} data-workspace-attention="integrated">
      <p className="text-body text-muted-foreground">
        {vergangen ? 'Diese Reise liegt hinter dir. Den Plan findest du im Reiseplan.' : schritte.length > 0 ? 'Das bringt deine Reise jetzt weiter.' : vollstaendig ? 'Dein Plan ist vollständig.' : 'Im Moment ist kein Schritt offen.'}
      </p>
      {vergangen ? null : (
        <div className="reise-schritte mt-3 overflow-hidden rounded-card border border-border bg-card">
          {schritte.length === 0 ? <OhneSchritt vollstaendig={vollstaendig} /> : (
            <ul className="divide-y divide-border">
              {schritte.slice(0, SICHTBAR).map((schritt, index) => (
                <Schritt key={schritt.id} schritt={schritt} zuerst={index === 0} onSchritt={onSchritt} />
              ))}
            </ul>
          )}

          {/* Der Knopf steht vor dem, was er öffnet: Er bleibt unter dem Finger, und Tab führt danach zu den neuen Schritten. */}
          {rest.length > 0 ? (
            <>
              <button
                type="button"
                aria-expanded={offen}
                aria-controls={restId}
                onClick={() => setOffen((bisher) => !bisher)}
                className="als-naechstes-weitere flex min-h-12 w-full items-center justify-center border-t border-border px-5 py-2 text-sm font-semibold text-foreground hover:bg-muted"
              >
                {offen ? 'Weniger anzeigen' : rest.length === 1 ? '1 weiteren Schritt anzeigen' : `${rest.length} weitere Schritte anzeigen`}
              </button>
              <ul id={restId} hidden={!offen} className="divide-y divide-border border-t border-border">
                {offen ? rest.map((schritt) => <Schritt key={schritt.id} schritt={schritt} zuerst={false} onSchritt={onSchritt} />) : null}
              </ul>
            </>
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
      )}
    </Klappbereich>
  )
}

/** Kein Schritt heisst nur dann «geplant», wenn sich der ganze Plan prüfen liess. */
function OhneSchritt({ vollstaendig }: { vollstaendig: boolean }) {
  const Symbol = vollstaendig ? PartyPopper : CircleHelp
  return (
    <div className="flex items-start gap-4 p-5 sm:p-6" data-reiseschritte-leer={vollstaendig ? 'vollstaendig' : 'unklar'}>
      <span className={cn(
        'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
        vollstaendig ? 'bg-status-ok-soft text-status-ok' : 'bg-muted text-foreground',
      )}>
        <Symbol className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h3 className="text-subtitle text-foreground">{vollstaendig ? 'Alles Wichtige ist geplant' : 'Ein Teil lässt sich noch nicht prüfen'}</h3>
        <p className="mt-1 text-body text-muted-foreground">
          {vollstaendig
            ? 'Prüfe vor der Abreise noch einmal deine Buchungen, Zeiten und Reisedokumente.'
            : 'Was noch unklar ist, steht weiter unten bei «Reise prüfen».'}
        </p>
      </div>
    </div>
  )
}

function Schritt({ schritt, zuerst, onSchritt }: { schritt: Reiseschritt; zuerst: boolean; onSchritt: SchrittWaehlen }) {
  const Symbol = SYMBOL[schritt.symbol]
  return (
    <li
      data-reiseschritt={schritt.id}
      data-reiseschritt-dringend={schritt.dringend || undefined}
      className="reise-schritt grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-4 sm:p-5 md:grid-cols-[2.75rem_minmax(0,1fr)_auto] md:items-center md:px-6"
    >
      <span className={cn(
        'flex h-11 w-11 items-center justify-center rounded-full',
        schritt.dringend ? 'bg-status-achtung-soft text-status-achtung' : 'bg-muted text-foreground',
      )}>
        <Symbol className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 self-center">
        <h3 className="text-subtitle text-foreground [overflow-wrap:anywhere]">{schritt.titel}</h3>
        {/* Ohne Daten kann dieselbe Strecke zweimal gleich heissen, etwa beim zweiten Besuch. */}
        {schritt.zeilen.map((zeile, index) => (
          <p key={index} className="mt-0.5 text-body leading-6 text-muted-foreground [overflow-wrap:anywhere]">{zeile}</p>
        ))}
      </div>
      {schritt.haupt || schritt.neben ? (
        <div className="reise-schritt-wahl col-start-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 md:col-start-3 md:gap-x-2 md:flex-row-reverse">
          {schritt.haupt ? (
            <button
              type="button"
              data-attention-punkt={schritt.id}
              data-schritt-rueckkehr={schritt.id}
              onClick={(ereignis) => onSchritt(schritt.haupt!, ereignis.currentTarget)}
              className={cn(
                'inline-flex min-h-11 max-w-full items-center justify-center rounded-full px-5 py-2 text-center text-sm font-semibold whitespace-normal',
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
              className="inline-flex min-h-11 max-w-full items-center rounded-full px-1 py-2 text-left text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:bg-muted whitespace-normal md:px-3"
            >
              {schritt.neben.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}
