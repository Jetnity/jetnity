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
  if (!Number.isFinite(eingabe.jetztMs) || eingabe.jetztMs <= 0) return { ok: false, grund: 'UNGUELTIG' }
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

export type SpeicherLage =
  | {
      bekannt: true
      aboVorhanden: boolean
      ereignisGemerk: boolean
      aktuellBerechtigt: boolean
    }
  | {
      bekannt: false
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
      speicher: SpeicherLage
    }

function aktuelleBerechtigung(ports: WebhookPorts, anbieterRef: string | null, jetztMs: number): boolean {
  return anbieterRef ? ports.speicher.aktuellBerechtigt(STRIPE_ANBIETER, anbieterRef, jetztMs) : false
}

const SPEICHER_UNBEKANNT: SpeicherLage = { bekannt: false }

function speicherLage(ports: WebhookPorts, ereignisId: string, anbieterRef: string | null, jetztMs: number): SpeicherLage {
  return {
    bekannt: true,
    aboVorhanden: Boolean(anbieterRef && ports.speicher.lesen(STRIPE_ANBIETER, anbieterRef)),
    ereignisGemerk: ports.ereignisse.gelesen(ereignisId) !== null,
    aktuellBerechtigt: aktuelleBerechtigung(ports, anbieterRef, jetztMs),
  }
}

function fehlschlag(
  grund: 'PREPARED_DISABLED' | 'HERKUNFT' | 'EREIGNIS' | 'EVIDENZ' | 'ZUORDNUNG' | 'PERSISTENZ',
  geschrieben: boolean,
  wiederaufnahme: boolean,
  speicher: SpeicherLage = SPEICHER_UNBEKANNT,
): WebhookAusgang {
  return {
    ok: false,
    grund,
    berechtigt: false,
    geschrieben,
    wiederaufnahme,
    speicher,
  }
}

function eigentumBestaetigt(ports: WebhookPorts, anbieterRef: string, konto: string): boolean {
  const gespeichert = ports.speicher.lesen(STRIPE_ANBIETER, anbieterRef)
  return !gespeichert || gespeichert.konto === konto
}

function fehlschlagMitDiagnostik(
  ports: WebhookPorts,
  ereignisId: string,
  anbieterRef: string,
  konto: string,
  jetztMs: number,
  grund: 'EVIDENZ' | 'PERSISTENZ',
  geschrieben: boolean,
  wiederaufnahme: boolean,
): WebhookAusgang {
  if (!eigentumBestaetigt(ports, anbieterRef, konto)) {
    return fehlschlag(grund, geschrieben, wiederaufnahme)
  }
  return fehlschlag(grund, geschrieben, wiederaufnahme, speicherLage(ports, ereignisId, anbieterRef, jetztMs))
}

function identitaetAusEreignis(ereignis: StripeEreignis, zuordnung: Kontozuordnung): { konto: string; aboRef: string; kunde: string } | { fehler: 'ZUORDNUNG' } {
  const objekt = ereignis.data.object
  const objektArt = text(objekt.object)
  const aboRef = objektArt === 'subscription' ? text(objekt.id) : text(objekt.subscription)
  const kunde = text(objekt.customer)
  if (!aboRef || !kunde) return { fehler: 'ZUORDNUNG' }

  const kontoAbo = zuordnung.kontoFuerAbo(aboRef)
  const kontoKunde = zuordnung.kontoFuerKunde(kunde)
  const gebundenKunde = zuordnung.kundeFuerAbo(aboRef)
  if (!kontoAbo || !kontoKunde || !gebundenKunde) return { fehler: 'ZUORDNUNG' }
  if (kontoAbo !== kontoKunde || gebundenKunde !== kunde) return { fehler: 'ZUORDNUNG' }
  return { konto: kontoAbo, aboRef, kunde }
}

function snapshotBinden(snapshot: StripeAboStand, erwartet: { aboRef: string; kunde: string }): boolean {
  return snapshot.id === erwartet.aboRef && snapshot.customer === erwartet.kunde
}

async function ereignisSchreiben(
  ports: WebhookPorts,
  jetztMs: number,
  ergebnis: { id: string; ausgang: 'VERARBEITET' | 'IGNORIERT'; anbieterRef: string | null },
  geschrieben: boolean,
  konto: string | null,
): Promise<WebhookAusgang | null> {
  try {
    ports.ereignisse.schreiben(ergebnis)
    return null
  } catch {
    if (ergebnis.anbieterRef && konto) {
      return fehlschlagMitDiagnostik(ports, ergebnis.id, ergebnis.anbieterRef, konto, jetztMs, 'PERSISTENZ', geschrieben, geschrieben)
    }
    return fehlschlag('PERSISTENZ', geschrieben, geschrieben)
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
  if (!Number.isFinite(eingabe.jetztMs) || eingabe.jetztMs <= 0 || !Number.isFinite(Date.parse(eingabe.anbieterStand))) {
    return fehlschlag('EVIDENZ', false, false)
  }

  const herkunft = stripeHerkunftPruefen(eingabe)
  if (!herkunft.ok) {
    return fehlschlag('HERKUNFT', false, false)
  }

  const ereignis = ereignisLesen(eingabe.rohkoerper)
  if (!ereignis) {
    return fehlschlag('EREIGNIS', false, false)
  }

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
    if (schon.ausgang === 'VERARBEITET') {
      const identitaet = identitaetAusEreignis(ereignis, eingabe.ports.zuordnung)
      if ('fehler' in identitaet || identitaet.aboRef !== schon.anbieterRef) {
        return fehlschlag('ZUORDNUNG', false, false)
      }
      const gespeichert = eingabe.ports.speicher.lesen(STRIPE_ANBIETER, identitaet.aboRef)
      if (!gespeichert || !eigentumBestaetigt(eingabe.ports, identitaet.aboRef, identitaet.konto)) {
        return fehlschlag('ZUORDNUNG', false, false)
      }
    }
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
    const fehler = await ereignisSchreiben(eingabe.ports, eingabe.jetztMs, { id: ereignis.id, ausgang: 'IGNORIERT', anbieterRef: null }, false, null)
    if (fehler) return fehler
    return { ok: true, ausgang: 'IGNORIERT', berechtigt: false, ereignis: { ausgang: 'IGNORIERT' }, geschrieben: true }
  }

  const identitaet = identitaetAusEreignis(ereignis, eingabe.ports.zuordnung)
  if ('fehler' in identitaet) return fehlschlag('ZUORDNUNG', false, false)
  if (!eigentumBestaetigt(eingabe.ports, identitaet.aboRef, identitaet.konto)) {
    return fehlschlag('ZUORDNUNG', false, false)
  }

  let rohStand: unknown
  try {
    rohStand = await eingabe.ports.anbieterStandLesen(identitaet.aboRef)
  } catch {
    return fehlschlagMitDiagnostik(eingabe.ports, ereignis.id, identitaet.aboRef, identitaet.konto, eingabe.jetztMs, 'EVIDENZ', false, false)
  }
  const snapshot = stripeAboStandLesen(rohStand)
  if (!snapshot || !snapshotBinden(snapshot, identitaet)) {
    return fehlschlagMitDiagnostik(eingabe.ports, ereignis.id, identitaet.aboRef, identitaet.konto, eingabe.jetztMs, 'EVIDENZ', false, false)
  }

  const uebersetzt = stripeAboUebersetzen({
    meldung: snapshot,
    konto: identitaet.konto,
    anbieterStand: eingabe.anbieterStand,
    jetztMs: eingabe.jetztMs,
  })
  if (!uebersetzt.ok) return fehlschlagMitDiagnostik(eingabe.ports, ereignis.id, identitaet.aboRef, identitaet.konto, eingabe.jetztMs, 'EVIDENZ', false, false)

  let geschrieben = false
  try {
    const uebernahme = eingabe.ports.speicher.uebernehmen(uebersetzt.stand, eingabe.jetztMs)
    geschrieben = uebernahme !== 'VERALTET' && uebernahme !== 'UNVERAENDERT'
  } catch {
    return fehlschlagMitDiagnostik(eingabe.ports, ereignis.id, identitaet.aboRef, identitaet.konto, eingabe.jetztMs, 'PERSISTENZ', false, false)
  }

  const fehler = await ereignisSchreiben(
    eingabe.ports,
    eingabe.jetztMs,
    { id: ereignis.id, ausgang: 'VERARBEITET', anbieterRef: identitaet.aboRef },
    geschrieben,
    identitaet.konto,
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
  return {
    ok: false,
    grund: 'PREPARED_DISABLED',
    berechtigt: false,
    geschrieben: false,
    wiederaufnahme: false,
    speicher: { bekannt: false },
  }
}
