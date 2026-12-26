import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import {
  boundAtChProductV2Evidence,
} from '../official-truth-at-ch-product-v2/contract'
import { encodeAtV1S2Request } from '../official-truth-at-v1-s2/request-envelope'
import { boundAtV1S2ConfirmedScope } from '../official-truth-at-v1-s2/scope-input'
import {
  AT_V1_S3_PUBLIC_BODY,
  AT_V1_S3_PUBLIC_CACHE_CONTROL,
  AT_V1_S3_PUBLIC_CONTENT_TYPE,
  AT_V1_S3_PUBLIC_HEADERS,
  atV1S3PublicResponseLeaks,
  projectAtV1S3PublicResponse,
} from './public-response'
import {
  AT_V1_S3_ALLOWED_METHOD,
  AT_V1_S3_CLIENT_AUTHORITY_KEYS,
  AT_V1_S3_MAX_REQUEST_BYTES,
  AT_V1_S3_STATUS,
  atV1S3CustomerPublicationAllowed,
  atV1S3DatabaseCallCount,
  atV1S3NetworkCallCount,
  evaluateAtV1S3RequestBoundary,
} from './request-boundary'

const FRESH_NOW = new Date('2026-12-23T16:20:00.000Z')
const CURRENT_NOW = new Date('2026-12-26T18:00:00.000Z')
const SCOPE = boundAtV1S2ConfirmedScope()
const RAW = encodeAtV1S2Request(SCOPE)
const EVIDENCE = boundAtChProductV2Evidence()
const SERVER = Object.freeze({ evidence: EVIDENCE, now: FRESH_NOW })
const REPO = fileURLToPath(new URL('../../..', import.meta.url))
const encoder = new TextEncoder()

const PROTECTED_BLOBS = Object.freeze({
  'lib/readiness/official-truth-at-ch-product-v1/contract.ts': '9cb14f198c439fc3b66626b4fc150b6d39e2cce8',
  'lib/readiness/official-truth-at-ch-product-v2/contract.ts': '5eea0889756263fd79073de7091057755d7c4144',
  'app/api/readiness/at-visa/route.ts': 'b96ce92aa9786e66156a919dccfd9ca8b82aabed',
  'lib/readiness/official-truth-at-method-v1/at-visa-http.ts': 'f442c3888c709c5ec306a9abcae8d58dc268e0a2',
  'lib/readiness/official-truth-at-method-v1/at-visitor-release-server.ts': '59adf0c343b47c88b9f3a93bca52c2da4503e571',
  'package.json': 'e90bafaf7f7e99ba241527bde40584973c0467c9',
  'package-lock.json': 'aee8e1ab7f71f5f9cc8f52530df41ee1583a7637',
  '.github/workflows/ci.yml': 'dedd9922cfdc0f42955f82a2ecc43adae9d21591',
  'docs/ACTIVE_WORK_STATUS.md': '90bb112f8006faf5285d51b9fcfeb2183556beb8',
  'lib/readiness/official-truth-at-v1-s1/scope.ts': '633a908e96023c81bc3a0acec8287e7d7b495a7f',
  'lib/readiness/official-truth-at-v1-s1/decision.ts': 'afed20e82431724f46a75931eb177895b7b1d6ac',
  'lib/readiness/official-truth-at-v1-s2/scope-input.ts': '8612747c797ed4e143627b49810fb6a9e374a876',
  'lib/readiness/official-truth-at-v1-s2/request-envelope.ts': '256c1bc9d585086aeefc708faab87cab55e04a46',
  'lib/readiness/official-truth-at-v1-s2/disabled-gate.ts': '6b08278fc64402fe4f3b890e43491be2f586c16f',
  'lib/readiness/official-truth-at-v1-s2/contract.test.ts': 'd3e4158933143d146ae56fd9f441a5f1f0688dee',
  'docs/OFFICIAL_TRUTH_AT_V1_S2_HANDOFF_2026-12-26.md': '9ad7a8534a7770a10a36d1dee22c8038deb7a57c',
})

function gitBlobId(relative: string): string {
  const body = readFileSync(join(REPO, relative))
  return createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')
}

function bytesOf(text: string): Uint8Array {
  return encoder.encode(text)
}

function streamOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk)
      controller.close()
    },
  })
}

function hangingStream(first?: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      if (first) controller.enqueue(first)
    },
  })
}

function jsonHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return { 'content-type': 'application/json', ...extra }
}

function postRequest(overrides: Record<string, unknown> = {}) {
  return {
    method: 'POST',
    headers: jsonHeaders(),
    body: streamOf([bytesOf(RAW)]),
    ...overrides,
  }
}

function paddedRaw(targetBytes: number): string {
  const current = bytesOf(RAW).byteLength
  assert.ok(current < targetBytes)
  return `${RAW}${' '.repeat(targetBytes - current)}`
}

function assertNeutralPublic(decision: Awaited<ReturnType<typeof evaluateAtV1S3RequestBoundary>>) {
  const projected = projectAtV1S3PublicResponse(decision)
  assert.equal(projected.statusCode, 200)
  assert.equal(projected.mode, AT_V1_S3_STATUS)
  assert.deepEqual(projected.headers, AT_V1_S3_PUBLIC_HEADERS)
  assert.equal(projected.headers['cache-control'], 'no-store')
  assert.equal(projected.headers['content-type'], 'application/json; charset=utf-8')
  assert.deepEqual(projected.body, AT_V1_S3_PUBLIC_BODY)
  assert.equal(projected.body.status, 'unavailable')
  assert.equal(Object.isFrozen(projected), true)
  assert.equal(Object.isFrozen(projected.body), true)
  assert.equal(Object.isFrozen(projected.headers), true)
  assert.equal(atV1S3PublicResponseLeaks(projected), false)
  const serialized = JSON.stringify(projected)
  for (const leak of [
    decision.reason,
    'researchFindings',
    'visitorPackage',
    'officialSources',
    'kein Visum',
    'scopeAdmitted',
    'admittedScope',
    'checkedAt',
    'missing_evidence',
    'expired_evidence',
    'research_only',
    'prepared_disabled',
    'method_not_allowed',
    'duplicate_json_key',
  ]) {
    assert.equal(serialized.includes(String(leak)), false, leak)
  }
  assert.equal(decision.publicationAllowed, false)
  assert.equal(decision.databaseCalls, 0)
  assert.equal(decision.networkCalls, 0)
  assert.equal(atV1S3CustomerPublicationAllowed(), false)
}

function productionConsumers(): string[] {
  const roots = ['app', 'components', 'lib', 'hooks']
  const hits: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      const stat = statSync(path)
      if (stat.isDirectory()) {
        if (name === 'node_modules' || name.startsWith('.')) continue
        walk(path)
        continue
      }
      if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(name)) continue
      if (/\.test\.(ts|tsx|js|mjs)$/.test(name)) continue
      if (path.includes(`${join('lib', 'readiness', 'official-truth-at-v1-s3')}`)) continue
      const body = readFileSync(path, 'utf8')
      if (body.includes('official-truth-at-v1-s3')
        || body.includes('evaluateAtV1S3RequestBoundary')
        || body.includes('projectAtV1S3PublicResponse')) {
        hits.push(path)
      }
    }
  }
  for (const root of roots) {
    const dir = join(REPO, root)
    if (existsSync(dir)) walk(dir)
  }
  return hits
}

function sourceHasForbiddenIo(relative: string): boolean {
  const body = readFileSync(join(REPO, relative), 'utf8')
  return /\bfetch\s*\(|\bsupabase\b|\bpg\b|node:http|node:https|node:net|node:dns|from ['"]http['"]|from ['"]https['"]|from ['"]net['"]|from ['"]dns['"]|from ['"]pg['"]/i
    .test(body)
}

test('1 valid POST JSON is admitted by S2 and stays publicly unavailable', async () => {
  assert.equal(AT_V1_S3_ALLOWED_METHOD, 'POST')
  assert.equal(AT_V1_S3_PUBLIC_CACHE_CONTROL, 'no-store')
  assert.equal(AT_V1_S3_PUBLIC_CONTENT_TYPE, 'application/json; charset=utf-8')
  assert.equal(AT_V1_S3_CLIENT_AUTHORITY_KEYS.includes('approved'), true)
  assert.equal(AT_V1_S3_CLIENT_AUTHORITY_KEYS.includes('now'), true)
  const decision = await evaluateAtV1S3RequestBoundary(postRequest(), SERVER)
  assert.equal(decision.scopeAdmitted, true)
  assert.equal(decision.status, 'unavailable')
  assert.equal(decision.mode, AT_V1_S3_STATUS)
  assert.equal(decision.reason, 'research_only')
  assertNeutralPublic(decision)

  const charset = await evaluateAtV1S3RequestBoundary(postRequest({
    headers: { 'content-type': 'application/json; charset=utf-8' },
  }), SERVER)
  assert.equal(charset.scopeAdmitted, true)
  assertNeutralPublic(charset)
})

test('2 wrong method, missing or wrong content type are rejected', async () => {
  for (const method of ['GET', 'PUT', 'PATCH', 'DELETE', 'post']) {
    const decision = await evaluateAtV1S3RequestBoundary(postRequest({ method }), SERVER)
    assert.equal(decision.reason, 'method_not_allowed')
    assert.equal(decision.scopeAdmitted, false)
    assertNeutralPublic(decision)
  }
  for (const headers of [
    {},
    { 'content-type': 'text/plain' },
    { 'content-type': 'application/json; charset=iso-8859-1' },
    { 'content-type': 'application/jsonp' },
  ]) {
    const decision = await evaluateAtV1S3RequestBoundary(postRequest({ headers }), SERVER)
    assert.equal(decision.reason, 'unsupported_media_type')
    assertNeutralPublic(decision)
  }
})

test('3 byte cap rejects overflow and accepts the exact 1024 boundary', async () => {
  const exact = paddedRaw(AT_V1_S3_MAX_REQUEST_BYTES)
  assert.equal(bytesOf(exact).byteLength, 1024)
  const admitted = await evaluateAtV1S3RequestBoundary(postRequest({
    body: streamOf([bytesOf(exact)]),
    headers: jsonHeaders({ 'content-length': '1024' }),
  }), SERVER)
  assert.equal(admitted.scopeAdmitted, true)
  assert.equal(admitted.bytes, 1024)
  assertNeutralPublic(admitted)

  const oversized = `${exact} `
  assert.equal(bytesOf(oversized).byteLength, 1025)
  const declared = await evaluateAtV1S3RequestBoundary(postRequest({
    headers: jsonHeaders({ 'content-length': '1025' }),
    body: streamOf([bytesOf(RAW)]),
  }), SERVER)
  assert.equal(declared.reason, 'request_too_large')
  assertNeutralPublic(declared)

  const missingLength = await evaluateAtV1S3RequestBoundary(postRequest({
    body: streamOf([bytesOf(oversized)]),
  }), SERVER)
  assert.equal(missingLength.reason, 'request_too_large')
  assertNeutralPublic(missingLength)

  const liedLength = await evaluateAtV1S3RequestBoundary(postRequest({
    headers: jsonHeaders({ 'content-length': '12' }),
    body: streamOf([bytesOf(RAW), bytesOf(' '.repeat(2000))]),
  }), SERVER)
  assert.equal(liedLength.reason, 'request_too_large')
  assertNeutralPublic(liedLength)
})

test('4 abort before and during body reading stays closed', async () => {
  const already = new AbortController()
  already.abort()
  const early = await evaluateAtV1S3RequestBoundary(postRequest({ signal: already.signal }), SERVER)
  assert.equal(early.reason, 'aborted')
  assertNeutralPublic(early)

  const during = new AbortController()
  const pending = evaluateAtV1S3RequestBoundary(postRequest({
    body: hangingStream(bytesOf('{')),
    signal: during.signal,
  }), SERVER)
  during.abort()
  const aborted = await pending
  assert.equal(aborted.reason, 'aborted')
  assertNeutralPublic(aborted)
})

test('5 duplicate keys, invalid JSON and invalid UTF-8 are rejected', async () => {
  const duplicated = RAW.replace(
    '"citizenshipCountryCode":"CH"',
    '"citizenshipCountryCode":"CH","citizenshipCountryCode":"DE"',
  )
  const duplicate = await evaluateAtV1S3RequestBoundary(postRequest({
    body: streamOf([bytesOf(duplicated)]),
  }), SERVER)
  assert.equal(duplicate.reason, 'duplicate_json_key')
  assertNeutralPublic(duplicate)

  const invalid = await evaluateAtV1S3RequestBoundary(postRequest({
    body: streamOf([bytesOf('{')]),
  }), SERVER)
  assert.equal(invalid.reason, 'invalid_json')
  assertNeutralPublic(invalid)

  const utf8 = await evaluateAtV1S3RequestBoundary(postRequest({
    body: streamOf([Uint8Array.of(0xff, 0xfe, 0xfd)]),
  }), SERVER)
  assert.equal(utf8.reason, 'invalid_utf8')
  assertNeutralPublic(utf8)
})

test('5b leading UTF-8 BOM stays rejected by unchanged S2 raw JSON semantics', async () => {
  const bomBody = new Uint8Array(3 + bytesOf(RAW).byteLength)
  bomBody.set([0xef, 0xbb, 0xbf], 0)
  bomBody.set(bytesOf(RAW), 3)
  const decoded = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bomBody)
  assert.equal(decoded.charCodeAt(0), 0xfeff)
  const stripped = new TextDecoder('utf-8', { fatal: true }).decode(bomBody)
  assert.equal(stripped.charCodeAt(0) === 0xfeff, false)

  const decision = await evaluateAtV1S3RequestBoundary(postRequest({
    body: streamOf([bomBody]),
  }), SERVER)
  assert.equal(decision.status, 'rejected')
  assert.equal(decision.scopeAdmitted, false)
  assert.equal(decision.reason, 'invalid_json')
  assertNeutralPublic(decision)

  const boundary = readFileSync(join(REPO, 'lib/readiness/official-truth-at-v1-s3/request-boundary.ts'), 'utf8')
  assert.match(boundary, /ignoreBOM:\s*true/)
})

test('6 invalid scope and missing confirmations stay rejected', async () => {
  const cases = [
    { ...SCOPE, destinationCountryCode: 'DE', confirmations: { ...SCOPE.confirmations, destination: { confirmed: true, value: 'DE' } } },
    { ...SCOPE, documentType: 'identity_card', confirmations: { ...SCOPE.confirmations, document: { confirmed: true, documentType: 'identity_card', documentValidity: 'valid' } } },
    { ...SCOPE, purpose: 'work', confirmations: { ...SCOPE.confirmations, purpose: { confirmed: true, value: 'work' } } },
    { ...SCOPE, stay: 'over_three_months', confirmations: { ...SCOPE.confirmations, stay: { confirmed: true, value: 'over_three_months' } } },
    { ...SCOPE, route: 'transit', confirmations: { ...SCOPE.confirmations, route: { confirmed: true, value: 'transit' } } },
    { ...SCOPE, confirmations: { ...SCOPE.confirmations, document: { confirmed: false, documentType: 'swiss_passport', documentValidity: 'valid' } } },
  ]
  for (const payload of cases) {
    const decision = await evaluateAtV1S3RequestBoundary(postRequest({
      body: streamOf([bytesOf(encodeAtV1S2Request(payload))]),
    }), SERVER)
    assert.equal(decision.status, 'rejected')
    assert.equal(decision.scopeAdmitted, false)
    assertNeutralPublic(decision)
  }
})

test('7 client evidence, approvals and timestamps never become server authority', async () => {
  const bodyPatches = [
    { approved: true },
    { released: true },
    { releaseGate: true },
    { now: FRESH_NOW.toISOString() },
    { verifiedAt: FRESH_NOW.toISOString() },
    { evidence: EVIDENCE },
    { ownerAal2Released: true },
    { publicationAllowed: true },
  ]
  for (const patch of bodyPatches) {
    const decision = await evaluateAtV1S3RequestBoundary(postRequest({
      body: streamOf([bytesOf(encodeAtV1S2Request({ ...SCOPE, ...patch }))]),
    }), SERVER)
    assert.equal(decision.status, 'rejected')
    assertNeutralPublic(decision)
  }

  const header = await evaluateAtV1S3RequestBoundary(postRequest({
    headers: jsonHeaders({ approved: 'true' }),
  }), SERVER)
  assert.equal(header.reason, 'untrusted_client_authority')
  assertNeutralPublic(header)

  const query = await evaluateAtV1S3RequestBoundary(postRequest({
    url: 'https://jetnity.invalid/at-v1-s3?now=2026-12-23T16:20:00.000Z',
  }), SERVER)
  assert.equal(query.reason, 'untrusted_client_authority')
  assertNeutralPublic(query)

  const mixed = await evaluateAtV1S3RequestBoundary({
    ...postRequest(),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  }, {})
  assert.equal(mixed.reason, 'untrusted_client_authority')
  assertNeutralPublic(mixed)
})

test('8 missing or expired server evidence yields no public answer', async () => {
  const missing = await evaluateAtV1S3RequestBoundary(postRequest(), { now: FRESH_NOW })
  assert.equal(missing.scopeAdmitted, true)
  assert.equal(missing.reason, 'missing_evidence')
  assertNeutralPublic(missing)

  const expired = await evaluateAtV1S3RequestBoundary(postRequest(), {
    evidence: EVIDENCE,
    now: CURRENT_NOW,
  })
  assert.equal(expired.scopeAdmitted, true)
  assert.equal(expired.reason, 'expired_evidence')
  assertNeutralPublic(expired)

  const closedServer = await evaluateAtV1S3RequestBoundary(postRequest(), SERVER)
  assert.equal(closedServer.reason, 'research_only')
  assertNeutralPublic(closedServer)
})

test('9 public projection never leaks research content or internal reasons', async () => {
  const samples = [
    await evaluateAtV1S3RequestBoundary(postRequest(), SERVER),
    await evaluateAtV1S3RequestBoundary(postRequest({ method: 'GET' }), SERVER),
    await evaluateAtV1S3RequestBoundary(postRequest(), {}),
    projectAtV1S3PublicResponse({ reason: 'research_only', statement: 'kein Visum' }),
  ]
  for (const sample of samples) {
    const projected = 'body' in sample && 'headers' in sample
      ? sample
      : projectAtV1S3PublicResponse(sample)
    assert.deepEqual(projected.body, AT_V1_S3_PUBLIC_BODY)
    assert.equal(atV1S3PublicResponseLeaks(projected), false)
    assert.equal(JSON.stringify(projected).includes('kein Visum'), false)
  }
})

test('10 S3 reuses S2, stays offline, and has no productive import path', async () => {
  const originalFetch = globalThis.fetch
  let fetchCalls = 0
  globalThis.fetch = (async () => {
    fetchCalls += 1
    throw new Error('network_forbidden')
  }) as typeof fetch
  try {
    const decision = await evaluateAtV1S3RequestBoundary(postRequest(), SERVER)
    assertNeutralPublic(decision)
    assert.equal(fetchCalls, 0)
    assert.equal(atV1S3DatabaseCallCount(), 0)
    assert.equal(atV1S3NetworkCallCount(), 0)
  } finally {
    globalThis.fetch = originalFetch
  }

  for (const file of [
    'lib/readiness/official-truth-at-v1-s3/request-boundary.ts',
    'lib/readiness/official-truth-at-v1-s3/public-response.ts',
  ]) {
    const body = readFileSync(join(REPO, file), 'utf8')
    assert.equal(sourceHasForbiddenIo(file), false, file)
    assert.doesNotMatch(body, /boundAtV1S2ConfirmedScope/)
    assert.doesNotMatch(body, /boundAtChProductV2Evidence/)
    assert.doesNotMatch(body, /evaluateAtV1S2ScopeInput/)
  }

  const boundary = readFileSync(join(REPO, 'lib/readiness/official-truth-at-v1-s3/request-boundary.ts'), 'utf8')
  assert.match(boundary, /parseAtV1S2RequestEnvelope/)
  assert.match(boundary, /evaluateAtV1S2DisabledGate/)
  assert.doesNotMatch(boundary, /citizenshipCountryCode !==/)
  assert.doesNotMatch(boundary, /tourist_short_stay/)

  const tests = readFileSync(join(REPO, 'lib/readiness/official-truth-at-v1-s3/contract.test.ts'), 'utf8')
  assert.match(tests, /boundAtV1S2ConfirmedScope/)

  for (const [path, blob] of Object.entries(PROTECTED_BLOBS)) {
    assert.equal(gitBlobId(path), blob, path)
  }
  const route = readFileSync(join(REPO, 'app/api/readiness/at-visa/route.ts'), 'utf8')
  assert.doesNotMatch(route, /official-truth-at-v1-s3/)
  assert.deepEqual(productionConsumers(), [])
})

test('11 R1 consumer allowlist stays exact and unauthorized S2 consumers still fail', () => {
  const allowed = [
    'lib/readiness/official-truth-at-v1-s3/request-boundary.ts',
    'lib/readiness/official-truth-at-v1-s3/public-response.ts',
  ]
  const s2Test = readFileSync(join(REPO, 'lib/readiness/official-truth-at-v1-s2/contract.test.ts'), 'utf8')
  for (const relative of allowed) {
    assert.match(s2Test, new RegExp(relative.replaceAll('/', '\\/')))
    const body = readFileSync(join(REPO, relative), 'utf8')
    assert.equal(body.includes('official-truth-at-v1-s2'), true, relative)
  }
  assert.doesNotMatch(s2Test, /path\.includes\(`\$\{join\('lib', 'readiness', 'official-truth-at-v1-s3'\)\}`\)/)
  assert.match(s2Test, /classified\.unauthorized/)
  assert.match(s2Test, /extra-consumer\.ts/)

  const hits: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      const stat = statSync(path)
      if (stat.isDirectory()) {
        if (name === 'node_modules' || name.startsWith('.')) continue
        walk(path)
        continue
      }
      if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(name)) continue
      if (/\.test\.(ts|tsx|js|mjs)$/.test(name)) continue
      if (path.includes(`${join('lib', 'readiness', 'official-truth-at-v1-s2')}`)) continue
      const body = readFileSync(path, 'utf8')
      if (body.includes('official-truth-at-v1-s2')
        || body.includes('evaluateAtV1S2DisabledGate')
        || body.includes('parseAtV1S2RequestEnvelope')
        || body.includes('evaluateAtV1S2ScopeInput')) {
        hits.push(path.slice(REPO.length))
      }
    }
  }
  for (const root of ['app', 'components', 'lib', 'hooks']) {
    const dir = join(REPO, root)
    if (existsSync(dir)) walk(dir)
  }
  hits.sort()
  assert.deepEqual(hits, [...allowed].sort())

  const unauthorized = [
    ...hits,
    'lib/readiness/official-truth-at-v1-s3/extra-consumer.ts',
    'app/api/readiness/at-visa/route.ts',
  ].filter(path => !allowed.includes(path))
  assert.deepEqual(unauthorized.sort(), [
    'app/api/readiness/at-visa/route.ts',
    'lib/readiness/official-truth-at-v1-s3/extra-consumer.ts',
  ])
})
