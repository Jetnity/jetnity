import 'server-only'

import { landName } from '@/lib/country/darstellung'
import type { Ort } from '@/lib/places/domain'
import { providerOpsInMemoryCostGuard, providerOpsIstProduction } from '@/lib/provider-ops'
import { fotoAlt } from '@/lib/travel-images/anzeige'
import { UNSPLASH_LIZENZ_URL, type UnsplashFoto } from '@/lib/travel-images/foto'
import { ortPlausibel, type Ortsbezug } from '@/lib/travel-images/plausibel'

// Schlanke Anbindung der Unsplash-API für Ortsfotos.
//
//   · Der Zugangsschlüssel wird nur hier und nur auf dem Server gelesen. Er steht in keinem Rückgabewert,
//     keiner Fehlermeldung, keinem Protokoll und keiner Adresse (Übergabe nur im Kopf `Authorization`).
//   · Production bleibt hart aus (wie die übrigen Anbieter); ohne Schlüssel gibt es keinen Aufruf.
//   · Pro Ort wird höchstens einmal pro Tag gesucht (Zwischenspeicher), und die Aufrufe je Stunde sind
//     unterhalb des Demo-Limits von 50 begrenzt. Die Antwort des Anbieters (`X-Ratelimit-Remaining`)
//     hat Vorrang vor dem eigenen Zähler.
//   · Der Ort wird nie aus einer Eingabe des Clients gesucht, sondern aus dem belegten Ort der Datenbank.
//   · Ein Foto wird nur gezeigt, wenn es zum Ort plausibel ist (`plausibel.ts`).
//   · Zeigt Jetnity ein Foto, meldet der Server dies einmal an den «Download»-Weg des Anbieters (Pflicht der API-Richtlinien).
//     Die Adresse dafür bleibt auf dem Server; sie steht in keiner Antwort an den Client.

const API = 'https://api.unsplash.com/search/photos'
const API_HOST = 'api.unsplash.com'
const BILDHOST = 'images.unsplash.com'
const UTM = { utm_source: 'jetnity', utm_medium: 'referral' } as const

export const KOPF_BREITE = 1600
export const KLEIN_BREITE = 720
const MIN_BREITE = 1600
const MIN_VERHAELTNIS = 1.2
const ANZAHL_TREFFER = 12
/** Wie viele geeignete Fotos je Ort bereitliegen: eines für den Reisekopf, bis zu zwei weitere für eine zweite Stelle derselben Seite. */
const MAX_FOTOS_JE_ORT = 3

const TAG_MS = 24 * 60 * 60 * 1000
const STUNDE_MS = 60 * 60 * 1000
const FEHLER_MS = 5 * 60 * 1000
const PAUSE_MS = 15 * 60 * 1000
const MAX_EINTRAEGE = 500
const MAX_ANTWORT_BYTES = 512_000
const ZEITLIMIT_MS = 6000

export type OrtsfotoErgebnis =
  | { art: 'foto'; foto: UnsplashFoto; weitere: readonly UnsplashFoto[] }
  | { art: 'kein-foto' }
  | { art: 'nicht-verfuegbar'; grund: 'aus' | 'limit' | 'fehler' }

export type OrtLesung = { art: 'ort'; ort: Ort } | { art: 'unbekannt' } | { art: 'nicht-verfuegbar' }

export type UnsplashUmgebung = Readonly<Record<string, string | undefined>>

export type UnsplashZustand = { aktiv: true; schluessel: string } | { aktiv: false; grund: 'production' | 'ohne-zugang' }

/** Production hart aus; ohne Schlüssel kein Aufruf. Der Schlüssel verlässt diese Datei nicht. */
export function unsplashZustand(umgebung: UnsplashUmgebung = process.env): UnsplashZustand {
  if (providerOpsIstProduction(umgebung.VERCEL_ENV)) return { aktiv: false, grund: 'production' }
  const schluessel = umgebung.UNSPLASH_ACCESS_KEY?.trim()
  return schluessel ? { aktiv: true, schluessel } : { aktiv: false, grund: 'ohne-zugang' }
}

// ---------------------------------------------------------------------------------------------
// Prüfung einer Antwort des Anbieters (nicht vertrauenswürdig)
// ---------------------------------------------------------------------------------------------

function text(wert: unknown, max: number): string {
  if (typeof wert !== 'string' || wert.length > max * 8) return ''
  return wert.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

function mitUtm(adresse: string): string {
  const url = new URL(adresse)
  for (const [schluessel, wert] of Object.entries(UTM)) url.searchParams.set(schluessel, wert)
  return url.href
}

function bildAdresse(roh: unknown, breite: number): string | null {
  if (typeof roh !== 'string' || roh.length > 2000) return null
  try {
    const url = new URL(roh)
    if (url.protocol !== 'https:' || url.hostname !== BILDHOST || url.username || url.password || url.port) return null
    if (!/^\/photo-[A-Za-z0-9_-]{6,80}$/.test(url.pathname)) return null
    url.searchParams.set('w', String(breite))
    url.searchParams.set('q', '75')
    url.searchParams.set('fit', 'max')
    url.searchParams.set('auto', 'format')
    url.hash = ''
    return url.href
  } catch {
    return null
  }
}

function zahl(wert: unknown): number {
  return typeof wert === 'number' && Number.isFinite(wert) ? wert : 0
}

/**
 * Prüft ein einzelnes Suchergebnis und macht daraus ein Foto der Anzeige oder `null`.
 * Verlangt: gültige Kennung, Bildadresse auf dem Unsplash-CDN, Fotograf (die Nennung ist Pflicht),
 * Querformat mit mindestens 1600 px Breite, keine bezahlte Platzierung, Plausibilität zum Ort.
 */
export function unsplashFotoAus(roh: unknown, bezug: Ortsbezug, anzeige: { name: string; land: string }): UnsplashFoto | null {
  if (!roh || typeof roh !== 'object') return null
  const v = roh as Record<string, unknown>
  const id = typeof v.id === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(v.id) ? v.id : null
  if (!id) return null
  const breite = zahl(v.width)
  const hoehe = zahl(v.height)
  if (breite < MIN_BREITE || hoehe < 1 || breite / hoehe < MIN_VERHAELTNIS) return null
  if (v.sponsorship) return null

  const urls = v.urls as Record<string, unknown> | undefined
  const src = bildAdresse(urls?.raw, KOPF_BREITE)
  const srcKlein = bildAdresse(urls?.raw, KLEIN_BREITE)
  if (!src || !srcKlein) return null

  const nutzer = v.user as Record<string, unknown> | undefined
  const fotograf = text(nutzer?.name, 80)
  const benutzername = typeof nutzer?.username === 'string' && /^[A-Za-z0-9_.-]{1,60}$/.test(nutzer.username) ? nutzer.username : null
  if (!fotograf || !benutzername) return null

  const schlagwoerter = Array.isArray(v.tags)
    ? v.tags.slice(0, 40).map((tag) => text((tag as Record<string, unknown> | null)?.title, 60))
    : []
  const ortAngabe = v.location as Record<string, unknown> | null | undefined
  const urteil = ortPlausibel(bezug, {
    felder: [
      text(v.description, 300),
      text(v.alt_description, 300),
      text(v.slug, 200).replace(/-/g, ' '),
      ...schlagwoerter,
      text(ortAngabe?.name, 120),
      text(ortAngabe?.city, 80),
    ],
    land: text(ortAngabe?.country, 60) || null,
  })
  if (!urteil.plausibel) return null

  const foto: UnsplashFoto = {
    quelle: 'unsplash',
    src,
    srcKlein,
    alt: fotoAlt(anzeige.name, anzeige.land),
    fotograf,
    fotografUrl: mitUtm(`https://unsplash.com/@${benutzername}`),
    fotoUrl: mitUtm(`https://unsplash.com/photos/${id}`),
    plattformUrl: mitUtm('https://unsplash.com/'),
    lizenzUrl: UNSPLASH_LIZENZ_URL,
  }
  const meldung = meldeAdresse(id, (v.links as Record<string, unknown> | undefined)?.download_location)
  if (meldung) zustandHolen().meldungen.set(foto, { adresse: meldung, zustand: 'offen', versuche: 0 })
  return foto
}

// ---------------------------------------------------------------------------------------------
// «Download»-Meldung: Zeigt Jetnity ein Unsplash-Foto, ruft der Server einmal die Meldeadresse des Fotos auf
// (`links.download_location`, mit demselben Zugangskopf wie die Suche). Die Adresse hängt nur an der Foto-Instanz
// (WeakMap) und steht damit weder im Foto-Wert noch in einer Antwort an den Client. Sie wird vor Gebrauch streng geprüft
// (Host, Pfad mit der Foto-Kennung, nur einfache Suchparameter), damit eine manipulierte Antwort keinen anderen
// Aufruf auslösen kann. Die Meldung läuft im Hintergrund, blockiert nie die Anzeige und wird höchstens dreimal versucht.
// ---------------------------------------------------------------------------------------------

type Meldung = { adresse: string; zustand: 'offen' | 'laeuft' | 'gemeldet' | 'aufgegeben'; versuche: number }
const MAX_MELDEVERSUCHE = 3
const MELDUNG_ZEITLIMIT_MS = 4000

/** Die geprüfte Meldeadresse zu einem Foto oder `null`. Nichts ausser Foto-Kennung und einfachen Parametern wird übernommen. */
function meldeAdresse(id: string, roh: unknown): string | null {
  if (typeof roh !== 'string' || roh.length > 600) return null
  try {
    const url = new URL(roh)
    if (url.protocol !== 'https:' || url.hostname !== API_HOST || url.username || url.password || url.port) return null
    if (url.pathname !== `/photos/${id}/download`) return null
    const ausgabe = new URL(`https://${API_HOST}/photos/${id}/download`)
    let anzahl = 0
    for (const [name, wert] of url.searchParams) {
      if (++anzahl > 4 || !/^[a-z_]{1,20}$/.test(name) || !/^[A-Za-z0-9_=.-]{1,300}$/.test(wert)) return null
      ausgabe.searchParams.set(name, wert)
    }
    return ausgabe.href
  } catch {
    return null
  }
}

/** Namen, unter denen der belegte Ort in Fotoangaben vorkommen darf. Höchstens 24 Namen, je 3–60 Zeichen. */
export function ortsbezug(ort: Ort): { bezug: Ortsbezug; suche: string; anzeige: { name: string; land: string } } | null {
  const land = ort.countryCode?.trim().toUpperCase() ?? ''
  if (!/^[A-Z]{2}$/.test(land) || ort.typ === 'country' || ort.typ === 'airport') return null
  const alias = (ort.keywords ?? '').split(',').map((teil) => teil.trim())
  const namen = [ort.name, ort.sourceName ?? '', ...alias]
    .map((name) => name.replace(/\s+/g, ' ').trim())
    .filter((name) => name.length >= 3 && name.length <= 60)
  const suchname = (ort.sourceName ?? ort.name).replace(/\s+/g, ' ').trim()
  if (suchname.length < 3 || suchname.length > 60) return null
  const landEnglisch = landName(land, 'en')
  const suche = landEnglisch && landEnglisch.toUpperCase() !== land ? `${suchname} ${landEnglisch}` : suchname
  return { bezug: { namen: [...new Set(namen)].slice(0, 24), land }, suche, anzeige: { name: ort.name, land } }
}

// ---------------------------------------------------------------------------------------------
// Aufruf, Zwischenspeicher, Begrenzung
// ---------------------------------------------------------------------------------------------

const BUDGET_KENNUNG = 'unsplash:search'
const MELDE_KENNUNG = 'unsplash:download'

type Zustand = {
  pausiertBis: number
  speicher: Map<string, { bis: number; wert: Promise<OrtsfotoErgebnis> }>
  meldungen: WeakMap<UnsplashFoto, Meldung>
  stundenBudget: ReturnType<typeof providerOpsInMemoryCostGuard>
  jeClient: ReturnType<typeof providerOpsInMemoryCostGuard>
  meldeBudget: ReturnType<typeof providerOpsInMemoryCostGuard>
}

// Zwischenspeicher, Pause und Budgets hängen an `globalThis`, nicht an der Moduldatei: Next.js baut Seiten und
// Route-Handler als getrennte Einstiege und lädt diese Datei dann mehrfach. Mit eigenem Zustand je Einstieg hätte jeder
// seinen eigenen Zwischenspeicher und seine eigenen 40 Suchen je Stunde, und das Demo-Limit des Anbieters (50 je Stunde)
// wäre nicht mehr gedeckt. Der Schlüssel `Symbol.for` ist in allen Instanzen derselbe.
const ZUSTAND_SCHLUESSEL = Symbol.for('jetnity.travel-images.unsplash')

function zustandErzeugen(): Zustand {
  return {
    pausiertBis: 0,
    speicher: new Map(),
    meldungen: new WeakMap(),
    stundenBudget: providerOpsInMemoryCostGuard({ fensterMs: STUNDE_MS, anfragenJeFenster: 40, tagMs: TAG_MS, anfragenJeTag: 400 }),
    jeClient: providerOpsInMemoryCostGuard({ fensterMs: 10 * 60 * 1000, anfragenJeFenster: 24, tagMs: TAG_MS, anfragenJeTag: 120 }),
    meldeBudget: providerOpsInMemoryCostGuard({ fensterMs: STUNDE_MS, anfragenJeFenster: 60, tagMs: TAG_MS, anfragenJeTag: 600 }),
  }
}

function zustandHolen(): Zustand {
  const halter = globalThis as unknown as Record<symbol, Zustand | undefined>
  return (halter[ZUSTAND_SCHLUESSEL] ??= zustandErzeugen())
}

/** Nur für Tests: leert Zwischenspeicher, Pause und Zähler. */
export function unsplashZuruecksetzen(): void {
  const z = zustandHolen()
  z.speicher.clear()
  z.pausiertBis = 0
  z.stundenBudget.leeren()
  z.jeClient.leeren()
  z.meldeBudget.leeren()
}

async function antwortLesen(antwort: Response): Promise<unknown> {
  const reader = antwort.body?.getReader()
  if (!reader) throw new Error('keine Antwort')
  const teile: Uint8Array[] = []
  let groesse = 0
  try {
    while (true) {
      const naechster = await reader.read()
      if (naechster.done) break
      groesse += naechster.value.length
      if (groesse > MAX_ANTWORT_BYTES) throw new Error('Antwort zu gross')
      teile.push(naechster.value)
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
  return JSON.parse(Buffer.concat(teile).toString('utf8'))
}

async function suchen(
  suche: string,
  bezug: Ortsbezug,
  anzeige: { name: string; land: string },
  schluessel: string,
): Promise<OrtsfotoErgebnis> {
  const z = zustandHolen()
  const jetzt = Date.now()
  if (z.pausiertBis > jetzt) return { art: 'nicht-verfuegbar', grund: 'limit' }
  const erlaubt = await z.stundenBudget.erlaubt(BUDGET_KENNUNG, () => Date.now())
  if (!erlaubt.ok) return { art: 'nicht-verfuegbar', grund: 'limit' }

  const adresse = new URL(API)
  adresse.searchParams.set('query', suche)
  adresse.searchParams.set('per_page', String(ANZAHL_TREFFER))
  adresse.searchParams.set('orientation', 'landscape')
  adresse.searchParams.set('content_filter', 'high')
  adresse.searchParams.set('order_by', 'relevant')

  try {
    const antwort = await fetch(adresse, {
      headers: { Authorization: `Client-ID ${schluessel}`, 'Accept-Version': 'v1', Accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(ZEITLIMIT_MS),
    })
    const uebrig = Number(antwort.headers.get('x-ratelimit-remaining'))
    if (antwort.headers.get('x-ratelimit-remaining') !== null && Number.isFinite(uebrig) && uebrig <= 1) {
      z.pausiertBis = Date.now() + PAUSE_MS
    }
    if (antwort.status === 403 || antwort.status === 429) {
      z.pausiertBis = Date.now() + PAUSE_MS
      return { art: 'nicht-verfuegbar', grund: 'limit' }
    }
    if (antwort.status === 401) {
      z.pausiertBis = Date.now() + PAUSE_MS
      return { art: 'nicht-verfuegbar', grund: 'fehler' }
    }
    if (!antwort.ok) return { art: 'nicht-verfuegbar', grund: 'fehler' }
    const daten = (await antwortLesen(antwort)) as { results?: unknown }
    if (!Array.isArray(daten.results)) return { art: 'nicht-verfuegbar', grund: 'fehler' }
    const fotos: UnsplashFoto[] = []
    for (const treffer of daten.results.slice(0, ANZAHL_TREFFER)) {
      const foto = unsplashFotoAus(treffer, bezug, anzeige)
      if (foto) fotos.push(foto)
      if (fotos.length >= MAX_FOTOS_JE_ORT) break
    }
    const [erstes, ...weitere] = fotos
    return erstes ? { art: 'foto', foto: erstes, weitere } : { art: 'kein-foto' }
  } catch {
    return { art: 'nicht-verfuegbar', grund: 'fehler' }
  }
}

function ablauf(ergebnis: OrtsfotoErgebnis): number {
  return ergebnis.art === 'nicht-verfuegbar' ? FEHLER_MS : TAG_MS
}

export type OrtsfotoOptionen = {
  /** Liest den belegten Ort zur Kennung. Wird nur bei einem Zwischenspeicher-Fehlgriff aufgerufen. */
  lesen: (place: string, country: string) => Promise<OrtLesung>
  /**
   * Kennung des anfragenden Clients für die Begrenzung je Client. Ohne Angabe fragt der Server selbst an (Seitenaufbau
   * für Startseite und Entdecken): dann begrenzt nur das Gesamtbudget, nicht ein einzelner Client.
   */
  client?: string
  /** Welches der geeigneten Fotos des Ortes (0 = erstes). Gibt es weniger, gilt das erste. Dieselbe Suche, kein weiterer Aufruf. */
  nr?: number
  umgebung?: UnsplashUmgebung
}

async function ortsfotoLaden(
  place: string,
  country: string,
  optionen: OrtsfotoOptionen,
  schluesselDerAnwendung: string,
): Promise<OrtsfotoErgebnis> {
  const { speicher, jeClient } = zustandHolen()
  const schluessel = `${place}:${country}`
  const jetzt = Date.now()
  const vorhanden = speicher.get(schluessel)
  if (vorhanden && vorhanden.bis > jetzt) return vorhanden.wert

  // Der Eintrag steht vor dem ersten `await`, damit gleichzeitige Anfragen für denselben Ort eine Suche teilen.
  // Nur ein Fehlgriff verbraucht Budget des Clients; wer aus dem Zwischenspeicher bedient wird, zählt nicht.
  if (speicher.size >= MAX_EINTRAEGE) speicher.delete(speicher.keys().next().value!)
  const eintrag = { bis: jetzt + TAG_MS, wert: Promise.resolve<OrtsfotoErgebnis>({ art: 'kein-foto' }) }
  eintrag.wert = (async (): Promise<OrtsfotoErgebnis> => {
    try {
      if (optionen.client !== undefined) {
        const erlaubt = await jeClient.erlaubt(optionen.client, () => Date.now())
        if (!erlaubt.ok) {
          if (speicher.get(schluessel) === eintrag) speicher.delete(schluessel)
          return { art: 'nicht-verfuegbar', grund: 'limit' }
        }
      }
      const lesung = await optionen.lesen(place, country)
      if (lesung.art === 'nicht-verfuegbar') return { art: 'nicht-verfuegbar', grund: 'fehler' }
      if (lesung.art === 'unbekannt') return { art: 'kein-foto' }
      const bezug = ortsbezug(lesung.ort)
      if (!bezug) return { art: 'kein-foto' }
      return await suchen(bezug.suche, bezug.bezug, bezug.anzeige, schluesselDerAnwendung)
    } catch {
      return { art: 'nicht-verfuegbar', grund: 'fehler' }
    }
  })()
  speicher.set(schluessel, eintrag)
  void eintrag.wert.then((ergebnis) => {
    if (speicher.get(schluessel) === eintrag) eintrag.bis = Date.now() + ablauf(ergebnis)
  })
  return eintrag.wert
}

/**
 * Meldet ein gezeigtes Foto einmal an den «Download»-Weg des Anbieters. Läuft im Hintergrund, wirft nie und wartet nie.
 * Ohne geprüfte Meldeadresse, nach erfolgter Meldung, während einer Pause des Anbieters oder bei erschöpftem
 * Meldebudget geschieht nichts (ein späterer Aufruf versucht es erneut, höchstens dreimal je Foto).
 */
function fotoMelden(foto: UnsplashFoto, schluessel: string): void {
  const z = zustandHolen()
  const meldung = z.meldungen.get(foto)
  if (!meldung || meldung.zustand !== 'offen' || z.pausiertBis > Date.now()) return
  meldung.zustand = 'laeuft'
  void (async () => {
    const wiederOeffnen = (zaehlen: boolean) => {
      if (zaehlen) meldung.versuche += 1
      meldung.zustand = meldung.versuche >= MAX_MELDEVERSUCHE ? 'aufgegeben' : 'offen'
    }
    try {
      const erlaubt = await z.meldeBudget.erlaubt(MELDE_KENNUNG, () => Date.now())
      if (!erlaubt.ok) return wiederOeffnen(false)
      const antwort = await fetch(meldung.adresse, {
        headers: { Authorization: `Client-ID ${schluessel}`, 'Accept-Version': 'v1', Accept: 'application/json' },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(MELDUNG_ZEITLIMIT_MS),
      })
      await antwort.body?.cancel().catch(() => undefined)
      if (antwort.ok) {
        meldung.zustand = 'gemeldet'
        return
      }
      if (antwort.status === 401 || antwort.status === 403 || antwort.status === 429) z.pausiertBis = Date.now() + PAUSE_MS
      wiederOeffnen(true)
    } catch {
      wiederOeffnen(true)
    }
  })()
}

/**
 * Ein belegtes Ortsfoto von Unsplash oder der Grund, warum es keines gibt.
 * Reihenfolge: Zwischenspeicher (24 h pro Ort) → Zustand → Begrenzung je Client → belegter Ort → Suche.
 * Ein ausgeliefertes Foto wird zudem einmal im Hintergrund an Unsplash gemeldet («Download»).
 */
export async function unsplashOrtsfoto(place: string, country: string, optionen: OrtsfotoOptionen): Promise<OrtsfotoErgebnis> {
  if (!/^geonames:[1-9]\d{0,8}$/.test(place) || !/^[A-Z]{2}$/.test(country)) return { art: 'kein-foto' }
  const zustand = unsplashZustand(optionen.umgebung)
  if (!zustand.aktiv) return { art: 'nicht-verfuegbar', grund: 'aus' }

  const ergebnis = await ortsfotoLaden(place, country, optionen, zustand.schluessel)
  if (ergebnis.art !== 'foto') return ergebnis
  const nr = Number.isInteger(optionen.nr) && optionen.nr! > 0 ? optionen.nr! : 0
  const foto = nr > 0 ? (ergebnis.weitere[nr - 1] ?? ergebnis.foto) : ergebnis.foto
  fotoMelden(foto, zustand.schluessel)
  return { art: 'foto', foto, weitere: [] }
}
