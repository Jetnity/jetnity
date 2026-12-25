'use client'

import * as React from 'react'
import { Ladeflaeche } from '@/components/ui/ladeplatzhalter'
import { DISCOVERCARS_DATENSCHUTZ } from '@/lib/providers/discovercars/widget/vertrag'
import { discoverCarsWidgetLaden, discoverCarsWidgetFreigegeben, type DiscoverCarsWidgetPhase } from '@/lib/providers/discovercars/widget/renderer'
import { ORGANISIEREN_FLAECHE_KLASSE, ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'

// The parent keys this component by trip and unmounts it when the rental area
// is hidden. Display intent is never persisted or transferred to another trip.
export default function DiscoverCarsSuche() {
  const [anzeigen, setAnzeigen] = React.useState(false)
  const [phase, setPhase] = React.useState<DiscoverCarsWidgetPhase>('laedt')
  const host = React.useRef<HTMLDivElement>(null)
  const id = React.useId()
  const widgetFreigegeben = discoverCarsWidgetFreigegeben()

  React.useEffect(() => {
    if (!anzeigen || !host.current) return
    return discoverCarsWidgetLaden(host.current, setPhase)
  }, [anzeigen])

  const fehlgeschlagen = anzeigen && (phase === 'fehler' || phase === 'datenschutz')
  return (
    <section aria-label="Suchformular von DiscoverCars" data-discovercars-suche="1" data-discovercars-zustand={anzeigen ? phase : 'ruhend'} data-organisieren-flaeche="suche" className={ORGANISIEREN_FLAECHE_KLASSE}>
      <h4 className="text-subtitle text-foreground">Suchformular von DiscoverCars</h4>
      {!anzeigen ? <>
        <p id={`${id}-hinweis`} className="mt-1 max-w-prose text-body text-muted-foreground">
          {widgetFreigegeben
            ? 'Das Formular lädt erst, wenn du es öffnest. DiscoverCars erhält dabei Verbindungsdaten und kann Cookies setzen. Deine Reise wird nicht übertragen.'
            : 'Das Suchformular ist hier noch nicht freigegeben. Es wird nicht geladen, und DiscoverCars erhält dadurch keine Daten.'}
        </p>
        {widgetFreigegeben ? (
          <button type="button" onClick={() => { setPhase('laedt'); setAnzeigen(true) }} aria-describedby={`${id}-hinweis`} aria-controls={`${id}-formular`} className={`${ORGANISIEREN_SEKUNDAER_KLASSE} mt-4`}>
            Suchformular laden
          </button>
        ) : null}
      </> : <>
        <div role="status" className="mt-1 max-w-prose text-body text-muted-foreground">
          {phase === 'laedt' ? <p>Suchformular wird geladen …</p> : null}
          {phase === 'sichtbar' ? <p>Bitte prüfe Mietdaten, Alter und Wohnsitz der Person am Steuer. Preise erscheinen in CHF.</p> : null}
          {phase === 'fehler' ? <p>Das Suchformular konnte gerade nicht geladen werden.</p> : null}
          {phase === 'datenschutz' ? <p>Deine Datenschutzeinstellungen verhindern das Laden.</p> : null}
        </div>
        <button type="button" onClick={() => setAnzeigen(false)} className={`${ORGANISIEREN_SEKUNDAER_KLASSE} mt-4`} aria-controls={`${id}-formular`}>
          {fehlgeschlagen ? 'Zurück' : 'Suchformular ausblenden'}
        </button>
      </>}
      {anzeigen && phase === 'laedt' ? <Ladeflaeche className="mt-4 h-48 rounded-control" /> : null}
      <div id={`${id}-formular`} ref={host} hidden={!anzeigen || fehlgeschlagen} className="mt-4 min-w-0 max-w-full" />
      <a href={DISCOVERCARS_DATENSCHUTZ} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-meta text-muted-foreground underline underline-offset-4 hover:text-foreground">
        Datenschutz von DiscoverCars<span className="sr-only">, neuer Tab</span>
      </a>
    </section>
  )
}
