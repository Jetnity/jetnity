// Offizielle Feedquelle laut Travelpayouts-Hilfe. Keine privaten Download-URLs im Repository.
// Die konkrete Abruf-URL kommt nur aus geschützten Server-Einstellungen.

export const AIRALO_P2_FEED_HILFE = 'https://support.travelpayouts.com/hc/en-us/articles/17131439719826' as const
export const AIRALO_P2_FEED_FORMAT = 'google-merchant-xml' as const
export const AIRALO_P2_FEED_EMPFOHLEN = 'neu-erweitert' as const

export const AIRALO_P2_ALTE_FEED_FELDER = [
  'g:id',
  'g:title',
  'g:link',
  'g:image_link',
  'g:price',
  'g:google_product_category',
  'g:brand',
] as const

export const AIRALO_P2_NEUE_FEED_FELDER = [
  ...AIRALO_P2_ALTE_FEED_FELDER,
  'g:description',
  'g:condition',
  'g:availability',
  'g:product_type',
  'g:mpn',
  'g:sale_price',
  'g:is_bundle',
] as const

/** Start-Hosts der öffentlich dokumentierten Downloads. Die Drive-Datei-ID bleibt ausserhalb des Repos. */
export const AIRALO_P2_FEED_START_HOSTS = ['www.airalo.com', 'drive.google.com'] as const
export const AIRALO_P2_FEED_REDIRECT_HOSTS = [
  'www.airalo.com',
  'airalo.com',
  'drive.google.com',
  'docs.google.com',
  'drive.usercontent.google.com',
] as const

export const AIRALO_P2_FEED_MAX_BYTES = 2_000_000
export const AIRALO_P2_FEED_TIMEOUT_MS = 8_000
export const AIRALO_P2_FEED_MAX_REDIRECTS = 3

export function airaloP2FeedStartZulaessig(wert: unknown): boolean {
  if (typeof wert !== 'string' || wert.trim() !== wert || wert === '') return false
  let url: URL
  try {
    url = new URL(wert)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.port !== '' || url.hash !== '') {
    return false
  }
  return (AIRALO_P2_FEED_START_HOSTS as readonly string[]).includes(url.hostname)
}

export function airaloP2FeedRedirectZulaessig(wert: unknown): boolean {
  if (typeof wert !== 'string' || wert.trim() !== wert || wert === '') return false
  let url: URL
  try {
    url = new URL(wert)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return false
  return (AIRALO_P2_FEED_REDIRECT_HOSTS as readonly string[]).includes(url.hostname)
}
