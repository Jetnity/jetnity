// Serverseitige Stripe-Integration bleibt PREPARED_DISABLED.
// Kein Produktpfad, keine ENV-Aktivierung, kein Netz, keine Datenbank.

export const STRIPE_INTEGRATION_ZUSTAND = 'PREPARED_DISABLED' as const

export type StripeIntegrationZustand = typeof STRIPE_INTEGRATION_ZUSTAND

/** Liest keine ENV. Vorhandene Stripe-Werte schalten nichts ein. */
export function stripeIntegrationZustand(
  _umgebung: Record<string, string | undefined> = {},
): StripeIntegrationZustand {
  void _umgebung
  return STRIPE_INTEGRATION_ZUSTAND
}

export function stripeIntegrationAktiv(_umgebung: Record<string, string | undefined> = {}): false {
  void _umgebung
  return false
}
