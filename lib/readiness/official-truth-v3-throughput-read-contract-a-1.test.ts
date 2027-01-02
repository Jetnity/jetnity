import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createConnection, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import {
  AT_WHOLE_ORIGINALS, CARE_ID_BY_SLOT, CORE_SLOT_IDS, CUSTOMER_TOPICS, FR_F13512_ARCHIVE,
  HISTORICAL_ONLY, LAUNCH_CORE, LAUNCH_OPTIONAL, LAUNCH_SLOTS, OPTIONAL_SLOT_IDS, SLOT_BY_CARE_ID,
  THROUGHPUT_COUNTER, THROUGHPUT_ISSUE_REF, THROUGHPUT_READ_CONTRACT_SCHEMA,
  careIdsMatchLaunchSlots, topicPartitionCoversHistoricalTopics,
} from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/contract'
import {
  VISITOR_UNAVAILABLE_ANSWER, parseResearchReading, readThroughputVisitorContract, visitorContractStaysOff,
} from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/reader'
import { authorizedPassageContract, canonicalRuleText, checkPassageBinding, evaluateEvidence, formatPassageDiagnostic, normalizeOfficialHtml, PASSAGE_BINDING_CONTRACT, SECTION_STRUCTURE_METADATA_REQUIRED } from '../../scripts/db/official-truth-at-whole-originals-v3/passage-contract.mjs'
import { deriveDevPins } from '../../scripts/db/official-truth-at-whole-originals-v3/dev-pin-derivation.mjs'
import { DEV_SERVER_IDENTITY, EXPECTED_TARGET_ID, bindIsolatedTestSocket, hostedTargetAllowed, runBoundIntake, targetAllowed } from '../../scripts/db/official-truth-at-whole-originals-v3/intake-client.mjs'
import { ANNEX_VII_PARTS, CRLF_SHIFT_BYTES, ORIGINAL_IDENTITY_PINS, REQUIRED_CHECKER_FILES, SYNTHETIC_CANDIDATE_SHA256, WORK_CANDIDATE_PACKAGE_SHA256, assessCheckerGate, canonicalJson, checkBindingPackage, classifyLocalProof, compareCandidatePin, syntheticCandidateTemplate, syntheticWorkBodies, syntheticWorkTemplate, SYNTHETIC_WORK_PACKAGE_SHA256 } from '../../scripts/db/official-truth-at-whole-originals-v3/binding-check.mjs'

type BindingPackage = {
  contractVersion: string
  packageKind: string
  decisionRef: string | null
  approvalPin: string | null
  reviewStatus: string
  proofMode: 'synthetic' | 'work'
  inventory: string | null
  originals: Array<{ evidenceId: string, sourceUrl: string, legalState: string, editorialEdition: string, archiveRetrievedAt: string, sqlRetrievedAt: string, bytes: number, sha256: string }>
  parts: Array<{ partId: string, evidenceId: string, sectionId: string, paragraph: string | null, point: string, startOffset: number, endOffset: number, bytes: number, sha256: string }>
  rules: Array<{ ruleId: string, evidenceId: string, sectionId: string, scope: string, modality: string, completeness: string, reviewStatus: string, decisionRef: string | null, requiredParts: string[], requiredContexts: string[], deadlines: string[], conditions: string[], exceptions: string[] }>
  assignments: Array<{ ruleId: string, partId: string, contextId: string }>
}

const bindingCandidateWire = () => {
  const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
  const body = Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.')
  const fresh = (): BindingPackage => ({
    contractVersion: 'passage-binding-v1',
    packageKind: 'candidate',
    decisionRef: null,
    approvalPin: null,
    reviewStatus: 'CANDIDATE_NOT_AUTHORIZED',
    proofMode: 'synthetic',
    inventory: null,
    originals: [{
      evidenceId: 'SYN-1', sourceUrl: 'https://example.invalid/s', legalState: 'NOT_RUN', editorialEdition: 'synthetic',
      archiveRetrievedAt: '2026-12-03T00:00:00.500Z', sqlRetrievedAt: '2026-12-03T00:00:00Z', bytes: body.length, sha256: sha(body),
    }],
    parts: [
      { partId: 'A', evidenceId: 'SYN-1', sectionId: 's', paragraph: null, point: '1', startOffset: 5, endOffset: 14, bytes: 9, sha256: sha(body.subarray(5, 14)) },
      { partId: 'B', evidenceId: 'SYN-1', sectionId: 's', paragraph: null, point: '2', startOffset: 19, endOffset: 28, bytes: 9, sha256: sha(body.subarray(19, 28)) },
    ],
    rules: [{
      ruleId: 'R1', evidenceId: 'SYN-1', sectionId: 's', scope: 'synthetic-local', modality: 'recommendation',
      completeness: 'COMPLETE', reviewStatus: 'CANDIDATE_NOT_AUTHORIZED', decisionRef: null,
      requiredParts: ['A', 'B'], requiredContexts: ['scope'], deadlines: [], conditions: [], exceptions: [],
    }],
    assignments: [
      { ruleId: 'R1', partId: 'A', contextId: 'scope' },
      { ruleId: 'R1', partId: 'B', contextId: 'scope' },
    ],
  })
  const wire = (candidate: object, bodiesHex: Record<string, string> = { 'SYN-1': body.toString('hex') }, bodyPattern?: object) => JSON.stringify({
    mode: 'candidate', candidate, bodiesHex, ...(bodyPattern ? { bodyPattern } : {}),
  })
  const changed = Buffer.from(body)
  changed[0] = 0x42
  const digest = fresh()
  digest.parts[0].sha256 = 'ab'.repeat(32)
  const swapped = fresh()
  const firstSha = swapped.parts[0].sha256
  swapped.parts[0].sha256 = swapped.parts[1].sha256
  swapped.parts[1].sha256 = firstSha
  const stale = fresh()
  stale.contractVersion = 'passage-binding-v0'
  const forged = fresh()
  forged.decisionRef = 'TL-FORGED'
  const r14 = fresh()
  r14.rules[0].ruleId = 'R14'
  r14.rules[0].modality = 'duty'
  r14.rules[0].reviewStatus = 'PARTIAL_HOLD'
  r14.rules[0].completeness = 'HOLD'
  r14.rules[0].requiredParts = ['A']
  r14.assignments = [{ ruleId: 'R14', partId: 'A', contextId: 'scope' }]
  const r13 = fresh()
  r13.rules[0].ruleId = 'R13'
  r13.rules[0].scope = 'at-national'
  r13.rules[0].reviewStatus = 'PARTIAL_HOLD'
  r13.rules[0].completeness = 'HOLD'
  r13.rules[0].requiredParts = ['A']
  r13.assignments = [{ ruleId: 'R13', partId: 'A', contextId: 'scope' }]
  const partial = fresh()
  partial.rules[0].ruleId = 'R13'
  partial.rules[0].scope = 'wien-local'
  partial.rules[0].reviewStatus = 'PARTIAL_HOLD'
  partial.rules[0].completeness = 'HOLD'
  partial.rules[0].requiredParts = ['A']
  partial.assignments = [{ ruleId: 'R13', partId: 'A', contextId: 'scope' }]
  const missing = fresh()
  missing.assignments = [missing.assignments[0]]
  const clock = fresh()
  clock.originals[0].archiveRetrievedAt = '2026-12-03T00:00:00Z'
  const shifted = fresh()
  shifted.originals[0].evidenceId = 'SYN-ANNEX'
  shifted.parts = [{
    partId: 'P40', evidenceId: 'SYN-ANNEX', sectionId: 'Annex VII', paragraph: null, point: '6.1',
    startOffset: ANNEX_VII_PARTS.P40.startOffset - CRLF_SHIFT_BYTES,
    endOffset: ANNEX_VII_PARTS.P40.endOffset - CRLF_SHIFT_BYTES,
    bytes: ANNEX_VII_PARTS.P40.endOffset - ANNEX_VII_PARTS.P40.startOffset,
    sha256: sha(body.subarray(0, 9)),
  }]
  shifted.rules[0].requiredParts = ['P40']
  shifted.assignments = [{ ruleId: 'R1', partId: 'P40', contextId: 'scope' }]
  const crlf = Buffer.from('AAAA\r\nBBBB')
  const stripped = Buffer.from(Array.from(crlf).filter(byte => byte !== 0x0d))
  const crlfCandidate = fresh()
  crlfCandidate.originals[0].bytes = crlf.length
  crlfCandidate.originals[0].sha256 = sha(crlf)
  crlfCandidate.parts = [{ ...crlfCandidate.parts[0], startOffset: 5, endOffset: 9, bytes: 4, sha256: sha(stripped.subarray(5, 9)) }]
  crlfCandidate.rules[0].requiredParts = ['A']
  crlfCandidate.assignments = [{ ruleId: 'R1', partId: 'A', contextId: 'scope' }]
  const source = fresh()
  source.originals = [{
    evidenceId: 'K5-01', sourceUrl: 'https://example.invalid/other', legalState: 'NOT_RUN', editorialEdition: '2026-11-28',
    archiveRetrievedAt: '2026-11-28T22:51:46.250Z', sqlRetrievedAt: '2026-11-28T22:51:46Z',
    bytes: 282028, sha256: 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855',
  }]
  source.parts.forEach(part => { part.evidenceId = 'K5-01' })
  const inventory = fresh()
  inventory.inventory = 'k5-k6-five-originals'
  const fillLength = ANNEX_VII_PARTS.P42.endOffset
  const fill = Buffer.alloc(fillLength, 0x78)
  const annexParts = (['P40', 'P41', 'P42'] as const).map(partId => {
    const span = ANNEX_VII_PARTS[partId]
    return {
      partId, evidenceId: 'SYN-ANNEX', sectionId: 'Annex VII', paragraph: null, point: partId,
      startOffset: span.startOffset, endOffset: span.endOffset, bytes: span.endOffset - span.startOffset,
      sha256: sha(fill.subarray(span.startOffset, span.endOffset)),
    }
  })
  const annex = fresh()
  annex.originals = [{
    evidenceId: 'SYN-ANNEX', sourceUrl: 'https://example.invalid/annex', legalState: 'NOT_RUN', editorialEdition: 'synthetic',
    archiveRetrievedAt: '2026-12-03T00:00:00.100Z', sqlRetrievedAt: '2026-12-03T00:00:00Z',
    bytes: fill.length, sha256: sha(fill),
  }]
  annex.parts = annexParts
  annex.rules[0].requiredParts = ['P40', 'P41', 'P42']
  annex.assignments = annexParts.map(part => ({ ruleId: 'R1', partId: part.partId, contextId: 'scope' }))
  const syntheticHtml = '<section id="synthetic-binding"><p id="part-a">PART-A-TEXT.</p><p id="part-b">PART-B-TEXT.</p></section>'
  return [
    ['BINDING-CANDIDATE', wire(fresh())],
    ['BINDING-CANDIDATE', wire(fresh(), { 'SYN-1': changed.toString('hex') })],
    ['BINDING-CANDIDATE', wire(digest)],
    ['BINDING-CANDIDATE', wire(swapped)],
    ['BINDING-CANDIDATE', wire(crlfCandidate, { 'SYN-1': crlf.toString('hex') })],
    ['BINDING-CANDIDATE', wire(stale)],
    ['BINDING-CANDIDATE', wire(forged)],
    ['BINDING-CANDIDATE', wire(r14)],
    ['BINDING-CANDIDATE', wire(r13)],
    ['BINDING-CANDIDATE', wire(partial)],
    ['BINDING-CANDIDATE', wire(missing)],
    ['BINDING-CANDIDATE', wire(clock)],
    ['BINDING-CANDIDATE', wire(shifted, { 'SYN-ANNEX': body.toString('hex') })],
    ['BINDING-CANDIDATE', wire(source, {})],
    ['BINDING-CANDIDATE', wire(inventory)],
    ['BINDING-CANDIDATE', wire(annex, {}, { 'SYN-ANNEX': { octet: 0x78, length: fillLength } })],
    ['BINDING-CANDIDATE', wire({ ...fresh(), originals: [], parts: [], rules: [], assignments: [] })],
    ['BINDING-CANDIDATE', wire({ ...fresh(), parts: [{ ...fresh().parts[0], startOffset: -1, bytes: 15 }] })],
    ['BINDING-CANDIDATE', wire({ ...fresh(), parts: [{ ...fresh().parts[0], endOffset: fresh().parts[0].startOffset, bytes: 0, sha256: sha(Buffer.alloc(0)) }, fresh().parts[1]] })],
    ['BINDING-CANDIDATE', wire({ ...fresh(), rules: [{ ...fresh().rules[0], requiredParts: ['A'] }] })],
    ['BINDING-CANDIDATE', wire({ ...fresh(), rules: [{ ...fresh().rules[0], requiredParts: ['A', 'A'] }] })],
    ['BINDING-CANDIDATE', wire({ ...fresh(), rules: [{ ...fresh().rules[0], scope: 'at-national' }] })],
    ['BINDING-CANDIDATE', wire({ ...fresh(), rules: [{ ...fresh().rules[0], ruleId: 'k6_01_minor_consent_passage', scope: 'sämtliche-passherkünfte', modality: 'recommendation', completeness: 'HOLD', reviewStatus: 'PARTIAL_HOLD' }], assignments: fresh().assignments.map(item => ({ ...item, ruleId: 'k6_01_minor_consent_passage' })) })],
    ['BINDING-CANDIDATE', wire({ ...fresh(), rules: [{ ...fresh().rules[0], ruleId: 'R14', scope: 'header-einreise-sktv4d', modality: 'recommendation', completeness: 'HOLD', reviewStatus: 'PARTIAL_HOLD' }], assignments: fresh().assignments.map(item => ({ ...item, ruleId: 'R14' })) })],
    ['BINDING-CANDIDATE', JSON.stringify({ mode: 'authorized', evidenceId: 'K5-01', candidate: null, bodiesHex: {} })],
    ['BINDING-CANDIDATE', JSON.stringify({ mode: 'authorized', evidenceId: 'SYNTHETIC-BINDING-1', candidate: null, bodiesHex: { 'SYNTHETIC-BINDING-1': Buffer.from(syntheticHtml).toString('hex') } })],
  ] as const
}

const phase0Ci = { bytes: 53746, sha256: 'c0caf615d5fb00a9905bba326abe3056879d919165ef3690a4891e34f436c33d' }
const timeoutSuccessorCi = { bytes: 53746, sha256: 'e4d5b0d435ae324f9d960dfc0068655bfa991b9e97258fbf0564feee1039f840' }
const hostedPg17TimeoutSuccessorCi = { bytes: 53746, sha256: '3980d4c113f47f59af27085b41348529a7a5ddbd41037ea2adf16ef0685841ce' }
const selectorPredecessor = {
  'scripts/official-truth-v3-test-selection.mjs': { bytes: 11500, sha256: 'c5ce13acfe09dbceb40ff1b01118933de2709035023b524b78a7401e534dd82b' },
  'scripts/official-truth-v3-test-selection.test.mjs': { bytes: 15369, sha256: '1f3ae5dec55ff5b86cd59f97e0415f7b2c72f738e46fa33d97f9617429c5e204' },
} as const
const sha256 = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')

test('the 6+4 locator stays the existing map and the reader refuses an unbound input', () => {
  assert.equal(THROUGHPUT_COUNTER, 1358)
  assert.equal(THROUGHPUT_ISSUE_REF, '1319')
  assert.equal(topicPartitionCoversHistoricalTopics(), true)
  assert.equal(careIdsMatchLaunchSlots(), true)
  assert.deepEqual(CORE_SLOT_IDS, ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'])
  assert.equal(LAUNCH_OPTIONAL.length, OPTIONAL_SLOT_IDS.length)
  assert.equal(LAUNCH_CORE[0]?.topics.includes('entry_fees'), true)
  assert.equal(HISTORICAL_ONLY.includes('insurance'), true)
  assert.equal(CARE_ID_BY_SLOT.K1, 'K1_visa')
  assert.equal(SLOT_BY_CARE_ID.Z4_customs, 'Z4')
  assert.equal(CUSTOMER_TOPICS.length, 26)
  const originals = readFileSync('scripts/db/official-truth-at-whole-originals-v2/candidate.sql', 'utf8')
  for (const pin of AT_WHOLE_ORIGINALS) {
    assert.ok(originals.includes(pin.sha256), pin.sourceId)
    assert.ok(originals.includes(String(pin.bytes)), pin.sourceId)
    assert.ok(originals.includes(pin.url), pin.sourceId)
  }
  const followup = readFileSync('scripts/db/official-truth-followup-raw-originals-dev-1/install.sql', 'utf8')
  assert.ok(followup.includes(FR_F13512_ARCHIVE.sha256))
  assert.ok(followup.includes(String(FR_F13512_ARCHIVE.bytes)))
  assert.equal(FR_F13512_ARCHIVE.fullProfile, false)
  const core = readFileSync('scripts/db/official-truth-v3-throughput-read-contract-a-1/read-core.sql', 'utf8')
  const candidate = readFileSync('scripts/db/official-truth-v3-throughput-read-contract-a-1/candidate.sql', 'utf8')
  const readback = readFileSync('scripts/db/official-truth-v3-throughput-read-contract-a-1/readback.sql', 'utf8')
  const coreAncestor = { bytes: 33367, sha256: '68119228e96d7010b422ef299fdab47636bc418c9221368452fbb0cee43a9e2c' }
  const corePredecessor = { bytes: 42987, sha256: '27c75cf91d15c9b6717d306a22396225f8265b57fbe3d2f1680f6618150240e0' }
  const coreReviewed = { bytes: 24648, sha256: '9634a3ad66dfc82ca8a1aed390d1b05a5a7266187e3dc4d0af48aa709499506d' }
  assert.notEqual(coreReviewed.sha256, corePredecessor.sha256)
  assert.notEqual(corePredecessor.sha256, coreAncestor.sha256)
  assert.equal(Buffer.byteLength(core), coreReviewed.bytes)
  assert.equal(sha256(core), coreReviewed.sha256)
  assert.equal(candidate.includes(core), true)
  assert.equal(readback.includes(core), true)
  assert.equal(core.includes('v4.version_id'), false)
  assert.equal(core.includes('v4.citizenship_code'), false)
  assert.equal(core.includes('v4.destination_code'), false)
  assert.equal(core.includes('EU-/EWR- und Schweizer Staatsangehörige'), false)
  assert.equal(core.includes('v4.fact_id = 144'), true)
  assert.equal(core.includes('v4.source_batch_id = 151'), true)
  assert.equal(core.includes('v4.method_epoch = 2'), true)
  assert.equal(core.includes('Staatsangehörige der EU- und EWR -Staaten sowie der Schweiz benötigen für die Einreise und den Aufenthalt in Österreich kein Visum.'), true)
  assert.equal(core.includes('Welche Einreise- und Aufenthaltsbestimmungen gelten f&uuml;r EU-, EWR- und Schweizer Staatsangeh&ouml;rige?'), true)
  assert.equal(core.includes('90/180-Tage-Regel'), true)
  assert.equal(core.includes('LIMIT 1'), true)
  assert.equal(core.includes('AS MATERIALIZED'), true)
  assert.equal(core.includes('observed_at <= g.as_of'), true)
  assert.equal(core.includes('who_http_403_error_body_is_not_an_original'), true)
  assert.equal(core.includes('2938e9f1284180959e33ab1718d0793a72ff6e4cdb8108c34dcd14e69446de5c'), true)
  assert.equal(core.includes('k5_originals_not_in_authorized_read_path'), true)
  assert.equal(core.includes('k6_originals_not_in_authorized_read_path'), true)
  assert.equal(core.includes("careId','K4_health','qualifiedFact',false,'availability','unavailable'"), true)
  assert.equal(core.includes('k5_originals_not_in_authorized_read_path'), true)
  assert.equal(core.includes("position('drei Tagen'"), false)
  assert.equal(core.includes('k5_passage_incomplete'), false)
  const installContract = readFileSync('scripts/db/official-truth-at-whole-originals-v3/install.sql', 'utf8')
  const installCommit = readFileSync('scripts/db/official-truth-at-whole-originals-v3/install-commit.sql', 'utf8')
  assert.equal(installContract.includes('k5_01_s2_three_day_exception'), true)
  assert.equal(installContract.includes('7756026'), true)
  assert.equal(installContract.includes('5801920'), true)
  assert.equal(installContract.endsWith('ROLLBACK;\n'), true)
  assert.equal(installCommit.includes('CREATE TABLE official_v3_at_private.whole_originals_v3'), true)
  assert.equal(installCommit.endsWith('COMMIT;\n'), true)
  assert.equal(installCommit.includes('ALTER TABLE official_v3_at_private.whole_originals_v2'), false)
  assert.equal(installContract.includes('ALTER TABLE official_v3_at_private.whole_originals_v2'), false)
  assert.equal(installContract.includes('k5_k6_from_store_v3(text, timestamptz, text, text)'), true)
  assert.equal(core.includes('k6_originals_not_in_authorized_read_path'), true)
  assert.equal(core.includes('internal_border_control_status_not_run'), true)
  assert.equal(core.includes('= 6 THEN 1 ELSE 0 END'), true)
  assert.equal(readback.includes('AS read_window(passport, as_of)'), true)
  assert.equal(readback.includes("timestamptz '2026-11-29 00:00:00+00'"), true)
  assert.equal(readback.includes('2026-11-28 15:30:00+00'), false)
  assert.equal(readback.includes('2026-11-28 12:00:00+00'), false)
  assert.equal(readback.includes("statement_timeout = '5s'"), true)
  const archiveEnv = { ...process.env }
  delete archiveEnv.OFFICIAL_TRUTH_K4_K6_ARCHIVE
  const archiveCheck = spawnSync(process.execPath, ['scripts/db/official-truth-v3-throughput-read-contract-a-1/verify-private-k4-k6-originals.mjs'], {
    encoding: 'utf8',
    env: archiveEnv,
  })
  assert.equal(archiveCheck.status, 0, archiveCheck.stderr)
  assert.match(archiveCheck.stdout, /NOT_RUN private_archive_not_mounted/)
  for (const script of [
    'scripts/db/official-truth-at-whole-originals-v3/intake-client.mjs',
    'scripts/db/official-truth-at-whole-originals-v3/verify-passage-windows.mjs',
  ]) {
    const unmounted = spawnSync(process.execPath, [script], { encoding: 'utf8', env: archiveEnv })
    assert.equal(unmounted.status, 0, unmounted.stderr)
    assert.match(unmounted.stdout, /NOT_RUN private_archive_not_mounted/)
  }
  const unmountedBinding = spawnSync(process.execPath, ['scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.mjs'], {
    encoding: 'utf8',
    env: archiveEnv,
  })
  assert.equal(unmountedBinding.status, 3, unmountedBinding.stderr)
  assert.match(unmountedBinding.stdout, /NOT_RUN binding_candidate_not_mounted/)
  assert.equal(unmountedBinding.stdout.includes('technical_candidate_not_authorized'), false)
  const bindingDir = mkdtempSync(join(tmpdir(), 'binding-candidate-'))
  const bindingFile = join(bindingDir, 'candidate.json')
  writeFileSync(bindingFile, bindingCandidateWire()[0][1])
  const pinBytes = readFileSync('scripts/db/official-truth-at-whole-originals-v3/checker-file-pins.json')
  const headNow = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  const manifestFile = join(bindingDir, 'tl-manifest.json')
  writeFileSync(manifestFile, JSON.stringify({ exactHead: headNow, pinFileSha256: sha256(pinBytes) }))
  const withManifest = { ...archiveEnv, OFFICIAL_TRUTH_TL_MANIFEST: manifestFile, OFFICIAL_TRUTH_BINDING_SYNTHETIC: 'disposable' }
  const syntheticBinding = spawnSync(process.execPath, ['scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.mjs'], {
    encoding: 'utf8',
    env: { ...withManifest, OFFICIAL_TRUTH_BINDING_CANDIDATE: bindingFile },
  })
  assert.notEqual(syntheticBinding.status, 0)
  assert.equal(syntheticBinding.status, 2, syntheticBinding.stderr)
  const bindingReport = JSON.parse(syntheticBinding.stdout)
  assert.equal(bindingReport.legal, 'NOT_RUN')
  assert.equal(bindingReport.approvalPin, null)
  assert.equal(bindingReport.authorizedPinCount, 0)
  assert.equal(bindingReport.packageGap, 'technical_candidate_not_authorized')
  assert.equal(bindingReport.engines.equal, true)
  assert.equal(bindingReport.exactHead, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim())
  assert.equal(bindingReport.parts.length, 2)
  assert.equal(bindingReport.parts.every((part: { digestMatch: boolean }) => part.digestMatch), true)
  assert.equal(syntheticBinding.stdout.includes(bindingDir), false)
  assert.equal(bindingReport.workProof, false)
  assert.equal(bindingReport.synthetic, true)
  assert.equal(bindingReport.workOriginalProof, false)
  const faulty = JSON.parse(bindingCandidateWire()[0][1]) as { candidate: { parts: Array<{ startOffset: number, endOffset: number, bytes: number }> } }
  faulty.candidate.parts[0].startOffset = -1
  faulty.candidate.parts[0].bytes = faulty.candidate.parts[0].endOffset + 1
  const faultyFile = join(bindingDir, 'faulty.json')
  writeFileSync(faultyFile, JSON.stringify(faulty))
  const faultyRun = spawnSync(process.execPath, ['scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.mjs'], {
    encoding: 'utf8',
    env: { ...withManifest, OFFICIAL_TRUTH_BINDING_CANDIDATE: faultyFile },
  })
  assert.equal(faultyRun.status, 2, faultyRun.stderr)
  const faultyReport = JSON.parse(faultyRun.stdout)
  assert.equal(faultyReport.packageGap, 'passage_range_mismatch')
  assert.equal(faultyReport.engines.equal, true)
  assert.equal(faultyReport.workProof, false)
  const tenFields = [
    ['originals', 0, 'evidenceId', 'SYN-OTHER'],
    ['rules', 0, 'sectionId', 'other-section'],
    ['parts', 0, 'paragraph', 'Absatz 9'],
    ['originals', 0, 'legalState', 'NOT_RUN'],
    ['originals', 0, 'archiveRetrievedAt', '2026-12-03T00:00:00.999Z'],
    ['rules', 0, 'deadlines', ['drei Tage']],
    ['rules', 0, 'conditions', ['nur lokal']],
    ['rules', 0, 'exceptions', ['keine']],
    ['rules', 0, 'scope', 'synthetic-local'],
    ['rules', 0, 'completeness', 'COMPLETE'],
  ] as const
  for (const [collection, index, field, value] of tenFields) {
    const mutated = syntheticCandidateTemplate()
    const target = mutated[collection][index] as Record<string, unknown>
    if (field === 'legalState') target.legalState = 'RUN'
    else if (field === 'scope') target.scope = 'at-national'
    else if (field === 'completeness') target.completeness = 'HOLD'
    else target[field] = value
    assert.notEqual(checkBindingPackage({ mode: 'candidate', candidate: mutated, bodies: { 'SYN-1': Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.') } }).gap, 'technical_candidate_not_authorized', field)
  }
  const template = syntheticCandidateTemplate()
  for (const [collection, index, field] of [['parts', 0, 'paragraph'], ['rules', 0, 'evidenceId'], ['originals', 0, 'editorialEdition'], ['assignments', 0, 'contextId']] as const) {
    const mutated = syntheticCandidateTemplate()
    const target = mutated[collection][index] as Record<string, unknown>
    target[field] = field === 'contextId' ? 'deadline' : `${target[field] ?? ''}-changed`
    assert.notEqual(checkBindingPackage({ mode: 'candidate', candidate: mutated, bodies: { 'SYN-1': Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.') } }).gap, 'technical_candidate_not_authorized', `${collection}.${field}`)
  }
  const missingField = syntheticCandidateTemplate()
  delete (missingField.parts[0] as { paragraph?: string | null }).paragraph
  assert.equal(checkBindingPackage({ mode: 'candidate', candidate: missingField, bodies: { 'SYN-1': Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.') } }).gap, 'contract_field_mismatch')
  const extraField = syntheticCandidateTemplate() as { note?: string }
  extraField.note = 'extra'
  assert.equal(checkBindingPackage({ mode: 'candidate', candidate: extraField, bodies: { 'SYN-1': Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.') } }).gap, 'contract_field_mismatch')
  const wrongType = syntheticCandidateTemplate()
  wrongType.parts[0].startOffset = '5' as unknown as number
  assert.equal(checkBindingPackage({ mode: 'candidate', candidate: wrongType, bodies: { 'SYN-1': Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.') } }).gap, 'contract_field_mismatch')
  const duplicate = bindingCandidateWire()[0][1].replace('"proofMode":"synthetic"', '"proofMode":"synthetic","proofMode":"work"')
  assert.equal(evaluateEvidence('BINDING-CANDIDATE', duplicate).gap, 'contract_field_mismatch')
  const workCandidate = syntheticWorkTemplate()
  const workBodies = syntheticWorkBodies()
  assert.equal(workCandidate.parts.length, 45)
  assert.equal(workCandidate.rules.length, 16)
  assert.equal(workCandidate.assignments.length, 109)
  assert.equal(checkBindingPackage({ mode: 'candidate', candidate: workCandidate, bodies: workBodies }).gap, 'candidate_identity_mismatch')
  assert.equal(WORK_CANDIDATE_PACKAGE_SHA256, 'f7bbbb519140a02b070f0474efbd2e01a541c4ee241a510bf470f77e1a7fa5ad')
  assert.notEqual(SYNTHETIC_WORK_PACKAGE_SHA256, WORK_CANDIDATE_PACKAGE_SHA256)
  assert.equal(canonicalJson(template).includes('"archiveRetrievedAt"'), true)
  const workFile = join(bindingDir, 'work.json')
  writeFileSync(workFile, JSON.stringify({ mode: 'candidate', candidate: workCandidate, bodiesHex: Object.fromEntries(Object.entries(workBodies).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')])) }))
  const workRun = spawnSync(process.execPath, [join(process.cwd(), 'scripts/db/official-truth-at-whole-originals-v3/verify-binding-precheck.mjs')], {
    encoding: 'utf8',
    cwd: '/tmp',
    env: { ...withManifest, OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile, OFFICIAL_TRUTH_CHECKER_DIR: bindingDir },
  })
  assert.equal(workRun.status, 2, workRun.stderr || workRun.stdout)
  const workReport = JSON.parse(workRun.stdout)
  assert.equal(workReport.synthetic, true)
  assert.equal(workReport.workOriginalProof, false)
  assert.equal(workReport.technicalMeasurement, false)
  assert.equal(workReport.identityConfirmed, false)
  assert.equal(workReport.expectedCandidatePin, WORK_CANDIDATE_PACKAGE_SHA256)
  assert.equal(workReport.measuredCandidateSha256, SYNTHETIC_WORK_PACKAGE_SHA256)
  assert.notEqual(workReport.measuredCandidateSha256, workReport.expectedCandidatePin)
  assert.equal(workReport.packageGap, 'candidate_identity_mismatch')
  assert.equal(workReport.legal, 'NOT_RUN')
  assert.equal(workReport.approvalPin, null)
  assert.equal(workReport.authorizedPinCount, 0)
  assert.equal(workReport.checkerPinsMatch, true)
  const isolatedDir = mkdtempSync(join(process.cwd(), '.isolated-synthetic-pin-'))
  try {
    const sourceDir = join(process.cwd(), 'scripts/db/official-truth-at-whole-originals-v3')
    for (const name of ['binding-check.mjs', 'verify-binding-candidate.py', 'verify-binding-candidate.mjs', 'verify-binding-precheck.mjs']) {
      let text = readFileSync(join(sourceDir, name), 'utf8')
      if (name === 'binding-check.mjs' || name === 'verify-binding-candidate.py') {
        assert.equal(text.includes(WORK_CANDIDATE_PACKAGE_SHA256), true, name)
        text = text.replaceAll(WORK_CANDIDATE_PACKAGE_SHA256, SYNTHETIC_WORK_PACKAGE_SHA256)
        assert.equal(text.includes(WORK_CANDIDATE_PACKAGE_SHA256), false, name)
      }
      writeFileSync(join(isolatedDir, name), text)
    }
    assert.ok(readFileSync(join(sourceDir, 'binding-check.mjs'), 'utf8').includes(WORK_CANDIDATE_PACKAGE_SHA256))
    const isolatedPins = Object.fromEntries(['binding-check.mjs', 'verify-binding-candidate.mjs', 'verify-binding-candidate.py'].map(name => [name, sha256(readFileSync(join(isolatedDir, name)))]))
    const isolatedPinText = `${JSON.stringify({ files: isolatedPins }, null, 2)}\n`
    writeFileSync(join(isolatedDir, 'checker-file-pins.json'), isolatedPinText)
    const isolatedManifest = join(isolatedDir, 'tl-manifest.json')
    writeFileSync(isolatedManifest, JSON.stringify({ exactHead: headNow, pinFileSha256: sha256(isolatedPinText) }))
    const isolatedPositive = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '--eval', `
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
const mod = await import(pathToFileURL(process.argv[1]).href)
const payload = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const bodies = Object.fromEntries(Object.entries(payload.bodiesHex).map(([id, hex]) => [id, Buffer.from(hex, 'hex')]))
const verdict = mod.checkBindingPackage({ mode: 'candidate', candidate: payload.candidate, bodies })
process.stdout.write(JSON.stringify({ gap: verdict.gap, legal: verdict.legal, approvalPin: verdict.approvalPin, authorizedPinCount: verdict.authorizedPinCount }))
`, join(isolatedDir, 'binding-check.mjs'), workFile], { encoding: 'utf8' }))
    assert.equal(isolatedPositive.gap, 'technical_candidate_not_authorized')
    assert.equal(isolatedPositive.legal, 'NOT_RUN')
    assert.equal(isolatedPositive.approvalPin, null)
    assert.equal(isolatedPositive.authorizedPinCount, 0)
    const isolatedPython = execFileSync('python3', ['-c', `
import json, sys
from importlib.machinery import SourceFileLoader
mod = SourceFileLoader('isolated_verifier', sys.argv[1]).load_module()
payload = json.loads(sys.stdin.read())
bodies = {key: bytes.fromhex(value) for key, value in payload['bodiesHex'].items()}
if mod.WORK_CANDIDATE_PACKAGE_SHA256 != payload['syntheticPin']:
    raise SystemExit('synthetic pin was not isolated')
print(mod.candidate_gap(payload['candidate'], bodies))
`, join(isolatedDir, 'verify-binding-candidate.py')], {
      input: JSON.stringify({
        candidate: workCandidate,
        syntheticPin: SYNTHETIC_WORK_PACKAGE_SHA256,
        bodiesHex: Object.fromEntries(Object.entries(workBodies).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')])),
      }),
      encoding: 'utf8',
    }).trim()
    assert.equal(isolatedPython, 'technical_candidate_not_authorized')
    const isolatedRun = spawnSync(process.execPath, [join(isolatedDir, 'verify-binding-precheck.mjs')], {
      encoding: 'utf8',
      cwd: '/tmp',
      env: {
        ...archiveEnv,
        OFFICIAL_TRUTH_BINDING_SYNTHETIC: 'disposable',
        OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile,
        OFFICIAL_TRUTH_TL_MANIFEST: isolatedManifest,
        OFFICIAL_TRUTH_CHECKER_PINS: join(isolatedDir, 'checker-file-pins.json'),
      },
    })
    assert.equal(isolatedRun.status, 0, isolatedRun.stderr || isolatedRun.stdout)
    const isolatedReport = JSON.parse(isolatedRun.stdout)
    assert.equal(isolatedReport.synthetic, true)
    assert.equal(isolatedReport.workOriginalProof, false)
    assert.equal(isolatedReport.packageGap, 'technical_candidate_not_authorized')
    assert.equal(isolatedReport.identityConfirmed, true)
    assert.equal(isolatedReport.legal, 'NOT_RUN')
    assert.equal(isolatedReport.approvalPin, null)
    assert.equal(isolatedReport.authorizedPinCount, 0)
    assert.equal(isolatedReport.expectedCandidatePin, SYNTHETIC_WORK_PACKAGE_SHA256)
    assert.equal(isolatedReport.measuredCandidateSha256, SYNTHETIC_WORK_PACKAGE_SHA256)
  } finally {
    rmSync(isolatedDir, { recursive: true, force: true })
  }
  const realMeasurement = classifyLocalProof({
    synthetic: false, proofMode: 'work', packageGap: 'candidate_identity_unbound', enginesEqual: true,
    integrityAfter: true, integrityBefore: true, originalsComplete: true, digestCount: 45, digestsMatch: true,
    assignmentCount: 109, assignmentsBound: true, ruleCount: 16, authorizedPinCount: 0, gateOk: true, checkerPinsMatch: true,
  })
  assert.equal(realMeasurement.exitCode, 0)
  assert.equal(realMeasurement.workOriginalProof, true)
  assert.equal(realMeasurement.technicalMeasurement, true)
  const syntheticClaim = classifyLocalProof({
    synthetic: true, proofMode: 'work', packageGap: 'technical_candidate_not_authorized', enginesEqual: true,
    integrityAfter: true, integrityBefore: false, originalsComplete: true, digestCount: 45, digestsMatch: true,
    assignmentCount: 109, assignmentsBound: true, ruleCount: 16, authorizedPinCount: 0, gateOk: true, checkerPinsMatch: true,
  })
  assert.equal(syntheticClaim.workOriginalProof, false)
  assert.equal(syntheticClaim.exitCode, 0)
  const wrongHeadFile = join(bindingDir, 'wrong-head.json')
  writeFileSync(wrongHeadFile, JSON.stringify({ exactHead: '0123456789abcdef0123456789abcdef01234567', pinFileSha256: sha256(pinBytes) }))
  const wrongHeadRun = spawnSync(process.execPath, ['scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.mjs'], {
    encoding: 'utf8',
    env: { ...archiveEnv, OFFICIAL_TRUTH_BINDING_SYNTHETIC: 'disposable', OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile, OFFICIAL_TRUTH_TL_MANIFEST: wrongHeadFile },
  })
  assert.equal(wrongHeadRun.status, 2, wrongHeadRun.stdout)
  assert.equal(JSON.parse(wrongHeadRun.stdout).gap, 'exact_head_mismatch')
  const stalePin = join(bindingDir, 'stale-pin.json')
  writeFileSync(stalePin, JSON.stringify({ exactHead: headNow, pinFileSha256: 'ab'.repeat(32) }))
  const changedFileRun = spawnSync(process.execPath, ['scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.mjs'], {
    encoding: 'utf8',
    env: { ...archiveEnv, OFFICIAL_TRUTH_BINDING_SYNTHETIC: 'disposable', OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile, OFFICIAL_TRUTH_TL_MANIFEST: stalePin },
  })
  assert.equal(changedFileRun.status, 2, changedFileRun.stdout)
  assert.equal(JSON.parse(changedFileRun.stdout).gap, 'tl_pin_file_mismatch')
  const hashes = Object.fromEntries(REQUIRED_CHECKER_FILES.map(name => [name, sha256(readFileSync(`scripts/db/official-truth-at-whole-originals-v3/${name}`))]))
  assert.equal(assessCheckerGate({ pinFiles: {}, manifest: { exactHead: headNow, pinFileSha256: sha256(pinBytes) }, actualHashes: hashes, actualHead: headNow, pinFileSha256: sha256(pinBytes) }).reason, 'checker_pins_empty')
  assert.equal(assessCheckerGate({ pinFiles: { 'binding-check.mjs': hashes['binding-check.mjs'] }, manifest: { exactHead: headNow, pinFileSha256: sha256(pinBytes) }, actualHashes: hashes, actualHead: headNow, pinFileSha256: sha256(pinBytes) }).reason, 'checker_pins_incomplete')
  assert.equal(assessCheckerGate({ pinFiles: { ...hashes, 'extra.mjs': 'cd'.repeat(32) }, manifest: { exactHead: headNow, pinFileSha256: sha256(pinBytes) }, actualHashes: hashes, actualHead: headNow, pinFileSha256: sha256(pinBytes) }).reason, 'checker_pins_extra')
  assert.equal(assessCheckerGate({ pinFiles: { ...hashes, 'binding-check.mjs': 'ab'.repeat(32) }, manifest: { exactHead: headNow, pinFileSha256: sha256(pinBytes) }, actualHashes: hashes, actualHead: headNow, pinFileSha256: sha256(pinBytes) }).reason, 'checker_file_mismatch')
  const runPinned = (pinDocument: unknown, manifestDocument: { exactHead: string, pinFileSha256: string } | null) => {
    const pinFile = join(bindingDir, `pin-${Math.random().toString(16).slice(2)}.json`)
    writeFileSync(pinFile, typeof pinDocument === 'string' ? pinDocument : JSON.stringify(pinDocument))
    const manifestPath = join(bindingDir, `manifest-${Math.random().toString(16).slice(2)}.json`)
    if (manifestDocument) writeFileSync(manifestPath, JSON.stringify(manifestDocument))
    return spawnSync(process.execPath, ['scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.mjs'], {
      encoding: 'utf8',
      env: {
        ...archiveEnv,
        OFFICIAL_TRUTH_BINDING_SYNTHETIC: 'disposable',
        OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile,
        OFFICIAL_TRUTH_CHECKER_PINS: pinFile,
        ...(manifestDocument ? { OFFICIAL_TRUTH_TL_MANIFEST: manifestPath } : {}),
      },
    })
  }
  const pinDigest = (document: unknown) => sha256(typeof document === 'string' ? document : JSON.stringify(document))
  const expectPinGap = (pinDocument: unknown, gap: string) => {
    const run = runPinned(pinDocument, { exactHead: headNow, pinFileSha256: pinDigest(pinDocument) })
    assert.equal(run.status, 2, run.stderr || run.stdout)
    assert.equal(JSON.parse(run.stdout).gap, gap)
    assert.equal(JSON.parse(run.stdout).workOriginalProof, false)
  }
  expectPinGap({ files: {} }, 'checker_pins_empty')
  expectPinGap({ files: { 'binding-check.mjs': hashes['binding-check.mjs'] } }, 'checker_pins_incomplete')
  expectPinGap({ files: { ...hashes, 'extra.mjs': 'cd'.repeat(32) } }, 'checker_pins_extra')
  expectPinGap({ files: { ...hashes, 'binding-check.mjs': 'ab'.repeat(32) } }, 'checker_file_mismatch')
  expectPinGap('{', 'checker_pins_invalid')
  const missingPin = spawnSync(process.execPath, ['scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.mjs'], {
    encoding: 'utf8',
    env: { ...archiveEnv, OFFICIAL_TRUTH_BINDING_SYNTHETIC: 'disposable', OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile, OFFICIAL_TRUTH_CHECKER_PINS: join(bindingDir, 'missing-pins.json'), OFFICIAL_TRUTH_TL_MANIFEST: manifestFile },
  })
  assert.equal(missingPin.status, 2, missingPin.stderr || missingPin.stdout)
  assert.equal(JSON.parse(missingPin.stdout).gap, 'checker_pins_missing')
  const noManifest = spawnSync(process.execPath, ['scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.mjs'], {
    encoding: 'utf8',
    env: { ...archiveEnv, OFFICIAL_TRUTH_BINDING_SYNTHETIC: 'disposable', OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile },
  })
  assert.equal(noManifest.status, 2, noManifest.stderr || noManifest.stdout)
  assert.equal(JSON.parse(noManifest.stdout).gap, 'tl_manifest_unbound')
  assert.equal(compareCandidatePin(workCandidate, SYNTHETIC_WORK_PACKAGE_SHA256), null)
  assert.equal(compareCandidatePin(workCandidate, WORK_CANDIDATE_PACKAGE_SHA256), 'candidate_identity_mismatch')
  assert.equal(compareCandidatePin({ ...workCandidate, reviewStatus: 'PASS' }, SYNTHETIC_WORK_PACKAGE_SHA256), 'candidate_identity_mismatch')
  assert.equal(compareCandidatePin(workCandidate, null), 'candidate_identity_unbound')
  assert.equal(compareCandidatePin(workCandidate, SYNTHETIC_CANDIDATE_SHA256), 'candidate_identity_mismatch')
  const suppliedPin = { ...workCandidate, expectedSha256: WORK_CANDIDATE_PACKAGE_SHA256 }
  assert.equal(checkBindingPackage({ mode: 'candidate', candidate: suppliedPin, bodies: workBodies }).gap, 'contract_field_mismatch')
  const keyPaths = (value: unknown, path: Array<string | number> = [], out: Array<Array<string | number>> = []) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => keyPaths(item, path.concat(index), out))
      return out
    }
    if (value && typeof value === 'object') {
      for (const key of Object.keys(value)) {
        out.push(path.concat(key))
        const child = (value as Record<string, unknown>)[key]
        if (child && typeof child === 'object') keyPaths(child, path.concat(key), out)
      }
    }
    return out
  }
  const setPath = (root: unknown, path: Array<string | number>, next: unknown) => {
    const copy = structuredClone(root) as Record<string, unknown>
    let cursor = copy as unknown
    for (let index = 0; index < path.length - 1; index += 1) cursor = (cursor as Record<string | number, unknown>)[path[index]]
    ;(cursor as Record<string | number, unknown>)[path[path.length - 1]] = next
    return copy
  }
  const valueMutation = (value: unknown) => value === null ? 'mutated' : typeof value === 'string' ? `${value}#mut` : typeof value === 'number' ? value + 1 : Array.isArray(value) ? value.concat(['mutated']) : value
  const typeMutation = (value: unknown) => typeof value === 'string' ? 1 : typeof value === 'number' ? '1' : value === null ? 1 : Array.isArray(value) ? 'array' : { bad: true }
  const mutationBundles = [
    { name: 'small', template: syntheticCandidateTemplate(), bodies: { 'SYN-1': Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.') }, count: 56 },
    { name: 'work', template: workCandidate, bodies: workBodies, count: 991 },
  ]
  const pythonLines: string[] = []
  const pythonExpected: string[] = []
  for (const bundle of mutationBundles) {
    const paths = keyPaths(bundle.template)
    assert.equal(paths.length, bundle.count, bundle.name)
    for (const path of paths) {
      let current: unknown = bundle.template
      for (const part of path) current = (current as Record<string | number, unknown>)[part]
      for (const next of [valueMutation(current), typeMutation(current)]) {
        const candidate = setPath(bundle.template, path, next)
        const gap = checkBindingPackage({ mode: 'candidate', candidate, bodies: bundle.bodies }).gap
        assert.notEqual(gap, 'technical_candidate_not_authorized', `${bundle.name}:${path.join('.')}`)
        pythonExpected.push(gap)
        pythonLines.push(JSON.stringify({ candidate, bodiesHex: Object.fromEntries(Object.entries(bundle.bodies).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')])) }))
      }
    }
  }
  const pointNumber = setPath(syntheticCandidateTemplate(), ['parts', 0, 'point'], 1)
  assert.equal(checkBindingPackage({ mode: 'candidate', candidate: pointNumber, bodies: { 'SYN-1': Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.') } }).gap, 'contract_field_mismatch')
  const pythonMutations = execFileSync('python3', ['-c', `
import json, sys
from importlib.machinery import SourceFileLoader
mod = SourceFileLoader('binding_verifier', 'scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.py').load_module()
for line in sys.stdin:
    payload = json.loads(line)
    bodies = {key: bytes.fromhex(value) for key, value in payload['bodiesHex'].items()}
    print(mod.candidate_gap(payload['candidate'], bodies))
`], { input: pythonLines.join('\n') + '\n', encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  pythonMutations.trim().split('\n').forEach((gap, index) => assert.equal(gap, pythonExpected[index], String(index)))
  const catalogCandidate = (change: (original: { sourceUrl: string, sqlRetrievedAt: string, editorialEdition: string, bytes: number, sha256: string, archiveRetrievedAt: string, evidenceId: string }) => void) => {
    const pin = ORIGINAL_IDENTITY_PINS['K5-01']
    const candidate = syntheticCandidateTemplate()
    Object.assign(candidate.originals[0], {
      evidenceId: 'K5-01', sourceUrl: pin.sourceUrl, editorialEdition: pin.editorialEdition,
      archiveRetrievedAt: '2026-11-28T22:51:46.100Z', sqlRetrievedAt: pin.sqlRetrievedAt, bytes: pin.bytes, sha256: pin.sha256,
    })
    change(candidate.originals[0])
    return candidate
  }
  const pythonOne = (candidate: ReturnType<typeof syntheticCandidateTemplate>) => execFileSync('python3', ['-c', `
import json, sys
from importlib.machinery import SourceFileLoader
mod = SourceFileLoader('binding_verifier', 'scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.py').load_module()
candidate = json.loads(sys.stdin.read())
print(mod.candidate_gap(candidate, {}))
`], { input: JSON.stringify(candidate), encoding: 'utf8' }).trim()
  for (const [name, candidate, gap] of [
    ['source', catalogCandidate(original => { original.sourceUrl = 'https://example.invalid/other' }), 'source_changed'],
    ['sql-time', catalogCandidate(original => { original.archiveRetrievedAt = '2026-11-28T22:51:47.100Z'; original.sqlRetrievedAt = '2026-11-28T22:51:47Z' }), 'sql_retrieved_at_mismatch'],
    ['edition', catalogCandidate(original => { original.editorialEdition = '1999-01-01' }), 'contract_field_mismatch'],
    ['bytes', catalogCandidate(original => { original.bytes = original.bytes + 1 }), 'contract_field_mismatch'],
    ['sha', catalogCandidate(original => { original.sha256 = 'ab'.repeat(32) }), 'contract_field_mismatch'],
  ] as const) {
    assert.equal(checkBindingPackage({ mode: 'candidate', candidate, bodies: {} }).gap, gap, name)
    assert.equal(pythonOne(candidate), gap, name)
  }
  const largeWire = JSON.stringify({ mode: 'candidate', candidate: workCandidate, bodiesHex: Object.fromEntries(Object.entries(workBodies).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')])) })
  assert.ok(Buffer.byteLength(largeWire) > 4000)
  for (const wire of [
    largeWire.replace('"proofMode":"work"', '"proofMode":"work","proofMode":"work"'),
    largeWire.replace('"proofMode":"work"', '"proofMode":"work","\\u0070roofMode":"work"'),
  ]) {
    assert.equal(evaluateEvidence('BINDING-CANDIDATE', wire).gap, 'contract_field_mismatch')
    assert.equal(execFileSync('python3', ['-c', `
import sys
from importlib.machinery import SourceFileLoader
mod = SourceFileLoader('binding_verifier', 'scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.py').load_module()
print('contract_field_mismatch' if mod.duplicate_json_keys(sys.stdin.read()) else 'accepted')
`], { input: wire, encoding: 'utf8' }).trim(), 'contract_field_mismatch')
  }
  const checkerSource = 'scripts/db/official-truth-at-whole-originals-v3'
  const originalDigests = Object.fromEntries(REQUIRED_CHECKER_FILES.map(name => [name, sha256(readFileSync(`${checkerSource}/${name}`))]))
  const manifestBefore = readFileSync(manifestFile)
  const runExecuted = (dir: string) => {
    const pinBefore = readFileSync(`${dir}/checker-file-pins.json`)
    const run = spawnSync(process.execPath, [`${dir}/verify-binding-candidate.mjs`], {
      encoding: 'utf8',
      env: { ...withManifest, OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile, OFFICIAL_TRUTH_CHECKER_PINS: `${dir}/checker-file-pins.json` },
    })
    assert.equal(readFileSync(manifestFile).equals(manifestBefore), true)
    assert.equal(readFileSync(`${dir}/checker-file-pins.json`).equals(pinBefore), true)
    for (const name of REQUIRED_CHECKER_FILES) assert.equal(sha256(readFileSync(`${checkerSource}/${name}`)), originalDigests[name])
    return run
  }
  const freshCopy = () => {
    const dir = mkdtempSync(join(bindingDir, 'executed-'))
    for (const name of [...REQUIRED_CHECKER_FILES, 'checker-file-pins.json', 'verify-binding-precheck.mjs']) copyFileSync(`${checkerSource}/${name}`, `${dir}/${name}`)
    return dir
  }
  const missingCopy = freshCopy()
  rmSync(`${missingCopy}/binding-check.mjs`)
  const missingRun = runExecuted(missingCopy)
  assert.equal(missingRun.status, 2, missingRun.stderr || missingRun.stdout)
  assert.equal(JSON.parse(missingRun.stdout).gap, 'checker_file_missing')
  const unreadableCopy = freshCopy()
  rmSync(`${unreadableCopy}/verify-binding-candidate.py`)
  mkdirSync(`${unreadableCopy}/verify-binding-candidate.py`)
  const unreadableRun = runExecuted(unreadableCopy)
  assert.equal(unreadableRun.status, 2, unreadableRun.stderr || unreadableRun.stdout)
  assert.equal(JSON.parse(unreadableRun.stdout).gap, 'checker_file_unreadable')
  const manipulatedCopy = freshCopy()
  writeFileSync(`${manipulatedCopy}/binding-check.mjs`, readFileSync(`${manipulatedCopy}/binding-check.mjs`, 'utf8') + '\n')
  const manipulatedRun = runExecuted(manipulatedCopy)
  assert.equal(manipulatedRun.status, 2, manipulatedRun.stderr || manipulatedRun.stdout)
  assert.equal(JSON.parse(manipulatedRun.stdout).gap, 'checker_file_mismatch')
  const markedCopy = freshCopy()
  const markPath = `${markedCopy}/import-mark.txt`
  writeFileSync(`${markedCopy}/binding-check.mjs`, `import { writeFileSync } from 'node:fs'\nwriteFileSync(new URL('./import-mark.txt', import.meta.url), 'marked')\n${readFileSync(`${markedCopy}/binding-check.mjs`, 'utf8')}`)
  const markedRun = spawnSync(process.execPath, [`${markedCopy}/verify-binding-precheck.mjs`], {
    encoding: 'utf8',
    cwd: '/tmp',
    env: { ...withManifest, OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile, OFFICIAL_TRUTH_CHECKER_PINS: `${markedCopy}/checker-file-pins.json` },
  })
  assert.equal(markedRun.status, 2, markedRun.stderr || markedRun.stdout)
  assert.equal(JSON.parse(markedRun.stdout).gap, 'checker_file_mismatch')
  assert.equal(existsSync(markPath), false)
  const directCopy = freshCopy()
  const directMark = `${directCopy}/import-mark.txt`
  writeFileSync(`${directCopy}/binding-check.mjs`, `import { writeFileSync } from 'node:fs'\nwriteFileSync(new URL('./import-mark.txt', import.meta.url), 'marked')\n${readFileSync(`${directCopy}/binding-check.mjs`, 'utf8')}`)
  const directRun = spawnSync(process.execPath, [`${directCopy}/verify-binding-candidate.mjs`], {
    encoding: 'utf8',
    cwd: '/tmp',
    env: { ...withManifest, OFFICIAL_TRUTH_BINDING_CANDIDATE: workFile, OFFICIAL_TRUTH_CHECKER_PINS: `${directCopy}/checker-file-pins.json` },
  })
  assert.equal(directRun.status, 2, directRun.stderr || directRun.stdout)
  assert.equal(existsSync(directMark), false)
  rmSync(bindingDir, { recursive: true, force: true })
  const encoded = normalizeOfficialHtml('<nav>drei Tage</nav><p>&#167;&nbsp;2 Wohnung f&uuml;r drei Tage.</p>')
  assert.equal(encoded.includes('<nav>'), false)
  assert.match(encoded, /§ 2 Wohnung für drei Tage/)
  assert.equal(normalizeOfficialHtml('<script>drei Tage</script><p>§ 2 Wohnung drei Tage.</p>'), normalizeOfficialHtml('<p>§ 2 Wohnung drei Tage.</p>'))
  assert.equal(evaluateEvidence('K6-01', '<p>Es wird empfohlen, den Reisepass noch gültig zu halten. Ein Reisedokument wird empfohlen.</p>').gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K5-03', '<h2>Gästeverzeichnis</h2><p>Die Ortstaxe ist fällig.</p>').gap, 'passage_binding_open')
  const negatedTax = evaluateEvidence('K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch zu führen.</p><p>Die Ortstaxe von Wien gilt nicht.</p></div>')
  assert.equal(negatedTax.rules.find((rule: { id: string }) => rule.id === 'k5_03_ortstaxe_sentence')?.status, 'HOLD')
  const lateNegation = evaluateEvidence('K5-01', '<p>§ 3 Eine Anmeldung binnen drei Tagen ist nicht erforderlich.</p>')
  assert.equal(lateNegation.rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.equal(lateNegation.approvalPin, null)
  assert.equal(lateNegation.passageSha256, null)
  const lines = formatPassageDiagnostic('K5-03', negatedTax)
  assert.match(lines[0] ?? '', /legal=NOT_RUN/)
  assert.match(lines.join('\n'), /role=NOT_RUN/)
  assert.match(lines.join('\n'), /legal_pass=0/)
  assert.equal(lines.join('\n').includes('nicht nach lokalem Recht'), false)
  assert.match(lines.at(-1) ?? '', /real_original_extraction=NOT_RUN/)
  assert.equal(negatedTax.rules.every((rule: { spans: unknown[] }) => rule.spans.length === 0), true)
  assert.equal(negatedTax.gap, 'passage_binding_open')
  assert.equal(negatedTax.legal, 'NOT_RUN')
  assert.equal(negatedTax.passage, null)
  assert.equal(negatedTax.approvalPin, null)
  assert.equal(evaluateEvidence('K6-02', '<p>Article 320 Where border control at internal borders is reintroduced, the relevant provisions apply.</p>').rules.find((rule: { id: string }) => rule.id === 'k6_02_article_32_internal_borders')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K6-02', '<p>Article 32ä Where border control at internal borders is reintroduced, the relevant provisions apply. Article 33 End.</p>').rules.find((rule: { id: string }) => rule.id === 'k6_02_article_32_internal_borders')?.status, 'HOLD')
  const underscore = evaluateEvidence('K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 3</h5><p>(1) Die Anmeldung erfolgt innerhalb dreier Tage nach der Unterkunftnahme, Status not_applicable.</p>')
  assert.equal(underscore.rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 3</h5><p>(1) Die Anmeldung ist not applicable und nennt keine Unterkunftnahme.</p>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', '<p>Vgl. § 3 Die Anmeldung erfolgt innerhalb dreier Tage nach der Unterkunftnahme.</p>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', '<p>Hinweis zu § 3 Die Anmeldung erfolgt innerhalb dreier Tage nach der Unterkunftnahme.</p>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K6-02', '<p>Annex VII 6.10 Accompanied minors. 6.20 Custody. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>').rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  const prefixedPoint = evaluateEvidence('K6-02', '<p>Annex VII 16.1 Accompanied minors at the external border. 16.2 Custody of the accompanying person. 16.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>')
  const prefixedRule = prefixedPoint.rules.find((rule: { id: string, status?: string, location?: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')
  assert.equal(prefixedRule?.id, 'k6_02_annex_vii_points_6_1_to_6_3')
  assert.equal(prefixedRule?.status, 'HOLD')
  assert.equal(prefixedRule?.location, 'open')
  assert.equal(prefixedPoint.legal, 'NOT_RUN')
  assert.equal(prefixedPoint.approvalPin, null)
  assert.equal(evaluateEvidence('K6-02', '<p>Annex VII 6.1a Accompanied minors at the external border. 6.2 Custody of the accompanying person. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>').rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K6-02', '<p>Annex VII AnnexVII6.1 Accompanied minors at the external border. 6.2 Custody of the accompanying person. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>').rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  const cleanPoint = evaluateEvidence('K6-02', '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied minors at the external border.</p><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div><p>Article 33 End.</p>')
  assert.equal(cleanPoint.rules.find((rule: { id: string, location?: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(cleanPoint.rules.find((rule: { id: string, location?: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.location, 'open')
  assert.equal(cleanPoint.legal, 'NOT_RUN')
  const embeddedDecimal = '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied minors at the external border x16.4 note. see 6.2 inside.</p><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div>'
  const embeddedRule = evaluateEvidence('K6-02', embeddedDecimal).rules.find((rule: { id: string, status?: string, location?: string, spans?: { startOffset: number, endOffset: number, bytes: number }[] }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')
  const embeddedStart = Buffer.byteLength(embeddedDecimal.slice(0, embeddedDecimal.indexOf('<p class="norm">6.1')), 'utf8')
  const embeddedEnd = Buffer.byteLength(embeddedDecimal.slice(0, embeddedDecimal.indexOf('<p class="norm">6.2')), 'utf8')
  assert.equal(embeddedRule?.status, 'HOLD')
  assert.equal(embeddedRule?.location, 'open')
  assert.equal(embeddedRule?.spans?.length ?? 0, 0)
  assert.equal(embeddedDecimal.includes('x16.4'), true)
  assert.equal(embeddedDecimal.includes('see 6.2'), true)
  const installerSource = readFileSync('scripts/db/official-truth-at-whole-originals-v3/install.sql', 'utf8')
  const preflightSource = readFileSync('scripts/db/official-truth-at-whole-originals-v3/preflight.sql', 'utf8')
  const inventorySource = readFileSync('scripts/db/official-truth-at-whole-originals-v3/predecessor-inventory.sql', 'utf8')
  for (const name of installerSource.match(/CREATE FUNCTION official_v3_at_private\.(\w+)/g)?.map(item => item.split('.').at(-1) ?? '') ?? []) {
    assert.ok(preflightSource.includes(`official_v3_at_private.${name}`), name)
    assert.ok(inventorySource.includes(`'${name}'`), name)
  }
  for (const name of installerSource.match(/CREATE TABLE official_v3_at_private\.(\w+)/g)?.map(item => item.split('.').at(-1) ?? '') ?? []) {
    assert.ok(preflightSource.includes(`official_v3_at_private.${name}`), name)
    assert.ok(inventorySource.includes(`'${name}'`), name)
  }
  for (const name of installerSource.match(/CREATE (?:CONSTRAINT )?TRIGGER (\w+)/g)?.map(item => /TRIGGER (\w+)/.exec(item)?.[1] ?? '') ?? []) {
    assert.match(preflightSource, new RegExp(`'${name}'`), name)
    assert.match(inventorySource, new RegExp(`'${name}'`), name)
  }
  assert.match(preflightSource, /'whole_originals_v3_seal', 'original_batches_v3_seal'/)
  assert.match(inventorySource, /'whole_originals_v3_seal', 'original_batches_v3_seal'/)
  assert.ok(preflightSource.includes("to_regprocedure('official_v3_at_private.manifest_accepted_v3()')"))
  assert.ok(preflightSource.includes("to_regprocedure('official_v3_at_private.refuse_direct_seal_v3()')"))
  assert.ok(preflightSource.includes("to_regprocedure('official_v3_at_private.aggregate_passage_gaps_v3(jsonb)')"))
  const reversed = evaluateEvidence('K6-02', '<p>Annex VII 6.3 Unaccompanied minors are checked. 6.2 Custody of the accompanying person. 6.1 Accompanied minors at the external border.</p><p>Article 33 End.</p>')
  assert.equal(reversed.rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(reversed.rules.find((rule: { id: string, location?: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.location, 'open')
  const lateArticle = evaluateEvidence('K6-02', '<p>Article 32 Where border control at internal borders is reintroduced, the relevant provisions do not apply.</p><p>Article 33 End.</p>')
  assert.equal(lateArticle.rules.find((rule: { id: string }) => rule.id === 'k6_02_article_32_internal_borders')?.status, 'HOLD')
  assert.equal(lateArticle.legal, 'NOT_RUN')
  const lateAnnex = evaluateEvidence('K6-02', '<p>Annex VII 6.1 Accompanied minors at the external border. 6.2 Custody is not established. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>')
  assert.equal(lateAnnex.rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  const realNorm = () => '<h2 class="onlyScreenreader">N</h2><h5>§ 2</h5><p>(1) leer</p>'
  assert.equal(evaluateEvidence('K5-01', Array.from({ length: 31 }, realNorm).join('')).gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K5-01', Array.from({ length: 29 }, realNorm).join('')).gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K5-01', Array.from({ length: 30 }, realNorm).join('')).gap, 'passage_binding_open')
  assert.notEqual(evaluateEvidence('K5-01', `<p>${Array.from({ length: 31 }, (_, index) => `§ 2 candidate ${index} without the rule.`).join(' ')}</p>`).gap, 'passage_search_limit')
  const structured = [
    '<h2 class="onlyScreenreader">N</h2><h5>§ 2</h5><p>(2)</p><ol><li>Die Meldepflicht gilt nicht für eine Unterkunft von höchstens drei Tagen.</li></ol>',
    '<h2 class="onlyScreenreader">N</h2><h5>§ 3</h5><p>(1) Die Anmeldung erfolgt innerhalb dreier Tage nach der Unterkunftnahme.</p>',
    '<h2 class="onlyScreenreader">N</h2><h5>§ 4</h5><p>(1) Die Abmeldung erfolgt innerhalb dreier Tage vor oder nach der Aufgabe der Unterkunft.</p>',
    '<h2 class="onlyScreenreader">N</h2><h5>§ 5</h5><p>(1) Die Meldung erfolgt unverzüglich, spätestens innerhalb von 24 Stunden nach dem Eintreffen.</p><p>(2) Eine Zusatzmeldung ist bei einem Aufenthalt über zwei Monate spätestens am dritten Tag zu erstatten.</p><p>(3) Mindestens ein Gast meldet sich und nennt die verlangten Daten der Mitreisenden. Eine Gruppe von acht Gästen mit einem Reiseleiter und einer Sammelliste samt Bestätigung bleibt höchstens zwei Wochen gemeinsam im selben Betrieb.</p>',
    '<h2 class="onlyScreenreader">N</h2><h5>§ 10</h5><p>(1) Der Betreiber führt das Verzeichnis.</p><p>(2) Das Verzeichnis ist sieben Jahre aufzubewahren.</p>',
  ].join('')
  const crossRefs = Array.from({ length: 65 }, (_, index) => `gemäß § ${[2, 3, 4, 5, 10][index % 5]} Abs. 1 Verweis ${index}.`).join(' ')
  const kept = evaluateEvidence('K5-01', `<table><tr><td>${crossRefs}</td></tr></table>${structured}`)
  assert.equal(kept.gap, 'passage_binding_open')
  const deniedGroup = evaluateEvidence('K5-01', structured.replace('von acht Gästen', 'von nicht acht Gästen'))
  assert.equal(deniedGroup.rules.find((rule: { id: string }) => rule.id === 'k5_01_s5_group')?.status, 'HOLD')
  assert.equal(deniedGroup.rules.find((rule: { id: string }) => rule.id === 'k5_01_s2_three_day_exception')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', structured.replace('nach der Unterkunftnahme', 'vor der Unterkunftnahme')).rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-02', '<h2 id="Fristen">Fristen</h2><p>Die Meldezeit beträgt drei Tage vor der Unterkunftnahme.</p><h2 id="ZuständigeStelle">Stelle</h2><h2 id="Verfahrensablauf">Ablauf</h2><p>Ein Meldezettel mit Unterschrift.</p><h2 id="ErforderlicheUnterlagen">Unterlagen</h2><h2 id="Kosten">Kosten</h2><p>Die Anmeldung ist gebührenfrei.</p><h2 id="ZusätzlicheInformationen">Info</h2>').gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K5-02', '<h2 id="Fristen">Fristen</h2><p>Die Meldezeit beginnt mit der Unterkunftnahme und beträgt drei Tage.</p><h2 id="ZuständigeStelle">Stelle</h2><h2 id="Verfahrensablauf">Ablauf</h2><p>Ein Meldezettel mit freiwilliger Unterschrift.</p><h2 id="ErforderlicheUnterlagen">Unterlagen</h2><h2 id="Kosten">Kosten</h2><p>Die Anmeldung ist gebührenfrei.</p><h2 id="ZusätzlicheInformationen">Info</h2>').gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch nicht zu führen.</p><p>Die Ortstaxe von Wien ist hier erläutert.</p></div>').rules.find((rule: { id: string }) => rule.id === 'k5_03_guest_register_duty')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch zu führen.</p><p>Die Ortstaxe gilt österreichweit.</p></div>').rules.find((rule: { id: string }) => rule.id === 'k5_03_ortstaxe_sentence')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch zu führen.</p><p>Die Ortstaxe von Wien gilt in allen Bundesländern.</p></div>').rules.find((rule: { id: string }) => rule.id === 'k5_03_ortstaxe_sentence')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K6-01', '<h2 id="header-einreise-sktv4d">Einreise</h2><p>Ein eigenes Reisedokument ist erforderlich.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Mitnahme von Kopien wird empfohlen.</p><h2 id="header-aufenthalt-xquymn">Aufenthalt</h2>').gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K6-01', '<h2 id="header-einreise-sktv4d">Einreise</h2><p>Ein eigenes Reisedokument ist erforderlich.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Einverständniserklärung wird empfohlen. Kopien werden beschrieben.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Einverständniserklärung ist nicht empfohlen.</p><h2 id="header-aufenthalt-xquymn">Aufenthalt</h2>').gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K6-02', '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied.</p><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div>').rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K6-02', '<!-- <div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied minors at the external border.</p><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div> -->').rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 2</h5><p>(2)</p><ol><li>Die Meldepflicht gilt nicht für die Verpflegung. Eine Unterkunft von höchstens drei Tagen ist zulässig.</li></ol>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s2_three_day_exception')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 3</h5><p>(1) Freiwillige Anmeldung frühestens nach drei Tagen nach der Unterkunftnahme.</p>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 5</h5><p>(3) Eine Gruppe von höchstens acht Gästen mit einem Reiseleiter und einer Sammelliste samt Bestätigung bleibt mindestens zwei Wochen gemeinsam im selben Betrieb.</p>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s5_group')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 5</h5><p>(2) Eine Zusatzmeldung ist bei einem Aufenthalt unter zwei Monate spätestens am dritten Tag vor Beginn zu erstatten.</p>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s5_over_two_months')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 10</h5><p>(1) Der Betreiber führt das Verzeichnis.</p><p>(2) Die sieben Jahre Berufstätigkeit sind nachzuweisen.</p>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s10_operator_register')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-02', '<h2 id="Fristen">Fristen</h2><p>Die Meldezeit beginnt mit der Unterkunftnahme und beträgt drei Tage.</p><h2 id="ZuständigeStelle">Stelle</h2><h2 id="Verfahrensablauf">Ablauf</h2><p>Ein Meldezettel mit entbehrlicher Unterschrift.</p><h2 id="ErforderlicheUnterlagen">Unterlagen</h2><h2 id="Kosten">Kosten</h2><p>Die Anmeldung ist gebührenfrei.</p><h2 id="ZusätzlicheInformationen">Info</h2>').gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch zu führen.</p><p>Die Ortstaxe von Wien gilt auch in Salzburg und Tirol.</p></div>').rules.find((rule: { id: string }) => rule.id === 'k5_03_ortstaxe_sentence' || rule.id === 'k5_03_ortstaxe_sentence')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K6-01', '<h2 id="header-einreise-sktv4d">Einreise</h2><p>Ein eigenes Reisedokument ist erforderlich.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Einverständniserklärung ist Pflicht. Kopien werden empfohlen.</p><h2 id="header-aufenthalt-xquymn">Aufenthalt</h2>').gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K6-02', '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied luggage crosses the external border while minors wait elsewhere.</p><p class="norm">6.2 Custody records and the accompanying note are separate from the person.</p><p class="norm">6.3 Unaccompanied bags are checked so that they do not leave against the will of the wind.</p></div>').rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K6-02', `<script>var hidden = '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied minors at the external border.</p><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div>';</script>`).rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(kept.legal, 'NOT_RUN')
  assert.equal(kept.approvalPin, null)
  assert.equal(evaluateEvidence('K5-01', `<p>${Array.from({ length: 97 }, (_, index) => `gemäß § 2 Abs. 1 Verweis ${index}.`).join(' ')}</p>`).gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K5-01', 'x'.repeat(8388609)).gap, 'passage_search_limit')
  const ambiguousSection = evaluateEvidence('K5-01', `${structured}<h2 class="onlyScreenreader">N</h2><h5>§ 3</h5><p>(1) Die Anmeldung erfolgt innerhalb dreier Tage nach der Unterkunftnahme.</p>`)
  assert.equal(ambiguousSection.rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.notEqual(ambiguousSection.gap, 'passage_identity_not_verified')
  const annexCross = evaluateEvidence('K6-02', '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied minors at the external border.</p></div><div id="anx_VIII"><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div>')
  assert.equal(annexCross.rules.find((rule: { id: string, location?: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(annexCross.rules.find((rule: { id: string, location?: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.location, 'open')
  assert.equal(annexCross.legal, 'NOT_RUN')
  assert.equal(evaluateEvidence('K6-02', '<p>Annex VI 6.1 Accompanied minors at the external border. 6.2 Custody of the accompanying person. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>').rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(SECTION_STRUCTURE_METADATA_REQUIRED.contract, 'section-structure-v2')
  assert.equal(SECTION_STRUCTURE_METADATA_REQUIRED.offsetSpace, 'raw-html-v1')
  assert.deepEqual([...SECTION_STRUCTURE_METADATA_REQUIRED.evidence], ['K5-01', 'K5-02', 'K5-03', 'K6-01', 'K6-02'])
  const derived = deriveDevPins()
  assert.equal(derived.status, 'NOT_RUN')
  assert.equal(derived.adoptedObservedHashes, false)
  assert.equal(derived.trustOnFirstUse, false)
  assert.equal(derived.hostedTargetAllowed, false)
  const successorRollback = readFileSync('scripts/db/official-truth-at-whole-originals-v3/dev-install-successor.sql', 'utf8')
  const successorCommit = readFileSync('scripts/db/official-truth-at-whole-originals-v3/dev-install-successor-commit.sql', 'utf8')
  const preflightRead = readFileSync('scripts/db/official-truth-at-whole-originals-v3/dev-preflight-read.sql', 'utf8')
  assert.equal(successorRollback.endsWith('ROLLBACK;\n'), true)
  assert.equal(successorCommit.endsWith('COMMIT;\n'), true)
  assert.equal(preflightRead.includes('DO $'), false)
  assert.equal(/\bCREATE\s+(TABLE|FUNCTION|SCHEMA|TEMP)\b/.test(preflightRead), false)
  assert.equal(successorRollback.includes('GRANT '), false)
  for (const observed of [
    'ab7d152f76881b1dfbd5fdbdb0d29dfdcf3a622c6a17cf5a9932b05a5effe947',
    '01b991263c502eec8af4407dce8bc1655dcfd01edb9fd851766998a54b18c501',
    '54c7dcf5a6638b6d311d8ec23f3e41c10e8f5356a4d1aced77715caa11ad16e2',
    '495deff92d01932457fbbb0a3115bbfc9d5c7d139e1ee0fd336857475772c747',
    '0677e429e004a7f7de008633a51f6e6841f2e358d0b38485ca68625258eecf8b',
  ]) {
    assert.equal(successorRollback.includes(observed), false, observed)
    assert.equal(preflightRead.includes(observed), false, observed)
  }
  assert.match(readFileSync('scripts/db/official-truth-universal-registry-dev-1/dispatcher-body-capacity-v2.sql', 'utf8'), /1048576/)
  assert.match(readFileSync('scripts/db/official-truth-at-whole-originals-v3/install.sql', 'utf8'), /5801920/)
  const duplicated = evaluateEvidence('K5-01', '<p>§ 3 Die Anmeldung binnen drei Tagen bleibt erforderlich. Eine weitere Anmeldung binnen drei Tagen bleibt erforderlich.</p>')
  const duplicatedRule = duplicated.rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline') as { id: string, status: string, location: string, spans: unknown[] }
  assert.equal(duplicatedRule.id, 'k5_01_s3_registration_deadline')
  assert.equal(duplicatedRule.status, 'HOLD')
  assert.equal(duplicatedRule.location, 'open')
  assert.equal(duplicatedRule.spans.length, 0)
  const sentence = 'Die Anmeldung binnen drei Tagen bleibt erforderlich.'
  const unicodeHtml = `vor\r\n\u{1F600} a\u0308 &uuml; <h2>§ 3</h2> ${sentence} nach`
  const expectedNorm = 'vor \u{1F600} a\u0308 ü ¶ § 3 Die Anmeldung binnen drei Tagen bleibt erforderlich. nach'
  assert.equal(normalizeOfficialHtml(unicodeHtml), expectedNorm)
  const unicodeRule = evaluateEvidence('K5-01', unicodeHtml).rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline') as { status: string, location: string, spans: { startOffset: number, endOffset: number, sha256: string, bytes: number }[] }
  const passage = `§ 3 ${sentence}`
  const start = Buffer.byteLength(expectedNorm.slice(0, expectedNorm.indexOf(passage)), 'utf8')
  const end = start + Buffer.byteLength(passage, 'utf8')
  const recovered = Buffer.from(expectedNorm, 'utf8').subarray(start, end)
  assert.equal(recovered.toString('utf8'), passage)
  assert.equal(unicodeRule.status, 'HOLD')
  assert.equal(unicodeRule.location, 'open')
  assert.equal(unicodeRule.spans.length, 0)
  assert.equal(start >= 0 && end > start && sha256(recovered).length, 64)
  assert.equal(evaluateEvidence('K5-01', '<p>Inhaltsverzeichnis § 3 Anmeldung siehe oben.</p>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K5-01', '<p>§ 3 Die Abmeldung binnen drei Tagen bleibt erforderlich.</p>').rules.find((rule: { id: string }) => rule.id === 'k5_01_s3_registration_deadline')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K6-01', '<h2 id="header-einreise-sktv4d">Einreise</h2><p>Ein eigenes Reisedokument.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Erklärung ist nicht empfohlen.</p><h2 id="header-aufenthalt-xquymn">Aufenthalt</h2>').gap, 'passage_binding_open')
  assert.equal(evaluateEvidence('K6-02', '<p>Annex VII 6.1 6.2 6.3 only numbers.</p><p>Article 32 internal borders reintroduced.</p><p>Article 33 End.</p>').rules.find((rule: { id: string }) => rule.id === 'k6_02_annex_vii_points_6_1_to_6_3')?.status, 'HOLD')
  assert.equal(evaluateEvidence('K6-02', '<p>Article 32 Border control at internal borders is not reintroduced, so the provisions do not apply.</p><p>Article 33 End.</p>').rules.find((rule: { id: string }) => rule.id === 'k6_02_article_32_internal_borders')?.status, 'HOLD')
  const hold = evaluateEvidence('K6-01', '<h2 id="header-einreise-sktv4d">Einreise</h2><p>Ein eigenes Reisedokument ist erforderlich.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Einverständniserklärung wird empfohlen. Kopien werden beschrieben.</p><h2 id="header-aufenthalt-xquymn">Aufenthalt</h2>')
  assert.equal(hold.gap, 'passage_binding_open')
  assert.equal(hold.legal, 'NOT_RUN')
  const syntheticHtml = '<section id="synthetic-binding"><p id="part-a">PART-A-TEXT.</p><p id="part-b">PART-B-TEXT.</p></section>'
  const syntheticPass = checkPassageBinding(syntheticHtml, 'SYNTHETIC-BINDING-1')
  assert.equal(syntheticPass.gap, 'technical_binding_not_legal_approval')
  assert.equal(syntheticPass.legal, 'NOT_RUN')
  assert.equal(syntheticPass.approvalPin, null)
  assert.equal(syntheticPass.failures.length, 0)
  const changedOutside = syntheticHtml.replace('synthetic-binding', 'synthetic-bindinX')
  assert.equal(checkPassageBinding(changedOutside, 'SYNTHETIC-BINDING-1').gap, 'original_changed')
  const changedPassage = syntheticHtml.replace('PART-A-TEXT.', 'PART-A-TEXT!')
  assert.equal(checkPassageBinding(changedPassage, 'SYNTHETIC-BINDING-1').gap, 'passage_digest_mismatch')
  const swapped = `${syntheticHtml.slice(0, 47)}${syntheticHtml.slice(78, 90)}${syntheticHtml.slice(59, 78)}${syntheticHtml.slice(47, 59)}${syntheticHtml.slice(90)}`
  assert.equal(checkPassageBinding(swapped, 'SYNTHETIC-BINDING-1').gap, 'passage_range_mismatch')
  assert.equal(checkPassageBinding(syntheticHtml.slice(0, 70), 'SYNTHETIC-BINDING-1').gap, 'missing_part')
  assert.equal(checkPassageBinding(`${syntheticHtml}PART-A-TEXT.`, 'SYNTHETIC-BINDING-1').gap, 'passage_binding_ambiguous')
  const stale = { ...authorizedPassageContract('SYNTHETIC-BINDING-1'), contractVersion: 'passage-binding-v0' }
  assert.equal(checkPassageBinding(JSON.stringify(stale), 'CONTRACT-PRESENTATION').gap, 'contract_version_stale')
  const sourceChanged = { ...authorizedPassageContract('SYNTHETIC-BINDING-1'), sourceUrl: 'https://example.invalid/other' }
  assert.equal(checkPassageBinding(JSON.stringify(sourceChanged), 'CONTRACT-PRESENTATION').gap, 'source_changed')
  const wrongScope = { ...authorizedPassageContract('SYNTHETIC-BINDING-1'), scope: 'at-national' }
  assert.equal(checkPassageBinding(JSON.stringify(wrongScope), 'CONTRACT-PRESENTATION').gap, 'scope_mismatch')
  const forged = { ...authorizedPassageContract('K5-01'), spans: [{ partId: 'forged', startOffset: 0, endOffset: 1, bytes: 1, sha256: 'ab' }] }
  assert.equal(checkPassageBinding(JSON.stringify(forged), 'CONTRACT-PRESENTATION').gap, 'contract_not_authorized')
  assert.equal(PASSAGE_BINDING_CONTRACT, 'passage-binding-v1')
  assert.notEqual(syntheticPass.gap, 'passage_identity_not_verified')
  const bindingGaps = bindingCandidateWire().map(([, payload]) => evaluateEvidence('BINDING-CANDIDATE', payload).gap)
  assert.deepEqual(bindingGaps, [
    'technical_candidate_not_authorized',
    'original_changed',
    'passage_digest_mismatch',
    'passage_range_mismatch',
    'crlf_normalization_refused',
    'contract_version_stale',
    'decision_ref_mismatch',
    'partial_rule_upgrade_refused',
    'partial_rule_upgrade_refused',
    'partial_rule_upgrade_refused',
    'missing_assignment',
    'retrieved_at_truncation_mismatch',
    'crlf_normalization_refused',
    'source_changed',
    'contract_not_authorized',
    'missing_part',
    'contract_not_authorized',
    'passage_range_mismatch',
    'passage_range_mismatch',
    'missing_part',
    'passage_binding_ambiguous',
    'scope_mismatch',
    'scope_mismatch',
    'partial_rule_upgrade_refused',
    'passage_binding_open',
    'technical_binding_not_legal_approval',
  ])
  const candidatePass = evaluateEvidence('BINDING-CANDIDATE', bindingCandidateWire()[0][1]) as unknown as { legal: string, approvalPin: null, authorizedPinCount: number }
  assert.equal(candidatePass.legal, 'NOT_RUN')
  assert.equal(candidatePass.approvalPin, null)
  assert.equal(candidatePass.authorizedPinCount, 0)
  assert.equal(checkPassageBinding(JSON.stringify({ ...authorizedPassageContract('K5-01'), decisionRef: 'TL-FORGED' }), 'CONTRACT-PRESENTATION').gap, 'decision_ref_mismatch')
  assert.equal(checkPassageBinding(JSON.stringify({ ...authorizedPassageContract('SYNTHETIC-BINDING-1'), modality: 'duty' }), 'CONTRACT-PRESENTATION').gap, 'contract_not_authorized')
  assert.equal(hold.passage, null)
  assert.equal(hostedTargetAllowed(), false)
  assert.equal(DEV_SERVER_IDENTITY, 'STOP')
  assert.equal(targetAllowed({ host: 'example.com', user: 'postgres', database: 'postgres', port: 5432, socketDir: '/tmp', purpose: 'hosted' }, { ...process.env, OFFICIAL_TRUTH_V3_TARGET_ID: EXPECTED_TARGET_ID }), false)
  assert.equal(targetAllowed({ user: 'postgres', database: 'postgres', port: 5432, socketDir: '/tmp' }, { ...process.env, OFFICIAL_TRUTH_V3_TARGET_ID: EXPECTED_TARGET_ID }), false)
  assert.equal(readFileSync('scripts/db/official-truth-at-whole-originals-v3/intake-client.mjs', 'utf8').includes("from 'pg'"), false)
  assert.equal(readFileSync('scripts/db/official-truth-at-whole-originals-v3/intake-client.mjs', 'utf8').includes('writeFileSync'), false)
  assert.equal(readFileSync('scripts/db/official-truth-at-whole-originals-v3/import-rollback.sql', 'utf8').includes('SET CONSTRAINTS ALL IMMEDIATE'), true)
  assert.equal(/\bAS window\(/.test(readback), false)
  assert.equal(/\bCREATE\s+(TABLE|FUNCTION|SCHEMA|VIEW|ROLE)\b/.test(readback), false)
  assert.equal(/\bINSERT\s+INTO\b/.test(readback), false)
  assert.equal(parseResearchReading({
    schema: THROUGHPUT_READ_CONTRACT_SCHEMA, destination: 'AT', passport: 'CH', reviewedAt: null,
    visitorEnabled: false, publicationAllowed: false, qualifiedFact: false,
    productiveAnswer: VISITOR_UNAVAILABLE_ANSWER, fullProfile: 1, partialCore: 1,
    slots: LAUNCH_SLOTS.map(slot => ({
      id: slot.id, careId: slot.careId, availability: 'unavailable', ruleText: null, missing: 'x',
      sourceUrl: null, retrievedAt: null, supportingSourceUrl: null, supportingRetrievedAt: null,
      regime: null, qualifiedFact: false,
    })),
  }), null)
  const regimes = { CH: 'ch_fza_free_movement', DE: 'eu_free_movement', AT: 'own_state' } as const
  const sourceUrl = 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html'
  const retrievedAt = '2026-11-16T19:45:39.000Z'
  for (const passport of ['CH', 'DE', 'AT'] as const) {
    const reading = (k1: Record<string, unknown>, fullProfile: number, partialCore: number) => ({
      schema: THROUGHPUT_READ_CONTRACT_SCHEMA, destination: 'AT' as const, passport, reviewedAt: null,
      visitorEnabled: false, publicationAllowed: false, qualifiedFact: false,
      productiveAnswer: VISITOR_UNAVAILABLE_ANSWER, fullProfile, partialCore,
      slots: LAUNCH_SLOTS.map((slot, index) => ({
        id: slot.id, careId: slot.careId, availability: 'unavailable', ruleText: null, missing: 'x',
        sourceUrl: null, retrievedAt: null, supportingSourceUrl: null, supportingRetrievedAt: null,
        regime: null, qualifiedFact: false, ...(index === 0 ? k1 : {}),
      })),
    })
    const accepted = parseResearchReading(reading({
      availability: 'available_research', ruleText: 'EU-Freizügigkeit', missing: null,
      sourceUrl, retrievedAt, regime: regimes[passport],
    }, 0, 1))
    assert.equal(accepted?.passport, passport)
    assert.equal(accepted?.slots[0]?.regime, regimes[passport])
    assert.equal(accepted?.slots[0]?.retrievedAt, retrievedAt)
    assert.equal(accepted?.slots[0]?.sourceUrl, sourceUrl)
    assert.equal(accepted?.partialCore, 1)
    const wrong = passport === 'CH' ? regimes.DE : regimes.CH
    assert.equal(parseResearchReading(reading({
      availability: 'available_research', ruleText: 'EU-Freizügigkeit', missing: null,
      sourceUrl, retrievedAt, regime: wrong,
    }, 0, 1)), null)
    assert.equal(parseResearchReading(reading({
      availability: 'available_research', ruleText: 'EU-Freizügigkeit', missing: null,
      sourceUrl, retrievedAt, regime: 'third_country',
    }, 0, 1)), null)
    assert.equal(parseResearchReading(reading({
      availability: 'available_research', ruleText: 'EU-Freizügigkeit', missing: null,
      sourceUrl, retrievedAt, regime: { code: regimes[passport] },
    }, 0, 1)), null)
    const unavailable = parseResearchReading(reading({}, 0, 0))
    assert.equal(unavailable?.slots[0]?.regime, null)
    assert.equal(unavailable?.slots[0]?.availability, 'unavailable')
    assert.equal(parseResearchReading(reading({
      availability: 'available_research', ruleText: 'EU-Freizügigkeit', missing: null,
      sourceUrl, retrievedAt, regime: null,
    }, 0, 1)), null)
    assert.equal(parseResearchReading(reading({
      availability: 'available_research', ruleText: 'EU-Freizügigkeit', missing: null,
      sourceUrl: 'https://example.com/visa', retrievedAt, regime: regimes[passport],
    }, 0, 1)), null)
    assert.equal(parseResearchReading(reading({
      availability: 'available_research', ruleText: 'EU-Freizügigkeit', missing: null,
      sourceUrl, retrievedAt: '2026-11-16', regime: regimes[passport],
    }, 0, 1)), null)
    assert.equal(parseResearchReading(reading({
      availability: 'available_research', ruleText: 'EU-Freizügigkeit', missing: null,
      sourceUrl, retrievedAt, regime: regimes[passport],
    }, 1, 1)), null)
  }
  assert.equal(parseResearchReading(undefined), null)
  assert.equal(readThroughputVisitorContract({ qualifiedFact: true }).reason, 'input_not_a_research_reading')
  assert.equal(visitorContractStaysOff({ schema: THROUGHPUT_READ_CONTRACT_SCHEMA }), true)
  const ci = readFileSync('.github/workflows/ci.yml')
  assert.equal(ci.byteLength, hostedPg17TimeoutSuccessorCi.bytes)
  assert.equal(sha256(ci), hostedPg17TimeoutSuccessorCi.sha256)
  const hostedTimeoutAfter = '  hosted_v3_native_pg17:\n    name: Hosted V3 — native PostgreSQL 17 (${{ matrix.group }})\n    runs-on: ubuntu-24.04\n    timeout-minutes: 45\n'
  const hostedTimeoutBefore = '  hosted_v3_native_pg17:\n    name: Hosted V3 — native PostgreSQL 17 (${{ matrix.group }})\n    runs-on: ubuntu-24.04\n    timeout-minutes: 30\n'
  const timeoutAfter = '    name: Repository verification\n    runs-on: ubuntu-24.04\n    timeout-minutes: 45\n'
  const timeoutBefore = '    name: Repository verification\n    runs-on: ubuntu-24.04\n    timeout-minutes: 30\n'
  const ciText = ci.toString('utf8')
  assert.equal(ciText.split(hostedTimeoutAfter).length, 2)
  const timeoutSuccessorRestored = Buffer.from(ciText.replace(hostedTimeoutAfter, hostedTimeoutBefore), 'utf8')
  assert.equal(timeoutSuccessorRestored.byteLength, timeoutSuccessorCi.bytes)
  assert.equal(sha256(timeoutSuccessorRestored), timeoutSuccessorCi.sha256)
  const timeoutSuccessorText = timeoutSuccessorRestored.toString('utf8')
  assert.equal(timeoutSuccessorText.split(timeoutAfter).length, 2)
  const phase0Restored = Buffer.from(timeoutSuccessorText.replace(timeoutAfter, timeoutBefore), 'utf8')
  assert.equal(phase0Restored.byteLength, phase0Ci.bytes)
  assert.equal(sha256(phase0Restored), phase0Ci.sha256)
  assert.match(readFileSync('vercel.json', 'utf8'), /"official-truth-throughput-\*": false/)
  const deploymentEnabled = JSON.parse(readFileSync('vercel.json', 'utf8')).git.deploymentEnabled
  assert.equal(deploymentEnabled.main, false)
  assert.equal(deploymentEnabled['fix/unsplash-license-referral'], false)
  assert.equal(deploymentEnabled['official-truth-throughput-*'], false)
  assert.equal('official-truth-throughput-a-20261128' in deploymentEnabled, false)
  assert.equal('official-truth-throughput-b-20261128' in deploymentEnabled, false)
  assert.deepEqual(Object.keys(deploymentEnabled), ['main', 'fix/unsplash-license-referral', 'official-truth-throughput-*'])
  for (const [path, pin] of Object.entries(selectorPredecessor)) {
    const source = readFileSync(path, 'utf8')
    assert.equal(Buffer.byteLength(source, 'utf8'), pin.bytes)
    assert.equal(sha256(source), pin.sha256)
  }
  const forbidden = 'official-truth-v3-throughput-read-contract-a-1'
  assert.equal(readFileSync('lib/readiness/einreise-kundenanzeige.ts', 'utf8').includes(forbidden), false)
  for (const file of sourceFiles('app').concat(sourceFiles('components'))) {
    assert.equal(readFileSync(file, 'utf8').includes(forbidden), false, file)
  }
})

function sourceFiles(directory: string): string[] {
  const found: string[] = []
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue
      const path = join(current, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.(ts|tsx)$/.test(entry.name)) found.push(path)
    }
  }
  if (existsSync(directory)) walk(directory)
  return found
}

function between(file: string, start: string, end: string | null): string {
  const text = readFileSync(file, 'utf8')
  const from = text.indexOf(start)
  assert.ok(from >= 0, start)
  if (end === null) return text.slice(from)
  const to = text.indexOf(end, from + start.length)
  assert.ok(to > from, end)
  return text.slice(from, to)
}

function protocolBytes(text: string) {
  return Buffer.from(text)
}

function pgFrame(type: string, payload: Buffer) {
  const length = Buffer.alloc(4)
  length.writeInt32BE(payload.length + 4)
  return Buffer.concat([Buffer.from(type), length, payload])
}

function commandWord(sql: string) {
  const match = /^\s*(begin|set|select|commit|rollback)\b/i.exec(sql)
  return match ? match[1].toUpperCase() : 'OTHER'
}

function cstringAt(payload: Buffer, offset: number) {
  const end = payload.indexOf(0, offset)
  if (end < 0) return null
  return { text: payload.toString('utf8', offset, end), next: end + 1 }
}

class PgFrontend {
  private buf = Buffer.alloc(0)
  statements: string[] = []
  operations: string[] = []
  constructor(private startup = true) {}
  push(chunk: Buffer) {
    this.buf = Buffer.concat([this.buf, chunk])
    if (this.startup) {
      if (this.buf.length < 8) return
      const len = this.buf.readInt32BE(0)
      if (len < 8 || this.buf.length < len) return
      this.startup = false
      this.buf = this.buf.subarray(len)
    }
    while (this.buf.length >= 5) {
      const type = String.fromCharCode(this.buf[0])
      const len = this.buf.readInt32BE(1)
      if (len < 4 || this.buf.length < 1 + len) return
      const payload = this.buf.subarray(5, 1 + len)
      this.buf = this.buf.subarray(1 + len)
      if (type === 'Q') {
        const query = cstringAt(payload, 0)
        if (!query) continue
        const command = commandWord(query.text)
        this.statements.push(command)
        this.operations.push(`QUERY:${command}`)
      } else if (type === 'P') {
        const name = cstringAt(payload, 0)
        const query = name ? cstringAt(payload, name.next) : null
        if (!query) continue
        const command = commandWord(query.text)
        this.statements.push(command)
        this.operations.push(`PARSE:${command}`)
      } else if (type === 'B') this.operations.push('BIND')
      else if (type === 'E') this.operations.push('EXECUTE')
    }
  }
}

function absorbClientChunk(decoder: PgFrontend, chunk: Buffer) {
  const beforeStatements = decoder.statements.length
  const beforeOperations = decoder.operations.length
  decoder.push(chunk)
  return {
    statements: decoder.statements.slice(beforeStatements),
    operations: decoder.operations.slice(beforeOperations),
  }
}

class PgBackend {
  private buf = Buffer.alloc(0)
  commitComplete = false
  readyAfterCommit = false
  push(chunk: Buffer) {
    this.buf = Buffer.concat([this.buf, chunk])
    while (this.buf.length >= 5) {
      const type = String.fromCharCode(this.buf[0])
      const len = this.buf.readInt32BE(1)
      if (len < 4 || this.buf.length < 1 + len) return
      const payload = this.buf.subarray(5, 1 + len)
      this.buf = this.buf.subarray(1 + len)
      if (type === 'C' && payload.toString('utf8').split('\0')[0] === 'COMMIT') this.commitComplete = true
      if (type === 'Z' && this.commitComplete) this.readyAfterCommit = true
    }
  }
}

test('the intake client does not connect and a local socket is not a hosted identity', async () => {
  const env = { ...process.env, OFFICIAL_TRUTH_V3_TARGET_ID: EXPECTED_TARGET_ID, OFFICIAL_TRUTH_V3_IMPORT_COMMIT: 'po-go' }
  const root = mkdtempSync(join(tmpdir(), 'ot-socket-'))
  const servers: { close: (callback?: () => void) => void }[] = []
  try {
    const real = join(root, 'real')
    mkdirSync(real)
    const link = join(root, 'link')
    symlinkSync(real, link)
    assert.throws(() => bindIsolatedTestSocket(link), /ISOLATED_SOCKET_REFUSED/)
    assert.equal(targetAllowed({ user: 'postgres', database: 'postgres', port: 5432, socketDir: link, purpose: 'isolated-pg17-test' }, env), false)
    const cli = spawnSync(process.execPath, ['scripts/db/official-truth-at-whole-originals-v3/intake-client.mjs', '--commit'], {
      encoding: 'utf8',
      env: { ...process.env, OFFICIAL_TRUTH_K4_K6_ARCHIVE: '', OFFICIAL_TRUTH_V3_IMPORT_COMMIT: 'po-go' },
    })
    assert.equal(cli.status, 0)
    assert.match(cli.stdout, /NOT_RUN private_archive_not_mounted/)
    const bodies = Array.from({ length: 10 }, () => protocolBytes('x'))
    const authOk = Buffer.concat([pgFrame('R', Buffer.alloc(4)), pgFrame('Z', protocolBytes('I'))])
    const cases: { name: string; pattern: RegExp; respond: 'auth' | 'md5' | 'failed-status' | 'huge' | 'drop' | 'silent' }[] = [
      { name: 'auth', pattern: /AUTH_REFUSED/, respond: 'md5' },
      { name: 'status', pattern: /TX_STATUS_UNKNOWN/, respond: 'failed-status' },
      { name: 'frame', pattern: /FRAME_REJECTED/, respond: 'huge' },
      { name: 'drop', pattern: /SOCKET_CLOSED|SOCKET_FAILED/, respond: 'drop' },
      { name: 'timeout', pattern: /QUERY_TIMEOUT/, respond: 'silent' },
    ]
    for (const item of cases) {
      const dir = mkdtempSync(join(root, `${item.name}-`))
      const path = join(dir, '.s.PGSQL.5432')
      let packets = 0
      const server = createServer(socket => {
        socket.on('data', (chunk) => {
          packets += 1
          if (item.respond === 'silent') return
          if (item.respond === 'drop') {
            if (packets === 1) socket.write(authOk)
            else socket.destroy()
            return
          }
          if (item.respond === 'huge') {
            const length = Buffer.alloc(4)
            length.writeInt32BE(2_000_000)
            socket.write(Buffer.concat([protocolBytes('R'), length]))
            return
          }
          if (item.respond === 'md5') {
            socket.write(Buffer.concat([pgFrame('R', Buffer.from([0, 0, 0, 5])), pgFrame('Z', protocolBytes('I'))]))
            return
          }
          socket.write(Buffer.concat([pgFrame('R', Buffer.alloc(4)), pgFrame('Z', protocolBytes('E'))]))
        })
      })
      servers.push(server)
      await new Promise<void>((resolve, reject) => server.listen(path, () => resolve()))
      bindIsolatedTestSocket(dir)
      await assert.rejects(
        runBoundIntake({ batchId: 'probe-batch-awaiting-go', bodies, target: { socketDir: dir, port: 5432, user: 'postgres', database: 'postgres', purpose: 'isolated-pg17-test' }, mode: 'rollback', env }),
        item.pattern,
      )
      await new Promise<void>(resolve => server.close(() => resolve()))
    }
    const commitQuery = pgFrame('Q', Buffer.concat([protocolBytes('COMMIT'), Buffer.from([0])]))
    const coalescedCount = absorbClientChunk(new PgFrontend(false), Buffer.concat([commitQuery, commitQuery]))
    assert.equal(coalescedCount.statements.filter(command => command === 'COMMIT').length, 2)
    assert.deepEqual(coalescedCount.statements, ['COMMIT', 'COMMIT'])
    const fragmented = new PgFrontend(false)
    assert.deepEqual(absorbClientChunk(fragmented, commitQuery.subarray(0, 4)).statements, [])
    assert.deepEqual(absorbClientChunk(fragmented, commitQuery.subarray(4)).statements, ['COMMIT'])
    const parseSelect = pgFrame('P', Buffer.concat([Buffer.from([0]), protocolBytes('SELECT $1'), Buffer.from([0, 0, 0])]))
    const parameterValue = protocolBytes('COMMIT')
    const parameterLength = Buffer.alloc(4)
    parameterLength.writeInt32BE(parameterValue.length)
    const bindCommit = pgFrame('B', Buffer.concat([Buffer.from([0, 0, 0, 0, 0, 1]), parameterLength, parameterValue, Buffer.from([0, 0])]))
    const parameterCommit = absorbClientChunk(new PgFrontend(false), Buffer.concat([parseSelect, bindCommit]))
    assert.deepEqual(parameterCommit.statements, ['SELECT'])
    assert.equal(parameterCommit.statements.includes('COMMIT'), false)
    assert.ok(parameterCommit.operations.includes('BIND'))
    const speak = (commands: string[]) => {
      const dir = mkdtempSync(join(root, 'commit-proof-'))
      const path = join(dir, '.s.PGSQL.5432')
      const server = createServer(socket => {
        const decoder = new PgFrontend()
        socket.on('data', (chunk) => {
          const before = decoder.statements.length
          decoder.push(chunk)
          const added = decoder.statements.slice(before)
          if (added.length === 0) {
            socket.write(authOk)
            return
          }
          commands.push(...added)
          if (added.includes('COMMIT')) {
            socket.destroy()
            return
          }
          const tag = added[0]
          socket.write(Buffer.concat([pgFrame('C', protocolBytes(`${tag}\0`)), pgFrame('Z', protocolBytes('T'))]))
        })
      })
      servers.push(server)
      return { dir, path, server }
    }
    const reached: string[] = []
    const commitServer = speak(reached)
    await new Promise<void>(resolve => commitServer.server.listen(commitServer.path, () => resolve()))
    bindIsolatedTestSocket(commitServer.dir)
    await assert.rejects(runBoundIntake({
      batchId: 'probe-batch-awaiting-go', bodies,
      target: { socketDir: commitServer.dir, port: 5432, user: 'postgres', database: 'postgres', purpose: 'isolated-pg17-test' },
      mode: 'commit', env,
    }), /TX_STATUS_UNKNOWN/)
    assert.deepEqual(reached, ['BEGIN', 'SET', 'SET', 'SELECT', 'SET', 'SELECT', 'COMMIT'])
    assert.equal(reached.filter(command => command === 'COMMIT').length, 1)
    const early: string[] = []
    const earlyDir = mkdtempSync(join(root, 'early-protocol-'))
    const earlyPath = join(earlyDir, '.s.PGSQL.5432')
    const earlyServer = createServer(socket => {
      const decoder = new PgFrontend()
      socket.on('data', (chunk) => {
        const before = decoder.statements.length
        decoder.push(chunk)
        const added = decoder.statements.slice(before)
        if (added.length === 0) {
          socket.write(authOk)
          return
        }
        early.push(...added)
        socket.write(Buffer.concat([pgFrame('C', protocolBytes('SELECT\0')), pgFrame('Z', protocolBytes('T'))]))
      })
    })
    servers.push(earlyServer)
    await new Promise<void>(resolve => earlyServer.listen(earlyPath, () => resolve()))
    bindIsolatedTestSocket(earlyDir)
    await assert.rejects(runBoundIntake({
      batchId: 'probe-batch-awaiting-go', bodies,
      target: { socketDir: earlyDir, port: 5432, user: 'postgres', database: 'postgres', purpose: 'isolated-pg17-test' },
      mode: 'commit', env,
    }), /TX_STATUS_UNKNOWN/)
    assert.deepEqual(early, ['BEGIN'])
    assert.equal(early.filter(command => command === 'COMMIT').length, 0)
    assert.equal(early.join(' ').includes('COMMIT'), false)
  } finally {
    for (const server of servers) server.close()
    rmSync(root, { recursive: true, force: true })
  }
})

const pgBin = '/usr/lib/postgresql/17/bin'
const hasPg17 = ['initdb', 'pg_ctl', 'postgres', 'psql'].every(name => existsSync(join(pgBin, name)))

test('native PG17 reads the real AT original and fact tables without a second fact store', { skip: hasPg17 ? false : 'PostgreSQL 17 binaries are not installed' }, async () => {
  assert.match(execFileSync(join(pgBin, 'postgres'), ['--version'], { encoding: 'utf8' }), /\b17\./)
  const clusterRoot = mkdtempSync(join(tmpdir(), 'ot-throughput-at-'))
  const data = join(clusterRoot, 'data')
  const socket = join(clusterRoot, 'socket')
  mkdirSync(socket, { mode: 0o700 })
  const env: NodeJS.ProcessEnv = { ...process.env }
  for (const key of Object.keys(env)) {
    if (/^(PG|PSQL|DATABASE_URL$|DIRECT_URL$|POSTGRES|SUPABASE_)/.test(key)) delete env[key]
  }
  const run = (bin: string, args: string[]) => execFileSync(join(pgBin, bin), args, { env, encoding: 'utf8', stdio: 'pipe' })
  let started = false
  const stop = () => {
    if (!started) return
    run('pg_ctl', ['-D', data, '-m', 'fast', '-w', '-t', '20', 'stop'])
    started = false
  }
  try {
    run('initdb', ['-D', data, '--no-locale', '--encoding=UTF8', '--auth-local=trust', '--auth-host=reject', '--username', 'postgres', '--no-sync'])
    writeFileSync(join(data, 'postgresql.auto.conf'), [
      "listen_addresses = ''",
      // pg_get_constraintdef renders the V2 timestamptz in the session zone.
      // Reproduce the UTC catalog used for the immutable preflight digest.
      "timezone = 'UTC'",
      `unix_socket_directories = '${socket.replaceAll("'", "''")}'`,
      'unix_socket_permissions = 0700',
      'port = 5432',
    ].join('\n'))
    run('pg_ctl', ['-D', data, '-l', join(clusterRoot, 'postgres.log'), '-w', '-t', '30', 'start'])
    started = true
    const psql = (sql: string) => spawnSync(join(pgBin, 'psql'), [
      '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A', '-c', sql,
    ], { env, encoding: 'utf8' })
    const file = (path: string) => spawnSync(join(pgBin, 'psql'), [
      '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-f', path,
    ], { env, encoding: 'utf8' })
    const ok = (sql: string) => {
      const result = psql(sql)
      assert.equal(result.status, 0, result.stderr)
      return result.stdout.trim()
    }
    const fails = (sql: string, pattern: RegExp) => {
      const result = psql(sql)
      assert.notEqual(result.status, 0)
      assert.match(result.stderr, pattern)
    }
    const apply = (name: string, sql: string) => {
      const path = join(clusterRoot, name)
      writeFileSync(path, sql)
      const result = file(path)
      assert.equal(result.status, 0, result.stderr)
    }
    assert.equal(ok('SHOW TimeZone'), 'UTC')
    apply('roles.sql', `
      CREATE EXTENSION IF NOT EXISTS pgcrypto;
      CREATE ROLE anon NOLOGIN;
      CREATE ROLE authenticated NOLOGIN;
      CREATE ROLE service_role NOLOGIN;
      CREATE ROLE ot_throughput_visitor NOLOGIN;
    `)
    apply('whole-originals.sql', between(
      'scripts/db/official-truth-at-whole-originals-v2/candidate.sql',
      'CREATE SCHEMA official_v3_at_private;',
      null,
    ))
    apply('verified-visas.sql', between(
      'scripts/db/official-truth-at-hrs2-dev-1/candidate.sql',
      'CREATE TABLE official_v3_at_private.verified_visas_v3 (',
      'CREATE FUNCTION official_v3_at_private.source_current_v3()',
    ))
    apply('research.sql', 'CREATE SCHEMA jetnity_entry_research_private;\n' + between(
      'scripts/db/official-truth-at-passport-research-50-dev-1/install.sql',
      'CREATE TABLE jetnity_entry_research_private.passport_visa_v1(',
      'CREATE TABLE jetnity_entry_research_private.topic_sources_v1(',
    ))
    apply('views.sql', 'CREATE SCHEMA jetnity_legal_review_private;\n' + between(
      'scripts/db/official-truth-universal-registry-dev-1/at-50-bmi-matrix-signature-v1.sql',
      'CREATE VIEW jetnity_legal_review_private.at_bmi_matrix_source_binding_v1',
      'REVOKE ALL ON jetnity_legal_review_private.at_bmi_matrix_source_binding_v1',
    ) + between(
      'scripts/db/official-truth-universal-registry-dev-1/at-50-group-source-review-v2.sql',
      'CREATE VIEW jetnity_legal_review_private.at_50_group_source_review_v2',
      'REVOKE ALL ON jetnity_legal_review_private.at_50_group_source_review_v2',
    ))
    apply('read-dependencies.sql', `
      CREATE SCHEMA jetnity_source_dispatch_private;
      CREATE TABLE jetnity_source_dispatch_private.requests_v1(request_id bigint PRIMARY KEY, source_id text);
      CREATE TABLE jetnity_source_dispatch_private.observations_v1(
        request_id bigint PRIMARY KEY, observed_at timestamptz, http_code integer, body_bytes integer,
        raw_sha text, original_html bytea, source_verified boolean, legal_rule_qualified boolean, publication_allowed boolean);
      CREATE TABLE official_v3_at_private.ch_visa_facts_v4(
        fact_id bigint PRIMARY KEY, source_batch_id bigint, source_digest text,
        method_digest text, package_digest text, method_epoch integer,
        verified_at timestamptz, source_checked_at timestamptz, expires_at timestamptz,
        visa_effect text);
    `)
    apply('followup.sql', 'CREATE SCHEMA jetnity_followup_source_monitor_private;\n' + between(
      'scripts/db/official-truth-followup-raw-originals-dev-1/install.sql',
      'CREATE TABLE jetnity_followup_source_monitor_private.source_originals_v1(',
      'ALTER TABLE jetnity_followup_source_monitor_private.source_originals_v1',
    ))
    const adapter = file('scripts/db/official-truth-v3-throughput-read-contract-a-1/candidate.sql')
    assert.equal(adapter.status, 0, adapter.stderr)
    assert.equal(ok(`SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='official_v3_throughput_read_private' AND c.relkind='r';`), '0')

    fails(`INSERT INTO official_v3_at_private.whole_originals_v2(source_id, official_url, editorial_edition, source_retrieved_at, original_body)
      VALUES ('bmi-visa-nationality-matrix','https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html','2026-11-06','2026-11-16 19:45:39+00', convert_to('not-the-original','UTF8'));`,
      /check constraint|at_whole_source_v2_complete/i)
    assert.equal(ok(`SELECT count(*) FROM official_v3_at_private.whole_originals_v2;`), '0')
    fails(`BEGIN; INSERT INTO official_v3_at_private.whole_originals_v2(source_id, official_url, editorial_edition, source_retrieved_at, original_body)
      VALUES ('bmi-general-entry','https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/start.html',NULL,'2026-11-16 19:45:39+00', convert_to('short','UTF8')); COMMIT;`,
      /check constraint|at_whole_source_v2_complete/i)
    assert.equal(ok(`SELECT count(*) FROM official_v3_at_private.whole_originals_v2;`), '0')

    const read = (passport: string, asOf: string) => JSON.parse(ok(
      `SELECT official_v3_throughput_read_private.read_at_v1('${passport}','${asOf}');`,
    )) as {
      productiveAnswer: string
      visitorEnabled: boolean
      qualifiedFact: boolean
      fullProfile: number
      partialCore: number
      guard: string
      ma1: string
      slots: { id: string; availability: string; ruleText: string | null; missing: string | null; qualifiedFact: boolean }[]
      historicalReplay: { reason: string; effectDisplayed: boolean; visaEffect: string | null }
      historicalFactV4: { reason: string; effectDisplayed: boolean; currentRelease: boolean; ddlInRepository: boolean }
      frFollowup: { fullProfile: boolean; reason: string }
    }
    ok(`CREATE FUNCTION public.official_v3_guard_alarm_status_v1() RETURNS jsonb LANGUAGE sql AS $$ SELECT '{"status":"current"}'::jsonb $$;`)
    const ch = read('CH', '2026-11-28T12:00:00Z')
    assert.equal(ch.productiveAnswer, VISITOR_UNAVAILABLE_ANSWER)
    assert.equal(ch.visitorEnabled, false)
    assert.equal(ch.qualifiedFact, false)
    assert.equal(ch.fullProfile, 0)
    assert.equal(ch.partialCore, 0)
    assert.equal(ch.slots.length, 10)
    assert.equal(ch.slots.find(slot => slot.id === 'K1')?.missing, 'bmi_matrix_original_body_not_in_environment')
    assert.equal(ch.slots.find(slot => slot.id === 'K2')?.availability, 'unavailable')
    assert.equal(ch.slots.find(slot => slot.id === 'K2')?.missing, 'document_original_not_bound_for_this_passport')
    assert.equal(ch.slots.find(slot => slot.id === 'K1')?.ruleText, null)
    assert.equal(ch.slots.find(slot => slot.id === 'K3')?.missing, 'free_movement_stay_original_not_loaded_third_country_90_180_not_applied')
    assert.equal(ch.slots.find(slot => slot.id === 'K4')?.availability, 'unavailable')
    assert.equal(ch.slots.find(slot => slot.id === 'K4')?.missing, 'k4_national_entry_health_scope_not_bound')
    assert.equal(ch.slots.find(slot => slot.id === 'K5')?.missing, 'k5_originals_not_in_authorized_read_path')
    assert.equal(ch.slots.find(slot => slot.id === 'K5')?.availability, 'unavailable')
    assert.equal(ch.slots.find(slot => slot.id === 'K6')?.missing, 'k6_originals_not_in_authorized_read_path')
    assert.equal(ch.slots.find(slot => slot.id === 'K6')?.availability, 'unavailable')
    assert.equal(ch.slots.filter(slot => slot.id.startsWith('Z') && slot.availability === 'unavailable').length, 4)
    assert.equal(ch.historicalReplay.effectDisplayed, false)
    assert.equal(ch.historicalFactV4.effectDisplayed, false)
    assert.equal(ch.historicalFactV4.currentRelease, false)
    assert.equal(ch.historicalFactV4.ddlInRepository, false)
    assert.equal(ch.historicalFactV4.reason, 'fact_144_not_bound')
    assert.equal(ch.historicalReplay.reason, 'original_chain_not_in_environment')
    assert.equal(ch.frFollowup.fullProfile, false)
    assert.match(ch.frFollowup.reason, /not_a_k1_k6_pass|not_a_full_profile/)
    assert.equal(ch.guard, 'bg1_alarm_not_catalog_guard')
    assert.equal(ch.ma1, 'ma1_row_absent')
    const parsed = parseResearchReading(ch)
    assert.ok(parsed)
    assert.equal(readThroughputVisitorContract(ch).productiveAnswer, VISITOR_UNAVAILABLE_ANSWER)
    assert.equal(readThroughputVisitorContract(ch).accepted, true)
    ok(`INSERT INTO official_v3_at_private.ch_visa_facts_v4(
      fact_id, source_batch_id, source_digest, method_digest, package_digest, method_epoch,
      verified_at, source_checked_at, expires_at, visa_effect)
      VALUES (144, 151, repeat('ab', 32),
        'cd9b8584d08cc3bfb83f0f1a7095c1c6e011c8d25336f8767ec6678ec8bbc9e9',
        '55e574d7c70c20513a4ac05273c43cdd87dd854e0b403ce0c9a5ab168220ebfe', 2,
        '2026-11-23 08:27:03.172132+00', '2026-11-23 08:25:00.215362+00', '2026-11-23 09:27:03.172132+00',
        'not_required');`)
    const unboundFact = read('CH', '2026-11-23T08:27:03.172132Z')
    assert.equal(unboundFact.historicalFactV4.effectDisplayed, false)
    assert.equal(unboundFact.historicalFactV4.currentRelease, false)
    assert.equal(unboundFact.historicalFactV4.reason, 'fact_144_not_bound')
    assert.equal(read('CH', '2026-11-17T14:03:34.493743Z').historicalFactV4.effectDisplayed, false)
    assert.equal(read('DE', '2026-11-28T12:00:00Z').historicalReplay.reason, 'ch_owner_method_not_transferred')
    assert.equal(read('AT', '2026-11-23T08:27:03Z').slots.find(slot => slot.id === 'K1')?.ruleText, null)
    assert.equal(ok(`SELECT official_v3_throughput_read_private.read_at_v1('CH','2026-11-28T12:00:00Z')::text;`),
      ok(`SELECT official_v3_throughput_read_private.read_at_v1('CH','2026-11-28T12:00:00Z')::text;`))

    fails(`SET ROLE ot_throughput_visitor; SELECT official_v3_throughput_read_private.read_at_v1('CH','2026-11-28T12:00:00Z');`, /permission denied/)
    assert.equal(ok(`SELECT has_function_privilege('anon', 'official_v3_throughput_read_private.read_at_v1(text,timestamptz)', 'EXECUTE');`), 'f')
    assert.equal(ok(`SELECT has_function_privilege('service_role', 'official_v3_throughput_read_private.read_at_v1(text,timestamptz)', 'EXECUTE');`), 'f')
    ok(`INSERT INTO official_v3_at_private.verified_visas_v3(
      citizenship_country_code, rule_version, visa_effect, visa_mode, method_id, method_revision,
      method_digest, package_digest, method_epoch, source_retrieved_at, verified_at, expires_at, chain_digest)
      VALUES ('CH', 144, 'not_required', 'visa_exempt', 'jetnity-destination-primary-at-visa', 1,
        'cd9b8584d08cc3bfb83f0f1a7095c1c6e011c8d25336f8767ec6678ec8bbc9e9',
        '55e574d7c70c20513a4ac05273c43cdd87dd854e0b403ce0c9a5ab168220ebfe', 2,
        '2026-11-23 08:25:00.215362+00', '2026-11-23 08:27:03.172132+00', '2026-11-23 09:27:03.172132+00',
        repeat('ab', 32));`)
    assert.equal(read('CH', '2026-11-23T08:27:03.172132Z').historicalReplay.effectDisplayed, false)
    assert.equal(read('CH', '2026-11-28T12:00:00Z').historicalReplay.reason, 'original_chain_not_in_environment')
    assert.equal(read('DE', '2026-11-23T08:27:03.172132Z').historicalReplay.reason, 'ch_owner_method_not_transferred')
    fails(`UPDATE official_v3_at_private.verified_visas_v3 SET visa_effect='not_required';`, /append-only/)

    ok(`INSERT INTO jetnity_source_dispatch_private.requests_v1(request_id, source_id)
      SELECT g, 'decoy-' || g FROM generate_series(1, 24) g;`)
    ok(`INSERT INTO jetnity_source_dispatch_private.observations_v1(
        request_id, observed_at, http_code, body_bytes, raw_sha, original_html,
        source_verified, legal_rule_qualified, publication_allowed)
      SELECT g, timestamptz '2026-11-28 14:35:00+00', 200, 555669, repeat('ab', 32),
        repeat('x', 555669)::bytea, false, false, false
      FROM generate_series(1, 24) g;`)
    ok(`INSERT INTO jetnity_source_dispatch_private.requests_v1(request_id, source_id) VALUES (90, 'AT:bmeia-visa-fees');`)
    ok(`INSERT INTO jetnity_source_dispatch_private.observations_v1(
        request_id, observed_at, http_code, body_bytes, raw_sha, original_html,
        source_verified, legal_rule_qualified, publication_allowed)
      VALUES (90, timestamptz '2026-11-28 14:35:00.53156+00', 200, 555669,
        '3e57a2620a4fb941a66635480f6cd517d6b63c806d377860d135434fbb7ba2b8',
        repeat('y', 555669)::bytea, false, false, false);`)
    const spaced = ok(`SELECT position('Staatsangehörige der EU- und EWR -Staaten sowie der Schweiz benötigen für die Einreise und den Aufenthalt in Österreich kein Visum.' IN
      replace(replace(replace(replace(replace(replace(
        regexp_replace(regexp_replace(regexp_replace(
          substring(convert_from(convert_to('<p>Staatsangehörige der EU- und EWR</b>&nbsp;-Staaten sowie der Schweiz benötigen für die Einreise und den Aufenthalt in Österreich kein Visum.</p>', 'UTF8'), 'UTF8')
            FROM position('Staatsangeh' IN convert_from(convert_to('<p>Staatsangehörige der EU- und EWR</b>&nbsp;-Staaten sowie der Schweiz benötigen für die Einreise und den Aufenthalt in Österreich kein Visum.</p>', 'UTF8'), 'UTF8')) FOR 2500),
          '<[^>]+>', ' ', 'g'), '&nbsp;|&#160;', ' ', 'g'), '[[:space:]]+', ' ', 'g'),
        '&uuml;', 'ü'), '&ouml;', 'ö'), '&auml;', 'ä'), '&Ouml;', 'Ö'), '&ndash;', '–'), '&amp;', '&')) > 0;`)
    assert.equal(spaced, 't')
    const glued = ok(`SELECT position('Staatsangehörige der EU- und EWR -Staaten sowie der Schweiz benötigen für die Einreise und den Aufenthalt in Österreich kein Visum.' IN
      'Staatsangehörige der EU- und EWR-Staaten sowie der Schweiz benötigen für die Einreise und den Aufenthalt in Österreich kein Visum.') > 0;`)
    assert.equal(glued, 'f')
    const syntheticPassage = ok(`SELECT
      (position('drei Tagen' IN t.sample) > 0 AND position('24 Stunden' IN t.sample) > 0
        AND position('zwei Monate' IN t.sample) > 0 AND position('Gästeverzeichnis' IN t.sample) > 0
        AND position('sieben Jahre' IN t.sample) > 0)::text
      FROM (SELECT 'synthetische Fixture, kein Original: binnen drei Tagen, 24 Stunden, über zwei Monate, Gästeverzeichnis, sieben Jahre'::text AS sample) t;`)
    assert.equal(syntheticPassage, 'true')
    const syntheticGap = ok(`SELECT (position('24 Stunden' IN 'synthetische Fixture ohne Hotelmeldefrist') > 0)::text;`)
    assert.equal(syntheticGap, 'false')
    ok(`INSERT INTO jetnity_source_dispatch_private.requests_v1(request_id, source_id) VALUES
      (91, 'AT:k5-01-meldegesetz-1991'), (92, 'AT:k4-05-who-ith-403');`)
    ok(`INSERT INTO jetnity_source_dispatch_private.observations_v1(
        request_id, observed_at, http_code, body_bytes, raw_sha, original_html,
        source_verified, legal_rule_qualified, publication_allowed) VALUES
      (91, timestamptz '2026-11-28 22:51:46+00', 200, 282028,
        'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855',
        repeat('z', 282028)::bytea, false, false, false),
      (92, timestamptz '2026-11-28 22:51:46+00', 403, 17,
        '2938e9f1284180959e33ab1718d0793a72ff6e4cdb8108c34dcd14e69446de5c',
        convert_to('not-the-who-body', 'UTF8'), false, false, false);`)
    const currentWindow = read('CH', '2026-11-29T00:00:00Z')
    assert.equal(currentWindow.fullProfile, 0)
    assert.equal(currentWindow.slots.find(slot => slot.id === 'K5')?.availability, 'unavailable')
    assert.equal(currentWindow.slots.find(slot => slot.id === 'K5')?.missing, 'k5_originals_not_in_authorized_read_path')
    assert.equal(currentWindow.slots.find(slot => slot.id === 'K4')?.missing, 'k4_national_entry_health_scope_not_bound')
    assert.equal(currentWindow.slots.filter(slot => slot.id.startsWith('Z') && slot.availability === 'unavailable').length, 4)
    const historicalWindow = read('CH', '2026-11-17T14:03:34.493743Z')
    assert.equal(historicalWindow.slots.find(slot => slot.id === 'K5')?.missing, 'k5_originals_not_in_authorized_read_path')
    assert.equal(historicalWindow.slots.find(slot => slot.id === 'K6')?.missing, 'k6_originals_not_in_authorized_read_path')
    assert.equal(read('DE', '2026-11-29T00:00:00Z').slots.find(slot => slot.id === 'K5')?.missing, 'k5_originals_not_in_authorized_read_path')
    assert.equal(read('AT', '2026-11-29T00:00:00Z').slots.find(slot => slot.id === 'K5')?.missing, 'k5_originals_not_in_authorized_read_path')
    const readStarted = Date.now()
    const bounded = read('CH', '2026-11-28T15:30:00Z')
    assert.ok(Date.now() - readStarted < 5000)
    assert.equal(bounded.slots.find(slot => slot.id === 'K1')?.availability, 'unavailable')
    assert.equal((bounded.slots.find(slot => slot.id === 'K1') as { supportingRuleText?: string | null }).supportingRuleText ?? null, null)
    assert.equal(bounded.slots.find(slot => slot.id === 'K2')?.availability, 'unavailable')
    assert.equal(bounded.slots.find(slot => slot.id === 'K3')?.availability, 'unavailable')
    const readbackRun = file('scripts/db/official-truth-v3-throughput-read-contract-a-1/readback.sql')
    assert.equal(readbackRun.status, 0, readbackRun.stderr)
    const plan = ok(`EXPLAIN (ANALYZE)
      SELECT official_v3_throughput_read_private.read_at_v1('CH','2026-11-28 15:30:00+00');`)
    const execution = plan.match(/Execution Time: ([0-9.]+) ms/)
    assert.ok(execution)
    assert.ok(Number(execution?.[1]) < 5000)
    const preflight = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.notEqual(preflight.status, 0)
    assert.match(preflight.stderr, /PREFLIGHT_STOP bg1_alarm_not_catalog_guard/)
    ok(`CREATE SCHEMA official_v3_guard_private; CREATE FUNCTION official_v3_guard_private.alarm_status_v1() RETURNS jsonb LANGUAGE sql AS $$ SELECT '{"status":"current"}'::jsonb $$; CREATE OR REPLACE FUNCTION public.official_v3_guard_alarm_status_v1() RETURNS jsonb LANGUAGE sql AS $$ SELECT official_v3_guard_private.alarm_status_v1() $$;`)
    const preflightAfterGuard = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.notEqual(preflightAfterGuard.status, 0)
    assert.match(preflightAfterGuard.stderr, /PREFLIGHT_STOP dispatcher_capacity_pin_not_in_this_catalog/)
    ok(`CREATE TABLE jetnity_source_dispatch_private.decoy_v1(id integer); ALTER TABLE jetnity_source_dispatch_private.decoy_v1 ADD CONSTRAINT observations_v1_check CHECK (id < 1048576);`)
    const decoyName = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.match(decoyName.stderr, /PREFLIGHT_STOP dispatcher_capacity_pin_not_in_this_catalog/)
    ok(`DROP TABLE jetnity_source_dispatch_private.decoy_v1; DELETE FROM jetnity_source_dispatch_private.observations_v1 WHERE body_bytes < 1000; ALTER TABLE jetnity_source_dispatch_private.observations_v1 ADD CONSTRAINT observations_v1_check CHECK (body_bytes BETWEEN 1000 AND 1048576);`)
    const preflightPass = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.equal(preflightPass.status, 0, preflightPass.stderr)
    assert.match(preflightPass.stdout, /PREFLIGHT_PASS/)
    assert.match(preflightPass.stdout, /planning_arithmetic_not_a_hosted_measurement/)
    assert.match(preflightPass.stdout, /OFFEN/)
    const inventoryPath = 'scripts/db/official-truth-at-whole-originals-v3/predecessor-inventory.sql'
    const inventory = () => {
      const result = spawnSync(join(pgBin, 'psql'), [
        '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A', '-f', inventoryPath,
      ], { env, encoding: 'utf8' })
      assert.equal(result.status, 0, result.stderr)
      return result.stdout.trim()
    }
    const mutated = (statement: string) => {
      const result = spawnSync(join(pgBin, 'psql'), [
        '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A',
      ], { env, encoding: 'utf8', input: `BEGIN;\n${statement}\n\\i ${inventoryPath}\nROLLBACK;\n` })
      assert.equal(result.status, 0, result.stderr)
      return result.stdout.trim()
    }
    const beforeInstallRollback = ok(`SELECT encode(sha256(convert_to(coalesce((SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c JOIN pg_class rel ON rel.oid=c.conrelid WHERE c.conname='at_whole_source_v2_complete' AND rel.relname='whole_originals_v2'), '') || pg_get_functiondef('official_v3_guard_private.alarm_status_v1()'::regprocedure), 'UTF8')), 'hex');`)
    const beforeInventory = inventory()
    assert.match(beforeInventory, /^[0-9a-f]{64}$/)
    for (const change of [
      `UPDATE official_v3_at_private.ch_visa_facts_v4 SET visa_effect = 'changed-same-count' WHERE fact_id = 144;`,
      `ALTER VIEW jetnity_legal_review_private.at_50_group_source_review_v2 RENAME TO ma1_gate_v1;`,
      `GRANT SELECT ON official_v3_at_private.whole_originals_v2 TO anon;`,
      `CREATE OR REPLACE FUNCTION official_v3_at_private.refuse_original_mutation_v2() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$;`,
      `CREATE FUNCTION official_v3_throughput_read_private.read_at_v1(p_only text) RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;`,
      `GRANT anon TO authenticated;`,
      `GRANT anon TO authenticated WITH ADMIN OPTION;`,
      `ALTER TABLE official_v3_at_private.whole_originals_v2 DISABLE TRIGGER at_whole_originals_v2_immutable;`,
      `ALTER TABLE official_v3_at_private.whole_originals_v2 DISABLE ROW LEVEL SECURITY;`,
      `CREATE TABLE official_v3_at_private.whole_originals_v3(id integer);`,
      `UPDATE official_v3_at_private.ch_visa_facts_v4 SET verified_at = verified_at + interval '1 second', source_batch_id = coalesce(source_batch_id, 0) + 1, package_digest = 'changed-package' WHERE fact_id = 144;`,
      `UPDATE jetnity_source_dispatch_private.observations_v1 SET publication_allowed = true WHERE request_id = 90;`,
      `ALTER FUNCTION official_v3_at_private.refuse_original_mutation_v2() OWNER TO anon;`,
      `CREATE POLICY decoy_stop ON official_v3_at_private.whole_originals_v2 AS RESTRICTIVE FOR SELECT TO anon USING (false);`,
      `ALTER DEFAULT PRIVILEGES IN SCHEMA official_v3_at_private GRANT SELECT ON TABLES TO anon;`,
      `CREATE FUNCTION official_v3_at_private.manifest_seal_value_v3() RETURNS text LANGUAGE sql AS $$ SELECT 'swap-a' $$;`,
      `CREATE FUNCTION official_v3_at_private.refuse_original_mutation_v3() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$;`,
    ]) {
      assert.notEqual(mutated(change), beforeInventory, change.slice(0, 48))
      assert.equal(inventory(), beforeInventory, change.slice(0, 48))
    }
    const sealIdentity = mutated(`CREATE FUNCTION official_v3_at_private.manifest_seal_value_v3() RETURNS text LANGUAGE sql AS $$ SELECT 'swap-a' $$;`)
    const refuseIdentity = mutated(`CREATE FUNCTION official_v3_at_private.refuse_original_mutation_v3() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$;`)
    assert.notEqual(sealIdentity, refuseIdentity)
    ok(`GRANT SELECT ON official_v3_at_private.whole_originals_v2 TO anon;`)
    const granted = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.notEqual(granted.status, 0)
    assert.match(granted.stderr, /PREFLIGHT_STOP/)
    ok(`REVOKE SELECT ON official_v3_at_private.whole_originals_v2 FROM anon;`)
    assert.equal(inventory(), beforeInventory)
    for (const planted of [
      `CREATE FUNCTION official_v3_at_private.manifest_accepted_v3() RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;`,
      `CREATE FUNCTION official_v3_at_private.refuse_direct_seal_v3() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$;`,
      `CREATE FUNCTION official_v3_at_private.aggregate_passage_gaps_v3(p_results jsonb) RETURNS text LANGUAGE sql AS $$ SELECT 'x' $$;`,
    ]) {
      ok(planted)
      const blocked = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
      assert.notEqual(blocked.status, 0, planted.slice(0, 72))
      assert.match(blocked.stderr, /PREFLIGHT_STOP v3_already_present/)
      ok(`DROP FUNCTION ${planted.slice(planted.indexOf('official_v3_at_private.'), planted.indexOf(')') + 1)};`)
    }
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 NO FORCE ROW LEVEL SECURITY;`)
    const noForce = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.notEqual(noForce.status, 0)
    assert.match(noForce.stderr, /PREFLIGHT_STOP v2_legacy_pin_changed/)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 FORCE ROW LEVEL SECURITY;`)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 OWNER TO anon;`)
    const ownerDrift = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.notEqual(ownerDrift.status, 0)
    assert.match(ownerDrift.stderr, /PREFLIGHT_STOP v2_legacy_pin_changed/)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 OWNER TO postgres;`)
    ok(`GRANT anon TO authenticated WITH ADMIN OPTION;`)
    const membershipDrift = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.notEqual(membershipDrift.status, 0)
    assert.match(membershipDrift.stderr, /PREFLIGHT_STOP predecessor_protection_changed/)
    ok(`REVOKE anon FROM authenticated;`)
    ok(`ALTER VIEW jetnity_legal_review_private.at_bmi_matrix_source_binding_v1 RENAME TO ma1_source_renamed;`)
    const dependsBefore = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.match(dependsBefore.stderr, /PREFLIGHT_STOP predecessor_protection_changed/)
    ok(`ALTER VIEW jetnity_legal_review_private.ma1_source_renamed RENAME TO at_bmi_matrix_source_binding_v1;`)
    ok(`INSERT INTO jetnity_entry_research_private.passport_visa_v1(rank, citizenship_country_code, official_bmi_name_html, matrix_evidence_present, source_matrix_sha256, priority_file_sha256, source_edition, source_retrieved_at) VALUES (1, 'AT', 'Oesterreich', false, 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778', '4515324024236916142857bf16d67590a7a1ca11c31fd1263e8b7979fd6eb358', '2026-11-06', '2026-11-16 19:45:39+00');`)
    const rowsBefore = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.match(rowsBefore.stderr, /PREFLIGHT_STOP predecessor_protection_changed/)
    ok(`DELETE FROM jetnity_entry_research_private.passport_visa_v1 WHERE citizenship_country_code = 'AT' AND rank = 1;`)
    ok(`CREATE TABLE official_v3_at_private.decoy_seal(id integer);`)
    ok(`CREATE CONSTRAINT TRIGGER whole_originals_v3_seal AFTER INSERT ON official_v3_at_private.decoy_seal DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION official_v3_at_private.refuse_original_mutation_v2();`)
    const sealName = file('scripts/db/official-truth-at-whole-originals-v3/preflight.sql')
    assert.notEqual(sealName.status, 0)
    assert.match(sealName.stderr, /PREFLIGHT_STOP v3_already_present/)
    ok(`DROP TABLE official_v3_at_private.decoy_seal;`)
    assert.equal(inventory(), beforeInventory)
    const rolledFile = file('scripts/db/official-truth-at-whole-originals-v3/install.sql')
    assert.equal(rolledFile.status, 0, rolledFile.stderr)
    assert.equal(inventory(), beforeInventory)
    for (const relation of ['contract_constants_v3', 'original_pins_v3', 'original_batches_v3', 'whole_originals_v3', 'original_batch_seals_v3', 'original_revocations_v3']) {
      assert.equal(ok(`SELECT to_regclass('official_v3_at_private.${relation}') IS NULL;`), 't', relation)
    }
    assert.equal(ok(`SELECT encode(sha256(convert_to(coalesce((SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c JOIN pg_class rel ON rel.oid=c.conrelid WHERE c.conname='at_whole_source_v2_complete' AND rel.relname='whole_originals_v2'), '') || pg_get_functiondef('official_v3_guard_private.alarm_status_v1()'::regprocedure), 'UTF8')), 'hex');`), beforeInstallRollback)
    const readPreflight = file('scripts/db/official-truth-at-whole-originals-v3/dev-preflight-read.sql')
    assert.equal(readPreflight.status, 0, readPreflight.stderr)
    assert.match(readPreflight.stdout, /NOT_RUN/)
    assert.match(readPreflight.stdout, /PIN_DERIVATION_NOT_RUN/)
    assert.match(readPreflight.stdout, /adopted_observed_hashes/)
    const rehearse = (script: string) => spawnSync(join(pgBin, 'psql'), [
      '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-f', script,
    ], {
      env: { ...env, PGOPTIONS: '-c jetnity.v3_successor_rehearsal=isolated-pg17 -c jetnity.v3_reader_definition_sha=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
      encoding: 'utf8',
    })
    const rollbackScript = 'scripts/db/official-truth-at-whole-originals-v3/dev-install-successor.sql'
    const commitScript = 'scripts/db/official-truth-at-whole-originals-v3/dev-install-successor-commit.sql'
    const callerGuc = rehearse(rollbackScript)
    assert.notEqual(callerGuc.status, 0)
    assert.match(callerGuc.stderr, /SUCCESSOR_STOP server_identity_unbound/)
    const commitStop = rehearse(commitScript)
    assert.notEqual(commitStop.status, 0)
    assert.match(commitStop.stderr, /SUCCESSOR_STOP server_identity_unbound/)
    assert.equal(ok(`SELECT to_regclass('official_v3_at_private.successor_gate_v3') IS NULL;`), 't')
    ok(`GRANT EXECUTE ON FUNCTION official_v3_throughput_read_private.read_at_v1(text,timestamptz) TO ot_throughput_visitor;`)
    ok(`GRANT ot_throughput_visitor TO authenticated;`)
    const indirect = rehearse(rollbackScript)
    assert.notEqual(indirect.status, 0)
    assert.match(indirect.stderr, /SUCCESSOR_STOP indirect_privilege/)
    ok(`REVOKE ot_throughput_visitor FROM authenticated;`)
    ok(`REVOKE ALL ON FUNCTION official_v3_throughput_read_private.read_at_v1(text,timestamptz) FROM ot_throughput_visitor;`)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 OWNER TO ot_throughput_visitor;`)
    const successorOwner = rehearse(rollbackScript)
    assert.notEqual(successorOwner.status, 0)
    assert.match(successorOwner.stderr, /SUCCESSOR_STOP owner_drift/)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 OWNER TO postgres;`)
    assert.equal(ok(`SELECT to_regclass('official_v3_at_private.successor_gate_v3') IS NULL;`), 't')
    assert.equal(inventory(), beforeInventory)
    const installSql = readFileSync('scripts/db/official-truth-at-whole-originals-v3/install.sql', 'utf8').replace(/\nROLLBACK;\s*$/, '\nCOMMIT;\n')
    apply('v3-install.sql', installSql)
    assert.equal(read('CH', '2026-11-29T00:00:00Z').slots.find(slot => slot.id === 'K5')?.missing, 'k5_originals_not_in_authorized_read_path')
    fails(`SELECT official_v3_at_private.intake_batch_v3('short', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL);`, /INTAKE_BATCH_ID_REFUSED|INTAKE_BODY_MISSING/)
    fails(`BEGIN; INSERT INTO official_v3_at_private.original_batches_v3(batch_id) VALUES ('partial-batch-stop'); COMMIT;`, /BATCH_INCOMPLETE_STOP/)
    assert.equal(ok(`SELECT count(*) FROM official_v3_at_private.whole_originals_v3;`), '0')
    const capacityFile = join(clusterRoot, 'capacity.sql')
    writeFileSync(capacityFile, `
      CREATE TEMP TABLE capacity_random_v3(body bytea);
      CREATE TEMP TABLE capacity_repeat_v3(body bytea);
      INSERT INTO capacity_random_v3
      SELECT decode(string_agg(encode(gen_random_bytes(1024), 'hex'), ''), 'hex') FROM generate_series(1, 256);
      INSERT INTO capacity_repeat_v3
      SELECT decode(string_agg(repeat('78', 1024), ''), 'hex') FROM generate_series(1, 256);
      SELECT (SELECT octet_length(body) FROM capacity_random_v3)
        || ':' || (SELECT octet_length(body) FROM capacity_repeat_v3)
        || ':' || coalesce((SELECT pg_relation_size(reltoastrelid) FROM pg_class WHERE oid = 'capacity_random_v3'::regclass), 0)
        || ':' || coalesce((SELECT pg_relation_size(reltoastrelid) FROM pg_class WHERE oid = 'capacity_repeat_v3'::regclass), 0)
        || ':' || pg_relation_size('capacity_random_v3')
        || ':' || pg_relation_size('capacity_repeat_v3')
        || ':' || pg_current_wal_lsn();
      DROP TABLE capacity_random_v3;
      DROP TABLE capacity_repeat_v3;
    `)
    const walBefore = ok(`SELECT pg_current_wal_lsn();`)
    const capacityRun = spawnSync(join(pgBin, 'psql'), [
      '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A', '-f', capacityFile,
    ], { env, encoding: 'utf8' })
    assert.equal(capacityRun.status, 0, capacityRun.stderr)
    const [randomBytes, repeatBytes, randomToast, repeatToast, randomHeap, repeatHeap] = capacityRun.stdout.trim().split(':').slice(0, 6).map(item => Number(item))
    assert.equal(randomBytes, 262144)
    assert.equal(repeatBytes, 262144)
    assert.ok(randomToast > repeatToast, capacityRun.stdout.trim())
    assert.ok(randomHeap >= 0 && repeatHeap >= 0)
    const walAfter = ok(`SELECT pg_current_wal_lsn();`)
    assert.notEqual(walBefore, walAfter)
    const pinnedLengths = [34105, 47183, 340857, 73207, 335916, 282028, 366035, 196844, 277931, 5801920]
    assert.equal(pinnedLengths.reduce((sum, length) => sum + length, 0), 7756026)
    const pinnedFile = join(clusterRoot, 'capacity-pinned.sql')
    writeFileSync(pinnedFile, `
      CREATE SCHEMA capacity_probe;
      CREATE TABLE capacity_probe.indexed_random (LIKE official_v3_at_private.whole_originals_v3 INCLUDING DEFAULTS INCLUDING GENERATED INCLUDING INDEXES);
      CREATE TABLE capacity_probe.indexed_repeat (LIKE official_v3_at_private.whole_originals_v3 INCLUDING DEFAULTS INCLUDING GENERATED INCLUDING INDEXES);
      INSERT INTO capacity_probe.indexed_random (evidence_id, official_url, source_retrieved_at, http_status, content_type, original_body, batch_id, provenance)
      SELECT label, 'https://example.invalid/synthetic', '2026-11-28 22:51:43+00', 200, 'text/html; charset=utf-8', substring(decode(string_agg(encode(gen_random_bytes(1024), 'hex'), ''), 'hex') FROM 1 FOR len), 'synthetic-capacity', 'synthetic_capacity_probe'
      FROM (VALUES ${pinnedLengths.map((length, index) => `('L${index}', ${length})`).join(', ')}) AS pins(label, len)
      CROSS JOIN LATERAL generate_series(1, (len + 1023) / 1024) AS chunk
      GROUP BY label, len;
      INSERT INTO capacity_probe.indexed_repeat (evidence_id, official_url, source_retrieved_at, http_status, content_type, original_body, batch_id, provenance)
      SELECT label, 'https://example.invalid/synthetic', '2026-11-28 22:51:43+00', 200, 'text/html; charset=utf-8', substring(decode(string_agg(repeat('78', 1024), ''), 'hex') FROM 1 FOR len), 'synthetic-capacity', 'synthetic_capacity_probe'
      FROM (VALUES ${pinnedLengths.map((length, index) => `('L${index}', ${length})`).join(', ')}) AS pins(label, len)
      CROSS JOIN LATERAL generate_series(1, (len + 1023) / 1024) AS chunk
      GROUP BY label, len;
      SELECT coalesce(string_agg(octet_length(original_body)::text, ',' ORDER BY evidence_id), '') FROM capacity_probe.indexed_random;
      SELECT coalesce(string_agg(octet_length(original_body)::text, ',' ORDER BY evidence_id), '') FROM capacity_probe.indexed_repeat;
      SELECT pg_relation_size('capacity_probe.indexed_random')
        || ':' || coalesce((SELECT pg_relation_size(reltoastrelid) FROM pg_class WHERE oid = 'capacity_probe.indexed_random'::regclass), 0)
        || ':' || pg_indexes_size('capacity_probe.indexed_random')
        || ':' || pg_total_relation_size('capacity_probe.indexed_random')
        || ':' || (SELECT count(*) FROM pg_index WHERE indrelid = 'capacity_probe.indexed_random'::regclass)
        || ':' || (SELECT count(*) FROM pg_index WHERE indrelid = 'official_v3_at_private.whole_originals_v3'::regclass)
        || ':' || pg_relation_size('capacity_probe.indexed_repeat')
        || ':' || coalesce((SELECT pg_relation_size(reltoastrelid) FROM pg_class WHERE oid = 'capacity_probe.indexed_repeat'::regclass), 0)
        || ':' || pg_indexes_size('capacity_probe.indexed_repeat')
        || ':' || pg_current_wal_lsn();
      DROP SCHEMA capacity_probe CASCADE;
    `)
    const pinnedWalBefore = ok(`SELECT pg_current_wal_lsn();`)
    const storeBeforeProbe = ok(`SELECT count(*) FROM official_v3_at_private.whole_originals_v3;`)
    const pinnedRun = spawnSync(join(pgBin, 'psql'), [
      '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A', '-f', pinnedFile,
    ], { env, encoding: 'utf8' })
    assert.equal(pinnedRun.status, 0, pinnedRun.stderr)
    const pinnedLines = pinnedRun.stdout.trim().split('\n')
    assert.deepEqual(pinnedLines[0].split(',').map(Number), pinnedLengths)
    assert.deepEqual(pinnedLines[1].split(',').map(Number), pinnedLengths)
    const [pinnedRandomHeap, pinnedRandomToast, pinnedRandomIndexes, pinnedRandomTotal, pinnedRandomIndexCount, pinnedStoreIndexCount, pinnedRepeatHeap, pinnedRepeatToast, pinnedRepeatIndexes] = pinnedLines[2].split(':').slice(0, 9).map(Number)
    assert.ok(pinnedRandomToast > pinnedRepeatToast, pinnedLines[2])
    assert.ok(pinnedRandomHeap > 0 && pinnedRepeatHeap > 0)
    assert.ok(pinnedRandomIndexes > 0, pinnedLines[2])
    assert.ok(pinnedRepeatIndexes > 0, pinnedLines[2])
    assert.ok(pinnedRandomTotal > pinnedRandomHeap + pinnedRandomToast, pinnedLines[2])
    assert.equal(pinnedRandomIndexCount, pinnedStoreIndexCount)
    assert.ok(pinnedStoreIndexCount > 0)
    const pinnedWal = Number(ok(`SELECT pg_wal_lsn_diff(pg_current_wal_lsn(), '${pinnedWalBefore}');`))
    assert.ok(pinnedWal > 7756026, String(pinnedWal))
    const capacityReserveProven = false
    assert.equal(capacityReserveProven, false)
    assert.equal(ok(`SELECT count(*) FROM official_v3_at_private.whole_originals_v3;`), storeBeforeProbe)
    fails(`SET ROLE anon; SELECT count(*) FROM official_v3_at_private.whole_originals_v3;`, /permission denied/)
    fails(`INSERT INTO official_v3_at_private.original_revocations_v3(evidence_id, batch_id, reason)
      VALUES ('K5-01', 'missing-batch', 'unknown batch must not close a slot');`, /REVOCATION_BATCH_UNKNOWN|foreign key|violates/)
    assert.equal(read('CH', '2026-11-29T00:00:00Z').slots.find(slot => slot.id === 'K5')?.missing, 'k5_originals_not_in_authorized_read_path')
    const syntheticText: Record<string, string> = {
      'K4-01': 'synthetic k4 body not an entry health rule',
      'K4-02': 'synthetic k4 body not an entry health rule',
      'K4-03': 'synthetic k4 body not an entry health rule',
      'K4-04': 'synthetic k4 body not an entry health rule',
      'K4-06': 'synthetic k4 body not an entry health rule',
      'K5-01': '<nav>drei Tage</nav><p>&#167;&nbsp;2 Wohnung: die Unterkunft für höchstens drei Tage ist ausgenommen.</p><p>§ 3 Die Anmeldung erfolgt binnen drei Tagen.</p><p>§ 4 Die Abmeldung erfolgt binnen drei Tagen.</p><p>§ 5 Beherbergungsgäste sind binnen 24 Stunden zu melden. Ein Aufenthalt über zwei Monate ist zusätzlich zu melden. Die Familie wird gemeinsam erfasst. Eine Reisegruppe braucht eine Sammelliste.</p><p>§ 10 Der Betreiber führt das Gästeverzeichnis und bewahrt es sieben Jahre auf.</p><p>§ 11 Ende.</p>',
      'K5-02': '<p>Hinweis gebührenfrei Meldezettel Unterschrift ohne Abschnitt.</p><h2>Wohnsitzanmeldung</h2><p>Das Anmeldeverfahren ist gebührenfrei und verlangt einen eigenen Meldezettel je Person mit Unterschrift.</p>',
      'K5-03': '<h2>Gästeverzeichnis</h2><p>Der Betreiber muss das Gästeverzeichnis führen.</p><p>Die Ortstaxe richtet sich nach lokalem Recht.</p><p>Die Fremdenverkehrsabgabe ist ebenfalls lokal.</p>',
      'K6-01': '<p>Es wird empfohlen, den Reisepass noch gültig zu halten.</p><h2>Minderjährige</h2><p>Minderjährige unter 18 Jahren benötigen ein eigenes Reisedokument, wenn sie ohne gesetzlichen Vertreter reisen, und eine formlose Zustimmung ist empfohlen.</p>',
      'K6-02': '<p>Annex VII 6.1 Accompanied minors at the external border. 6.2 Custody of the accompanying person. 6.3 Unaccompanied minors are checked.</p><p>Article 32 Where border control at internal borders is reintroduced, the relevant provisions apply.</p><p>Article 33 End.</p>',
    }
    const syntheticBytes: Record<string, number> = {
      'K4-01': 34105, 'K4-02': 47183, 'K4-03': 340857, 'K4-04': 73207, 'K4-06': 335916,
      'K5-01': 282028, 'K5-02': 366035, 'K5-03': 196844, 'K6-01': 277931, 'K6-02': 5801920,
    }
    const order = ['K4-01', 'K4-02', 'K4-03', 'K4-04', 'K4-06', 'K5-01', 'K5-02', 'K5-03', 'K6-01', 'K6-02'] as const
    const padded = Object.fromEntries(order.map(id => {
      const head = Buffer.from(syntheticText[id], 'utf8')
      assert.ok(head.length < syntheticBytes[id])
      const body = Buffer.alloc(syntheticBytes[id], 0x78)
      head.copy(body, 0)
      return [id, body]
    }))
    assert.equal(padded['K6-02'].length, 5801920)
    assert.notEqual(sha256(padded['K6-02']), 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2')
    fails(`SELECT official_v3_at_private.intake_batch_v3('synthetic-batch-not-work', ${order.map(() => `convert_to('wrong-body', 'UTF8')`).join(', ')});`, /BODY_PIN_MISMATCH_STOP/)
    const holder = spawn(join(pgBin, 'psql'), [
      '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q',
    ], { env, stdio: ['pipe', 'pipe', 'pipe'] })
    holder.stdin.write(`BEGIN; SELECT pg_advisory_xact_lock(hashtextextended('official-truth-at-whole-originals-v3', 0)); SELECT pg_sleep(30); COMMIT;\n`)
    holder.stdin.end()
    let held = false
    for (let attempt = 0; attempt < 40 && !held; attempt += 1) {
      const look = psql(`SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory') THEN 'held' ELSE 'wait' END;`)
      held = look.stdout.includes('held')
      if (!held) spawnSync('sleep', ['0.1'])
    }
    assert.equal(held, true)
    fails(`SELECT official_v3_at_private.intake_batch_v3('synthetic-batch-not-work', ${order.map(() => `'\\\\x61'::bytea`).join(', ')});`, /INTAKE_LOCK_NOT_ACQUIRED/)
    ok(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE query LIKE '%pg_sleep%' AND pid <> pg_backend_pid();`)
    holder.kill('SIGTERM')
    let released = false
    for (let attempt = 0; attempt < 40 && !released; attempt += 1) {
      const look = psql(`SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory') THEN 'held' ELSE 'free' END;`)
      released = look.stdout.includes('free')
      if (!released) spawnSync('sleep', ['0.1'])
    }
    assert.equal(released, true)
    const refused = file('scripts/db/official-truth-at-whole-originals-v3/synthetic-pin-substitution.sql')
    assert.notEqual(refused.status, 0)
    assert.match(refused.stderr, /SYNTHETIC_SUBSTITUTION_REFUSED/)
    const substitutionFile = join(clusterRoot, 'apply-synthetic.sql')
    writeFileSync(substitutionFile, `SELECT set_config('official_truth.v3_synthetic_test', 'disposable-pg17-not-a-work-original', false);\nCREATE TEMP TABLE synthetic_pin_v3 (evidence_id text PRIMARY KEY, body_digest text NOT NULL);\nINSERT INTO synthetic_pin_v3(evidence_id, body_digest) VALUES ${order.map(id => `('${id}', '${sha256(padded[id])}')`).join(', ')};\n` + readFileSync('scripts/db/official-truth-at-whole-originals-v3/synthetic-pin-substitution.sql', 'utf8'))
    const substitution = file(substitutionFile)
    assert.equal(substitution.status, 0, substitution.stderr)
    assert.match(ok(`SELECT pg_get_functiondef('official_v3_at_private.seal_batch_v3()'::regprocedure);`), /7756026/)
    assert.match(ok(`SELECT pg_get_functiondef('official_v3_at_private.manifest_seal_value_v3()'::regprocedure);`), /synthetic-manifest-not-the-work-archive/)
    const intakeEnv = { ...process.env, OFFICIAL_TRUTH_V3_TARGET_ID: EXPECTED_TARGET_ID, OFFICIAL_TRUTH_V3_IMPORT_COMMIT: 'po-go' }
    bindIsolatedTestSocket(socket)
    const target = { socketDir: socket, port: 5432, user: 'postgres', database: 'postgres', purpose: 'isolated-pg17-test' as const }
    const bodies = order.map(id => padded[id])
    assert.equal(ok(`SELECT official_v3_at_private.aggregate_passage_gaps_v3('[{"gap":"passage_identity_not_verified","failures":[]},{"gap":"k5_03_ortstaxe_sentence","failures":["k5_03_ortstaxe_sentence"]}]'::jsonb);`), 'k5_03_ortstaxe_sentence')
    const catalogBefore = ok(`SELECT official_v3_at_private.predecessor_protection_digest_v3();`)
    await runBoundIntake({ batchId: 'probe-batch-awaiting-go', bodies, target, mode: 'rollback', env: intakeEnv })
    assert.equal(ok(`SELECT count(*) FROM official_v3_at_private.whole_originals_v3;`), '0')
    assert.equal(ok(`SELECT (SELECT count(*) FROM official_v3_at_private.original_batches_v3)::text || ':' || (SELECT count(*) FROM official_v3_at_private.original_batch_seals_v3)::text || ':' || (SELECT count(*) FROM official_v3_at_private.original_revocations_v3)::text;`), '0:0:0')
    assert.equal(ok(`SELECT official_v3_at_private.predecessor_protection_digest_v3();`), catalogBefore)
    assert.equal(ok(`SELECT (public.official_v3_guard_alarm_status_v1()->>'status') || ':' || has_function_privilege('ot_throughput_visitor', 'official_v3_throughput_read_private.read_at_v1(text,timestamptz)', 'EXECUTE')::text;`), 'current:false')
    const broken = bodies.slice()
    broken[0] = Buffer.from('wrong-synthetic-body')
    await assert.rejects(runBoundIntake({ batchId: 'probe-batch-bad', bodies: broken, target, mode: 'rollback', env: intakeEnv }))
    assert.equal(ok(`SELECT count(*) FROM official_v3_at_private.whole_originals_v3;`), '0')
    const jsNorm = normalizeOfficialHtml(syntheticText['K5-01'])
    const sqlNorm = ok(`SELECT official_v3_at_private.normalize_official_html_v3($$${syntheticText['K5-01']}$$);`)
    assert.equal(sqlNorm, jsNorm)
    for (const evidenceId of ['K5-01', 'K5-02', 'K5-03', 'K6-01', 'K6-02']) {
      const jsRules = evaluateEvidence(evidenceId, syntheticText[evidenceId])
      const sqlRules = JSON.parse(ok(`SELECT official_v3_at_private.passage_rules_v3($$${syntheticText[evidenceId]}$$, '${evidenceId}');`)) as { legal: string, gap: string | null, passageSha256: string | null, diagnosticSha256: string | null, originalIdentity: string, originalSha256: string | null, failures: string[], rules: { id: string, status: string }[] }
      assert.equal(sqlRules.legal, jsRules.legal, evidenceId)
      assert.equal(sqlRules.gap, jsRules.gap, evidenceId)
      assert.equal(sqlRules.passageSha256, jsRules.passageSha256, evidenceId)
      assert.equal(sqlRules.diagnosticSha256, jsRules.diagnosticSha256, evidenceId)
      assert.deepEqual(sqlRules.failures, jsRules.failures, evidenceId)
      assert.deepEqual(sqlRules.rules, jsRules.rules, evidenceId)
      assert.equal(jsRules.approvalPin, null)
      assert.equal(jsRules.originalIdentity, 'NOT_RUN')
      assert.equal(sqlRules.originalIdentity, 'NOT_RUN')
      assert.equal(sqlRules.originalSha256, null)
      for (const rule of jsRules.rules as { spans: { startOffset: number, endOffset: number, sha256: string }[] }[]) {
        for (const span of rule.spans) {
          const bytes = Buffer.from(syntheticText[evidenceId], 'utf8').subarray(span.startOffset, span.endOffset)
          assert.equal(sha256(bytes), span.sha256, evidenceId)
          const sqlHex = ok(`SELECT encode(substring(convert_to($$${syntheticText[evidenceId]}$$, 'UTF8') FROM ${span.startOffset + 1} FOR ${span.endOffset - span.startOffset}), 'hex');`)
          assert.equal(sqlHex, bytes.toString('hex'), evidenceId)
        }
      }
    }
    const extraFixtures = [
      ['K6-02', '<p>Article 32 Where border control at internal borders is reintroduced, the relevant provisions do not apply.</p><p>Article 33 End.</p>'],
      ['K6-02', '<p>Annex VII 6.1 Accompanied minors at the external border. 6.2 Custody is not established. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>'],
      ['K5-01', `<p>${Array.from({ length: 29 }, (_, index) => `§ 2 candidate ${index} without the rule.`).join(' ')}</p>`],
      ['K5-01', `<p>${Array.from({ length: 30 }, (_, index) => `§ 2 candidate ${index} without the rule.`).join(' ')}</p>`],
      ['K5-01', `<p>${Array.from({ length: 31 }, (_, index) => `§ 2 candidate ${index} without the rule.`).join(' ')}</p>`],
      ['K5-01', 'vor\r\n\u{1F600} a\u0308 &uuml; <h2>§ 3</h2> Die Anmeldung binnen drei Tagen bleibt erforderlich. nach'],
      ['K5-01', '<p>§ 3 Die Anmeldung binnen drei Tagen bleibt erforderlich. Eine weitere Anmeldung binnen drei Tagen bleibt erforderlich.</p>'],
      ['K5-01', '<p>Inhaltsverzeichnis § 3 Anmeldung siehe oben.</p>'],
      ['K6-02', '<p>See Article 32 in the contents. Article 320 is a different provision.</p>'],
      ['K6-02', '<p>Article 32ä Where border control at internal borders is reintroduced, the relevant provisions apply. Article 33 End.</p>'],
      ['K5-01', '<p>§ 3 Die Anmeldung binnen drei Tagen bleibt erforderlich, Status not_applicable.</p>'],
      ['K5-01', '<p>§ 3 Die Anmeldung binnen drei Tagen ist not applicable.</p>'],
      ['K6-02', '<p>Annex VII 6.10 Accompanied minors. 6.20 Custody. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>'],
      ['K6-02', '<p>Annex VII 16.1 Accompanied minors at the external border. 16.2 Custody of the accompanying person. 16.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>'],
      ['K6-02', '<p>Annex VII 6.1a Accompanied minors at the external border. 6.2 Custody of the accompanying person. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>'],
      ['K6-02', '<p>Annex VII AnnexVII6.1 Accompanied minors at the external border. 6.2 Custody of the accompanying person. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>'],
      ['K6-02', '<p>Annex VII 6.1 Accompanied minors at the external border x16.4 note. 6.2 Custody of the accompanying person. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>'],
      ['K6-02', '<p>Annex VII 6.3 Unaccompanied minors are checked. 6.2 Custody of the accompanying person. 6.1 Accompanied minors at the external border.</p><p>Article 33 End.</p>'],
      ['K6-02', '<p>Annex VII 6.1 Accompanied minors at the external border. 6.2 Custody is nicht established. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>'],
      ['K6-02', '<p>Annex VII 6.1 Accompanied minors at the external border. 6.2 Custody of the person. 6.3 Unaccompanied minors are checked. 6.4 Another material point.</p><p>Article 33 End.</p>'],
      ['K5-02', '<h2>Wohnsitzanmeldung</h2><p>Das Verfahren ist gebührenfrei und verlangt einen Meldezettel mit Unterschrift. Ein zweites Verfahren ist gebührenfrei und verlangt einen Meldezettel mit Unterschrift.</p>'],
      ['K6-01', '<h2>Minderjährige</h2><p>Minderjährige unter 18 Jahren benötigen ein eigenes Reisedokument, wenn sie ohne gesetzlichen Vertreter reisen, und eine formlose Zustimmung ist empfohlen. Weitere Minderjährige unter 18 Jahren benötigen ein eigenes Reisedokument, wenn sie ohne gesetzlichen Vertreter reisen, und eine formlose Zustimmung ist empfohlen.</p>'],
      ['K5-01', '<p>§ 3 Die Anmeldung 😀 binnen drei Tagen bleibt erforderlich.</p>'],
      ['K5-03', '<h2>Gästeverzeichnis</h2><p>Siehe Ortstaxe im Inhaltsverzeichnis.</p>'],
      ['K5-01', `<p>${Array.from({ length: 65 }, (_, index) => `gemäß § ${[2, 3, 4, 5, 10][index % 5]} Abs. 1 Verweis ${index}.`).join(' ')}</p><p>§ 2 Wohnung: die Unterkunft für höchstens drei Tage ist ausgenommen.</p><p>§ 3 Die Anmeldung erfolgt binnen drei Tagen.</p><p>§ 4 Die Abmeldung erfolgt binnen drei Tagen.</p><p>§ 5 Beherbergungsgäste sind binnen 24 Stunden zu melden. Ein Aufenthalt über zwei Monate ist zusätzlich zu melden. Die Familie wird gemeinsam erfasst. Eine Reisegruppe braucht eine Sammelliste.</p><p>§ 10 Der Betreiber führt das Gästeverzeichnis und bewahrt es sieben Jahre auf.</p>`],
      ['K5-01', `<p>${Array.from({ length: 97 }, (_, index) => `gemäß § 2 Abs. 1 Verweis ${index}.`).join(' ')}</p>`],
      ['K5-01', '<p>§ 2 Wohnung: die Unterkunft für höchstens drei Tage ist ausgenommen.</p><p>§ 3 Die Anmeldung erfolgt binnen drei Tagen.</p><p>§ 3 Eine weitere Stelle ohne die Frist.</p><p>§ 4 Die Abmeldung erfolgt binnen drei Tagen.</p><p>§ 5 Beherbergungsgäste sind binnen 24 Stunden zu melden. Ein Aufenthalt über zwei Monate ist zusätzlich zu melden. Die Familie wird gemeinsam erfasst. Eine Reisegruppe braucht eine Sammelliste.</p><p>§ 10 Der Betreiber führt das Gästeverzeichnis und bewahrt es sieben Jahre auf.</p>'],
      ['K6-02', '<p>Contents Annex VII see 6.1 only.</p><p>Annex VII 6.1 Accompanied minors at the external border. see 6.1 again in a note. 6.2 Custody of the accompanying person. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>'],
      ['K6-02', '<p>Annex VI 6.1 Accompanied minors at the external border. 6.2 Custody of the accompanying person. 6.3 Unaccompanied minors are checked.</p><p>Article 33 End.</p>'],
      ['K5-01', '<p>Vgl. § 3 Die Anmeldung erfolgt innerhalb dreier Tage nach der Unterkunftnahme.</p>'],
      ['K5-01', '<p>Hinweis zu § 3 Die Anmeldung erfolgt innerhalb dreier Tage nach der Unterkunftnahme.</p>'],
      ['K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 2</h5><p>(2)</p><ol><li>Die Meldepflicht gilt nicht für eine Unterkunft von höchstens drei Tagen.</li></ol><h2 class="onlyScreenreader">N</h2><h5>§ 3</h5><p>(1) Die Anmeldung erfolgt innerhalb dreier Tage nach der Unterkunftnahme.</p><h2 class="onlyScreenreader">N</h2><h5>§ 4</h5><p>(1) Die Abmeldung erfolgt innerhalb dreier Tage vor oder nach der Aufgabe der Unterkunft.</p><h2 class="onlyScreenreader">N</h2><h5>§ 5</h5><p>(1) Die Meldung erfolgt unverzüglich, spätestens innerhalb von 24 Stunden nach dem Eintreffen.</p><p>(2) Eine Zusatzmeldung ist bei einem Aufenthalt über zwei Monate spätestens am dritten Tag zu erstatten.</p><p>(3) Mindestens ein Gast meldet sich und nennt die verlangten Daten der Mitreisenden. Eine Gruppe von acht Gästen mit einem Reiseleiter und einer Sammelliste samt Bestätigung bleibt höchstens zwei Wochen gemeinsam im selben Betrieb.</p><h2 class="onlyScreenreader">N</h2><h5>§ 10</h5><p>(1) Der Betreiber führt das Verzeichnis.</p><p>(2) Das Verzeichnis ist sieben Jahre aufzubewahren.</p>'],
      ['K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 2</h5><p>(2)</p><ol><li>Die Ausnahme gilt nicht für eine Unterkunft von höchstens drei Tagen.</li></ol>'],
      ['K5-02', '<h2 id="Fristen">Fristen</h2><p>Die Meldezeit beginnt mit der Unterkunftnahme und beträgt drei Tage.</p><h2 id="ZuständigeStelle">Stelle</h2><h2 id="Verfahrensablauf">Ablauf</h2><p>Hinweis im Ablauf.</p><p>Ein Meldezettel mit Unterschrift.</p><h2 id="ErforderlicheUnterlagen">Unterlagen</h2><h2 id="Kosten">Kosten</h2><p>Die Anmeldung ist gebührenfrei.</p><h2 id="ZusätzlicheInformationen">Info</h2>'],
      ['K5-02', '<h3 id="Kosten">Kosten</h3><a href="#Kosten">Kosten</a><script>Kosten Kosten Kosten Kosten Kosten Kosten Kosten</script><h2 id="Kosten">Kosten</h2>'],
      ['K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch zu führen.</p><p>Die Registrierung erfolgt spätestens nach 24 Stunden.</p><p>Die Abmeldung erfolgt bei der Abreise.</p><p>Die Ortstaxe von Wien ist hier erläutert.</p></div>'],
      ['K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch zu führen.</p><p>Die Ortstaxe gilt bundesweit einheitlich.</p></div>'],
      ['K6-01', '<h2 id="header-einreise-sktv4d">Einreise</h2><p>Ein eigenes Reisedokument ist erforderlich.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Einverständniserklärung wird empfohlen. Kopien werden beschrieben.</p><h2 id="header-aufenthalt-xquymn">Aufenthalt</h2>'],
      ['K6-02', '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied minors at the external border x16.4 note. see 6.2 inside.</p><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div><p>Article 32 Where border control at internal borders is reintroduced, the relevant provisions apply.</p><p>Article 33 End.</p>'],
      ['K6-02', '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied minors at the external border.</p></div><div id="anx_VIII"><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div>'],
      ['K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 5</h5><p>(3) Eine Gruppe von nicht acht Gästen mit einem Reiseleiter und einer Sammelliste samt Bestätigung bleibt höchstens zwei Wochen gemeinsam im selben Betrieb.</p>'],
      ['K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 3</h5><p>(1) Die Anmeldung erfolgt innerhalb dreier Tage vor der Unterkunftnahme.</p>'],
      ['K5-02', '<h2 id="Fristen">Fristen</h2><p>Die Meldezeit beträgt drei Tage vor der Unterkunftnahme.</p><h2 id="ZuständigeStelle">Stelle</h2><h2 id="Verfahrensablauf">Ablauf</h2><p>Ein Meldezettel mit Unterschrift.</p><h2 id="ErforderlicheUnterlagen">Unterlagen</h2><h2 id="Kosten">Kosten</h2><p>Die Anmeldung ist gebührenfrei.</p><h2 id="ZusätzlicheInformationen">Info</h2>'],
      ['K5-02', '<h2 id="Fristen">Fristen</h2><p>Die Meldezeit beginnt mit der Unterkunftnahme und beträgt drei Tage.</p><h2 id="ZuständigeStelle">Stelle</h2><h2 id="Verfahrensablauf">Ablauf</h2><p>Ein Meldezettel mit freiwilliger Unterschrift.</p><h2 id="ErforderlicheUnterlagen">Unterlagen</h2><h2 id="Kosten">Kosten</h2><p>Die Anmeldung ist gebührenfrei.</p><h2 id="ZusätzlicheInformationen">Info</h2>'],
      ['K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch nicht zu führen.</p><p>Die Ortstaxe von Wien ist hier erläutert.</p></div>'],
      ['K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch zu führen.</p><p>Die Ortstaxe gilt österreichweit.</p></div>'],
      ['K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch zu führen.</p><p>Die Ortstaxe von Wien gilt in allen Bundesländern.</p></div>'],
      ['K6-01', '<h2 id="header-einreise-sktv4d">Einreise</h2><p>Ein eigenes Reisedokument ist erforderlich.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Mitnahme von Kopien wird empfohlen.</p><h2 id="header-aufenthalt-xquymn">Aufenthalt</h2>'],
      ['K6-01', '<h2 id="header-einreise-sktv4d">Einreise</h2><p>Ein eigenes Reisedokument ist erforderlich.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Einverständniserklärung wird empfohlen. Kopien werden beschrieben.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Einverständniserklärung ist nicht empfohlen.</p><h2 id="header-aufenthalt-xquymn">Aufenthalt</h2>'],
      ['K6-02', '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied.</p><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div>'],
      ['K6-02', '<!-- <div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied minors at the external border.</p><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div> -->'],
      ['K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 2</h5><p>(2)</p><ol><li>Die Meldepflicht gilt nicht für die Verpflegung. Eine Unterkunft von höchstens drei Tagen ist zulässig.</li></ol>'],
      ['K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 3</h5><p>(1) Freiwillige Anmeldung frühestens nach drei Tagen nach der Unterkunftnahme.</p>'],
      ['K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 5</h5><p>(3) Eine Gruppe von höchstens acht Gästen mit einem Reiseleiter und einer Sammelliste samt Bestätigung bleibt mindestens zwei Wochen gemeinsam im selben Betrieb.</p>'],
      ['K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 5</h5><p>(2) Eine Zusatzmeldung ist bei einem Aufenthalt unter zwei Monate spätestens am dritten Tag vor Beginn zu erstatten.</p>'],
      ['K5-01', '<h2 class="onlyScreenreader">N</h2><h5>§ 10</h5><p>(1) Der Betreiber führt das Verzeichnis.</p><p>(2) Die sieben Jahre Berufstätigkeit sind nachzuweisen.</p>'],
      ['K5-02', '<h2 id="Fristen">Fristen</h2><p>Die Meldezeit beginnt mit der Unterkunftnahme und beträgt drei Tage.</p><h2 id="ZuständigeStelle">Stelle</h2><h2 id="Verfahrensablauf">Ablauf</h2><p>Ein Meldezettel mit entbehrlicher Unterschrift.</p><h2 id="ErforderlicheUnterlagen">Unterlagen</h2><h2 id="Kosten">Kosten</h2><p>Die Anmeldung ist gebührenfrei.</p><h2 id="ZusätzlicheInformationen">Info</h2>'],
      ['K5-03', '<div id="content"><h1>Fremdenverkehrsabgabe und Meldepflicht</h1><p>Das Verzeichnis ist elektronisch zu führen.</p><p>Die Ortstaxe von Wien gilt auch in Salzburg und Tirol.</p></div>'],
      ['K6-01', '<h2 id="header-einreise-sktv4d">Einreise</h2><p>Ein eigenes Reisedokument ist erforderlich.</p><p><strong>Minderjährige (bis 18 Jahre)</strong> Eine formlose Einverständniserklärung ist Pflicht. Kopien werden empfohlen.</p><h2 id="header-aufenthalt-xquymn">Aufenthalt</h2>'],
      ['K6-02', '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied luggage crosses the external border while minors wait elsewhere.</p><p class="norm">6.2 Custody records and the accompanying note are separate from the person.</p><p class="norm">6.3 Unaccompanied bags are checked so that they do not leave against the will of the wind.</p></div>'],
      ['K6-02', `<script>var hidden = '<div id="anx_VII"><p class="title-annex-1">ANNEX VII</p><p class="norm">6.1 Accompanied minors at the external border.</p><p class="norm">6.2 Custody of the accompanying person.</p><p class="norm">6.3 Unaccompanied minors are checked so that they do not leave against the will of the holder of custody.</p></div>';</script>`],
      ['SYNTHETIC-BINDING-1', '<section id="synthetic-binding"><p id="part-a">PART-A-TEXT.</p><p id="part-b">PART-B-TEXT.</p></section>'],
      ['SYNTHETIC-BINDING-1', '<section id="synthetic-bindinX"><p id="part-a">PART-A-TEXT.</p><p id="part-b">PART-B-TEXT.</p></section>'],
      ['SYNTHETIC-BINDING-1', '<section id="synthetic-binding"><p id="part-a">PART-A-TEXT!</p><p id="part-b">PART-B-TEXT.</p></section>'],
      ['SYNTHETIC-BINDING-1', '<section id="synthetic-binding"><p id="part-a">PART-B-TEXT.</p><p id="part-b">PART-A-TEXT.</p></section>'],
      ['SYNTHETIC-BINDING-1', '<section id="synthetic-binding"><p id="part-a">PART-A-TEXT.</p>'],
      ['SYNTHETIC-BINDING-1', '<section id="synthetic-binding"><p id="part-a">PART-A-TEXT.</p><p id="part-b">PART-B-TEXT.</p></section>PART-A-TEXT.'],
      ['CONTRACT-PRESENTATION', JSON.stringify({ ...authorizedPassageContract('SYNTHETIC-BINDING-1'), contractVersion: 'passage-binding-v0' })],
      ['CONTRACT-PRESENTATION', JSON.stringify({ ...authorizedPassageContract('SYNTHETIC-BINDING-1'), sourceUrl: 'https://example.invalid/other' })],
      ['CONTRACT-PRESENTATION', JSON.stringify({ ...authorizedPassageContract('SYNTHETIC-BINDING-1'), scope: 'at-national' })],
      ['CONTRACT-PRESENTATION', JSON.stringify({ ...authorizedPassageContract('K5-01'), spans: [{ partId: 'forged', startOffset: 0, endOffset: 1, bytes: 1, sha256: 'ab' }] })],
      ['CONTRACT-PRESENTATION', JSON.stringify({ ...authorizedPassageContract('K5-01'), decisionRef: 'TL-FORGED' })],
      ['CONTRACT-PRESENTATION', JSON.stringify({ ...authorizedPassageContract('SYNTHETIC-BINDING-1'), modality: 'duty' })],
      ...bindingCandidateWire(),
      ['BINDING-CANDIDATE', JSON.stringify({ mode: 'candidate', candidate: syntheticWorkTemplate(), bodiesHex: Object.fromEntries(Object.entries(syntheticWorkBodies()).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')])) })],
    ] as const
    const stable = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(stable)
      if (value && typeof value === 'object') {
        return Object.fromEntries(Object.keys(value as object).sort().map(key => [key, stable((value as Record<string, unknown>)[key])]))
      }
      return value
    }
    const sameDiagnosis = (evidenceId: string, html: string) => {
      const jsRules = evaluateEvidence(evidenceId, html)
      const sqlRules = JSON.parse(ok(`SELECT official_v3_at_private.passage_rules_v3($$${html}$$, '${evidenceId}');`))
      assert.deepEqual(stable(sqlRules), stable(jsRules), html.slice(0, 48))
      const canon = (jsRules.rules as { spans: unknown[] }[]).filter(rule => rule.spans.length > 0).map(rule => canonicalRuleText(rule)).join('\n---\n')
      if (canon) assert.equal(sha256(canon), jsRules.diagnosticSha256, evidenceId)
      assert.equal(jsRules.legal, 'NOT_RUN')
      assert.equal(jsRules.approvalPin, null)
      if (jsRules.gap === 'technical_binding_not_legal_approval') {
        assert.equal(jsRules.originalIdentity, 'SYNTHETIC_NOT_AN_ORIGINAL')
      } else {
        assert.equal(jsRules.originalSha256, null)
      }
      if (evidenceId !== 'BINDING-CANDIDATE') {
        for (const rule of jsRules.rules as { spans: { startOffset: number, endOffset: number, sha256: string }[] }[]) {
          for (const span of rule.spans) {
            const bytes = Buffer.from(html, 'utf8').subarray(span.startOffset, span.endOffset)
            assert.equal(sha256(bytes), span.sha256)
            assert.equal(span.endOffset, span.startOffset + bytes.length)
          }
        }
      }
    }
    for (const [evidenceId, html] of extraFixtures) sameDiagnosis(evidenceId, html)
    const smallBody = Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.')
    const outsideBody = Buffer.from(smallBody)
    outsideBody[0] = 0x42
    const fieldPayloads = [
      JSON.stringify({ mode: 'candidate', candidate: syntheticCandidateTemplate(), bodiesHex: { 'SYN-1': outsideBody.toString('hex') } }),
      `{"mode":"candidate","bodiesHex":{"SYN-1":"${smallBody.toString('hex')}"},"candidate":${JSON.stringify(syntheticCandidateTemplate()).replace('"startOffset":5', '"startOffset":"5"')}}`,
      JSON.stringify({ mode: 'candidate', candidate: syntheticCandidateTemplate(), bodiesHex: { 'SYN-1': smallBody.toString('hex') } }).replace('"proofMode":"synthetic"', '"proofMode":"synthetic","\\u0070roofMode":"work"'),
    ]
    for (const field of ['paragraph', 'archiveRetrievedAt', 'deadlines', 'conditions', 'exceptions', 'sectionId', 'evidenceId', 'editorialEdition'] as const) {
      const mutated = JSON.parse(JSON.stringify(syntheticCandidateTemplate())) as BindingPackage
      if (field === 'paragraph') mutated.parts[0].paragraph = 'Absatz 9'
      else if (field === 'archiveRetrievedAt') mutated.originals[0].archiveRetrievedAt = '2026-12-03T00:00:00.999Z'
      else if (field === 'deadlines') mutated.rules[0].deadlines = ['drei Tage']
      else if (field === 'conditions') mutated.rules[0].conditions = ['nur lokal']
      else if (field === 'exceptions') mutated.rules[0].exceptions = ['keine']
      else if (field === 'sectionId') mutated.rules[0].sectionId = 'other-section'
      else if (field === 'evidenceId') mutated.rules[0].evidenceId = 'SYN-OTHER'
      else mutated.originals[0].editorialEdition = 'changed-edition'
      fieldPayloads.push(JSON.stringify({ mode: 'candidate', candidate: mutated, bodiesHex: { 'SYN-1': smallBody.toString('hex') } }))
    }
    const pythonGap = (payload: string) => execFileSync('python3', ['-c', `
import json, sys
from importlib.machinery import SourceFileLoader
mod = SourceFileLoader('binding_verifier', 'scripts/db/official-truth-at-whole-originals-v3/verify-binding-candidate.py').load_module()
raw = sys.stdin.read()
if mod.duplicate_json_keys(raw):
    print('contract_field_mismatch')
    raise SystemExit
payload = json.loads(raw)
bodies = {key: bytes.fromhex(value) for key, value in (payload.get('bodiesHex') or {}).items()}
print(mod.candidate_gap(payload['candidate'], bodies))
`], { input: payload, encoding: 'utf8' }).trim()
    for (const payload of fieldPayloads) {
      sameDiagnosis('BINDING-CANDIDATE', payload)
      assert.equal(pythonGap(payload), evaluateEvidence('BINDING-CANDIDATE', payload).gap, payload.slice(0, 80))
      assert.notEqual(evaluateEvidence('BINDING-CANDIDATE', payload).gap, 'technical_candidate_not_authorized')
    }
    assert.equal(evaluateEvidence('BINDING-CANDIDATE', fieldPayloads[0]).gap, 'original_changed')
    const keyPaths = (value: unknown, path: Array<string | number> = [], out: Array<Array<string | number>> = []): Array<Array<string | number>> => {
      if (Array.isArray(value)) {
        value.forEach((item, index) => keyPaths(item, path.concat(index), out))
        return out
      }
      if (value && typeof value === 'object') {
        for (const key of Object.keys(value as object)) {
          out.push(path.concat(key))
          const child = (value as Record<string, unknown>)[key]
          if (child && typeof child === 'object') keyPaths(child, path.concat(key), out)
        }
      }
      return out
    }
    const setPath = (root: unknown, path: Array<string | number>, next: unknown) => {
      const copy = structuredClone(root) as Record<string, unknown>
      let cursor = copy as unknown
      for (let index = 0; index < path.length - 1; index += 1) cursor = (cursor as Record<string | number, unknown>)[path[index]]
      ;(cursor as Record<string | number, unknown>)[path[path.length - 1]] = next
      return copy
    }
    const valueMutation = (value: unknown) => value === null ? 'mutated' : typeof value === 'string' ? `${value}#mut` : typeof value === 'number' ? value + 1 : Array.isArray(value) ? value.concat(['mutated']) : value
    const typeMutation = (value: unknown) => typeof value === 'string' ? 1 : typeof value === 'number' ? '1' : value === null ? 1 : Array.isArray(value) ? 'array' : { bad: true }
    const sqlLines = ['SELECT set_config(\'official_truth.v3_synthetic_test\', \'disposable-pg17-not-a-work-original\', false);']
    const sqlExpected: string[] = []
    const sqlLabels: string[] = []
    for (const [name, template, bodies, count] of [
      ['small', syntheticCandidateTemplate(), { 'SYN-1': Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.') }, 56],
      ['work', syntheticWorkTemplate(), syntheticWorkBodies(), 991],
    ] as const) {
      const paths = keyPaths(template)
      assert.equal(paths.length, count, name)
      for (const path of paths) {
        let current: unknown = template
        for (const part of path) current = (current as Record<string | number, unknown>)[part]
        for (const next of [valueMutation(current), typeMutation(current)]) {
          const candidate = setPath(template, path, next)
          const gap = checkBindingPackage({ mode: 'candidate', candidate, bodies }).gap
          assert.notEqual(gap, 'technical_candidate_not_authorized', `${name}:${path.join('.')}`)
          const payload = JSON.stringify({ mode: 'candidate', candidate, bodiesHex: Object.fromEntries(Object.entries(bodies).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')])) })
          sqlLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${payload}$$, 'BINDING-CANDIDATE')->>'gap');`)
          sqlExpected.push(gap)
          sqlLabels.push(`${name}:${path.join('.')}:${typeof next}`)
        }
      }
    }
    const pointPayload = JSON.stringify({ mode: 'candidate', candidate: setPath(syntheticCandidateTemplate(), ['parts', 0, 'point'], 1), bodiesHex: { 'SYN-1': Buffer.from('AAAA-PART-ONE.BBBB-PART-TWO.').toString('hex') } })
    sqlLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${pointPayload}$$, 'BINDING-CANDIDATE')->>'gap');`)
    sqlExpected.push('contract_field_mismatch')
    const probePackage = syntheticWorkTemplate()
    const probeBodies = Object.fromEntries(Object.entries(syntheticWorkBodies()).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')]))
    const probePayload = JSON.stringify({ mode: 'candidate', candidate: probePackage, bodiesHex: probeBodies })
    const mutatedProbe = setPath(probePackage, ['parts', 0, 'paragraph'], 'Absatz 9')
    const mutatedPayload = JSON.stringify({ mode: 'candidate', candidate: mutatedProbe, bodiesHex: probeBodies })
    sqlLines.push(`SELECT set_config('official_truth.v3_synthetic_test', 'disposable-pg17-not-a-work-original:synthetic-work', false);`)
    sqlLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${probePayload}$$, 'BINDING-CANDIDATE')->>'gap');`)
    sqlExpected.push('candidate_identity_mismatch')
    sqlLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${mutatedPayload}$$, 'BINDING-CANDIDATE')->>'gap');`)
    sqlExpected.push('candidate_identity_mismatch')
    sqlLines.push(`SELECT set_config('official_truth.v3_synthetic_test', 'disposable-pg17-not-a-work-original:synthetic-small', false);`)
    sqlLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${probePayload}$$, 'BINDING-CANDIDATE')->>'gap');`)
    sqlExpected.push('candidate_identity_mismatch')
    sqlLines.push(`SELECT set_config('official_truth.v3_synthetic_test', 'disposable-pg17-not-a-work-original', false);`)
    sqlLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${mutatedPayload}$$, 'BINDING-CANDIDATE')->>'gap');`)
    sqlExpected.push('candidate_identity_mismatch')
    const catalogPin = ORIGINAL_IDENTITY_PINS['K5-01']
    const catalogBase = syntheticCandidateTemplate()
    Object.assign(catalogBase.originals[0], {
      evidenceId: 'K5-01', sourceUrl: catalogPin.sourceUrl, editorialEdition: catalogPin.editorialEdition,
      archiveRetrievedAt: '2026-11-28T22:51:46.100Z', sqlRetrievedAt: catalogPin.sqlRetrievedAt, bytes: catalogPin.bytes, sha256: catalogPin.sha256,
    })
    for (const [label, candidate, gap] of [
      ['catalog-source', setPath(catalogBase, ['originals', 0, 'sourceUrl'], 'https://example.invalid/other'), 'source_changed'],
      ['catalog-edition', setPath(catalogBase, ['originals', 0, 'editorialEdition'], '1999-01-01'), 'contract_field_mismatch'],
    ] as const) {
      const payload = JSON.stringify({ mode: 'candidate', candidate })
      sqlLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${payload}$$, 'BINDING-CANDIDATE')->>'gap');`)
      sqlExpected.push(gap)
      sqlLabels.push(label)
      assert.equal(checkBindingPackage({ mode: 'candidate', candidate, bodies: {} }).gap, gap, label)
    }
    const duplicateLiteral = probePayload.replace('"proofMode":"work"', '"proofMode":"work","proofMode":"work"')
    const duplicateUnicode = probePayload.replace('"proofMode":"work"', '"proofMode":"work","\\u0070roofMode":"work"')
    assert.ok(Buffer.byteLength(duplicateLiteral) > 4000)
    sqlLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${duplicateLiteral}$$, 'BINDING-CANDIDATE')->>'gap');`)
    sqlExpected.push('contract_field_mismatch')
    sqlLabels.push('large-duplicate')
    sqlLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${duplicateUnicode}$$, 'BINDING-CANDIDATE')->>'gap');`)
    sqlExpected.push('contract_field_mismatch')
    sqlLabels.push('large-unicode-duplicate')
    assert.equal(readFileSync('scripts/db/official-truth-at-whole-originals-v3/install.sql', 'utf8').includes("octet_length(coalesce(p_html, '')) > 4000"), false)
    assert.equal(readFileSync('scripts/db/official-truth-at-whole-originals-v3/install-commit.sql', 'utf8').includes("octet_length(coalesce(p_html, '')) > 4000"), false)
    const parityFile = join(clusterRoot, 'binding-parity.sql')
    writeFileSync(parityFile, sqlLines.join('\n'))
    const parity = spawnSync(join(pgBin, 'psql'), ['-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A', '-f', parityFile], { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    assert.equal(parity.status, 0, parity.stderr)
    const parityGaps = parity.stdout.trim().split('\n').filter(line => line !== 'disposable-pg17-not-a-work-original' && !line.startsWith('disposable-pg17-not-a-work-original:'))
    assert.equal(parityGaps.length, sqlExpected.length, parity.stdout.slice(0, 200))
    const mismatches = parityGaps.flatMap((gap, index) => gap === sqlExpected[index] ? [] : [`${sqlLabels[index] ?? index}: js=${sqlExpected[index]} sql=${gap}`]).slice(0, 12)
    assert.deepEqual(mismatches, [])
    const originalFunction = ok(`SELECT pg_get_functiondef('official_v3_at_private.passage_rules_v3(text,text)'::regprocedure);`)
    assert.ok(originalFunction.includes(WORK_CANDIDATE_PACKAGE_SHA256))
    const isolatedSqlDir = mkdtempSync(join(process.cwd(), '.isolated-synthetic-pin-'))
    try {
      ok(originalFunction.replaceAll(WORK_CANDIDATE_PACKAGE_SHA256, SYNTHETIC_WORK_PACKAGE_SHA256))
      const isolatedSource = join(process.cwd(), 'scripts/db/official-truth-at-whole-originals-v3')
      for (const name of ['binding-check.mjs', 'verify-binding-candidate.py']) {
        const text = readFileSync(join(isolatedSource, name), 'utf8').replaceAll(WORK_CANDIDATE_PACKAGE_SHA256, SYNTHETIC_WORK_PACKAGE_SHA256)
        assert.equal(text.includes(WORK_CANDIDATE_PACKAGE_SHA256), false, name)
        writeFileSync(join(isolatedSqlDir, name), text)
      }
      assert.ok(readFileSync(join(isolatedSource, 'install.sql'), 'utf8').includes(WORK_CANDIDATE_PACKAGE_SHA256))
      const isolatedJs = await import(pathToFileURL(join(isolatedSqlDir, 'binding-check.mjs')).href)
      const unmutated = syntheticWorkTemplate()
      const unmutatedBodies = syntheticWorkBodies()
      const unmutatedVerdict = isolatedJs.checkBindingPackage({ mode: 'candidate', candidate: unmutated, bodies: unmutatedBodies })
      assert.equal(unmutatedVerdict.gap, 'technical_candidate_not_authorized')
      assert.equal(unmutatedVerdict.legal, 'NOT_RUN')
      assert.equal(unmutatedVerdict.approvalPin, null)
      assert.equal(unmutatedVerdict.authorizedPinCount, 0)
      const unmutatedPayload = JSON.stringify({ mode: 'candidate', candidate: unmutated, bodiesHex: Object.fromEntries(Object.entries(unmutatedBodies).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')])) })
      const unmutatedSql = JSON.parse(ok(`SELECT official_v3_at_private.passage_rules_v3($$${unmutatedPayload}$$, 'BINDING-CANDIDATE');`))
      assert.equal(unmutatedSql.gap, 'technical_candidate_not_authorized')
      assert.equal(unmutatedSql.legal, 'NOT_RUN')
      assert.equal(unmutatedSql.approvalPin, null)
      assert.equal(unmutatedSql.authorizedPinCount, 0)
      const syntheticLines = [`SELECT (official_v3_at_private.passage_rules_v3($$${unmutatedPayload}$$, 'BINDING-CANDIDATE')->>'gap');`]
      const syntheticExpected = ['technical_candidate_not_authorized']
      const syntheticPython: string[] = [JSON.stringify({ candidate: unmutated, bodiesHex: Object.fromEntries(Object.entries(unmutatedBodies).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')])) })]
      const syntheticPaths = keyPaths(unmutated)
      assert.equal(syntheticPaths.length, 991)
      for (const path of syntheticPaths) {
        let current: unknown = unmutated
        for (const part of path) current = (current as Record<string | number, unknown>)[part]
        for (const next of [valueMutation(current), typeMutation(current)]) {
          const candidate = setPath(unmutated, path, next)
          const gap = isolatedJs.checkBindingPackage({ mode: 'candidate', candidate, bodies: unmutatedBodies }).gap
          assert.notEqual(gap, 'technical_candidate_not_authorized', path.join('.'))
          const payload = JSON.stringify({ mode: 'candidate', candidate, bodiesHex: Object.fromEntries(Object.entries(unmutatedBodies).map(([id, bytes]) => [id, Buffer.from(bytes).toString('hex')])) })
          syntheticLines.push(`SELECT (official_v3_at_private.passage_rules_v3($$${payload}$$, 'BINDING-CANDIDATE')->>'gap');`)
          syntheticExpected.push(gap)
          syntheticPython.push(payload)
        }
      }
      assert.equal(syntheticExpected.length, 1983)
      const syntheticFile = join(clusterRoot, 'binding-synthetic-positive.sql')
      writeFileSync(syntheticFile, syntheticLines.join('\n'))
      const syntheticSql = spawnSync(join(pgBin, 'psql'), ['-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A', '-f', syntheticFile], { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      assert.equal(syntheticSql.status, 0, syntheticSql.stderr)
      const syntheticGaps = syntheticSql.stdout.trim().split('\n')
      assert.equal(syntheticGaps.length, syntheticExpected.length)
      const syntheticMismatches = syntheticGaps.flatMap((gap, index) => gap === syntheticExpected[index] ? [] : [`${index}: js=${syntheticExpected[index]} sql=${gap}`]).slice(0, 8)
      assert.deepEqual(syntheticMismatches, [])
      const syntheticPythonGaps = execFileSync('python3', ['-c', `
import json, sys
from importlib.machinery import SourceFileLoader
mod = SourceFileLoader('isolated_verifier', sys.argv[1]).load_module()
if mod.WORK_CANDIDATE_PACKAGE_SHA256 != sys.argv[2]:
    raise SystemExit('synthetic pin was not isolated')
for line in sys.stdin:
    payload = json.loads(line)
    bodies = {key: bytes.fromhex(value) for key, value in payload['bodiesHex'].items()}
    print(mod.candidate_gap(payload['candidate'], bodies))
`, join(isolatedSqlDir, 'verify-binding-candidate.py'), SYNTHETIC_WORK_PACKAGE_SHA256], { input: syntheticPython.join('\n') + '\n', encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim().split('\n')
      assert.equal(syntheticPythonGaps.length, syntheticExpected.length)
      syntheticPythonGaps.forEach((gap, index) => assert.equal(gap, syntheticExpected[index], String(index)))
    } finally {
      ok(originalFunction)
      rmSync(isolatedSqlDir, { recursive: true, force: true })
    }
    for (const evidenceId of ['K5-01', 'K5-02', 'K5-03', 'K6-01', 'K6-02']) sameDiagnosis(evidenceId, syntheticText[evidenceId])
    const multiline = '<script>\nsecret\n</script><nav>\ndrei Tage\n</nav><h2>Wohnsitzanmeldung</h2><p>geb&uuml;hrenfrei</p>'
    assert.equal(ok(`SELECT official_v3_at_private.normalize_official_html_v3($$${multiline}$$);`), normalizeOfficialHtml(multiline))
    const throughProxy = async (mode: 'swallow-ack' | 'drop-before-commit', batchId: string) => {
      const dir = mkdtempSync(join(tmpdir(), 'ot-proxy-'))
      const received: string[] = []
      const forwarded: string[] = []
      const receivedOps: string[] = []
      const forwardedOps: string[] = []
      let commitForwarded = 0
      let sawCommitAck = false
      const server = createServer(clientSocket => {
        const upstream = createConnection(join(socket, '.s.PGSQL.5432'))
        const frontend = new PgFrontend()
        const backend = new PgBackend()
        let pending = Buffer.alloc(0)
        let startup = true
        let dropped = false
        clientSocket.on('data', chunk => {
          if (dropped) return
          if (mode === 'swallow-ack') {
            const added = absorbClientChunk(frontend, chunk)
            received.push(...added.statements)
            receivedOps.push(...added.operations)
            upstream.write(chunk)
            commitForwarded += added.statements.filter(command => command === 'COMMIT').length
            forwarded.push(...added.statements)
            forwardedOps.push(...added.operations)
            return
          }
          pending = Buffer.concat([pending, chunk])
          if (startup) {
            if (pending.length < 8) return
            const len = pending.readInt32BE(0)
            if (pending.length < len) return
            upstream.write(pending.subarray(0, len))
            frontend.push(pending.subarray(0, len))
            pending = pending.subarray(len)
            startup = false
          }
          while (!dropped && pending.length >= 5) {
            const len = pending.readInt32BE(1)
            if (len < 4 || pending.length < 1 + len) return
            const frame = pending.subarray(0, 1 + len)
            const before = frontend.statements.length
            frontend.push(frame)
            const added = frontend.statements.slice(before)
            received.push(...added)
            pending = pending.subarray(frame.length)
            if (added.includes('COMMIT')) {
              dropped = true
              clientSocket.destroy()
              upstream.destroy()
              return
            }
            forwarded.push(...added)
            upstream.write(frame)
          }
        })
        upstream.on('data', chunk => {
          if (mode === 'swallow-ack' && commitForwarded > 0) {
            backend.push(chunk)
            if (backend.commitComplete && backend.readyAfterCommit) {
              sawCommitAck = true
              clientSocket.destroy()
              upstream.end()
            }
            return
          }
          if (!clientSocket.destroyed) clientSocket.write(chunk)
        })
        clientSocket.on('error', () => undefined)
        upstream.on('error', () => undefined)
      })
      await new Promise<void>(resolve => server.listen(join(dir, '.s.PGSQL.5432'), () => resolve()))
      bindIsolatedTestSocket(dir)
      let clientError = ''
      try {
        await runBoundIntake({
          batchId, bodies,
          target: { socketDir: dir, port: 5432, user: 'postgres', database: 'postgres', purpose: 'isolated-pg17-test' },
          mode: 'commit', env: intakeEnv,
        })
      } catch (error) {
        clientError = (error as Error).message
      }
      await new Promise<void>(resolve => server.close(() => resolve()))
      rmSync(dir, { recursive: true, force: true })
      return { received, forwarded, forwardedOps, commitForwarded, clientError, sawCommitAck }
    }
    const predecessorBeforeIntake = inventory()
    const aborted = await throughProxy('drop-before-commit', 'proof-abort-no-effect')
    assert.equal(aborted.clientError, 'TX_STATUS_UNKNOWN')
    assert.deepEqual(aborted.received, ['BEGIN', 'SET', 'SET', 'SELECT', 'SET', 'SELECT', 'COMMIT'])
    assert.equal(aborted.forwarded.includes('COMMIT'), false)
    assert.equal(aborted.commitForwarded, 0)
    assert.equal(ok(`SELECT (SELECT count(*) FROM official_v3_at_private.original_batches_v3)::text || ':' || (SELECT count(*) FROM official_v3_at_private.original_batch_seals_v3)::text || ':' || (SELECT count(*) FROM official_v3_at_private.original_revocations_v3)::text || ':' || (SELECT count(*) FROM official_v3_at_private.whole_originals_v3)::text;`), '0:0:0:0')
    assert.equal(inventory(), predecessorBeforeIntake)
    const lostAck = await throughProxy('swallow-ack', 'synthetic-batch-not-work')
    assert.equal(lostAck.clientError, 'TX_STATUS_UNKNOWN')
    assert.equal(lostAck.sawCommitAck, true)
    assert.equal(lostAck.commitForwarded, 1)
    assert.equal(lostAck.commitForwarded, lostAck.forwarded.filter(command => command === 'COMMIT').length)
    assert.deepEqual(lostAck.forwarded, lostAck.received)
    assert.ok(lostAck.forwardedOps.includes('BIND'))
    assert.ok(lostAck.forwardedOps.includes('EXECUTE'))
    assert.equal(lostAck.forwardedOps.filter(operation => operation === 'QUERY:COMMIT' || operation === 'PARSE:COMMIT').length, 1)
    assert.equal(lostAck.received.filter(command => command === 'COMMIT').length, 1)
    assert.deepEqual(lostAck.received, ['BEGIN', 'SET', 'SET', 'SELECT', 'SET', 'SELECT', 'COMMIT'])
    assert.equal(ok(`SELECT batch_id || ':' || body_count::text || ':' || total_bytes::text FROM official_v3_at_private.original_batch_seals_v3;`), 'synthetic-batch-not-work:10:7756026')
    assert.equal(ok(`SELECT count(*)::text || ':' || coalesce(sum(body_bytes),0)::text FROM official_v3_at_private.whole_originals_v3;`), '10:7756026')
    const storedBodies = ok(`SELECT string_agg(evidence_id || ':' || octet_length(original_body)::text || ':' || encode(sha256(original_body), 'hex'), E'\n' ORDER BY evidence_id) FROM official_v3_at_private.whole_originals_v3;`)
    assert.equal(storedBodies, order.map(id => `${id}:${padded[id].length}:${sha256(padded[id])}`).sort().join('\n'))
    assert.equal(inventory(), predecessorBeforeIntake)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 DISABLE TRIGGER at_whole_originals_v2_immutable;`)
    fails(`SELECT official_v3_at_private.assert_sealed_batch_v3('synthetic-batch-not-work');`, /PROBE_LEGACY_PIN_CHANGED/)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 ENABLE TRIGGER at_whole_originals_v2_immutable;`)
    const protectionBefore = ok(`SELECT official_v3_at_private.predecessor_protection_digest_v3();`)
    assert.equal(protectionBefore, 'ec10ab1c289c8ba2e034aabeaf9dcd363a88e99d8b1bb831d8c46ac3bf9852cc')
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 NO FORCE ROW LEVEL SECURITY;`)
    fails(`SELECT official_v3_at_private.assert_sealed_batch_v3('synthetic-batch-not-work');`, /PROBE_LEGACY_PIN_CHANGED/)
    assert.notEqual(ok(`SELECT official_v3_at_private.predecessor_protection_digest_v3();`), protectionBefore)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 FORCE ROW LEVEL SECURITY;`)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 OWNER TO anon;`)
    fails(`SELECT official_v3_at_private.assert_sealed_batch_v3('synthetic-batch-not-work');`, /PROBE_LEGACY_PIN_CHANGED/)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v2 OWNER TO postgres;`)
    ok(`GRANT anon TO authenticated WITH ADMIN OPTION;`)
    assert.notEqual(ok(`SELECT official_v3_at_private.predecessor_protection_digest_v3();`), protectionBefore)
    fails(`SELECT official_v3_at_private.assert_sealed_batch_v3('synthetic-batch-not-work');`, /PROBE_LEGACY_PIN_CHANGED/)
    ok(`REVOKE anon FROM authenticated;`)
    ok(`ALTER VIEW jetnity_legal_review_private.at_bmi_matrix_source_binding_v1 RENAME TO ma1_source_renamed;`)
    fails(`SELECT official_v3_at_private.assert_sealed_batch_v3('synthetic-batch-not-work');`, /PROBE_LEGACY_PIN_CHANGED/)
    ok(`ALTER VIEW jetnity_legal_review_private.ma1_source_renamed RENAME TO at_bmi_matrix_source_binding_v1;`)
    ok(`INSERT INTO jetnity_entry_research_private.passport_visa_v1(rank, citizenship_country_code, official_bmi_name_html, matrix_evidence_present, source_matrix_sha256, priority_file_sha256, source_edition, source_retrieved_at) VALUES (1, 'AT', 'Oesterreich', false, 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778', '4515324024236916142857bf16d67590a7a1ca11c31fd1263e8b7979fd6eb358', '2026-11-06', '2026-11-16 19:45:39+00');`)
    fails(`SELECT official_v3_at_private.assert_sealed_batch_v3('synthetic-batch-not-work');`, /PROBE_LEGACY_PIN_CHANGED/)
    ok(`DELETE FROM jetnity_entry_research_private.passport_visa_v1 WHERE citizenship_country_code = 'AT' AND rank = 1;`)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v3 DISABLE TRIGGER whole_originals_v3_seal;`)
    fails(`SELECT official_v3_at_private.assert_sealed_batch_v3('synthetic-batch-not-work');`, /PROBE_LEGACY_PIN_CHANGED/)
    ok(`ALTER TABLE official_v3_at_private.whole_originals_v3 ENABLE TRIGGER whole_originals_v3_seal;`)
    assert.equal(ok(`SELECT string_agg(t.tgname || ':' || c.relname || ':' || p.proname || ':' || (t.tgconstraint <> 0)::text, ',' ORDER BY t.tgname) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid WHERE t.tgname IN ('whole_originals_v3_seal', 'original_batches_v3_seal') AND NOT t.tgisinternal;`), 'original_batches_v3_seal:original_batches_v3:seal_batch_v3:true,whole_originals_v3_seal:whole_originals_v3:seal_batch_v3:true')
    assert.equal(ok(`SELECT official_v3_at_private.predecessor_protection_digest_v3();`), protectionBefore)
    assert.equal(ok(`SELECT official_v3_at_private.assert_sealed_batch_v3('synthetic-batch-not-work');`), '')
    assert.equal(ok(`SELECT octet_length(original_body) FROM official_v3_at_private.whole_originals_v3 WHERE evidence_id = 'K6-02';`), '5801920')
    assert.equal(ok(`SELECT manifest_sha256 FROM official_v3_at_private.original_batch_seals_v3;`), 'synthetic-manifest-not-the-work-archive')
    const postcheck = file('scripts/db/official-truth-at-whole-originals-v3/postcheck.sql')
    assert.equal(postcheck.status, 0, postcheck.stderr)
    assert.match(postcheck.stdout, /7756026/)
    const store = (passport: string, asOf: string, guard: string, regime: string) => JSON.parse(ok(
      `SELECT official_v3_at_private.k5_k6_from_store_v3('${passport}', '${asOf}', '${guard}', ${regime === '' ? 'NULL' : `'${regime}'`});`,
    )) as { k5: { availability: string; missing: string | null; ruleText: string | null }; k6: { availability: string; missing: string | null; ruleText: string | null } }
    const positive = store('CH', '2026-11-29T00:00:00Z', 'bg1_current', 'ch_fza_free_movement')
    assert.equal(positive.k5.availability, 'unavailable')
    assert.equal(positive.k6.availability, 'unavailable')
    assert.equal(positive.k5.missing, 'passage_binding_open,passage_binding_open,passage_binding_open')
    assert.equal(positive.k6.missing, 'passage_binding_open,passage_binding_open')
    assert.equal(positive.k5.ruleText, null)
    assert.equal(positive.k6.ruleText, null)
    assert.equal(store('CH', '2026-11-17T14:03:34.493743Z', 'bg1_current', 'ch_fza_free_movement').k5.missing, 'k5_originals_not_in_authorized_read_path')
    assert.equal(store('DE', '2026-11-29T00:00:00Z', 'bg1_current', 'eu_free_movement').k5.missing, 'de_k5_scope_not_proven_from_ch_originals')
    assert.equal(store('AT', '2026-11-29T00:00:00Z', 'bg1_current', 'own_state').k6.missing, 'at_k6_not_inferred_from_ch_route')
    assert.equal(store('CH', '2026-11-29T00:00:00Z', 'bg1_not_current', 'ch_fza_free_movement').k5.missing, 'k5_core_gate_closed')
    const gated = read('CH', '2026-11-29T00:00:00Z')
    assert.equal(gated.slots.find(slot => slot.id === 'K5')?.missing, 'k5_core_gate_closed')
    assert.equal(gated.slots.find(slot => slot.id === 'K5')?.availability, 'unavailable')
    assert.equal(gated.slots.find(slot => slot.id === 'K4')?.availability, 'unavailable')
    assert.equal(gated.slots.find(slot => slot.id === 'K1')?.missing, 'bmi_matrix_original_body_not_in_environment')
    assert.equal(gated.fullProfile, 0)
    assert.equal(gated.productiveAnswer, VISITOR_UNAVAILABLE_ANSWER)
    assert.equal(read('DE', '2026-11-29T00:00:00Z').slots.find(slot => slot.id === 'K5')?.missing, 'de_k5_scope_not_proven_from_ch_originals')
    const digestBefore = ok(`SELECT string_agg(evidence_id || ':' || body_digest, ',' ORDER BY evidence_id) FROM official_v3_at_private.whole_originals_v3;`)
    ok(`SELECT official_v3_at_private.revoke_sealed_evidence_v3('synthetic-batch-not-work', 'K5-01', 'synthetic revocation of the sealed test batch');`)
    const revokedNow = store('CH', '2026-11-29T00:00:00Z', 'bg1_current', 'ch_fza_free_movement')
    const revokedThen = store('CH', '2026-11-17T14:03:34.493743Z', 'bg1_current', 'ch_fza_free_movement')
    assert.equal(revokedNow.k5.missing, 'original_batch_revoked')
    assert.equal(revokedNow.k5.availability, 'unavailable')
    assert.equal(revokedNow.k6.availability, 'unavailable')
    assert.equal(revokedNow.k6.missing, 'passage_binding_open,passage_binding_open')
    assert.equal(revokedThen.k5.missing, 'original_batch_revoked')
    assert.equal(ok(`SELECT string_agg(evidence_id || ':' || body_digest, ',' ORDER BY evidence_id) FROM official_v3_at_private.whole_originals_v3;`), digestBefore)
    assert.equal(read('CH', '2026-11-29T00:00:00Z').slots.find(slot => slot.id === 'K1')?.missing, 'bmi_matrix_original_body_not_in_environment')
    assert.equal(read('CH', '2026-11-29T00:00:00Z').fullProfile, 0)
    fails(`SELECT official_v3_at_private.revoke_sealed_evidence_v3('synthetic-batch-not-work', 'K5-01', 'synthetic revocation of the sealed test batch');`, /unique|duplicate/i)
    fails(`SELECT official_v3_at_private.intake_batch_v3('synthetic-batch-replay', ${order.map(() => `'\\\\x61'::bytea`).join(', ')});`, /INTAKE_CONFLICT_STOP/)
    fails(`UPDATE official_v3_at_private.whole_originals_v3 SET provenance = provenance;`, /append-only/)
    fails(`DELETE FROM official_v3_at_private.original_revocations_v3;`, /append-only/)
    const afterInstall = file('scripts/db/official-truth-v3-throughput-read-contract-a-1/readback-after-install.sql')
    assert.equal(afterInstall.status, 0, afterInstall.stderr)
    const relationBytes = Number(ok(`SELECT pg_total_relation_size('official_v3_at_private.whole_originals_v3');`))
    const tableBytes = Number(ok(`SELECT pg_table_size('official_v3_at_private.whole_originals_v3');`))
    assert.ok(relationBytes > 0)
    assert.ok(tableBytes > 0)
    assert.ok(tableBytes < 7756026)
  } finally {
    stop()
    rmSync(clusterRoot, { recursive: true, force: true })
  }
})
