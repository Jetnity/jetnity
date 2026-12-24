import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { reopenContract } from './bg1-provider-contract-native-proof'
import { guardExtension } from '../../../scripts/db/official-truth-at-stage3/assemble.mjs'
import { v8Pins } from '../../../scripts/db/official-truth-at-source-v4/assemble.mjs'
import { OPEN, SUCCESSOR, TRANSPORT_KEY, buildPackage, checkContract, classifyObject, guardProvider, manifestFor, readClassification, readContract, readSurface } from '../../../scripts/db/official-truth-bg1-provider-contract-1/assemble.mjs'

type Contract = ReturnType<typeof readContract>
const root = new URL('../../../scripts/db/official-truth-bg1-provider-contract-1/', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')
const pkg = buildPackage()
const files = pkg.files as Record<string, string>
const commit = files['production-provider-inc109-v11.COMMIT-CANDIDATE.sql']
const probe = files['production-provider-inc109-v11.ROLLBACK-PROBE.sql']
const readOnly = [files['production-read-only-preflight.sql'], files['production-post-commit-readback.sql']]
/** SQL without comments, so a remark can neither satisfy nor break a rule. */
const code = (sql: string) => sql.replace(/--[^\n]*/g, '')
const names = (list: string) => [...list.matchAll(/'([^']+)'/g)].map(match => match[1])

test('the provider files are exactly the assembled CANDIDATE / UNAPPLIED package', () => {
  for (const [name, text] of Object.entries(files)) {
    assert.equal(read(name), text, name)
    assert.match(text, /^-- CANDIDATE \/ (UNAPPLIED|NOT EXECUTED)/, name)
    assert.doesNotMatch(text, /@[A-Z0-9_]+@/, name)
  }
  assert.deepEqual(JSON.parse(read('PACKAGE-MANIFEST.json')), manifestFor(pkg))
  assert.deepEqual(readdirSync(root).filter(name => /^production-/.test(name)).sort(), Object.keys(files).sort())
  assert.match(commit, /\nCOMMIT;\n$/)
  assert.doesNotMatch(probe, /\nCOMMIT;/)
  for (const sql of readOnly) {
    assert.match(sql, /REPEATABLE READ READ ONLY;[\s\S]*\nROLLBACK;\n$/)
    assert.doesNotMatch(code(sql).replace(/\$contract\$.*?\$contract\$/g, ''), /\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|GRANT|REVOKE|COMMIT)\b/)
  }
})

test('a contract that leaves any fact open is not installable', () => {
  const before = buildPackage(reopenContract())
  // The digest of the contract merged in #1377: exactly these fourteen facts were added since, nothing else.
  assert.equal(before.contractDigest, '45f5c37d82a044fd6f33a87452c09863a512476bbfb2855bd6c16d231220df99')
  assert.deepEqual([manifestFor(before).installable, before.openFacts.length], [false, 14])
  const text = JSON.stringify(reopenContract())
  assert.deepEqual([text.split(`"${OPEN}"`).length, text.split('"REQUIRES_').length], [11 + 1, before.openFacts.length + 1])
  for (const label of before.openFacts) {
    const contract = readContract()
    const path = label.split('.')
    const last = path.pop() ?? ''
    const at = (root: Contract) => path.reduce((value: Contract, key: string) => value[key], root)
    at(contract)[last] = at(reopenContract())[last]
    // Digests of a new definition without its review do not even build.
    if (last === 'definitionReviewReference') assert.throws(() => buildPackage(contract), /needs its definition review first/)
    else assert.deepEqual([buildPackage(contract).openFacts, manifestFor(buildPackage(contract)).installable], [[label], false], label)
  }
})

test('the committed contract carries exactly the reviewed evidence and stays an unapplied candidate', () => {
  const manifest = manifestFor(pkg)
  // Installable means complete. It is no approval: status, HOLD and both required approvals stay.
  assert.deepEqual([manifest.installable, manifest.openFacts, manifest.status, manifest.incident109, manifest.productionExecution],
    [true, [], 'CANDIDATE_UNAPPLIED', 'HOLD', 'NOT_RUN'])
  assert.equal(pkg.contractDigest, 'f315fce8a58ae6f0da68d67b1d880b244095313d1f19b0558188fa564895d40e')
  assert.deepEqual(readContract().requiredApprovals.map((item: Record<string, string>) => item.role), ['TECHNICAL_LEAD', 'PRODUCT_OWNER'])
  for (const [name, text] of Object.entries(files)) assert.doesNotMatch(code(text), /SET\s+(LOCAL\s+)?jetnity\.bg1_provider_approvals|example\.invalid/i, name)
  assert.ok(commit.includes(`position('"REQUIRES_' IN contract_text)>0`))
  assert.match(commit, /BG1_PROVIDER_CONTRACT_INCOMPLETE/)
  const { incident, unchanged, change, evidence } = readContract()
  assert.deepEqual([incident.expectedKeys, incident.actualKeys, incident.deviatingKeys], [8472, 8472, 1])
  // K3-A payload 28287ef449bcf54496e6404413b3b64ad917577987c84c2b0fc4ba3679c29360, original status VALUES_PARTIAL.
  assert.equal(incident.guardIncidentGeneration, 109)
  assert.deepEqual(unchanged, { owner: 'supabase_admin', securityDefiner: false, language: 'plpgsql',
    acl: ['=X/supabase_admin', 'supabase_admin=X*/supabase_admin', 'dashboard_user=X/supabase_admin', 'postgres=X*/supabase_admin'] })
  const review = 'https://github.com/Jetnity/jetnity/issues/1319#issuecomment-8036410897'
  assert.deepEqual(change.predecessor, {
    baseline: 'official_v3_guard_private.bg1_prod_ch_at_stage3_v8',
    catalogSha256: '27e80e7265cf64a0b9cdb55fabb235ec2361de8ee94d242f2a069cd87d20e1d0',
    elementSha256: '4198aa67d156520140012f4e87b6549379ad6da96159c0438c898dda153a0fbb',
    definitionSha256: 'e38c4060751c9695123350596f1cb0d0c943015f3267a2a455d8efe02c711184',
    definitionTextAvailable: false, proconfig: ['search_path=""'],
  })
  assert.deepEqual(change.successor, {
    elementSha256: '1b2ae0d0ad9585e6a97a732ae0e90d18577c5cb514f6b126bccb35756964f102',
    definitionSha256: '5fabbc974bd72f16ccdc5a57c5237554774222c6d85d3a25895e1b0390f24b54',
    definitionReviewReference: review, proconfig: ['search_path=pg_catalog, pg_temp'],
  })
  assert.deepEqual([evidence.length, evidence[0].originalInRepository, evidence[0].originalSha256, evidence[0].originalReviewReference, evidence[0].authorizes],
    [1, false, 'd9be115fb68eab8fad10dee164bc71d0e700789a24f57bcf4bd00566efd2811c', review, []])
})

test('a contract with a wildcard, another object, another field or an authorizing support answer is refused', () => {
  const broken: ((contract: Contract) => void)[] = [
    contract => { contract.object.identity = 'extensions.*' },
    contract => { contract.object.identity = 'extensions.%()' },
    contract => { contract.object.identity = 'extensions.grant_pg_cron_access()' },
    contract => { contract.object.identity = 'auth.uid' },
    contract => { contract.object.classification = 'UNCLASSIFIED' },
    contract => { contract.object.catalogKey = 'transport:*' },
    contract => { contract.object.catalogPath = ['native'] },
    contract => { contract.change.fields = ['definition', 'proconfig', 'proacl'] },
    contract => { contract.change.fields = ['*'] },
    contract => { contract.change.successor.proconfig = ['search_path=public'] },
    contract => { contract.change.predecessor.baseline = SUCCESSOR },
    contract => { contract.change.successor.elementSha256 = 'latest' },
    contract => { contract.change.successor.definitionReviewReference = 'reviewed' },
    contract => { contract.change.predecessor.definitionTextAvailable = true },
    contract => { contract.evidence[0].originalSha256 = 'seen' },
    contract => { contract.evidence[0].originalReviewReference = 'reviewed' },
    contract => { contract.successorBaseline.version = 'BG1 V9' },
    contract => { contract.successorBaseline.table = 'official_v3_guard_private.bg1_prod_provider_change_inc109' },
    contract => { contract.contractName = 'BG1 Provider Change Contract V2' },
    contract => { contract.contractVersion = 2 },
    contract => { contract.approvalMaxAgeHours = 25 },
    contract => {
      contract.change.successor.definitionReviewReference = 'https://example.invalid/review'
      contract.change.predecessor.definitionSha256 = contract.change.successor.definitionSha256 = 'a'.repeat(64)
    },
    contract => { contract.incident.deviatingKeys = 2 },
    contract => { contract.incident.actualKeys += 1 },
    contract => { contract.incident.number = 110 },
    contract => { contract.evidence = [] },
    contract => { contract.evidence[0].authorizes = ['RESUME'] },
    contract => { contract.requiredApprovals.pop() },
    contract => { contract.requiredApprovals[1].role = 'SUPABASE_SUPPORT' },
    contract => { contract.approvalMaxAgeHours = 8_760 },
    contract => { contract.status = 'APPROVED' },
    contract => { contract.tolerance = true },
    contract => { contract.unchanged.ignore = ['proacl'] },
  ]
  // A new definition digest without a review of the actual definition.
  const unreviewed: ((contract: Contract) => void)[] = [
    contract => { contract.change.successor.definitionSha256 = 'a'.repeat(64) },
    contract => { contract.change.successor.elementSha256 = 'a'.repeat(64) },
  ]
  // The same refusals before and after the evidence was added.
  for (const [source, edits] of [[reopenContract, [...broken, ...unreviewed]], [readContract, broken]] as const) {
    checkContract(source())
    edits.forEach((edit, index) => {
      const contract = source()
      edit(contract)
      assert.throws(() => buildPackage(contract), /BG1 provider contract/, source.name + ' ' + index)
    })
  }
})

test('BG1 V11 and the contract carry one name in every generated file', () => {
  const manifest = manifestFor(pkg)
  assert.equal(SUCCESSOR, 'official_v3_guard_private.bg1_prod_provider_change_inc109_v11')
  assert.deepEqual([manifest.contractName, manifest.contractId, manifest.bg1Version, manifest.successor, manifest.approvalMaxAgeHours],
    ['BG1 Provider Change Contract V1', 'BG1-PROVIDER-INC109', 'BG1 V11', SUCCESSOR, 24])
  assert.equal(manifest.parent, 'official_v3_guard_private.bg1_prod_ch_at_stage3_v8')
  for (const [name, text] of Object.entries(files)) assert.doesNotMatch(text, /bg1_prod_provider_change_inc109(?!_v11)/, name)
  for (const sql of [commit, probe]) assert.match(sql, /^-- CANDIDATE \/ UNAPPLIED\. BG1 V11, BG1 Provider Change Contract V1\./)
})

test('the SQL claims consistent statements only and leaves the package identity to the external check', () => {
  const manifest = manifestFor(pkg)
  assert.deepEqual([manifest.approvalStatements, manifest.packageIdentity],
    ['CONSISTENCY_ONLY_NOT_AUTHENTICATED', 'EXTERNAL_EXACT_HEAD_AND_FILE_SHA256_BEFORE_EXECUTION'])
  for (const sql of [commit, probe]) {
    assert.match(sql, /authenticates no person and cannot know the commit or the hash of this file/)
    assert.match(sql, /The statements authenticate no person/)
  }
  const hash = (text: string) => createHash('sha256').update(text).digest('hex')
  for (const file of manifest.files) {
    const bytes = readFileSync(new URL(file.name, root))
    const sql = bytes.toString('utf8').trimEnd()
    assert.deepEqual([file.sha256, file.bytes, file.sqlSha256, file.sqlBytes],
      [createHash('sha256').update(bytes).digest('hex'), bytes.length, hash(sql), Buffer.byteLength(sql)], file.name)
  }
})

test('the Production preflight calls one pinned function and reads no personal data', () => {
  const surface = manifestFor(pkg).readOnlyPreflight
  const preflight = files[surface.file]
  assert.deepEqual(surface.projectFunctions, { 'official_v3_guard_private.catalog_status_v1()': v8Pins()['official_v3_guard_private.catalog_status_v1()'] })
  // Built-ins carry no schema. Nothing that locks, signals, notifies, sends or changes a setting.
  for (const name of surface.builtinFunctions) assert.match(name, /^(convert_to|count|current_(database|setting)|encode|jsonb_\w+|pg_get_(constraintdef|expr|functiondef|userbyid)|sha256|split_part|starts_with|to_(jsonb|reg\w+)|unnest)$/)
  assert.deepEqual(surface.relations.filter((name: string) => !/^pg_[a-z_]+$/.test(name)),
    ['cron.job', 'official_v3_guard_private.bg1_prod_ch_at_stage3_v8', 'official_v3_guard_private.state_v1'])
  for (const name of ['pg_authid', 'pg_shadow', 'pg_stat_activity', 'pg_statistic', 'pg_stats']) assert.equal(surface.relations.includes(name), false, name)
  const gate = preflight.indexOf('$preflight_gate$;')
  assert.ok(gate > 0 && preflight.indexOf('official_v3_guard_private.catalog_status_v1() AS live') > gate)
  assert.equal(preflight.split('official_v3_guard_private.catalog_status_v1() ').length, 2)
  // Names in quotes are compared, not called.
  assert.doesNotMatch(code(preflight).replace(/'[^']*'/g, ''), /alarm_status|audit_v1|owner_operations|FOR (UPDATE|SHARE)/)
  // The extraction itself sees calls and relations it is meant to catch.
  assert.deepEqual(readSurface("WITH a AS (SELECT * FROM auth.users u) SELECT net.http_get('x'), pg_sleep (1) FROM a JOIN public.profiles p ON true"),
    { functions: ['net.http_get', 'pg_sleep'], relations: ['auth.users', 'public.profiles'] })
})

test('the classification is an exact label that no check reads', () => {
  const register = readClassification()
  const guardV6 = read('../official-truth-at-source-v3/production-bg1-v6.suffix.sql')
  const catalog = guardV6.slice(guardV6.indexOf('FUNCTION official_v3_guard_private.catalog_status_v1()'))
  const list = (pattern: RegExp) => names(catalog.match(pattern)?.[1] ?? '')
  assert.deepEqual(register.jetnityManaged.schemas, [...list(/nspname IN \(([\s\S]*?)\)/), 'jetnity_pgnet_allocator_private'])
  assert.deepEqual(register.jetnityManaged.publicObjects,
    [...list(/n\.nspname='public' AND p\.proname IN \(([\s\S]*?)\)/), ...list(/n\.nspname='public' AND c\.relname IN \(([\s\S]*?)\)/)])
  assert.deepEqual([register.default, register.effect], ['UNCLASSIFIED', 'LABEL_ONLY'])
  for (const { identity } of register.providerManaged) assert.match(identity, /^[a-z_]+\.[a-z_]+(\(\))?$/)

  assert.equal(classifyObject('extensions.grant_pg_net_access()'), 'PROVIDER_MANAGED')
  assert.equal(classifyObject('official_v3_guard_private.assert_catalog_v1()'), 'JETNITY_MANAGED')
  assert.equal(classifyObject('public.official_v3_guard_resume_v1(text,text)'), 'JETNITY_MANAGED')
  // Neighbours in the same schema, an overload and unknown names stay strict.
  for (const identity of ['extensions.grant_pg_cron_access()', 'extensions.grant_pg_net_access(text)', 'net.http_get(text)', 'auth.email()', 'public.unknown_v1()', 'nonsense']) {
    assert.equal(classifyObject(identity), 'UNCLASSIFIED', identity)
  }
  assert.equal(classifyObject('official_v3_guard_private.new_object()', false), 'UNCLASSIFIED')
  assert.equal(classifyObject('extensions.grant_pg_net_access()', false), 'UNCLASSIFIED')
  // Neither the install nor the guard can branch on a class.
  const withoutContract = code(commit).replace(/\$contract\$.*?\$contract\$/g, '')
  assert.doesNotMatch(withoutContract, /_MANAGED|UNCLASSIFIED|classification/)
})

test('BG1 keeps every V8 predicate and only appends the exact provider step', () => {
  const pins = pkg.pins as Record<string, string>
  for (const [signature, pin] of Object.entries(v8Pins())) assert.equal(pins[signature], pin, signature)
  const guard = guardProvider(pkg.contractDigest)
  const lines = new Set(guard.split('\n'))
  const moved = guardExtension().split('\n').filter((line: string) => !lines.has(line))
  // Only the live comparison moves from V8 to the successor. The rest is the Stage 3 module gate.
  assert.deepEqual(moved.filter((line: string) => /\bOR\b/.test(line)), [' OR stage3_v8.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1() THEN'])
  assert.ok(guard.includes(' OR provider_v11.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1() THEN'))
  assert.doesNotMatch(guard, /CREATE OR REPLACE FUNCTION official_v3_guard_private\.catalog_status_v1/)
  assert.equal(guard.split('bg1_prod_provider_change_inc109_v11 v WHERE v.singleton').length, 3)
  assert.equal(guard.split("bg1_prod_ch_at_source_rollback_v7') IS NOT NULL").length, 4)
})

test('the package never writes history, the provider function or a resume', () => {
  const sql = code(commit)
  assert.doesNotMatch(sql, /resumed_generation\s*=(?!=)|DISABLE TRIGGER|DROP (TABLE|FUNCTION|SCHEMA|POLICY|TRIGGER|CONSTRAINT)|cron\.(schedule|alter_job|unschedule)|official_v3_guard_resume_v1/i)
  assert.doesNotMatch(sql, /(CREATE( OR REPLACE)?|ALTER|DROP|COMMENT ON) FUNCTION (extensions|auth|net)\.|GRANT /i)
  const written = [...sql.matchAll(/(?:INSERT INTO|DELETE FROM|TRUNCATE(?: TABLE)?|\bUPDATE) (official_v3[\w.]+|public\.\w+)/g)].map(match => match[1])
  assert.deepEqual(written, [SUCCESSOR])
  const replaced = [...sql.matchAll(/CREATE OR REPLACE FUNCTION ([\w.]+)/g)].map(match => match[1])
  assert.deepEqual(replaced, ['official_v3_guard_private.assert_catalog_v1', 'official_v3_guard_private.require_open_v1', 'public.official_v3_guard_alarm_status_v1'])
  assert.deepEqual([...sql.matchAll(/CREATE (?:TABLE|FUNCTION) ([\w.]+)/g)].map(match => match[1]), ['official_v3_guard_private.bg1_provider_change_exact_v1', SUCCESSOR])
  assert.deepEqual([...new Set([...sql.matchAll(/ALTER TABLE ([\w.]+)/g)].map(match => match[1]))], [SUCCESSOR])
  assert.equal(sql.split(TRANSPORT_KEY).length > 3, true)
  // The periodic audit publishes proofs, never a resume. Only the Owner function does.
  const audit = read('../official-truth-bg1-self-heal-dev-1/production-bg1-v4-correction.CANDIDATE-ROLLBACK.sql')
  const body = audit.slice(audit.indexOf('FUNCTION official_v3_guard_private.audit_v1()'), audit.indexOf('FUNCTION official_v3_guard_private.require_open_v1()'))
  assert.ok(body.length > 1_000)
  assert.doesNotMatch(body, /resumed_generation/)
})

test('V9 and V10 still require V8 as the live tail, so the order is provider step first and a rebase after', () => {
  const v9 = read('../unsplash-budget-production-1/guard-anfang.sql')
  const v10 = read('../official-truth-at-source-v4/production-source-v4.COMMIT-CANDIDATE.sql')
  assert.match(v9, /lebendig IS DISTINCT FROM v8_katalog/)
  assert.ok(v9.includes((pkg.pins as Record<string, string>)['official_v3_guard_private.assert_catalog_v1()']))
  assert.match(v10, /\('bg1_prod_ch_at_qualified_v5'\),\('bg1_prod_ch_at_source_v6'\),\('bg1_prod_ch_at_stage3_v8'\)/)
  assert.doesNotMatch(v9 + v10, /bg1_prod_provider_change_inc109/)
  // In turn, this package refuses V7, V9, V10 and every unknown successor.
  assert.match(commit, /starts_with\(c\.relname::text,'bg1_prod_'\)/)
})
