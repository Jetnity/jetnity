// Live-Pfad der serverseitigen Integration. Schreibt nichts, fragt nichts,
// öffnet keine Route und legt keine Geheimnisse offen.

import {
  stripeIntegrationAktiv,
  stripeIntegrationZustand,
} from './zustand'

export type StripeIntegrationLiveAusgang = {
  ok: false
  grund: 'PREPARED_DISABLED'
  zustand: 'PREPARED_DISABLED'
  geschrieben: false
  aboGueltig: false
  produktberechtigt: false
  angefragt: false
}

function gesperrt(): StripeIntegrationLiveAusgang {
  return Object.freeze({
    ok: false,
    grund: 'PREPARED_DISABLED',
    zustand: 'PREPARED_DISABLED',
    geschrieben: false,
    aboGueltig: false,
    produktberechtigt: false,
    angefragt: false,
  })
}

export function stripeIntegrationEmpfangen(_eingabe: unknown): StripeIntegrationLiveAusgang {
  void _eingabe
  void stripeIntegrationAktiv()
  void stripeIntegrationZustand()
  return gesperrt()
}

export function stripeIntegrationIdentitaetBinden(_eingabe: unknown): StripeIntegrationLiveAusgang {
  void _eingabe
  void stripeIntegrationAktiv()
  void stripeIntegrationZustand()
  return gesperrt()
}

export function stripeIntegrationEreignisLesen(_eingabe: unknown): StripeIntegrationLiveAusgang {
  void _eingabe
  return gesperrt()
}
