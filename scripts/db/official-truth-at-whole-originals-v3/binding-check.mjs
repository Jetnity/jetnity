import { createHash } from 'node:crypto'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

// passage-binding-v1. The checker does not interpret legal text.
// Authorized passage pins stay at zero. Original identity pins below are the
// existing whole-file pins, not passage pins.
export const PASSAGE_BINDING_CONTRACT = 'passage-binding-v1'
export const AUTHORIZED_PIN_COUNT = 0
export const CRLF_SHIFT_BYTES = 1656
export const FIVE_ORIGINAL_BYTE_SUM = 6924758
export const WORK_INVENTORY = Object.freeze({
  originals: 5,
  rules: 16,
  parts: 45,
  assignments: 109,
})
export const ANNEX_VII_PARTS = Object.freeze({
  P40: Object.freeze({ startOffset: 4335092, endOffset: 4335398 }),
  P41: Object.freeze({ startOffset: 4335497, endOffset: 4336119 }),
  P42: Object.freeze({ startOffset: 4336218, endOffset: 4336564 }),
})
export const ORIGINAL_IDENTITY_PINS = Object.freeze({
  'K5-01': Object.freeze({
    bytes: 282028,
    sha256: 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855',
    sourceUrl: 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&FassungVom=2026-11-28&Gesetzesnummer=10005799',
    editorialEdition: '2026-11-28',
    sqlRetrievedAt: '2026-11-28T22:51:46Z',
  }),
  'K5-02': Object.freeze({
    bytes: 366035,
    sha256: '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6',
    sourceUrl: 'https://www.oesterreich.gv.at/de/themen/persoenliche_dokumente_und_bestaetigungen/an__abmeldung_des_wohnsitzes/Seite.1180200',
    editorialEdition: '2026-01-13',
    sqlRetrievedAt: '2026-11-28T22:51:47Z',
  }),
  'K5-03': Object.freeze({
    bytes: 196844,
    sha256: '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e',
    sourceUrl: 'https://www.oesterreich.gv.at/de/themen/reisen_und_freizeit/reisen-und-ferien/7/Seite.2960407',
    editorialEdition: '2026-01-15',
    sqlRetrievedAt: '2026-11-28T22:51:47Z',
  }),
  'K6-01': Object.freeze({
    bytes: 277931,
    sha256: '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b',
    sourceUrl: 'https://www.oesterreich.gv.at/de/themen/eu_und_international/reisen-in-der-eu-/Seite.2397001',
    editorialEdition: '2025-04-02',
    sqlRetrievedAt: '2026-11-28T22:51:48Z',
  }),
  'K6-02': Object.freeze({
    bytes: 5801920,
    sha256: 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2',
    sourceUrl: 'https://eur-lex.europa.eu/eli/reg/2016/399',
    editorialEdition: '2025-10-12',
    sqlRetrievedAt: '2026-11-28T22:51:50Z',
  }),
})
const CATALOG_IDS = Object.freeze(Object.keys(ORIGINAL_IDENTITY_PINS))
const CONTEXTS = Object.freeze(['scope', 'duty', 'recommendation', 'deadline', 'condition', 'exception'])
export const CANDIDATE_MANIFEST_STATUS = 'CANDIDATE_ONLY'
// Set only after a Technical Lead reconciliation. Never copy a hash of the presented package.
export const WORK_CANDIDATE_PACKAGE_SHA256 = null
export const REQUIRED_CHECKER_FILES = Object.freeze(['binding-check.mjs', 'verify-binding-candidate.mjs', 'verify-binding-candidate.py'])

export function compareCandidatePin(candidate, expectedPin) {
  if (typeof expectedPin !== 'string' || !/^[0-9a-f]{64}$/.test(expectedPin)) return 'candidate_identity_unbound'
  const actual = sha256(Buffer.from(canonicalJson(candidate), 'utf8'))
  return actual === expectedPin ? null : 'candidate_identity_mismatch'
}

export function assessCheckerGate({ pinFiles, manifest, actualHashes, actualHead, pinFileSha256 }) {
  if (!manifest || typeof manifest.exactHead !== 'string' || !/^[0-9a-f]{40}$/.test(manifest.exactHead) || typeof manifest.pinFileSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(manifest.pinFileSha256)) {
    return { ok: false, reason: 'tl_manifest_unbound' }
  }
  if (manifest.pinFileSha256 !== pinFileSha256) return { ok: false, reason: 'tl_pin_file_mismatch' }
  if (manifest.exactHead !== actualHead) return { ok: false, reason: 'exact_head_mismatch' }
  if (!pinFiles || typeof pinFiles !== 'object' || Array.isArray(pinFiles)) return { ok: false, reason: 'checker_pins_invalid' }
  const names = Object.keys(pinFiles)
  if (names.length === 0) return { ok: false, reason: 'checker_pins_empty' }
  const unknown = names.filter(name => !REQUIRED_CHECKER_FILES.includes(name))
  if (unknown.length > 0) return { ok: false, reason: 'checker_pins_extra' }
  if (names.length !== REQUIRED_CHECKER_FILES.length) return { ok: false, reason: 'checker_pins_incomplete' }
  for (const name of REQUIRED_CHECKER_FILES) {
    if (typeof pinFiles[name] !== 'string' || !/^[0-9a-f]{64}$/.test(pinFiles[name])) return { ok: false, reason: 'checker_pins_invalid' }
    if (pinFiles[name] !== actualHashes[name]) return { ok: false, reason: 'checker_file_mismatch' }
  }
  return { ok: true, reason: null }
}

export function classifyLocalProof({ synthetic, proofMode, packageGap, enginesEqual, integrityAfter, integrityBefore, originalsComplete, digestCount, digestsMatch, assignmentCount, assignmentsBound, ruleCount, authorizedPinCount, gateOk, checkerPinsMatch }) {
  const measured = proofMode === 'work'
    && enginesEqual === true
    && integrityAfter === true
    && digestCount === 45
    && digestsMatch === true
    && assignmentCount === 109
    && assignmentsBound === true
    && ruleCount === 16
    && authorizedPinCount === 0
    && gateOk === true
    && checkerPinsMatch === true
    && (packageGap === 'technical_candidate_not_authorized' || packageGap === 'candidate_identity_unbound')
  const realOriginal = measured && synthetic === false && integrityBefore === true
  const syntheticTechnical = measured && synthetic === true && originalsComplete === true && packageGap === 'technical_candidate_not_authorized'
  return {
    technicalMeasurement: realOriginal || syntheticTechnical,
    workOriginalProof: realOriginal,
    exitCode: realOriginal || syntheticTechnical ? 0 : 2,
  }
}
export const CANONICAL_RULES = Object.freeze([
  ['k5_01_s2_three_day_exception', 'K5-01', '§ 2', '§ 2', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_01_s3_registration_deadline', 'K5-01', '§ 3', '§ 3', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_01_s4_deregistration_deadline', 'K5-01', '§ 4', '§ 4', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_01_s5_lodging_24_hours', 'K5-01', '§ 5', '§ 5', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_01_s5_over_two_months', 'K5-01', '§ 5', '§ 5', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_01_s5_family', 'K5-01', '§ 5', '§ 5', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_01_s5_group', 'K5-01', '§ 5', '§ 5', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_01_s10_operator_register', 'K5-01', '§ 10', '§ 10', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_02_fee_free_registration_sentence', 'K5-02', 'Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes', 'Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_03_guest_register_duty', 'K5-03', 'div#content', 'div#content', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_03_registration_24_hours', 'K5-03', 'div#content', 'div#content', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_03_departure', 'K5-03', 'div#content', 'div#content', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k5_03_ortstaxe_sentence', 'K5-03', 'div#content', 'wien-local', 'duty', 'HOLD', 'PARTIAL_HOLD'],
  ['k6_01_minor_consent_passage', 'K6-01', 'header-einreise-sktv4d', 'header-einreise-sktv4d', 'recommendation', 'HOLD', 'PARTIAL_HOLD'],
  ['k6_02_annex_vii_points_6_1_to_6_3', 'K6-02', 'Annex VII', 'Annex VII', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
  ['k6_02_article_32_internal_borders', 'K6-02', 'Article 32', 'Article 32', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'],
].map(([ruleId, evidenceId, sectionId, scope, modality, completeness, reviewStatus]) => Object.freeze({
  ruleId, evidenceId, sectionId, scope, modality, completeness, reviewStatus,
})))
const SYNTHETIC_RULE = Object.freeze({
  ruleId: 'R1', scope: 'synthetic-local', modality: 'recommendation', completeness: 'COMPLETE',
  reviewStatus: 'CANDIDATE_NOT_AUTHORIZED', requiredParts: Object.freeze(['A', 'B']), requiredContexts: Object.freeze(['scope']),
})

function partialAlias(ruleId) {
  const id = String(ruleId).toLowerCase()
  if (id === 'k5_03_ortstaxe_sentence' || id === 'k6_01_minor_consent_passage') return null
  if (id === 'r13' || id.startsWith('r13-') || id.startsWith('r13_') || id.includes('ortstaxe')) return 'k5_03_ortstaxe_sentence'
  if (id === 'r14' || id.startsWith('r14-') || id.startsWith('r14_') || id.includes('minor_consent') || id.includes('passherkunft')) return 'k6_01_minor_consent_passage'
  return null
}

function expectedRule(proofMode, ruleId) {
  if (partialAlias(ruleId)) return { alias: true }
  if (proofMode === 'synthetic' && ruleId === SYNTHETIC_RULE.ruleId) return SYNTHETIC_RULE
  if (proofMode === 'work') return CANONICAL_RULES.find(rule => rule.ruleId === ruleId) ?? null
  return null
}

const SYNTHETIC_BODY = 'AAAA-PART-ONE.BBBB-PART-TWO.'
const syntheticBodyBytes = Buffer.from(SYNTHETIC_BODY, 'utf8')
const syntheticPart = (partId, point, start, end) => {
  const slice = syntheticBodyBytes.subarray(start, end)
  return {
    partId, evidenceId: 'SYN-1', sectionId: 's', paragraph: null, point,
    startOffset: start, endOffset: end, bytes: end - start, sha256: sha256(slice),
  }
}
export function syntheticCandidateTemplate() {
  return {
    contractVersion: PASSAGE_BINDING_CONTRACT,
    packageKind: 'candidate',
    proofMode: 'synthetic',
    decisionRef: null,
    approvalPin: null,
    reviewStatus: 'CANDIDATE_NOT_AUTHORIZED',
    inventory: null,
    originals: [{
      evidenceId: 'SYN-1', sourceUrl: 'https://example.invalid/s', legalState: 'NOT_RUN', editorialEdition: 'synthetic',
      archiveRetrievedAt: '2026-12-03T00:00:00.500Z', sqlRetrievedAt: '2026-12-03T00:00:00Z',
      bytes: syntheticBodyBytes.length, sha256: sha256(syntheticBodyBytes),
    }],
    parts: [syntheticPart('A', '1', 5, 14), syntheticPart('B', '2', 19, 28)],
    rules: [{
      ...SYNTHETIC_RULE,
      evidenceId: 'SYN-1',
      sectionId: 's',
      decisionRef: null,
      deadlines: [],
      conditions: [],
      exceptions: [],
      requiredParts: ['A', 'B'],
      requiredContexts: ['scope'],
    }],
    assignments: [
      { ruleId: 'R1', partId: 'A', contextId: 'scope' },
      { ruleId: 'R1', partId: 'B', contextId: 'scope' },
    ],
  }
}
const PACKAGE_KEYS = Object.freeze(['approvalPin', 'assignments', 'contractVersion', 'decisionRef', 'inventory', 'originals', 'packageKind', 'parts', 'proofMode', 'reviewStatus', 'rules'])
const ORIGINAL_KEYS = Object.freeze(['archiveRetrievedAt', 'bytes', 'editorialEdition', 'evidenceId', 'legalState', 'sha256', 'sourceUrl', 'sqlRetrievedAt'])
const PART_KEYS = Object.freeze(['bytes', 'endOffset', 'evidenceId', 'paragraph', 'partId', 'point', 'sectionId', 'sha256', 'startOffset'])
const RULE_KEYS = Object.freeze(['completeness', 'conditions', 'deadlines', 'decisionRef', 'evidenceId', 'exceptions', 'modality', 'requiredContexts', 'requiredParts', 'reviewStatus', 'ruleId', 'scope', 'sectionId'])
const ASSIGNMENT_KEYS = Object.freeze(['contextId', 'partId', 'ruleId'])

function exactKeys(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const present = Object.keys(value)
  return present.length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(value, key))
}

function isInteger(value) {
  return typeof value === 'number' && Number.isInteger(value)
}

function isStringList(value) {
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

function isSha256(value) {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
}

export function canonicalJson(value) {
  if (value === null) return 'null'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(item => canonicalJson(item)).join(',')}]`
  const keys = Object.keys(value).sort()
  return `{${keys.map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`
}

export function hasDuplicateJsonKeys(text) {
  let index = 0
  const stack = []
  const next = () => { while (index < text.length && ' \n\r\t'.includes(text[index])) index += 1 }
  while (index < text.length) {
    next()
    const mark = text[index]
    if (mark === '{' ) { stack.push(new Set()); index += 1; continue }
    if (mark === '[') { stack.push(null); index += 1; continue }
    if (mark === '}' || mark === ']') { stack.pop(); index += 1; continue }
    if (mark === ',') { index += 1; continue }
    if (mark !== '"') { index += 1; continue }
    const start = index
    index += 1
    while (index < text.length) {
      if (text[index] === '\\') { index += 2; continue }
      if (text[index] === '"') { index += 1; break }
      index += 1
    }
    const parent = stack[stack.length - 1]
    next()
    if (text[index] !== ':' || !(parent instanceof Set)) continue
    const key = JSON.parse(text.slice(start, index))
    if (parent.has(key)) return true
    parent.add(key)
    index += 1
  }
  return false
}

export function contractSchemaGap(candidate) {
  if (!exactKeys(candidate, PACKAGE_KEYS)) return 'contract_field_mismatch'
  if (!Array.isArray(candidate.originals) || !Array.isArray(candidate.parts) || !Array.isArray(candidate.rules) || !Array.isArray(candidate.assignments)) return 'contract_field_mismatch'
  for (const original of candidate.originals) {
    if (!exactKeys(original, ORIGINAL_KEYS) || typeof original.evidenceId !== 'string' || typeof original.sourceUrl !== 'string' || typeof original.legalState !== 'string' || typeof original.editorialEdition !== 'string' || typeof original.archiveRetrievedAt !== 'string' || typeof original.sqlRetrievedAt !== 'string' || !isInteger(original.bytes) || !isSha256(original.sha256)) return 'contract_field_mismatch'
  }
  for (const part of candidate.parts) {
    if (!exactKeys(part, PART_KEYS) || typeof part.partId !== 'string' || typeof part.evidenceId !== 'string' || typeof part.sectionId !== 'string' || (part.paragraph !== null && typeof part.paragraph !== 'string') || (part.point !== null && typeof part.point !== 'string') || !isInteger(part.startOffset) || !isInteger(part.endOffset) || !isInteger(part.bytes) || !isSha256(part.sha256)) return 'contract_field_mismatch'
  }
  for (const rule of candidate.rules) {
    if (!exactKeys(rule, RULE_KEYS) || typeof rule.ruleId !== 'string' || typeof rule.evidenceId !== 'string' || typeof rule.sectionId !== 'string' || typeof rule.scope !== 'string' || typeof rule.modality !== 'string' || typeof rule.completeness !== 'string' || typeof rule.reviewStatus !== 'string' || (rule.decisionRef !== null && typeof rule.decisionRef !== 'string') || !isStringList(rule.requiredParts) || !isStringList(rule.requiredContexts) || !isStringList(rule.deadlines) || !isStringList(rule.conditions) || !isStringList(rule.exceptions)) return 'contract_field_mismatch'
  }
  for (const assignment of candidate.assignments) {
    if (!exactKeys(assignment, ASSIGNMENT_KEYS) || typeof assignment.ruleId !== 'string' || typeof assignment.partId !== 'string' || typeof assignment.contextId !== 'string') return 'contract_field_mismatch'
  }
  return null
}

export const SYNTHETIC_CANDIDATE_SHA256 = sha256(Buffer.from(canonicalJson(syntheticCandidateTemplate()), 'utf8'))

export function syntheticWorkTemplate() {
  const evidenceIds = ['SYN-W1', 'SYN-W2', 'SYN-W3', 'SYN-W4', 'SYN-W5']
  const bodies = evidenceIds.map((evidenceId, index) => Buffer.alloc(12, 65 + index))
  const originals = evidenceIds.map((evidenceId, index) => ({
    evidenceId,
    sourceUrl: `https://example.invalid/work-${index + 1}`,
    legalState: 'NOT_RUN',
    editorialEdition: 'synthetic-work',
    archiveRetrievedAt: `2026-12-03T00:00:0${index}.100Z`,
    sqlRetrievedAt: `2026-12-03T00:00:0${index}Z`,
    bytes: bodies[index].length,
    sha256: sha256(bodies[index]),
  }))
  const parts = []
  evidenceIds.forEach((evidenceId, index) => {
    for (let offset = 0; offset < 9; offset += 1) {
      const slice = bodies[index].subarray(offset, offset + 1)
      parts.push({
        partId: `P${String(parts.length + 1).padStart(3, '0')}`,
        evidenceId,
        sectionId: `section-${index + 1}`,
        paragraph: null,
        point: String(offset + 1),
        startOffset: offset,
        endOffset: offset + 1,
        bytes: 1,
        sha256: sha256(slice),
      })
    }
  })
  const rules = CANONICAL_RULES.map((rule, index) => ({
    ruleId: rule.ruleId,
    evidenceId: evidenceIds[Math.min(index, evidenceIds.length - 1)],
    sectionId: rule.sectionId,
    scope: rule.scope,
    modality: rule.modality,
    completeness: rule.completeness,
    reviewStatus: rule.reviewStatus,
    decisionRef: null,
    requiredParts: [parts[index].partId],
    requiredContexts: ['scope'],
    deadlines: [],
    conditions: [],
    exceptions: [],
  }))
  const assignments = []
  parts.forEach((part, index) => assignments.push({ ruleId: rules[index % rules.length].ruleId, partId: part.partId, contextId: 'scope' }))
  const extraContexts = ['deadline', 'condition', 'exception', 'duty']
  rules.forEach(rule => {
    for (const contextId of extraContexts) assignments.push({ ruleId: rule.ruleId, partId: rule.requiredParts[0], contextId })
  })
  return {
    contractVersion: PASSAGE_BINDING_CONTRACT,
    packageKind: 'candidate',
    proofMode: 'work',
    decisionRef: null,
    approvalPin: null,
    reviewStatus: 'CANDIDATE_NOT_AUTHORIZED',
    inventory: null,
    originals,
    parts,
    rules,
    assignments,
  }
}

export function syntheticWorkBodies() {
  return Object.fromEntries(['SYN-W1', 'SYN-W2', 'SYN-W3', 'SYN-W4', 'SYN-W5'].map((evidenceId, index) => [evidenceId, Buffer.alloc(12, 65 + index)]))
}

export const SYNTHETIC_WORK_PACKAGE_SHA256 = sha256(Buffer.from(canonicalJson(syntheticWorkTemplate()), 'utf8'))

export function truncationHolds(archiveRetrievedAt, sqlRetrievedAt) {
  const archive = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})\.(\d{1,6})Z$/.exec(archiveRetrievedAt ?? '')
  const sql = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})Z$/.exec(sqlRetrievedAt ?? '')
  if (!archive || !sql) return false
  return `${archive[1]}Z` === sqlRetrievedAt
}

function envelope(gap, mode, spans = []) {
  const technical = gap === 'technical_candidate_not_authorized' || gap === 'technical_binding_not_legal_approval'
  const identity = gap === 'technical_binding_not_legal_approval' ? 'SYNTHETIC_NOT_AN_ORIGINAL' : 'NOT_RUN'
  const diagnosticSha256 = technical && spans.length > 0 ? sha256(Buffer.from([
    'passage-diagnostic-v1',
    'binding_package',
    'HOLD',
    mode,
    'parts',
    ...spans.map(span => `${span.startOffset} ${span.endOffset} ${span.sha256}`),
  ].join('\n'), 'utf8')) : null
  return {
    gap,
    failures: technical ? [] : [gap],
    legal: 'NOT_RUN',
    passage: null,
    passageSha256: null,
    approvalPin: null,
    normalizationContract: 'official-html-v1',
    contractVersion: 1,
    bindingContract: PASSAGE_BINDING_CONTRACT,
    originalIdentity: identity,
    originalUrl: null,
    originalEdition: null,
    originalRetrievedAt: null,
    originalBytes: null,
    originalSha256: null,
    diagnosticRole: technical ? 'diagnostic_not_approval_pin' : 'NOT_RUN',
    diagnosticSha256,
    mode,
    authorizedPinCount: AUTHORIZED_PIN_COUNT,
    rules: [{
      id: 'binding_package',
      status: 'HOLD',
      sectionId: mode,
      contractVersion: 1,
      coordinateUnit: 'utf8-byte',
      offsetSpace: 'raw-html-v1',
      offsetBase: 0,
      end: 'exclusive',
      location: technical ? 'parts' : 'open',
      spans,
      diagnosticRole: technical ? 'diagnostic_not_approval_pin' : 'NOT_RUN',
      diagnosticBytes: technical ? spans.reduce((sum, span) => sum + span.bytes, 0) : null,
      diagnosticSha256,
      approvalPin: null,
    }],
  }
}

function asBuffer(value) {
  if (Buffer.isBuffer(value)) return value
  if (typeof value === 'string' && value.length % 2 === 0 && /^[0-9a-f]*$/i.test(value)) return Buffer.from(value, 'hex')
  return null
}

function patternBuffer(pattern) {
  if (!pattern || typeof pattern !== 'object') return null
  const length = pattern.length
  const octet = pattern.octet
  if (!Number.isInteger(length) || length < 0 || length > 8388608) return null
  if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null
  return Buffer.alloc(length, octet)
}

function bodiesFrom(request) {
  const found = new Map()
  const direct = request?.bodies && typeof request.bodies === 'object' ? request.bodies : {}
  const hex = request?.bodiesHex && typeof request.bodiesHex === 'object' ? request.bodiesHex : {}
  const patterns = request?.bodyPattern && typeof request.bodyPattern === 'object' ? request.bodyPattern : {}
  for (const [id, value] of Object.entries(direct)) {
    const bytes = asBuffer(value)
    if (!bytes) return { error: 'contract_not_authorized', bodies: found }
    found.set(id, bytes)
  }
  for (const [id, value] of Object.entries(hex)) {
    if (found.has(id)) return { error: 'contract_not_authorized', bodies: found }
    const bytes = asBuffer(value)
    if (!bytes) return { error: 'contract_not_authorized', bodies: found }
    found.set(id, bytes)
  }
  for (const [id, value] of Object.entries(patterns)) {
    if (found.has(id) || Object.prototype.hasOwnProperty.call(ORIGINAL_IDENTITY_PINS, id)) {
      return { error: 'contract_not_authorized', bodies: found }
    }
    const bytes = patternBuffer(value)
    if (!bytes) return { error: 'contract_not_authorized', bodies: found }
    found.set(id, bytes)
  }
  return { error: null, bodies: found }
}

function arrayOf(value) {
  return Array.isArray(value) ? value : null
}

function sameStringList(left, right) {
  if (left.length !== right.length) return false
  return left.every((item, index) => item === right[index])
}

function annexReason(part) {
  const expected = ANNEX_VII_PARTS[part.partId]
  if (!expected) return null
  const shiftedStart = expected.startOffset - CRLF_SHIFT_BYTES
  const shiftedEnd = expected.endOffset - CRLF_SHIFT_BYTES
  if (part.startOffset === shiftedStart && part.endOffset === shiftedEnd) return 'crlf_normalization_refused'
  if (part.startOffset !== expected.startOffset || part.endOffset !== expected.endOffset) return 'passage_range_mismatch'
  return null
}

function crlfReason(bytes, start, end, claimed) {
  if (!bytes.includes(0x0d)) return null
  const stripped = Buffer.from(bytes.filter(byte => byte !== 0x0d))
  if (end > stripped.length || start < 0 || end < start) return null
  const raw = bytes.subarray(start, end)
  const normalized = stripped.subarray(start, end)
  if (normalized.length === raw.length && sha256(normalized) === claimed && sha256(raw) !== claimed) return 'crlf_normalization_refused'
  return null
}

function checkCandidate(candidate, bodies) {
  const hold = reason => envelope(reason, 'candidate')
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return hold('contract_not_authorized')
  if (!Object.prototype.hasOwnProperty.call(candidate, 'contractVersion')) return hold('contract_not_authorized')
  if (candidate.contractVersion !== PASSAGE_BINDING_CONTRACT) return hold('contract_version_stale')
  if (candidate.packageKind !== 'candidate') return hold('contract_not_authorized')
  if (candidate.decisionRef !== null) return hold('decision_ref_mismatch')
  if (candidate.approvalPin != null) return hold('partial_rule_upgrade_refused')
  if (candidate.reviewStatus === 'AUTHORIZED' || candidate.reviewStatus === 'PASS') return hold('partial_rule_upgrade_refused')
  if (candidate.reviewStatus !== 'CANDIDATE_NOT_AUTHORIZED') return hold('contract_not_authorized')
  if (candidate.proofMode !== 'synthetic' && candidate.proofMode !== 'work') return hold('contract_not_authorized')
  if (candidate.inventory != null) return hold('contract_not_authorized')
  const originals = arrayOf(candidate.originals)
  const parts = arrayOf(candidate.parts)
  const rules = arrayOf(candidate.rules)
  const assignments = arrayOf(candidate.assignments)
  if (!originals || !parts || !rules || !assignments) return hold('contract_not_authorized')
  if (contractSchemaGap(candidate)) return hold('contract_field_mismatch')
  if (originals.length === 0 || parts.length === 0 || rules.length === 0 || assignments.length === 0) return hold('contract_not_authorized')
  const originalIds = []
  for (const original of originals) {
    if (!original || typeof original !== 'object' || typeof original.evidenceId !== 'string') return hold('contract_not_authorized')
    if (originalIds.includes(original.evidenceId)) return hold('passage_binding_ambiguous')
    originalIds.push(original.evidenceId)
    if (original.legalState !== 'NOT_RUN') return hold('partial_rule_upgrade_refused')
    if (!truncationHolds(original.archiveRetrievedAt, original.sqlRetrievedAt)) return hold('retrieved_at_truncation_mismatch')
    const pin = ORIGINAL_IDENTITY_PINS[original.evidenceId]
    if (pin) {
      if (original.sourceUrl !== pin.sourceUrl) return hold('source_changed')
      if (original.sqlRetrievedAt !== pin.sqlRetrievedAt) return hold('sql_retrieved_at_mismatch')
      if (original.editorialEdition !== pin.editorialEdition || original.bytes !== pin.bytes || original.sha256 !== pin.sha256) return hold('contract_field_mismatch')
    } else if (typeof original.sourceUrl !== 'string' || typeof original.editorialEdition !== 'string' || !Number.isInteger(original.bytes) || typeof original.sha256 !== 'string') {
      return hold('contract_field_mismatch')
    }
  }
  const partIds = []
  const sectionKeys = []
  for (const part of parts) {
    if (!part || typeof part !== 'object' || typeof part.partId !== 'string' || typeof part.evidenceId !== 'string') return hold('contract_not_authorized')
    if (!originalIds.includes(part.evidenceId)) return hold('missing_part')
    if (partIds.includes(part.partId)) return hold('passage_binding_ambiguous')
    partIds.push(part.partId)
    if (!Number.isInteger(part.startOffset) || !Number.isInteger(part.endOffset) || !Number.isInteger(part.bytes) || typeof part.sha256 !== 'string' || typeof part.sectionId !== 'string') return hold('contract_field_mismatch')
    const annex = annexReason(part)
    if (annex) return hold(annex)
    const claimedOriginal = originals.find(item => item.evidenceId === part.evidenceId)
    if (part.startOffset < 0 || part.endOffset <= part.startOffset || part.bytes !== part.endOffset - part.startOffset || !claimedOriginal || part.endOffset > claimedOriginal.bytes) return hold('passage_range_mismatch')
    const sectionKey = `${part.evidenceId}\u0000${part.sectionId}\u0000${part.paragraph ?? ''}\u0000${part.point ?? ''}`
    if (sectionKeys.includes(sectionKey)) return hold('passage_binding_ambiguous')
    sectionKeys.push(sectionKey)
    const bytes = bodies.get(part.evidenceId)
    if (!bytes) return hold('missing_part')
    if (part.endOffset > bytes.length) return hold('missing_part')
    const slice = bytes.subarray(part.startOffset, part.endOffset)
    const digest = sha256(slice)
    const crlf = crlfReason(bytes, part.startOffset, part.endOffset, part.sha256)
    if (crlf) return hold(crlf)
    if (digest !== part.sha256) {
      const elsewhere = parts.some(other => other !== part && other.evidenceId === part.evidenceId && other.endOffset <= bytes.length && other.startOffset >= 0 && sha256(bytes.subarray(other.startOffset, other.endOffset)) === part.sha256)
      return hold(elsewhere ? 'passage_range_mismatch' : 'passage_digest_mismatch')
    }
  }
  const byOriginal = new Map(originalIds.map(id => [id, []]))
  for (const part of parts) byOriginal.get(part.evidenceId).push(part)
  for (const group of byOriginal.values()) {
    for (let index = 1; index < group.length; index += 1) {
      if (group[index].startOffset < group[index - 1].startOffset) return hold('passage_order_mismatch')
      if (group[index].startOffset < group[index - 1].endOffset) return hold('passage_order_mismatch')
    }
  }
  const ruleIds = []
  for (const rule of rules) {
    if (!rule || typeof rule !== 'object' || typeof rule.ruleId !== 'string') return hold('contract_not_authorized')
    if (ruleIds.includes(rule.ruleId)) return hold('passage_binding_ambiguous')
    ruleIds.push(rule.ruleId)
    if (rule.decisionRef !== null) return hold('decision_ref_mismatch')
    if (!arrayOf(rule.requiredParts) || !arrayOf(rule.requiredContexts) || !arrayOf(rule.deadlines) || !arrayOf(rule.conditions) || !arrayOf(rule.exceptions)) return hold('contract_field_mismatch')
    if (new Set(rule.requiredParts).size !== rule.requiredParts.length) return hold('passage_binding_ambiguous')
    const expected = expectedRule(candidate.proofMode, rule.ruleId)
    if (expected?.alias) return hold('partial_rule_upgrade_refused')
    const partial = CANONICAL_RULES.find(item => item.ruleId === rule.ruleId && (item.ruleId === 'k5_03_ortstaxe_sentence' || item.ruleId === 'k6_01_minor_consent_passage'))
    if (partial) {
      if (rule.scope !== partial.scope) return hold('scope_mismatch')
      if (rule.modality !== partial.modality || rule.completeness !== partial.completeness || rule.reviewStatus !== partial.reviewStatus) return hold('partial_rule_upgrade_refused')
    }
    if (!expected) return hold('contract_not_authorized')
    if (rule.scope !== expected.scope) return hold('scope_mismatch')
    if (rule.modality !== expected.modality || rule.completeness !== expected.completeness || rule.reviewStatus !== expected.reviewStatus) return hold('partial_rule_upgrade_refused')
    if (candidate.proofMode === 'synthetic' && !sameStringList(rule.requiredParts, expected.requiredParts)) return hold('missing_part')
    if (candidate.proofMode === 'synthetic' && !sameStringList(rule.requiredContexts, expected.requiredContexts)) return hold('missing_assignment')
    for (const partId of rule.requiredParts) {
      if (!partIds.includes(partId)) return hold('missing_part')
    }
  }
  const seenAssignments = []
  for (const assignment of assignments) {
    if (!assignment || typeof assignment !== 'object') return hold('contract_not_authorized')
    if (!ruleIds.includes(assignment.ruleId) || !partIds.includes(assignment.partId)) return hold('missing_assignment')
    if (!CONTEXTS.includes(assignment.contextId)) return hold('contract_field_mismatch')
    const key = `${assignment.ruleId}\u0000${assignment.partId}\u0000${assignment.contextId}`
    if (seenAssignments.includes(key)) return hold('passage_binding_ambiguous')
    seenAssignments.push(key)
  }
  for (const rule of rules) {
    const linked = assignments.filter(item => item.ruleId === rule.ruleId)
    const linkedParts = linked.map(item => item.partId)
    for (const partId of rule.requiredParts) {
      if (!linkedParts.includes(partId)) return hold('missing_assignment')
    }
    const contexts = [...new Set(linked.map(item => item.contextId))]
    for (const contextId of rule.requiredContexts) {
      if (!contexts.includes(contextId)) return hold('missing_assignment')
    }
  }
  const measured = []
  for (const original of originals) {
    const bytes = bodies.get(original.evidenceId)
    if (!bytes) return hold('missing_part')
    if (bytes.length !== original.bytes || sha256(bytes) !== original.sha256) return hold('original_changed')
    const pin = ORIGINAL_IDENTITY_PINS[original.evidenceId]
    if (pin && (bytes.length !== pin.bytes || sha256(bytes) !== pin.sha256)) return hold('original_changed')
  }
  for (const part of parts) {
    const bytes = bodies.get(part.evidenceId)
    if (part.endOffset > bytes.length) return hold('missing_part')
    const slice = bytes.subarray(part.startOffset, part.endOffset)
    const digest = sha256(slice)
    const crlf = crlfReason(bytes, part.startOffset, part.endOffset, part.sha256)
    if (crlf) return hold(crlf)
    if (digest !== part.sha256) {
      const elsewhere = parts.some(other => other !== part && other.evidenceId === part.evidenceId && sha256(bytes.subarray(other.startOffset, other.endOffset)) === part.sha256)
      return hold(elsewhere ? 'passage_range_mismatch' : 'passage_digest_mismatch')
    }
    measured.push({ partId: part.partId, startOffset: part.startOffset, endOffset: part.endOffset, bytes: part.bytes, sha256: digest })
  }
  if (candidate.proofMode === 'synthetic') {
    const gap = compareCandidatePin(candidate, SYNTHETIC_CANDIDATE_SHA256)
    if (gap) return hold(gap)
  } else if (WORK_CANDIDATE_PACKAGE_SHA256 != null) {
    const gap = compareCandidatePin(candidate, WORK_CANDIDATE_PACKAGE_SHA256)
    if (gap) return hold(gap)
  } else {
    const syntheticWorkGap = compareCandidatePin(candidate, SYNTHETIC_WORK_PACKAGE_SHA256)
    if (syntheticWorkGap) return hold('candidate_identity_unbound')
  }
  return envelope('technical_candidate_not_authorized', 'candidate', measured)
}

function authorizedSynthetic() {
  const html = '<section id="synthetic-binding"><p id="part-a">PART-A-TEXT.</p><p id="part-b">PART-B-TEXT.</p></section>'
  const bytes = Buffer.from(html, 'utf8')
  const partA = bytes.subarray(47, 59)
  const partB = bytes.subarray(78, 90)
  return {
    evidenceId: 'SYNTHETIC-BINDING-1',
    bytes,
    contract: {
      contractVersion: PASSAGE_BINDING_CONTRACT,
      evidenceId: 'SYNTHETIC-BINDING-1',
      ruleId: 'synthetic_binding_complete',
      sourceUrl: 'https://example.invalid/synthetic-binding',
      legalState: 'SYNTHETIC_NOT_LAW',
      retrievedAt: '2026-12-03T00:00:00Z',
      editorialEdition: 'synthetic-not-a-law',
      originalBytes: bytes.length,
      originalSha256: sha256(bytes),
      sectionId: 'synthetic-binding',
      scope: 'synthetic-local',
      modality: 'recommendation',
      requiredParts: ['part-a', 'part-b'],
      reviewStatus: 'SYNTHETIC_TECHNICAL_ONLY',
      decisionRef: 'NOT_A_TL_DECISION',
      spans: [
        { startOffset: 47, endOffset: 59, sha256: sha256(partA), bytes: 12, partId: 'part-a' },
        { startOffset: 78, endOffset: 90, sha256: sha256(partB), bytes: 12, partId: 'part-b' },
      ],
    },
  }
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]))
  }
  return value
}

function presentedReason(presented, authorized) {
  if (!presented || typeof presented !== 'object' || Array.isArray(presented)) return 'contract_not_authorized'
  if (presented.contractVersion !== authorized.contractVersion) return 'contract_version_stale'
  if (Object.prototype.hasOwnProperty.call(presented, 'sourceUrl') && presented.sourceUrl !== authorized.sourceUrl) return 'source_changed'
  if (Object.prototype.hasOwnProperty.call(presented, 'scope') && presented.scope !== authorized.scope) return 'scope_mismatch'
  if (presented.decisionRef !== authorized.decisionRef) return 'decision_ref_mismatch'
  if (JSON.stringify(stable(presented)) !== JSON.stringify(stable(authorized))) return 'contract_not_authorized'
  return null
}

function checkAuthorized(request, bodies) {
  const hold = reason => envelope(reason, 'authorized')
  const evidenceId = request?.evidenceId
  if (evidenceId !== 'SYNTHETIC-BINDING-1') return hold('passage_binding_open')
  const synthetic = authorizedSynthetic()
  if (request.candidate != null) {
    const reason = presentedReason(request.candidate, synthetic.contract)
    if (reason) return hold(reason)
    if (!bodies.has(evidenceId)) return hold('contract_presentation_is_not_a_document')
  }
  const bytes = bodies.get(evidenceId)
  if (!bytes) return hold('passage_binding_open')
  if (bytes.length !== synthetic.bytes.length || sha256(bytes) !== sha256(synthetic.bytes)) return hold('original_changed')
  const spans = synthetic.contract.spans.map(span => {
    const slice = bytes.subarray(span.startOffset, span.endOffset)
    return { partId: span.partId, startOffset: span.startOffset, endOffset: span.endOffset, bytes: slice.length, sha256: sha256(slice) }
  })
  if (spans.some((span, index) => span.sha256 !== synthetic.contract.spans[index].sha256)) return hold('passage_digest_mismatch')
  const verdict = envelope('technical_binding_not_legal_approval', 'authorized', spans)
  verdict.originalUrl = synthetic.contract.sourceUrl
  verdict.originalEdition = synthetic.contract.editorialEdition
  verdict.originalRetrievedAt = synthetic.contract.retrievedAt
  verdict.originalBytes = synthetic.contract.originalBytes
  verdict.originalSha256 = synthetic.contract.originalSha256
  verdict.originalIdentity = 'SYNTHETIC_NOT_AN_ORIGINAL'
  return verdict
}

export function checkBindingPackage(request) {
  if (request?.duplicateKeys) return envelope('contract_field_mismatch', 'candidate')
  if (!request || typeof request !== 'object' || Array.isArray(request)) return envelope('contract_not_authorized', 'candidate')
  const decoded = bodiesFrom(request)
  if (decoded.error) return envelope(decoded.error, request.mode === 'authorized' ? 'authorized' : 'candidate')
  if (request.mode === 'authorized') return checkAuthorized(request, decoded.bodies)
  if (request.mode === 'candidate') return checkCandidate(request.candidate, decoded.bodies)
  return envelope('contract_not_authorized', 'candidate')
}

export function measureBindings(candidate, bodies) {
  const originals = []
  let sum = 0
  for (const original of candidate?.originals ?? []) {
    const bytes = bodies.get(original.evidenceId)
    const digest = bytes ? sha256(bytes) : null
    const pin = ORIGINAL_IDENTITY_PINS[original.evidenceId]
    originals.push({
      evidenceId: original.evidenceId,
      bytes: bytes ? bytes.length : null,
      sha256: digest,
      pinMatch: Boolean(pin && bytes && bytes.length === pin.bytes && digest === pin.sha256),
      truncationMatch: truncationHolds(original.archiveRetrievedAt, original.sqlRetrievedAt),
    })
    sum += bytes ? bytes.length : 0
  }
  const parts = []
  for (const part of candidate?.parts ?? []) {
    const bytes = bodies.get(part.evidenceId)
    const slice = bytes && Number.isInteger(part.startOffset) && Number.isInteger(part.endOffset) && part.startOffset >= 0 && part.endOffset > part.startOffset && part.endOffset <= bytes.length
      ? bytes.subarray(part.startOffset, part.endOffset) : null
    const digest = slice ? sha256(slice) : null
    parts.push({
      partId: part.partId,
      startOffset: part.startOffset,
      endOffset: part.endOffset,
      bytes: slice ? slice.length : null,
      sha256: digest,
      digestMatch: digest === part.sha256 && slice?.length === part.bytes,
    })
  }
  return {
    originals,
    parts,
    assignmentCount: candidate?.assignments?.length ?? 0,
    ruleCount: candidate?.rules?.length ?? 0,
    partCount: candidate?.parts?.length ?? 0,
    originalBytesSum: sum,
    crlfConverted: false,
  }
}
