import { spawnSync } from 'node:child_process'
import { globSync, lstatSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const ORIGINAL_TEST_FAMILIES = Object.freeze([
  'lib/**/*.test.ts',
  'scripts/operating-mode-guard.test.mjs',
  'scripts/dev-reference-local-pg-prep-1/*.test.ts',
])
// Root-selected A3 proofs: these three complete paths do not open a scripts/db glob.
export const TRANSPORT_TEST_FILES = Object.freeze([
  'scripts/db/official-truth-v3-node-postgres-transport-1/boundary.test.ts',
  'scripts/db/official-truth-v3-node-postgres-transport-1/offline.test.ts',
  'scripts/db/official-truth-v3-node-postgres-transport-1/native.test.ts',
])
// The prepared Production package adds only these reviewed scripts, never a
// broad scripts/db or scripts/** test glob. Each proof is mandatory once.
export const PRODUCTION_TEST_FILES = Object.freeze([
  'scripts/db/official-truth-v3-production-install-1/native.test.ts',
  'scripts/official-truth-product-v3-production/build.test.mjs',
  'scripts/official-truth-production-import-monitor.test.mjs',
])
// Mandatory Unsplash budget proof. It runs on the PostgreSQL 17 quota runner,
// not in core: core has no PostgreSQL 17. Green CI must execute this file.
export const UNSPLASH_BUDGET_PG17_FILES = Object.freeze([
  'scripts/db/unsplash-budget-1/native.test.ts',
])
export const HOSTED_PG17_FILES = Object.freeze([
  // Stage 3 native proof needs the PostgreSQL 17 job. Core stays on PostgreSQL 16.
  'lib/readiness/official-truth-at-method-v1/at-stage3-native.test.ts',
  'lib/readiness/official-truth-customer-information-migration.test.ts',
  'lib/readiness/official-truth-dev-cycle4-attempt2-recovery.test.ts',
  'lib/readiness/official-truth-dev-cycle4-recovery.test.ts',
  'lib/readiness/official-truth-dev-import-scheduler.test.ts',
  'lib/readiness/official-truth-dev-preview-renewal.test.ts',
  'lib/readiness/official-truth-dev-refresh-retirement.test.ts',
  'lib/readiness/official-truth-dev-terminal-cycle-review.test.ts',
  'lib/readiness/official-truth-dev-terminal-cycle3-review.test.ts',
  'lib/readiness/official-truth-prod-import-scheduler.test.ts',
  // Real 5s wall-clock custody proof needs the existing sequential gate; the
  // parallel Core load must not consume its unchanged product deadline.
  'lib/readiness/official-truth-product-v3/method/claim-read-authority.test.ts',
  'lib/readiness/official-truth-v3-background-guard-1.test.ts',
  'lib/readiness/official-truth-v3-composed-dev-1.test.ts',
  'lib/readiness/official-truth-v3-hosted-durable-jobs-1.test.ts',
  'lib/readiness/official-truth-v3-hosted-intake-store-1.test.ts',
  'lib/readiness/official-truth-v3-hosted-method-authority-1.test.ts',
  'lib/readiness/official-truth-v3-hosted-result-store-1.test.ts',
  'lib/readiness/official-truth-v3-human-method-transport-1.test.ts',
  'lib/readiness/official-truth-v3-rolling-jobs-quota.test.ts',
  'lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts',
  'lib/readiness/profile-authority-integrity-1.test.ts',
  'scripts/db/official-truth-v3-node-postgres-transport-1/native.test.ts',
  'scripts/db/official-truth-v3-production-install-1/native.test.ts',
  'scripts/db/unsplash-budget-1/native.test.ts',
])
// Keep the quota and Dev recovery proofs sequential on the second existing
// runner. Main previously used 29:46 of its 30-minute cap; moving these complete
// independent files leaves room for the new recovery without another runner.
// The bounded Attempt2 recovery (at most 15 minutes) joins the existing ~11-minute
// quota group; both unchanged 30-minute runner caps remain in force.
// No test/group inside a file is filtered or concurrent; main is the complement.
export const HOSTED_PG17_QUOTA_FILES = Object.freeze([
  'lib/readiness/official-truth-dev-cycle4-attempt2-recovery.test.ts',
  'lib/readiness/official-truth-dev-cycle4-recovery.test.ts',
  'lib/readiness/official-truth-dev-refresh-retirement.test.ts',
  'lib/readiness/official-truth-dev-terminal-cycle-review.test.ts',
  'lib/readiness/official-truth-dev-terminal-cycle3-review.test.ts',
  'lib/readiness/official-truth-v3-rolling-jobs-quota.test.ts',
  'scripts/db/unsplash-budget-1/native.test.ts',
])
export const SELECTOR_CONTRACT = 'scripts/official-truth-v3-test-selection.test.mjs'
const requiredScriptTests = Object.freeze([
  'scripts/official-truth-dev-guard-alarm.test.mjs',
  'scripts/operating-mode-guard.test.mjs',
  'scripts/dev-reference-local-pg-prep-1/ablauf.test.ts',
  'scripts/dev-reference-local-pg-prep-1/nativ.test.ts',
  'scripts/dev-reference-local-pg-prep-1/sql.test.ts',
  'scripts/dev-reference-local-pg-prep-1/ziel.test.ts',
])

function requireRelativePath(path) {
  if (typeof path !== 'string' || path.length === 0 || path.includes('\\')
    || [...path].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
    || path.split('/').some((part) => part === '' || part === '.' || part === '..')) {
    throw new Error('Invalid required test path')
  }
}

function isOriginalTest(path) {
  return /^lib\/.+\.test\.ts$/.test(path)
    || path === 'scripts/operating-mode-guard.test.mjs'
    || /^scripts\/dev-reference-local-pg-prep-1\/[^/]+\.test\.ts$/.test(path)
    || TRANSPORT_TEST_FILES.includes(path)
    || PRODUCTION_TEST_FILES.includes(path)
    || UNSPLASH_BUDGET_PG17_FILES.includes(path)
    || path === 'scripts/official-truth-dev-guard-alarm.test.mjs'
}

function checkedPaths(paths, label) {
  if (!Array.isArray(paths) || paths.length === 0) throw new Error(label + ' must not be empty')
  const seen = new Set()
  for (const path of paths) {
    requireRelativePath(path)
    if (!isOriginalTest(path)) throw new Error('Path is outside the original test families: ' + path)
    if (seen.has(path)) throw new Error('Duplicate ' + label + ' path: ' + path)
    seen.add(path)
  }
  return [...paths].sort()
}

function requireRegularFile(root, path) {
  requireRelativePath(path)
  const parts = path.split('/')
  let current = root
  if (!lstatSync(root).isDirectory()) throw new Error('Test root is not a directory')
  for (const [index, part] of parts.entries()) {
    current = join(current, part)
    const stat = lstatSync(current)
    if (stat.isSymbolicLink() || (index === parts.length - 1 ? !stat.isFile() : !stat.isDirectory())) {
      throw new Error('Required test path must be a regular file without symlink components: ' + path)
    }
  }
}

export function discoverOriginalTestFiles(root = repositoryRoot) {
  const found = []
  for (const pattern of ORIGINAL_TEST_FAMILIES) {
    const family = globSync(pattern, { cwd: root })
    if (family.length === 0) throw new Error('Missing required test family: ' + pattern)
    found.push(...family)
  }
  for (const path of [...TRANSPORT_TEST_FILES, ...PRODUCTION_TEST_FILES, ...UNSPLASH_BUDGET_PG17_FILES, 'scripts/official-truth-dev-guard-alarm.test.mjs']) {
    requireRegularFile(root, path)
    found.push(path)
  }
  const original = checkedPaths(found, 'original')
  for (const path of requiredScriptTests) {
    if (!original.includes(path)) throw new Error('Missing required Script test: ' + path)
  }
  for (const path of original) requireRegularFile(root, path)
  return original
}

export function partitionRequiredTests(originalFiles, hostedFiles = HOSTED_PG17_FILES) {
  const original = checkedPaths(originalFiles, 'original')
  const hostedPg17 = checkedPaths(hostedFiles, 'hosted')
  const universe = new Set(original)
  for (const path of hostedPg17) {
    if (!universe.has(path)) throw new Error('Missing hosted test in the original universe: ' + path)
  }
  for (const path of TRANSPORT_TEST_FILES) {
    if (!universe.has(path)) throw new Error('Missing required transport test: ' + path)
  }
  for (const path of PRODUCTION_TEST_FILES) {
    if (!universe.has(path)) throw new Error('Missing required Production test: ' + path)
  }
  if (!universe.has('scripts/official-truth-dev-guard-alarm.test.mjs')) throw new Error('Missing required guard alarm test')
  if (hostedPg17.length !== HOSTED_PG17_FILES.length
    || hostedPg17.some((path, index) => path !== HOSTED_PG17_FILES[index])) {
    throw new Error('Hosted test membership requires an explicit reviewed amendment')
  }
  const hosted = new Set(hostedPg17)
  const originalCore = original.filter((path) => !hosted.has(path))
  const combined = [...originalCore, ...hostedPg17]
  if (new Set(combined).size !== original.length || combined.length !== original.length
    || original.some((path) => !combined.includes(path))
    || originalCore.some((path) => hosted.has(path)) || universe.has(SELECTOR_CONTRACT)) {
    throw new Error('Required test partition has omissions or overlaps')
  }
  const core = [...originalCore, SELECTOR_CONTRACT].sort()
  const hostedPg17Quota = checkedPaths(HOSTED_PG17_QUOTA_FILES, 'hosted quota')
  if (hostedPg17Quota.some((path) => !hosted.has(path))) throw new Error('Missing mandatory quota test in hosted family')
  const quota = new Set(hostedPg17Quota)
  const hostedPg17Main = hostedPg17.filter((path) => !quota.has(path))
  if (hostedPg17Main.length === 0 || hostedPg17Main.length + hostedPg17Quota.length !== hostedPg17.length) {
    throw new Error('Hosted runner partition has omissions or overlaps')
  }
  return { original, core, hostedPg17, hostedPg17Main, hostedPg17Quota }
}

export function selectedMode(args) {
  if (!Array.isArray(args) || args.length !== 1
    || !['core', 'hosted-pg17', 'hosted-pg17-main', 'hosted-pg17-quota'].includes(args[0])) {
    throw new Error('Expected exactly one mode: core, hosted-pg17, hosted-pg17-main or hosted-pg17-quota')
  }
  return args[0]
}

export function nodeTestArguments(mode, partition) {
  selectedMode([mode])
  // A3 mocked-module consumers remain in separate Node test processes.
  const prefix = ['--experimental-test-module-mocks', '--import', './scripts/server-only-test-register.mjs', '--import', 'tsx', '--test']
  const hosted = mode === 'hosted-pg17-main' ? partition.hostedPg17Main
    : mode === 'hosted-pg17-quota' ? partition.hostedPg17Quota : partition.hostedPg17
  return mode === 'core'
    ? [...prefix, ...partition.core]
    : [...prefix, '--test-concurrency=1', ...hosted]
}

export function childExitStatus(result) {
  if (result.error || result.signal || !Number.isInteger(result.status) || result.status < 0 || result.status > 255) return 1
  return result.status
}

// Importing this module from its mandatory contract never starts another runner.
// Both PostgreSQL-bound groups require separate environments; no selector override.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const mode = selectedMode(process.argv.slice(2))
    const partition = partitionRequiredTests(discoverOriginalTestFiles())
    requireRegularFile(repositoryRoot, SELECTOR_CONTRACT)
    const result = spawnSync(process.execPath, nodeTestArguments(mode, partition), {
      cwd: repositoryRoot,
      stdio: 'inherit',
      shell: false,
    })
    process.exitCode = childExitStatus(result)
    if (result.error || result.signal || result.status === null) {
      console.error('Required test runner failed to complete normally')
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Required test selection failed')
    process.exitCode = 1
  }
}
