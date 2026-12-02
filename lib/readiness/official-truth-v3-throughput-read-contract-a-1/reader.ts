import 'server-only'
import { LAUNCH_SLOTS, THROUGHPUT_READ_CONTRACT_SCHEMA } from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/contract'

export const VISITOR_UNAVAILABLE_ANSWER = 'derzeit nicht verfügbar' as const

const OFFICIAL_HOSTS = Object.freeze([
  'bmi.gv.at', 'bmeia.gv.at', 'sozialministerium.gv.at', 'oesterreich.gv.at', 'ris.bka.gv.at',
  'eur-lex.europa.eu',
] as const)
const REGIMES = Object.freeze({ CH: 'ch_fza_free_movement', DE: 'eu_free_movement', AT: 'own_state' } as const)

export type ResearchSlotReading = Readonly<{
  id: string
  careId: string
  tier: 'core' | 'optional'
  availability: 'available_research' | 'unavailable'
  ruleText: string | null
  missing: string | null
  sourceUrl: string | null
  retrievedAt: string | null
  supportingSourceUrl: string | null
  supportingRetrievedAt: string | null
  supportingRuleText: string | null
  regime: 'ch_fza_free_movement' | 'eu_free_movement' | 'own_state' | null
  qualifiedFact: false
}>

export type ResearchReading = Readonly<{
  schema: typeof THROUGHPUT_READ_CONTRACT_SCHEMA
  destination: 'AT'
  passport: 'CH' | 'DE' | 'AT'
  reviewedAt: string | null
  visitorEnabled: false
  publicationAllowed: false
  qualifiedFact: false
  productiveAnswer: typeof VISITOR_UNAVAILABLE_ANSWER
  fullProfile: number
  partialCore: number
  slots: readonly ResearchSlotReading[]
}>

export type ThroughputVisitorContract = Readonly<{
  schema: typeof THROUGHPUT_READ_CONTRACT_SCHEMA
  accepted: boolean
  reason: string
  visitorEnabled: false
  publicationAllowed: false
  qualifiedFact: false
  productiveAnswer: typeof VISITOR_UNAVAILABLE_ANSWER
  researchSlots: readonly ResearchSlotReading[]
}>

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}

export function parseResearchReading(input: unknown): ResearchReading | null {
  const value = record(input)
  if (!value) return null
  if (value.schema !== THROUGHPUT_READ_CONTRACT_SCHEMA) return null
  if (value.visitorEnabled !== false || value.publicationAllowed !== false || value.qualifiedFact !== false) return null
  if (value.productiveAnswer !== VISITOR_UNAVAILABLE_ANSWER) return null
  if (value.destination !== 'AT') return null
  if (value.passport !== 'CH' && value.passport !== 'DE' && value.passport !== 'AT') return null
  const passport = value.passport
  if (value.reviewedAt !== null && (typeof value.reviewedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(value.reviewedAt))) return null
  if (!Array.isArray(value.slots) || value.slots.length !== LAUNCH_SLOTS.length) return null
  if (typeof value.fullProfile !== 'number' || typeof value.partialCore !== 'number') return null
  const slots: ResearchSlotReading[] = []
  for (const [index, slot] of value.slots.entries()) {
    const row = record(slot)
    const expected = LAUNCH_SLOTS[index]
    if (!row || !expected || row.id !== expected.id || row.careId !== expected.careId) return null
    if (row.qualifiedFact !== false) return null
    if (row.availability !== 'available_research' && row.availability !== 'unavailable') return null
    if (!('retrievedAt' in row) || !('regime' in row) || !('sourceUrl' in row)
      || !('supportingSourceUrl' in row) || !('supportingRetrievedAt' in row)) return null
    const sourceUrl = row.sourceUrl === null ? null : typeof row.sourceUrl === 'string' && officialSource(row.sourceUrl) ? row.sourceUrl : undefined
    if (sourceUrl === undefined) return null
    const supportingSourceUrl = row.supportingSourceUrl === null ? null : typeof row.supportingSourceUrl === 'string' && officialSource(row.supportingSourceUrl) ? row.supportingSourceUrl : undefined
    if (supportingSourceUrl === undefined) return null
    const retrievedAt = row.retrievedAt === null ? null : typeof row.retrievedAt === 'string' && row.retrievedAt.includes('T') ? row.retrievedAt : undefined
    if (retrievedAt === undefined) return null
    const supportingRetrievedAt = row.supportingRetrievedAt === null ? null : typeof row.supportingRetrievedAt === 'string' && row.supportingRetrievedAt.includes('T') ? row.supportingRetrievedAt : undefined
    if (supportingRetrievedAt === undefined) return null
    const supportingRuleText = !('supportingRuleText' in row) || row.supportingRuleText === null
      ? null
      : typeof row.supportingRuleText === 'string' && row.supportingRuleText.length >= 3
        ? row.supportingRuleText
        : undefined
    if (supportingRuleText === undefined) return null
    const expectedRegime = REGIMES[passport]
    const regime = row.regime === null ? null : row.regime === expectedRegime ? expectedRegime : undefined
    if (regime === undefined) return null
    if (row.availability === 'available_research') {
      if (typeof row.ruleText !== 'string' || row.ruleText.length < 3 || sourceUrl === null || retrievedAt === null || regime === null) return null
    } else if (row.ruleText !== null || typeof row.missing !== 'string') return null
    slots.push({
      id: expected.id,
      careId: expected.careId,
      tier: expected.id.startsWith('K') ? 'core' : 'optional',
      availability: row.availability,
      ruleText: row.availability === 'available_research' ? row.ruleText as string : null,
      missing: row.availability === 'unavailable' ? row.missing as string : null,
      sourceUrl,
      retrievedAt,
      supportingSourceUrl,
      supportingRetrievedAt,
      supportingRuleText,
      regime,
      qualifiedFact: false,
    })
  }
  const availableCore = slots.filter(slot => slot.tier === 'core' && slot.availability === 'available_research').length
  if (value.partialCore !== availableCore || value.fullProfile !== (availableCore === 6 ? 1 : 0)) return null
  return {
    schema: THROUGHPUT_READ_CONTRACT_SCHEMA,
    destination: 'AT',
    passport,
    reviewedAt: value.reviewedAt,
    visitorEnabled: false,
    publicationAllowed: false,
    qualifiedFact: false,
    productiveAnswer: VISITOR_UNAVAILABLE_ANSWER,
    fullProfile: value.fullProfile,
    partialCore: value.partialCore,
    slots,
  }
}

function officialSource(value: string): boolean {
  try {
    const host = new URL(value).hostname
    return value.startsWith('https://') && OFFICIAL_HOSTS.some(allowed => host === allowed || host.endsWith('.' + allowed))
  } catch {
    return false
  }
}

/** Productive answer stays unavailable. Research text is shown only when the
 * SQL adapter supplied a bound reading. Arbitrary input is refused. */
export function readThroughputVisitorContract(input: unknown): ThroughputVisitorContract {
  const reading = parseResearchReading(input)
  if (!reading) {
    return {
      schema: THROUGHPUT_READ_CONTRACT_SCHEMA,
      accepted: false,
      reason: 'input_not_a_research_reading',
      visitorEnabled: false,
      publicationAllowed: false,
      qualifiedFact: false,
      productiveAnswer: VISITOR_UNAVAILABLE_ANSWER,
      researchSlots: [],
    }
  }
  return {
    schema: THROUGHPUT_READ_CONTRACT_SCHEMA,
    accepted: true,
    reason: 'research_reading_productive_off',
    visitorEnabled: false,
    publicationAllowed: false,
    qualifiedFact: false,
    productiveAnswer: VISITOR_UNAVAILABLE_ANSWER,
    researchSlots: reading.slots,
  }
}

export function visitorContractStaysOff(input: unknown): boolean {
  const reading = readThroughputVisitorContract(input)
  return reading.visitorEnabled === false
    && reading.qualifiedFact === false
    && reading.publicationAllowed === false
    && reading.productiveAnswer === VISITOR_UNAVAILABLE_ANSWER
}
