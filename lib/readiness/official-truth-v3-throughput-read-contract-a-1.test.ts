import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  CARE_ID_BY_SLOT, CORE_SLOT_IDS, CUSTOMER_TOPICS, HISTORICAL_ONLY, LAUNCH_CORE, LAUNCH_OPTIONAL,
  LAUNCH_SLOTS, OPTIONAL_SLOT_IDS, PILOT_OFFICIAL_URLS, SLOT_BY_CARE_ID, THROUGHPUT_COUNTER,
  THROUGHPUT_ISSUE_REF, THROUGHPUT_READ_CONTRACT_SCHEMA, careIdsMatchLaunchSlots, canonicalIdentityKey,
  pilotHoldMetadata, topicPartitionCoversHistoricalTopics, validateDecisionInput, type DecisionInput,
} from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/contract'
import {
  VISITOR_UNAVAILABLE_ANSWER, readThroughputVisitorContract, visitorContractStaysOff,
} from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/reader'

const root = process.cwd()
const phase0Ci = { bytes: 53746, sha256: 'c0caf615d5fb00a9905bba326abe3056879d919165ef3690a4891e34f436c33d' }
const selectorPredecessor = {
  'scripts/official-truth-v3-test-selection.mjs': { bytes: 10983, sha256: '83fd634f31ae5f43c0d56140c81dc86f4d980e77edb2630588a76e31df1d2b88' },
  'scripts/official-truth-v3-test-selection.test.mjs': { bytes: 15197, sha256: '61c65b625e6a4f2fddbee7fe9de56c177a7c383e03fea235466b3b039b21bea8' },
} as const
const addedSelectorLine = "  'lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts',\n"
const sha256 = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')

test('the launch map is the existing 26 to 6+4 locator and the visitor contract stays off', () => {
  assert.equal(THROUGHPUT_COUNTER, 1358)
  assert.equal(THROUGHPUT_ISSUE_REF, '1319')
  assert.equal(topicPartitionCoversHistoricalTopics(), true)
  assert.equal(careIdsMatchLaunchSlots(), true)
  assert.deepEqual(CORE_SLOT_IDS, ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'])
  assert.deepEqual(OPTIONAL_SLOT_IDS, ['Z1', 'Z2', 'Z3', 'Z4'])
  assert.equal(LAUNCH_OPTIONAL.length, OPTIONAL_SLOT_IDS.length)
  assert.equal(LAUNCH_CORE[0]?.topics.includes('entry_fees'), true)
  assert.equal(HISTORICAL_ONLY.includes('insurance'), true)
  assert.equal(CARE_ID_BY_SLOT.K1, 'K1_visa')
  assert.equal(SLOT_BY_CARE_ID.Z4_customs, 'Z4')
  assert.equal(CUSTOMER_TOPICS.length, LAUNCH_SLOTS.flatMap(slot => [...slot.topics]).length + HISTORICAL_ONLY.length)
  for (const passport of ['CH', 'DE', 'AT'] as const) {
    const hold = pilotHoldMetadata(passport)
    assert.equal(validateDecisionInput(hold).ok, true)
    assert.equal(hold.researchDecision, 'HOLD')
    assert.equal(hold.originalHex, null)
    assert.equal(hold.officialUrl, PILOT_OFFICIAL_URLS.entry)
    assert.equal(hold.ruleClass, passport === 'CH' ? 'ch_fza_free_movement' : 'eu_free_movement')
    assert.equal(visitorContractStaysOff(hold), true)
  }
  const positive = synthetic({ topicId: 'K1' })
  assert.equal(validateDecisionInput(positive).ok, true)
  assert.equal(readThroughputVisitorContract(positive).schema, THROUGHPUT_READ_CONTRACT_SCHEMA)
  assert.equal(readThroughputVisitorContract(positive).answer, VISITOR_UNAVAILABLE_ANSWER)
  assert.equal(readThroughputVisitorContract(positive).qualifiedFact, false)
  assert.equal(visitorContractStaysOff(positive), true)
  assert.equal(validateDecisionInput({ ...positive, originalHex: null }).ok, false)
  assert.equal(validateDecisionInput({ ...positive, researchDecision: 'N_A', originalHex: null, legalBasis: null }).ok, false)
  assert.equal(validateDecisionInput({ ...positive, passportOrigin: 'CH' }).ok, false)
  assert.equal(validateDecisionInput({ ...positive, passportOrigin: 'FR', ruleClass: 'own_state' }).ok, false)
  assert.equal(canonicalIdentityKey(synthetic({ passportOrigin: 'DE' })) !== canonicalIdentityKey(synthetic({ passportOrigin: 'CH', ruleClass: 'ch_fza_free_movement' })), true)
  const ci = readFileSync('.github/workflows/ci.yml')
  assert.equal(ci.byteLength, phase0Ci.bytes)
  assert.equal(sha256(ci), phase0Ci.sha256)
  assert.match(ci.toString('utf8'), /official-truth-throughput-/)
  assert.match(readFileSync('vercel.json', 'utf8'), /"official-truth-throughput-\*": false/)
  for (const [path, pin] of Object.entries(selectorPredecessor)) {
    const source = readFileSync(path, 'utf8')
    assert.equal(source.split(addedSelectorLine).length, 2)
    const predecessor = source.replace(addedSelectorLine, '')
    assert.equal(Buffer.byteLength(predecessor, 'utf8'), pin.bytes)
    assert.equal(sha256(predecessor), pin.sha256)
  }
  const forbidden = 'official-truth-v3-throughput-read-contract-a-1'
  for (const file of sourceFiles('app').concat(sourceFiles('components'), ['lib/readiness/einreise-kundenanzeige.ts'])) {
    assert.equal(readFileSync(file, 'utf8').includes(forbidden), false, file)
  }
})

function sourceFiles(directory: string): string[] {
  const found: string[] = []
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name)
      if (entry.isSymbolicLink()) continue
      if (entry.isDirectory()) walk(path)
      else if (/\.(ts|tsx)$/.test(entry.name)) found.push(path)
    }
  }
  walk(directory)
  return found
}

function synthetic(overrides: Partial<DecisionInput> = {}): DecisionInput {
  const topicId = overrides.topicId ?? 'K1'
  return {
    destinationCode: 'FR', passportOrigin: 'DE', documentKind: 'ordinary_passport', purpose: 'tourism_short_stay',
    routeCode: 'FR-MET', ruleClass: 'eu_free_movement', topicId, itemKey: 'short_stay', conditionKey: 'synthetic_complete',
    researchDecision: 'GO', fixtureClass: 'synthetic', sourceId: 'FR:synthetic-source', sourceVersion: 'synthetic-1',
    originalVersion: 'synthetic-1', fetchedOn: '2026-01-01', acceptedOn: '2026-01-02', validFrom: '2026-01-01',
    validUntil: '2026-12-31', ruleBlockRef: 'synthetic-block', tlIssueRef: '1319', officialUrl: null, holdReason: null,
    legalBasis: null, originalHex: Buffer.from(`SYNTHETIC-${topicId}-${overrides.passportOrigin ?? 'DE'}`).toString('hex'),
    methodRef: 'synthetic_method', ownerRef: 'synthetic_owner', ...overrides,
  }
}

const pgBin = '/usr/lib/postgresql/17/bin'
const hasPg17 = ['initdb', 'pg_ctl', 'postgres', 'psql'].every(name => existsSync(join(pgBin, name)))
test('native PG17 proves the unapplied throughput read contract', { skip: hasPg17 ? false : 'PostgreSQL 17 binaries are not installed' }, () => {
  const version = execFileSync(join(pgBin, 'postgres'), ['--version'], { encoding: 'utf8' })
  assert.match(version, /\b17\./)
  const clusterRoot = mkdtempSync(join(tmpdir(), 'ot-throughput-a-'))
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
      `unix_socket_directories = '${socket.replaceAll("'", "''")}'`,
      'unix_socket_permissions = 0700',
      'port = 5432',
    ].join('\n'))
    run('pg_ctl', ['-D', data, '-l', join(clusterRoot, 'postgres.log'), '-w', '-t', '30', 'start'])
    started = true
    const psql = (sql: string) => spawnSync(join(pgBin, 'psql'), [
      '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A',
      '-c', "SET jetnity.bg1_status='current'; SET jetnity.ma1_status='approved'; " + sql,
    ], { env, encoding: 'utf8', cwd: root })
    const psqlFile = (path: string) => spawnSync(join(pgBin, 'psql'), [
      '-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q',
      '-c', "SET jetnity.bg1_status='current'; SET jetnity.ma1_status='approved';", '-f', path,
    ], { env, encoding: 'utf8', cwd: root })
    const ok = (sql: string) => {
      const result = psql(sql)
      assert.equal(result.status, 0, result.stderr)
      return result.stdout.trim()
    }
    const fails = (sql: string, code: string) => {
      const result = psql(sql)
      assert.notEqual(result.status, 0)
      assert.match(result.stderr, new RegExp(code))
    }
    const q = (value: unknown) => `$json$${JSON.stringify(value)}$json$::jsonb`
    const accept = (value: DecisionInput) => ok(`SELECT official_v3_throughput_read_private.accept_research_decision_v1(${q(value)});`)
    const read = (value: DecisionInput, asOf = '2026-06-01', method = value.methodRef, owner = value.ownerRef) =>
      JSON.parse(ok(`SELECT official_v3_throughput_read_private.read_binding_v1('${value.destinationCode}','${value.passportOrigin}','${value.documentKind}','${value.purpose}','${value.routeCode}','${value.ruleClass}','${value.topicId}','${value.itemKey}','${value.conditionKey}','${method}','${owner}','${asOf}');`)) as { bindingComplete: boolean; qualifiedFact: boolean; publicationAllowed: boolean; visitorEnabled: boolean; answer: string; researchStatusUsed: boolean; reason: string }
    const profile = (value: DecisionInput, asOf = '2026-06-01') =>
      JSON.parse(ok(`SELECT official_v3_throughput_read_private.profile_counts_v1('${value.destinationCode}','${value.passportOrigin}','${value.documentKind}','${value.purpose}','${value.routeCode}','${value.ruleClass}','${value.methodRef}','${value.ownerRef}','${asOf}');`)) as { partialCore: number; fullProfile: number; optionalBound: number; qualifiedFacts: number; visitorEnabled: boolean }

    for (const path of [
      'scripts/db/official-truth-v3-throughput-read-contract-a-1/predecessor-fixture.sql',
      'scripts/db/official-truth-v3-throughput-read-contract-a-1/candidate.sql',
    ]) {
      const installed = psqlFile(path)
      assert.equal(installed.status, 0, installed.stderr)
    }
    assert.equal(ok(`SELECT count(*) FROM official_v3_throughput_read_private.launch_topic_v1;`), '20')
    assert.equal(ok(`SELECT enabled::text FROM official_v3_throughput_read_private.visitor_gate_v1;`), 'false')
    const reinstall = psqlFile('scripts/db/official-truth-v3-throughput-read-contract-a-1/candidate.sql')
    assert.notEqual(reinstall.status, 0)
    assert.match(reinstall.stderr, /THROUGHPUT_INSTALL_REFUSED/)
    fails(`UPDATE jetnity_global_research_private.cases_v1 SET accepted_fact_count = 1;`, 'GLOBAL_RESEARCH_ONLY_IMMUTABLE')
    ok(`SELECT official_v3_throughput_read_private.assert_predecessors_unchanged_v1();`)
    fails(`BEGIN; CREATE OR REPLACE FUNCTION official_v3_guard_private.ch_at_marker_v1() RETURNS text LANGUAGE sql AS $$ SELECT 'changed'::text $$; SELECT official_v3_throughput_read_private.assert_predecessors_unchanged_v1(); COMMIT;`, 'THROUGHPUT_PREDECESSOR_CHANGED')
    ok(`SELECT official_v3_throughput_read_private.assert_predecessors_unchanged_v1();`)
    assert.equal(ok(`SELECT official_v3_guard_private.ch_at_marker_v1() || official_v3_guard_private.ch_de_marker_v1();`), 'CH_AT_PROTECTED_UNCHANGEDCH_DE_PROTECTED_UNCHANGED')
    fails(`SET ROLE ot_throughput_visitor; SELECT official_v3_throughput_read_private.read_visitor_v1();`, 'permission denied')
    assert.equal(ok(`SELECT has_function_privilege('service_role', 'official_v3_throughput_read_private.accept_research_decision_v1(jsonb)', 'EXECUTE');`), 'f')
    assert.equal(ok(`SELECT has_function_privilege('anon', 'official_v3_throughput_read_private.accept_batch_v1(jsonb)', 'EXECUTE');`), 'f')
    assert.equal(ok(`SELECT has_schema_privilege('authenticated', 'official_v3_throughput_read_private', 'USAGE');`), 'f')
    fails(`UPDATE official_v3_throughput_read_private.visitor_gate_v1 SET enabled = true;`, 'violates check constraint')

    for (const passport of ['CH', 'DE', 'AT'] as const) accept(pilotHoldMetadata(passport))
    const de = synthetic()
    assert.equal(read(pilotHoldMetadata('DE')).reason, 'hold')
    assert.equal(read(pilotHoldMetadata('DE')).bindingComplete, false)
    assert.equal(read(de).reason, 'absent')
    fails(`SELECT official_v3_throughput_read_private.accept_research_decision_v1(${q({ ...de, originalHex: null })});`, 'THROUGHPUT_ORIGINAL_REFUSED')
    fails(`SELECT official_v3_throughput_read_private.accept_research_decision_v1(${q({ ...de, researchDecision: 'N_A', originalHex: null, legalBasis: null })});`, 'THROUGHPUT_LEGAL_BASIS_REFUSED')
    fails(`SELECT official_v3_throughput_read_private.accept_research_decision_v1(${q({ ...de, passportOrigin: 'CH', ruleClass: 'eu_free_movement' })});`, 'THROUGHPUT_RULE_CLASS_REFUSED')
    fails(`SELECT official_v3_throughput_read_private.accept_research_decision_v1(${q({ ...de, passportOrigin: 'DE', ruleClass: 'ch_fza_free_movement' })});`, 'THROUGHPUT_RULE_CLASS_REFUSED')
    fails(`SELECT official_v3_throughput_read_private.accept_research_decision_v1(${q({ ...de, passportOrigin: 'FR', ruleClass: 'own_state' })});`, 'THROUGHPUT_OWN_STATE_REFUSED')
    fails(`SELECT official_v3_throughput_read_private.accept_research_decision_v1(${q({ ...de, passportOrigin: 'US', ruleClass: 'eu_free_movement' })});`, 'THROUGHPUT_RULE_CLASS_REFUSED')
    fails(`SELECT official_v3_throughput_read_private.accept_batch_v1(${q([de, { ...de, topicId: 'K2', originalHex: null }])});`, 'THROUGHPUT_ORIGINAL_REFUSED')
    assert.equal(ok(`SELECT count(*) FROM official_v3_throughput_read_private.decision_version_v1 WHERE fixture_class = 'synthetic';`), '0')

    const cores = CORE_SLOT_IDS.map(topicId => synthetic({ topicId, passportOrigin: 'US', ruleClass: 'third_country' }))
    const first = accept(cores[0]!)
    assert.equal(accept(cores[0]!), first)
    assert.equal(ok(`SELECT count(*) FROM official_v3_throughput_read_private.decision_version_v1 WHERE topic_id = 'K1' AND fixture_class = 'synthetic';`), '1')
    fails(`SELECT official_v3_throughput_read_private.accept_research_decision_v1(${q({ ...cores[0]!, originalHex: Buffer.from('SYNTHETIC-CONFLICT').toString('hex') })});`, 'THROUGHPUT_VERSION_CONFLICT')
    assert.equal(ok(`SELECT payload_sha256 FROM official_v3_throughput_read_private.decision_version_v1 WHERE version_id = '${first}';`), ok(`SELECT payload_sha256 FROM official_v3_throughput_read_private.decision_version_v1 WHERE version_id = '${first}';`))
    ok(`SELECT official_v3_throughput_read_private.accept_batch_v1(${q(cores.slice(1))});`)
    const bound = read(cores[0]!)
    assert.equal(bound.bindingComplete, true)
    assert.equal(bound.qualifiedFact, false)
    assert.equal(bound.publicationAllowed, false)
    assert.equal(bound.visitorEnabled, false)
    assert.equal(bound.answer, VISITOR_UNAVAILABLE_ANSWER)
    assert.equal(bound.researchStatusUsed, false)
    assert.equal(bound.reason, 'bound_research_decision')
    assert.deepEqual(profile(cores[0]!), { partialCore: 6, fullProfile: 1, optionalBound: 0, qualifiedFacts: 0, visitorEnabled: false })
    assert.equal(read(cores[0]!, '2026-06-01', 'other_method', cores[0]!.ownerRef).reason, 'method_or_owner')
    assert.equal(read(synthetic({ passportOrigin: 'CH', ruleClass: 'ch_fza_free_movement' })).reason, 'absent')
    const visitor = JSON.parse(ok(`SELECT official_v3_throughput_read_private.read_visitor_v1();`)) as { visitorEnabled: boolean; qualifiedFact: boolean; answer: string }
    assert.equal(visitor.visitorEnabled, false)
    assert.equal(visitor.qualifiedFact, false)
    assert.equal(visitor.answer, VISITOR_UNAVAILABLE_ANSWER)
    accept(synthetic({ topicId: 'Z1', passportOrigin: 'US', ruleClass: 'third_country', researchDecision: 'HOLD', originalHex: null, holdReason: 'synthetic_optional_hold' }))
    assert.equal(profile(cores[0]!).fullProfile, 1)
    accept(synthetic({ topicId: 'Z2', passportOrigin: 'US', ruleClass: 'third_country' }))
    assert.equal(profile(cores[0]!).optionalBound, 1)
    const expired = synthetic({ topicId: 'K1', passportOrigin: 'US', ruleClass: 'third_country', itemKey: 'expired_case', validUntil: '2026-02-01', acceptedOn: '2026-01-15' })
    accept(expired)
    assert.equal(read(expired, '2026-03-01').reason, 'expired')
    assert.equal(profile(cores[0]!).fullProfile, 0)
    const na = synthetic({ topicId: 'K6', passportOrigin: 'US', ruleClass: 'third_country', itemKey: 'not_applicable', conditionKey: 'synthetic_na', researchDecision: 'N_A', originalHex: null, legalBasis: 'synthetic_scope_basis' })
    // K6 already has a complete GO, so an additional open condition keeps the topic incomplete until this N/A is bound.
    accept(na)
    assert.equal(read(na).bindingComplete, true)
    assert.equal(read(na).qualifiedFact, false)
    const revocation = ok(`SELECT official_v3_throughput_read_private.revoke_decision_v1('${first}');`)
    assert.equal(ok(`SELECT official_v3_throughput_read_private.revoke_decision_v1('${first}');`), revocation)
    assert.equal(read(cores[0]!).reason, 'revoked')
    fails(`SELECT official_v3_throughput_read_private.revoke_decision_v1('00000000-0000-4000-8000-000000000000');`, 'THROUGHPUT_REVOKE_UNKNOWN')
    fails(`UPDATE official_v3_throughput_read_private.decision_version_v1 SET research_decision = 'HOLD';`, 'THROUGHPUT_VERSION_IMMUTABLE')
    const stale = psql(`SELECT set_config('jetnity.bg1_status','stale',false); SELECT official_v3_throughput_read_private.read_binding_v1('FR','US','ordinary_passport','tourism_short_stay','FR-MET','third_country','K2','short_stay','synthetic_complete','synthetic_method','synthetic_owner','2026-06-01');`)
    assert.equal(stale.status, 0)
    assert.match(stale.stdout, /"reason": "bg1"/)
    fails(`SELECT set_config('jetnity.ma1_status','missing',false); SELECT official_v3_throughput_read_private.accept_research_decision_v1(${q(synthetic({ topicId: 'Z3', passportOrigin: 'US', ruleClass: 'third_country' }))});`, 'THROUGHPUT_MA1_REFUSED')
    const hongKong = synthetic({ destinationCode: 'CN-HK', passportOrigin: 'CN', routeCode: 'direct', ruleClass: 'third_country', sourceId: 'CN-HK:research-only', topicId: 'K2', researchDecision: 'HOLD', originalHex: null, holdReason: 'special_code_separate' })
    accept(hongKong)
    assert.equal(read(hongKong).reason, 'hold')
    const mainland = synthetic({ destinationCode: 'CN', passportOrigin: 'CN', routeCode: 'direct', ruleClass: 'own_state', sourceId: 'CN:research-only', topicId: 'K2', researchDecision: 'HOLD', originalHex: null, holdReason: 'special_code_separate' })
    assert.equal(read(mainland).reason, 'absent')
    assert.notEqual(canonicalIdentityKey(hongKong), canonicalIdentityKey(mainland))
  } finally {
    stop()
    rmSync(clusterRoot, { recursive: true, force: true })
  }
})
