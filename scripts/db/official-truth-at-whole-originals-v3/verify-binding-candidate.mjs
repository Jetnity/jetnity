import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  AUTHORIZED_PIN_COUNT, FIVE_ORIGINAL_BYTE_SUM, ORIGINAL_IDENTITY_PINS,
  checkBindingPackage, measureBindings,
} from './binding-check.mjs'

const archive = process.env.OFFICIAL_TRUTH_K4_K6_ARCHIVE
const candidatePath = process.env.OFFICIAL_TRUTH_BINDING_CANDIDATE
const synthetic = process.env.OFFICIAL_TRUTH_BINDING_SYNTHETIC === 'disposable'
if (!candidatePath || (!archive && !synthetic)) {
  console.log('NOT_RUN binding_candidate_not_mounted')
  process.exit(0)
}

const checkerPath = fileURLToPath(new URL('./binding-check.mjs', import.meta.url))
const pythonPath = fileURLToPath(new URL('./verify-binding-candidate.py', import.meta.url))
const candidateBytes = readFileSync(candidatePath)
const candidate = JSON.parse(candidateBytes.toString('utf8'))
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
const verdict = checkBindingPackage({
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
const after = bodyMap()
const sameBytes = (left, right) => Object.keys({ ...left, ...right }).every(id => left[id] && right[id] && left[id].equals(right[id]))
const pinSum = Object.values(ORIGINAL_IDENTITY_PINS).reduce((sum, pin) => sum + pin.bytes, 0)
if (pinSum !== FIVE_ORIGINAL_BYTE_SUM) {
  console.log(JSON.stringify({ gap: 'contract_field_mismatch', legal: 'NOT_RUN', approvalPin: null, authorizedPinCount: AUTHORIZED_PIN_COUNT }))
  process.exit(2)
}
const report = {
  exactHead: process.env.OFFICIAL_TRUTH_EXACT_HEAD ?? 'UNBOUND',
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
    equal: JSON.stringify(javascript) === JSON.stringify(pythonMeasure),
  },
  packageGap: verdict.gap,
  legal: 'NOT_RUN',
  approvalPin: null,
  authorizedPinCount: AUTHORIZED_PIN_COUNT,
  fiveOriginalByteSum: FIVE_ORIGINAL_BYTE_SUM,
  integrityBefore: synthetic ? true : javascript.originals.every(item => item.pinMatch) && javascript.originalBytesSum === FIVE_ORIGINAL_BYTE_SUM,
  integrityAfter: sameBytes(before, after),
}
console.log(JSON.stringify(report))
process.exit(report.engines.equal && report.integrityBefore && report.integrityAfter && report.authorizedPinCount === 0 ? 0 : 2)
