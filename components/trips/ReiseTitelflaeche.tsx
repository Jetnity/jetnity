'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { CalendarDays, ChevronDown, ShieldCheck, Users } from 'lucide-react'

import { useGeraetekalendertag } from '@/components/account/account-home-export-1/useGeraetekalendertag'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { halteAus, naechteText } from '@/lib/trips/reise-halte'
import { reisephaseAbleiten } from '@/lib/trips/reisephase'
import { ortKurz, reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import type { UebersichtAbleitung } from '@/lib/trips/uebersicht'
import type { Trip, TripSource } from '@/types/trips'

type Routenpunkt = { schluessel: string; name: string; zusatz: string | null }

/** Abreiseort und Ziele aus den Reisedaten. Nächte nur, wenn sie zu genau einem Aufenthalt gehören. */
function routeAus(reise: Trip): Routenpunkt[] {
  const halte = halteAus(reise)
  if (halte.length === 0) return []
  const start = reise.origin ? ortKurz(reise.origin, reise.originPlaceId) : ''
  return [
    ...(start ? [{ schluessel: 'start', name: start, zusatz: 'Start' }] : []),
    ...halte.map(({ schluessel, etappe }) => ({
      schluessel,
      name: gespeicherteEtappeAnzeigen(etappe),
      zusatz: halte.filter((halt) => halt.etappe.id === etappe.id).length === 1 ? naechteText(etappe) : null,
    })),
  ]
}

/**
 * Titelfläche von Übersicht und Reiseplan (DESIGN_SYSTEM.md 6.33): die Route auf Dunkelgrün,
 * darüber die Titelkarte. Alles stammt aus den Reisedaten. Es wird kein Foto geladen, und was
 * fehlt, steht als offen da oder entfällt.
 */
export default function ReiseTitelflaeche({
  reise,
  quelle,
  uebersicht,
  ansicht,
  uebersichtAktiv,
  aktion,
  kopfzeile,
  reiseoptionen,
}: {
  reise: Trip
  quelle: TripSource
  uebersicht: UebersichtAbleitung
  ansicht: 'uebersicht' | 'plan'
  uebersichtAktiv: boolean
  /** «Reise ändern»: öffnet und schliesst den bestehenden Änderungsweg. */
  aktion?: ReactNode
  /** Speicherfehler. Solange einer ansteht, steht er anstelle der Speichernotiz. */
  kopfzeile?: ReactNode
  reiseoptionen?: ReactNode
}) {
  const gast = quelle === 'guest'
  const phase = reisephaseAbleiten(reise, useGeraetekalendertag())
  const route = routeAus(reise)
  const voll = ansicht === 'uebersicht'
  const { anzahl, text } = uebersicht.personen

  return (
    <section
      data-workspace-identity
      data-workspace-kopf={ansicht}
      data-kopf-dichte={voll ? 'voll' : 'kompakt'}
      data-reisephase={phase.art}
      data-save-truth={gast ? 'device' : 'account'}
      className="reise-titel"
    >
      <div className="reise-titel-band">
        {route.length > 0 ? (
          <ol className="reise-titel-route" aria-label="Route">
            {route.map((punkt) => (
              <li key={punkt.schluessel}>
                <span className="reise-titel-ort">{punkt.name}</span>
                {voll && punkt.zusatz ? <span className="reise-titel-zusatz">{punkt.zusatz}</span> : null}
              </li>
            ))}
          </ol>
        ) : null}
      </div>
      <div className="reise-titel-karte">
        <div className="reise-titel-inhalt">
          <h1 tabIndex={-1} data-workspace-modus-heading={uebersichtAktiv ? '' : undefined} className="outline-none">
            {reiseTitelAnzeigen(reise)}
          </h1>
          {phase.heute ? <p className="reise-titel-heute">{phase.heute}</p> : null}
          <div className="reise-titel-angaben">
            <dl>
              <div><CalendarDays aria-hidden="true" /><dt className="sr-only">Zeitraum</dt><dd>{reisezeitraumAnzeigen(reise.startDate, reise.endDate) ?? 'Zeitraum noch offen'}</dd></div>
              <div><Users aria-hidden="true" /><dt className="sr-only">Reisende</dt><dd>{anzahl === null ? text : anzahl === 1 ? '1 Person' : `${anzahl} Personen`}</dd></div>
            </dl>
            {/* «Zeitraum noch offen» steht schon beim Zeitraum. */}
            {phase.art === 'offen' ? null : <p className="reise-titel-phase" data-reisephase-text={phase.art}>{phase.kopfzeile}</p>}
          </div>
          {kopfzeile ? (
            <div className="reise-titel-meldung">{kopfzeile}</div>
          ) : (
            <p className={voll ? 'reise-titel-speicher' : 'sr-only'} data-reisekopf-speicher>
              <ShieldCheck aria-hidden="true" />
              {gast ? 'Nur auf diesem Gerät gespeichert' : 'Im Konto gespeichert'}
            </p>
          )}
        </div>
        {aktion || (voll && reiseoptionen) ? (
          <div className="reise-titel-aktionen">
            {aktion}
            {voll && reiseoptionen ? <Reiseoptionen>{reiseoptionen}</Reiseoptionen> : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}

/** Klappt auf und schliesst mit Escape oder einem Tipp daneben, wie jedes andere Menü. */
function Reiseoptionen({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const daneben = (ereignis: PointerEvent) => {
      const feld = ref.current
      if (feld?.open && ereignis.target instanceof Node && !feld.contains(ereignis.target) && !document.querySelector('dialog[open]')) feld.open = false
    }
    document.addEventListener('pointerdown', daneben)
    return () => document.removeEventListener('pointerdown', daneben)
  }, [])
  return (
    <details
      ref={ref}
      data-reiseoptionen
      className="reiseoptionen"
      onKeyDown={(ereignis) => {
        if (ereignis.key !== 'Escape' || !ref.current?.open) return
        ereignis.stopPropagation()
        ref.current.open = false
        ref.current.querySelector('summary')?.focus()
      }}
    >
      <summary className="reiseoptionen-knopf">Reiseoptionen<ChevronDown aria-hidden="true" /></summary>
      <div className="reiseoptionen-feld">{children}</div>
    </details>
  )
}
