'use client'

import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { bannerReady, cmpRevision } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { FLUG_INLINE_P2_RELEASE_AUTHORIZED } from '@/lib/providers/travelpayouts/freigabe'
import {
  flugStart,
  flugRahmen,
  type FlugRahmenPhase,
} from '@/lib/providers/travelpayouts/rahmen'
import DatenschutzHinweis from '@/components/privacy/DatenschutzHinweis'
import { Ladeflaeche } from '@/components/ui/ladeplatzhalter'

const ERNEUT =
  'inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600'

export interface FlugSuchauftrag {
  revision: number | null
  url: string
  hin: string
  rueck: string | null
  zeitraum: string
  gaeste: string
  kabine: string
}

export default function Flugergebnisse({ suche, formularSichern }: { suche: FlugSuchauftrag; formularSichern: () => boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const [versuch, setVersuch] = useState(suche.revision ? { revision: suche.revision } : null)
  const [phase, setPhase] = useState<FlugRahmenPhase>(versuch ? 'laedt' : 'datenschutz')

  const [sicherungFehlt, setSicherungFehlt] = useState(false)
  const gestoppt = FLUG_INLINE_P2_RELEASE_AUTHORIZED && phase === 'datenschutz'
    && (versuch !== null || (bannerReady() && cmpRevision() === null))

  function seiteNeuLaden() {
    if (!formularSichern()) {
      setSicherungFehlt(true)
      return
    }
    window.location.reload()
  }

  function erneutLaden() {
    const revision = flugStart()
    setPhase(revision ? 'laedt' : 'datenschutz')
    setVersuch(revision ? { revision } : null)
  }

  useEffect(() => {
    if (versuch && host.current) return flugRahmen(host.current, suche.url, setPhase, versuch.revision)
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
        {FLUG_INLINE_P2_RELEASE_AUTHORIZED && !gestoppt && (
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
      {phase !== 'bereit' && phase !== 'datenschutz' && (
        <div className="mt-3 text-body text-foreground" role="status" data-flug-phase={phase}>
          {phase === 'laedt' && 'Flugsuche wird geöffnet …'}
          {phase === 'langsam' && 'Das Laden dauert länger. Du kannst die Suche erneut laden.'}
          {phase === 'fehler' && 'Die Flugsuche konnte nicht geöffnet werden. Bitte versuche es erneut.'}
          {phase === 'hoehe-fehler' && 'Die Höhe der Flugangebote konnte nicht angepasst werden. Bitte lade die Suche erneut.'}
        </div>
      )}
      {phase === 'datenschutz' && (
        <div className="mt-3 px-1" data-flug-phase={phase} role="status">
          <DatenschutzHinweis>
            {gestoppt ? <>
              <p>Der Flugvergleich wurde aus Datenschutzgründen gestoppt. Lade die Seite neu, damit deine aktuelle Auswahl berücksichtigt wird.</p>
              <button type="button" className={ERNEUT} onClick={seiteNeuLaden}>
                <RotateCcw size={16} aria-hidden="true" />
                Seite neu laden
              </button>
              {sicherungFehlt && <p>Deine Eingaben konnten nicht gesichert werden. Die Seite bleibt offen, damit du sie nicht verlierst.</p>}
            </> : FLUG_INLINE_P2_RELEASE_AUTHORIZED
              ? 'Für den Flugvergleich ist eine gültige Einwilligung nötig. Starte die Suche danach erneut.'
              : 'Der Flugvergleich ist zurzeit nicht verfügbar. Auch eine gültige Einwilligung schaltet ihn nicht frei.'}
          </DatenschutzHinweis>
        </div>
      )}
      <div className="flug-frame-rahmen mt-3" hidden={phase === 'datenschutz'}>
        {phase === 'laedt' ? <Ladeflaeche className="absolute inset-0 z-[1]" /> : null}
        <div ref={host} className="flug-frame-host min-w-0" />
      </div>
    </section>
  )
}
