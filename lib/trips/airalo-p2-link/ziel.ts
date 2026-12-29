// Nur ausdrücklich erlaubte HTTPS-Airalo-Webziele.
// Keine App-Store-Ziele, kein pxf.io, keine offenen Redirects, keine Zugangsdaten in der URL.

export const AIRALO_P2_ZIEL_HOSTS = ['airalo.com', 'www.airalo.com'] as const
export const AIRALO_P2_SYNTHETISCHER_HOST = 'airalo-p2.invalid'
export const AIRALO_P2_SYNTHETISCHER_PFAD = '/synthetisch/'
export const AIRALO_P2_SYNTHETISCHES_ZIEL = 'https://airalo-p2.invalid/synthetisch/angebot-jp-1'

// Nur die beiden öffentlichen Länderziele aus dem P2-Vertrag.
// Exakter Vergleich vor jeder Normalisierung, auch für das Testziel.
const ZIELE = new Set(['https://www.airalo.com/japan-esim', 'https://www.airalo.com/thailand-esim'])

export function airaloP2ZielZulaessig(wert: unknown): wert is string {
  return typeof wert === 'string' && ZIELE.has(wert)
}

export function airaloP2SynthetischesZielZulaessig(wert: unknown): wert is string {
  return wert === AIRALO_P2_SYNTHETISCHES_ZIEL
}

/** Genau einmalige URL-Kodierung. Bereits kodierte Werte werden nicht erneut kodiert. */
export function airaloP2EinmalKodieren(ziel: string): string | null {
  if (!airaloP2ZielZulaessig(ziel) && !airaloP2SynthetischesZielZulaessig(ziel)) return null
  if (/%[0-9A-Fa-f]{2}/.test(ziel)) return null
  return encodeURIComponent(ziel)
}
