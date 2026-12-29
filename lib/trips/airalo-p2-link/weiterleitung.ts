// Weiterleitung erst nach ausdrücklicher Nutzeraktion.
// Affiliate nur bei belegter gültiger Marketing-Einwilligung. Produktpfad bleibt geschlossen.

import { airaloP2AffiliateHref, airaloP2DirektHref, AIRALO_P2_SYNTHETISCHE_VORLAGE } from '@/lib/providers/airalo-link/affiliate'
import { airaloP2EinwilligungErlaubt, airaloP2EinwilligungLesen } from '@/lib/trips/airalo-p2-link/einwilligung'
import { airaloP2LinkProduktSichtbar } from '@/lib/trips/airalo-p2-link/zustand'
import { airaloP2SynthetischesZielZulaessig, airaloP2ZielZulaessig } from '@/lib/trips/airalo-p2-link/ziel'

export type AiraloP2LinkArt = 'affiliate' | 'direkt'

export type AiraloP2Weiterleitungsversuch = {
  ziel: unknown
  einwilligung: unknown
  aktion: unknown
  harness: unknown
  art: unknown
  aktuelleEinwilligung?: unknown
}

export type AiraloP2Weiterleitungsentscheid =
  | { weiter: true; href: string; rel: string; referrerPolicy: 'no-referrer'; art: AiraloP2LinkArt }
  | { weiter: false; grund: 'PRODUKT' | 'AKTION' | 'EINWILLIGUNG' | 'ZIEL' | 'ART' }

export function airaloP2WeiterleitungEntscheiden(versuch: AiraloP2Weiterleitungsversuch): AiraloP2Weiterleitungsentscheid {
  if (versuch.harness !== true || airaloP2LinkProduktSichtbar()) {
    return { weiter: false, grund: 'PRODUKT' }
  }
  if (versuch.aktion !== 'nutzer') return { weiter: false, grund: 'AKTION' }
  if (versuch.art !== 'affiliate' && versuch.art !== 'direkt') return { weiter: false, grund: 'ART' }

  const aktuell = versuch.aktuelleEinwilligung === undefined
    ? versuch.einwilligung
    : versuch.aktuelleEinwilligung
  if (versuch.art === 'affiliate' && !airaloP2EinwilligungErlaubt(aktuell)) {
    return { weiter: false, grund: 'EINWILLIGUNG' }
  }
  if (versuch.art === 'affiliate' && airaloP2EinwilligungLesen(versuch.einwilligung) !== 'erteilt') {
    return { weiter: false, grund: 'EINWILLIGUNG' }
  }

  if (versuch.art === 'direkt') {
    const direkt = airaloP2DirektHref(versuch.ziel)
    if (!direkt.ok) return { weiter: false, grund: 'ZIEL' }
    return {
      weiter: true,
      href: direkt.href,
      rel: 'noopener noreferrer',
      referrerPolicy: 'no-referrer',
      art: 'direkt',
    }
  }

  const zielOk = airaloP2SynthetischesZielZulaessig(versuch.ziel) || airaloP2ZielZulaessig(versuch.ziel)
  if (!zielOk) return { weiter: false, grund: 'ZIEL' }
  const affiliate = airaloP2SynthetischesZielZulaessig(versuch.ziel)
    ? airaloP2AffiliateHref(versuch.ziel, AIRALO_P2_SYNTHETISCHE_VORLAGE)
    : airaloP2AffiliateHref(versuch.ziel)
  if (!affiliate.ok) return { weiter: false, grund: 'ZIEL' }
  return {
    weiter: true,
    href: affiliate.href,
    rel: 'noopener noreferrer sponsored',
    referrerPolicy: 'no-referrer',
    art: 'affiliate',
  }
}
