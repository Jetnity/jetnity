'use client'

import { airaloP2LinkProduktSichtbar } from '@/lib/trips/airalo-p2-link/zustand'

/**
 * Deaktivierter Einbindungspunkt unterhalb des Kategorieinhalts.
 * Im normalen Workspace unsichtbar. Kein Platzhalter, kein Kaufknopf,
 * keine Query- oder Storage-Freischaltung.
 */
export function AiraloP2Einbindung() {
  if (airaloP2LinkProduktSichtbar()) return null
  return null
}
