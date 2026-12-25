// lib/abo/stripe/uebersetzung.ts
//
// Übersetzt einen gelesenen Stripe-Abonnementstand in den kanonischen Abo-Vertrag.
// Externe Werte werden zur Laufzeit geprüft. Unbekanntes bleibt fail-closed.

import { aboStandSchema, type AboStand } from '../abo-stand'

export const STRIPE_ANBIETER = 'stripe'

export type StripeAboStand = {
  id: string
  customer: string | null
  status: string
  cancelAtPeriodEnd: boolean
  pauseCollection: boolean
  currentPeriodStart: number
  currentPeriodEnd: number
}

export type Uebersetzung =
  | { ok: true; stand: AboStand; berechtigt: boolean }
  | { ok: false; grund: 'UNVOLLSTAENDIG' | 'UNGUELTIG' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MAX_UNIX = 4_102_444_800 // 2100-01-01T00:00:00Z
const MAX_PERIODE_SEKUNDEN = 5 * 366 * 24 * 60 * 60

function text(wert: unknown): string | null {
  return typeof wert === 'string' && wert.length > 0 && wert.length <= 200 ? wert : null
}

function unix(wert: unknown): number | null {
  return typeof wert === 'number' && Number.isInteger(wert) && wert > 0 && wert <= MAX_UNIX ? wert : null
}

function zeitpunkt(unixSekunden: number): string | null {
  const iso = new Date(unixSekunden * 1000).toISOString()
  return Number.isFinite(Date.parse(iso)) ? iso : null
}

function pauseLesen(wert: unknown): boolean | null {
  if (wert === null || wert === false) return false
  if (wert === true) return true
  if (typeof wert === 'object' && !Array.isArray(wert)) return true
  return null
}

function eindeutigesFeld(roh: Record<string, unknown>, camel: string, snake: string): unknown {
  const hatCamel = Object.prototype.hasOwnProperty.call(roh, camel)
  const hatSnake = Object.prototype.hasOwnProperty.call(roh, snake)
  if (hatCamel && hatSnake) return undefined
  if (hatCamel) return roh[camel]
  if (hatSnake) return roh[snake]
  return undefined
}

/** Liest einen externen Anbieterstand. Ungültiges ergibt `null`, nie einen Teilstand. */
export function stripeAboStandLesen(wert: unknown): StripeAboStand | null {
  if (!wert || typeof wert !== 'object' || Array.isArray(wert)) return null
  const roh = wert as Record<string, unknown>
  const id = text(roh.id)
  const status = text(roh.status)
  const customer = text(roh.customer)
  if (!id || !status || !customer) return null

  const cancelRoh = eindeutigesFeld(roh, 'cancelAtPeriodEnd', 'cancel_at_period_end')
  if (typeof cancelRoh !== 'boolean') return null
  const pauseRoh = eindeutigesFeld(roh, 'pauseCollection', 'pause_collection')
  if (pauseRoh === undefined) return null
  const pause = pauseLesen(pauseRoh)
  if (pause === null) return null

  const start = unix(eindeutigesFeld(roh, 'currentPeriodStart', 'current_period_start'))
  const ende = unix(eindeutigesFeld(roh, 'currentPeriodEnd', 'current_period_end'))
  if (start === null || ende === null || ende <= start) return null
  if (ende - start > MAX_PERIODE_SEKUNDEN) return null

  return {
    id,
    customer,
    status,
    cancelAtPeriodEnd: cancelRoh === true,
    pauseCollection: pause,
    currentPeriodStart: start,
    currentPeriodEnd: ende,
  }
}

/**
 * Vorgesehene Matrix aus docs/ABOSYSTEM_SLICE_1_2026-12-24.md, hier verbindlich
 * für den vorbereiteten Adapter. `trialing` und `paused` bleiben `unklar`.
 */
export function stripeStatusUebersetzen(meldung: Pick<StripeAboStand, 'status' | 'cancelAtPeriodEnd' | 'pauseCollection'>, periodeAbgelaufen: boolean): AboStand['status'] {
  if (periodeAbgelaufen) return 'beendet'
  if (meldung.pauseCollection || meldung.status === 'paused' || meldung.status === 'trialing') return 'unklar'
  if (meldung.status === 'active') return meldung.cancelAtPeriodEnd ? 'gekuendigt' : 'aktiv'
  if (meldung.status === 'past_due' || meldung.status === 'unpaid' || meldung.status === 'incomplete') return 'zahlung_offen'
  if (meldung.status === 'canceled' || meldung.status === 'incomplete_expired') return 'beendet'
  return 'unklar'
}

export function stripeAboUebersetzen(eingabe: {
  meldung: unknown
  konto: string
  anbieterStand: string
  jetztMs: number
}): Uebersetzung {
  if (!Number.isFinite(eingabe.jetztMs) || eingabe.jetztMs <= 0) return { ok: false, grund: 'UNGUELTIG' }
  if (!UUID.test(eingabe.konto)) return { ok: false, grund: 'UNVOLLSTAENDIG' }
  if (!Number.isFinite(Date.parse(eingabe.anbieterStand))) return { ok: false, grund: 'UNGUELTIG' }

  const meldung = stripeAboStandLesen(eingabe.meldung)
  if (!meldung) return { ok: false, grund: 'UNVOLLSTAENDIG' }

  const gueltigAb = zeitpunkt(meldung.currentPeriodStart)
  const gueltigBis = zeitpunkt(meldung.currentPeriodEnd)
  if (!gueltigAb || !gueltigBis) return { ok: false, grund: 'UNVOLLSTAENDIG' }

  const periodeAbgelaufen = eingabe.jetztMs >= meldung.currentPeriodEnd * 1000
  const status = stripeStatusUebersetzen(meldung, periodeAbgelaufen)
  const gelesen = aboStandSchema.safeParse({
    anbieter: STRIPE_ANBIETER,
    anbieterRef: meldung.id,
    konto: eingabe.konto,
    status,
    gueltigAb,
    gueltigBis,
    anbieterStand: eingabe.anbieterStand,
  })
  if (!gelesen.success) return { ok: false, grund: 'UNGUELTIG' }

  return { ok: true, stand: gelesen.data, berechtigt: aboBerechtigt(gelesen.data, eingabe.jetztMs) }
}

/** Spiegelt die kanonische Regel: nur `aktiv` oder `gekuendigt` im Zeitraum. */
export function aboBerechtigt(stand: AboStand, jetztMs: number): boolean {
  if (stand.status !== 'aktiv' && stand.status !== 'gekuendigt') return false
  const start = Date.parse(stand.gueltigAb)
  const ende = Date.parse(stand.gueltigBis)
  return Number.isFinite(jetztMs) && jetztMs >= start && jetztMs < ende
}

/** Eine Checkout-Rückkehrseite ist kein Nachweis. */
export function berechtigungAusCheckoutRueckkehr(_suche: string | undefined): false {
  void _suche
  return false
}
