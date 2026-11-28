import 'server-only'
import { LAUNCH_SLOTS, THROUGHPUT_READ_CONTRACT_SCHEMA } from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/contract'

export const VISITOR_UNAVAILABLE_ANSWER = 'derzeit nicht verfügbar' as const

export type ResearchSlotReading = Readonly<{
  id: string
  careId: string
  tier: 'core' | 'optional'
  availability: 'available_research' | 'unavailable'
  ruleText: string | null
  missing: string | null
  sourceUrl: string | null
  qualifiedFact: false
}>

export type ResearchReading = Readonly<{
  schema: typeof THROUGHPUT_READ_CONTRACT_SCHEMA
  passport: 'CH' | 'DE' | 'AT'
  visitorEnabled: false
  publicationAllowed: false
  qualifiedFact: false
  productiveAnswer: typeof VISITOR_UNAVAILABLE_ANSWER
  fullProfile: number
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
  if (value.passport !== 'CH' && value.passport !== 'DE' && value.passport !== 'AT') return null
  if (!Array.isArray(value.slots) || value.slots.length !== LAUNCH_SLOTS.length) return null
  const slots: ResearchSlotReading[] = []
  for (const [index, slot] of value.slots.entries()) {
    const row = record(slot)
    const expected = LAUNCH_SLOTS[index]
    if (!row || !expected || row.id !== expected.id || row.careId !== expected.careId) return null
    if (row.qualifiedFact !== false) return null
    if (row.availability !== 'available_research' && row.availability !== 'unavailable') return null
    if (row.availability === 'available_research') {
      if (typeof row.ruleText !== 'string' || row.ruleText.length < 3 || typeof row.sourceUrl !== 'string' || !row.sourceUrl.startsWith('https://')) return null
    } else if (row.ruleText !== null || typeof row.missing !== 'string') return null
    slots.push({
      id: expected.id,
      careId: expected.careId,
      tier: expected.id.startsWith('K') ? 'core' : 'optional',
      availability: row.availability,
      ruleText: row.availability === 'available_research' ? row.ruleText as string : null,
      missing: row.availability === 'unavailable' ? row.missing as string : null,
      sourceUrl: row.availability === 'available_research' ? row.sourceUrl as string : null,
      qualifiedFact: false,
    })
  }
  return {
    schema: THROUGHPUT_READ_CONTRACT_SCHEMA,
    passport: value.passport,
    visitorEnabled: false,
    publicationAllowed: false,
    qualifiedFact: false,
    productiveAnswer: VISITOR_UNAVAILABLE_ANSWER,
    fullProfile: typeof value.fullProfile === 'number' ? value.fullProfile : 0,
    slots,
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
