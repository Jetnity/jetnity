// Synthetischer Einwilligungsvertrag für den isolierten Harness.
// CONSENT-P1, PrivacyBee und die Datenschutzseite bleiben unverändert.

export const AIRALO_P2_EINWILLIGUNGEN = ['erteilt', 'fehlend', 'verweigert', 'unbekannt', 'widerrufen'] as const
export type AiraloP2Einwilligung = (typeof AIRALO_P2_EINWILLIGUNGEN)[number]

export function airaloP2EinwilligungLesen(wert: unknown): AiraloP2Einwilligung {
  return (AIRALO_P2_EINWILLIGUNGEN as readonly string[]).includes(wert as string)
    ? (wert as AiraloP2Einwilligung)
    : 'unbekannt'
}

export function airaloP2EinwilligungErlaubt(wert: unknown): boolean {
  return airaloP2EinwilligungLesen(wert) === 'erteilt'
}
