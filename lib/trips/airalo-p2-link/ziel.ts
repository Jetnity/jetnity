// Nur ausdrücklich erlaubte HTTPS-Airalo-Webziele.
// Keine App-Store-Ziele, kein pxf.io, keine offenen Redirects, keine Zugangsdaten in der URL.

export const AIRALO_P2_ZIEL_HOSTS = ['airalo.com', 'www.airalo.com'] as const
export const AIRALO_P2_SYNTHETISCHER_HOST = 'airalo-p2.invalid'
export const AIRALO_P2_SYNTHETISCHER_PFAD = '/synthetisch/'
export const AIRALO_P2_SYNTHETISCHES_ZIEL = 'https://airalo-p2.invalid/synthetisch/angebot-jp-1'

const VERBOTENE_HOST_TEILE = [
  'pxf.io',
  'apps.apple.com',
  'itunes.apple.com',
  'play.google.com',
  'app.adjust.com',
]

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

function hostVerboten(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return VERBOTENE_HOST_TEILE.some((teil) => host === teil || host.endsWith(`.${teil}`))
}

export function airaloP2ZielZulaessig(wert: unknown): wert is string {
  const url = urlLesen(wert)
  if (!url || !httpsOhneBeiwerk(url) || hostVerboten(url.hostname)) return false
  if (!(AIRALO_P2_ZIEL_HOSTS as readonly string[]).includes(url.hostname)) return false
  if (url.pathname.includes('..')) return false
  return true
}

export function airaloP2SynthetischesZielZulaessig(wert: unknown): wert is string {
  const url = urlLesen(wert)
  if (!url || !httpsOhneBeiwerk(url)) return false
  if (url.hostname !== AIRALO_P2_SYNTHETISCHER_HOST) return false
  if (!url.pathname.startsWith(AIRALO_P2_SYNTHETISCHER_PFAD)) return false
  if (url.pathname.includes('..') || url.search !== '') return false
  return true
}

/** Genau einmalige URL-Kodierung. Bereits kodierte Werte werden nicht erneut kodiert. */
export function airaloP2EinmalKodieren(ziel: string): string | null {
  if (!airaloP2ZielZulaessig(ziel) && !airaloP2SynthetischesZielZulaessig(ziel)) return null
  if (/%[0-9A-Fa-f]{2}/.test(ziel)) return null
  return encodeURIComponent(ziel)
}
