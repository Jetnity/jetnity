// Spätere Zielprüfung und Harness-Kaufentscheid.
// Nur HTTPS. Keine Nutzer- oder Feed-Weiterleitung. Produktpfad bleibt unerreichbar.

import { airaloP1EinwilligungErlaubt } from '@/lib/trips/airalo-p1/einwilligung'
import { airaloP1ProduktSichtbar } from '@/lib/trips/airalo-p1/zustand'

export const AIRALO_P1_SPAETERE_ZIEL_HOSTS = ['airalo.com', 'www.airalo.com', 'tp.media'] as const
export const AIRALO_P1_SYNTHETISCHER_HOST = 'airalo-p1.invalid'
export const AIRALO_P1_SYNTHETISCHER_PFAD = '/synthetisch/'

export type AiraloP1Kaufversuch = {
  ziel: unknown
  einwilligung: unknown
  aktion: unknown
  harness: unknown
}

export type AiraloP1Kaufentscheid =
  | { weiter: true; href: string }
  | { weiter: false; grund: 'PRODUKT' | 'AKTION' | 'EINWILLIGUNG' | 'ZIEL' }

function urlLesen(wert: unknown): URL | null {
  if (typeof wert !== 'string' || wert.trim() !== wert || wert === '') return null
  try {
    return new URL(wert)
  } catch {
    return null
  }
}

function httpsOhneBeiwerk(url: URL): boolean {
  return url.protocol === 'https:'
    && url.username === ''
    && url.password === ''
    && url.port === ''
    && url.hash === ''
}

export function airaloP1SpaeteresZielZulaessig(wert: unknown): boolean {
  const url = urlLesen(wert)
  if (!url || !httpsOhneBeiwerk(url)) return false
  return (AIRALO_P1_SPAETERE_ZIEL_HOSTS as readonly string[]).includes(url.hostname)
}

export function airaloP1SynthetischesZielZulaessig(wert: unknown): wert is string {
  const url = urlLesen(wert)
  if (!url || !httpsOhneBeiwerk(url)) return false
  if (url.hostname !== AIRALO_P1_SYNTHETISCHER_HOST) return false
  if (!url.pathname.startsWith(AIRALO_P1_SYNTHETISCHER_PFAD)) return false
  if (url.pathname.includes('..') || url.search !== '') return false
  return true
}

export function airaloP1KaufEntscheiden(versuch: AiraloP1Kaufversuch): AiraloP1Kaufentscheid {
  if (versuch.harness !== true || airaloP1ProduktSichtbar()) {
    return { weiter: false, grund: 'PRODUKT' }
  }
  if (versuch.aktion !== 'nutzer') return { weiter: false, grund: 'AKTION' }
  if (!airaloP1EinwilligungErlaubt(versuch.einwilligung)) return { weiter: false, grund: 'EINWILLIGUNG' }
  if (!airaloP1SynthetischesZielZulaessig(versuch.ziel)) return { weiter: false, grund: 'ZIEL' }
  return { weiter: true, href: versuch.ziel }
}
