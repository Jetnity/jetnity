// lib/abo/stripe/checkout.ts
//
// Typisierter Vertrag für eine spätere Checkout- und Portal-Anbindung.
// Dieser Slice erzeugt keine Stripe-Session und legt keine Preise fest.

import { z } from 'zod'

import { stripeAdapterZustand } from './zustand'

export const CHECKOUT_RUECKKEHR_PFADE = ['/account', '/planen'] as const
export const PORTAL_RUECKKEHR_PFADE = ['/account'] as const

const tarifSchema = z.literal('jetnity-pro')

/** Was der Browser schicken darf. Betrag, Währung und freie URLs fehlen absichtlich. */
export const checkoutBrowserSchema = z
  .object({
    tarif: tarifSchema,
  })
  .strict()

export const portalBrowserSchema = z.object({}).strict()

export type VertrauenswuerdigeIdentitaet = {
  konto: string
}

export type ServerseitigerTarif = {
  tarif: 'jetnity-pro'
  /** Preis, Intervall, Steuer und Rabatt bleiben PO-Entscheidungen. */
  preisKennung: null
  intervall: null
  waehrung: null
  betrag: null
}

export const SERVERSEITIGER_TARIF: ServerseitigerTarif = {
  tarif: 'jetnity-pro',
  preisKennung: null,
  intervall: null,
  waehrung: null,
  betrag: null,
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type CheckoutAbsicht =
  | {
      ok: true
      konto: string
      tarif: ServerseitigerTarif
      erfolgPfad: (typeof CHECKOUT_RUECKKEHR_PFADE)[number]
      abbruchPfad: (typeof CHECKOUT_RUECKKEHR_PFADE)[number]
    }
  | { ok: false; grund: 'IDENTITAET' | 'BROWSER' | 'ZIEL' | 'PREPARED_DISABLED' }

function sichererPfad<T extends string>(wert: unknown, erlaubt: readonly T[]): wert is T {
  return typeof wert === 'string' && (erlaubt as readonly string[]).includes(wert) && wert.startsWith('/') && !wert.startsWith('//') && !wert.includes('://')
}

export function checkoutAbsichtPruefen(eingabe: {
  browser: unknown
  identitaet: VertrauenswuerdigeIdentitaet | null
  erfolgPfad?: unknown
  abbruchPfad?: unknown
}): CheckoutAbsicht {
  if (!eingabe.identitaet || !UUID.test(eingabe.identitaet.konto)) return { ok: false, grund: 'IDENTITAET' }

  const browser = checkoutBrowserSchema.safeParse(eingabe.browser)
  if (!browser.success) return { ok: false, grund: 'BROWSER' }

  const erfolgPfad = eingabe.erfolgPfad ?? '/account'
  const abbruchPfad = eingabe.abbruchPfad ?? '/planen'
  if (!sichererPfad(erfolgPfad, CHECKOUT_RUECKKEHR_PFADE) || !sichererPfad(abbruchPfad, CHECKOUT_RUECKKEHR_PFADE)) {
    return { ok: false, grund: 'ZIEL' }
  }

  return {
    ok: true,
    konto: eingabe.identitaet.konto,
    tarif: SERVERSEITIGER_TARIF,
    erfolgPfad,
    abbruchPfad,
  }
}

export function portalAbsichtPruefen(eingabe: {
  browser: unknown
  identitaet: VertrauenswuerdigeIdentitaet | null
  rueckkehrPfad?: unknown
}): { ok: true; konto: string; rueckkehrPfad: (typeof PORTAL_RUECKKEHR_PFADE)[number] } | { ok: false; grund: 'IDENTITAET' | 'BROWSER' | 'ZIEL' } {
  if (!eingabe.identitaet || !UUID.test(eingabe.identitaet.konto)) return { ok: false, grund: 'IDENTITAET' }
  if (!portalBrowserSchema.safeParse(eingabe.browser).success) return { ok: false, grund: 'BROWSER' }
  const rueckkehrPfad = eingabe.rueckkehrPfad ?? '/account'
  if (!sichererPfad(rueckkehrPfad, PORTAL_RUECKKEHR_PFADE)) return { ok: false, grund: 'ZIEL' }
  return { ok: true, konto: eingabe.identitaet.konto, rueckkehrPfad }
}

/** Live-Pfad: keine Session, kein Netz, keine Mutation. */
export function stripeCheckoutStarten(_eingabe: unknown): { ok: false; zustand: 'PREPARED_DISABLED'; session: null } {
  void _eingabe
  return { ok: false, zustand: stripeAdapterZustand(), session: null }
}

export function stripePortalStarten(_eingabe: unknown): { ok: false; zustand: 'PREPARED_DISABLED'; session: null } {
  void _eingabe
  return { ok: false, zustand: stripeAdapterZustand(), session: null }
}
