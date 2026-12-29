// AIRALO-P1 bleibt vorbereitet und im ausgelieferten Produkt fest aus.
// Ein Flag, Query-Parameter, localStorage oder fehlender Feed öffnen keinen Produktpfad.

export const AIRALO_P1_ZUSTAND = 'PREPARED_DISABLED' as const
export const AIRALO_P1_FEED_ANSCHLUSS = false as const
export const AIRALO_P1_AKTIVIERUNGSENTSCHEID = false as const

export type AiraloP1Aktivierungsversuch = {
  flag?: unknown
  feedAngeschlossen?: unknown
  konfigurationGueltig?: unknown
  aktivierungsentscheid?: unknown
  query?: unknown
  localStorageWert?: unknown
}

/** Produktfläche bleibt unsichtbar. Jeder Versuch endet in PREPARED_DISABLED. */
export function airaloP1ProduktSichtbar(versuch: AiraloP1Aktivierungsversuch = {}): false {
  void versuch
  return false
}

export function airaloP1ProduktPfad(versuch: AiraloP1Aktivierungsversuch = {}): {
  sichtbar: false
  zustand: typeof AIRALO_P1_ZUSTAND
  feedAnschluss: false
  aktivierungsentscheid: false
} {
  void versuch
  return {
    sichtbar: false,
    zustand: AIRALO_P1_ZUSTAND,
    feedAnschluss: AIRALO_P1_FEED_ANSCHLUSS,
    aktivierungsentscheid: AIRALO_P1_AKTIVIERUNGSENTSCHEID,
  }
}
