// Isolated AT-V1-S2 scope admission. Canonical values come from the unchanged
// V2 contract. Missing fields are never filled. Confirmations stay bound to
// the current field values and cannot survive a later field change.

import { AT_CH_PRODUCT_V2_SCOPE } from '../official-truth-at-ch-product-v2/contract'

export const AT_V1_S2_SCOPE = AT_CH_PRODUCT_V2_SCOPE

export const AT_V1_S2_DOCUMENT_VALIDITY = 'valid' as const

export const AT_V1_S2_ALLOWED_KEYS = Object.freeze([
  'citizenshipCountryCode',
  'destinationCountryCode',
  'documentType',
  'documentValidity',
  'purpose',
  'stay',
  'route',
  'visaOnly',
  'confirmations',
] as const)

export const AT_V1_S2_CONFIRMATION_KEYS = Object.freeze([
  'citizenship',
  'destination',
  'document',
  'purpose',
  'stay',
  'route',
  'visaOnly',
] as const)

export const AT_V1_S2_UNTRUSTED_CLIENT_KEYS = Object.freeze([
  'checkedAt',
  'validityNotice',
  'sources',
  'researchQuotes',
  'ownerAal2Released',
  'approvedCopyPresent',
  'methodApproved',
  'methodReleaseGranted',
  'productReleaseGranted',
  'publicationAllowed',
  'customerAnswer',
  'sourceId',
  'sha256',
  'officialSources',
  'visitorPackage',
  'researchFindings',
] as const)

export type AtV1S2ScopeReason =
  | 'missing_or_unconfirmed'
  | 'stale_confirmation'
  | 'citizenship_mismatch'
  | 'document_mismatch'
  | 'invalid_passport'
  | 'purpose_mismatch'
  | 'stay_mismatch'
  | 'route_mismatch'
  | 'scope_mismatch'
  | 'unknown_or_mistyped'
  | 'untrusted_client_authority'
  | 'manipulated_runtime'

export type AtV1S2AdmittedScope = Readonly<{
  citizenshipCountryCode: typeof AT_V1_S2_SCOPE.citizenshipCountryCode
  destinationCountryCode: typeof AT_V1_S2_SCOPE.destinationCountryCode
  documentType: typeof AT_V1_S2_SCOPE.documentType
  documentValidity: typeof AT_V1_S2_DOCUMENT_VALIDITY
  purpose: typeof AT_V1_S2_SCOPE.purpose
  stay: typeof AT_V1_S2_SCOPE.stay
  route: typeof AT_V1_S2_SCOPE.route
  visaOnly: true
}>

export type AtV1S2ScopeDecision = Readonly<{
  ok: boolean
  reason: AtV1S2ScopeReason | null
  scope: AtV1S2AdmittedScope | null
}>

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function closed(reason: AtV1S2ScopeReason): AtV1S2ScopeDecision {
  return Object.freeze({ ok: false, reason, scope: null })
}

function ownKeys(value: Record<string, unknown>): string[] | null {
  const keys = Reflect.ownKeys(value)
  if (keys.some(key => typeof key !== 'string')) return null
  return keys as string[]
}

function exactKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  const keys = ownKeys(value)
  if (!keys || keys.length !== allowed.length) return false
  return allowed.every(key => Object.prototype.hasOwnProperty.call(value, key))
}

function hasUntrustedKey(value: Record<string, unknown>): boolean {
  return AT_V1_S2_UNTRUSTED_CLIENT_KEYS.some(key =>
    Object.prototype.hasOwnProperty.call(value, key))
}

function exactTrue(value: unknown): boolean {
  return value === true
}

function confirmationRecord(
  value: unknown,
  allowed: readonly string[],
): Record<string, unknown> | null {
  if (!isPlainRecord(value) || !exactKeys(value, allowed)) return null
  return value
}

function boundConfirmation(
  confirmation: unknown,
  expected: string | boolean,
): 'ok' | 'missing_or_unconfirmed' | 'stale_confirmation' | 'unknown_or_mistyped' {
  const record = confirmationRecord(confirmation, ['confirmed', 'value'])
  if (!record) return 'unknown_or_mistyped'
  if (!exactTrue(record.confirmed)) return 'missing_or_unconfirmed'
  if (record.value !== expected) return 'stale_confirmation'
  return 'ok'
}

function boundDocumentConfirmation(
  confirmation: unknown,
  documentType: unknown,
  documentValidity: unknown,
): 'ok' | 'missing_or_unconfirmed' | 'stale_confirmation' | 'unknown_or_mistyped' {
  const record = confirmationRecord(confirmation, ['confirmed', 'documentType', 'documentValidity'])
  if (!record) return 'unknown_or_mistyped'
  if (!exactTrue(record.confirmed)) return 'missing_or_unconfirmed'
  if (record.documentType !== documentType || record.documentValidity !== documentValidity) {
    return 'stale_confirmation'
  }
  return 'ok'
}

/** Fail-closed admission for the exclusive CH→AT visa scope. */
export function evaluateAtV1S2ScopeInput(input: unknown): AtV1S2ScopeDecision {
  try {
    if (!isPlainRecord(input)) return closed('unknown_or_mistyped')
    if (hasUntrustedKey(input)) return closed('untrusted_client_authority')
    if (!exactKeys(input, AT_V1_S2_ALLOWED_KEYS)) return closed('unknown_or_mistyped')

    if (typeof input.citizenshipCountryCode !== 'string'
      || typeof input.destinationCountryCode !== 'string'
      || typeof input.documentType !== 'string'
      || typeof input.documentValidity !== 'string'
      || typeof input.purpose !== 'string'
      || typeof input.stay !== 'string'
      || typeof input.route !== 'string'
      || typeof input.visaOnly !== 'boolean') {
      return closed('unknown_or_mistyped')
    }

    if (input.citizenshipCountryCode.length === 0
      || input.destinationCountryCode.length === 0
      || input.documentType.length === 0
      || input.documentValidity.length === 0
      || input.purpose.length === 0
      || input.stay.length === 0
      || input.route.length === 0) {
      return closed('missing_or_unconfirmed')
    }

    if (!isPlainRecord(input.confirmations)) return closed('missing_or_unconfirmed')
    if (hasUntrustedKey(input.confirmations)) return closed('untrusted_client_authority')
    if (!exactKeys(input.confirmations, AT_V1_S2_CONFIRMATION_KEYS)) {
      return closed('missing_or_unconfirmed')
    }

    const citizenship = boundConfirmation(
      input.confirmations.citizenship,
      input.citizenshipCountryCode,
    )
    const destination = boundConfirmation(
      input.confirmations.destination,
      input.destinationCountryCode,
    )
    const document = boundDocumentConfirmation(
      input.confirmations.document,
      input.documentType,
      input.documentValidity,
    )
    const purpose = boundConfirmation(input.confirmations.purpose, input.purpose)
    const stay = boundConfirmation(input.confirmations.stay, input.stay)
    const route = boundConfirmation(input.confirmations.route, input.route)
    const visaOnly = boundConfirmation(input.confirmations.visaOnly, input.visaOnly)
    for (const result of [citizenship, destination, document, purpose, stay, route, visaOnly]) {
      if (result !== 'ok') return closed(result)
    }

    if (input.visaOnly !== true) return closed('missing_or_unconfirmed')
    if (input.citizenshipCountryCode !== AT_V1_S2_SCOPE.citizenshipCountryCode) {
      return closed('citizenship_mismatch')
    }
    if (input.destinationCountryCode !== AT_V1_S2_SCOPE.destinationCountryCode) {
      return closed('scope_mismatch')
    }
    if (input.documentType === 'identity_card' || input.documentType === 'diplomatic_passport') {
      return closed('document_mismatch')
    }
    if (input.documentType !== AT_V1_S2_SCOPE.documentType) return closed('document_mismatch')
    if (input.documentValidity !== AT_V1_S2_DOCUMENT_VALIDITY) return closed('invalid_passport')
    if (input.purpose !== AT_V1_S2_SCOPE.purpose) return closed('purpose_mismatch')
    if (input.stay !== AT_V1_S2_SCOPE.stay) return closed('stay_mismatch')
    if (input.route !== AT_V1_S2_SCOPE.route) return closed('route_mismatch')

    return Object.freeze({
      ok: true,
      reason: null,
      scope: Object.freeze({
        citizenshipCountryCode: AT_V1_S2_SCOPE.citizenshipCountryCode,
        destinationCountryCode: AT_V1_S2_SCOPE.destinationCountryCode,
        documentType: AT_V1_S2_SCOPE.documentType,
        documentValidity: AT_V1_S2_DOCUMENT_VALIDITY,
        purpose: AT_V1_S2_SCOPE.purpose,
        stay: AT_V1_S2_SCOPE.stay,
        route: AT_V1_S2_SCOPE.route,
        visaOnly: true as const,
      }),
    })
  } catch {
    return closed('manipulated_runtime')
  }
}

export function boundAtV1S2ConfirmedScope() {
  return {
    citizenshipCountryCode: AT_V1_S2_SCOPE.citizenshipCountryCode,
    destinationCountryCode: AT_V1_S2_SCOPE.destinationCountryCode,
    documentType: AT_V1_S2_SCOPE.documentType,
    documentValidity: AT_V1_S2_DOCUMENT_VALIDITY,
    purpose: AT_V1_S2_SCOPE.purpose,
    stay: AT_V1_S2_SCOPE.stay,
    route: AT_V1_S2_SCOPE.route,
    visaOnly: true as const,
    confirmations: {
      citizenship: { confirmed: true as const, value: AT_V1_S2_SCOPE.citizenshipCountryCode },
      destination: { confirmed: true as const, value: AT_V1_S2_SCOPE.destinationCountryCode },
      document: {
        confirmed: true as const,
        documentType: AT_V1_S2_SCOPE.documentType,
        documentValidity: AT_V1_S2_DOCUMENT_VALIDITY,
      },
      purpose: { confirmed: true as const, value: AT_V1_S2_SCOPE.purpose },
      stay: { confirmed: true as const, value: AT_V1_S2_SCOPE.stay },
      route: { confirmed: true as const, value: AT_V1_S2_SCOPE.route },
      visaOnly: { confirmed: true as const, value: true as const },
    },
  }
}
