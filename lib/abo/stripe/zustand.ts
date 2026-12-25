// lib/abo/stripe/zustand.ts
//
// Der Stripe-Adapter bleibt in diesem Slice PREPARED_DISABLED. Vorhandene
// Umgebungsvariablen, auch Stripe-Schlüssel, schalten ihn nicht ein.

export const STRIPE_ADAPTER_ZUSTAND = 'PREPARED_DISABLED' as const

export type StripeAdapterZustand = typeof STRIPE_ADAPTER_ZUSTAND

/** Liest keine ENV. Ein späterer Schalter wäre eine eigene Freigabe. */
export function stripeAdapterZustand(_umgebung: Record<string, string | undefined> = {}): StripeAdapterZustand {
  void _umgebung
  return STRIPE_ADAPTER_ZUSTAND
}

export function stripeAdapterAktiv(_umgebung: Record<string, string | undefined> = {}): false {
  void _umgebung
  return false
}
