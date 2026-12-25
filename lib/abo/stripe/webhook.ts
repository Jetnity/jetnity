// lib/abo/stripe/webhook.ts
//
// Herkunft, Ereignisidentität und idempotente Verarbeitung. Keine öffentliche
// Route. Der Live-Adapter ruft das hier nicht auf, solange PREPARED_DISABLED gilt.

import { createHmac, timingSafeEqual } from 'node:crypto'

import { PersistenzFehler, type Ereignisbuch, type KanonischerSpeicher, type Kontozuordnung } from './speicher'
import { STRIPE_ANBIETER, berechtigungAusCheckoutRueckkehr, stripeAboUebersetzen, type StripeAboStand } from './uebersetzung'
import { stripeAdapterZustand } from './zustand'

const TOLERANZ_MS = 5 * 60 * 1000
const BEKANNTE_ABO_EREIGNISSE = new Set([
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
])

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
    if (!gelesen.data || typeof gelesen.data !== 'object' || !gelesen.data.object || typeof gelesen.data.object !== 'object') return null
    return gelesen as StripeEreignis
  } catch {
    return null
  }
}

function text(wert: unknown): string | null {
  return typeof wert === 'string' && wert.length > 0 ? wert : null
}

export type AnbieterStandLesen = (anbieterRef: string) => Promise<StripeAboStand | null>

export type WebhookPorts = {
  speicher: KanonischerSpeicher
  ereignisse: Ereignisbuch
  zuordnung: Kontozuordnung
  anbieterStandLesen: AnbieterStandLesen
}

export type WebhookAusgang =
  | { ok: true; ausgang: 'VERARBEITET' | 'IGNORIERT' | 'WIEDERHOLUNG'; berechtigt: boolean; geschrieben: boolean }
  | { ok: false; grund: 'PREPARED_DISABLED' | 'HERKUNFT' | 'EREIGNIS' | 'EVIDENZ' | 'ZUORDNUNG' | 'PERSISTENZ'; berechtigt: false; geschrieben: false }

function kontoAusEreignis(ereignis: StripeEreignis, zuordnung: Kontozuordnung): { konto: string; aboRef: string } | null {
  const objekt = ereignis.data.object
  const aboRef = text(objekt.subscription) ?? (typeof objekt.id === 'string' && String(objekt.object) === 'subscription' ? objekt.id : null) ?? text(objekt.id)
  const kunde = text(objekt.customer)
  if (!aboRef) return null
  const konto = zuordnung.kontoFuerAbo(aboRef) ?? (kunde ? zuordnung.kontoFuerKunde(kunde) : null)
  if (!konto) return null
  return { konto, aboRef }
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
  if (!herkunft.ok) return { ok: false, grund: 'HERKUNFT', berechtigt: false, geschrieben: false }

  const ereignis = ereignisLesen(eingabe.rohkoerper)
  if (!ereignis) return { ok: false, grund: 'EREIGNIS', berechtigt: false, geschrieben: false }

  const schon = eingabe.ports.ereignisse.gelesen(ereignis.id)
  if (schon) return { ok: true, ausgang: 'WIEDERHOLUNG', berechtigt: schon.berechtigt, geschrieben: false }

  if (ereignis.type === 'checkout.session.completed') {
    // Die Rückkehr vom Checkout und dieses Ereignis allein sind kein Nachweis.
    void berechtigungAusCheckoutRueckkehr(undefined)
    try {
      eingabe.ports.ereignisse.schreiben({ id: ereignis.id, ausgang: 'IGNORIERT', berechtigt: false })
    } catch {
      return { ok: false, grund: 'PERSISTENZ', berechtigt: false, geschrieben: false }
    }
    return { ok: true, ausgang: 'IGNORIERT', berechtigt: false, geschrieben: true }
  }

  if (!BEKANNTE_ABO_EREIGNISSE.has(ereignis.type)) {
    try {
      eingabe.ports.ereignisse.schreiben({ id: ereignis.id, ausgang: 'IGNORIERT', berechtigt: false })
    } catch {
      return { ok: false, grund: 'PERSISTENZ', berechtigt: false, geschrieben: false }
    }
    return { ok: true, ausgang: 'IGNORIERT', berechtigt: false, geschrieben: true }
  }

  const zuordnung = kontoAusEreignis(ereignis, eingabe.ports.zuordnung)
  if (!zuordnung) return { ok: false, grund: 'ZUORDNUNG', berechtigt: false, geschrieben: false }

  let snapshot: StripeAboStand | null
  try {
    snapshot = await eingabe.ports.anbieterStandLesen(zuordnung.aboRef)
  } catch {
    return { ok: false, grund: 'EVIDENZ', berechtigt: false, geschrieben: false }
  }
  if (!snapshot || snapshot.id !== zuordnung.aboRef) return { ok: false, grund: 'EVIDENZ', berechtigt: false, geschrieben: false }

  const uebersetzt = stripeAboUebersetzen({
    meldung: snapshot,
    konto: zuordnung.konto,
    anbieterStand: eingabe.anbieterStand,
    jetztMs: eingabe.jetztMs,
  })
  if (!uebersetzt.ok) return { ok: false, grund: 'EVIDENZ', berechtigt: false, geschrieben: false }

  try {
    const uebernahme = eingabe.ports.speicher.uebernehmen(uebersetzt.stand, eingabe.jetztMs)
    const aktuell = eingabe.ports.speicher.lesen(STRIPE_ANBIETER, uebersetzt.stand.anbieterRef)
    const berechtigt = aktuell ? uebersetzt.berechtigt && (aktuell.status === 'aktiv' || aktuell.status === 'gekuendigt') : false
    eingabe.ports.ereignisse.schreiben({
      id: ereignis.id,
      ausgang: 'VERARBEITET',
      berechtigt: uebernahme === 'VERALTET' ? false : berechtigt,
    })
    return { ok: true, ausgang: 'VERARBEITET', berechtigt: uebernahme === 'VERALTET' ? false : berechtigt, geschrieben: uebernahme !== 'VERALTET' && uebernahme !== 'UNVERAENDERT' }
  } catch (fehler) {
    if (fehler instanceof PersistenzFehler || fehler instanceof Error) {
      return { ok: false, grund: 'PERSISTENZ', berechtigt: false, geschrieben: false }
    }
    return { ok: false, grund: 'PERSISTENZ', berechtigt: false, geschrieben: false }
  }
}

/** Live-Pfad: keine Anbieteranfrage, keine Speicherung. */
export function stripeWebhookEmpfangen(_eingabe: unknown): WebhookAusgang {
  void _eingabe
  void stripeAdapterZustand()
  return { ok: false, grund: 'PREPARED_DISABLED', berechtigt: false, geschrieben: false }
}
