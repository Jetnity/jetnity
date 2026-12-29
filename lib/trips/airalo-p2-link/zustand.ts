// AIRALO-P2 bleibt in drei getrennten Zuständen vorbereitet und geschlossen.
// Query, localStorage, Client-Schalter und fehlende Konfiguration öffnen keinen Produktpfad.

export const AIRALO_P1_FEED_ZUSTAND = 'PREPARED_DISABLED' as const
export const AIRALO_P2_PREVIEW_ZUSTAND = 'PREPARED_DISABLED' as const
export const AIRALO_P2_LINK_ZUSTAND = 'PREPARED_DISABLED' as const
export const AIRALO_P3_PRICES_ZUSTAND = 'HOLD' as const

export const AIRALO_P2_LINK_RELEASE = false as const
export const AIRALO_P2_PREVIEW_STANDARD = false as const

export type AiraloP2Aktivierungsversuch = {
  flag?: unknown
  query?: unknown
  localStorageWert?: unknown
  clientSchalter?: unknown
  konfiguration?: unknown
}

/** Produktfläche bleibt unsichtbar. Jeder Versuch endet in PREPARED_DISABLED. */
export function airaloP2LinkProduktSichtbar(versuch: AiraloP2Aktivierungsversuch = {}): false {
  void versuch
  return false
}

export function airaloP2LinkProduktPfad(versuch: AiraloP2Aktivierungsversuch = {}): {
  sichtbar: false
  zustand: typeof AIRALO_P2_LINK_ZUSTAND
  release: false
} {
  void versuch
  return {
    sichtbar: false,
    zustand: AIRALO_P2_LINK_ZUSTAND,
    release: AIRALO_P2_LINK_RELEASE,
  }
}
