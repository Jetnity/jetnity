import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

import { landName } from '@/lib/country/darstellung'
import type { Ort } from '@/lib/places/domain'
import { providerOpsInMemoryCostGuard, providerOpsIstProduction } from '@/lib/provider-ops'
import { unsplashProduktionsprobe, unsplashSchluessel } from '@/lib/travel-images/produktion'
import { fotoAlt } from '@/lib/travel-images/anzeige'
import {
  UNSPLASH_GESAMTBUDGET_JE_STUNDE,
  UNSPLASH_LIMIT_JE_STUNDE,
  budgetAnbieterLimit,
  budgetFreigeben,
  budgetQuelle,
  budgetSendungSchliessen,
  type SendungsKennung,
} from '@/lib/travel-images/budget'
import { budgetBereitstellen } from '@/lib/travel-images/budget-datenbank'
import { MELDEKENNUNG_FORM, UNSPLASH_LIZENZ_URL, type UnsplashFoto } from '@/lib/travel-images/foto'
import { ortPlausibel, type Ortsbezug } from '@/lib/travel-images/plausibel'

// Schlanke Anbindung der Unsplash-API für Ortsfotos.
//
//   · Der Zugangsschlüssel wird nur hier und nur auf dem Server gelesen. Er steht in keinem Rückgabewert,
//     keiner Fehlermeldung, keinem Protokoll und keiner Adresse (Übergabe nur im Kopf `Authorization`).
//   · Production bleibt zu, bis `UNSPLASH_PRODUCTION_ENABLED` eindeutig ein ist und Projekt,
//     Dienst-JWT, Schlüssel und gemeinsames Budget zusammenpassen. Die übrigen Anbieter
//     bleiben über `providerOpsZustand` hart aus. Ohne Schlüssel gibt es keinen Aufruf.
//   · Es gibt genau eine Stelle, die api.unsplash.com aufruft (`apiAnfrage`). Jeder Aufruf, ob Suche, «Download»-Meldung
//     oder Wiederholung, reserviert vorher einen von höchstens 40 je Stunde bei einem gemeinsamen Speicher (`budget.ts`);
//     das Demo-Limit des Anbieters (50) gilt je Schlüssel und nicht je Art oder Instanz. Ohne gemeinsamen Speicher
//     bleibt Unsplash aus (fail-closed), auch lokal und in Preview. Die Header des Anbieters (`X-Ratelimit-*`), 403 und
//     429 pausieren zusätzlich, auch wenn ein anderer Prozess dasselbe Konto verbraucht.
//   · Pro Ort wird höchstens einmal pro Tag gesucht (Zwischenspeicher je Instanz).
//   · Der Ort wird nie aus einer Eingabe des Clients gesucht, sondern aus dem belegten Ort der Datenbank.
//   · Ein Foto wird nur gezeigt, wenn es zum Ort plausibel ist (`plausibel.ts`).
//   · «Download»-Meldung (Pflicht der API-Richtlinien, wenn eine Anwendung ein Foto verwendet): Sie wird nicht beim
//     Ausliefern ausgelöst, sondern erst, wenn der Browser das Foto tatsächlich dargestellt hat (`onLoad`). Der Server
//     gibt dafür eine signierte Meldekennung mit (`meldung`), nimmt die Meldung über `POST /api/travel-images/verwendet`
//     entgegen und wartet auf die Antwort des Anbieters (kein Hintergrundauftrag, der in Serverless verloren geht).
//     Die Adresse der API steht in keiner Antwort an den Client.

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

export type UnsplashZustand =
  | { aktiv: true; schluessel: string }
  | { aktiv: false; grund: 'production' | 'ohne-zugang' | 'ohne-gemeinsames-budget' }

/**
 * Ob diese Umgebung einen Unsplash-Aufruf vorsehen kann. Production nur mit den
 * Produktions-Toren ausser dem Budget. Sonst wie bisher: nicht Production und ein
 * gesetzter Schlüssel. Das sagt nichts darüber, ob das Stundenbudget eine Freigabe gibt.
 */
export function unsplashVorgesehen(umgebung: UnsplashUmgebung = process.env): boolean {
  if (providerOpsIstProduction(umgebung.VERCEL_ENV)) {
    const probe = unsplashProduktionsprobe(umgebung, umgebung.UNSPLASH_ACCESS_KEY)
    return probe.bereit || probe.grund === 'budget'
  }
  return Boolean(umgebung.UNSPLASH_ACCESS_KEY?.trim())
}

/**
 * Production-Seiten lesen die Umgebung dieser Auslieferung bei jeder Anfrage.
 * Ein Wechsel der Vercel-Umgebung gilt erst mit einer neuen Auslieferung.
 * Preview und Development bleiben bei `unsplashVorgesehen`.
 */
export function unsplashLaufzeit(umgebung: UnsplashUmgebung = process.env): boolean {
  return providerOpsIstProduction(umgebung.VERCEL_ENV) || unsplashVorgesehen(umgebung)
}

/**
 * Production nur mit Schalter, Projekt, Dienst, Schlüssel und Datenbank-Budget.
 * Ohne Schlüssel kein Aufruf. Ohne gemeinsamen Speicher ebenfalls keiner.
 * Der Schlüssel verlässt diese Datei nicht.
 */
export function unsplashZustand(umgebung: UnsplashUmgebung = process.env): UnsplashZustand {
  if (providerOpsIstProduction(umgebung.VERCEL_ENV)) {
    const probe = unsplashProduktionsprobe(umgebung, umgebung.UNSPLASH_ACCESS_KEY)
    if (!probe.bereit) {
      if (probe.grund === 'schluessel') return { aktiv: false, grund: 'ohne-zugang' }
      if (probe.grund === 'budget') return { aktiv: false, grund: 'ohne-gemeinsames-budget' }
      return { aktiv: false, grund: 'production' }
    }
    const schluessel = unsplashSchluessel(umgebung.UNSPLASH_ACCESS_KEY)
    if (!schluessel) return { aktiv: false, grund: 'ohne-zugang' }
    return { aktiv: true, schluessel }
  }
  const schluessel = umgebung.UNSPLASH_ACCESS_KEY?.trim()
  if (!schluessel) return { aktiv: false, grund: 'ohne-zugang' }
  if (!budgetQuelle(umgebung)) return { aktiv: false, grund: 'ohne-gemeinsames-budget' }
  return { aktiv: true, schluessel }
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
export function unsplashFotoAus(
  roh: unknown,
  bezug: Ortsbezug,
  anzeige: { name: string; land: string },
  /** Zugangsschlüssel nur als Signaturschlüssel der Meldekennung; ohne ihn trägt das Foto keine Kennung. */
  signaturschluessel?: string,
): UnsplashFoto | null {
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
  const adresse = meldeAdresse(id, (v.links as Record<string, unknown> | undefined)?.download_location)
  const meldung = adresse && signaturschluessel ? meldekennungErzeugen(signaturschluessel, id, new URL(adresse).search) : null
  return meldung ? { ...foto, meldung } : foto
}

// ---------------------------------------------------------------------------------------------
// «Download»-Meldung (API-Richtlinien: «When your application performs something similar to a download … you must send
// a request to the download endpoint»). Auslöser ist nicht die Suche und nicht das Ausliefern eines Fotos, sondern die
// tatsächliche Darstellung im Browser: Erst wenn das Bild geladen und sichtbar ist, meldet der Browser dies einmal je
// Foto und Sitzung an `POST /api/travel-images/verwendet`. Ein verworfenes, nie geladenes oder fehlerhaft geladenes Foto
// wird nie gemeldet. Der Server prüft eine signierte Meldekennung (HMAC-SHA-256 mit dem Zugangsschlüssel als Schlüssel,
// Frist 72 Stunden), baut die Adresse selbst zusammen und ruft sie über `apiAnfrage` auf (gemeinsames Stundenbudget).
// Er wartet die Antwort ab, statt sie im Hintergrund laufen zu lassen. So ist die Meldung auch dann nicht verloren, wenn
// eine andere Serverinstanz als die der Seite sie entgegennimmt.
// ---------------------------------------------------------------------------------------------

const MELDUNG_VERSION = 'jetnity.unsplash.verwendet.v1'
const MELDUNG_GUELTIG_MS = 72 * STUNDE_MS
const MELDUNG_ZEITLIMIT_MS = 4000
const MAX_MELDEVERSUCHE = 3
const MELDEPAUSE_MS = 10 * 60 * 1000
const FOTO_ID = /^[A-Za-z0-9_-]{6,40}$/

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

function signatur(schluessel: string, nutzlast: string): string {
  const abgeleitet = createHmac('sha256', schluessel).update(MELDUNG_VERSION, 'utf8').digest()
  return createHmac('sha256', abgeleitet).update(nutzlast, 'utf8').digest('base64url')
}

function meldekennungErzeugen(schluessel: string, id: string, suche: string): string {
  const nutzlast = Buffer.from(JSON.stringify([id, suche, Date.now() + MELDUNG_GUELTIG_MS]), 'utf8').toString('base64url')
  return `${nutzlast}.${signatur(schluessel, nutzlast)}`
}

/** Foto-Kennung und Meldeadresse aus einer Meldekennung, sonst `null` (Form, Signatur, Frist und Adresse werden geprüft). */
function meldekennungLesen(schluessel: string, roh: unknown): { id: string; adresse: string } | null {
  if (typeof roh !== 'string' || !MELDEKENNUNG_FORM.test(roh)) return null
  const [nutzlast = '', gegeben = ''] = roh.split('.')
  const erwartet = signatur(schluessel, nutzlast)
  const a = Buffer.from(gegeben)
  const b = Buffer.from(erwartet)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const [id, suche, bis] = JSON.parse(Buffer.from(nutzlast, 'base64url').toString('utf8')) as [unknown, unknown, unknown]
    if (typeof id !== 'string' || !FOTO_ID.test(id) || typeof suche !== 'string' || typeof bis !== 'number') return null
    const jetzt = Date.now()
    if (!Number.isFinite(bis) || bis < jetzt || bis > jetzt + MELDUNG_GUELTIG_MS + STUNDE_MS) return null
    const adresse = meldeAdresse(id, `https://${API_HOST}/photos/${id}/download${suche}`)
    return adresse ? { id, adresse } : null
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

type Meldestand = { gemeldet: boolean; versuche: number; naechster: number }

type Vorgang = 'suche' | 'meldung'
type Limitsperrfehler = { vorgang: Vorgang; phase: 'limitsperre'; kennung: string; angenommen: boolean }
type Sendungsfehler =
  | { vorgang: Vorgang; phase: 'freigabe' }
  | { vorgang: Vorgang; phase: 'anbieter' | 'antwort'; kennung: string }
  | Limitsperrfehler
  | { vorgang: Vorgang; phase: 'abschluss'; kennung: string; angenommen: boolean }

type Zustand = {
  // Nur der letzte unklare Vorgang dieser Instanz. Keine Zugangsdaten, URLs oder Anbieterfehler.
  letzterFehler?: Sendungsfehler
  pausiertBis: number
  speicher: Map<string, { bis: number; wert: Promise<OrtsfotoErgebnis> }>
  /** Je Foto-Kennung: ob die Verwendung gemeldet ist und wie oft es versucht wurde (höchstens dreimal, mit Pause dazwischen). */
  meldestand: Map<string, Meldestand>
  laufendeMeldungen: Map<string, Promise<VerwendungsErgebnis>>
  jeClient: ReturnType<typeof providerOpsInMemoryCostGuard>
  verwendetJeClient: ReturnType<typeof providerOpsInMemoryCostGuard>
}

// Zwischenspeicher, Pause und Zähler hängen an `globalThis`, nicht an der Moduldatei: Next.js baut Seiten und
// Route-Handler als getrennte Einstiege und lädt diese Datei dann mehrfach. Der Schlüssel `Symbol.for` ist in allen
// Kopien derselbe. Das ersetzt den gemeinsamen Speicher über Instanzen hinweg nicht; dafür ist `budget.ts` da.
const ZUSTAND_SCHLUESSEL = Symbol.for('jetnity.travel-images.unsplash')

function zustandErzeugen(): Zustand {
  return {
    pausiertBis: 0,
    speicher: new Map(),
    meldestand: new Map(),
    laufendeMeldungen: new Map(),
    jeClient: providerOpsInMemoryCostGuard({ fensterMs: 10 * 60 * 1000, anfragenJeFenster: 24, tagMs: TAG_MS, anfragenJeTag: 120 }),
    verwendetJeClient: providerOpsInMemoryCostGuard({ fensterMs: 10 * 60 * 1000, anfragenJeFenster: 40, tagMs: TAG_MS, anfragenJeTag: 400 }),
  }
}

function zustandHolen(): Zustand {
  const halter = globalThis as unknown as Record<symbol, Zustand | undefined>
  return (halter[ZUSTAND_SCHLUESSEL] ??= zustandErzeugen())
}

/** Nur für Tests: leert Zwischenspeicher, Pause und Zähler dieser Instanz (den gemeinsamen Speicher nie). */
export function unsplashZuruecksetzen(): void {
  const z = zustandHolen()
  delete z.letzterFehler
  z.speicher.clear()
  z.meldestand.clear()
  z.laufendeMeldungen.clear()
  z.pausiertBis = 0
  z.jeClient.leeren()
  z.verwendetJeClient.leeren()
}

/** Liest den Körper zu Ende. Ein Abbruch wirft und gilt als unvollständig. */
async function antwortVollstaendig(antwort: Response): Promise<Uint8Array> {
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
  return Buffer.concat(teile)
}

/** Bereinigter Befund für isolierte Tests. Die Sendungskennung bleibt immer serverintern. */
export function unsplashSendungsfehler() {
  const fehler = zustandHolen().letzterFehler
  if (!fehler) return null
  return {
    vorgang: fehler.vorgang,
    phase: fehler.phase,
    kennungBekannt: 'kennung' in fehler,
    angenommen: 'angenommen' in fehler && fehler.angenommen,
  }
}

type Zugang = { schluessel: string; umgebung: UnsplashUmgebung }

type ApiErgebnis =
  | { art: 'antwort'; antwort: Response; kennung: SendungsKennung; limit: boolean; sperrfehler: Limitsperrfehler | undefined }
  /** Pause des Anbieters oder kein Budget: es ging kein Aufruf hinaus. */
  | { art: 'gesperrt' }
  | { art: 'netz'; kennung: SendungsKennung }

async function pausieren(z: Zustand, kennung: SendungsKennung, vorgang: Vorgang): Promise<Limitsperrfehler | undefined> {
  // Zuerst diese Instanz schliessen, dann die gemeinsame Sperre abwarten.
  // Eine kürzere Meldung hebt eine längere Pause nicht auf.
  // Die offene Sendung verschwindet nur zusammen mit der erfolgreich geschriebenen
  // Limitsperre und nur, wenn die Kennung dieselbe Freigabe ist. Kommt sie nicht an,
  // bleibt die Sendung für jeden Prozess zu und der Budgetport hält lokal die Sperre.
  z.pausiertBis = Math.max(z.pausiertBis, Date.now() + PAUSE_MS)
  const gespeichert = await budgetAnbieterLimit(PAUSE_MS / 1000, kennung)
  if (gespeichert) return undefined
  const fehler: Limitsperrfehler = { vorgang, phase: 'limitsperre', kennung: kennung.wert, angenommen: false }
  z.letzterFehler = fehler
  return fehler
}

/**
 * Wertet die Zählung des Anbieters aus. Der Anbieter kennt den Verbrauch über alle Instanzen und Prozesse, die denselben
 * Schlüssel nutzen: Bleiben ihm weniger Aufrufe, als dem Sicherheitsabstand zu seinem Limit entspricht, pausiert diese
 * Instanz, auch wenn der gemeinsame Zähler noch Platz sähe.
 */
function anbieterMeldetLimit(antwort: Response): boolean {
  if (antwort.status === 401 || antwort.status === 403 || antwort.status === 429) {
    return true
  }
  const rest = antwort.headers.get('x-ratelimit-remaining')
  if (rest === null || rest.trim() === '') return false
  const uebrig = Number(rest)
  if (!Number.isFinite(uebrig)) return false
  const grenze = Number(antwort.headers.get('x-ratelimit-limit'))
  const limit = Number.isFinite(grenze) && grenze > 0 ? grenze : UNSPLASH_LIMIT_JE_STUNDE
  const reserve = Math.max(1, limit - UNSPLASH_GESAMTBUDGET_JE_STUNDE)
  return uebrig <= reserve
}

/**
 * Der einzige Aufruf von api.unsplash.com in dieser Anwendung. Reihenfolge: Pause des Anbieters, dann eine
 * Freigabe, die im gemeinsamen Speicher eine noch nicht abgeschlossene Sendung hinterlässt. Erst danach geht
 * der Aufruf hinaus. Solange die Sendung steht, bekommt kein anderer Prozess eine Freigabe. Diese Funktion
 * schliesst die Sendung nicht: der Körper ist hier noch nicht gelesen. Eine Limitsperre nimmt nur die Sendung
 * derselben Kennung mit, und nur wenn das Schreiben gelingt. Eine verlorene Antwort lässt sie stehen.
 * Eine schon abgesendete Anfrage kann nicht zurückgeholt werden.
 */
async function apiAnfrage(vorgang: Vorgang, adresse: URL | string, zugang: Zugang, zeitlimitMs: number): Promise<ApiErgebnis> {
  const z = zustandHolen()
  if (z.pausiertBis > Date.now()) return { art: 'gesperrt' }
  const urteil = await budgetFreigeben(zugang.umgebung)
  if (!urteil.ok) {
    if (urteil.grund === 'unklar') z.letzterFehler = { vorgang, phase: 'freigabe' }
    return { art: 'gesperrt' }
  }
  const { kennung } = urteil
  try {
    const antwort = await fetch(adresse, {
      headers: { Authorization: `Client-ID ${zugang.schluessel}`, 'Accept-Version': 'v1', Accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(zeitlimitMs),
    })
    const limit = anbieterMeldetLimit(antwort)
    const sperrfehler = limit ? await pausieren(z, kennung, vorgang) : undefined
    return { art: 'antwort', antwort, kennung, limit, sperrfehler }
  } catch {
    z.letzterFehler = { vorgang, phase: 'anbieter', kennung: kennung.wert }
    return { art: 'netz', kennung }
  }
}

async function suchen(
  suche: string,
  bezug: Ortsbezug,
  anzeige: { name: string; land: string },
  zugang: Zugang,
): Promise<OrtsfotoErgebnis> {
  const adresse = new URL(API)
  adresse.searchParams.set('query', suche)
  adresse.searchParams.set('per_page', String(ANZAHL_TREFFER))
  adresse.searchParams.set('orientation', 'landscape')
  adresse.searchParams.set('content_filter', 'high')
  adresse.searchParams.set('order_by', 'relevant')

  const ergebnis = await apiAnfrage('suche', adresse, zugang, ZEITLIMIT_MS)
  if (ergebnis.art === 'gesperrt') return { art: 'nicht-verfuegbar', grund: 'limit' }
  if (ergebnis.art === 'netz') return { art: 'nicht-verfuegbar', grund: 'fehler' }
  const { antwort, kennung, limit } = ergebnis
  if (limit && (antwort.status === 403 || antwort.status === 429)) {
    return { art: 'nicht-verfuegbar', grund: 'limit' }
  }
  if (limit && antwort.status === 401) {
    return { art: 'nicht-verfuegbar', grund: 'fehler' }
  }
  let roh: Uint8Array
  try {
    roh = await antwortVollstaendig(antwort)
  } catch {
    if (!limit) zustandHolen().letzterFehler = { vorgang: 'suche', phase: 'antwort', kennung: kennung.wert }
    return { art: 'nicht-verfuegbar', grund: 'fehler' }
  }
  let ausgewertet: OrtsfotoErgebnis
  try {
    const daten = JSON.parse(Buffer.from(roh).toString('utf8')) as { results?: unknown }
    if (!antwort.ok || !Array.isArray(daten.results)) {
      ausgewertet = { art: 'nicht-verfuegbar', grund: limit ? 'limit' : 'fehler' }
    } else {
      const fotos: UnsplashFoto[] = []
      for (const treffer of daten.results.slice(0, ANZAHL_TREFFER)) {
        const foto = unsplashFotoAus(treffer, bezug, anzeige, zugang.schluessel)
        if (foto) fotos.push(foto)
        if (fotos.length >= MAX_FOTOS_JE_ORT) break
      }
      const [erstes, ...weitere] = fotos
      ausgewertet = erstes ? { art: 'foto', foto: erstes, weitere } : { art: 'kein-foto' }
    }
  } catch {
    ausgewertet = { art: 'nicht-verfuegbar', grund: 'fehler' }
  }
  if (!limit && !await budgetSendungSchliessen(kennung)) {
    // Ein bereits geprüftes Foto bleibt nutzbar. Die nächste Freigabe entscheidet allein der Speicher.
    zustandHolen().letzterFehler = { vorgang: 'suche', phase: 'abschluss', kennung: kennung.wert, angenommen: false }
  }
  return ausgewertet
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
  zugang: Zugang,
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
      return await suchen(bezug.suche, bezug.bezug, bezug.anzeige, zugang)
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
 * Ein belegtes Ortsfoto von Unsplash oder der Grund, warum es keines gibt.
 * Reihenfolge: Zustand (inkl. gemeinsames Budget) → Zwischenspeicher (24 h pro Ort) → Begrenzung je Client → belegter Ort → Suche.
 * Die Auslieferung meldet nichts an Unsplash; die «Download»-Meldung folgt erst bei tatsächlicher Darstellung.
 */
export async function unsplashOrtsfoto(place: string, country: string, optionen: OrtsfotoOptionen): Promise<OrtsfotoErgebnis> {
  if (!/^geonames:[1-9]\d{0,8}$/.test(place) || !/^[A-Z]{2}$/.test(country)) return { art: 'kein-foto' }
  const umgebung = optionen.umgebung ?? process.env
  budgetBereitstellen(umgebung, umgebung.UNSPLASH_ACCESS_KEY)
  const zustand = unsplashZustand(umgebung)
  if (!zustand.aktiv) return { art: 'nicht-verfuegbar', grund: 'aus' }

  const ergebnis = await ortsfotoLaden(place, country, optionen, { schluessel: zustand.schluessel, umgebung })
  if (ergebnis.art !== 'foto') return ergebnis
  const nr = Number.isInteger(optionen.nr) && optionen.nr! > 0 ? optionen.nr! : 0
  const foto = nr > 0 ? (ergebnis.weitere[nr - 1] ?? ergebnis.foto) : ergebnis.foto
  return { art: 'foto', foto, weitere: [] }
}

// ---------------------------------------------------------------------------------------------
// Verwendung eines dargestellten Fotos melden
// ---------------------------------------------------------------------------------------------

/**
 * `gemeldet`: der Anbieter hat die Meldung angenommen; `bereits`: diese Instanz hat dieses Foto schon gemeldet;
 * `zurueckgestellt`: heute nicht gemeldet (Budget, Pause, verarbeitete Fehlerantwort, Begrenzung).
 * Eine verlorene Antwort lässt die gemeinsame Sendung stehen; ein späterer Besuch sendet dann nicht;
 * `aus`: Unsplash ist hier nicht aktiv; `ungueltig`: die Meldekennung ist falsch, abgelaufen oder gehört nicht zu diesem Schlüssel.
 */
export type VerwendungsErgebnis = 'gemeldet' | 'bereits' | 'zurueckgestellt' | 'aus' | 'ungueltig'

async function verwendungSenden(z: Zustand, id: string, adresse: string, zugang: Zugang): Promise<VerwendungsErgebnis> {
  const stand = z.meldestand.get(id) ?? { gemeldet: false, versuche: 0, naechster: 0 }
  if (stand.gemeldet) return 'bereits'
  if (stand.versuche >= MAX_MELDEVERSUCHE || stand.naechster > Date.now()) return 'zurueckgestellt'
  if (z.meldestand.size >= MAX_EINTRAEGE && !z.meldestand.has(id)) z.meldestand.delete(z.meldestand.keys().next().value!)
  z.meldestand.set(id, stand)

  const ergebnis = await apiAnfrage('meldung', adresse, zugang, MELDUNG_ZEITLIMIT_MS)
  if (ergebnis.art === 'gesperrt') return 'zurueckgestellt'
  stand.versuche += 1
  stand.naechster = Date.now() + MELDEPAUSE_MS
  if (ergebnis.art === 'netz') return 'zurueckgestellt'
  const { antwort, kennung, limit } = ergebnis
  if (limit && !antwort.ok) return 'zurueckgestellt'
  try {
    await antwortVollstaendig(antwort)
  } catch {
    if (!limit) z.letzterFehler = { vorgang: 'meldung', phase: 'antwort', kennung: kennung.wert }
    return 'zurueckgestellt'
  }
  // Die Annahme durch Unsplash ist unabhängig vom Abschluss. Ein verlorener
  // Abschlussbeleg darf keine zweite Meldung desselben Fotos auslösen.
  stand.gemeldet = antwort.ok
  // Nur den Fehler dieser Sendung ergänzen. Während des Lesens kann bereits ein anderer Fehler aktuell sein.
  if (ergebnis.sperrfehler && stand.gemeldet) ergebnis.sperrfehler.angenommen = true
  if (!limit && !await budgetSendungSchliessen(kennung)) {
    z.letzterFehler = { vorgang: 'meldung', phase: 'abschluss', kennung: kennung.wert, angenommen: stand.gemeldet }
  }
  return stand.gemeldet ? 'gemeldet' : 'zurueckgestellt'
}

/**
 * Meldet an Unsplash, dass ein Foto tatsächlich dargestellt wird («Download»). Die Meldekennung kommt vom Browser, wird
 * aber vollständig geprüft; eine gefälschte oder abgelaufene löst nichts aus. Dasselbe Foto wird je Instanz höchstens
 * einmal gemeldet, gleichzeitige Meldungen teilen sich einen Aufruf, und jeder Aufruf kostet eine Reservierung beim
 * gemeinsamen Stundenbudget. Nach dem Anbieteraufruf (höchstens vier Sekunden)
 * wartet die Meldung auch auf die begrenzten Abschlussversuche.
 */
export async function unsplashVerwendungMelden(
  meldekennung: unknown,
  optionen: { client?: string; umgebung?: UnsplashUmgebung } = {},
): Promise<VerwendungsErgebnis> {
  const umgebung = optionen.umgebung ?? process.env
  budgetBereitstellen(umgebung, umgebung.UNSPLASH_ACCESS_KEY)
  const zustand = unsplashZustand(umgebung)
  if (!zustand.aktiv) return 'aus'
  const gelesen = meldekennungLesen(zustand.schluessel, meldekennung)
  if (!gelesen) return 'ungueltig'

  const z = zustandHolen()
  const laufend = z.laufendeMeldungen.get(gelesen.id)
  if (laufend) return laufend
  if (z.meldestand.get(gelesen.id)?.gemeldet) return 'bereits'

  const arbeit = (async (): Promise<VerwendungsErgebnis> => {
    try {
      if (optionen.client !== undefined) {
        const erlaubt = await z.verwendetJeClient.erlaubt(optionen.client, () => Date.now())
        if (!erlaubt.ok) return 'zurueckgestellt'
      }
      return await verwendungSenden(z, gelesen.id, gelesen.adresse, { schluessel: zustand.schluessel, umgebung })
    } catch {
      return 'zurueckgestellt'
    } finally {
      z.laufendeMeldungen.delete(gelesen.id)
    }
  })()
  z.laufendeMeldungen.set(gelesen.id, arbeit)
  return arbeit
}
