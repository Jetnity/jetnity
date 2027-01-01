import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import {
  AT_CH_PRODUCT_V2_CHECKED_AT,
  AT_CH_PRODUCT_V2_SCOPE,
  AT_CH_PRODUCT_V2_STATUS,
  boundAtChProductV2Evidence,
  evaluateAtChProductV2,
} from '../official-truth-at-ch-product-v2/contract'
import {
  AT_V1_S2_STATUS,
  AT_V1_S2_UNAVAILABLE,
  atV1S2CustomerPublicationAllowed,
  atV1S2DatabaseCallCount,
  atV1S2NetworkCallCount,
  evaluateAtV1S2DisabledGate,
} from './disabled-gate'
import {
  AT_V1_S2_MAX_REQUEST_BYTES,
  atV1S2RawJsonHasDuplicateKeys,
  encodeAtV1S2Request,
  parseAtV1S2RequestEnvelope,
} from './request-envelope'
import {
  AT_V1_S2_ALLOWED_KEYS,
  AT_V1_S2_CONFIRMATION_KEYS,
  AT_V1_S2_DOCUMENT_VALIDITY,
  AT_V1_S2_SCOPE,
  AT_V1_S2_UNTRUSTED_CLIENT_KEYS,
  boundAtV1S2ConfirmedScope,
  evaluateAtV1S2ScopeInput,
} from './scope-input'

const FRESH_NOW = new Date('2026-12-23T16:20:00.000Z')
const CURRENT_NOW = new Date('2026-12-26T18:00:00.000Z')
const SCOPE = boundAtV1S2ConfirmedScope()
const RAW = encodeAtV1S2Request(SCOPE)
const EVIDENCE = boundAtChProductV2Evidence()
const REPO = fileURLToPath(new URL('../../..', import.meta.url))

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
})

function gitBlobId(relative: string): string {
  const body = readFileSync(join(REPO, relative))
  return createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')
}

function closedAnswer(decision: ReturnType<typeof evaluateAtV1S2DisabledGate>) {
  assert.equal(decision.publicationAllowed, false)
  assert.equal(decision.customerAnswer.status, 'unavailable')
  assert.equal(decision.statement, null)
  assert.equal(decision.visitorPackage, null)
  assert.equal(decision.researchFindings, null)
  assert.equal(decision.officialSources, null)
  assert.equal(decision.databaseCalls, 0)
  assert.equal(decision.networkCalls, 0)
  assert.equal(atV1S2CustomerPublicationAllowed(), false)
}

const ALLOWED_ISOLATED_S2_CONSUMERS = Object.freeze([
  'lib/readiness/official-truth-at-v1-s3/request-boundary.ts',
  'lib/readiness/official-truth-at-v1-s3/public-response.ts',
] as const)

function repoRelative(absolute: string): string {
  const prefix = REPO.endsWith('/') ? REPO : `${REPO}/`
  return absolute.startsWith(prefix) ? absolute.slice(prefix.length) : absolute
}

function isAllowedIsolatedS2Consumer(relative: string): boolean {
  return (ALLOWED_ISOLATED_S2_CONSUMERS as readonly string[]).includes(relative)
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
      if (path.includes(`${join('lib', 'readiness', 'official-truth-at-v1-s2')}`)) continue
      const body = readFileSync(path, 'utf8')
      if (body.includes('official-truth-at-v1-s2')
        || body.includes('evaluateAtV1S2DisabledGate')
        || body.includes('parseAtV1S2RequestEnvelope')
        || body.includes('evaluateAtV1S2ScopeInput')) {
        hits.push(repoRelative(path))
      }
    }
  }
  for (const root of roots) {
    const dir = join(REPO, root)
    if (existsSync(dir)) walk(dir)
  }
  return hits.sort()
}

function classifyS2Consumers(hits: readonly string[]) {
  return {
    allowed: hits.filter(path => isAllowedIsolatedS2Consumer(path)).sort(),
    unauthorized: hits.filter(path => !isAllowedIsolatedS2Consumer(path)).sort(),
  }
}

function sourceHasRuntimeIo(relative: string): boolean {
  const body = readFileSync(join(REPO, relative), 'utf8')
  return /\bfetch\s*\(|createRouteHandlerClient|supabase|\.rpc\(|XMLHttpRequest|node:http|node:https|node:net|openai|anthropic/i
    .test(body)
}

test('1 fully valid CH to AT scope is admitted and publication stays locked', () => {
  assert.equal(AT_V1_S2_SCOPE, AT_CH_PRODUCT_V2_SCOPE)
  assert.equal(AT_V1_S2_SCOPE.purpose, 'tourist_short_stay')
  assert.equal(AT_V1_S2_DOCUMENT_VALIDITY, 'valid')
  assert.deepEqual([...AT_V1_S2_ALLOWED_KEYS], [
    'citizenshipCountryCode',
    'destinationCountryCode',
    'documentType',
    'documentValidity',
    'purpose',
    'stay',
    'route',
    'visaOnly',
    'confirmations',
  ])
  assert.equal(AT_V1_S2_CONFIRMATION_KEYS.includes('document'), true)
  assert.equal(AT_V1_S2_UNTRUSTED_CLIENT_KEYS.includes('ownerAal2Released'), true)
  assert.equal(AT_V1_S2_UNAVAILABLE.status, 'unavailable')
  assert.equal(evaluateAtV1S2ScopeInput(SCOPE).ok, true)
  assert.equal(parseAtV1S2RequestEnvelope(RAW).ok, true)
  const decision = evaluateAtV1S2DisabledGate({
    rawBody: RAW,
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(decision.scopeAdmitted, true)
  assert.equal(decision.admittedScope?.citizenshipCountryCode, 'CH')
  assert.equal(decision.admittedScope?.documentType, 'swiss_passport')
  assert.equal(decision.status, 'unavailable')
  assert.equal(decision.mode, AT_V1_S2_STATUS)
  closedAnswer(decision)
})

test('2 missing required Angabe is rejected', () => {
  const missing = { ...SCOPE }
  delete (missing as { documentType?: string }).documentType
  assert.equal(evaluateAtV1S2ScopeInput(missing).ok, false)
  const decision = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request(missing),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(decision.status, 'rejected')
  assert.equal(decision.scopeAdmitted, false)
  closedAnswer(decision)
  assert.equal(evaluateAtV1S2ScopeInput({ ...SCOPE, destinationCountryCode: '' }).reason, 'missing_or_unconfirmed')
})

test('3 missing confirmation is rejected', () => {
  const unconfirmed = {
    ...SCOPE,
    confirmations: {
      ...SCOPE.confirmations,
      document: { confirmed: false, documentType: 'swiss_passport', documentValidity: 'valid' },
    },
  }
  assert.equal(evaluateAtV1S2ScopeInput(unconfirmed).reason, 'missing_or_unconfirmed')
  const stale = {
    ...SCOPE,
    documentType: 'identity_card',
  }
  assert.equal(evaluateAtV1S2ScopeInput(stale).reason, 'stale_confirmation')
  const decision = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request(unconfirmed),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(decision.status, 'rejected')
  closedAnswer(decision)
})

test('4 multiple citizenships are rejected', () => {
  for (const citizenshipCountryCode of [['CH'], ['CH', 'DE'], 'CH,DE', 'CH DE']) {
    const decision = evaluateAtV1S2DisabledGate({
      rawBody: encodeAtV1S2Request({ ...SCOPE, citizenshipCountryCode }),
      evidence: EVIDENCE,
      now: FRESH_NOW,
    })
    assert.equal(decision.status, 'rejected')
    assert.equal(decision.scopeAdmitted, false)
    closedAnswer(decision)
  }
  assert.equal(evaluateAtV1S2ScopeInput({
    ...SCOPE,
    citizenshipCountryCodes: ['CH', 'DE'],
  }).ok, false)
})

test('5 another destination country is rejected', () => {
  const decision = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request({
      ...SCOPE,
      destinationCountryCode: 'DE',
      confirmations: {
        ...SCOPE.confirmations,
        destination: { confirmed: true, value: 'DE' },
      },
    }),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(decision.status, 'rejected')
  assert.equal(decision.reason, 'scope_mismatch')
  closedAnswer(decision)
})

test('6 invalid passport or identity card is rejected', () => {
  const identity = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request({
      ...SCOPE,
      documentType: 'identity_card',
      confirmations: {
        ...SCOPE.confirmations,
        document: { confirmed: true, documentType: 'identity_card', documentValidity: 'valid' },
      },
    }),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(identity.reason, 'document_mismatch')
  const expired = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request({
      ...SCOPE,
      documentValidity: 'expired',
      confirmations: {
        ...SCOPE.confirmations,
        document: { confirmed: true, documentType: 'swiss_passport', documentValidity: 'expired' },
      },
    }),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(expired.reason, 'invalid_passport')
  closedAnswer(identity)
  closedAnswer(expired)
})

test('7 work instead of tourism is rejected', () => {
  const decision = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request({
      ...SCOPE,
      purpose: 'work',
      confirmations: {
        ...SCOPE.confirmations,
        purpose: { confirmed: true, value: 'work' },
      },
    }),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(decision.reason, 'purpose_mismatch')
  closedAnswer(decision)
})

test('8 stay over three months is rejected', () => {
  const decision = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request({
      ...SCOPE,
      stay: 'over_three_months',
      confirmations: {
        ...SCOPE.confirmations,
        stay: { confirmed: true, value: 'over_three_months' },
      },
    }),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(decision.reason, 'stay_mismatch')
  closedAnswer(decision)
})

test('9 transit instead of direct entry is rejected', () => {
  const decision = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request({
      ...SCOPE,
      route: 'transit',
      confirmations: {
        ...SCOPE.confirmations,
        route: { confirmed: true, value: 'transit' },
      },
    }),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(decision.reason, 'route_mismatch')
  closedAnswer(decision)
})

test('10 unknown fields or wrong types are rejected', () => {
  const extra = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request({ ...SCOPE, extra: true }),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(extra.status, 'rejected')
  const typed = evaluateAtV1S2DisabledGate({
    rawBody: encodeAtV1S2Request({ ...SCOPE, visaOnly: 'true' }),
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(typed.reason, 'unknown_or_mistyped')
  const parsedObject = parseAtV1S2RequestEnvelope(SCOPE)
  assert.equal(parsedObject.reason, 'invalid_transport')
  closedAnswer(extra)
  closedAnswer(typed)
})

test('11 manipulated approval or evidence fields are rejected', () => {
  for (const patch of [
    { ownerAal2Released: true },
    { approvedCopyPresent: true },
    { publicationAllowed: true },
    { checkedAt: AT_CH_PRODUCT_V2_CHECKED_AT },
    { sha256: '00' },
  ]) {
    const decision = evaluateAtV1S2DisabledGate({
      rawBody: encodeAtV1S2Request({ ...SCOPE, ...patch }),
      evidence: EVIDENCE,
      now: FRESH_NOW,
    })
    assert.equal(decision.status, 'rejected')
    assert.equal(decision.reason, 'untrusted_client_authority')
    closedAnswer(decision)
  }
})

test('12 duplicate JSON keys are rejected', () => {
  const duplicated = RAW.replace(
    '"citizenshipCountryCode":"CH"',
    '"citizenshipCountryCode":"CH","citizenshipCountryCode":"DE"',
  )
  assert.notEqual(duplicated, RAW)
  const envelope = parseAtV1S2RequestEnvelope(duplicated)
  assert.equal(envelope.ok, false)
  assert.equal(envelope.reason, 'duplicate_json_key')
  assert.equal(atV1S2RawJsonHasDuplicateKeys(duplicated), true)
  assert.equal(atV1S2RawJsonHasDuplicateKeys(RAW), false)
  const nested = RAW.replace(
    '"value":"CH"',
    '"value":"CH","value":"DE"',
  )
  assert.equal(parseAtV1S2RequestEnvelope(nested).reason, 'duplicate_json_key')
  const oversized = `${RAW}${' '.repeat(AT_V1_S2_MAX_REQUEST_BYTES)}`
  assert.equal(parseAtV1S2RequestEnvelope(oversized).reason, 'request_too_large')
  const decision = evaluateAtV1S2DisabledGate({
    rawBody: duplicated,
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(decision.status, 'rejected')
  closedAnswer(decision)
})

test('13 expired or missing evidence yields no customer answer', () => {
  const missing = evaluateAtV1S2DisabledGate({ rawBody: RAW, now: FRESH_NOW })
  assert.equal(missing.scopeAdmitted, true)
  assert.equal(missing.reason, 'missing_evidence')
  closedAnswer(missing)
  const explicitNull = evaluateAtV1S2DisabledGate({
    rawBody: RAW,
    evidence: null,
    now: FRESH_NOW,
  })
  assert.equal(explicitNull.reason, 'missing_evidence')
  const expired = evaluateAtV1S2DisabledGate({
    rawBody: RAW,
    evidence: EVIDENCE,
    now: CURRENT_NOW,
  })
  assert.equal(expired.reason, 'expired_evidence')
  closedAnswer(expired)
  const source = readFileSync(join(REPO, 'lib/readiness/official-truth-at-v1-s2/disabled-gate.ts'), 'utf8')
  assert.doesNotMatch(source, /boundAtChProductV2Evidence/)
  assert.doesNotMatch(source, /boundAtV1S1Evidence/)
})

test('14 valid scope under RESEARCH_ONLY yields no customer answer', () => {
  assert.equal(AT_CH_PRODUCT_V2_STATUS, 'RESEARCH_ONLY')
  assert.equal(evaluateAtChProductV2(EVIDENCE, FRESH_NOW).reason, 'unreleased')
  const decision = evaluateAtV1S2DisabledGate({
    rawBody: RAW,
    evidence: EVIDENCE,
    now: FRESH_NOW,
  })
  assert.equal(decision.scopeAdmitted, true)
  assert.equal(decision.reason, 'research_only')
  assert.equal(decision.researchOnly, true)
  closedAnswer(decision)
})

test('15 database and network calls stay at zero', async () => {
  const originalFetch = globalThis.fetch
  let fetchCalls = 0
  globalThis.fetch = (async () => {
    fetchCalls += 1
    throw new Error('network_forbidden')
  }) as typeof fetch
  try {
    const decision = evaluateAtV1S2DisabledGate({
      rawBody: RAW,
      evidence: EVIDENCE,
      now: FRESH_NOW,
    })
    closedAnswer(decision)
    assert.equal(fetchCalls, 0)
    assert.equal(atV1S2DatabaseCallCount(), 0)
    assert.equal(atV1S2NetworkCallCount(), 0)
    for (const file of [
      'lib/readiness/official-truth-at-v1-s2/scope-input.ts',
      'lib/readiness/official-truth-at-v1-s2/request-envelope.ts',
      'lib/readiness/official-truth-at-v1-s2/disabled-gate.ts',
    ]) {
      assert.equal(sourceHasRuntimeIo(file), false, file)
    }
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('16 productive import path stays at zero and protected identities stay unchanged', () => {
  for (const [path, blob] of Object.entries(PROTECTED_BLOBS)) {
    assert.equal(gitBlobId(path), blob, path)
  }
  const route = readFileSync(join(REPO, 'app/api/readiness/at-visa/route.ts'), 'utf8')
  const page = readFileSync(join(REPO, 'app/(public)/einreise/page.tsx'), 'utf8')
  const decoder = readFileSync(join(REPO, 'lib/readiness/official-truth-at-method-v1/at-visa-http.ts'), 'utf8')
  const server = readFileSync(join(REPO, 'lib/readiness/official-truth-at-method-v1/at-visitor-release-server.ts'), 'utf8')
  assert.match(route, /readinessContentLengthUeberschritten\(request.headers.get\('content-length'\),1024\)/)
  assert.match(server, /const APPROVED_COPY: AtApprovedVisitorCopy \| null = null/)
  assert.doesNotMatch(route, /official-truth-at-v1-s2/)
  assert.doesNotMatch(page, /official-truth-at-v1-s2/)
  assert.doesNotMatch(decoder, /official-truth-at-v1-s2/)
  const classified = classifyS2Consumers(productionConsumers())
  assert.deepEqual(classified.allowed, [...ALLOWED_ISOLATED_S2_CONSUMERS].sort())
  assert.deepEqual(classified.unauthorized, [])
  for (const relative of ALLOWED_ISOLATED_S2_CONSUMERS) {
    const body = readFileSync(join(REPO, relative), 'utf8')
    assert.equal(
      body.includes('official-truth-at-v1-s2')
        || body.includes('evaluateAtV1S2DisabledGate')
        || body.includes('parseAtV1S2RequestEnvelope')
        || body.includes('evaluateAtV1S2ScopeInput'),
      true,
      relative,
    )
  }
  const synthetic = classifyS2Consumers([
    ...ALLOWED_ISOLATED_S2_CONSUMERS,
    'lib/readiness/official-truth-at-v1-s3/contract.test.ts',
    'lib/readiness/official-truth-at-v1-s3/extra-consumer.ts',
    'app/api/readiness/at-visa/route.ts',
  ])
  assert.deepEqual(synthetic.allowed, [...ALLOWED_ISOLATED_S2_CONSUMERS].sort())
  assert.deepEqual(synthetic.unauthorized, [
    'app/api/readiness/at-visa/route.ts',
    'lib/readiness/official-truth-at-v1-s3/contract.test.ts',
    'lib/readiness/official-truth-at-v1-s3/extra-consumer.ts',
  ])
  const s2 = [
    'lib/readiness/official-truth-at-v1-s2/scope-input.ts',
    'lib/readiness/official-truth-at-v1-s2/request-envelope.ts',
    'lib/readiness/official-truth-at-v1-s2/disabled-gate.ts',
  ]
  for (const file of s2) {
    const body = readFileSync(join(REPO, file), 'utf8')
    assert.doesNotMatch(body, /official-truth-at-v1-s1/)
  }
})
