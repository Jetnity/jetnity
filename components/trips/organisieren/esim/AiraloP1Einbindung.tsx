'use client'

import { airaloP1ProduktSichtbar } from '@/lib/trips/airalo-p1/zustand'

/**
 * Deaktivierter Einbindungspunkt. Im normalen Workspace unsichtbar.
 * Kein Platzhalter, kein Kaufknopf, keine Query- oder Storage-Freischaltung.
 */
export function AiraloP1Einbindung() {
  if (airaloP1ProduktSichtbar({
    flag: typeof window === 'undefined' ? undefined : (window as Window & { AIRALO_P1?: unknown }).AIRALO_P1,
    query: typeof window === 'undefined' ? undefined : window.location.search,
    localStorageWert: typeof window === 'undefined' ? undefined : window.localStorage?.getItem('airalo-p1'),
  })) {
    return null
  }
  return null
}
