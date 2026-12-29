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

const PERSOENLICH = [
  'email',
  'name',
  'trip',
  'user',
  'userid',
  'reise',
  'subid',
  'sub_id',
  'uid',
]

function vorlageGueltig(vorlage: AiraloP2AffiliateVorlage): boolean {
  return vorlage.host === 'tp.media'
    && vorlage.pfad === '/r'
    && vorlage.marker.trim() === vorlage.marker
    && vorlage.projectId.trim() === vorlage.projectId
    && vorlage.programm.trim() === vorlage.programm
    && vorlage.campaignId.trim() === vorlage.campaignId
    && vorlage.marker !== ''
    && vorlage.projectId !== ''
    && vorlage.programm !== ''
    && vorlage.campaignId !== ''
}

export function airaloP2AffiliateHref(
  ziel: unknown,
  vorlage: AiraloP2AffiliateVorlage = AIRALO_P2_TRAVELPAYOUTS_VORLAGE,
): { ok: true; href: string } | { ok: false; href: null } {
  if (!vorlageGueltig(vorlage)) return { ok: false, href: null }
  if (typeof ziel !== 'string') return { ok: false, href: null }
  const zielOk = vorlage === AIRALO_P2_SYNTHETISCHE_VORLAGE || vorlage.marker.startsWith('synth-')
    ? airaloP2SynthetischesZielZulaessig(ziel)
    : airaloP2ZielZulaessig(ziel)
  if (!zielOk) return { ok: false, href: null }
  const kodiert = airaloP2EinmalKodieren(ziel)
  if (!kodiert) return { ok: false, href: null }
  const href = `https://${vorlage.host}${vorlage.pfad}?marker=${encodeURIComponent(vorlage.marker)}&trs=${encodeURIComponent(vorlage.projectId)}&p=${encodeURIComponent(vorlage.programm)}&u=${kodiert}&campaign_id=${encodeURIComponent(vorlage.campaignId)}`
  const url = new URL(href)
  for (const schluessel of url.searchParams.keys()) {
    if (PERSOENLICH.includes(schluessel.toLowerCase())) return { ok: false, href: null }
  }
  if ([...url.searchParams.keys()].sort().join(',') !== 'campaign_id,marker,p,trs,u') {
    return { ok: false, href: null }
  }
  return { ok: true, href }
}

export function airaloP2DirektHref(ziel: unknown): { ok: true; href: string } | { ok: false; href: null } {
  if (typeof ziel !== 'string') return { ok: false, href: null }
  if (!airaloP2ZielZulaessig(ziel) && !airaloP2SynthetischesZielZulaessig(ziel)) return { ok: false, href: null }
  return { ok: true, href: ziel }
}
