'use client'

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from 'react'
import { activityWidgetSearch, serverActivityWidgetFreigabe } from '@/lib/activities/widget-konfiguration'

type Suche = ReturnType<typeof activityWidgetSearch>
export const AktivitaetenSuchkontext = createContext<Suche | null>(null)

function useFreigabe(suche: Suche) {
  return useSyncExternalStore(suche.subscribe, suche.read, serverActivityWidgetFreigabe) === 'active'
}

export function useAktivitaetenSuche(reise: string, etappe: string | undefined) {
  const formular = useContext(AktivitaetenSuchkontext)
  const einstieg = JSON.stringify(['eigenstaendig', reise, etappe])
  const [lokal, setLokal] = useState(() => ({ reise, einstieg, suche: activityWidgetSearch(einstieg) }))
  if (!formular && lokal.einstieg !== einstieg) {
    const naechste = activityWidgetSearch(einstieg)
    // Ein Zielwechsel bei entzogenem Consent ist keine neue Anbietersuche.
    const gesperrt = lokal.reise === reise && lokal.suche.read() === 'retired' && naechste.read() === 'waiting'
    setLokal({ reise, einstieg, suche: gesperrt ? lokal.suche : naechste })
  }
  const suche = formular ?? lokal.suche
  const erlaubt = useFreigabe(suche)
  function neu() {
    if (formular) return
    const neueSuche = activityWidgetSearch(einstieg, true)
    if (neueSuche.read() === 'active') setLokal({ reise, einstieg, suche: neueSuche })
  }
  return { suche, erlaubt, neu }
}

/** Freigabe der eingebetteten Anbieter. Gesperrt steht für alle zusammen genau ein Satz, keine leere Karte je Anbieter. */
export default function AktivitaetenWidgetFreigabe({ suche, gesperrt, children }: { suche: Suche; gesperrt: ReactNode; children: ReactNode }) {
  const erlaubt = useFreigabe(suche)
  // Unmounting disposes the provider frame and any pending render generation.
  if (erlaubt) return children
  return (
    <div data-activity-widget-blocked="viator">{gesperrt}</div>
  )
}
