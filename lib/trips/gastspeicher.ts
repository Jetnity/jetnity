// lib/trips/gastspeicher.ts
//
// Die Reise eines Gastes – im Browser, nicht auf dem Server.
//
// Ein Gast hat serverseitig bewusst keine Identität (ADR-0042). Seine Reise
// liegt deshalb im `localStorage`, und diese Datei ist die einzige Stelle, die
// ihn anfasst.
//
// ---------------------------------------------------------------------------
// Genau eine aktive Gastreise
// ---------------------------------------------------------------------------
//
// Die Produktregel lautet: ohne Konto eine Reise, mehrere Reisen mit Konto.
// Bis Phase 1.5 lagen bis zu zwanzig Entwürfe unter einem Schlüssel – die Regel
// existierte, nur nicht im Code. Sie steht jetzt in `gastreiseAnlegen()` und
// scheitert dort mit einer Meldung, die den Weg nennt, statt still den
// einundzwanzigsten Entwurf zu verwerfen.
//
// ---------------------------------------------------------------------------
// Was mit den alten Entwürfen passiert
// ---------------------------------------------------------------------------
//
// Wer die Anwendung vor dieser Phase benutzt hat, kann mehrere Entwürfe unter
// `jetnity:guest-trips:v2` haben. Sie zu verwerfen wäre der bequeme Weg und
// eine stille Datenlöschung. Sie alle als aktiv zu führen widerspräche der
// Regel. Deshalb:
//
//   · der zuletzt geänderte Entwurf wird die aktive Gastreise,
//   · die übrigen wandern in eine Warteschlange. Sie sind nicht bearbeitbar
//     und werden mit dem nächsten Login vollständig ins Konto übernommen.
//
// Der alte Schlüssel wird erst gelöscht, wenn der neue **bestätigt** geschrieben
// ist. Bricht der Vorgang dazwischen ab, läuft er beim nächsten Laden erneut.
//
// ---------------------------------------------------------------------------
// Kein Erfolg ohne bestätigte Ablage
// ---------------------------------------------------------------------------
//
// Der `localStorage` kann voll, gesperrt oder – im privaten Modus mancher
// Browser – stumm sein: `setItem` wirft dann nicht, behält aber auch nichts.
// Bis zum Nachtrag dieser Phase verschluckte diese Datei jeden Schreibfehler.
// Die Oberfläche meldete danach Erfolg und navigierte weiter, während im
// Browser nichts lag – und beim nächsten Laden war die Reise „verschwunden“.
//
// Für eine Reise, die es nur hier gibt, ist das die falsche Reihenfolge.
// Deshalb gilt jetzt:
//
//   · Jeder Schreibvorgang wird zurückgelesen. Erst was wieder herauskommt,
//     gilt als abgelegt (`schreibenVersuch`).
//   · Ein fehlgeschlagener Schreibvorgang wirft `SpeicherFehler`. Die
//     Oberfläche zeigt den Fehler statt eines gespeicherten Zustands.
//   · Gelöscht wird nur, was nachweislich anderswo liegt: der alte Schlüssel
//     erst nach bestätigtem Schreiben der neuen Ablage, ein übernommener
//     Entwurf erst nach der Kennung aus dem Konto.

import { operationenAnwenden } from '@/lib/reiseaenderung/anwenden'
import type { Modelloperation } from '@/lib/reiseaenderung/schema'
import { istManuelleReiseWaehrung } from '@/lib/reiseaenderung/direct/waehrung'
import { interesseLesen, tempoLesen } from '@/lib/trips/bezeichnungen'
import {
  activityReisegraphMitTimeslotPruefen,
} from '@/lib/activities/reisegraph'
import type { ActivityMomentaufnahme } from '@/lib/activities/uebernahme'
import { activityMomentaufnahmeAlsPunkt } from '@/lib/activities/uebernahme'
import { flugNachweisFehler } from '@/lib/flights/nachweis'
import type { FlugMomentaufnahme } from '@/lib/flights/uebernahme'
import { hotelReisegraphPruefen } from '@/lib/hotels/reisegraph'
import type { HotelMomentaufnahme } from '@/lib/hotels/uebernahme'
import { hotelMomentaufnahmeAlsPunkt } from '@/lib/hotels/uebernahme'
import { PREIS_GESPERRT, vorbereiteterPreisvertrag, type Preisvertrag, type ReiseMitNutzerpreis } from './unterkunft-nutzerpreis'
import { AUTOFAHRT_GESPERRT, autofahrtBestand, autofahrtBestandsschutzPruefen, type Autofahrtvertrag } from './eigene-autofahrt'
import { ZEITZONE_GESPERRT, zeitzonenBestand, zeitzonenBestandsschutzPruefen, zeitzonenSchreibenPruefen, type Endpunktzeitzonenvertrag, type PlanpunktMitEndpunktzeitzonen } from './endpunkt-zeitzonen'
import { FLUGNUMMER_GESPERRT, flugnummernAnwenden, flugnummernBestand, flugnummernBestandsschutzPruefen, type Flugnummernvertrag } from './flugnummer-segment'
import { PREISZEITPUNKT_GESPERRT, preisnachweisBestand, preisnachweisBestandsschutzPruefen, preisnachweisPreisbindungPruefen, preisnachweisSchreibspalten, preisnachweisSchreibenPruefen, type PlanpunktMitPreisnachweis, type Preiszeitpunktvertrag } from './preiszeitpunkt-herkunft'
import { weitereNutzerpreisAnwenden, weitereNutzerpreisBestandsschutzPruefen, weitereNutzerpreisNachweisbindungPruefen, weitereNutzerpreisSchreibenPruefen, type WeitereNutzerpreiseVertrag } from './weitere-nutzerpreise'
import { sichtbaresZielUrteil } from './trip-plan-editing-placement-recovery-1'
import { punktAendern, KONFLIKT, manuellerInhaltSchema, allePlanpunkte } from '@/lib/trips/trip-plan-integrated/manual'
import { folgeAnwenden, type Tagesfolge } from '@/lib/trips/rp06-reihenfolge-integration-1/folge'
import { planpunktFormularSchema, ersteMeldung, flugRouteManuellSchema, reiseLesen, unterkunftZeitraumSchema, type PlanpunktFormular } from '@/lib/trips/schema'
import { ortsbindungPruefen, reisedatenFuer } from '@/lib/trips/manuelle-reisedaten'
import { istManuellerFlug, manuelleFlugRouteBauen } from '@/lib/trips/flug-manuell'
import { istManuelleUnterkunft } from '@/lib/trips/unterkunft-manuell'
import { mobilityManuellLesen, mobilityManuellZuPunkt, mobilityZugehoerigkeitPruefen } from '@/lib/mobility/manuell'
import { rentalCarManuellLesen, rentalCarManuellZuPunkt, rentalZugehoerigkeitPruefen } from '@/lib/rental-cars/manuell'
import { buchungsstatusAnwenden } from '@/lib/trips/buchung'
import { leereMobilitaet } from '@/lib/trips/mobilitaet-felder'
import { dayStageAssignmentModeAbleiten } from '@/lib/trips/day-stage-assignment'
import { createZieleGraph } from '@/lib/trips/create-stages'
import { flugsegmenteBegrenzen, rohEingabeBegrenzen } from '@/lib/trips/input-resource-bounds'
import { reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import { ZEITRAUM_ZU_LANG, reisetageBauen, zeitraumIstZuLang } from '@/lib/trips/tage'
import { tageEtappenZuordnen } from '@/lib/trips/zuordnung'
import { gastLoeschBasisGleich } from '@/lib/trips/trip-plan-editing-placement-recovery-1'
import type { Ort } from '@/lib/places/domain'
import { reiseMitKanonischenOrten, type KanonischeOrte } from '@/lib/places/kanon'
import type { CreateTripInput, Trip, TripDay, TripItem } from '@/types/trips'

/** Die aktive Gastreise. Höchstens eine. */
const SCHLUESSEL_AKTIV = 'jetnity:reise:v3'

/**
 * Same-window notice that the active guest key's stored bytes changed.
 * No detail and no trip id. Other tabs use the browser `storage` event.
 * Not a second store.
 */
export const GASTSPEICHER_AKTUALISIERT = 'jetnity:gastspeicher-aktualisiert'

/**
 * Reisen, die auf ein Konto warten.
 *
 * Wird ausschliesslich von der Übernahme der Fassung v2 gefüllt. Im laufenden
 * Betrieb bleibt sie leer: Ein Gast legt keine zweite Reise an.
 */
const SCHLUESSEL_WARTESCHLANGE = 'jetnity:reisen-warteschlange:v3'

/** Der Schlüssel der Fassung bis Phase 1.5. */
const SCHLUESSEL_LEGACY = 'jetnity:guest-trips:v2'

/** Obergrenze der Warteschlange – dieselbe wie die alte Obergrenze der Liste. */
const WARTESCHLANGE_MAXIMUM = 20

/**
 * Wird geworfen, wenn der Browserspeicher die Reise nicht behalten hat.
 *
 * Der Fall ist selten und teuer: Ohne Konto ist der `localStorage` der einzige
 * Ort, an dem die Reise existiert. Eine Ausnahme mitten in einer Eingabe ist
 * unangenehm – ein „gespeichert“, das nicht stimmt, ist schlimmer.
 */
export class SpeicherFehler extends Error {
  constructor() {
    super(
      'Diese Reise konnte auf diesem Gerät nicht gespeichert werden. Der Browserspeicher ist voll ' +
        'oder gesperrt. Mit einem Konto liegt deine Reise auf dem Server.',
    )
    this.name = 'SpeicherFehler'
  }
}

/** Wird geworfen, wenn schon eine Gastreise besteht. */
export class GastreiseBestehtFehler extends Error {
  readonly bestehendeId: string

  constructor(bestehendeId: string) {
    super(
      'Ohne Konto kannst du eine Reise planen. Öffne deine bestehende Reise oder erstelle ein Konto für weitere.',
    )
    this.name = 'GastreiseBestehtFehler'
    this.bestehendeId = bestehendeId
  }
}

/**
 * Der aktive Gastschlüssel ist belegt, aber kein gültiger Entwurf.
 *
 * Das ist keine freie Kapazität. Create darf den Eintrag nicht ersetzen.
 * Die Meldung behauptet weder Verlust noch Wiederherstellung.
 */
export class GastreiseUnbrauchbarFehler extends Error {
  readonly art = 'ungueltig' as const

  constructor() {
    super(
      'Auf diesem Gerät liegt eine Reise, die sich nicht öffnen lässt. Solange sie da ist, kann hier keine ' +
        'neue entstehen. An ihr wurde nichts verändert.',
    )
    this.name = 'GastreiseUnbrauchbarFehler'
  }
}

/**
 * Ein migrationsfähiger Legacy-Entwurf belegt den Slot, hat aber keine
 * gespeicherte Kennung. Create darf weder eine neue Reise schreiben noch eine
 * vom Konverter erzeugte Kennung als Fortsetzen-Ziel ausgeben.
 */
export class GastreiseBelegtOhneKennungFehler extends Error {
  readonly art = 'belegt_ohne_kennung' as const

  constructor() {
    super(
      'Auf diesem Gerät liegt noch eine Reise aus einer früheren Fassung. Öffne sie zuerst unter «Meine Reisen».',
    )
    this.name = 'GastreiseBelegtOhneKennungFehler'
  }
}

/**
 * Der Browserspeicher konnte nicht gelesen werden.
 *
 * Das ist weder „kein Entwurf“ noch ein beschädigter Eintrag. Create darf
 * nicht so tun, als wäre der Slot frei.
 */
export class GastspeicherUnlesbarFehler extends Error {
  readonly art = 'speicher_unlesbar' as const

  constructor() {
    super(
      'Dieser Browser gibt seinen Speicher nicht frei. Ob hier schon eine Reise liegt, ist deshalb unklar, ' +
        'und es kann keine neue entstehen.',
    )
    this.name = 'GastspeicherUnlesbarFehler'
  }
}

/**
 * Die Gastreise im Speicher ist eine neuere Fassung als der Vorschlag.
 *
 * Dieselbe Meldung wie bei einer veralteten `trips.revision` im Konto. Die
 * Oberfläche soll die Vorschau nicht still überschreiben.
 */
export class VeralteteFassungFehler extends Error {
  constructor() {
    super(
      'Diese Reise hat sich inzwischen geändert. Bitte prüfe die Änderung am aktuellen Stand erneut.',
    )
    this.name = 'VeralteteFassungFehler'
  }
}

export type Gastspeicher = {
  /** Die eine Reise, die ein Gast bearbeiten darf. */
  aktiv: Trip | null
  /** Reisen aus der Fassung v2, die auf ein Konto warten. */
  warteschlange: Trip[]
}

/**
 * Read-only observation of the active v3 guest key, before any loader that
 * may migrate, normalize or write.
 *
 * Distinguishes a missing key from present-but-invalid bytes and from a
 * browser storage that cannot be read. Does not invent a trip and does not
 * touch storage.
 */
export type AktiveGastreiseVorpruefung =
  /** No `window` yet — SSR / first paint. Not a browser-storage error. */
  | { art: 'nicht_im_browser' }
  /** localStorage getter or getItem is unavailable or throws. */
  | { art: 'speicher_unlesbar' }
  /** Active key is genuinely absent. Queue / legacy adoption may proceed. */
  | { art: 'fehlend' }
  /** Active key is present, parseable and schema-valid. */
  | { art: 'gueltig' }
  /** Active key is present but not a valid trip. Raw bytes must stay. */
  | { art: 'ungueltig' }

function verfuegbar(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

/**
 * Eine lokale Kennung, etwa `trip-8f2c…`.
 *
 * Das Präfix hält die Kennung einer Gastreise von einer UUID der Datenbank
 * unterscheidbar: `/reisen/[tripId]` entscheidet daran, ob es im Konto oder im
 * Browser nachsieht (`lib/trips/daten.ts`, `istKontoKennung`).
 *
 * Exportiert, weil das Formular unter /planen die Kennung schon braucht, bevor
 * klar ist, ob die Reise im Browser oder im Konto entsteht.
 */
export function kennungErzeugen(prefix: string): string {
  const zufall =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`

  return `${prefix}-${zufall}`
}

function rohLesen(schluessel: string): unknown {
  try {
    const roh = window.localStorage.getItem(schluessel)
    return roh ? (JSON.parse(roh) as unknown) : null
  } catch {
    // Ein unlesbarer Eintrag ist kein Grund, die Seite abzubrechen.
    return null
  }
}

type SchluesselRoh =
  | { art: 'nicht_im_browser' }
  | { art: 'speicher_unlesbar' }
  | { art: 'fehlend' }
  | { art: 'roh'; bytes: string }

/**
 * Liest Rohbytes eines Schlüssels, ohne Parse-Fehler mit Zugriffsstörungen
 * zu vermengen. Ein Wurf von getItem oder dem Storage-Getter ist unlesbar.
 * Vorhandene, aber unbrauchbare Bytes bleiben `roh`.
 */
function schluesselRohLesen(schluessel: string): SchluesselRoh {
  if (typeof window === 'undefined') return { art: 'nicht_im_browser' }

  let speicher: Storage
  try {
    speicher = window.localStorage
  } catch {
    return { art: 'speicher_unlesbar' }
  }
  if (typeof speicher === 'undefined' || speicher === null) {
    return { art: 'speicher_unlesbar' }
  }
  if (typeof speicher.getItem !== 'function') {
    return { art: 'speicher_unlesbar' }
  }

  let roh: string | null
  try {
    roh = speicher.getItem(schluessel)
  } catch {
    return { art: 'speicher_unlesbar' }
  }

  if (roh === null) return { art: 'fehlend' }
  return { art: 'roh', bytes: roh }
}

function aktiveSchluesselRohLesen(): SchluesselRoh {
  return schluesselRohLesen(SCHLUESSEL_AKTIV)
}

/**
 * Read-only preflight for account adoption.
 *
 * Call this before `zurUebernahme()` / `gastspeicherLaden()`, so an invalid
 * active draft cannot be overwritten by legacy normalization. Fresh on every
 * call — no cached result.
 */
export function aktiveGastreiseVorpruefen(): AktiveGastreiseVorpruefung {
  const roh = aktiveSchluesselRohLesen()
  if (roh.art !== 'roh') return roh

  let geparst: unknown
  try {
    geparst = JSON.parse(roh.bytes) as unknown
  } catch {
    return { art: 'ungueltig' }
  }

  return reiseLesen(geparst) ? { art: 'gueltig' } : { art: 'ungueltig' }
}

/**
 * Create-Belegung aus dem Gastspeicher.
 *
 * Ungültige oder unlesbare aktive Bytes werden zuerst erkannt und niemals
 * durch Legacy ersetzt. Fehlt der aktive Schlüssel, zählt ein gültiger
 * Legacy-Entwurf als belegt – nur lesen, keine Migration, kein Schreiben.
 */
export type GastspeicherCreateBelegung =
  | { art: 'nicht_im_browser' }
  | { art: 'speicher_unlesbar' }
  | { art: 'ungueltig' }
  | { art: 'fehlend' }
  | { art: 'gueltig'; id: string; titel: string | null }
  | { art: 'belegt_ohne_kennung'; titel: string | null }

export function gastspeicherCreateBelegungLesen(): GastspeicherCreateBelegung {
  const vor = aktiveGastreiseVorpruefen()
  if (vor.art === 'nicht_im_browser') return { art: 'nicht_im_browser' }
  if (vor.art === 'speicher_unlesbar') return { art: 'speicher_unlesbar' }
  if (vor.art === 'ungueltig') return { art: 'ungueltig' }

  if (vor.art === 'gueltig') {
    const aktiv = reiseLesen(rohLesen(SCHLUESSEL_AKTIV))
    if (!aktiv) return { art: 'ungueltig' }
    return { art: 'gueltig', id: aktiv.id, titel: reiseTitelAnzeigen(aktiv).trim() || null }
  }

  const legacy = legacyEntwuerfeBeobachten()
  if (legacy.art === 'speicher_unlesbar') return { art: 'speicher_unlesbar' }
  const neuester = legacy.entwuerfe[0]
  if (!neuester) return { art: 'fehlend' }
  const titel = reiseTitelAnzeigen(neuester.reise).trim() || null
  if (neuester.persistierteId) {
    return { art: 'gueltig', id: neuester.persistierteId, titel }
  }
  return { art: 'belegt_ohne_kennung', titel }
}

/**
 * Create- und Schreibwege prüfen den aktiven Schlüssel frisch, bevor sie
 * Kapazität annehmen. Der Loader selbst wirft hier nicht – nur Anlegen/Ablegen.
 * Fehlt der aktive Schlüssel, darf ein unlesbarer Legacy-Schlüssel nicht als
 * freie Kapazität gelten.
 */
function aktiveAblageVorSchreibenPruefen() {
  const vor = aktiveGastreiseVorpruefen()
  if (vor.art === 'nicht_im_browser' || vor.art === 'speicher_unlesbar') {
    throw new GastspeicherUnlesbarFehler()
  }
  if (vor.art === 'ungueltig') throw new GastreiseUnbrauchbarFehler()
  if (vor.art === 'fehlend') {
    const legacy = legacyEntwuerfeBeobachten()
    if (legacy.art === 'speicher_unlesbar') throw new GastspeicherUnlesbarFehler()
    const neuester = legacy.entwuerfe[0]
    if (neuester && !neuester.persistierteId) {
      throw new GastreiseBelegtOhneKennungFehler()
    }
  }
}

/**
 * Schreibt und liest zurück. Liefert, ob der Wert wirklich abgelegt wurde.
 *
 * Das Zurücklesen ist kein Misstrauen gegen `setItem`, sondern gegen die
 * Browser, in denen es nichts tut: Im privaten Modus mancher Fassungen nimmt
 * der Speicher den Wert an und liefert danach `null`. Ein `try/catch` allein
 * würde diesen Fall als Erfolg zählen.
 */
function schreibenVersuch(schluessel: string, wert: unknown): boolean {
  // Readback stays the success condition. A previous read that throws must
  // not skip the write. Only a confirmed active-key change notifies listeners.
  let vorher: string | null = null
  try {
    vorher = window.localStorage.getItem(schluessel)
  } catch {
    vorher = null
  }

  try {
    if (wert === null) {
      window.localStorage.removeItem(schluessel)
      const ok = window.localStorage.getItem(schluessel) === null
      if (ok) gastspeicherGeaendertMelden(schluessel, vorher, null)
      return ok
    }

    const roh = JSON.stringify(wert)
    window.localStorage.setItem(schluessel, roh)
    const ok = window.localStorage.getItem(schluessel) === roh
    if (ok) gastspeicherGeaendertMelden(schluessel, vorher, roh)
    return ok
  } catch {
    // Voller oder gesperrter Speicher.
    return false
  }
}

/**
 * Post-success signal for the active key only.
 *
 * Writers that reach this after a confirmed readback: `gastreiseSpeichern`,
 * `gastreiseAnlegen`, `gastreiseAblegen`, `gastreiseEntfernen` (via
 * `schreibenMuss`), plus `legacyUebernehmen` and `uebernommenStreichen` when
 * their active-key `schreibenVersuch` succeeds. Failed readback does not
 * signal. Identical bytes do not signal. The event has no payload.
 */
function gastspeicherGeaendertMelden(schluessel: string, vorher: string | null, nachher: string | null) {
  if (schluessel !== SCHLUESSEL_AKTIV || vorher === nachher) return
  const fenster = window
  if (typeof fenster.dispatchEvent !== 'function') return
  queueMicrotask(() => {
    if (typeof fenster.dispatchEvent !== 'function') return
    fenster.dispatchEvent(new CustomEvent(GASTSPEICHER_AKTUALISIERT))
  })
}

/** Wie `schreibenVersuch`, aber ein Fehlschlag ist ein Fehler. */
function schreibenMuss(schluessel: string, wert: unknown) {
  if (!schreibenVersuch(schluessel, wert)) throw new SpeicherFehler()
}

// ---------------------------------------------------------------------------
// Übernahme der Fassung v2
// ---------------------------------------------------------------------------

type LegacyPunkt = { title?: unknown; note?: unknown; time?: unknown }
type LegacyTag = { date?: unknown; items?: unknown }

/** Formt einen Entwurf der Fassung v2 in das Modell dieser Phase. */
function ausLegacy(wert: unknown): Trip | null {
  if (!wert || typeof wert !== 'object') return null
  const alt = wert as Record<string, unknown>

  const id = typeof alt.id === 'string' && alt.id ? alt.id.slice(0, 64) : kennungErzeugen('trip')
  const jetzt = new Date().toISOString()

  const tage: TripDay[] = Array.isArray(alt.days)
    ? alt.days.map((rohTag, index) => {
        const tag = (rohTag ?? {}) as LegacyTag
        const punkte = Array.isArray(tag.items) ? tag.items : []

        return {
          id: kennungErzeugen('day'),
          stageId: null,
          dayIndex: index + 1,
          dayDate: typeof tag.date === 'string' ? tag.date : null,
          title: null,
          items: punkte.map((rohPunkt, stelle) => {
            const punkt = (rohPunkt ?? {}) as LegacyPunkt
            return {
              id: kennungErzeugen('item'),
              dayId: null,
              stageId: null,
              // Die Fassung v2 kannte keine Arten. Alles darin war ein
              // freier Eintrag, und `note` ist genau das.
              kind: 'note' as const,
              title: typeof punkt.title === 'string' ? punkt.title : '',
              note: typeof punkt.note === 'string' ? punkt.note : null,
              position: stelle + 1,
              startsOn: null,
              startsAt: typeof punkt.time === 'string' ? punkt.time : null,
              endsOn: null,
              endsAt: null,
              priceAmount: null,
              priceCurrency: null,
              provider: null,
              externalRef: null,
              bookingUrl: null,
              bookingStatus: 'unconfirmed',
              bookingSource: null,
              bookingConfirmedAt: null,
              ...leereMobilitaet(),
            } satisfies TripItem
          }),
        }
      })
    : []

  // `destination` war ein einzelnes Feld. Im neuen Modell ist ein Ziel eine
  // Etappe – so bleibt die Angabe erhalten und ist gleichzeitig erweiterbar.
  const ziel = typeof alt.destination === 'string' ? alt.destination.trim() : ''

  const entwurf = {
    id,
    clientRef: id,
    title: typeof alt.title === 'string' ? alt.title : ziel,
    origin: typeof alt.origin === 'string' ? alt.origin : null,
    startDate: typeof alt.startDate === 'string' ? alt.startDate : null,
    endDate: typeof alt.endDate === 'string' ? alt.endDate : null,
    travellers: typeof alt.travelers === 'number' ? alt.travelers : 1,
    currency: 'CHF',
    budgetAmount: typeof alt.budget === 'number' ? alt.budget : null,
    status: 'draft' as const,
    pace: tempoLesen(alt.pace) ?? 'balanced',
    interests: Array.isArray(alt.interests)
      ? alt.interests.map(interesseLesen).filter((eintrag) => eintrag !== null)
      : [],
    travelWish: typeof alt.travelWish === 'string' ? alt.travelWish : null,
    revision: 1,
    lastMutationId: null,
    stages: ziel ? [einzelneEtappe(ziel)] : [],
    days: tage,
    ohneTag: [],
    createdAt: typeof alt.createdAt === 'string' ? alt.createdAt : jetzt,
    updatedAt: typeof alt.updatedAt === 'string' ? alt.updatedAt : jetzt,
  }

  // Auch der geformte Entwurf läuft durch das Schema: Ein Feld, das die alte
  // Fassung nie geprüft hat – etwa ein Titel mit 400 Zeichen –, würde sonst erst
  // bei der Übernahme auffallen.
  return reiseLesen(entwurf)
}

function einzelneEtappe(
  name: string,
  arrivalDate: string | null = null,
  departureDate: string | null = null,
  extra?: {
    countryCode?: string | null
    latitude?: number | null
    longitude?: number | null
    placeId?: string | null
  },
) {
  return {
    id: kennungErzeugen('stage'),
    position: 1,
    name,
    countryCode: extra?.countryCode ?? null,
    arrivalDate,
    departureDate,
    latitude: extra?.latitude ?? null,
    longitude: extra?.longitude ?? null,
    placeId: extra?.placeId ?? null,
  }
}

type LegacyBeobachteterEntwurf = {
  reise: Trip
  persistierteId: string | null
}

type LegacyEntwuerfeBeobachtung =
  | { art: 'speicher_unlesbar'; entwuerfe: [] }
  | { art: 'gelesen'; entwuerfe: LegacyBeobachteterEntwurf[] }

/**
 * Dieselbe Kennungsregel wie `ausLegacy`: nur ein vorhandener nicht-leerer
 * String gilt als gespeicherte Identität. Fehlende, leere oder nicht-string
 * IDs werden vom Konverter erzeugt – die Beobachtung darf sie nicht als
 * Fortsetzen-Ziel ausgeben.
 */
function legacyPersistierteKennung(wert: unknown): string | null {
  if (!wert || typeof wert !== 'object') return null
  const id = (wert as Record<string, unknown>).id
  return typeof id === 'string' && id ? id.slice(0, 64) : null
}

/**
 * Gültige Legacy-Entwürfe, neueste zuerst. Dieselbe Parse-/Schema-Politik
 * wie die Übernahme – nur ohne Schreiben. Ein Wurf beim Lesen des
 * Legacy-Schlüssels ist unlesbar, nicht „kein Entwurf“. Vorhandene, aber
 * unbrauchbare Bytes bleiben liegen und zählen nicht als gültige Belegung.
 */
function legacyEntwuerfeBeobachten(): LegacyEntwuerfeBeobachtung {
  const roh = schluesselRohLesen(SCHLUESSEL_LEGACY)
  if (roh.art === 'nicht_im_browser' || roh.art === 'speicher_unlesbar') {
    return { art: 'speicher_unlesbar', entwuerfe: [] }
  }
  if (roh.art === 'fehlend') return { art: 'gelesen', entwuerfe: [] }

  let geparst: unknown
  try {
    geparst = JSON.parse(roh.bytes) as unknown
  } catch {
    return { art: 'gelesen', entwuerfe: [] }
  }
  if (!Array.isArray(geparst)) return { art: 'gelesen', entwuerfe: [] }

  const aufgenommen: LegacyBeobachteterEntwurf[] = []
  for (const eintrag of geparst) {
    const reise = ausLegacy(eintrag)
    if (!reise) continue
    aufgenommen.push({
      reise,
      persistierteId: legacyPersistierteKennung(eintrag),
    })
  }
  aufgenommen.sort((a, b) => b.reise.updatedAt.localeCompare(a.reise.updatedAt))
  return { art: 'gelesen', entwuerfe: aufgenommen }
}

function legacyEntwuerfeLesen(): Trip[] {
  return legacyEntwuerfeBeobachten().entwuerfe.map((eintrag) => eintrag.reise)
}

/**
 * Holt die Entwürfe der Fassung v2 herüber, falls es welche gibt.
 *
 * Läuft genau einmal – aber nur, wenn sie gelingt. Der alte Schlüssel fällt
 * ausschliesslich dann weg, wenn beide neuen Schlüssel bestätigt geschrieben
 * sind. Gelingt das nicht, bleibt alles liegen und der Vorgang läuft beim
 * nächsten Laden erneut; die Entwürfe dieses Laufs sind trotzdem sichtbar, sie
 * kommen aus dem Speicher des Fensters.
 *
 * Ein unbrauchbarer alter Eintrag wird nicht mehr weggeräumt: Es gäbe nichts,
 * wohin er geschrieben wäre, und ein Löschen ohne Ziel ist genau der Vorgang,
 * den diese Datei nicht mehr macht. Er kostet je Laden ein `JSON.parse`.
 */
function legacyUebernehmen(): Gastspeicher | null {
  const vor = aktiveGastreiseVorpruefen()
  if (vor.art !== 'fehlend' && vor.art !== 'gueltig') return null

  const entwuerfe = legacyEntwuerfeLesen()

  if (entwuerfe.length === 0) return null

  const [neuester, ...uebrige] = entwuerfe
  const bereitsAktiv = reiseLesen(rohLesen(SCHLUESSEL_AKTIV))

  // Steht schon eine Reise unter dem neuen Schlüssel, gewinnt sie: Sie ist in
  // dieser Fassung entstanden und wird gerade bearbeitet.
  const aktiv = bereitsAktiv ?? neuester

  // Die Warteschlange darf die aktive Reise nicht doppelt führen. Ohne diesen
  // Abgleich stünde ein Entwurf zweimal im Speicher, sobald ein Lauf zwischen
  // den beiden Schlüsseln abbricht und der nächste ihn erneut einreiht.
  const aktivRef = kennungVon(aktiv)
  const gesehen = new Set<string>([aktivRef])
  const warteschlange = [...bestandWarteschlange(), ...(bereitsAktiv ? entwuerfe : uebrige)]
    .filter((eintrag) => {
      const ref = kennungVon(eintrag)
      if (gesehen.has(ref)) return false
      gesehen.add(ref)
      return true
    })
    .slice(0, WARTESCHLANGE_MAXIMUM)

  const abgelegt =
    schreibenVersuch(SCHLUESSEL_AKTIV, aktiv) &&
    schreibenVersuch(SCHLUESSEL_WARTESCHLANGE, warteschlange.length ? warteschlange : null)

  // Nur jetzt. Ein `removeItem`, das nach einem gescheiterten `setItem` gelingt,
  // wäre die eine Stelle in dieser Anwendung, an der Reisedaten wirklich
  // verloren gehen.
  if (abgelegt) schreibenVersuch(SCHLUESSEL_LEGACY, null)

  return {
    aktiv: mitZuordnung(aktiv),
    warteschlange: warteschlange.map((reise) => mitZuordnung(reise)).filter((reise): reise is Trip => reise !== null),
  }
}

function mitZuordnung(reise: Trip | null): Trip | null {
  return reise ? tageEtappenZuordnen(reise) : null
}

/** Die Kennung, unter der eine Reise im Konto ankommt. */
function kennungVon(reise: Trip): string {
  return reise.clientRef ?? reise.id
}

function bestandWarteschlange(): Trip[] {
  const roh = rohLesen(SCHLUESSEL_WARTESCHLANGE)
  if (!Array.isArray(roh)) return []
  return roh
    .map((eintrag) => mitZuordnung(reiseLesen(eintrag)))
    .filter((eintrag): eintrag is Trip => eintrag !== null)
    .slice(0, WARTESCHLANGE_MAXIMUM)
}

/**
 * Nur-Lese-Warteschlange für einen Aufrufer, der den migrationsfähigen
 * Loader nicht betreten darf. Dieselbe Zerlegung, Filterung, Normalisierung
 * und Obergrenze wie `bestandWarteschlange()`. Kein aktiver Schlüssel, kein
 * Legacy-Schlüssel, kein Schreiben.
 */
export function gastspeicherWarteschlangeLesen(): Trip[] {
  return bestandWarteschlange()
}

// ---------------------------------------------------------------------------
// Lesen und Schreiben
// ---------------------------------------------------------------------------

/** Der gesamte Gastspeicher. Führt bei Bedarf die Übernahme aus v2 aus. */
export function gastspeicherLaden(): Gastspeicher {
  const vor = aktiveGastreiseVorpruefen()
  if (vor.art === 'nicht_im_browser' || vor.art === 'speicher_unlesbar') {
    return { aktiv: null, warteschlange: [] }
  }
  if (vor.art === 'ungueltig') {
    return { aktiv: null, warteschlange: bestandWarteschlange() }
  }

  const uebernommen = legacyUebernehmen()
  if (uebernommen) return uebernommen

  return {
    aktiv: mitZuordnung(reiseLesen(rohLesen(SCHLUESSEL_AKTIV))),
    warteschlange: bestandWarteschlange(),
  }
}

/** Die aktive Gastreise, oder `null`. */
function gastreiseLaden(): Trip | null {
  return gastspeicherLaden().aktiv
}

/** Die aktive Gastreise, wenn ihre Kennung passt. Sonst `null`. */
export function gastreiseLadenNach(id: string): ReiseMitNutzerpreis | null {
  const aktiv = gastreiseLaden()
  return aktiv && aktiv.id === id ? aktiv : null
}

/**
 * Schreibt die aktive Gastreise zurück und zieht `updatedAt` nach.
 *
 * Wirft, wenn nichts abgelegt werden konnte. Der Aufrufer darf die Rückgabe
 * deshalb als gespeicherten Stand behandeln – und nur sie.
 */
function preisbestand(reise: Trip | null) {
  return reise ? allePlanpunkte(reise).filter(p => p.userStayPrice !== undefined)
    .map(p => [p.id, p.userStayPrice] as const).sort(([a], [b]) => a.localeCompare(b)) : []
}

export function gastreiseSpeichern(reise: Trip, vertrag?: Preisvertrag, autofahrtvertrag?: Autofahrtvertrag, zeitzonenvertrag?: Endpunktzeitzonenvertrag, flugnummernvertrag?: Flugnummernvertrag, preiszeitpunktvertrag?: Preiszeitpunktvertrag, weitereNutzerpreiseVertrag?: WeitereNutzerpreiseVertrag): Trip {
  if (!verfuegbar()) throw new SpeicherFehler()

  // Auch der eigene Schreibweg läuft durch das Schema. Wäre in der Oberfläche
  // ein Feld über seine Grenze gewachsen, fiele es hier auf und nicht erst
  // beim Login.
  const geprueft = reiseLesen({ ...reise, updatedAt: new Date().toISOString() })
  if (!geprueft) {
    throw new Error('Diese Änderung ergibt keine gültige Reise und wurde nicht gespeichert.')
  }

  if (vertrag !== vorbereiteterPreisvertrag) {
    const bisher = reiseLesen(rohLesen(SCHLUESSEL_AKTIV))
    if (JSON.stringify(preisbestand(bisher?.id === reise.id ? bisher : null)) !== JSON.stringify(preisbestand(geprueft)))
      throw new Error(PREIS_GESPERRT)
  }
  const bisher = reiseLesen(rohLesen(SCHLUESSEL_AKTIV))
  autofahrtBestandsschutzPruefen(bisher?.id === geprueft.id ? bisher : null, geprueft, autofahrtvertrag)
  zeitzonenBestandsschutzPruefen(bisher?.id === geprueft.id ? bisher : null, geprueft, zeitzonenvertrag)
  flugnummernBestandsschutzPruefen(bisher?.id === geprueft.id ? bisher : null, geprueft, flugnummernvertrag)
  preisnachweisBestandsschutzPruefen(bisher?.id === geprueft.id ? bisher : null, geprueft, preiszeitpunktvertrag)
  preisnachweisPreisbindungPruefen(bisher?.id === geprueft.id ? bisher : null, geprueft, preiszeitpunktvertrag)
  weitereNutzerpreisBestandsschutzPruefen(bisher?.id === geprueft.id ? bisher : null, geprueft, weitereNutzerpreiseVertrag)
  schreibenMuss(SCHLUESSEL_AKTIV, geprueft)
  return geprueft
}

/**
 * Übernimmt eine bestätigte Sprachänderung in den Gastspeicher.
 *
 * Derselbe fachliche Ablauf wie `public.reise_aendern()`: aktuelle Fassung
 * laden, dieselbe Mutation idempotent zurückgeben, eine veraltete Basis
 * ablehnen, Operationen erneut anwenden, Revision erhöhen. Ungeplante
 * Planpunkte bleiben ungeplant – Konto und Gast teilen denselben Graphen.
 */
export function gastreiseAendern(eingabe: {
  tripId: string
  mutationId: string
  basisRevision: number
  operationen: Modelloperation[]
  orte?: KanonischeOrte
  kennung?: (prefix: string) => string
  /**
   * Manual-only post-pass (B01/B02): trip currency must persist without becoming
   * a KI Modelloperation. Never invent FX or rewrite item prices here.
   */
  manuelleNacharbeit?: { currency?: string; tagesfolge?: never } | { currency?: never; tagesfolge: Tagesfolge }
}): Trip {
  if (!verfuegbar()) throw new SpeicherFehler()

  const aktuell = gastreiseLaden()
  if (!aktuell) {
    throw new Error('Diese Reise ist auf diesem Gerät nicht mehr vorhanden.')
  }

  if (aktuell.id !== eingabe.tripId) throw new VeralteteFassungFehler()
  if (aktuell.lastMutationId === eingabe.mutationId) {
    if (aktuell.revision !== eingabe.basisRevision + 1) throw new VeralteteFassungFehler()
    return aktuell
  }
  if (aktuell.revision !== eingabe.basisRevision) throw new VeralteteFassungFehler()

  const waehrung = eingabe.manuelleNacharbeit?.currency
  if (waehrung !== undefined && !istManuelleReiseWaehrung(waehrung)) {
    throw new Error('Bitte eine der angebotenen Währungen wählen: CHF, EUR, USD oder GBP.')
  }
  const nurWaehrung = !!waehrung && waehrung !== aktuell.currency && eingabe.operationen.length === 0
  let basis: Trip
  const folge = eingabe.manuelleNacharbeit?.tagesfolge
  if (folge !== undefined) {
    // Ausschliesslich die vorbereitete manuelle Tagesfolge. Keine Kombination
    // mit Modelloperationen, Ortswechseln oder anderen manuellen Änderungen.
    if (eingabe.operationen.length || eingabe.orte || eingabe.kennung || waehrung !== undefined) throw new VeralteteFassungFehler()
    const geordnet = folgeAnwenden(aktuell, folge, eingabe.mutationId)
    if (!geordnet) throw new VeralteteFassungFehler()
    basis = geordnet
  } else if (nurWaehrung) {
    basis = aktuell
  } else {
    const angewandt = operationenAnwenden(aktuell, eingabe.operationen, eingabe.kennung ?? kennungErzeugen)
    if (!angewandt.ok) throw new Error(angewandt.fehler.meldung)
    basis = angewandt.reise
  }
  const mitOrten = eingabe.orte ? reiseMitKanonischenOrten(basis, eingabe.orte) : basis
  const graph = waehrung && waehrung !== mitOrten.currency
    ? { ...mitOrten, currency: waehrung }
    : mitOrten

  const gespeichert = gastreiseSpeichern({
    ...graph,
    revision: aktuell.revision + 1,
    lastMutationId: eingabe.mutationId,
  })
  const gelesen = gastreiseLaden()
  if (!gelesen || JSON.stringify(gelesen) !== JSON.stringify(gespeichert)) throw new SpeicherFehler()
  return gelesen
}

/**
 * Legt die eine Gastreise an.
 *
 * Besteht schon eine, wirft die Funktion `GastreiseBestehtFehler`. Lässt sich
 * die neue nicht ablegen, wirft sie `SpeicherFehler` – die Oberfläche darf in
 * diesem Fall nicht in den Arbeitsbereich einer Reise wechseln, die es nirgends
 * gibt.
 */
export function gastreiseAnlegen(
  eingabe: CreateTripInput,
  bestaetigt?: { ziel: Ort; abreise: Ort; weitereZiele?: Ort[] },
): Trip {
  const grenze = rohEingabeBegrenzen(eingabe)
  if (!grenze.ok) throw new Error(grenze.meldung)
  if (zeitraumIstZuLang(eingabe.startDate, eingabe.endDate)) throw new Error(ZEITRAUM_ZU_LANG)

  aktiveAblageVorSchreibenPruefen()
  if (!verfuegbar()) throw new SpeicherFehler()

  const bestehend = gastreiseLaden()
  if (bestehend) throw new GastreiseBestehtFehler(bestehend.id)

  const jetzt = new Date().toISOString()

  // Die Kennung des Formulars wird die Kennung des Entwurfs. Damit trägt sie
  // die Idempotenz weiter: Wird dieser Entwurf später ins Konto übernommen, ist
  // es dieselbe Kennung, die dort `unique (user_id, client_ref)` prüft.
  const id = eingabe.clientRef
  const weitereIds = eingabe.weitereDestinationPlaceIds ?? []
  if (weitereIds.length > 0 && !bestaetigt) {
    throw new Error('Weitere Ziele brauchen eine bestätigte Ortsreferenz.')
  }

  const abreiseName = bestaetigt?.abreise.name ?? eingabe.origin
  const abreiseId = bestaetigt?.abreise.id ?? eingabe.originPlaceId

  const destinations = bestaetigt
    ? [bestaetigt.ziel, ...(bestaetigt.weitereZiele ?? [])]
    : null
  if ((eingabe.dayAllocation?.claims.length ?? 0) > 0 && !destinations) {
    throw new Error('Die Tageszuordnung braucht bestätigte Reiseziele.')
  }
  const graph = destinations
    ? createZieleGraph(
        destinations,
        {
          startDate: eingabe.startDate,
          endDate: eingabe.endDate,
        },
        eingabe.dayAllocation ?? null,
      )
    : null

  const stages = graph
    ? graph.stages.map((etappe) => ({
        id: kennungErzeugen('stage'),
        position: etappe.position,
        name: etappe.name,
        countryCode: etappe.countryCode,
        arrivalDate: etappe.arrivalDate,
        departureDate: etappe.departureDate,
        latitude: etappe.latitude,
        longitude: etappe.longitude,
        placeId: etappe.placeId,
      }))
    : (() => {
        const zielName = eingabe.destination
        const etappe = zielName
          ? einzelneEtappe(zielName, eingabe.startDate, eingabe.endDate, {
              countryCode: null,
              latitude: null,
              longitude: null,
              placeId: eingabe.destinationPlaceId,
            })
          : null
        return etappe ? [etappe] : []
      })()

  if (stages.length < 1) {
    throw new Error('Aus diesen Angaben entsteht keine gültige Reise.')
  }

  const ersteStageId = stages[0]?.id ?? null
  const days = graph
    ? reisetageBauen(eingabe.startDate, eingabe.endDate).map((tag, index) => {
        const position = graph.dayStagePositions[index]
        const stageId =
          position != null ? (stages[position - 1]?.id ?? null) : null
        return {
          id: kennungErzeugen('day'),
          stageId,
          dayIndex: tag.dayIndex,
          dayDate: tag.dayDate,
          title: null,
          items: [],
        }
      })
    : tageMitKennung(eingabe.startDate, eingabe.endDate, ersteStageId)

  const entwurf = {
    id,
    clientRef: id,
    title: graph?.title ?? eingabe.title,
    origin: abreiseName,
    originPlaceId: abreiseId,
    startDate: eingabe.startDate,
    endDate: eingabe.endDate,
    travellers: eingabe.travellers,
    currency: eingabe.currency,
    budgetAmount: eingabe.budgetAmount,
    status: 'draft' as const,
    pace: eingabe.pace,
    interests: eingabe.interests,
    travelWish: eingabe.travelWish,
    revision: 1,
    lastMutationId: null,
    stages,
    days,
    ohneTag: [],
    dayStageAssignmentMode: graph?.assignmentMode
      ?? dayStageAssignmentModeAbleiten({
        stageCount: stages.length,
        positions: stages.length === 1 ? [1] : [],
      }),
    createdAt: jetzt,
    updatedAt: jetzt,
  }

  const geprueft = reiseLesen(entwurf)
  if (!geprueft) throw new Error('Aus diesen Angaben entsteht keine gültige Reise.')

  schreibenMuss(SCHLUESSEL_AKTIV, geprueft)
  return geprueft
}

/**
 * Legt eine fertig geformte Reise als die eine Gastreise ab.
 *
 * Der Weg eines übernommenen Reisevorschlags (Phase 2.1). Er braucht eine eigene
 * Funktion und nicht `gastreiseAnlegen()`, weil ein Vorschlag mehr mitbringt als
 * ein Formular – Etappen, Tage, Planpunkte – und weniger verlangt: Ein Vorschlag
 * ohne Zeitraum ist zulässig, `CreateTripInput` schreibt zwei Daten vor.
 *
 * Ein zweiter Anlauf mit derselben Kennung liefert die abgelegte Reise zurück,
 * statt `GastreiseBestehtFehler` zu werfen. Das ist derselbe Vertrag, den
 * `public.reise_anlegen()` über `client_ref` im Konto hat: Doppelklick, Reload
 * und Retry ergeben eine Reise. `gastreiseAnlegen()` bleibt unverändert – dort
 * navigiert die Oberfläche nach dem ersten Anlauf weg.
 */
export function gastreiseAblegen(entwurf: Trip): Trip {
  aktiveAblageVorSchreibenPruefen()
  if (!verfuegbar()) throw new SpeicherFehler()

  const bestehend = gastreiseLaden()
  if (bestehend) {
    if (kennungVon(bestehend) === kennungVon(entwurf)) return bestehend
    throw new GastreiseBestehtFehler(bestehend.id)
  }

  const geprueft = reiseLesen(entwurf)
  if (!geprueft) throw new Error('Aus diesem Vorschlag entsteht keine gültige Reise.')

  if (preisbestand(geprueft).length) throw new Error(PREIS_GESPERRT)
  if (autofahrtBestand(geprueft).length) throw new Error(AUTOFAHRT_GESPERRT)
  if (zeitzonenBestand(geprueft).length) throw new Error(ZEITZONE_GESPERRT)
  if (flugnummernBestand(geprueft).length) throw new Error(FLUGNUMMER_GESPERRT)
  if (preisnachweisBestand(geprueft).length) throw new Error(PREISZEITPUNKT_GESPERRT)
  weitereNutzerpreisBestandsschutzPruefen(null, geprueft)
  schreibenMuss(SCHLUESSEL_AKTIV, geprueft)
  return geprueft
}

/** Hängt einen Planpunkt an einen Tag der aktiven Gastreise. */
export function gastPlanpunktAnlegen(
  reise: Trip,
  eingabe: PlanpunktFormular & { dayId: string },
  _vertrag?: Preisvertrag,
  autofahrtvertrag?: Autofahrtvertrag,
  weitereNutzerpreiseVertrag?: WeitereNutzerpreiseVertrag,
): Trip {
  const aktuell = gastreiseLadenNach(reise.id)
  if (!aktuell || JSON.stringify(aktuell) !== JSON.stringify(reise)) throw new Error(KONFLIKT)
  const { dayId, ...roh } = eingabe
  const geprueft = planpunktFormularSchema.parse(roh)
  preisnachweisSchreibenPruefen(geprueft.kind, geprueft.priceOrigin, geprueft.priceAsOf, undefined, {
    priceAmount: geprueft.reisedaten?.priceAmount ?? null,
    priceCurrency: geprueft.reisedaten?.priceCurrency ?? null,
  })
  ortsbindungPruefen(geprueft.reisedaten)
  if (geprueft.kind !== 'flight') {
    const { clientRef: _ref, ...inhalt } = geprueft
    manuellerInhaltSchema.parse(inhalt)
  } else if (geprueft.startsOn || geprueft.endsOn || geprueft.endsAt || geprueft.reisedaten) {
    throw new Error('Bitte verwende für diese Daten die vorgesehene Detailansicht.')
  }
  eingabe = { ...geprueft, dayId }
  const id = eingabe.clientRef ? `item-${eingabe.clientRef}` : kennungErzeugen('item')
  const existing = allePlanpunkte(reise).filter(item => item.id === id)
  if (existing.length) {
    const row = existing[0]
    if (existing.length !== 1 || row.dayId !== dayId || row.kind !== eingabe.kind || row.title !== eingabe.title || row.note !== eingabe.note ||
      row.startsOn !== (eingabe.startsOn ?? null) || row.startsAt !== eingabe.startsAt || row.endsOn !== (eingabe.endsOn ?? null) || row.endsAt !== (eingabe.endsAt ?? null)) throw new Error(KONFLIKT)
    if (eingabe.reisedaten && Object.entries(reisedatenFuer(eingabe.kind, eingabe.reisedaten, eingabe)).some(([key, value]) => row[key as keyof TripItem] !== value)) throw new Error(KONFLIKT)
    return reise
  }
  const tag = reise.days.find((eintrag) => eintrag.id === eingabe.dayId)
  if (!tag) throw new Error('Dieser Tag gehört nicht zur Reise.')

  const punkt: TripItem = {
    id,
    dayId: tag.id,
    stageId: tag.stageId,
    kind: eingabe.kind,
    title: eingabe.title,
    note: eingabe.note,
    position: tag.items.length + 1,
    startsOn: eingabe.startsOn ?? null,
    startsAt: eingabe.startsAt,
    endsOn: eingabe.endsOn ?? null,
    endsAt: eingabe.endsAt ?? null,
    priceAmount: null,
    priceCurrency: null,
    provider: null,
    externalRef: null,
    bookingUrl: null,
    bookingStatus: 'unconfirmed',
    bookingSource: null,
    bookingConfirmedAt: null,
    ...leereMobilitaet(),
    ...(eingabe.reisedaten ? reisedatenFuer(eingabe.kind, eingabe.reisedaten, eingabe) : {}),
  }
  if (eingabe.nutzerpreis) {
    Object.assign(punkt, weitereNutzerpreisAnwenden(punkt, weitereNutzerpreisSchreibenPruefen(punkt, eingabe.nutzerpreis, weitereNutzerpreiseVertrag)))
  }

  return gastreiseSpeichern({
    ...reise,
    revision: reise.revision + 1,
    days: reise.days.map((eintrag) =>
      eintrag.id === tag.id ? { ...eintrag, items: [...eintrag.items, punkt] } : eintrag,
    ),
  }, undefined, autofahrtvertrag, undefined, undefined, undefined, weitereNutzerpreiseVertrag)
}

/**
 * Guest darf keine kommerzielle Provider-Flugoption aus Browser- oder
 * LocalStorage-Daten als belegte Wahrheit persistieren. Derselbe Nachweisvertrag
 * wie im Konto ist hier nicht erfüllbar – fail closed.
 */
export function gastFlugUebernehmen(
  _reise: Trip,
  _aufnahme: FlugMomentaufnahme,
  _dayId: string | null,
): Trip {
  throw new Error(flugNachweisFehler('unavailable').message)
}

/**
 * Übernimmt eine Hoteloption in die Gastreise.
 *
 * LocalStorage bleibt vom Nutzer manipulierbar. Die UI darf nur Optionen aus
 * der Jetnity-Suche übergeben; das ist keine serverseitige Verifikation.
 */
export function gastHotelUebernehmen(
  reise: Trip,
  aufnahme: HotelMomentaufnahme,
  stageId: string,
  dayId: string | null,
): Trip {
  const graph = hotelReisegraphPruefen(reise, { tripId: reise.id, stageId, dayId })
  if (!graph.ok) throw new Error(graph.message)
  if (aufnahme.startsOn !== graph.checkIn || aufnahme.endsOn !== graph.checkOut) {
    throw new Error('Der Zeitraum dieser Unterkunft passt nicht zur Etappe.')
  }

  const tag = graph.tag
  const punkt = hotelMomentaufnahmeAlsPunkt(aufnahme, {
    id: kennungErzeugen('item'),
    dayId: tag?.id ?? null,
    stageId: graph.etappe.id,
    position: tag ? tag.items.length + 1 : reise.ohneTag.length + 1,
  })

  return gastreiseSpeichern({
    ...reise,
    revision: reise.revision + 1,
    days: tag
      ? reise.days.map((eintrag) =>
          eintrag.id === tag.id ? { ...eintrag, items: [...eintrag.items, punkt] } : eintrag,
        )
      : reise.days,
    ohneTag: tag ? reise.ohneTag : [...reise.ohneTag, punkt],
  })
}

/**
 * Übernimmt eine Aktivitätsoption in die Gastreise.
 *
 * LocalStorage bleibt vom Nutzer manipulierbar. Die UI darf nur Optionen aus
 * der Jetnity-Suche übergeben; das ist keine serverseitige Verifikation.
 */
export function gastAktivitaetUebernehmen(
  reise: Trip,
  aufnahme: ActivityMomentaufnahme,
  stageId: string,
  dayId: string,
): Trip {
  const timeslot =
    aufnahme.startsOn && aufnahme.startsAt
      ? {
          startsOn: aufnahme.startsOn,
          startsAt: aufnahme.startsAt,
          endsOn: aufnahme.endsOn,
          endsAt: aufnahme.endsAt,
        }
      : null
  const graph = activityReisegraphMitTimeslotPruefen(
    reise,
    { tripId: reise.id, stageId, dayId },
    timeslot,
  )
  if (!graph.ok) throw new Error(graph.message)

  const punkt = activityMomentaufnahmeAlsPunkt(aufnahme, {
    id: kennungErzeugen('item'),
    dayId: graph.tag.id,
    stageId: graph.etappe.id,
    position: graph.tag.items.length + 1,
  })

  return gastreiseSpeichern({
    ...reise,
    revision: reise.revision + 1,
    days: reise.days.map((eintrag) =>
      eintrag.id === graph.tag.id ? { ...eintrag, items: [...eintrag.items, punkt] } : eintrag,
    ),
  })
}

/** Nimmt einen Planpunkt aus der aktiven Gastreise. */
export function gastPlanpunktEntfernen(reise: Trip, punktId: string): Trip {
  const roh = aktiveSchluesselRohLesen()
  if (roh.art === 'nicht_im_browser' || roh.art === 'speicher_unlesbar') {
    throw new GastspeicherUnlesbarFehler()
  }
  if (roh.art === 'fehlend') {
    throw new Error('Es liegt keine aktive Gastreise vor. Es wurde nichts gelöscht.')
  }

  let geparst: unknown
  try {
    geparst = JSON.parse(roh.bytes) as unknown
  } catch {
    throw new Error('Die gespeicherte Reise lässt sich nicht lesen. Es wurde nichts gelöscht.')
  }

  const aktuell = reiseLesen(geparst)
  if (!aktuell) {
    throw new Error('Die gespeicherte Reise ist ungültig. Es wurde nichts gelöscht.')
  }
  const erwartet = reiseLesen(reise)
  if (!erwartet) {
    throw new Error('Die vorgelegte Reise ist ungültig. Es wurde nichts gelöscht.')
  }
  if (erwartet.id !== aktuell.id || erwartet.revision !== aktuell.revision) {
    throw new VeralteteFassungFehler()
  }
  if (!gastLoeschBasisGleich(erwartet, aktuell)) {
    throw new VeralteteFassungFehler()
  }

  const anzahl = [...aktuell.days.flatMap((tag) => tag.items), ...aktuell.ohneTag].filter(
    (punkt) => punkt.id === punktId,
  ).length
  if (anzahl !== 1) {
    throw new Error('Dieser Planpunkt ist nicht genau einmal vorhanden und wurde nicht entfernt.')
  }

  return gastreiseSpeichern({
    ...aktuell,
    revision: aktuell.revision + 1,
    days: aktuell.days.map((tag) => ({
      ...tag,
      items: tag.items
        .filter((punkt) => punkt.id !== punktId)
        .map((punkt, stelle) => ({ ...punkt, position: stelle + 1 })),
    })),
    ohneTag: aktuell.ohneTag.filter((punkt) => punkt.id !== punktId),
  })
}

function punktErsetzen(reise: Trip, punktId: string, naechster: TripItem): Trip {
  return {
    ...reise,
    revision: reise.revision + 1,
    days: reise.days.map((tag) => ({
      ...tag,
      items: tag.items.map((punkt) => (punkt.id === punktId ? naechster : punkt)),
    })),
    ohneTag: reise.ohneTag.map((punkt) => (punkt.id === punktId ? naechster : punkt)),
  }
}

/** Hängt eine manuell erfasste Verbindung an die aktive Gastreise. */
export function gastMobilitaetAnlegen(reise: Trip, roh: unknown, autofahrtvertrag?: Autofahrtvertrag, zeitzonenvertrag?: Endpunktzeitzonenvertrag): Trip {
  const gelesen = mobilityManuellLesen(roh, autofahrtvertrag, zeitzonenvertrag)
  if (!gelesen.ok) throw new Error(gelesen.meldung)
  const zugehoerig = mobilityZugehoerigkeitPruefen(reise, gelesen.eingabe.dayId, gelesen.eingabe.stageId)
  if (!zugehoerig.ok) throw new Error(zugehoerig.meldung)

  const tag = gelesen.eingabe.dayId
    ? reise.days.find((eintrag) => eintrag.id === gelesen.eingabe.dayId) ?? null
    : null
  const punkt = mobilityManuellZuPunkt(gelesen.eingabe, {
    id: kennungErzeugen('item'),
    dayId: tag?.id ?? null,
    stageId: gelesen.eingabe.stageId ?? tag?.stageId ?? null,
    position: tag ? tag.items.length + 1 : reise.ohneTag.length + 1,
  })

  return gastreiseSpeichern({
    ...reise,
    revision: reise.revision + 1,
    days: tag
      ? reise.days.map((eintrag) =>
          eintrag.id === tag.id ? { ...eintrag, items: [...eintrag.items, punkt] } : eintrag,
        )
      : reise.days,
    ohneTag: tag ? reise.ohneTag : [...reise.ohneTag, punkt],
  }, undefined, autofahrtvertrag, zeitzonenvertrag)
}

/** Hängt einen manuell erfassten Mietwagen an die aktive Gastreise. */
export function gastMietwagenAnlegen(reise: Trip, roh: unknown): Trip {
  const gelesen = rentalCarManuellLesen(roh)
  if (!gelesen.ok) throw new Error(gelesen.meldung)
  const zugehoerig = rentalZugehoerigkeitPruefen(reise, gelesen.eingabe.dayId, gelesen.eingabe.stageId)
  if (!zugehoerig.ok) throw new Error(zugehoerig.meldung)

  const tag = gelesen.eingabe.dayId
    ? reise.days.find((eintrag) => eintrag.id === gelesen.eingabe.dayId) ?? null
    : null
  const punkt = rentalCarManuellZuPunkt(gelesen.eingabe, {
    id: kennungErzeugen('item'),
    dayId: tag?.id ?? null,
    stageId: gelesen.eingabe.stageId ?? tag?.stageId ?? null,
    position: tag ? tag.items.length + 1 : reise.ohneTag.length + 1,
  })

  return gastreiseSpeichern({
    ...reise,
    revision: reise.revision + 1,
    days: tag
      ? reise.days.map((eintrag) =>
          eintrag.id === tag.id ? { ...eintrag, items: [...eintrag.items, punkt] } : eintrag,
        )
      : reise.days,
    ohneTag: tag ? reise.ohneTag : [...reise.ohneTag, punkt],
  })
}

/** Guest hält nur IATA und Nutzerzeiten, niemals Airport-Country-Truth. */
export function gastFlugRouteManuellSetzen(
  reise: Trip,
  punktId: string,
  segments: unknown,
  zonen?: { departureTimeZone?: string | null; arrivalTimeZone?: string | null },
  zeitzonenvertrag?: Endpunktzeitzonenvertrag,
  flugnummernvertrag?: Flugnummernvertrag,
): Trip {
  const grenze = flugsegmenteBegrenzen({ segments })
  if (!grenze.ok) throw new Error(grenze.meldung)
  const geprueft = flugRouteManuellSchema.safeParse({ segments })
  if (!geprueft.success) throw new Error(ersteMeldung(geprueft.error))
  const treffer = [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
    .filter((punkt) => punkt.id === punktId)
  if (treffer.length !== 1) throw new Error('Dieser Planpunkt ist unbekannt.')
  const punkt = treffer[0]!
  if (!istManuellerFlug(punkt)) throw new Error('Nur manuelle Flüge können hier eine Flugroute erhalten.')
  const route = manuelleFlugRouteBauen(geprueft.data.segments)
  if (!route) throw new Error('Diese Flugroute ist ungültig.')
  const routeItinerary = flugnummernAnwenden(punkt.routeItinerary, route.routeItinerary, geprueft.data.segments, flugnummernvertrag)
  if (zonen) zeitzonenSchreibenPruefen('flight', zonen.departureTimeZone, zonen.arrivalTimeZone, zeitzonenvertrag)
  const next: PlanpunktMitEndpunktzeitzonen = { ...punkt, ...route, routeItinerary, ...(zonen && zeitzonenvertrag ? {
    departureTimeZone: zonen.departureTimeZone ?? null,
    arrivalTimeZone: zonen.arrivalTimeZone ?? null,
  } : {}) }
  return gastreiseSpeichern(punktErsetzen(reise, punktId, next), undefined, undefined, zeitzonenvertrag, flugnummernvertrag)
}

/** Isolated guest write for a manual flight total. Product callers omit the contract. */
export function gastFlugPreisSetzen(
  reise: Trip,
  punktId: string,
  eingabe: unknown,
  weitereNutzerpreiseVertrag?: WeitereNutzerpreiseVertrag,
  preiszeitpunktvertrag?: Preiszeitpunktvertrag,
  nachweis?: { priceOrigin?: unknown; priceAsOf?: unknown },
): Trip {
  const treffer = [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
    .filter((punkt) => punkt.id === punktId)
  if (treffer.length !== 1) throw new Error('Dieser Planpunkt ist unbekannt.')
  const punkt = treffer[0]!
  const preis = weitereNutzerpreisSchreibenPruefen(punkt, eingabe, weitereNutzerpreiseVertrag)
  weitereNutzerpreisNachweisbindungPruefen(punkt, preis, preiszeitpunktvertrag)
  preisnachweisSchreibenPruefen('transfer', nachweis?.priceOrigin, nachweis?.priceAsOf, preiszeitpunktvertrag, preis)
  const nachweisSpalten = preisnachweisSchreibspalten(
    nachweis?.priceOrigin,
    nachweis?.priceAsOf,
    preiszeitpunktvertrag,
    punkt as PlanpunktMitPreisnachweis,
    preis,
  )
  const next: PlanpunktMitPreisnachweis = {
    ...weitereNutzerpreisAnwenden(punkt, preis),
    ...(Object.hasOwn(nachweisSpalten, 'price_origin')
      ? { priceOrigin: nachweisSpalten.price_origin ?? null }
      : {}),
    ...(Object.hasOwn(nachweisSpalten, 'price_as_of')
      ? { priceAsOf: nachweisSpalten.price_as_of ?? null }
      : {}),
  }
  if (next.priceAmount == null || !next.priceCurrency) {
    next.priceOrigin = null
    next.priceAsOf = null
  }
  return gastreiseSpeichern(punktErsetzen(reise, punktId, next), undefined, undefined, undefined, undefined, preiszeitpunktvertrag, weitereNutzerpreiseVertrag)
}

/** Ersetzt nur die zwei Kalendertage des exakt einen manuellen Stay-Items. */
export function gastUnterkunftZeitraumSetzen(reise: Trip, punktId: string, startsOn: string, endsOn: string): Trip {
  const zeitraum = unterkunftZeitraumSchema.safeParse({ startsOn, endsOn })
  if (!zeitraum.success) throw new Error(ersteMeldung(zeitraum.error))
  const treffer = [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
    .filter((punkt) => punkt.id === punktId)
  if (treffer.length !== 1) throw new Error('Dieser Planpunkt ist unbekannt.')
  const punkt = treffer[0]!
  if (!istManuelleUnterkunft(punkt)) {
    throw new Error('Nur manuelle Unterkünfte können hier einen Zeitraum erhalten.')
  }
  return gastreiseSpeichern(punktErsetzen(reise, punktId, { ...punkt, ...zeitraum.data }))
}

/** Setzt oder korrigiert den manuellen Buchungsstatus eines Flug-/Stay-/Transfer-/Mietwagen-Punkts. */
export function gastBuchungsstatusSetzen(reise: Trip, punktId: string, gebucht: boolean, zeit = new Date().toISOString()): Trip {
  const alle = [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
  const punkt = alle.find((eintrag) => eintrag.id === punktId)
  if (!punkt) throw new Error('Dieser Planpunkt gehört nicht zur Reise.')

  const ergebnis = buchungsstatusAnwenden(punkt, gebucht, zeit)
  if (!ergebnis.ok) throw new Error(ergebnis.meldung)
  return gastreiseSpeichern(punktErsetzen(reise, punktId, ergebnis.punkt))
}

/**
 * Entfernt die aktive Gastreise.
 *
 * Wirft, wenn der Entwurf danach noch da ist: Ein „verworfen“, nach dem die
 * Reise beim nächsten Laden wieder auftaucht, wäre dieselbe falsche Auskunft
 * wie ein „gespeichert“ ohne Ablage – nur in die andere Richtung.
 */
export function gastreiseEntfernen() {
  if (!verfuegbar()) throw new SpeicherFehler()
  schreibenMuss(SCHLUESSEL_AKTIV, null)
}

/**
 * Alles, was auf ein Konto wartet: die aktive Reise und die Warteschlange.
 *
 * Die Reihenfolge ist die der Übernahme. Die aktive Reise steht vorn, damit
 * sie zuerst im Konto liegt, wenn der Rest scheitert.
 */
export function zurUebernahme(): Trip[] {
  const { aktiv, warteschlange } = gastspeicherLaden()
  return aktiv ? [aktiv, ...warteschlange] : warteschlange
}

/**
 * Streicht eine übernommene Reise aus dem Speicher – und **nur** eine bestätigt
 * übernommene.
 *
 * Der Aufrufer ruft das je Reise einzeln, nachdem der Server ihre Kennung
 * gemeldet hat. Alles auf einmal zu löschen wäre die Annahme, es habe alles
 * geklappt.
 *
 * Hier darf ein Fehlschlag ohne Ausnahme bleiben, und nur hier: Die Reise liegt
 * bestätigt im Konto. Bleibt der Entwurf im Browser liegen, schickt ihn die
 * nächste Übernahme erneut – und `public.reise_anlegen()` ist über
 * `client_ref` idempotent, es entsteht keine zweite Reise.
 */
export function uebernommenStreichen(clientRef: string) {
  if (!verfuegbar()) return

  const aktiv = reiseLesen(rohLesen(SCHLUESSEL_AKTIV))
  if (aktiv && kennungVon(aktiv) === clientRef) {
    schreibenVersuch(SCHLUESSEL_AKTIV, null)
    return
  }

  const warteschlange = bestandWarteschlange()
  const verbleibend = warteschlange.filter((reise) => kennungVon(reise) !== clientRef)
  if (verbleibend.length !== warteschlange.length) {
    schreibenVersuch(SCHLUESSEL_WARTESCHLANGE, verbleibend.length ? verbleibend : null)
  }
}

/** Die Tage einer Gastreise: dieselbe Aufteilung wie im Konto, plus lokale Kennungen. */
function tageMitKennung(startDate: string, endDate: string, stageId: string | null): TripDay[] {
  return reisetageBauen(startDate, endDate).map((tag) => ({
    id: kennungErzeugen('day'),
    stageId,
    dayIndex: tag.dayIndex,
    dayDate: tag.dayDate,
    title: null,
    items: [],
  }))
}

/**
 * Liest nur die aktive Fassung v3 und gibt sie nur bei passender Reise zurück.
 * Schreibt nicht, übernimmt kein Legacy und fasst die Warteschlange nicht an.
 * `nicht_im_browser` ist unlesbar, nicht fehlend. Eine fremde Reise bleibt
 * ohne Graph in der Antwort.
 */
export type AktiveV3Lesung =
  | { art: 'success'; reise: Trip }
  | { art: 'missing' }
  | { art: 'invalid'; grund: 'json' | 'graph' }
  | { art: 'unreadable' }
  | { art: 'wrong_trip' }

export function aktiveV3GastreiseLesen(tripId: string): AktiveV3Lesung {
  let roh: SchluesselRoh
  try {
    roh = aktiveSchluesselRohLesen()
  } catch {
    return { art: 'unreadable' }
  }
  if (roh.art === 'nicht_im_browser' || roh.art === 'speicher_unlesbar') return { art: 'unreadable' }
  if (roh.art === 'fehlend') return { art: 'missing' }
  let parsed: unknown
  try {
    parsed = JSON.parse(roh.bytes)
  } catch {
    return { art: 'invalid', grund: 'json' }
  }
  try {
    const gelesen = reiseLesen(parsed)
    if (!gelesen) return { art: 'invalid', grund: 'graph' }
    const zugeordnet = mitZuordnung(gelesen)
    if (!zugeordnet) return { art: 'invalid', grund: 'graph' }
    if (zugeordnet.id !== tripId) return { art: 'wrong_trip' }
    return { art: 'success', reise: zugeordnet }
  } catch {
    return { art: 'unreadable' }
  }
}

/** Nur für Tests: die Schlüssel, unter denen dieser Speicher arbeitet. */
export const SCHLUESSEL = {
  aktiv: SCHLUESSEL_AKTIV,
  warteschlange: SCHLUESSEL_WARTESCHLANGE,
  legacy: SCHLUESSEL_LEGACY,
} as const

/** Current stored graph is the write base; a stale tab cannot overwrite it. */
export function gastPlanpunktBearbeiten(reise: Trip, original: TripItem, eingabe: unknown, vertrag?: Preisvertrag, autofahrtvertrag?: Autofahrtvertrag, zeitzonenvertrag?: Endpunktzeitzonenvertrag, _flugnummernvertrag?: Flugnummernvertrag, preiszeitpunktvertrag?: Preiszeitpunktvertrag, weitereNutzerpreiseVertrag?: WeitereNutzerpreiseVertrag): ReiseMitNutzerpreis {
  const aktuell = gastreiseLadenNach(reise.id)
  if (!aktuell) throw new Error(KONFLIKT)
  if (vertrag === vorbereiteterPreisvertrag && aktuell.revision !== reise.revision) throw new Error(KONFLIKT)
  const ziel = punktAendern(aktuell, original, eingabe, vertrag, autofahrtvertrag, zeitzonenvertrag, preiszeitpunktvertrag, weitereNutzerpreiseVertrag)
  const gespeichert = gastreiseSpeichern(ziel, vertrag, autofahrtvertrag, zeitzonenvertrag, undefined, preiszeitpunktvertrag, weitereNutzerpreiseVertrag)
  if (vertrag !== vorbereiteterPreisvertrag) return gespeichert
  const gelesen = gastreiseLadenNach(reise.id)
  const erwartet = allePlanpunkte(ziel).find(p => p.id === original.id)!
  if (!gelesen || gelesen.revision !== ziel.revision ||
    sichtbaresZielUrteil(allePlanpunkte(gelesen).filter(p => p.id === original.id), original, erwartet) !== 'erwartet')
    throw new Error('Der gespeicherte Unterkunftspreis konnte nicht bestätigt werden. Bitte lade die Reise neu.')
  return gelesen
}
