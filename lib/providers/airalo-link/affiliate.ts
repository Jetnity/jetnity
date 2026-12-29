// Dokumentierte Travelpayouts-Vorlage. Partnerkennungen, keine Zugangsdaten.
// Tests verwenden ausschliesslich synthetische Kennungen und synthetische Ziele.

import { airaloP2EinmalKodieren, airaloP2SynthetischesZielZulaessig, airaloP2ZielZulaessig } from '@/lib/trips/airalo-p2-link/ziel'

export const AIRALO_P2_TRAVELPAYOUTS_VORLAGE = Object.freeze({
  host: 'tp.media',
  pfad: '/r',
  marker: '804084',
  projectId: '599224',
  programm: '8310',
  campaignId: '541',
})

export const AIRALO_P2_SYNTHETISCHE_VORLAGE = Object.freeze({
  host: 'tp.media',
  pfad: '/r',
  marker: 'synth-marker',
  projectId: 'synth-projekt',
  programm: 'synth-programm',
  campaignId: 'synth-kampagne',
})

export type AiraloP2AffiliateVorlage = {
  host: string
  pfad: string
  marker: string
  projectId: string
  programm: string
  campaignId: string
}

export function airaloP2AffiliateHref(
  ziel: unknown,
  vorlage: AiraloP2AffiliateVorlage = AIRALO_P2_TRAVELPAYOUTS_VORLAGE,
): { ok: true; href: string } | { ok: false; href: null } {
  if (vorlage !== AIRALO_P2_TRAVELPAYOUTS_VORLAGE && vorlage !== AIRALO_P2_SYNTHETISCHE_VORLAGE) return { ok: false, href: null }
  if (typeof ziel !== 'string') return { ok: false, href: null }
  const zielOk = vorlage === AIRALO_P2_SYNTHETISCHE_VORLAGE
    ? airaloP2SynthetischesZielZulaessig(ziel)
    : airaloP2ZielZulaessig(ziel)
  if (!zielOk) return { ok: false, href: null }
  const kodiert = airaloP2EinmalKodieren(ziel)
  if (!kodiert) return { ok: false, href: null }
  const href = `https://${vorlage.host}${vorlage.pfad}?marker=${encodeURIComponent(vorlage.marker)}&trs=${encodeURIComponent(vorlage.projectId)}&p=${encodeURIComponent(vorlage.programm)}&u=${kodiert}&campaign_id=${encodeURIComponent(vorlage.campaignId)}`
  return { ok: true, href }
}

export function airaloP2DirektHref(ziel: unknown): { ok: true; href: string } | { ok: false; href: null } {
  if (typeof ziel !== 'string') return { ok: false, href: null }
  if (!airaloP2ZielZulaessig(ziel) && !airaloP2SynthetischesZielZulaessig(ziel)) return { ok: false, href: null }
  return { ok: true, href: ziel }
}
