// Isolated AT-V1-S2 transport envelope. Matches the existing AT visitor
// request cap of 1024 bytes. Ambiguous JSON, including duplicate keys, is
// rejected before any scope admission. Client bodies never carry authority.

import {
  evaluateAtV1S2ScopeInput,
  type AtV1S2ScopeDecision,
  type AtV1S2ScopeReason,
} from './scope-input'

export const AT_V1_S2_MAX_REQUEST_BYTES = 1024

export type AtV1S2EnvelopeReason =
  | AtV1S2ScopeReason
  | 'request_too_large'
  | 'invalid_transport'
  | 'invalid_json'
  | 'duplicate_json_key'

export type AtV1S2EnvelopeDecision = Readonly<{
  ok: boolean
  reason: AtV1S2EnvelopeReason | null
  bytes: number
  scope: AtV1S2ScopeDecision['scope']
}>

function closed(reason: AtV1S2EnvelopeReason, bytes: number): AtV1S2EnvelopeDecision {
  return Object.freeze({ ok: false, reason, bytes, scope: null })
}

function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).byteLength
}

function skipWhitespace(text: string, index: number): number {
  let next = index
  while (next < text.length && (text[next] === ' ' || text[next] === '\n'
    || text[next] === '\r' || text[next] === '\t')) {
    next += 1
  }
  return next
}

function readJsonString(text: string, start: number): { value: string; end: number } | null {
  if (text[start] !== '"') return null
  let index = start + 1
  while (index < text.length) {
    const char = text[index]
    if (char === '\\') {
      index += 2
      continue
    }
    if (char === '"') {
      try {
        const value: unknown = JSON.parse(text.slice(start, index + 1))
        return typeof value === 'string' ? { value, end: index + 1 } : null
      } catch {
        return null
      }
    }
    if (char !== undefined && char.charCodeAt(0) < 0x20) return null
    index += 1
  }
  return null
}

/** Raw-JSON pass that rejects duplicate decoded object keys at every depth. */
export function atV1S2RawJsonHasDuplicateKeys(text: string): boolean | null {
  const stack: (Set<string> | null)[] = []
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '{') {
      stack.push(new Set())
      continue
    }
    if (char === '[') {
      stack.push(null)
      continue
    }
    if (char === '}' || char === ']') {
      if (stack.length === 0) return null
      stack.pop()
      continue
    }
    if (char !== '"') continue
    const parsed = readJsonString(text, index)
    if (!parsed) return null
    index = parsed.end - 1
    const next = skipWhitespace(text, parsed.end)
    if (text[next] !== ':') continue
    const keys = stack[stack.length - 1]
    if (!keys || keys.has(parsed.value)) return true
    keys.add(parsed.value)
  }
  return stack.length === 0 ? false : null
}

function parseJsonObject(text: string): unknown | null {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

/** Fail-closed transport admission. Only a bounded raw JSON object is accepted. */
export function parseAtV1S2RequestEnvelope(rawBody: unknown): AtV1S2EnvelopeDecision {
  try {
    if (typeof rawBody !== 'string') return closed('invalid_transport', 0)
    if (rawBody.charCodeAt(0) === 0xfeff) return closed('invalid_json', utf8Bytes(rawBody))
    const bytes = utf8Bytes(rawBody)
    if (bytes > AT_V1_S2_MAX_REQUEST_BYTES) return closed('request_too_large', bytes)
    if (rawBody.length === 0) return closed('invalid_json', bytes)

    const duplicates = atV1S2RawJsonHasDuplicateKeys(rawBody)
    if (duplicates === true) return closed('duplicate_json_key', bytes)
    if (duplicates === null) return closed('invalid_json', bytes)

    const parsed = parseJsonObject(rawBody)
    if (parsed === null && rawBody.trim() !== 'null') return closed('invalid_json', bytes)

    const scope = evaluateAtV1S2ScopeInput(parsed)
    if (!scope.ok) return closed(scope.reason ?? 'missing_or_unconfirmed', bytes)
    return Object.freeze({ ok: true, reason: null, bytes, scope: scope.scope })
  } catch {
    return closed('manipulated_runtime', 0)
  }
}

export function encodeAtV1S2Request(value: unknown): string {
  return JSON.stringify(value)
}
