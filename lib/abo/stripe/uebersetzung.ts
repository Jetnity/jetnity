// lib/abo/stripe/uebersetzung.ts
//
// Übersetzt einen gelesenen Stripe-Abonnementstand in den kanonischen Abo-Vertrag.
// Unbekanntes, Unvollständiges und Pausiertes bleibt fail-closed.

import { aboStandSchema, type AboStand } from '../abo-stand'

export const STRIPE_ANBIETER = 'stripe'

export type StripeAboStand = {
  id: string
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

function zeitpunkt(unixSekunden: number): string | null {
  if (!Number.isInteger(unixSekunden) || unixSekunden <= 0) return null
  const iso = new Date(unixSekunden * 1000).toISOString()
  return Number.isFinite(Date.parse(iso)) ? iso : null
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
  meldung: StripeAboStand
  konto: string
  anbieterStand: string
  jetztMs: number
}): Uebersetzung {
  const { meldung, konto, anbieterStand, jetztMs } = eingabe
  if (!meldung.id || meldung.id.length > 200 || !UUID.test(konto)) return { ok: false, grund: 'UNVOLLSTAENDIG' }

  const gueltigAb = zeitpunkt(meldung.currentPeriodStart)
  const gueltigBis = zeitpunkt(meldung.currentPeriodEnd)
  if (!gueltigAb || !gueltigBis || Date.parse(gueltigBis) <= Date.parse(gueltigAb)) {
    return { ok: false, grund: 'UNVOLLSTAENDIG' }
  }

  const periodeAbgelaufen = jetztMs >= meldung.currentPeriodEnd * 1000
  const status = stripeStatusUebersetzen(meldung, periodeAbgelaufen)
  const gelesen = aboStandSchema.safeParse({
    anbieter: STRIPE_ANBIETER,
    anbieterRef: meldung.id,
    konto,
    status,
    gueltigAb,
    gueltigBis,
    anbieterStand,
  })
  if (!gelesen.success) return { ok: false, grund: 'UNGUELTIG' }

  return { ok: true, stand: gelesen.data, berechtigt: aboBerechtigt(gelesen.data, jetztMs) }
}

/** Spiegelt die kanonische Regel: nur `aktiv` oder `gekuendigt` im Zeitraum. */
export function aboBerechtigt(stand: AboStand, jetztMs: number): boolean {
  if (stand.status !== 'aktiv' && stand.status !== 'gekuendigt') return false
  const start = Date.parse(stand.gueltigAb)
  const ende = Date.parse(stand.gueltigBis)
  return jetztMs >= start && jetztMs < ende
}

/** Eine Checkout-Rückkehrseite ist kein Nachweis. */
export function berechtigungAusCheckoutRueckkehr(_suche: string | undefined): false {
  void _suche
  return false
}
