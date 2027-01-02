import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import {
  AT_CH_PRODUCT_V1_MAX_AGE_MS,
  atChProductV1CustomerPublicationAllowed,
} from '../official-truth-at-ch-product-v1/contract'
import {
  AT_CH_PRODUCT_V2_CHECKED_AT,
  AT_CH_PRODUCT_V2_CURRENT_SOURCES,
  AT_CH_PRODUCT_V2_MAX_AGE_MS,
  AT_CH_PRODUCT_V2_SCOPE,
  AT_CH_PRODUCT_V2_VISITOR_PACKAGE,
  atChProductV2CustomerPublicationAllowed,
  boundAtChProductV2Evidence,
  evaluateAtChProductV2,
} from '../official-truth-at-ch-product-v2/contract'
import {
  AT_V1_S1_REUSED_LIMITS,
  AT_V1_S1_STATUS,
  AT_V1_S1_TEST_DATA_MARK,
  AT_V1_S1_TEST_NOW,
  atV1S1CustomerPublicationAllowed,
  boundAtV1S1Evidence,
  evaluateAtV1S1Research,
} from './decision'
import {
  AT_V1_S1_ISOLATED_ACCESS,
  AT_V1_S1_SURFACES,
  presentAtV1S1Surfaces,
} from './presentation'
import {
  AT_V1_S1_SCOPE,
  AT_V1_S1_UNCONFIRMED_SCOPE,
  boundAtV1S1ConfirmedScope,
  evaluateAtV1S1Scope,
} from './scope'

const NOW = new Date(AT_V1_S1_TEST_NOW)
const SCOPE = boundAtV1S1ConfirmedScope()
const EVIDENCE = boundAtV1S1Evidence()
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
  'package-lock.json': '0c012d9aca6fb8ffde25688df482d05f69225ec7',
  '.github/workflows/ci.yml': 'dedd9922cfdc0f42955f82a2ecc43adae9d21591',
  'docs/ACTIVE_WORK_STATUS.md': '90bb112f8006faf5285d51b9fcfeb2183556beb8',
})

function sha256File(relative: string): { bytes: number; sha256: string } {
  const body = readFileSync(new URL(relative, import.meta.url))
  return { bytes: body.length, sha256: createHash('sha256').update(body).digest('hex') }
}

function gitBlobId(relative: string): string {
  const body = readFileSync(join(REPO, relative))
  return createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')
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
      if (path.includes(`${join('lib', 'readiness', 'official-truth-at-v1-s1')}`)) continue
      const body = readFileSync(path, 'utf8')
      if (body.includes('official-truth-at-v1-s1')
        || body.includes('presentAtV1S1Surfaces')
        || body.includes('evaluateAtV1S1Research')
        || body.includes('AT_V1_S1_ISOLATED_ACCESS')) {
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

test('V2 scope, pins, visitor package and freshness limits stay reused and unchanged', () => {
  assert.equal(AT_V1_S1_SCOPE, AT_CH_PRODUCT_V2_SCOPE)
  assert.equal(AT_V1_S1_SCOPE.citizenshipCountryCode, 'CH')
  assert.equal(AT_V1_S1_SCOPE.documentType, 'swiss_passport')
  assert.equal(AT_CH_PRODUCT_V1_MAX_AGE_MS, 86_400_000)
  assert.equal(AT_CH_PRODUCT_V2_MAX_AGE_MS, 86_400_000)
  assert.equal(AT_V1_S1_REUSED_LIMITS.v2MaxAgeMs, 86_400_000)
  assert.equal(AT_V1_S1_REUSED_LIMITS.v4MaxAgeSeconds, 3600)
  const v3 = readFileSync(join(REPO, 'lib/readiness/official-truth-at-method-v1/at-ch-v3-method-candidate.ts'), 'utf8')
  const v4 = readFileSync(join(REPO, 'scripts/db/official-truth-at-source-v4/assemble.mjs'), 'utf8')
  assert.match(v3, /primaryMaxAgeSeconds: 3600/)
  assert.match(v4, /export const PRIMARY_MAX_AGE_SECONDS = 3600/)
  const files = [
    ['../../../docs/evidence/official-truth-at-ch-product-v2/originals/december-2026/bmi-general-entry.html', 0],
    ['../../../docs/evidence/official-truth-at-ch-product-v2/originals/december-2026/bmi-visa-nationality-matrix.html', 1],
    ['../../../docs/evidence/official-truth-at-ch-product-v2/originals/december-2026/bmeia-bern-how-to-apply.html', 2],
  ] as const
  for (const [path, index] of files) {
    const observed = sha256File(path)
    const expected = AT_CH_PRODUCT_V2_CURRENT_SOURCES[index]
    assert.equal(observed.bytes, expected.bytes)
    assert.equal(observed.sha256, expected.sha256)
  }
})

test('complete confirmed CH to AT scope yields a RESEARCH_ONLY visa finding only with controlled test time', () => {
  const decision = evaluateAtV1S1Research(SCOPE, EVIDENCE, NOW)
  assert.equal(AT_V1_S1_STATUS, 'RESEARCH_ONLY')
  assert.equal(decision.status, 'research_visa_not_required')
  assert.equal(decision.researchOnly, true)
  assert.equal(decision.publicationAllowed, false)
  assert.equal(decision.statement, AT_CH_PRODUCT_V2_VISITOR_PACKAGE.statement)
  assert.equal(decision.checkedAt, AT_CH_PRODUCT_V2_CHECKED_AT)
  assert.equal(decision.customerAnswer.status, 'unavailable')
  assert.equal(evaluateAtChProductV2(EVIDENCE, NOW).status, 'unavailable')
  assert.equal(evaluateAtChProductV2(EVIDENCE, NOW).publicationAllowed, false)
  assert.equal(atV1S1CustomerPublicationAllowed(), false)
  assert.equal(atChProductV1CustomerPublicationAllowed(), false)
  assert.equal(atChProductV2CustomerPublicationAllowed(), false)
})

test('missing or unconfirmed Angaben stay unavailable', () => {
  assert.equal(evaluateAtV1S1Scope(AT_V1_S1_UNCONFIRMED_SCOPE).ok, false)
  assert.equal(evaluateAtV1S1Research(AT_V1_S1_UNCONFIRMED_SCOPE, EVIDENCE, NOW).status, 'unavailable')
  assert.equal(evaluateAtV1S1Research({
    ...SCOPE,
    confirmations: { document: false, purpose: true, stay: true, route: true },
  }, EVIDENCE, NOW).reason, 'missing_or_unconfirmed')
  assert.equal(evaluateAtV1S1Research({
    ...SCOPE,
    confirmations: { document: true, purpose: true, stay: true, route: false },
  }, EVIDENCE, NOW).reason, 'missing_or_unconfirmed')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, visaOnly: false }, EVIDENCE, NOW).reason, 'missing_or_unconfirmed')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, documentType: '' }, EVIDENCE, NOW).reason, 'missing_or_unconfirmed')
})

test('other and mixed citizenships do not inherit the slice', () => {
  for (const citizenshipCountryCodes of [['DE'], ['CH', 'DE'], ['CH', 'IN'], ['AT'], ['ch']]) {
    const decision = evaluateAtV1S1Research({ ...SCOPE, citizenshipCountryCodes }, EVIDENCE, NOW)
    assert.equal(decision.status, 'unavailable')
    assert.equal(decision.reason, 'citizenship_mismatch')
    assert.equal(decision.statement, null)
  }
})

test('identity card, diplomatic passport and invalid passport stay unavailable', () => {
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, documentType: 'identity_card' }, EVIDENCE, NOW).reason, 'document_mismatch')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, documentType: 'diplomatic_passport' }, EVIDENCE, NOW).reason, 'document_mismatch')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, documentValidity: 'invalid' }, EVIDENCE, NOW).reason, 'invalid_passport')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, documentValidity: 'expired' }, EVIDENCE, NOW).reason, 'invalid_passport')
})

test('work, longer stay, transit and other routes stay unavailable', () => {
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, purpose: 'work' }, EVIDENCE, NOW).reason, 'purpose_mismatch')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, purpose: 'study' }, EVIDENCE, NOW).reason, 'purpose_mismatch')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, stay: 'over_three_months' }, EVIDENCE, NOW).reason, 'stay_mismatch')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, route: 'transit' }, EVIDENCE, NOW).reason, 'route_mismatch')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, route: 'indirect_entry' }, EVIDENCE, NOW).reason, 'route_mismatch')
  assert.equal(evaluateAtV1S1Research({ ...SCOPE, destinationCountryCode: 'DE' }, EVIDENCE, NOW).reason, 'scope_mismatch')
})

test('missing, expired, contradictory or manipulated evidence stays unavailable', () => {
  assert.equal(evaluateAtV1S1Research(SCOPE, null, NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtV1S1Research(SCOPE, boundAtChProductV2Evidence({ checkedAt: '' }), NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtV1S1Research(SCOPE, EVIDENCE, new Date('2026-12-24T16:09:06.051Z')).reason, 'expired_evidence')
  assert.equal(evaluateAtV1S1Research(SCOPE, EVIDENCE, new Date('2026-12-26T18:00:00.000Z')).reason, 'expired_evidence')
  assert.equal(evaluateAtV1S1Research(SCOPE, boundAtChProductV2Evidence({
    researchQuotes: ['Schweizer brauchen ein Visum.'],
  }), NOW).reason, 'contradictory_evidence')
  assert.equal(evaluateAtV1S1Research(SCOPE, boundAtChProductV2Evidence({
    sources: AT_CH_PRODUCT_V2_CURRENT_SOURCES.map(source => ({
      id: source.id, url: source.url, bytes: source.bytes, sha256: source.sha256.replace(/.$/, '0'),
    })),
  }), NOW).reason, 'source_identity_mismatch')
})

test('manipulated runtime values stay unavailable without throwing', () => {
  const malformed: unknown[] = [
    undefined,
    'accepted',
    [],
    { ...SCOPE, confirmations: { document: 'true', purpose: true, stay: true, route: true } },
    { ...SCOPE, confirmations: { document: 1, purpose: true, stay: true, route: true } },
    { ...SCOPE, citizenshipCountryCodes: 'CH' },
    { ...SCOPE, visaOnly: 'true' },
  ]
  for (const scope of malformed) {
    const decision = evaluateAtV1S1Research(scope, EVIDENCE, NOW)
    assert.equal(decision.status, 'unavailable')
    assert.equal(decision.publicationAllowed, false)
  }
  assert.equal(evaluateAtV1S1Research(SCOPE, EVIDENCE, '2026-12-23T16:20:00.000Z').reason, 'expired_evidence')
  assert.equal(evaluateAtV1S1Research(SCOPE, EVIDENCE, new Date('invalid')).reason, 'expired_evidence')
  assert.equal(evaluateAtV1S1Research(SCOPE, EVIDENCE, null).reason, 'expired_evidence')
})

test('both surfaces share the same decision and positive display stays isolated', () => {
  const opened = presentAtV1S1Surfaces(SCOPE, EVIDENCE, NOW, AT_V1_S1_ISOLATED_ACCESS)
  assert.equal(opened.einreise.decision, opened.decision)
  assert.equal(opened.workspace.decision, opened.decision)
  assert.equal(opened.einreise.status, 'research_visa_not_required')
  assert.equal(opened.workspace.status, 'research_visa_not_required')
  assert.equal(opened.einreise.statement, opened.workspace.statement)
  assert.equal(opened.einreise.publicationAllowed, false)
  assert.deepEqual(AT_V1_S1_SURFACES, ['einreise', 'workspace'])
  assert.equal(opened.einreise.testDataMark, AT_V1_S1_TEST_DATA_MARK)
  assert.equal(opened.workspace.testDataMark, AT_V1_S1_TEST_DATA_MARK)

  for (const access of [
    null,
    { isolatedHarness: false, controlledTestTime: true, testDataMark: AT_V1_S1_ISOLATED_ACCESS.testDataMark },
    { isolatedHarness: true, controlledTestTime: false, testDataMark: AT_V1_S1_ISOLATED_ACCESS.testDataMark },
    { isolatedHarness: true, controlledTestTime: true, testDataMark: 'live' },
    { isolatedHarness: 'true', controlledTestTime: true, testDataMark: AT_V1_S1_ISOLATED_ACCESS.testDataMark },
  ]) {
    const closed = presentAtV1S1Surfaces(SCOPE, EVIDENCE, NOW, access)
    assert.equal(closed.einreise.status, 'unavailable')
    assert.equal(closed.workspace.status, 'unavailable')
    assert.equal(closed.einreise.statement, null)
  }
})

test('protected production identities stay unchanged and no productive import path exists', () => {
  for (const [path, blob] of Object.entries(PROTECTED_BLOBS)) {
    assert.equal(gitBlobId(path), blob, path)
  }
  const route = readFileSync(join(REPO, 'app/api/readiness/at-visa/route.ts'), 'utf8')
  const page = readFileSync(join(REPO, 'app/(public)/einreise/page.tsx'), 'utf8')
  const server = readFileSync(join(REPO, 'lib/readiness/official-truth-at-method-v1/at-visitor-release-server.ts'), 'utf8')
  const decoder = readFileSync(join(REPO, 'lib/readiness/official-truth-at-method-v1/at-visa-http.ts'), 'utf8')
  assert.match(server, /const APPROVED_COPY: AtApprovedVisitorCopy \| null = null/)
  assert.match(route, /if\(!dev&&!atChProductV1CustomerPublicationAllowed\(\)\)return reply\(200,empty\)/)
  assert.doesNotMatch(route, /official-truth-at-v1-s1/)
  assert.doesNotMatch(page, /official-truth-at-v1-s1/)
  assert.doesNotMatch(decoder, /official-truth-at-v1-s1/)
  assert.deepEqual(productionConsumers(), [])
})
