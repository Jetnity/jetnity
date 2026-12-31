'use client'

import { createContext, useContext, useId, type ReactNode } from 'react'
import { useFunktionszustimmung } from '@/lib/privacy/funktionszustimmung'

const WetterAktiv = createContext(false)

/** Configuration only. Individual weather panels never share a grant. */
export function WetterZustimmung({ aktiv, children }: { aktiv: boolean; children: ReactNode }) {
  return <WetterAktiv.Provider value={aktiv}>{children}</WetterAktiv.Provider>
}

export function WetterSchutz({ children }: { children: (signal: AbortSignal) => ReactNode }) {
  const aktiv = useContext(WetterAktiv)
  const hinweis = useId()
  const { signal, zustimmen, widerrufen } = useFunktionszustimmung(aktiv ? 'reisewetter' : null)
  if (!aktiv) return null
  return <section aria-label="Reisewetter" className="my-3 min-w-0 rounded-card border border-border bg-card p-3 text-sm text-foreground">
    {!signal && <p id={hinweis}>
      Mit «Wetter laden» erlaubst du Jetnity, für diesen Ort die auf zwei Dezimalstellen gerundeten
      Koordinaten an OpenWeather zu senden. Anmeldung erforderlich. Du kannst hier jederzeit widerrufen.
    </p>}
    <button type="button" aria-describedby={signal ? undefined : hinweis}
      className={'inline-flex min-h-11 items-center rounded-control font-semibold focus-visible:outline focus-visible:outline-2 ' +
        (signal ? 'underline underline-offset-4' : 'mt-2 bg-primary px-4 text-primary-foreground')}
      onClick={signal ? widerrufen : zustimmen}>
      {signal ? 'Wetterzustimmung widerrufen' : 'Wetter laden'}
    </button>
    {!signal && <a href="https://openweather.co.uk/privacy-policy" target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center px-2 underline">Datenschutz bei OpenWeather</a>}
    {signal && children(signal)}
  </section>
}
