// Test-Einwilligungszustände für den isolierten Harness.
// Der bestehende CMP-/Consent-Vertrag wird weder gelesen noch erweitert.

export const AIRALO_P1_EINWILLIGUNGEN = ['erteilt', 'fehlend', 'verweigert', 'unbekannt', 'widerrufen'] as const
export type AiraloP1Einwilligung = (typeof AIRALO_P1_EINWILLIGUNGEN)[number]

export function airaloP1EinwilligungLesen(wert: unknown): AiraloP1Einwilligung {
  return (AIRALO_P1_EINWILLIGUNGEN as readonly string[]).includes(wert as string)
    ? (wert as AiraloP1Einwilligung)
    : 'unbekannt'
}

export function airaloP1EinwilligungErlaubt(wert: unknown): boolean {
  return airaloP1EinwilligungLesen(wert) === 'erteilt'
}
