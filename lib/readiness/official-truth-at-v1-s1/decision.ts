// Deterministic RESEARCH_ONLY decision for AT-V1-S1.
// Reuses the unchanged V2 check core, source pins and visitor package.
// No language model participates. Publication stays closed.

import {
  AT_CH_PRODUCT_V2_CHECKED_AT,
  AT_CH_PRODUCT_V2_CURRENT_SOURCES,
  AT_CH_PRODUCT_V2_MAX_AGE_MS,
  AT_CH_PRODUCT_V2_UNAVAILABLE,
  AT_CH_PRODUCT_V2_VALIDITY_NOTICE,
  AT_CH_PRODUCT_V2_VISITOR_PACKAGE,
  boundAtChProductV2Evidence,
  evaluateAtChProductV2,
  type AtChProductV2Decision,
} from '../official-truth-at-ch-product-v2/contract'
import { evaluateAtV1S1Scope, type AtV1S1ScopeReason } from './scope'

export const AT_V1_S1_STATUS = 'RESEARCH_ONLY' as const
export const AT_V1_S1_TEST_NOW = '2026-12-23T16:20:00.000Z' as const
export const AT_V1_S1_TEST_DATA_MARK = 'TESTDATEN / kontrollierte Testzeit' as const

export const AT_V1_S1_UNAVAILABLE = AT_CH_PRODUCT_V2_UNAVAILABLE

export type AtV1S1ResearchReason =
  | AtV1S1ScopeReason
  | AtChProductV2Decision['reason']
  | 'research_visa_not_required'

export type AtV1S1ResearchDecision = Readonly<{
  status: 'unavailable' | 'research_visa_not_required'
  researchOnly: true
  publicationAllowed: false
  customerAnswer: typeof AT_V1_S1_UNAVAILABLE
  reason: AtV1S1ResearchReason
  statement: typeof AT_CH_PRODUCT_V2_VISITOR_PACKAGE.statement | null
  checkedAt: typeof AT_CH_PRODUCT_V2_CHECKED_AT | null
  validityNotice: typeof AT_CH_PRODUCT_V2_VALIDITY_NOTICE | null
  officialSources: typeof AT_CH_PRODUCT_V2_VISITOR_PACKAGE.officialSources | null
  v2Reason: AtChProductV2Decision['reason'] | null
}>

function closed(
  reason: AtV1S1ResearchReason,
  v2Reason: AtChProductV2Decision['reason'] | null,
): AtV1S1ResearchDecision {
  return Object.freeze({
    status: 'unavailable',
    researchOnly: true,
    publicationAllowed: false,
    customerAnswer: AT_V1_S1_UNAVAILABLE,
    reason,
    statement: null,
    checkedAt: null,
    validityNotice: null,
    officialSources: null,
    v2Reason,
  })
}

function researchOpen(
  v2Reason: AtChProductV2Decision['reason'],
): AtV1S1ResearchDecision {
  return Object.freeze({
    status: 'research_visa_not_required',
    researchOnly: true,
    publicationAllowed: false,
    customerAnswer: AT_V1_S1_UNAVAILABLE,
    reason: 'research_visa_not_required',
    statement: AT_CH_PRODUCT_V2_VISITOR_PACKAGE.statement,
    checkedAt: AT_CH_PRODUCT_V2_CHECKED_AT,
    validityNotice: AT_CH_PRODUCT_V2_VALIDITY_NOTICE,
    officialSources: AT_CH_PRODUCT_V2_VISITOR_PACKAGE.officialSources,
    v2Reason,
  })
}

export function boundAtV1S1Evidence(
  overrides: Parameters<typeof boundAtChProductV2Evidence>[0] = {},
) {
  return boundAtChProductV2Evidence(overrides)
}

/** Fail-closed research decision. Complete fresh evidence still cannot publish. */
export function evaluateAtV1S1Research(
  scope: unknown,
  evidence: unknown,
  now: unknown,
): AtV1S1ResearchDecision {
  try {
    const admitted = evaluateAtV1S1Scope(scope)
    if (!admitted.ok) return closed(admitted.reason ?? 'missing_or_unconfirmed', null)

    const bound = evidence === undefined ? boundAtV1S1Evidence() : evidence
    const v2 = evaluateAtChProductV2(bound, now)
    if (v2.reason === 'unreleased' || v2.reason === 'research_only') {
      if (!v2.visitorPackage || !v2.researchFindings || !v2.checkedAt || !v2.validityNotice) {
        return closed('missing_evidence', v2.reason)
      }
      if (v2.checkedAt !== AT_CH_PRODUCT_V2_CHECKED_AT
        || v2.validityNotice !== AT_CH_PRODUCT_V2_VALIDITY_NOTICE
        || v2.visitorPackage !== AT_CH_PRODUCT_V2_VISITOR_PACKAGE) {
        return closed('contradictory_evidence', v2.reason)
      }
      return researchOpen(v2.reason)
    }
    return closed(v2.reason, v2.reason)
  } catch {
    return closed('manipulated_runtime', null)
  }
}

export function atV1S1CustomerPublicationAllowed(): boolean {
  return false
}

export const AT_V1_S1_REUSED_LIMITS = Object.freeze({
  v2MaxAgeMs: AT_CH_PRODUCT_V2_MAX_AGE_MS,
  v2Sources: AT_CH_PRODUCT_V2_CURRENT_SOURCES,
  v4MaxAgeSeconds: 3600,
})
