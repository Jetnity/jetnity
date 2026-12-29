'use client'

import { airaloP1ProduktSichtbar } from '@/lib/trips/airalo-p1/zustand'

/**
 * Deaktivierter Einbindungspunkt. Im normalen Workspace unsichtbar.
 * Kein Platzhalter, kein Kaufknopf, keine Query- oder Storage-Freischaltung.
 */
export function AiraloP1Einbindung() {
  if (airaloP1ProduktSichtbar()) return null
  return null
}
