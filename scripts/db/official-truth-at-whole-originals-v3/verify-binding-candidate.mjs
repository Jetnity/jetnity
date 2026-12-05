import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CHECKER_FILES = ['binding-check.mjs', 'verify-binding-candidate.mjs', 'verify-binding-candidate.py']

const archive = process.env.OFFICIAL_TRUTH_K4_K6_ARCHIVE
const candidatePath = process.env.OFFICIAL_TRUTH_BINDING_CANDIDATE
const synthetic = process.env.OFFICIAL_TRUTH_BINDING_SYNTHETIC === 'disposable'
if (!candidatePath || (!archive && !synthetic)) {
  console.log('NOT_RUN binding_candidate_not_mounted')
  process.exit(3)
}

function refuse(gap) {
  console.log(JSON.stringify({
    gap,
    synthetic,
    workOriginalProof: false,
    legal: 'NOT_RUN',
    approvalPin: null,
    authorizedPinCount: 0,
    checkerPinsMatch: false,
  }))
  process.exit(2)
}

function checkoutRoot(start) {
  let dir = start
  for (;;) {
    if (existsSync(join(dir, '.git'))) return dir
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

function gateReason({ pinFiles, manifest, actualHashes, actualHead, pinFileSha256 }) {
  if (!pinFiles || typeof pinFiles !== 'object' || Array.isArray(pinFiles)) return 'checker_pins_invalid'
  const names = Object.keys(pinFiles)
  if (names.length === 0) return 'checker_pins_empty'
  if (names.some(name => !CHECKER_FILES.includes(name))) return 'checker_pins_extra'
  if (names.length !== CHECKER_FILES.length) return 'checker_pins_incomplete'
  for (const name of CHECKER_FILES) {
    if (typeof pinFiles[name] !== 'string' || !/^[0-9a-f]{64}$/.test(pinFiles[name])) return 'checker_pins_invalid'
    if (pinFiles[name] !== actualHashes[name]) return 'checker_file_mismatch'
  }
  if (!manifest || typeof manifest.exactHead !== 'string' || !/^[0-9a-f]{40}$/.test(manifest.exactHead) || typeof manifest.pinFileSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(manifest.pinFileSha256)) return 'tl_manifest_unbound'
  if (manifest.pinFileSha256 !== pinFileSha256) return 'tl_pin_file_mismatch'
  if (manifest.exactHead !== actualHead) return 'exact_head_mismatch'
  return null
}

const checkerPath = fileURLToPath(new URL('./binding-check.mjs', import.meta.url))
const pythonPath = fileURLToPath(new URL('./verify-binding-candidate.py', import.meta.url))
const scriptDir = fileURLToPath(new URL('./', import.meta.url))
const pinPath = process.env.OFFICIAL_TRUTH_CHECKER_PINS || join(scriptDir, 'checker-file-pins.json')
let pinBytes = null
let pinFile = null
let pinGap = null
try {
  pinBytes = readFileSync(pinPath)
  pinFile = JSON.parse(pinBytes.toString('utf8'))
  if (!pinFile || typeof pinFile !== 'object' || Array.isArray(pinFile)) pinGap = 'checker_pins_invalid'
} catch (error) {
  pinGap = error && error.code === 'ENOENT' ? 'checker_pins_missing' : 'checker_pins_invalid'
}
const actualHashes = {}
let fileGap = null
for (const name of CHECKER_FILES) {
  try {
    actualHashes[name] = createHash('sha256').update(readFileSync(join(scriptDir, name))).digest('hex')
  } catch (error) {
    fileGap = error && error.code === 'ENOENT' ? 'checker_file_missing' : 'checker_file_unreadable'
    break
  }
}
let manifest = null
if (process.env.OFFICIAL_TRUTH_TL_MANIFEST) {
  try { manifest = JSON.parse(readFileSync(process.env.OFFICIAL_TRUTH_TL_MANIFEST, 'utf8')) } catch { manifest = null }
}
const checkerCheckout = checkoutRoot(scriptDir)
let checkedOutHead = null
if (checkerCheckout) {
  try {
    checkedOutHead = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: checkerCheckout, encoding: 'utf8' }).trim()
  } catch {
    checkedOutHead = null
  }
}
const gateReasonText = fileGap
  ?? pinGap
  ?? gateReason({
    pinFiles: pinFile.files,
    manifest,
    actualHashes,
    actualHead: checkedOutHead,
    pinFileSha256: createHash('sha256').update(pinBytes).digest('hex'),
  })
if (gateReasonText) refuse(gateReasonText)

const {
  AUTHORIZED_PIN_COUNT, FIVE_ORIGINAL_BYTE_SUM, ORIGINAL_IDENTITY_PINS,
  WORK_CANDIDATE_PACKAGE_SHA256, canonicalJson, checkBindingPackage,
  classifyLocalProof, hasDuplicateJsonKeys, measureBindings,
} = await import('./binding-check.mjs')

const candidateBytes = readFileSync(candidatePath)
const candidateText = candidateBytes.toString('utf8')
const duplicateKeys = hasDuplicateJsonKeys(candidateText)
let candidate
try {
  candidate = JSON.parse(candidateText)
} catch {
  console.log(JSON.stringify({ gap: 'contract_not_authorized', synthetic, workOriginalProof: false, legal: 'NOT_RUN', approvalPin: null, authorizedPinCount: AUTHORIZED_PIN_COUNT }))
  process.exit(2)
}
if (!synthetic && (candidate.bodiesHex || candidate.bodyPattern)) {
  console.log(JSON.stringify({ gap: 'contract_not_authorized', legal: 'NOT_RUN', approvalPin: null, authorizedPinCount: AUTHORIZED_PIN_COUNT }))
  process.exit(2)
}

function filesIn(directory) {
  const found = []
  for (const name of readdirSync(directory)) {
    const path = join(directory, name)
    const info = lstatSync(path)
    if (info.isSymbolicLink()) continue
    if (info.isDirectory()) found.push(...filesIn(path))
    else if (info.isFile()) found.push(path)
  }
  return found
}

function bodyMap() {
  const bodies = {}
  if (synthetic) {
    for (const [id, hex] of Object.entries(candidate.bodiesHex ?? {})) bodies[id] = Buffer.from(hex, 'hex')
    for (const [id, pattern] of Object.entries(candidate.bodyPattern ?? {})) {
      bodies[id] = Buffer.alloc(pattern.length, pattern.octet)
    }
    return bodies
  }
  const byPin = new Map()
  for (const path of filesIn(archive)) {
    const bytes = readFileSync(path)
    byPin.set(`${bytes.length}:${createHash('sha256').update(bytes).digest('hex')}`, bytes)
  }
  for (const [id, pin] of Object.entries(ORIGINAL_IDENTITY_PINS)) {
    const bytes = byPin.get(`${pin.bytes}:${pin.sha256}`)
    if (bytes) bodies[id] = bytes
  }
  return bodies
}

const before = bodyMap()
const verdict = duplicateKeys
  ? { gap: 'contract_field_mismatch', legal: 'NOT_RUN', approvalPin: null }
  : checkBindingPackage({
    mode: candidate.mode,
    evidenceId: candidate.evidenceId,
    candidate: candidate.candidate,
    bodies: before,
  })
const javascript = measureBindings(candidate.candidate, new Map(Object.entries(before)))
const python = spawnSync(process.execPath.replace(/node$/, 'python3') === process.execPath ? 'python3' : 'python3', [pythonPath], {
  encoding: 'utf8',
  env: process.env,
})
let pythonMeasure = null
if (python.status === 0 && python.stdout.startsWith('{')) pythonMeasure = JSON.parse(python.stdout)
const pythonGap = pythonMeasure?.gap ?? null
if (pythonMeasure) delete pythonMeasure.gap
const after = bodyMap()
const sameBytes = (left, right) => Object.keys({ ...left, ...right }).every(id => left[id] && right[id] && left[id].equals(right[id]))
const pinSum = Object.values(ORIGINAL_IDENTITY_PINS).reduce((sum, pin) => sum + pin.bytes, 0)
if (pinSum !== FIVE_ORIGINAL_BYTE_SUM) {
  console.log(JSON.stringify({ gap: 'contract_field_mismatch', legal: 'NOT_RUN', approvalPin: null, authorizedPinCount: AUTHORIZED_PIN_COUNT }))
  process.exit(2)
}
const measuredCandidateSha256 = candidate.candidate ? createHash('sha256').update(canonicalJson(candidate.candidate)).digest('hex') : null
const report = {
  exactHead: checkedOutHead ?? 'UNBOUND',
  expectedHead: manifest?.exactHead ?? null,
  checkerPinsMatch: true,
  synthetic,
  workOriginalProof: false,
  technicalMeasurement: false,
  measuredCandidateSha256,
  expectedCandidatePin: WORK_CANDIDATE_PACKAGE_SHA256,
  checkerSha256: createHash('sha256').update(readFileSync(checkerPath)).digest('hex'),
  candidatePackageSha256: createHash('sha256').update(candidateBytes).digest('hex'),
  originals: javascript.originals,
  parts: javascript.parts,
  assignments: (candidate.candidate?.assignments ?? []).map(item => ({
    ruleId: item.ruleId,
    partId: item.partId,
    contextId: item.contextId,
    bound: (candidate.candidate?.rules ?? []).some(rule => rule.ruleId === item.ruleId)
      && (candidate.candidate?.parts ?? []).some(part => part.partId === item.partId),
  })),
  rules: (candidate.candidate?.rules ?? []).map(rule => ({
    ruleId: rule.ruleId,
    reviewStatus: rule.reviewStatus,
    completeness: rule.completeness,
    gap: verdict.gap,
  })),
  engines: {
    equal: Boolean(pythonMeasure) && JSON.stringify(javascript) === JSON.stringify(pythonMeasure) && pythonGap === verdict.gap,
  },
  packageGap: verdict.gap,
  legal: 'NOT_RUN',
  approvalPin: null,
  authorizedPinCount: AUTHORIZED_PIN_COUNT,
  fiveOriginalByteSum: FIVE_ORIGINAL_BYTE_SUM,
  integrityBefore: synthetic ? true : javascript.originals.length === 5 && javascript.originals.every(item => item.pinMatch) && javascript.originalBytesSum === FIVE_ORIGINAL_BYTE_SUM,
  integrityAfter: sameBytes(before, after),
  identityConfirmed: candidate.candidate?.proofMode === 'work' && verdict.gap === 'technical_candidate_not_authorized',
  workProof: false,
}
const digestsCorrect = javascript.parts.length === 45 && javascript.parts.every(item => item.digestMatch)
const assignmentsCorrect = report.assignments.length === 109 && report.assignments.every(item => item.bound)
const rulesComplete = new Set(report.rules.map(item => item.ruleId)).size === 16
const originalsComplete = javascript.originals.length === 5 && javascript.originals.every(item => item.sha256 && item.bytes !== null)
const classified = classifyLocalProof({
  synthetic,
  proofMode: candidate.candidate?.proofMode,
  packageGap: verdict.gap,
  enginesEqual: report.engines.equal && pythonGap === verdict.gap,
  integrityAfter: report.integrityAfter,
  integrityBefore: report.integrityBefore,
  originalsComplete,
  digestCount: javascript.parts.length,
  digestsMatch: digestsCorrect,
  assignmentCount: report.assignments.length,
  assignmentsBound: assignmentsCorrect,
  ruleCount: rulesComplete ? 16 : report.rules.length,
  authorizedPinCount: AUTHORIZED_PIN_COUNT,
  gateOk: true,
  checkerPinsMatch: true,
})
report.workOriginalProof = classified.workOriginalProof
report.technicalMeasurement = classified.technicalMeasurement
report.workProof = classified.technicalMeasurement
report.identityConfirmed = verdict.gap === 'technical_candidate_not_authorized'
console.log(JSON.stringify(report))
process.exit(classified.exitCode)
