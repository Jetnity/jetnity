// Isolated AT-V1-S3 request boundary. Transport checks stay here. Scope,
// confirmation, duplicate-key and evidence decisions stay in the accepted
// S2 contract. Client headers, query and body never supply server authority.

import {
  AT_V1_S2_STATUS,
  evaluateAtV1S2DisabledGate,
  type AtV1S2GateDecision,
  type AtV1S2GateReason,
} from '../official-truth-at-v1-s2/disabled-gate'
import {
  AT_V1_S2_MAX_REQUEST_BYTES,
  parseAtV1S2RequestEnvelope,
} from '../official-truth-at-v1-s2/request-envelope'
import { AT_V1_S2_UNTRUSTED_CLIENT_KEYS } from '../official-truth-at-v1-s2/scope-input'

export const AT_V1_S3_STATUS = AT_V1_S2_STATUS
export const AT_V1_S3_MAX_REQUEST_BYTES = AT_V1_S2_MAX_REQUEST_BYTES
export const AT_V1_S3_ALLOWED_METHOD = 'POST' as const

export const AT_V1_S3_CLIENT_AUTHORITY_KEYS = Object.freeze([
  ...AT_V1_S2_UNTRUSTED_CLIENT_KEYS,
  'approved',
  'released',
  'releaseGate',
  'now',
  'verifiedAt',
  'evidence',
] as const)

export type AtV1S3BoundaryReason =
  | AtV1S2GateReason
  | 'method_not_allowed'
  | 'unsupported_media_type'
  | 'aborted'
  | 'invalid_utf8'

export type AtV1S3BoundaryDecision = Readonly<{
  status: 'rejected' | 'unavailable'
  mode: typeof AT_V1_S3_STATUS
  researchOnly: true
  publicationAllowed: false
  scopeAdmitted: boolean
  reason: AtV1S3BoundaryReason
  bytes: number
  databaseCalls: 0
  networkCalls: 0
  gate: AtV1S2GateDecision | null
}>

export type AtV1S3ServerContext = Readonly<{
  evidence?: unknown
  now?: unknown
}>

function closed(
  status: 'rejected' | 'unavailable',
  reason: AtV1S3BoundaryReason,
  bytes: number,
  scopeAdmitted: boolean,
  gate: AtV1S2GateDecision | null,
): AtV1S3BoundaryDecision {
  return Object.freeze({
    status,
    mode: AT_V1_S3_STATUS,
    researchOnly: true,
    publicationAllowed: false,
    scopeAdmitted,
    reason,
    bytes,
    databaseCalls: 0,
    networkCalls: 0,
    gate,
  })
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function headerValue(headers: unknown, name: string): string | null {
  if (headers instanceof Headers) return headers.get(name)
  if (!isPlainRecord(headers) && !(typeof headers === 'object' && headers !== null)) return null
  const record = headers as Record<string, unknown>
  const wanted = name.toLowerCase()
  for (const key of Object.keys(record)) {
    if (key.toLowerCase() !== wanted) continue
    const value = record[key]
    return typeof value === 'string' ? value : null
  }
  return null
}

function headerNames(headers: unknown): string[] {
  if (headers instanceof Headers) return [...headers.keys()]
  if (typeof headers !== 'object' || headers === null) return []
  return Object.keys(headers as Record<string, unknown>)
}

function contentTypeOk(contentType: string | null): boolean {
  if (!contentType) return false
  const trimmed = contentType.trim()
  if (/^application\/json$/i.test(trimmed)) return true
  return /^application\/json\s*;\s*charset\s*=\s*utf-8$/i.test(trimmed)
}

function declaredLengthExceeded(contentLength: string | null): boolean {
  if (contentLength === null) return false
  const value = contentLength.trim()
  if (!/^\d+$/.test(value)) return false
  return Number(value) > AT_V1_S3_MAX_REQUEST_BYTES
}

function normalizeAuthorityName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

const AUTHORITY_NAMES = new Set(
  AT_V1_S3_CLIENT_AUTHORITY_KEYS.map(key => normalizeAuthorityName(key)),
)

function isAuthorityName(name: string): boolean {
  return AUTHORITY_NAMES.has(normalizeAuthorityName(name))
}

function queryHasClientAuthority(url: unknown, query: unknown): boolean {
  if (typeof url === 'string' && url.includes('?')) {
    const search = url.slice(url.indexOf('?') + 1)
    const params = new URLSearchParams(search)
    for (const key of params.keys()) {
      if (isAuthorityName(key) || key.length > 0) return true
    }
  }
  if (query instanceof URLSearchParams) {
    for (const key of query.keys()) {
      if (isAuthorityName(key) || key.length > 0) return true
    }
  }
  if (isPlainRecord(query)) {
    for (const key of Object.keys(query)) {
      if (isAuthorityName(key) || key.length > 0) return true
    }
  }
  return false
}

function headersHaveClientAuthority(headers: unknown): boolean {
  return headerNames(headers).some(name => isAuthorityName(name))
}

function requestHasClientAuthority(request: Record<string, unknown>): boolean {
  return AT_V1_S3_CLIENT_AUTHORITY_KEYS.some(key =>
    Object.prototype.hasOwnProperty.call(request, key))
}

function aborted(signal: unknown): boolean {
  return typeof signal === 'object'
    && signal !== null
    && 'aborted' in signal
    && (signal as AbortSignal).aborted === true
}

function concatBytes(parts: Uint8Array[], total: number): Uint8Array {
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.byteLength
  }
  return bytes
}

async function readBoundedBody(
  body: unknown,
  signal: unknown,
): Promise<
  | { ok: true; bytes: Uint8Array }
  | { ok: false; reason: 'request_too_large' | 'aborted' | 'invalid_transport'; bytes: number }
> {
  if (aborted(signal)) return { ok: false, reason: 'aborted', bytes: 0 }
  if (body === null || body === undefined) return { ok: true, bytes: new Uint8Array() }
  if (body instanceof Uint8Array) {
    if (body.byteLength > AT_V1_S3_MAX_REQUEST_BYTES) {
      return { ok: false, reason: 'request_too_large', bytes: body.byteLength }
    }
    return { ok: true, bytes: body }
  }
  if (typeof body !== 'object' || body === null || !('getReader' in body)) {
    return { ok: false, reason: 'invalid_transport', bytes: 0 }
  }

  const stream = body as ReadableStream<Uint8Array>
  const reader = stream.getReader()
  const parts: Uint8Array[] = []
  let total = 0
  const abortSignal = aborted(signal) || (typeof signal === 'object' && signal !== null && 'aborted' in signal)
    ? signal as AbortSignal
    : null

  const onAbort = () => {
    void reader.cancel()
  }
  if (abortSignal) abortSignal.addEventListener('abort', onAbort)

  try {
    while (true) {
      if (aborted(abortSignal)) {
        await reader.cancel()
        return { ok: false, reason: 'aborted', bytes: total }
      }
      const chunk = await reader.read()
      if (aborted(abortSignal)) {
        return { ok: false, reason: 'aborted', bytes: total }
      }
      if (chunk.done) break
      const value = chunk.value
      if (!value || value.byteLength === 0) continue
      if (total + value.byteLength > AT_V1_S3_MAX_REQUEST_BYTES) {
        await reader.cancel()
        return { ok: false, reason: 'request_too_large', bytes: total + value.byteLength }
      }
      parts.push(value)
      total += value.byteLength
    }
  } catch {
    if (aborted(abortSignal)) return { ok: false, reason: 'aborted', bytes: total }
    return { ok: false, reason: 'invalid_transport', bytes: total }
  } finally {
    if (abortSignal) abortSignal.removeEventListener('abort', onAbort)
    try {
      reader.releaseLock()
    } catch {
      // The reader may already be cancelled after abort or overflow.
    }
  }

  return { ok: true, bytes: concatBytes(parts, total) }
}

function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    // Keep a leading U+FEFF so the accepted S2 envelope can still reject BOM.
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return null
  }
}

function serverContext(server: unknown): AtV1S3ServerContext {
  if (!isPlainRecord(server)) return {}
  return {
    evidence: Object.prototype.hasOwnProperty.call(server, 'evidence') ? server.evidence : undefined,
    now: Object.prototype.hasOwnProperty.call(server, 'now') ? server.now : undefined,
  }
}

/** Fail-closed isolated request admission. Valid input still cannot publish. */
export async function evaluateAtV1S3RequestBoundary(
  request: unknown,
  server: unknown = {},
): Promise<AtV1S3BoundaryDecision> {
  try {
    if (!isPlainRecord(request)) return closed('rejected', 'invalid_transport', 0, false, null)
    if (requestHasClientAuthority(request)) {
      return closed('rejected', 'untrusted_client_authority', 0, false, null)
    }
    if (aborted(request.signal)) return closed('rejected', 'aborted', 0, false, null)
    if (request.method !== AT_V1_S3_ALLOWED_METHOD) {
      return closed('rejected', 'method_not_allowed', 0, false, null)
    }
    if (!contentTypeOk(headerValue(request.headers, 'content-type'))) {
      return closed('rejected', 'unsupported_media_type', 0, false, null)
    }
    if (headersHaveClientAuthority(request.headers)
      || queryHasClientAuthority(request.url, request.query)) {
      return closed('rejected', 'untrusted_client_authority', 0, false, null)
    }
    if (declaredLengthExceeded(headerValue(request.headers, 'content-length'))) {
      return closed('rejected', 'request_too_large', 0, false, null)
    }

    const bounded = await readBoundedBody(request.body, request.signal)
    if (!bounded.ok) return closed('rejected', bounded.reason, bounded.bytes, false, null)

    const rawBody = decodeUtf8(bounded.bytes)
    if (rawBody === null) {
      return closed('rejected', 'invalid_utf8', bounded.bytes.byteLength, false, null)
    }

    const envelope = parseAtV1S2RequestEnvelope(rawBody)
    const context = serverContext(server)
    const gate = evaluateAtV1S2DisabledGate({
      rawBody,
      evidence: context.evidence,
      now: context.now,
    })
    if (!envelope.ok || !gate.scopeAdmitted) {
      return closed('rejected', gate.reason, bounded.bytes.byteLength, false, gate)
    }
    return closed('unavailable', gate.reason, bounded.bytes.byteLength, true, gate)
  } catch {
    return closed('rejected', 'manipulated_runtime', 0, false, null)
  }
}

export function atV1S3CustomerPublicationAllowed(): boolean {
  return false
}

export function atV1S3DatabaseCallCount(): 0 {
  return 0
}

export function atV1S3NetworkCallCount(): 0 {
  return 0
}
