// lib/abo/stripe/adapter.ts
//
// Einziger vorgesehener Einstieg. In diesem Slice bleibt er tot für das
// Produkt: kein Import aus app/, kein Netz, keine Session, keine Mutation.

import 'server-only'

import { stripeCheckoutStarten, stripePortalStarten } from './checkout'
import { stripeWebhookEmpfangen } from './webhook'
import { stripeAdapterAktiv, stripeAdapterZustand } from './zustand'

export { stripeAdapterAktiv, stripeAdapterZustand }
export { stripeCheckoutStarten, stripePortalStarten, stripeWebhookEmpfangen }

export function stripeAnbieterAnfrage(_ziel: string): { ok: false; zustand: 'PREPARED_DISABLED'; angefragt: false } {
  void _ziel
  return { ok: false, zustand: stripeAdapterZustand(), angefragt: false }
}

export function stripeLaufzeitNachweis(umgebung: Record<string, string | undefined> = process.env): {
  zustand: 'PREPARED_DISABLED'
  aktiv: false
  envAktiviert: false
  vorhandeneStripeWerte: string[]
} {
  const vorhandeneStripeWerte = Object.keys(umgebung).filter((name) => /stripe/i.test(name)).sort()
  return {
    zustand: stripeAdapterZustand(umgebung),
    aktiv: stripeAdapterAktiv(umgebung),
    envAktiviert: false,
    vorhandeneStripeWerte,
  }
}
