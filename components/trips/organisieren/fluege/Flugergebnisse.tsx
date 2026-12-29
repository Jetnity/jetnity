'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import { widgetCmpApi } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { FLUG_INLINE_P2_RELEASE_AUTHORIZED } from '@/lib/providers/travelpayouts/freigabe'
import {
  flugDatenschutzErlaubt,
  flugRahmen,
  type FlugRahmenPhase,
} from '@/lib/providers/travelpayouts/rahmen'
import { PrivacyBeeCmpPreferences } from '@/components/privacy/PrivacyBeeCmpPreferences'
import { Ladeflaeche } from '@/components/ui/ladeplatzhalter'

const ERNEUT =
  'inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600'

export interface FlugSuchauftrag {
  url: string
  hin: string
  rueck: string | null
  zeitraum: string
  gaeste: string
  kabine: string
}

// Capture permission at the search action. A later CMP notification cannot
// turn an already refused attempt into a new submission.
function startErlaubt(): boolean {
  if (!FLUG_INLINE_P2_RELEASE_AUTHORIZED) return false
  try {
    return flugDatenschutzErlaubt(widgetCmpApi())
  } catch {
    return false
  }
}

export default function Flugergebnisse({ suche, alternative }: { suche: FlugSuchauftrag; alternative: ReactNode }) {
  const host = useRef<HTMLDivElement>(null)
  const [versuch, setVersuch] = useState(() => startErlaubt() ? 1 : 0)
  const [phase, setPhase] = useState<FlugRahmenPhase>(versuch ? 'laedt' : 'datenschutz')
  const [zeigen, setZeigen] = useState(false)

  function erneutLaden() {
    const erlaubt = startErlaubt()
    setPhase(erlaubt ? 'laedt' : 'datenschutz')
    setVersuch(v => erlaubt ? v + 1 : 0)
  }

  useEffect(() => {
    if (versuch && host.current) return flugRahmen(host.current, suche.url, setPhase)
  }, [suche.url, versuch])
  return (
    <section
      className="flug-results min-w-0"
      aria-label="Deine Flugangebote"
      data-flug-ergebnisse=""
    >
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="min-w-0 text-body text-foreground">
          {suche.hin}{suche.rueck ? <span className="text-muted-foreground"> · </span> : null}{suche.rueck}
          <span className="text-muted-foreground">
            {' · '}{suche.zeitraum} · {suche.gaeste} · {suche.kabine} · CHF
          </span>
        </p>
        {FLUG_INLINE_P2_RELEASE_AUTHORIZED && (
          <button
            type="button"
            className={ERNEUT}
            aria-label="Flugangebote erneut laden"
            onClick={erneutLaden}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Erneut laden
          </button>
        )}
      </div>
      {phase !== 'bereit' && (
        <div className="mt-3 text-body text-foreground" role="status" data-flug-phase={phase}>
          {phase === 'laedt' && 'Flugsuche wird geöffnet …'}
          {phase === 'langsam' && 'Das Laden dauert länger. Du kannst die Suche erneut laden.'}
          {phase === 'fehler' && 'Die Flugsuche konnte nicht geöffnet werden. Bitte versuche es erneut.'}
          {phase === 'hoehe-fehler' && 'Die Höhe der Flugangebote konnte nicht angepasst werden. Bitte lade die Suche erneut.'}
          {phase === 'datenschutz' && (FLUG_INLINE_P2_RELEASE_AUTHORIZED
            ? 'Für den Flugvergleich ist eine gültige Einwilligung nötig. Starte die Suche danach erneut.'
            : 'Der Flugvergleich ist zurzeit nicht verfügbar. Auch eine gültige Einwilligung schaltet ihn nicht frei.')}
        </div>
      )}
      {phase === 'datenschutz' && (
        <div className="mt-3 grid min-w-0 gap-2 px-1">
          <div className="max-w-fit empty:hidden"><PrivacyBeeCmpPreferences /></div>
          <details onToggle={event => setZeigen(event.currentTarget.open)}>
            <summary className="min-h-11 w-fit cursor-pointer rounded-control px-2 py-3 text-body font-semibold text-foreground underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
              Alternative auf Booking.com
            </summary>
            {zeigen && (
              <div className="org-karte min-w-0 rounded-card border border-border bg-card p-4 sm:p-6">
                <p className="mb-3 text-body text-foreground">
                  Prüfe die Flughäfen und Reisedaten für diese separate Suche. Sie gilt nur für Erwachsene und öffnet Booking.com in einem neuen Tab.
                </p>
                {alternative}
              </div>
            )}
          </details>
        </div>
      )}
      <div className="flug-frame-rahmen mt-3" hidden={phase === 'datenschutz'}>
        {phase === 'laedt' ? <Ladeflaeche className="absolute inset-0 z-[1]" /> : null}
        <div ref={host} className="flug-frame-host min-w-0" />
      </div>
    </section>
  )
}
