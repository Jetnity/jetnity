'use client'

import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import {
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

export default function Flugergebnisse({ suche }: { suche: FlugSuchauftrag }) {
  const host = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<FlugRahmenPhase>('laedt')
  const [versuch, setVersuch] = useState(0)
  useEffect(() => {
    if (host.current) return flugRahmen(host.current, suche.url, setPhase)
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
        <button
          type="button"
          className={ERNEUT}
          aria-label="Flugangebote erneut laden"
          onClick={() => setVersuch((v) => v + 1)}
        >
          <RotateCcw size={16} aria-hidden="true" />
          Erneut laden
        </button>
      </div>
      {phase !== 'bereit' && (
        <div className="mt-3 text-body text-foreground" role="status" data-flug-phase={phase}>
          {phase === 'laedt' && 'Flugsuche wird geöffnet …'}
          {phase === 'langsam' && 'Das Laden dauert länger. Du kannst die Suche erneut laden.'}
          {phase === 'fehler' && 'Die Flugsuche konnte nicht geöffnet werden. Bitte versuche es erneut.'}
          {phase === 'hoehe-fehler' && 'Die Höhe der Flugangebote konnte nicht angepasst werden. Bitte lade die Suche erneut.'}
          {phase === 'datenschutz' && (
            <>
              Die Flugsuche bleibt gesperrt, solange keine gültige Einwilligung vorliegt. Nach einer Einwilligung ist eine erneute bewusste Suchaktion nötig.
              <PrivacyBeeCmpPreferences />
            </>
          )}
        </div>
      )}
      <div className="flug-frame-rahmen mt-3">
        {phase === 'laedt' ? <Ladeflaeche className="absolute inset-0 z-[1]" /> : null}
        <div ref={host} className="flug-frame-host min-w-0" />
      </div>
    </section>
  )
}
