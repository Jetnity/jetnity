// Synthetische UI-Fixtures. Kein amtlicher Regeltext und keine Recherche-API.
import { LAUNCH_SLOTS, THROUGHPUT_READ_CONTRACT_SCHEMA } from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/contract'
import { VISITOR_UNAVAILABLE_ANSWER } from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/reader'

export const SYNTHETIC_SOURCE = 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html'
export const SYNTHETIC_RETRIEVED_AT = '2026-11-16T19:45:39.000Z'
export const SYNTHETIC_REVIEWED_AT = '2026-11-28T12:00:00.000Z'

const REGIMES = { CH: 'ch_fza_free_movement', DE: 'eu_free_movement', AT: 'own_state' } as const

export function syntheticQuote(passport: 'CH' | 'DE' | 'AT'): string {
  if (passport === 'CH') return 'Synthetischer Forschungsbeleg Schweiz ohne Rechtswirkung.'
  if (passport === 'DE') return 'Synthetischer Forschungsbeleg Deutschland ohne Rechtswirkung.'
  return 'Synthetischer Forschungsbeleg Eigenstaat ohne Rechtswirkung.'
}

export function syntheticReading(passport: 'CH' | 'DE' | 'AT', k1: Record<string, unknown> = {
  availability: 'available_research',
  ruleText: syntheticQuote(passport),
  missing: null,
  sourceUrl: SYNTHETIC_SOURCE,
  retrievedAt: SYNTHETIC_RETRIEVED_AT,
  regime: REGIMES[passport],
}, counts?: { fullProfile?: number, partialCore?: number }): unknown {
  const available = k1.availability === 'available_research'
  return {
    schema: THROUGHPUT_READ_CONTRACT_SCHEMA,
    destination: 'AT',
    passport,
    reviewedAt: SYNTHETIC_REVIEWED_AT,
    visitorEnabled: false,
    publicationAllowed: false,
    qualifiedFact: false,
    productiveAnswer: VISITOR_UNAVAILABLE_ANSWER,
    fullProfile: counts?.fullProfile ?? 0,
    partialCore: counts?.partialCore ?? (available ? 1 : 0),
    slots: LAUNCH_SLOTS.map((slot, index) => ({
      id: slot.id,
      careId: slot.careId,
      availability: 'unavailable',
      ruleText: null,
      missing: 'not_loaded',
      sourceUrl: null,
      retrievedAt: null,
      supportingSourceUrl: null,
      supportingRetrievedAt: null,
      supportingRuleText: null,
      regime: null,
      qualifiedFact: false,
      ...(index === 0 ? k1 : {}),
    })),
  }
}
