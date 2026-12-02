import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import {
  childExitStatus,
  discoverOriginalTestFiles,
  HOSTED_PG17_FILES,
  HOSTED_PG17_QUOTA_FILES,
  nodeTestArguments,
  ORIGINAL_TEST_FAMILIES,
  PRODUCTION_TEST_FILES,
  partitionRequiredTests,
  selectedMode,
  SELECTOR_CONTRACT,
  TRANSPORT_TEST_FILES,
} from './official-truth-v3-test-selection.mjs'

const hosted = [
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
]
const quota = [
  'lib/readiness/official-truth-dev-cycle4-attempt2-recovery.test.ts',
  'lib/readiness/official-truth-dev-cycle4-recovery.test.ts',
  'lib/readiness/official-truth-dev-refresh-retirement.test.ts',
  'lib/readiness/official-truth-dev-terminal-cycle-review.test.ts',
  'lib/readiness/official-truth-dev-terminal-cycle3-review.test.ts',
  'lib/readiness/official-truth-v3-rolling-jobs-quota.test.ts',
  'scripts/db/unsplash-budget-1/native.test.ts',
]
const main = hosted.filter(path => !quota.includes(path))
const transport = [
  'scripts/db/official-truth-v3-node-postgres-transport-1/boundary.test.ts',
  'scripts/db/official-truth-v3-node-postgres-transport-1/offline.test.ts',
  'scripts/db/official-truth-v3-node-postgres-transport-1/native.test.ts',
]
const transportCore = transport.slice(0, 2)
const production = [
  'scripts/db/official-truth-v3-production-install-1/native.test.ts',
  'scripts/official-truth-product-v3-production/build.test.mjs',
  'scripts/official-truth-production-import-monitor.test.mjs',
]
const productionCore = production.slice(1)
const contract = 'scripts/official-truth-v3-test-selection.test.mjs'
const alarm = 'scripts/official-truth-dev-guard-alarm.test.mjs'
const scriptTests = [
  alarm,
  'scripts/dev-reference-local-pg-prep-1/ablauf.test.ts',
  'scripts/dev-reference-local-pg-prep-1/nativ.test.ts',
  'scripts/dev-reference-local-pg-prep-1/sql.test.ts',
  'scripts/dev-reference-local-pg-prep-1/ziel.test.ts',
  'scripts/operating-mode-guard.test.mjs',
]
const oldPg16AndPg1Tests = [
  'lib/readiness/official-truth-ch-de-first-visa-vertical-1/workspace-refusal.test.ts',
  'lib/readiness/official-truth-current-version-lookup-1.test.ts',
  'lib/readiness/official-truth-original-custody.test.ts',
  'lib/readiness/official-truth-v3-private-owner-guards-1.test.ts',
]

test('the actual original universe is partitioned once and its selector contract is mandatory', () => {
  assert.deepEqual(ORIGINAL_TEST_FAMILIES, [
    'lib/**/*.test.ts',
    'scripts/operating-mode-guard.test.mjs',
    'scripts/dev-reference-local-pg-prep-1/*.test.ts',
  ])
  assert.deepEqual(HOSTED_PG17_FILES, hosted)
  assert.deepEqual(HOSTED_PG17_QUOTA_FILES, quota)
  assert.ok(Object.isFrozen(HOSTED_PG17_QUOTA_FILES))
  assert.deepEqual(TRANSPORT_TEST_FILES, transport)
  assert.ok(Object.isFrozen(TRANSPORT_TEST_FILES))
  assert.deepEqual(PRODUCTION_TEST_FILES, production)
  assert.ok(Object.isFrozen(PRODUCTION_TEST_FILES))
  assert.equal(SELECTOR_CONTRACT, contract)
  const original = discoverOriginalTestFiles()
  const partition = partitionRequiredTests(original)
  assert.deepEqual(partition.original, [...original].sort())
  assert.deepEqual(partition.hostedPg17, hosted)
  assert.deepEqual(partition.hostedPg17Main, main)
  assert.deepEqual(partition.hostedPg17Quota, quota)
  const hostedRunners = [...partition.hostedPg17Main, ...partition.hostedPg17Quota]
  assert.deepEqual(hostedRunners.sort(), hosted)
  assert.equal(new Set(hostedRunners).size, hosted.length)
  assert.ok(partition.hostedPg17Quota.includes('lib/readiness/official-truth-dev-terminal-cycle3-review.test.ts'))
  assert.ok(partition.hostedPg17Quota.includes('lib/readiness/official-truth-dev-cycle4-recovery.test.ts'))
  assert.ok(partition.hostedPg17Quota.includes('lib/readiness/official-truth-dev-cycle4-attempt2-recovery.test.ts'))
  const sourceAdmission = 'lib/readiness/official-truth-product-v3/runtime/ch-de-source-admission.test.ts'
  assert.equal(partition.core.filter(path => path === sourceAdmission).length, 1)
  assert.equal(partition.hostedPg17.includes(sourceAdmission), false)
  assert.equal(partition.core.filter((path) => path === contract).length, 1)
  assert.equal(partition.hostedPg17.includes(contract), false)
  const combined = [...partition.core.filter((path) => path !== contract), ...partition.hostedPg17]
  assert.deepEqual([...combined].sort(), [...original].sort())
  assert.equal(new Set(combined).size, original.length)
  assert.equal(partition.core.some((path) => partition.hostedPg17.includes(path)), false)
  for (const path of [...scriptTests, ...transportCore, ...productionCore, ...oldPg16AndPg1Tests]) {
    assert.equal(partition.core.filter((candidate) => candidate === path).length, 1, path)
    assert.equal(partition.hostedPg17.includes(path), false, path)
  }
  for (const path of hosted) assert.equal(partition.core.includes(path), false, path)
})

test('discovery includes every family and new nested tests without a frozen original-file count', () => {
  const root = mkdtempSync(join(tmpdir(), 'jetnity-v3-test-selection-'))
  const create = (path) => {
    const file = join(root, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, '// inert discovery fixture; never imported\n')
  }
  try {
    const expected = [...scriptTests, ...hosted, ...transportCore, ...productionCore, 'lib/top.test.ts', 'lib/new/nested.test.ts'].sort()
    for (const path of expected) create(path)
    create('lib/new/not-a-test.ts')
    create('scripts/outside-the-three-families.test.ts')
    create('scripts/db/official-truth-v3-node-postgres-transport-1/unreviewed.test.ts')
    create('scripts/db/official-truth-v3-node-postgres-transport-2/native.test.ts')
    create('scripts/db/official-truth-v3-production-install-1/unreviewed.test.ts')
    create('scripts/official-truth-product-v3-production/unreviewed.test.mjs')
    create('scripts/aa-bern-reviewed-program-proof/run.ts')
    assert.deepEqual(discoverOriginalTestFiles(root), expected)
    const added = 'lib/future/unrelated.test.ts'
    create(added)
    assert.deepEqual(discoverOriginalTestFiles(root), [...expected, added].sort())
    const split = partitionRequiredTests(discoverOriginalTestFiles(root))
    assert.ok(split.core.includes(added))
    assert.deepEqual(split.hostedPg17, hosted)
    for (const path of [...transport, ...production]) {
      rmSync(join(root, path))
      assert.throws(() => discoverOriginalTestFiles(root), /ENOENT|regular file/, path)
      create(path)
    }
    rmSync(join(root, alarm))
    assert.throws(() => discoverOriginalTestFiles(root), /ENOENT|regular file/)
    create(alarm)
    rmSync(join(root, 'scripts/dev-reference-local-pg-prep-1/ablauf.test.ts'))
    assert.throws(() => discoverOriginalTestFiles(root), /Missing required Script test/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('missing, duplicate, invalid and unauthorized hosted membership cannot remove a required proof', () => {
  const original = [...hosted, ...transportCore, ...productionCore, alarm, 'lib/ordinary.test.ts']
  assert.throws(() => partitionRequiredTests(['lib/ordinary.test.ts']), /Missing hosted test/)
  for (const path of hosted) {
    assert.throws(() => partitionRequiredTests(original.filter((candidate) => candidate !== path)), /Missing hosted test/, path)
    assert.throws(() => partitionRequiredTests([...original, path]), /Duplicate original/, path)
    assert.throws(() => partitionRequiredTests(original, [...hosted, path]), /Duplicate hosted/, path)
    const incomplete = hosted.filter((candidate) => candidate !== path)
    assert.throws(() => partitionRequiredTests(original, incomplete), /explicit reviewed amendment/, path)
    assert.throws(() => partitionRequiredTests(original, [...incomplete, 'lib/ordinary.test.ts']), /explicit reviewed amendment/, path)
  }
  for (const path of transportCore) {
    assert.throws(() => partitionRequiredTests(original.filter((candidate) => candidate !== path)), /Missing required transport test/, path)
    assert.throws(() => partitionRequiredTests([...original, path]), /Duplicate original/, path)
    assert.throws(() => partitionRequiredTests(original, [...hosted, path]), /explicit reviewed amendment/, path)
  }
  for (const path of productionCore) {
    assert.throws(() => partitionRequiredTests(original.filter((candidate) => candidate !== path)), /Missing required Production test/, path)
    assert.throws(() => partitionRequiredTests([...original, path]), /Duplicate original/, path)
    assert.throws(() => partitionRequiredTests(original, [...hosted, path]), /explicit reviewed amendment/, path)
  }
  assert.throws(() => partitionRequiredTests(original.filter(path => path !== alarm)), /Missing required guard alarm test/)
  assert.throws(() => partitionRequiredTests([...original, alarm]), /Duplicate original/)
  assert.throws(() => partitionRequiredTests(original, []), /hosted must not be empty/)
  assert.throws(() => partitionRequiredTests(original, ['lib/missing.test.ts']), /Missing hosted test/)
  assert.throws(() => partitionRequiredTests(original, [...hosted, 'lib/ordinary.test.ts']), /explicit reviewed amendment/)
  assert.throws(() => partitionRequiredTests([]), /original must not be empty/)
  for (const invalid of ['', '../lib/out.test.ts', '/lib/out.test.ts', 'lib//out.test.ts',
    'lib/./out.test.ts', 'lib/../out.test.ts', 'lib\\out.test.ts', 'lib/\u0000out.test.ts',
    'scripts/outside.test.ts',
    'scripts/db/official-truth-v3-node-postgres-transport-1/unreviewed.test.ts',
    'scripts/db/official-truth-v3-node-postgres-transport-1/native.test.ts.evil.ts',
    'scripts/db/official-truth-v3-node-postgres-transport-2/native.test.ts',
    'scripts/db/official-truth-v3-production-install-1/unreviewed.test.ts',
    'scripts/db/official-truth-v3-production-install-2/native.test.ts',
    'scripts/official-truth-product-v3-production/build.test.mjs.evil.ts',
    'scripts/official-truth-product-v3-production/unreviewed.test.mjs',
    'scripts/aa-bern-reviewed-program-proof/run.ts', null]) {
    assert.throws(() => partitionRequiredTests([...original, invalid]), /Invalid required test path|outside the original test families/)
  }
})

test('only the complete families and two exact hosted runner modes are accepted', () => {
  for (const mode of ['core', 'hosted-pg17', 'hosted-pg17-main', 'hosted-pg17-quota']) {
    assert.equal(selectedMode([mode]), mode)
    assert.throws(() => selectedMode([mode, '--skip']), /Expected exactly one mode/)
  }
  for (const args of [[], ['unknown'], ['core', 'extra'], ['hosted-pg17', '--skip'],
    ['hosted-pg17-main,hosted-pg17-quota'], ['hosted-pg17-optional'], [''], null]) {
    assert.throws(() => selectedMode(args), /Expected exactly one mode/)
  }
})

test('Node arguments retain imports and Core concurrency while the hosted family is explicit', () => {
  const split = partitionRequiredTests([...hosted, ...transportCore, ...productionCore, alarm, 'lib/ordinary.test.ts'])
  const prefix = ['--experimental-test-module-mocks', '--import', './scripts/server-only-test-register.mjs', '--import', 'tsx', '--test']
  assert.deepEqual(nodeTestArguments('core', split), [...prefix, ...split.core])
  assert.deepEqual(nodeTestArguments('hosted-pg17', split), [...prefix, '--test-concurrency=1', ...hosted])
  assert.deepEqual(nodeTestArguments('hosted-pg17-main', split), [...prefix, '--test-concurrency=1', ...main])
  assert.deepEqual(nodeTestArguments('hosted-pg17-quota', split), [...prefix, '--test-concurrency=1', ...quota])
  assert.throws(() => nodeTestArguments('unknown', split), /Expected exactly one mode/)
})

test('signals, spawn errors and missing exit status cannot become a successful required gate', () => {
  assert.equal(childExitStatus({ status: 0, signal: null }), 0)
  assert.equal(childExitStatus({ status: 7, signal: null }), 7)
  for (const result of [
    { status: 0, signal: 'SIGTERM' },
    { status: 0, signal: null, error: new Error('synthetic spawn failure') },
    { status: null, signal: null },
    { status: undefined, signal: null },
    { status: -1, signal: null },
    { status: 256, signal: null },
  ]) assert.notEqual(childExitStatus(result), 0)
})

test('package commands reach both mandatory families and retain every prior aggregate command', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.scripts['test:core'], 'node scripts/official-truth-v3-test-selection.mjs core')
  assert.equal(pkg.scripts['test:hosted-v3-native'], 'node scripts/official-truth-v3-test-selection.mjs hosted-pg17')
  assert.equal(pkg.scripts['test:hosted-v3-native:main'], 'node scripts/official-truth-v3-test-selection.mjs hosted-pg17-main')
  assert.equal(pkg.scripts['test:hosted-v3-native:quota'], 'node scripts/official-truth-v3-test-selection.mjs hosted-pg17-quota')
  assert.deepEqual(pkg.scripts.test.split(' && '), [
    'npm run test:core',
    'npm run test:accepted-store-native',
    'npm run test:persisted-native',
    'npm run test:refresh-native',
    'npm run test:hosted-v3-native',
  ])
  const split = partitionRequiredTests(discoverOriginalTestFiles())
  assert.equal(nodeTestArguments('core', split).filter((path) => path === contract).length, 1)
  for (const path of hosted) {
    assert.equal(nodeTestArguments('hosted-pg17', split).filter((candidate) => candidate === path).length, 1, path)
    const matrixArguments = [...nodeTestArguments('hosted-pg17-main', split), ...nodeTestArguments('hosted-pg17-quota', split)]
    assert.equal(matrixArguments.filter((candidate) => candidate === path).length, 1, path)
  }
})
