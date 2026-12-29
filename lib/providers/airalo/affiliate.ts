// Späterer serverseitiger Travelpayouts-Umwandlungsvertrag.
// Kein Marker, keine Project-ID, kein Token und kein echter Affiliate-Link.

import { AIRALO_P1_ZUSTAND } from '@/lib/trips/airalo-p1/zustand'
import { airaloP1SpaeteresZielZulaessig } from '@/lib/trips/airalo-p1/weiterleitung'

export const AIRALO_P1_TRAVELPAYOUTS_VORLAGE = Object.freeze({
  host: 'tp.media',
  pfad: '/r',
  programm: '8310',
  campaignId: '541',
  marker: null,
  projectId: null,
})

export function airaloP1AffiliateUmwandeln(ziel: unknown): {
  ok: false
  zustand: typeof AIRALO_P1_ZUSTAND
  href: null
  zielZulaessig: boolean
} {
  return {
    ok: false,
    zustand: AIRALO_P1_ZUSTAND,
    href: null,
    zielZulaessig: airaloP1SpaeteresZielZulaessig(ziel),
  }
}
