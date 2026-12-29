'use client'

import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import { activityWidgetSearch, serverActivityWidgetFreigabe } from '@/lib/activities/widget-konfiguration'

// Standalone views have one implicit entry for the current document.
export const AktivitaetenSuchkontext = createContext(activityWidgetSearch())

export function useAktivitaetenWidgetFreigabe(): boolean {
  const suche = useContext(AktivitaetenSuchkontext)
  return useSyncExternalStore(suche.subscribe, suche.read, serverActivityWidgetFreigabe) === 'active'
}

/** Freigabe der eingebetteten Anbieter. Gesperrt steht für alle zusammen genau ein Satz, keine leere Karte je Anbieter. */
export default function AktivitaetenWidgetFreigabe({ gesperrt, children }: { gesperrt: ReactNode; children: ReactNode }) {
  const erlaubt = useAktivitaetenWidgetFreigabe()
  // Unmounting disposes the provider frame and any pending render generation.
  if (erlaubt) return children
  return (
    <div data-activity-widget-blocked="viator">{gesperrt}</div>
  )
}
