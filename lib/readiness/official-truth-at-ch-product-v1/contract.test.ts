import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readAtVisaInput } from '../official-truth-at-method-v1/at-visa-http'
import { presentAtVisaReadbacks } from '../official-truth-at-method-v1/at-visitor-display'
import {
  AT_CH_PRODUCT_V1_CHECKED_AT,
  AT_CH_PRODUCT_V1_CURRENT_SOURCES,
  AT_CH_PRODUCT_V1_MAX_AGE_MS,
  AT_CH_PRODUCT_V1_PRODUCT_RELEASE_GRANTED,
  AT_CH_PRODUCT_V1_RESEARCH_FINDINGS,
  AT_CH_PRODUCT_V1_SCOPE,
  AT_CH_PRODUCT_V1_STATUS,
  AT_CH_PRODUCT_V1_UNAVAILABLE,
  AT_CH_PRODUCT_V1_VALIDITY_NOTICE,
  atChProductV1CustomerPublicationAllowed,
  boundAtChProductV1Evidence,
  evaluateAtChProductV1,
} from './contract'

const NOW = new Date('2026-12-23T15:00:00.000Z')

test('complete current research evidence stays RESEARCH_ONLY and unpublished', () => {
  const decision = evaluateAtChProductV1(boundAtChProductV1Evidence(), NOW)
  assert.equal(AT_CH_PRODUCT_V1_STATUS, 'RESEARCH_ONLY')
  assert.equal(AT_CH_PRODUCT_V1_PRODUCT_RELEASE_GRANTED, false)
  assert.equal(decision.status, 'unavailable')
  assert.equal(decision.publicationAllowed, false)
  assert.equal(decision.researchOnly, true)
  assert.equal(decision.reason, 'unreleased')
  assert.equal(decision.checkedAt, AT_CH_PRODUCT_V1_CHECKED_AT)
  assert.equal(decision.validityNotice, AT_CH_PRODUCT_V1_VALIDITY_NOTICE)
  assert.equal(decision.researchFindings?.length, AT_CH_PRODUCT_V1_RESEARCH_FINDINGS.length)
  assert.equal(decision.customerAnswer.status, 'unavailable')
  assert.equal(decision.customerAnswer, AT_CH_PRODUCT_V1_UNAVAILABLE)
  assert.equal(AT_CH_PRODUCT_V1_SCOPE.documentType, 'swiss_passport')
  assert.equal(AT_CH_PRODUCT_V1_MAX_AGE_MS, 86_400_000)
  assert.equal(atChProductV1CustomerPublicationAllowed(), false)
  const publication = readFileSync(new URL('./contract.ts', import.meta.url), 'utf8')
  assert.match(publication, /export function atChProductV1CustomerPublicationAllowed\(\): boolean \{\n  return false\n\}/)
  assert.doesNotMatch(publication, /ownerAal2Released:\s*true/)
  assert.doesNotMatch(publication, /approvedCopyPresent:\s*true/)
  assert.doesNotMatch(publication, /new Date\(AT_CH_PRODUCT_V1_CHECKED_AT\)/)
})

test('missing, expired, contradictory, mismatched or unreleased evidence stays closed', () => {
  assert.equal(evaluateAtChProductV1(null, NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence({ checkedAt: '' }), NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence({
    checkedAt: '2026-12-23T14:50:54.000Z',
  }), NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence({ validityNotice: '' }), NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence(), new Date('2026-12-24T14:50:54.759Z')).reason, 'expired_evidence')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence(), new Date('2026-12-23T14:50:54.758Z')).reason, 'expired_evidence')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence({
    researchQuotes: ['Schweizer brauchen ein Visum.'],
  }), NOW).reason, 'contradictory_evidence')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence({
    sources: AT_CH_PRODUCT_V1_CURRENT_SOURCES.map(source => ({
      id: source.id, url: source.url, bytes: source.previousBytes, sha256: source.previousSha256,
    })),
  }), NOW).reason, 'source_identity_mismatch')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence({
    ownerAal2Released: true, approvedCopyPresent: false,
  }), NOW).reason, 'unreleased')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence({
    ownerAal2Released: true, approvedCopyPresent: true,
  }), NOW).reason, 'research_only')
  assert.equal(evaluateAtChProductV1(boundAtChProductV1Evidence({
    ownerAal2Released: true, approvedCopyPresent: true,
  }), NOW).publicationAllowed, false)
})

test('other passports, identity cards, transit and longer stays do not inherit the slice', () => {
  for (const altered of [
    { citizenshipCountryCode: 'DE' },
    { destinationCountryCode: 'DE' },
    { documentType: 'identity_card' },
    { documentType: 'diplomatic_passport' },
    { purpose: 'work' },
    { stay: 'over_three_months' },
    { route: 'transit' },
  ]) {
    const decision = evaluateAtChProductV1(boundAtChProductV1Evidence(altered), NOW)
    assert.equal(decision.reason, 'scope_mismatch')
    assert.equal(decision.publicationAllowed, false)
    assert.equal(decision.researchFindings, null)
  }
})

test('malformed runtime evidence stays structured unavailable without throwing', () => {
  const valid = boundAtChProductV1Evidence()
  const malformed: unknown[] = [
    undefined,
    'accepted',
    [],
    { ...valid, sources: null },
    { ...valid, sources: [null, valid.sources[1], valid.sources[2]] },
    { ...valid, sources: { 0: valid.sources[0] } },
    { ...valid, sources: [{ id: 1, url: valid.sources[0]?.url, bytes: valid.sources[0]?.bytes, sha256: valid.sources[0]?.sha256 }, valid.sources[1], valid.sources[2]] },
    { ...valid, researchQuotes: null },
    { ...valid, researchQuotes: { 0: valid.researchQuotes[0] } },
    { ...valid, researchQuotes: [1, 2, 3, 4, 5] },
    { ...valid, checkedAt: null },
    { ...valid, checkedAt: 20261223 },
    { ...valid, ownerAal2Released: 'true' },
    { ...valid, approvedCopyPresent: 1 },
  ]
  for (const evidence of malformed) {
    const decision = evaluateAtChProductV1(evidence, NOW)
    assert.equal(decision.status, 'unavailable')
    assert.equal(decision.publicationAllowed, false)
    assert.equal(decision.customerAnswer.status, 'unavailable')
  }
  assert.equal(evaluateAtChProductV1(valid, '2026-12-23T15:00:00.000Z').reason, 'expired_evidence')
  assert.equal(evaluateAtChProductV1(valid, new Date('invalid')).reason, 'expired_evidence')
  assert.equal(evaluateAtChProductV1(valid, null).reason, 'expired_evidence')
})

test('the additional non-Dev Austria lock stays closed for Swiss, other and mixed citizenships', () => {
  const route = readFileSync(new URL('../../../app/api/readiness/at-visa/route.ts', import.meta.url), 'utf8')
  assert.match(route, /Additional RESEARCH_ONLY lock for the entire non-Dev Austria visitor path/)
  assert.match(route, /It is not limited to Swiss passports and does not open any earlier guard/)
  assert.match(route, /if\(!dev&&!atChProductV1CustomerPublicationAllowed\(\)\)return reply\(200,empty\)/)
  assert.doesNotMatch(route, /citizenshipCountryCodes\.includes\('CH'\)/)
  assert.equal(atChProductV1CustomerPublicationAllowed(), false)
  for (const citizenshipCountryCodes of [['CH'], ['DE'], ['IN'], ['CH', 'DE'], ['CH', 'IN']]) {
    const input = readAtVisaInput({ destinationCountryCode: 'AT', citizenshipCountryCodes })
    assert.ok(input)
    const empty = presentAtVisaReadbacks(input, [], NOW)
    assert.equal(empty.cells.length, citizenshipCountryCodes.length)
    assert.ok(empty.cells.every(cell => cell.results.every(result => result.status === 'unavailable')))
  }
})

test('existing Owner+AAL2, approved-copy and public Austria guards stay closed', () => {
  const route = readFileSync(new URL('../../../app/api/readiness/at-visa/route.ts', import.meta.url), 'utf8')
  const server = readFileSync(new URL('../official-truth-at-method-v1/at-visitor-release-server.ts', import.meta.url), 'utf8')
  const page = readFileSync(new URL('../../../app/(public)/einreise/page.tsx', import.meta.url), 'utf8')
  const method = readFileSync(new URL('../../../app/(admin)/admin/official-truth/method/MethodAuthorityPanel.tsx', import.meta.url), 'utf8')
  const selection = readFileSync(new URL('../official-truth-at-method-v1/at-production-selection.ts', import.meta.url), 'utf8')
  assert.match(server, /const APPROVED_COPY: AtApprovedVisitorCopy \| null = null/)
  assert.match(route, /if\(!dev&&!selectedAtVisitorProductionPresentation\(\)\)return reply\(200,empty\)/)
  assert.match(route, /if\(!dev&&!atChProductV1CustomerPublicationAllowed\(\)\)return reply\(200,empty\)/)
  assert.match(page, /atApprovedCopy=\{selectedAtVisitorProductionPresentation\(\)\}/)
  assert.match(method, /Methode freigeben/)
  assert.match(selection, /JETNITY_OFFICIAL_AT_PRODUCTION_METHOD_OWNER_V2/)
  assert.doesNotMatch(route, /publicationAllowed:\s*true/)
})
