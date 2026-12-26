// Isolated AT-V1-S3 public projection. Every closed or prepared-disabled
// result becomes the same neutral unavailable answer. Internal reasons,
// research findings and evidence metadata never leave this boundary.

import { AT_V1_S2_UNAVAILABLE } from '../official-truth-at-v1-s2/disabled-gate'
import {
  AT_V1_S3_STATUS,
  type AtV1S3BoundaryDecision,
} from './request-boundary'

export const AT_V1_S3_PUBLIC_CACHE_CONTROL = 'no-store' as const
export const AT_V1_S3_PUBLIC_CONTENT_TYPE = 'application/json; charset=utf-8' as const

export const AT_V1_S3_PUBLIC_HEADERS = Object.freeze({
  'cache-control': AT_V1_S3_PUBLIC_CACHE_CONTROL,
  'content-type': AT_V1_S3_PUBLIC_CONTENT_TYPE,
})

export const AT_V1_S3_PUBLIC_BODY = Object.freeze({
  status: AT_V1_S2_UNAVAILABLE.status,
  title: AT_V1_S2_UNAVAILABLE.title,
  message: AT_V1_S2_UNAVAILABLE.message,
})

export type AtV1S3PublicResponse = Readonly<{
  statusCode: 200
  mode: typeof AT_V1_S3_STATUS
  headers: typeof AT_V1_S3_PUBLIC_HEADERS
  body: typeof AT_V1_S3_PUBLIC_BODY
}>

const PUBLIC_RESPONSE: AtV1S3PublicResponse = Object.freeze({
  statusCode: 200,
  mode: AT_V1_S3_STATUS,
  headers: AT_V1_S3_PUBLIC_HEADERS,
  body: AT_V1_S3_PUBLIC_BODY,
})

const FORBIDDEN_PUBLIC_MARKERS = Object.freeze([
  'reason',
  'statement',
  'checkedAt',
  'validityNotice',
  'officialSources',
  'visitorPackage',
  'researchFindings',
  'admittedScope',
  'scopeAdmitted',
  'research_visa_not_required',
  'kein Visum',
  'ownerAal2Released',
  'approvedCopyPresent',
  'publicationAllowed',
  'stack',
  'Error',
])

function leaksInternalContent(value: unknown): boolean {
  const serialized = JSON.stringify(value)
  return FORBIDDEN_PUBLIC_MARKERS.some(marker => serialized.includes(marker))
}

/** Project any S3 result onto the frozen public unavailable answer. */
export function projectAtV1S3PublicResponse(
  _decision?: AtV1S3BoundaryDecision | unknown,
): AtV1S3PublicResponse {
  void _decision
  return PUBLIC_RESPONSE
}

export function atV1S3PublicResponseLeaks(value: unknown): boolean {
  try {
    return leaksInternalContent(value)
  } catch {
    return true
  }
}
