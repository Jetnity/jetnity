'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { readActivityWidgetFreigabe, serverActivityWidgetFreigabe, subscribeActivityWidgetFreigabe } from '@/lib/activities/widget-konfiguration'

export function useAktivitaetenWidgetFreigabe(): boolean {
  return useSyncExternalStore(subscribeActivityWidgetFreigabe, readActivityWidgetFreigabe, serverActivityWidgetFreigabe)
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
