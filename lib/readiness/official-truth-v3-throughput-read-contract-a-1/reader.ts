import 'server-only'
import {
  LAUNCH_SLOTS,
  THROUGHPUT_READ_CONTRACT_SCHEMA,
} from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/contract'

export const VISITOR_UNAVAILABLE_ANSWER = 'derzeit nicht verfügbar' as const

export type ThroughputVisitorSlot = Readonly<{
  id: string
  careId: string
  tier: 'core' | 'optional'
  state: 'off'
  answer: typeof VISITOR_UNAVAILABLE_ANSWER
}>

export type ThroughputVisitorContract = Readonly<{
  schema: typeof THROUGHPUT_READ_CONTRACT_SCHEMA
  visitorEnabled: false
  publicationAllowed: false
  qualifiedFact: false
  researchStatusIsNotAFact: true
  answer: typeof VISITOR_UNAVAILABLE_ANSWER
  disclaimer: string
  slots: readonly ThroughputVisitorSlot[]
}>

/** Prepared reader for a later Draft B. It is not mounted on /einreise.
 * A complete binding still renders unavailable until a separate G1–G5 gate.
 */
export function readThroughputVisitorContract(input?: unknown): ThroughputVisitorContract {
  void input
  return Object.freeze({
    schema: THROUGHPUT_READ_CONTRACT_SCHEMA,
    visitorEnabled: false,
    publicationAllowed: false,
    qualifiedFact: false,
    researchStatusIsNotAFact: true,
    answer: VISITOR_UNAVAILABLE_ANSWER,
    disclaimer: 'Ohne geprüfte Originalbytes, Scope, Methode und Freigabe ist keine Einreiseaussage verfügbar.',
    slots: Object.freeze(LAUNCH_SLOTS.map(slot => Object.freeze({
      id: slot.id,
      careId: slot.careId,
      tier: slot.id.startsWith('K') ? 'core' as const : 'optional' as const,
      state: 'off' as const,
      answer: VISITOR_UNAVAILABLE_ANSWER,
    }))),
  })
}

export function visitorContractStaysOff(input: unknown): boolean {
  const reading = readThroughputVisitorContract(input)
  return reading.visitorEnabled === false
    && reading.qualifiedFact === false
    && reading.publicationAllowed === false
    && reading.answer === VISITOR_UNAVAILABLE_ANSWER
    && reading.slots.length === 10
    && reading.slots.every(slot => slot.state === 'off')
}
