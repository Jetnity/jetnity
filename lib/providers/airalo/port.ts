// Spätere Airalo-Provider-Schnittstelle. P1 liest keinen Feed und erfindet kein Schema.

import { AIRALO_P1_ZUSTAND } from '@/lib/trips/airalo-p1/zustand'
import type { AiraloP1Angebot } from '@/lib/trips/airalo-p1/vertrag'

export type AiraloP1ProviderAntwort = {
  zustand: typeof AIRALO_P1_ZUSTAND
  angebote: readonly AiraloP1Angebot[]
  angefragt: false
}

export type AiraloP1Provider = {
  angeboteLesen: (land: string) => AiraloP1ProviderAntwort
}

export function airaloP1Provider(): AiraloP1Provider {
  return {
    angeboteLesen() {
      return { zustand: AIRALO_P1_ZUSTAND, angebote: [], angefragt: false }
    },
  }
}

export function airaloP1FeedLesen(): { zustand: typeof AIRALO_P1_ZUSTAND; feed: null; schema: null } {
  return { zustand: AIRALO_P1_ZUSTAND, feed: null, schema: null }
}
