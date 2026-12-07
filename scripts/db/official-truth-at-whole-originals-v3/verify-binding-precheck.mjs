import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CHECKER_FILES = ['binding-check.mjs', 'verify-binding-candidate.mjs', 'verify-binding-candidate.py']
const scriptDir = fileURLToPath(new URL('./', import.meta.url))
const runner = join(scriptDir, 'verify-binding-candidate.mjs')

function refuse(gap) {
  console.log(JSON.stringify({
    gap,
    synthetic: process.env.OFFICIAL_TRUTH_BINDING_SYNTHETIC === 'disposable',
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

const pinPath = process.env.OFFICIAL_TRUTH_CHECKER_PINS || join(scriptDir, 'checker-file-pins.json')
let pinBytes = null
let pinFile = null
try {
  pinBytes = readFileSync(pinPath)
  pinFile = JSON.parse(pinBytes.toString('utf8'))
  if (!pinFile || typeof pinFile !== 'object' || Array.isArray(pinFile) || !pinFile.files) refuse('checker_pins_invalid')
} catch (error) {
  refuse(error && error.code === 'ENOENT' ? 'checker_pins_missing' : 'checker_pins_invalid')
}
const actualHashes = {}
for (const name of CHECKER_FILES) {
  try {
    actualHashes[name] = createHash('sha256').update(readFileSync(join(scriptDir, name))).digest('hex')
  } catch (error) {
    refuse(error && error.code === 'ENOENT' ? 'checker_file_missing' : 'checker_file_unreadable')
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
const names = Object.keys(pinFile.files)
if (names.length === 0) refuse('checker_pins_empty')
if (names.some(name => !CHECKER_FILES.includes(name))) refuse('checker_pins_extra')
if (names.length !== CHECKER_FILES.length) refuse('checker_pins_incomplete')
for (const name of CHECKER_FILES) {
  if (typeof pinFile.files[name] !== 'string' || !/^[0-9a-f]{64}$/.test(pinFile.files[name])) refuse('checker_pins_invalid')
  if (pinFile.files[name] !== actualHashes[name]) refuse('checker_file_mismatch')
}
if (!manifest || typeof manifest.exactHead !== 'string' || !/^[0-9a-f]{40}$/.test(manifest.exactHead) || typeof manifest.pinFileSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(manifest.pinFileSha256)) refuse('tl_manifest_unbound')
if (manifest.pinFileSha256 !== createHash('sha256').update(pinBytes).digest('hex')) refuse('tl_pin_file_mismatch')
if (manifest.exactHead !== checkedOutHead) refuse('exact_head_mismatch')

const child = spawnSync(process.execPath, [runner], { env: process.env, encoding: 'utf8' })
if (child.stdout) process.stdout.write(child.stdout)
if (child.stderr) process.stderr.write(child.stderr)
process.exit(child.status ?? 2)
