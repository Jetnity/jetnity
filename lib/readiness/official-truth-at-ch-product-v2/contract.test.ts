import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { readAtVisaInput } from '../official-truth-at-method-v1/at-visa-http'
import { presentAtVisaReadbacks } from '../official-truth-at-method-v1/at-visitor-display'
import { AT_CH_METHOD_V2_CANDIDATE } from '../official-truth-at-method-v1/at-ch-v2-method-candidate'
import {
  AT_CH_PRODUCT_V1_CURRENT_SOURCES,
  atChProductV1CustomerPublicationAllowed,
} from '../official-truth-at-ch-product-v1/contract'
import {
  AT_CH_PRODUCT_V2_CHECKED_AT,
  AT_CH_PRODUCT_V2_CURRENT_SOURCES,
  AT_CH_PRODUCT_V2_MAX_AGE_MS,
  AT_CH_PRODUCT_V2_METHOD_RELEASE_GRANTED,
  AT_CH_PRODUCT_V2_PRODUCT_RELEASE_GRANTED,
  AT_CH_PRODUCT_V2_RESEARCH_FINDINGS,
  AT_CH_PRODUCT_V2_SCOPE,
  AT_CH_PRODUCT_V2_STATUS,
  AT_CH_PRODUCT_V2_UNAVAILABLE,
  AT_CH_PRODUCT_V2_VALIDITY_NOTICE,
  AT_CH_PRODUCT_V2_VISITOR_PACKAGE,
  atChProductV2CustomerPublicationAllowed,
  boundAtChProductV2Evidence,
  evaluateAtChProductV2,
} from './contract'

const NOW = new Date('2026-12-23T16:20:00.000Z')
const SYNTHETIC_OPEN = Object.freeze({
  isolated: true,
  ownerAal2Released: true,
  approvedCopyPresent: true,
  methodApproved: true,
})
const SYNTHETIC_FUNCTION = 'presentAtChProductV2IsolatedSynthetic'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Test-only synthetic presentation. Not part of the production-near contract. */
function presentAtChProductV2IsolatedSynthetic(
  evidence: unknown,
  now: unknown,
  synthetic: unknown,
): Readonly<{
  status: 'accepted' | 'unavailable'
  statement: string | null
  checkedAt: string | null
  validityNotice: string | null
  officialSources: readonly string[] | null
}> {
  const closedView = Object.freeze({
    status: 'unavailable' as const,
    statement: null,
    checkedAt: null,
    validityNotice: null,
    officialSources: null,
  })
  try {
    if (!isRecord(synthetic)
      || synthetic.isolated !== true
      || synthetic.ownerAal2Released !== true
      || synthetic.approvedCopyPresent !== true
      || synthetic.methodApproved !== true) {
      return closedView
    }
    const decision = evaluateAtChProductV2(evidence, now)
    if (decision.reason !== 'research_only' && decision.reason !== 'unreleased') return closedView
    if (!decision.visitorPackage) return closedView
    return Object.freeze({
      status: 'accepted' as const,
      statement: decision.visitorPackage.statement,
      checkedAt: decision.visitorPackage.checkedAt,
      validityNotice: decision.visitorPackage.validityNotice,
      officialSources: decision.visitorPackage.officialSources,
    })
  } catch {
    return closedView
  }
}

function productionConsumersOfSyntheticPresentation(): string[] {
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
      const body = readFileSync(path, 'utf8')
      if (body.includes(SYNTHETIC_FUNCTION)) hits.push(path)
    }
  }
  const repoRoot = fileURLToPath(new URL('../../..', import.meta.url))
  for (const root of roots) {
    const dir = join(repoRoot, root)
    if (existsSync(dir)) walk(dir)
  }
  return hits
}

function sha256File(relative: string): { bytes: number; sha256: string } {
  const body = readFileSync(new URL(relative, import.meta.url))
  return { bytes: body.length, sha256: createHash('sha256').update(body).digest('hex') }
}

test('requalified December originals match the stored evidence bytes', () => {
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
  const novemberEntry = sha256File('../../../docs/evidence/official-truth-at-ch-product-v2/originals/november-pins-recovered/bmi-general-entry.html')
  const novemberVisa = sha256File('../../../docs/evidence/official-truth-at-ch-product-v2/originals/november-pins-recovered/bmi-visa-nationality-matrix.html')
  assert.equal(novemberEntry.sha256, AT_CH_PRODUCT_V2_CURRENT_SOURCES[0].novemberSha256)
  assert.equal(novemberVisa.sha256, AT_CH_PRODUCT_V2_CURRENT_SOURCES[1].novemberSha256)
})

test('complete current research evidence stays RESEARCH_ONLY and unpublished', () => {
  const decision = evaluateAtChProductV2(boundAtChProductV2Evidence(), NOW)
  assert.equal(AT_CH_PRODUCT_V2_STATUS, 'RESEARCH_ONLY')
  assert.equal(AT_CH_PRODUCT_V2_PRODUCT_RELEASE_GRANTED, false)
  assert.equal(AT_CH_PRODUCT_V2_METHOD_RELEASE_GRANTED, false)
  assert.equal(decision.status, 'unavailable')
  assert.equal(decision.publicationAllowed, false)
  assert.equal(decision.researchOnly, true)
  assert.equal(decision.reason, 'unreleased')
  assert.equal(decision.checkedAt, AT_CH_PRODUCT_V2_CHECKED_AT)
  assert.equal(decision.validityNotice, AT_CH_PRODUCT_V2_VALIDITY_NOTICE)
  assert.equal(decision.researchFindings?.length, AT_CH_PRODUCT_V2_RESEARCH_FINDINGS.length)
  assert.equal(decision.visitorPackage?.status, 'PREPARED_NOT_RELEASED')
  assert.equal(decision.customerAnswer, AT_CH_PRODUCT_V2_UNAVAILABLE)
  assert.equal(AT_CH_PRODUCT_V2_SCOPE.documentType, 'swiss_passport')
  assert.equal(AT_CH_PRODUCT_V2_MAX_AGE_MS, 86_400_000)
  assert.equal(atChProductV2CustomerPublicationAllowed(), false)
  const publication = readFileSync(new URL('./contract.ts', import.meta.url), 'utf8')
  assert.match(publication, /export function atChProductV2CustomerPublicationAllowed\(\): boolean \{\n  return false\n\}/)
  assert.doesNotMatch(publication, /ownerAal2Released:\s*true/)
  assert.doesNotMatch(publication, /approvedCopyPresent:\s*true/)
  assert.doesNotMatch(publication, /new Date\(AT_CH_PRODUCT_V2_CHECKED_AT\)/)
  assert.doesNotMatch(publication, /presentAtChProductV2IsolatedSynthetic/)
  assert.doesNotMatch(publication, /status: 'accepted'/)
})

test('missing, expired, contradictory, mismatched or unreleased evidence stays closed', () => {
  assert.equal(evaluateAtChProductV2(null, NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({ checkedAt: '' }), NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({
    checkedAt: '2026-12-23T14:50:54.759Z',
  }), NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({ validityNotice: '' }), NOW).reason, 'missing_evidence')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence(), new Date('2026-12-24T16:09:06.051Z')).reason, 'expired_evidence')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence(), new Date('2026-12-23T16:09:06.050Z')).reason, 'expired_evidence')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({
    researchQuotes: ['Schweizer brauchen ein Visum.'],
  }), NOW).reason, 'contradictory_evidence')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({
    sources: AT_CH_PRODUCT_V2_CURRENT_SOURCES.map(source => ({
      id: source.id, url: source.url, bytes: source.novemberBytes, sha256: source.novemberSha256,
    })),
  }), NOW).reason, 'source_identity_mismatch')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({
    sources: AT_CH_PRODUCT_V2_CURRENT_SOURCES.map(source => ({
      id: source.id, url: source.url, bytes: source.bytes, sha256: source.sha256.replace(/.$/, '0'),
    })),
  }), NOW).reason, 'source_identity_mismatch')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({
    ownerAal2Released: true, approvedCopyPresent: false,
  }), NOW).reason, 'unreleased')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({
    ownerAal2Released: false, approvedCopyPresent: true,
  }), NOW).reason, 'unreleased')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({
    ownerAal2Released: true, approvedCopyPresent: true,
  }), NOW).reason, 'research_only')
  assert.equal(evaluateAtChProductV2(boundAtChProductV2Evidence({
    ownerAal2Released: true, approvedCopyPresent: true,
  }), NOW).publicationAllowed, false)
})

test('other passports, mixed citizenships, identity cards, transit and longer stays do not inherit the slice', () => {
  for (const altered of [
    { citizenshipCountryCode: 'DE' },
    { citizenshipCountryCode: 'CH,DE' },
    { destinationCountryCode: 'DE' },
    { documentType: 'identity_card' },
    { documentType: 'diplomatic_passport' },
    { purpose: 'work' },
    { stay: 'over_three_months' },
    { route: 'transit' },
  ]) {
    const decision = evaluateAtChProductV2(boundAtChProductV2Evidence(altered), NOW)
    assert.equal(decision.reason, 'scope_mismatch')
    assert.equal(decision.publicationAllowed, false)
    assert.equal(decision.researchFindings, null)
    assert.equal(decision.visitorPackage, null)
  }
})

test('malformed runtime evidence stays structured unavailable without throwing', () => {
  const valid = boundAtChProductV2Evidence()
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
    { ...valid, researchQuotes: [1, 2, 3, 4, 5, 6] },
    { ...valid, checkedAt: null },
    { ...valid, checkedAt: 20261223 },
    { ...valid, ownerAal2Released: 'true' },
    { ...valid, approvedCopyPresent: 1 },
  ]
  for (const evidence of malformed) {
    const decision = evaluateAtChProductV2(evidence, NOW)
    assert.equal(decision.status, 'unavailable')
    assert.equal(decision.publicationAllowed, false)
    assert.equal(decision.customerAnswer.status, 'unavailable')
  }
  assert.equal(evaluateAtChProductV2(valid, '2026-12-23T16:20:00.000Z').reason, 'expired_evidence')
  assert.equal(evaluateAtChProductV2(valid, new Date('invalid')).reason, 'expired_evidence')
  assert.equal(evaluateAtChProductV2(valid, null).reason, 'expired_evidence')
})

test('positive visitor package is shown only in the isolated synthetic harness', () => {
  const evidence = boundAtChProductV2Evidence({
    ownerAal2Released: true, approvedCopyPresent: true,
  })
  const closed = presentAtChProductV2IsolatedSynthetic(evidence, NOW, {
    isolated: true, ownerAal2Released: false, approvedCopyPresent: true, methodApproved: true,
  })
  assert.equal(closed.status, 'unavailable')
  const missingCopy = presentAtChProductV2IsolatedSynthetic(evidence, NOW, {
    isolated: true, ownerAal2Released: true, approvedCopyPresent: false, methodApproved: true,
  })
  assert.equal(missingCopy.status, 'unavailable')
  const productionLike = presentAtChProductV2IsolatedSynthetic(evidence, NOW, {
    isolated: false, ownerAal2Released: true, approvedCopyPresent: true, methodApproved: true,
  })
  assert.equal(productionLike.status, 'unavailable')
  const opened = presentAtChProductV2IsolatedSynthetic(evidence, NOW, SYNTHETIC_OPEN)
  assert.equal(opened.status, 'accepted')
  assert.equal(opened.statement, AT_CH_PRODUCT_V2_VISITOR_PACKAGE.statement)
  assert.equal(opened.checkedAt, AT_CH_PRODUCT_V2_CHECKED_AT)
  assert.equal(opened.validityNotice, AT_CH_PRODUCT_V2_VALIDITY_NOTICE)
  assert.deepEqual(opened.officialSources, AT_CH_PRODUCT_V2_VISITOR_PACKAGE.officialSources)
  assert.equal(evaluateAtChProductV2(evidence, NOW).publicationAllowed, false)
  assert.equal(atChProductV2CustomerPublicationAllowed(), false)
  assert.deepEqual(productionConsumersOfSyntheticPresentation(), [])
})

test('existing V1 lock, November pins, Owner+AAL2 and Production guards stay closed', () => {
  const route = readFileSync(new URL('../../../app/api/readiness/at-visa/route.ts', import.meta.url), 'utf8')
  const server = readFileSync(new URL('../official-truth-at-method-v1/at-visitor-release-server.ts', import.meta.url), 'utf8')
  const page = readFileSync(new URL('../../../app/(public)/einreise/page.tsx', import.meta.url), 'utf8')
  const method = readFileSync(new URL('../../../app/(admin)/admin/official-truth/method/MethodAuthorityPanel.tsx', import.meta.url), 'utf8')
  const selection = readFileSync(new URL('../official-truth-at-method-v1/at-production-selection.ts', import.meta.url), 'utf8')
  const human = readFileSync(new URL('../official-truth-at-method-v1/at-human-release.ts', import.meta.url), 'utf8')
  const v2Method = readFileSync(new URL('../official-truth-at-method-v1/at-ch-v2-method-candidate.ts', import.meta.url), 'utf8')
  assert.match(server, /const APPROVED_COPY: AtApprovedVisitorCopy \| null = null/)
  assert.match(route, /if\(!dev&&!selectedAtVisitorProductionPresentation\(\)\)return reply\(200,empty\)/)
  assert.match(route, /if\(!dev&&!atChProductV1CustomerPublicationAllowed\(\)\)return reply\(200,empty\)/)
  assert.doesNotMatch(route, /atChProductV2CustomerPublicationAllowed/)
  assert.doesNotMatch(route, /presentAtChProductV2IsolatedSynthetic/)
  assert.match(page, /atApprovedCopy=\{selectedAtVisitorProductionPresentation\(\)\}/)
  assert.match(method, /Methode freigeben/)
  assert.match(selection, /JETNITY_OFFICIAL_AT_PRODUCTION_METHOD_OWNER_V2/)
  assert.match(human, /AT_CH_METHOD_V2_CANDIDATE/)
  assert.match(human, /const observedProductionV3Predecessor: HumanSnapshot \| null = null/)
  assert.match(human, /revision3 === 'selected' \? atChMethodV3Release\(observedProductionV3Predecessor\) : null/)
  assert.match(v2Method, /ab2b735bf53e21a83c447fe9cfefabd7ffc54406f68793d01acac421fd6c301e/)
  assert.match(v2Method, /fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778/)
  assert.match(v2Method, /2521a95cc70490decb12051b28f1e5d208b9429ffb589e2491b34ca110f62cbe/)
  assert.equal(AT_CH_METHOD_V2_CANDIDATE.method.status, 'NOT_APPROVED')
  assert.equal(AT_CH_PRODUCT_V1_CURRENT_SOURCES[0].sha256, AT_CH_PRODUCT_V2_CURRENT_SOURCES[0].sha256)
  assert.equal(atChProductV1CustomerPublicationAllowed(), false)
  assert.equal(atChProductV2CustomerPublicationAllowed(), false)
  for (const citizenshipCountryCodes of [['CH'], ['DE'], ['IN'], ['CH', 'DE'], ['CH', 'IN']]) {
    const input = readAtVisaInput({ destinationCountryCode: 'AT', citizenshipCountryCodes })
    assert.ok(input)
    const empty = presentAtVisaReadbacks(input, [], NOW)
    assert.equal(empty.cells.length, citizenshipCountryCodes.length)
    assert.ok(empty.cells.every(cell => cell.results.every(result => result.status === 'unavailable')))
  }
})
