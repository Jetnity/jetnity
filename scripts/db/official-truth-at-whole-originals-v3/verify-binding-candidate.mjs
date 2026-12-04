import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  AUTHORIZED_PIN_COUNT, FIVE_ORIGINAL_BYTE_SUM, ORIGINAL_IDENTITY_PINS,
  checkBindingPackage, hasDuplicateJsonKeys, measureBindings,
} from './binding-check.mjs'

const archive = process.env.OFFICIAL_TRUTH_K4_K6_ARCHIVE
const candidatePath = process.env.OFFICIAL_TRUTH_BINDING_CANDIDATE
const synthetic = process.env.OFFICIAL_TRUTH_BINDING_SYNTHETIC === 'disposable'
if (!candidatePath || (!archive && !synthetic)) {
  console.log('NOT_RUN binding_candidate_not_mounted')
  process.exit(3)
}

const checkerPath = fileURLToPath(new URL('./binding-check.mjs', import.meta.url))
const pythonPath = fileURLToPath(new URL('./verify-binding-candidate.py', import.meta.url))
const candidateBytes = readFileSync(candidatePath)
const candidateText = candidateBytes.toString('utf8')
const duplicateKeys = hasDuplicateJsonKeys(candidateText)
const candidate = JSON.parse(candidateText)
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
const checkerDir = process.env.OFFICIAL_TRUTH_CHECKER_DIR || fileURLToPath(new URL('./', import.meta.url))
const pinPath = process.env.OFFICIAL_TRUTH_CHECKER_PINS || join(checkerDir, 'checker-file-pins.json')
const pins = JSON.parse(readFileSync(pinPath, 'utf8'))
const checkerPinsMatch = Object.entries(pins.files ?? {}).every(([name, expected]) => createHash('sha256').update(readFileSync(join(checkerDir, name))).digest('hex') === expected)
let checkedOutHead = null
try {
  checkedOutHead = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: fileURLToPath(new URL('../../../', import.meta.url)), encoding: 'utf8' }).trim()
} catch {
  checkedOutHead = null
}
const headMatch = typeof pins.exactHead === 'string' && pins.exactHead === checkedOutHead
const report = {
  exactHead: checkedOutHead ?? 'UNBOUND',
  expectedHead: pins.exactHead ?? null,
  checkerPinsMatch,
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
report.workProof = candidate.candidate?.proofMode === 'work'
  && verdict.gap === 'technical_candidate_not_authorized'
  && pythonGap === 'technical_candidate_not_authorized'
  && report.engines.equal
  && report.integrityAfter
  && (synthetic ? originalsComplete : report.integrityBefore)
  && digestsCorrect
  && assignmentsCorrect
  && rulesComplete
  && report.authorizedPinCount === 0
  && headMatch
  && checkerPinsMatch
  && report.identityConfirmed === true
console.log(JSON.stringify(report))
process.exit(report.workProof ? 0 : 2)
