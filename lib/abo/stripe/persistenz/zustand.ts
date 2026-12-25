// Dauerhafte Stripe-Ereignisverarbeitung bleibt PREPARED_DISABLED.
// Kein Produktpfad, keine ENV-Aktivierung, kein Netz, keine Datenbank.

export const STRIPE_EREIGNIS_PERSISTENZ_ZUSTAND = 'PREPARED_DISABLED' as const

export type StripeEreignisPersistenzZustand = typeof STRIPE_EREIGNIS_PERSISTENZ_ZUSTAND

export function stripeEreignisPersistenzZustand(
  _umgebung: Record<string, string | undefined> = {},
): StripeEreignisPersistenzZustand {
  void _umgebung
  return STRIPE_EREIGNIS_PERSISTENZ_ZUSTAND
}

export function stripeEreignisPersistenzAktiv(_umgebung: Record<string, string | undefined> = {}): false {
  void _umgebung
  return false
}
