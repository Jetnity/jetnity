// Gemeinsame Form der Ortsfotos, die der Weg `/api/travel-images` ausliefert.
//
// Unsplash ist die einzige Fotoquelle für Ortsbilder. Bewusst ohne `server-only`: Der Client importiert nur diese
// Typen und die kleinen Prüfungen. Alles, was Anbieter, Schlüssel oder Netz berührt, liegt in `unsplash.ts` und bleibt
// auf dem Server.

/** Zentrale Adresse der Unsplash-Lizenz. Sie gilt für jedes Foto dieses Wegs. */
export const UNSPLASH_LIZENZ_URL = 'https://unsplash.com/license?utm_source=jetnity&utm_medium=referral'

/**
 * Ein Foto von Unsplash, bereits geprüft und für die Anzeige aufbereitet.
 * Alle Adressen kommen aus der geprüften Antwort der API, nie ungeprüft vom Client.
 */
export type UnsplashFoto = {
  quelle: 'unsplash'
  /** Reisekopf, ca. 1600 px Breite. */
  src: string
  /** Karten und Miniaturen, ca. 720 px Breite. */
  srcKlein: string
  /** Alt-Text auf Deutsch in Schweizer Schreibweise; nie die englische Beschreibung des Anbieters. */
  alt: string
  fotograf: string
  fotografUrl: string
  fotoUrl: string
  plattformUrl: string
  lizenzUrl: string
  /**
   * Signierte Meldekennung für die «Download»-Meldung an Unsplash (siehe `unsplash.ts`). Sie enthält nur die Foto-Kennung,
   * den öffentlichen Parameter `ixid` und eine Frist, dazu eine Signatur; weder die Adresse der API noch den Zugangsschlüssel.
   * Ohne sie bleibt das Foto anzeigbar, es wird nur nicht gemeldet.
   */
  meldung?: string
}

/** Form der Meldekennung: zwei Teile in Base64url (Nutzlast und HMAC-SHA-256). */
export const MELDEKENNUNG_FORM = /^[A-Za-z0-9_-]{16,900}\.[A-Za-z0-9_-]{43}$/

export type Fotogroesse = 'gross' | 'klein'

/** Adresse des Bildes in der gewünschten Grösse. */
export function fotoSrc(foto: UnsplashFoto, groesse: Fotogroesse): string {
  return groesse === 'klein' ? foto.srcKlein : foto.src
}

/** Warum der Weg kein Foto geliefert hat. Eine leere Antwort ist nicht dasselbe wie ein Fehler. */
export type FotoGrund = 'kein-foto' | 'nicht-verfuegbar' | 'ungueltig'

export type FotoAntwort = { photo: UnsplashFoto | null; grund?: FotoGrund }

function zeichenkette(wert: unknown, max = 2000): string | null {
  return typeof wert === 'string' && wert.length > 0 && wert.length <= max ? wert : null
}

function host(wert: unknown, erlaubt: readonly string[]): string | null {
  const adresse = zeichenkette(wert)
  if (!adresse) return null
  try {
    const url = new URL(adresse)
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && erlaubt.includes(url.hostname) ? url.href : null
  } catch {
    return null
  }
}

/**
 * Prüft die Antwort des eigenen Wegs ein zweites Mal im Browser (Verteidigung in der Tiefe): ein Foto nur mit
 * Bildadressen auf dem Unsplash-CDN und Verweisen auf unsplash.com. Alles andere, auch jede andere Quelle, ergibt `null`.
 */
export function fotoAusAntwort(roh: unknown): UnsplashFoto | null {
  if (!roh || typeof roh !== 'object') return null
  const v = roh as Record<string, unknown>
  if (v.quelle !== 'unsplash') return null
  const src = host(v.src, ['images.unsplash.com'])
  const srcKlein = host(v.srcKlein, ['images.unsplash.com'])
  const fotografUrl = host(v.fotografUrl, ['unsplash.com'])
  const fotoUrl = host(v.fotoUrl, ['unsplash.com'])
  const plattformUrl = host(v.plattformUrl, ['unsplash.com'])
  const lizenzUrl = host(v.lizenzUrl, ['unsplash.com'])
  const alt = zeichenkette(v.alt, 300)
  const fotograf = zeichenkette(v.fotograf, 120)
  if (!src || !srcKlein || !fotografUrl || !fotoUrl || !plattformUrl || !lizenzUrl || !alt || !fotograf) return null
  const meldung = typeof v.meldung === 'string' && MELDEKENNUNG_FORM.test(v.meldung) ? v.meldung : undefined
  return { quelle: 'unsplash', src, srcKlein, alt, fotograf, fotografUrl, fotoUrl, plattformUrl, lizenzUrl, ...(meldung ? { meldung } : {}) }
}
