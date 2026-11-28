// Gemeinsame Form der Ortsfotos, die der Weg `/api/travel-images` ausliefert.
//
// Bewusst ohne `server-only`: Der Client importiert nur diese Typen und die kleinen Prüfungen.
// Alles, was Anbieter, Schlüssel oder Netz berührt, liegt in `unsplash.ts` und `city-photo.ts`
// und bleibt auf dem Server.

import type { CityPhoto } from '@/lib/travel-images/city-photo'

/** Zentrale Adresse der Unsplash-Lizenz. Sie gilt für jedes Foto dieses Wegs. */
export const UNSPLASH_LIZENZ_URL = 'https://unsplash.com/license'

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
}

export type CommonsFoto = CityPhoto & { quelle?: 'commons' }

export type Ortsfoto = CommonsFoto | UnsplashFoto

export type Fotogroesse = 'gross' | 'klein'

export function istUnsplashFoto(foto: Ortsfoto | null | undefined): foto is UnsplashFoto {
  return Boolean(foto && 'quelle' in foto && foto.quelle === 'unsplash')
}

/** Adresse des Bildes in der gewünschten Grösse. Commons liefert nur eine Grösse. */
export function fotoSrc(foto: Ortsfoto, groesse: Fotogroesse): string {
  return istUnsplashFoto(foto) && groesse === 'klein' ? foto.srcKlein : foto.src
}

/** Warum der Weg kein Foto geliefert hat. Eine leere Antwort ist nicht dasselbe wie ein Fehler. */
export type FotoGrund = 'kein-foto' | 'nicht-verfuegbar' | 'ungueltig'

export type FotoAntwort = { photo: Ortsfoto | null; grund?: FotoGrund }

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
 * Prüft die Antwort des eigenen Wegs ein zweites Mal im Browser (Verteidigung in der Tiefe): ein Unsplash-Foto
 * nur mit Bildadressen auf dem Unsplash-CDN und Verweisen auf unsplash.com. Alles andere ergibt `null`.
 * Ein Commons-Foto behält seine bisherige Form (`CityPhoto`), geprüft wird dort nur der Typ der Felder.
 */
export function fotoAusAntwort(roh: unknown): Ortsfoto | null {
  if (!roh || typeof roh !== 'object') return null
  const v = roh as Record<string, unknown>
  if (v.quelle === 'unsplash') {
    const src = host(v.src, ['images.unsplash.com'])
    const srcKlein = host(v.srcKlein, ['images.unsplash.com'])
    const fotografUrl = host(v.fotografUrl, ['unsplash.com'])
    const fotoUrl = host(v.fotoUrl, ['unsplash.com'])
    const plattformUrl = host(v.plattformUrl, ['unsplash.com'])
    const lizenzUrl = host(v.lizenzUrl, ['unsplash.com'])
    const alt = zeichenkette(v.alt, 300)
    const fotograf = zeichenkette(v.fotograf, 120)
    if (!src || !srcKlein || !fotografUrl || !fotoUrl || !plattformUrl || !lizenzUrl || !alt || !fotograf) return null
    return { quelle: 'unsplash', src, srcKlein, alt, fotograf, fotografUrl, fotoUrl, plattformUrl, lizenzUrl }
  }
  const felder = ['src', 'title', 'author', 'license', 'licenseUrl', 'sourceUrl'] as const
  if (!felder.every((feld) => typeof v[feld] === 'string' && (v[feld] as string).length > 0)) return null
  return {
    src: v.src as string,
    title: v.title as string,
    author: v.author as string,
    license: v.license as string,
    licenseUrl: v.licenseUrl as string,
    sourceUrl: v.sourceUrl as string,
  }
}
