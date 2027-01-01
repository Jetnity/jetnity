import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import {
  AT_V1_S4_ACCEPTED_KEYS,
  AT_V1_S4_MAX_AGE_MS,
  AT_V1_S4_MAX_AGE_SECONDS,
  AT_V1_S4_RULE_VERSION_MAX,
  AT_V1_S4_RULE_VERSION_MIN,
  AT_V1_S4_SEMANTIC_SCOPE,
  AT_V1_S4_SOURCE_AUTHORITY_VERSION,
  AT_V1_S4_SOURCE_URLS,
  AT_V1_S4_STATUS,
  AT_V1_S4_UNAVAILABLE,
  atV1S4CustomerPublicationAllowed,
  atV1S4DatabaseCallCount,
  atV1S4NetworkCallCount,
  atV1S4ProductionBatchConfirmed,
  atV1S4SourceAuthorityClaimed,
  decodeAtV1S4V4Readback,
  projectAtV1S4PublicAnswer,
} from './v4-readback-contract'

const REPO = fileURLToPath(new URL('../../..', import.meta.url))
const SOURCE_CHECKED_AT = '2026-12-27T12:00:00.000Z'
const VERIFIED_AT = '2026-12-27T12:02:00.000Z'
const EXPIRES_AT = '2026-12-27T13:00:00.000Z'
const FRESH_NOW = '2026-12-27T12:10:00.000Z'
const SERVER = Object.freeze({ trustedServerTime: FRESH_NOW })

const PROTECTED_BLOBS = Object.freeze({
  'lib/readiness/official-truth-at-ch-product-v1/contract.ts': '9cb14f198c439fc3b66626b4fc150b6d39e2cce8',
  'lib/readiness/official-truth-at-ch-product-v1/contract.test.ts': '65f540a5c90ee12364db0c6b93e4ba707e40731b',
  'lib/readiness/official-truth-at-ch-product-v2/contract.ts': '5eea0889756263fd79073de7091057755d7c4144',
  'lib/readiness/official-truth-at-ch-product-v2/contract.test.ts': '910225c974e60fd69016a823e4b7beb918e4afe1',
  'app/api/readiness/at-visa/route.ts': 'b96ce92aa9786e66156a919dccfd9ca8b82aabed',
  'lib/readiness/official-truth-at-method-v1/at-visa-http.ts': 'f442c3888c709c5ec306a9abcae8d58dc268e0a2',
  'lib/readiness/official-truth-at-method-v1/at-visitor-release-server.ts': '59adf0c343b47c88b9f3a93bca52c2da4503e571',
  'lib/readiness/official-truth-at-method-v1/at-visitor-display.ts': '997d3b905b46ab3009ce78be9512483bf40e8e54',
  'lib/readiness/official-truth-at-method-v1/at-production-selection.ts': '7e2871a0133950577d80afca77eea15fe2ca5395',
  'lib/readiness/official-truth-at-method-v1/at-dev-selection.ts': '68e0a208bd9fe8eed42697ca8f43dec922398e3e',
  'app/(public)/einreise/page.tsx': '9172ed1cbcd93783c058c94c179cf55ed2cf02e1',
  'package.json': '5e29148f22a28157acaa810918adc2075b3c120d',
  'package-lock.json': '846bd6fa7fa85f36c1a2adfc04552d1fdbbbf92a',
  '.github/workflows/ci.yml': 'dedd9922cfdc0f42955f82a2ecc43adae9d21591',
  'docs/ACTIVE_WORK_STATUS.md': '90bb112f8006faf5285d51b9fcfeb2183556beb8',
  'lib/readiness/official-truth-at-v1-s1/scope.ts': '633a908e96023c81bc3a0acec8287e7d7b495a7f',
  'lib/readiness/official-truth-at-v1-s1/decision.ts': 'afed20e82431724f46a75931eb177895b7b1d6ac',
  'lib/readiness/official-truth-at-v1-s1/presentation.ts': '2e3c9ba4a363a5c3d3ce0c49c9112340310638b5',
  'lib/readiness/official-truth-at-v1-s1/isolated-harness.tsx': 'b4fdaf0a968e276b8a143ec8f1afce799ccfadde',
  'lib/readiness/official-truth-at-v1-s1/contract.test.ts': 'a77eaf721a2c7b0ca93368a9479259227215da5c',
  'lib/readiness/official-truth-at-v1-s1/browser.test.ts': 'd493f033f7f5987f70ac134d2f8492ba8fb24631',
  'docs/OFFICIAL_TRUTH_AT_V1_S1_HANDOFF_2026-12-26.md': 'b4e73824cf83d992dd7ef941c5f4e319be86ff6e',
  'lib/readiness/anfrage.ts': '2871a41f1c94a4fb81856c921368af642c2fd65b',
  'lib/readiness/official-truth-at-v1-s2/scope-input.ts': '8612747c797ed4e143627b49810fb6a9e374a876',
  'lib/readiness/official-truth-at-v1-s2/request-envelope.ts': '256c1bc9d585086aeefc708faab87cab55e04a46',
  'lib/readiness/official-truth-at-v1-s2/disabled-gate.ts': '6b08278fc64402fe4f3b890e43491be2f586c16f',
  'lib/readiness/official-truth-at-v1-s2/contract.test.ts': '50425208047a6f648dde3d85a009dce44d8d6f62',
  'docs/OFFICIAL_TRUTH_AT_V1_S2_HANDOFF_2026-12-26.md': '9ad7a8534a7770a10a36d1dee22c8038deb7a57c',
})

function gitBlobId(relative: string): string {
  const body = readFileSync(join(REPO, relative))
  return createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')
}

function isoFrom(base: string, offsetMs: number): string {
  return new Date(Date.parse(base) + offsetMs).toISOString()
}

function validReadback(overrides: Record<string, unknown> = {}) {
  return {
    status: 'accepted',
    sourceAuthorityVersion: AT_V1_S4_SOURCE_AUTHORITY_VERSION,
    citizenshipCountryCode: 'CH',
    destinationCountryCode: 'AT',
    documentType: 'passport',
    visaEffect: 'not_required',
    visaMode: 'visa_exempt',
    semanticScope: AT_V1_S4_SEMANTIC_SCOPE,
    ruleVersion: 83,
    sourceCheckedAt: SOURCE_CHECKED_AT,
    verifiedAt: VERIFIED_AT,
    expiresAt: EXPIRES_AT,
    sourceUrls: [...AT_V1_S4_SOURCE_URLS],
    ...overrides,
  }
}

function assertClosed(decision: ReturnType<typeof decodeAtV1S4V4Readback>, reason?: string) {
  assert.equal(decision.status, 'rejected')
  assert.equal(decision.mode, AT_V1_S4_STATUS)
  assert.equal(decision.researchOnly, true)
  assert.equal(decision.publicationAllowed, false)
  assert.equal(decision.sourceAuthorityClaimed, false)
  assert.equal(decision.productionBatchConfirmed, false)
  assert.deepEqual(decision.customerAnswer, AT_V1_S4_UNAVAILABLE)
  assert.equal(decision.proof, null)
  assert.equal(decision.databaseCalls, 0)
  assert.equal(decision.networkCalls, 0)
  if (reason) assert.equal(decision.reason, reason)
  assert.deepEqual(projectAtV1S4PublicAnswer(decision), AT_V1_S4_UNAVAILABLE)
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
      if (path.includes(`${join('lib', 'readiness', 'official-truth-at-v1-s4')}`)) continue
      const body = readFileSync(path, 'utf8')
      if (body.includes('official-truth-at-v1-s4')
        || body.includes('decodeAtV1S4V4Readback')
        || body.includes('projectAtV1S4PublicAnswer')) {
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
  return /\bfetch\s*\(|\bsupabase\b|\bpg\b|\.rpc\(|node:http|node:https|node:net|node:dns|from ['"]http['"]|from ['"]https['"]|from ['"]net['"]|from ['"]dns['"]|from ['"]pg['"]/i
    .test(body)
}

test('1 fully valid synthetic V4 readback yields an internal contract proof', () => {
  assert.equal(AT_V1_S4_SOURCE_AUTHORITY_VERSION, 4)
  assert.equal(AT_V1_S4_MAX_AGE_SECONDS, 3600)
  assert.equal(AT_V1_S4_ACCEPTED_KEYS.length, 13)
  const decision = decodeAtV1S4V4Readback(validReadback(), SERVER)
  assert.equal(decision.status, 'internal_contract_proof')
  assert.equal(decision.reason, null)
  assert.equal(decision.publicationAllowed, false)
  assert.equal(decision.sourceAuthorityClaimed, false)
  assert.equal(decision.productionBatchConfirmed, false)
  assert.deepEqual(decision.customerAnswer, AT_V1_S4_UNAVAILABLE)
  assert.equal(decision.customerAnswer.status, 'unavailable')
  assert.ok(decision.proof)
  assert.equal(decision.proof.kind, 'internal_contract_proof')
  assert.equal(decision.proof.sourceAuthorityClaimed, false)
  assert.equal(decision.proof.publicationAllowed, false)
  assert.equal(decision.proof.productionBatchConfirmed, false)
  assert.equal(decision.proof.decoded.sourceAuthorityVersion, 4)
  assert.equal(decision.proof.decoded.semanticScope, AT_V1_S4_SEMANTIC_SCOPE)
  assert.equal(decision.proof.decoded.citizenshipCountryCode, 'CH')
  assert.equal(decision.proof.decoded.destinationCountryCode, 'AT')
  assert.equal(Object.isFrozen(decision), true)
  assert.equal(Object.isFrozen(decision.proof), true)
  assert.deepEqual(projectAtV1S4PublicAnswer(decision), AT_V1_S4_UNAVAILABLE)
  assert.equal(JSON.stringify(projectAtV1S4PublicAnswer(decision)).includes('kein Visum'), false)
  assert.equal(JSON.stringify(projectAtV1S4PublicAnswer(decision)).includes('accepted'), false)
})

test('2 V3 instead of V4 is rejected', () => {
  const decision = decodeAtV1S4V4Readback(validReadback({ sourceAuthorityVersion: 3 }), SERVER)
  assertClosed(decision, 'authority_version_mismatch')
  const asString = decodeAtV1S4V4Readback(validReadback({ sourceAuthorityVersion: '4' }), SERVER)
  assertClosed(asString, 'invalid_type')
})

test('3 divergent CH to AT semantic scope is rejected', () => {
  for (const semanticScope of [
    'CH_AT_VALID_SWISS_PASSPORT_DIRECT_VISA_ONLY',
    'CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS',
    'DE_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY',
    '',
  ]) {
    assertClosed(decodeAtV1S4V4Readback(validReadback({ semanticScope }), SERVER), 'semantic_scope_mismatch')
  }
})

test('4 missing or unknown field is rejected', () => {
  const missing = validReadback()
  delete (missing as { semanticScope?: string }).semanticScope
  assertClosed(decodeAtV1S4V4Readback(missing, SERVER), 'missing_field')

  const missingTime = validReadback()
  delete (missingTime as { sourceCheckedAt?: string }).sourceCheckedAt
  assertClosed(decodeAtV1S4V4Readback(missingTime, SERVER), 'missing_field')

  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ extra: true }), SERVER),
    'unknown_field',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ publicationAllowed: true }), SERVER),
    'unknown_field',
  )
})

test('5 invalid or future timestamp is rejected', () => {
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ sourceCheckedAt: 'not-a-timestamp' }), SERVER),
    'invalid_timestamp',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ verifiedAt: '2026-12-27T12:02:00Z' }), SERVER),
    'invalid_timestamp',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ expiresAt: '2026-12-27 13:00:00.000Z' }), SERVER),
    'invalid_timestamp',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({
      sourceCheckedAt: '2026-12-27T12:11:00.000Z',
      verifiedAt: '2026-12-27T12:12:00.000Z',
      expiresAt: '2026-12-27T13:11:00.000Z',
    }), SERVER),
    'future_timestamp',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({
      verifiedAt: '2026-12-27T12:10:00.001Z',
    }), SERVER),
    'future_timestamp',
  )
})

test('6 source age 3599.999 seconds stays inside the source deadline', () => {
  const now = isoFrom(SOURCE_CHECKED_AT, 3_599_999)
  const decision = decodeAtV1S4V4Readback(validReadback({
    verifiedAt: SOURCE_CHECKED_AT,
    expiresAt: isoFrom(SOURCE_CHECKED_AT, AT_V1_S4_MAX_AGE_MS),
  }), { trustedServerTime: now })
  assert.equal(decision.status, 'internal_contract_proof')
  assert.ok(decision.proof)
  assert.equal(decision.proof.sourceAgeMs, 3_599_999)
  assert.equal(decision.proof.sourceAgeMs < AT_V1_S4_MAX_AGE_MS, true)
  assert.equal(decision.publicationAllowed, false)
  assert.deepEqual(decision.customerAnswer, AT_V1_S4_UNAVAILABLE)
})

test('7 source age exactly 3600 seconds is expired', () => {
  const now = isoFrom(SOURCE_CHECKED_AT, AT_V1_S4_MAX_AGE_MS)
  const decision = decodeAtV1S4V4Readback(validReadback({
    verifiedAt: SOURCE_CHECKED_AT,
    expiresAt: isoFrom(SOURCE_CHECKED_AT, AT_V1_S4_MAX_AGE_MS),
  }), { trustedServerTime: now })
  assertClosed(decision, 'source_stale')
})

test('8 fact validity over 3600 seconds is rejected', () => {
  const decision = decodeAtV1S4V4Readback(validReadback({
    verifiedAt: VERIFIED_AT,
    expiresAt: isoFrom(VERIFIED_AT, AT_V1_S4_MAX_AGE_MS + 1),
  }), SERVER)
  assertClosed(decision, 'fact_validity_exceeded')
})

test('9 already expired fact is rejected', () => {
  const decision = decodeAtV1S4V4Readback(validReadback({
    expiresAt: '2026-12-27T12:09:00.000Z',
  }), SERVER)
  assertClosed(decision, 'fact_expired')

  const atExpiry = decodeAtV1S4V4Readback(validReadback({
    expiresAt: FRESH_NOW,
  }), SERVER)
  assertClosed(atExpiry, 'fact_expired')
})

test('10 missing trusted server time is rejected', () => {
  assertClosed(decodeAtV1S4V4Readback(validReadback(), undefined), 'missing_trusted_server_time')
  assertClosed(decodeAtV1S4V4Readback(validReadback(), {}), 'missing_trusted_server_time')
  assertClosed(
    decodeAtV1S4V4Readback(validReadback(), { trustedServerTime: null }),
    'missing_trusted_server_time',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback(), { now: FRESH_NOW }),
    'missing_trusted_server_time',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback(), { trustedServerTime: 'yesterday' }),
    'invalid_trusted_server_time',
  )
})

test('11 public answer or productive import remains impossible', () => {
  const originalFetch = globalThis.fetch
  let fetchCalls = 0
  globalThis.fetch = (async () => {
    fetchCalls += 1
    throw new Error('network_forbidden')
  }) as typeof fetch
  try {
    const decision = decodeAtV1S4V4Readback(validReadback(), SERVER)
    assert.equal(decision.status, 'internal_contract_proof')
    assert.deepEqual(projectAtV1S4PublicAnswer(decision), AT_V1_S4_UNAVAILABLE)
    assert.equal(projectAtV1S4PublicAnswer(decision).status, 'unavailable')
    assert.equal(atV1S4CustomerPublicationAllowed(), false)
    assert.equal(atV1S4SourceAuthorityClaimed(), false)
    assert.equal(atV1S4ProductionBatchConfirmed(), false)
    assert.equal(atV1S4DatabaseCallCount(), 0)
    assert.equal(atV1S4NetworkCallCount(), 0)
    assert.equal(fetchCalls, 0)
  } finally {
    globalThis.fetch = originalFetch
  }

  const decoder = 'lib/readiness/official-truth-at-v1-s4/v4-readback-contract.ts'
  const body = readFileSync(join(REPO, decoder), 'utf8')
  assert.equal(sourceHasForbiddenIo(decoder), false)
  assert.doesNotMatch(body, /official-truth-at-v1-s1/)
  assert.doesNotMatch(body, /official-truth-at-v1-s2/)
  assert.doesNotMatch(body, /official-truth-at-v1-s3/)
  assert.doesNotMatch(body, /boundAtChProductV2Evidence/)
  assert.doesNotMatch(body, /boundAtV1S1Evidence/)
  assert.doesNotMatch(body, /AT_V1_S1_TEST_NOW/)
  assert.doesNotMatch(body, /presentAtVisaReadbacks/)
  assert.doesNotMatch(body, /at-visitor-display/)

  const route = readFileSync(join(REPO, 'app/api/readiness/at-visa/route.ts'), 'utf8')
  const page = readFileSync(join(REPO, 'app/(public)/einreise/page.tsx'), 'utf8')
  const display = readFileSync(join(REPO, 'lib/readiness/official-truth-at-method-v1/at-visitor-display.ts'), 'utf8')
  assert.doesNotMatch(route, /official-truth-at-v1-s4/)
  assert.doesNotMatch(page, /official-truth-at-v1-s4/)
  assert.doesNotMatch(display, /official-truth-at-v1-s4/)
  assert.match(display, /sourceAuthorityVersion: z\.literal\(3\)/)
  assert.deepEqual(productionConsumers(), [])
})

test('12 all 28 previous S1 to S3 protection pins stay unchanged', () => {
  assert.equal(Object.keys(PROTECTED_BLOBS).length, 28)
  for (const [path, blob] of Object.entries(PROTECTED_BLOBS)) {
    assert.equal(gitBlobId(path), blob, path)
  }
})

test('identity contradictions and missing identities stay rejected', () => {
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ citizenshipCountryCode: 'DE' }), SERVER),
    'contradictory_identity',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ destinationCountryCode: 'DE' }), SERVER),
    'contradictory_identity',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({
      citizenshipCountryCode: 'DE',
      destinationCountryCode: 'FR',
    }), SERVER),
    'identity_mismatch',
  )
  const missingIdentity = validReadback()
  delete (missingIdentity as { citizenshipCountryCode?: string }).citizenshipCountryCode
  assertClosed(decodeAtV1S4V4Readback(missingIdentity, SERVER), 'missing_field')
})

test('R1 extended own-property admission rejects hidden, symbol and accessor fields', () => {
  const hidden = validReadback()
  Object.defineProperty(hidden, 'hiddenAuthority', {
    value: true,
    enumerable: false,
    configurable: true,
  })
  assertClosed(decodeAtV1S4V4Readback(hidden, SERVER), 'unknown_field')

  const symbolKeyed = validReadback()
  Object.defineProperty(symbolKeyed, Symbol('sourceAuthority'), {
    value: true,
    enumerable: true,
    configurable: true,
  })
  assertClosed(decodeAtV1S4V4Readback(symbolKeyed, SERVER), 'unknown_field')

  const getter = validReadback()
  Object.defineProperty(getter, 'ruleVersion', {
    enumerable: true,
    configurable: true,
    get() {
      return 83
    },
  })
  assertClosed(decodeAtV1S4V4Readback(getter, SERVER), 'non_data_property')

  const setter = validReadback()
  Object.defineProperty(setter, 'semanticScope', {
    enumerable: true,
    configurable: true,
    set(_value: unknown) {
      void _value
    },
  })
  assertClosed(decodeAtV1S4V4Readback(setter, SERVER), 'non_data_property')

  const hiddenRequired = validReadback()
  Object.defineProperty(hiddenRequired, 'status', {
    value: 'accepted',
    enumerable: false,
    configurable: true,
  })
  assertClosed(decodeAtV1S4V4Readback(hiddenRequired, SERVER), 'non_data_property')

  const serverGetter = {}
  Object.defineProperty(serverGetter, 'trustedServerTime', {
    enumerable: true,
    configurable: true,
    get() {
      return FRESH_NOW
    },
  })
  assertClosed(decodeAtV1S4V4Readback(validReadback(), serverGetter), 'invalid_trusted_server_time')
})

test('R1 captured data stays frozen after the original input is mutated', () => {
  const input = validReadback() as Record<string, unknown>
  const urls = input.sourceUrls as string[]
  const decision = decodeAtV1S4V4Readback(input, SERVER)
  assert.equal(decision.status, 'internal_contract_proof')
  assert.ok(decision.proof)
  input.ruleVersion = 1
  input.semanticScope = 'changed'
  input.status = 'unavailable'
  urls[0] = 'https://example.invalid/changed'
  assert.equal(decision.proof.decoded.ruleVersion, 83)
  assert.equal(decision.proof.decoded.semanticScope, AT_V1_S4_SEMANTIC_SCOPE)
  assert.equal(decision.proof.decoded.status, 'accepted')
  assert.deepEqual(decision.proof.decoded.sourceUrls, AT_V1_S4_SOURCE_URLS)
  assert.equal(Object.isFrozen(decision.proof.decoded), true)
  assert.equal(decision.sourceAuthorityClaimed, false)
  assert.equal(decision.publicationAllowed, false)
})

test('R1 ruleVersion accepts inclusive bounds and rejects the adjacent values', () => {
  for (const ruleVersion of [AT_V1_S4_RULE_VERSION_MIN, AT_V1_S4_RULE_VERSION_MAX]) {
    const decision = decodeAtV1S4V4Readback(validReadback({ ruleVersion }), SERVER)
    assert.equal(decision.status, 'internal_contract_proof')
    assert.ok(decision.proof)
    assert.equal(decision.proof.decoded.ruleVersion, ruleVersion)
    assert.equal(decision.publicationAllowed, false)
  }
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ ruleVersion: AT_V1_S4_RULE_VERSION_MIN - 1 }), SERVER),
    'invalid_type',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ ruleVersion: AT_V1_S4_RULE_VERSION_MAX + 1 }), SERVER),
    'invalid_type',
  )
})

test('R1 source URLs reject missing, duplicate, extra, swapped and divergent entries', () => {
  const [entry, visa, bern] = AT_V1_S4_SOURCE_URLS
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ sourceUrls: [entry, visa] }), SERVER),
    'source_url_mismatch',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ sourceUrls: [entry, entry, bern] }), SERVER),
    'source_url_mismatch',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({
      sourceUrls: [entry, visa, bern, 'https://www.bmi.gv.at/'],
    }), SERVER),
    'source_url_mismatch',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ sourceUrls: [visa, entry, bern] }), SERVER),
    'source_url_mismatch',
  )
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({
      sourceUrls: [entry, visa, 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/start.html'],
    }), SERVER),
    'source_url_mismatch',
  )
})

test('R1 fact expiry past the source deadline is rejected even within 3600 seconds of verification', () => {
  const verifiedAt = isoFrom(SOURCE_CHECKED_AT, 120_000)
  const expiresAt = isoFrom(verifiedAt, AT_V1_S4_MAX_AGE_MS)
  const factValidityMs = Date.parse(expiresAt) - Date.parse(verifiedAt)
  assert.equal(factValidityMs, AT_V1_S4_MAX_AGE_MS)
  assert.equal(Date.parse(expiresAt) > Date.parse(SOURCE_CHECKED_AT) + AT_V1_S4_MAX_AGE_MS, true)
  assertClosed(
    decodeAtV1S4V4Readback(validReadback({ verifiedAt, expiresAt }), SERVER),
    'fact_validity_exceeded',
  )
})
