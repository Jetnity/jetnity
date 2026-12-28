// Isolated AT-V1-S1 scope. Reuses the unchanged V2 product scope values.
// Confirmations for document, purpose, stay and route are never preselected.
// Missing, divergent or manipulated input stays fail-closed.

import { AT_CH_PRODUCT_V2_SCOPE } from '../official-truth-at-ch-product-v2/contract'

export const AT_V1_S1_SCOPE = AT_CH_PRODUCT_V2_SCOPE

export const AT_V1_S1_UNCONFIRMED_SCOPE = Object.freeze({
  citizenshipCountryCodes: Object.freeze(['CH'] as const),
  destinationCountryCode: 'AT',
  documentType: '',
  documentValidity: '',
  purpose: '',
  stay: '',
  route: '',
  visaOnly: false,
  confirmations: Object.freeze({
    document: false,
    purpose: false,
    stay: false,
    route: false,
  }),
})

export type AtV1S1ScopeReason =
  | 'missing_or_unconfirmed'
  | 'citizenship_mismatch'
  | 'document_mismatch'
  | 'invalid_passport'
  | 'purpose_mismatch'
  | 'stay_mismatch'
  | 'route_mismatch'
  | 'scope_mismatch'
  | 'manipulated_runtime'

export type AtV1S1ScopeDecision = Readonly<{
  ok: boolean
  reason: AtV1S1ScopeReason | null
}>

const CONFIRMATION_KEYS = ['document', 'purpose', 'stay', 'route'] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function closed(reason: AtV1S1ScopeReason): AtV1S1ScopeDecision {
  return Object.freeze({ ok: false, reason })
}

function exactTrue(value: unknown): boolean {
  return value === true
}

function citizenshipCodes(value: unknown): readonly string[] | null {
  if (!Array.isArray(value) || value.length === 0) return null
  if (value.some(entry => typeof entry !== 'string' || entry.length === 0)) return null
  return value
}

/** Fail-closed admission for the exclusive CH→AT visa research scope. */
export function evaluateAtV1S1Scope(input: unknown): AtV1S1ScopeDecision {
  try {
    if (!isRecord(input)) return closed('missing_or_unconfirmed')
    if (!isRecord(input.confirmations)) return closed('missing_or_unconfirmed')
    for (const key of CONFIRMATION_KEYS) {
      if (!exactTrue(input.confirmations[key])) return closed('missing_or_unconfirmed')
    }
    if (typeof input.documentType !== 'string' || input.documentType.length === 0
      || typeof input.documentValidity !== 'string' || input.documentValidity.length === 0
      || typeof input.purpose !== 'string' || input.purpose.length === 0
      || typeof input.stay !== 'string' || input.stay.length === 0
      || typeof input.route !== 'string' || input.route.length === 0
      || typeof input.destinationCountryCode !== 'string' || input.destinationCountryCode.length === 0) {
      return closed('missing_or_unconfirmed')
    }
    if (input.visaOnly !== true) return closed('missing_or_unconfirmed')

    const codes = citizenshipCodes(input.citizenshipCountryCodes)
    if (!codes) return closed('missing_or_unconfirmed')
    if (codes.length !== 1 || codes[0] !== AT_V1_S1_SCOPE.citizenshipCountryCode) {
      return closed('citizenship_mismatch')
    }
    if (input.destinationCountryCode !== AT_V1_S1_SCOPE.destinationCountryCode) {
      return closed('scope_mismatch')
    }
    if (input.documentType === 'identity_card' || input.documentType === 'diplomatic_passport') {
      return closed('document_mismatch')
    }
    if (input.documentType !== AT_V1_S1_SCOPE.documentType) return closed('document_mismatch')
    if (input.documentValidity !== 'valid') return closed('invalid_passport')
    if (input.purpose !== 'tourism' && input.purpose !== AT_V1_S1_SCOPE.purpose) {
      return closed('purpose_mismatch')
    }
    if (input.stay !== AT_V1_S1_SCOPE.stay) return closed('stay_mismatch')
    if (input.route !== AT_V1_S1_SCOPE.route) return closed('route_mismatch')
    return Object.freeze({ ok: true, reason: null })
  } catch {
    return closed('manipulated_runtime')
  }
}

export function boundAtV1S1ConfirmedScope() {
  return {
    citizenshipCountryCodes: ['CH'],
    destinationCountryCode: AT_V1_S1_SCOPE.destinationCountryCode,
    documentType: AT_V1_S1_SCOPE.documentType,
    documentValidity: 'valid',
    purpose: 'tourism',
    stay: AT_V1_S1_SCOPE.stay,
    route: AT_V1_S1_SCOPE.route,
    visaOnly: true,
    confirmations: {
      document: true,
      purpose: true,
      stay: true,
      route: true,
    },
  }
}
