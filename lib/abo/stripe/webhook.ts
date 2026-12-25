// lib/abo/stripe/webhook.ts
//
// Herkunft, Ereignisidentität und idempotente Verarbeitung. Keine öffentliche
// Route. Der Live-Adapter ruft das hier nicht auf, solange PREPARED_DISABLED gilt.
// Historisches Ereignisergebnis und aktuelle Berechtigung bleiben getrennt.
// Abo-Speicher und Ereignisbuch sind nicht atomar.

import { createHmac, timingSafeEqual } from 'node:crypto'

import type { Ereignisbuch, KanonischerSpeicher, Kontozuordnung } from './speicher'
import {
  STRIPE_ANBIETER,
  berechtigungAusCheckoutRueckkehr,
  stripeAboStandLesen,
  stripeAboUebersetzen,
  type StripeAboStand,
} from './uebersetzung'
import { stripeAdapterZustand } from './zustand'

const TOLERANZ_MS = 5 * 60 * 1000
const BEKANNTE_ABO_EREIGNISSE = new Set([
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
])

const sperren = new Map<string, Promise<void>>()

async function mitSperre<T>(schluessel: string, arbeit: () => Promise<T>): Promise<T> {
  const vorher = sperren.get(schluessel) ?? Promise.resolve()
  let freigeben: () => void = () => undefined
  const jetzt = new Promise<void>((resolve) => {
    freigeben = resolve
  })
  const lauf = vorher.then(() => jetzt)
  sperren.set(schluessel, lauf)
  await vorher
  try {
    return await arbeit()
  } finally {
    freigeben()
    if (sperren.get(schluessel) === lauf) sperren.delete(schluessel)
  }
}

export type Herkunft =
  | { ok: true; zeitstempel: number }
  | { ok: false; grund: 'FEHLEND' | 'UNGUELTIG' | 'ABGELAUFEN' }

export function stripeHerkunftPruefen(eingabe: {
  rohkoerper: string
  signaturKopf: string | undefined
  geheimnis: string
  jetztMs: number
}): Herkunft {
  if (!eingabe.signaturKopf || !eingabe.geheimnis) return { ok: false, grund: 'FEHLEND' }

  const teile = eingabe.signaturKopf.split(',').map((teil) => teil.trim())
  const zeit = teile.find((teil) => teil.startsWith('t='))?.slice(2)
  const signatures = teile.filter((teil) => teil.startsWith('v1=')).map((teil) => teil.slice(3))
  if (!zeit || signatures.length === 0 || !/^[0-9]+$/.test(zeit)) return { ok: false, grund: 'UNGUELTIG' }

  const zeitstempel = Number(zeit)
  if (!Number.isInteger(zeitstempel)) return { ok: false, grund: 'UNGUELTIG' }
  if (Math.abs(eingabe.jetztMs - zeitstempel * 1000) > TOLERANZ_MS) return { ok: false, grund: 'ABGELAUFEN' }

  const erwartet = createHmac('sha256', eingabe.geheimnis).update(`${zeit}.${eingabe.rohkoerper}`).digest()
  const passt = signatures.some((hex) => {
    if (!/^[0-9a-f]+$/i.test(hex) || hex.length !== erwartet.length * 2) return false
    const geliefert = Buffer.from(hex, 'hex')
    return geliefert.length === erwartet.length && timingSafeEqual(geliefert, erwartet)
  })
  return passt ? { ok: true, zeitstempel } : { ok: false, grund: 'UNGUELTIG' }
}

export function stripeSignaturKopf(rohkoerper: string, geheimnis: string, zeitstempel: number): string {
  const mac = createHmac('sha256', geheimnis).update(`${zeitstempel}.${rohkoerper}`).digest('hex')
  return `t=${zeitstempel},v1=${mac}`
}

type StripeEreignis = {
  id: string
  type: string
  created: number
  data: { object: Record<string, unknown> }
}

function ereignisLesen(roh: string): StripeEreignis | null {
  try {
    const gelesen = JSON.parse(roh) as Partial<StripeEreignis>
    if (!gelesen || typeof gelesen.id !== 'string' || !gelesen.id.startsWith('evt_') || typeof gelesen.type !== 'string') return null
    if (typeof gelesen.created !== 'number' || !Number.isInteger(gelesen.created) || gelesen.created <= 0) return null
    if (!gelesen.data || typeof gelesen.data !== 'object' || !gelesen.data.object || typeof gelesen.data.object !== 'object') return null
    return gelesen as StripeEreignis
  } catch {
    return null
  }
}

function text(wert: unknown): string | null {
  return typeof wert === 'string' && wert.length > 0 && wert.length <= 200 ? wert : null
}

export type AnbieterStandLesen = (anbieterRef: string) => Promise<unknown>

export type WebhookPorts = {
  speicher: KanonischerSpeicher
  ereignisse: Ereignisbuch
  zuordnung: Kontozuordnung
  anbieterStandLesen: AnbieterStandLesen
}

export type WebhookAusgang =
  | {
      ok: true
      ausgang: 'VERARBEITET' | 'IGNORIERT' | 'WIEDERHOLUNG'
      berechtigt: boolean
      ereignis: { ausgang: 'VERARBEITET' | 'IGNORIERT' }
      geschrieben: boolean
    }
  | {
      ok: false
      grund: 'PREPARED_DISABLED' | 'HERKUNFT' | 'EREIGNIS' | 'EVIDENZ' | 'ZUORDNUNG' | 'PERSISTENZ'
      berechtigt: false
      geschrieben: boolean
      wiederaufnahme: boolean
    }

function aktuelleBerechtigung(ports: WebhookPorts, anbieterRef: string | null, jetztMs: number): boolean {
  return anbieterRef ? ports.speicher.aktuellBerechtigt(STRIPE_ANBIETER, anbieterRef, jetztMs) : false
}

function identitaetAusEreignis(ereignis: StripeEreignis, zuordnung: Kontozuordnung): { konto: string; aboRef: string; kunde: string | null } | { fehler: 'ZUORDNUNG' } {
  const objekt = ereignis.data.object
  const objektArt = text(objekt.object)
  const aboRef = objektArt === 'subscription' ? text(objekt.id) : text(objekt.subscription)
  const kunde = text(objekt.customer)
  if (!aboRef) return { fehler: 'ZUORDNUNG' }

  const kontoAbo = zuordnung.kontoFuerAbo(aboRef)
  const kontoKunde = kunde ? zuordnung.kontoFuerKunde(kunde) : null
  if (kontoAbo && kontoKunde && kontoAbo !== kontoKunde) return { fehler: 'ZUORDNUNG' }

  const gebundenKunde = zuordnung.kundeFuerAbo(aboRef)
  if (kunde && gebundenKunde && kunde !== gebundenKunde) return { fehler: 'ZUORDNUNG' }

  const konto = kontoAbo ?? kontoKunde
  if (!konto) return { fehler: 'ZUORDNUNG' }
  return { konto, aboRef, kunde: kunde ?? gebundenKunde }
}

function snapshotBinden(snapshot: StripeAboStand, erwartet: { aboRef: string; kunde: string | null }): boolean {
  if (snapshot.id !== erwartet.aboRef) return false
  if (erwartet.kunde && snapshot.customer && snapshot.customer !== erwartet.kunde) return false
  if (erwartet.kunde && !snapshot.customer) return false
  return true
}

async function ereignisSchreiben(ports: WebhookPorts, ergebnis: { id: string; ausgang: 'VERARBEITET' | 'IGNORIERT'; anbieterRef: string | null }, geschrieben: boolean): Promise<WebhookAusgang | null> {
  try {
    ports.ereignisse.schreiben(ergebnis)
    return null
  } catch {
    return { ok: false, grund: 'PERSISTENZ', berechtigt: false, geschrieben, wiederaufnahme: geschrieben }
  }
}

/**
 * Isolierte Verarbeitung synthetischer Ereignisse. Schreibt nur in die
 * übergebenen lokalen Speicher, nie in die Datenbank.
 */
export async function webhookLokalVerarbeiten(eingabe: {
  rohkoerper: string
  signaturKopf: string | undefined
  geheimnis: string
  jetztMs: number
  anbieterStand: string
  ports: WebhookPorts
}): Promise<WebhookAusgang> {
  const herkunft = stripeHerkunftPruefen(eingabe)
  if (!herkunft.ok) return { ok: false, grund: 'HERKUNFT', berechtigt: false, geschrieben: false, wiederaufnahme: false }

  const ereignis = ereignisLesen(eingabe.rohkoerper)
  if (!ereignis) return { ok: false, grund: 'EREIGNIS', berechtigt: false, geschrieben: false, wiederaufnahme: false }

  const objekt = ereignis.data.object
  const sperrSchluessel = (text(objekt.object) === 'subscription' ? text(objekt.id) : text(objekt.subscription)) ?? ereignis.id
  return mitSperre(sperrSchluessel, async () => verarbeitenUnterSperre(eingabe, ereignis))
}

async function verarbeitenUnterSperre(
  eingabe: {
    jetztMs: number
    anbieterStand: string
    ports: WebhookPorts
  },
  ereignis: StripeEreignis,
): Promise<WebhookAusgang> {
  const schon = eingabe.ports.ereignisse.gelesen(ereignis.id)
  if (schon) {
    return {
      ok: true,
      ausgang: 'WIEDERHOLUNG',
      berechtigt: aktuelleBerechtigung(eingabe.ports, schon.anbieterRef, eingabe.jetztMs),
      ereignis: { ausgang: schon.ausgang },
      geschrieben: false,
    }
  }

  if (ereignis.type === 'checkout.session.completed' || !BEKANNTE_ABO_EREIGNISSE.has(ereignis.type)) {
    void berechtigungAusCheckoutRueckkehr(undefined)
    const fehler = await ereignisSchreiben(eingabe.ports, { id: ereignis.id, ausgang: 'IGNORIERT', anbieterRef: null }, false)
    if (fehler) return fehler
    return { ok: true, ausgang: 'IGNORIERT', berechtigt: false, ereignis: { ausgang: 'IGNORIERT' }, geschrieben: true }
  }

  const identitaet = identitaetAusEreignis(ereignis, eingabe.ports.zuordnung)
  if ('fehler' in identitaet) return { ok: false, grund: 'ZUORDNUNG', berechtigt: false, geschrieben: false, wiederaufnahme: false }

  let rohStand: unknown
  try {
    rohStand = await eingabe.ports.anbieterStandLesen(identitaet.aboRef)
  } catch {
    return { ok: false, grund: 'EVIDENZ', berechtigt: false, geschrieben: false, wiederaufnahme: false }
  }
  const snapshot = stripeAboStandLesen(rohStand)
  if (!snapshot || !snapshotBinden(snapshot, identitaet)) {
    return { ok: false, grund: 'EVIDENZ', berechtigt: false, geschrieben: false, wiederaufnahme: false }
  }

  const uebersetzt = stripeAboUebersetzen({
    meldung: snapshot,
    konto: identitaet.konto,
    anbieterStand: eingabe.anbieterStand,
    jetztMs: eingabe.jetztMs,
  })
  if (!uebersetzt.ok) return { ok: false, grund: 'EVIDENZ', berechtigt: false, geschrieben: false, wiederaufnahme: false }

  let geschrieben = false
  try {
    const uebernahme = eingabe.ports.speicher.uebernehmen(uebersetzt.stand, eingabe.jetztMs)
    geschrieben = uebernahme !== 'VERALTET' && uebernahme !== 'UNVERAENDERT'
  } catch {
    return { ok: false, grund: 'PERSISTENZ', berechtigt: false, geschrieben: false, wiederaufnahme: false }
  }

  const fehler = await ereignisSchreiben(
    eingabe.ports,
    { id: ereignis.id, ausgang: 'VERARBEITET', anbieterRef: identitaet.aboRef },
    geschrieben,
  )
  if (fehler) return fehler

  return {
    ok: true,
    ausgang: 'VERARBEITET',
    berechtigt: aktuelleBerechtigung(eingabe.ports, identitaet.aboRef, eingabe.jetztMs),
    ereignis: { ausgang: 'VERARBEITET' },
    geschrieben,
  }
}

/** Live-Pfad: keine Anbieteranfrage, keine Speicherung. */
export function stripeWebhookEmpfangen(_eingabe: unknown): WebhookAusgang {
  void _eingabe
  void stripeAdapterZustand()
  return { ok: false, grund: 'PREPARED_DISABLED', berechtigt: false, geschrieben: false, wiederaufnahme: false }
}
