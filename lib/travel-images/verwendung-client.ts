import type { UnsplashFoto } from '@/lib/travel-images/foto'

// Meldet im Browser, dass ein Unsplash-Foto tatsächlich dargestellt wird (Pflicht der API-Richtlinien bei Verwendung eines
// Fotos). Aufgerufen wird dies erst, wenn die Bilddatei geladen ist (`onLoad`), nie beim Suchen oder Ausliefern. Ein
// Foto wird je Seitenaufruf und je Sitzung höchstens einmal gemeldet, auch wenn es an mehreren Stellen erscheint
// (Kopf, Karte, Miniatur). Eine Meldung, die der Server nicht annehmen konnte, wird erst beim nächsten Seitenaufruf
// erneut versucht, nie in einer Schleife. Es werden keine Cookies gesendet; der Inhalt ist nur die signierte Meldekennung.

const WEG = '/api/travel-images/verwendet'
const SITZUNG = 'jetnity.unsplash.verwendet'
const MAX_MERKEN = 60
const ERLEDIGT = new Set(['gemeldet', 'bereits', 'aus'])

const versucht = new Set<string>()

function schluesselAus(foto: UnsplashFoto): string {
  try {
    return new URL(foto.fotoUrl).pathname
  } catch {
    return foto.fotoUrl
  }
}

function sitzungLesen(): string[] {
  try {
    const roh = globalThis.sessionStorage?.getItem(SITZUNG)
    const liste: unknown = roh ? JSON.parse(roh) : []
    return Array.isArray(liste) ? liste.filter((eintrag): eintrag is string => typeof eintrag === 'string') : []
  } catch {
    return []
  }
}

function sitzungMerken(schluessel: string): void {
  try {
    const liste = [...sitzungLesen().filter((eintrag) => eintrag !== schluessel), schluessel].slice(-MAX_MERKEN)
    globalThis.sessionStorage?.setItem(SITZUNG, JSON.stringify(liste))
  } catch {
    // Ohne Sitzungsspeicher meldet derselbe Browser dasselbe Foto beim nächsten Seitenaufruf noch einmal; der Server entdoppelt.
  }
}

/** Nur für Tests. */
export function verwendungZuruecksetzen(): void {
  versucht.clear()
}

export function fotoVerwendet(foto: UnsplashFoto | null | undefined): void {
  if (!foto?.meldung || typeof fetch !== 'function') return
  const schluessel = schluesselAus(foto)
  if (versucht.has(schluessel) || sitzungLesen().includes(schluessel)) return
  versucht.add(schluessel)
  void fetch(WEG, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ meldung: foto.meldung }),
    credentials: 'omit',
    keepalive: true,
  })
    .then(async (antwort) => {
      const inhalt = (await antwort.json().catch(() => null)) as { status?: unknown } | null
      if (typeof inhalt?.status === 'string' && ERLEDIGT.has(inhalt.status)) sitzungMerken(schluessel)
    })
    .catch(() => undefined)
}
