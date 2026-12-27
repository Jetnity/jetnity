// Isolated AT-V1-S2 prepared-disabled gate.
// A fully valid scope still cannot publish, query a database or open a
// customer answer. Missing evidence is never replaced by historical fixtures.

import {
  AT_CH_PRODUCT_V2_STATUS,
  AT_CH_PRODUCT_V2_UNAVAILABLE,
  atChProductV2CustomerPublicationAllowed,
  evaluateAtChProductV2,
  type AtChProductV2Decision,
} from '../official-truth-at-ch-product-v2/contract'
import {
  parseAtV1S2RequestEnvelope,
  type AtV1S2EnvelopeReason,
} from './request-envelope'
import type { AtV1S2AdmittedScope } from './scope-input'

export const AT_V1_S2_STATUS = 'PREPARED_DISABLED' as const
export const AT_V1_S2_UNAVAILABLE = AT_CH_PRODUCT_V2_UNAVAILABLE

export type AtV1S2GateReason =
  | AtV1S2EnvelopeReason
  | AtChProductV2Decision['reason']
  | 'prepared_disabled'
  | 'research_only'

export type AtV1S2GateDecision = Readonly<{
  status: 'rejected' | 'unavailable'
  mode: typeof AT_V1_S2_STATUS
  researchOnly: true
  publicationAllowed: false
  customerAnswer: typeof AT_V1_S2_UNAVAILABLE
  scopeAdmitted: boolean
  reason: AtV1S2GateReason
  statement: null
  checkedAt: null
  validityNotice: null
  officialSources: null
  visitorPackage: null
  researchFindings: null
  databaseCalls: 0
  networkCalls: 0
  admittedScope: AtV1S2AdmittedScope | null
}>

export type AtV1S2GateRequest = Readonly<{
  rawBody: unknown
  evidence?: unknown
  now?: unknown
}>

function closed(
  status: 'rejected' | 'unavailable',
  reason: AtV1S2GateReason,
  scopeAdmitted: boolean,
  admittedScope: AtV1S2AdmittedScope | null,
): AtV1S2GateDecision {
  return Object.freeze({
    status,
    mode: AT_V1_S2_STATUS,
    researchOnly: true,
    publicationAllowed: false,
    customerAnswer: AT_V1_S2_UNAVAILABLE,
    scopeAdmitted,
    reason,
    statement: null,
    checkedAt: null,
    validityNotice: null,
    officialSources: null,
    visitorPackage: null,
    researchFindings: null,
    databaseCalls: 0,
    networkCalls: 0,
    admittedScope,
  })
}

function isGateRequest(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Fail-closed prepared-disabled evaluation. Valid input still yields no answer. */
export function evaluateAtV1S2DisabledGate(request: unknown): AtV1S2GateDecision {
  try {
    if (!isGateRequest(request)) return closed('rejected', 'invalid_transport', false, null)
    const envelope = parseAtV1S2RequestEnvelope(request.rawBody)
    if (!envelope.ok || !envelope.scope) {
      return closed('rejected', envelope.reason ?? 'invalid_transport', false, null)
    }

    if (!Object.prototype.hasOwnProperty.call(request, 'evidence')
      || request.evidence === undefined
      || request.evidence === null) {
      return closed('unavailable', 'missing_evidence', true, envelope.scope)
    }

    const v2 = evaluateAtChProductV2(request.evidence, request.now)
    if (v2.reason === 'missing_evidence'
      || v2.reason === 'expired_evidence'
      || v2.reason === 'contradictory_evidence'
      || v2.reason === 'source_identity_mismatch'
      || v2.reason === 'scope_mismatch') {
      return closed('unavailable', v2.reason, true, envelope.scope)
    }

    if (AT_CH_PRODUCT_V2_STATUS === 'RESEARCH_ONLY'
      || v2.reason === 'research_only'
      || v2.reason === 'unreleased'
      || atChProductV2CustomerPublicationAllowed() !== true) {
      return closed('unavailable', 'research_only', true, envelope.scope)
    }

    return closed('unavailable', 'prepared_disabled', true, envelope.scope)
  } catch {
    return closed('rejected', 'manipulated_runtime', false, null)
  }
}

export function atV1S2CustomerPublicationAllowed(): boolean {
  return false
}

export function atV1S2DatabaseCallCount(): 0 {
  return 0
}

export function atV1S2NetworkCallCount(): 0 {
  return 0
}
