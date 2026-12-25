'use client'

// components/trips/ViatorWidgetAktivitaeten.tsx
//
// Offizielles dynamisches Viator-Widget für das sichtbare Reiseziel.
// Kein natives API-Angebot und keine Übernahme aus dem Widget.

import * as React from 'react'
import { useActivityWidgetAusgeblendet } from '@/lib/activities/widget-ausblenden'

import { VIATOR_DATENSCHUTZ_HREF } from '@/lib/activities/viator-widget/dokument'
import { viatorAnwendungsRenderer } from '@/lib/activities/viator-widget/renderer'
import { viatorSuchname } from '@/lib/activities/viator-widget/suche'
import { ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import { Ladeflaeche } from '@/components/ui/ladeplatzhalter'

type Phase = 'ruhend' | 'laeuft' | 'anzeige' | 'fehler'

export default function ViatorWidgetAktivitaeten({
  name,
  gesperrt,
  sichtbar,
  ebene: Titel = 'h3',
}: {
  name: string | null
  gesperrt: readonly string[]
  sichtbar: boolean
  ebene?: 'h3' | 'h4'
}) {
  const suchname = name ? viatorSuchname(name, gesperrt) : null
  const [ausgeblendet, setAusgeblendet] = useActivityWidgetAusgeblendet('viator')
  const [phase, setPhase] = React.useState<Phase>('ruhend')
  const hostRef = React.useRef<HTMLDivElement>(null)
  const laufRef = React.useRef(0)

  React.useEffect(() => {
    const lauf = ++laufRef.current
    const host = hostRef.current
    if (!sichtbar || ausgeblendet || !suchname || !host) {
      host?.replaceChildren()
      if (host) viatorAnwendungsRenderer.entsorgen(host)
      if (lauf === laufRef.current) setPhase('ruhend')
      return
    }
    const knoten = document.createElement('div')
    host.replaceChildren(knoten)
    const steuerung = new AbortController()
    setPhase('laeuft')
    void viatorAnwendungsRenderer.laden(suchname, knoten, steuerung.signal).then((ergebnis) => {
      if (lauf !== laufRef.current) return
      setPhase(ergebnis.art === 'ressource' ? 'anzeige' : 'fehler')
    })
    return () => {
      steuerung.abort()
      knoten.remove()
      viatorAnwendungsRenderer.entsorgen(knoten)
    }
  }, [ausgeblendet, sichtbar, suchname])

  const zeigen = phase === 'laeuft' || phase === 'anzeige'

  return (
    <section
      aria-label="Viator"
      data-viator-zustand={suchname ? phase : name ? 'ungueltig' : 'kein-ziel'}
      data-viator-name={suchname ?? ''}
      data-viator-ausgeblendet={ausgeblendet ? 'ja' : 'nein'}
      className="min-w-0 py-5"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Titel className="min-w-0 max-w-full text-subtitle text-foreground [overflow-wrap:anywhere]">Viator</Titel>
        {ausgeblendet && suchname ? (
          <button type="button" onClick={() => setAusgeblendet(false)} className={ORGANISIEREN_SEKUNDAER_KLASSE}>
            Erneut anzeigen
          </button>
        ) : null}
        {zeigen ? (
          <button type="button" onClick={() => setAusgeblendet(true)} className="min-h-11 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground">
            Ausblenden
          </button>
        ) : null}
      </div>
      <div className="min-w-0 text-body text-muted-foreground" aria-live="polite">
        {!suchname ? <p className="mt-1">Für dieses Ziel gibt es hier keine Angebote von Viator.</p> : null}
        {suchname && ausgeblendet ? <p className="mt-1">Du hast Viator ausgeblendet.</p> : null}
        {phase === 'laeuft' && sichtbar && !ausgeblendet ? <p aria-busy="true" className="mt-1">Viator wird geladen …</p> : null}
        {phase === 'fehler' ? <p className="mt-1">Viator konnte gerade nicht geladen werden.</p> : null}
      </div>
      {phase === 'laeuft' && sichtbar && !ausgeblendet ? <Ladeflaeche className="mt-4 h-48 rounded-control" /> : null}
      <div ref={hostRef} data-viator-montage={zeigen ? 'sichtbar' : 'leer'} hidden={!zeigen} className="mt-4 min-w-0" />
      {suchname ? (
        <p className="mt-3 max-w-prose text-meta text-muted-foreground">
          Viator lädt diese Angebote direkt, auch die Buchung läuft dort.{' '}
          <a href={VIATOR_DATENSCHUTZ_HREF} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
            Datenschutz von Viator
          </a>
        </p>
      ) : null}
    </section>
  )
}
