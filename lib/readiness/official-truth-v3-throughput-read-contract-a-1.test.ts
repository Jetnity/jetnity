import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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

const phase0Ci = { bytes: 53746, sha256: 'c0caf615d5fb00a9905bba326abe3056879d919165ef3690a4891e34f436c33d' }
const selectorPredecessor = {
  'scripts/official-truth-v3-test-selection.mjs': { bytes: 11057, sha256: '8d7fd4246166179448b3f194b942ae048c96f61a590303ef594d3af8ee240b1c' },
  'scripts/official-truth-v3-test-selection.test.mjs': { bytes: 15271, sha256: '9757e01f8ee915729d49b1ee2271e997e64d57bb27162d004c4bcf8c48b330b7' },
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
  const coreAncestor = { bytes: 23611, sha256: '20e2265fe09cb488dc68182a73040de455b205f5cbb401935172b97b173c78e3' }
  const corePredecessor = { bytes: 33367, sha256: '68119228e96d7010b422ef299fdab47636bc418c9221368452fbb0cee43a9e2c' }
  const coreReviewed = { bytes: 42987, sha256: '27c75cf91d15c9b6717d306a22396225f8265b57fbe3d2f1680f6618150240e0' }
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
  assert.equal(core.includes('k5_passage_incomplete'), true)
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
  assert.equal(ci.byteLength, phase0Ci.bytes)
  assert.equal(sha256(ci), phase0Ci.sha256)
  assert.match(readFileSync('vercel.json', 'utf8'), /"official-truth-throughput-\*": false/)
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

const pgBin = '/usr/lib/postgresql/17/bin'
const hasPg17 = ['initdb', 'pg_ctl', 'postgres', 'psql'].every(name => existsSync(join(pgBin, name)))

test('native PG17 reads the real AT original and fact tables without a second fact store', { skip: hasPg17 ? false : 'PostgreSQL 17 binaries are not installed' }, () => {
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
    assert.equal(preflight.status, 0, preflight.stderr)
    const installSql = readFileSync('scripts/db/official-truth-at-whole-originals-v3/install.sql', 'utf8').replace(/\nROLLBACK;\s*$/, '\nCOMMIT;\n')
    apply('v3-install.sql', installSql)
    assert.equal(read('CH', '2026-11-29T00:00:00Z').slots.find(slot => slot.id === 'K5')?.missing, 'k5_originals_not_in_authorized_read_path')
    fails(`SELECT official_v3_at_private.intake_one_v3('batch-synthetic','K5-01', convert_to('synthetic-not-the-original','UTF8'));`, /check constraint|whole_originals_v3_exact_ten/i)
    fails(`SET ROLE anon; SELECT count(*) FROM official_v3_at_private.whole_originals_v3;`, /permission denied/)
    ok(`INSERT INTO official_v3_at_private.original_revocations_v3(evidence_id, batch_id, reason)
      VALUES ('K5-01', 'not-committed-in-hosted', 'test revocation keeps the body and closes the read');`)
    assert.equal(read('CH', '2026-11-29T00:00:00Z').slots.find(slot => slot.id === 'K5')?.missing, 'original_batch_revoked')
    assert.equal(read('CH', '2026-11-17T14:03:34.493743Z').slots.find(slot => slot.id === 'K5')?.missing, 'original_batch_revoked')
    assert.equal(read('CH', '2026-11-29T00:00:00Z').slots.find(slot => slot.id === 'K6')?.missing, 'original_batch_revoked')
    assert.equal(read('CH', '2026-11-29T00:00:00Z').fullProfile, 0)
    fails(`UPDATE official_v3_at_private.original_revocations_v3 SET reason = 'rewritten reason text';`, /append-only/)
  } finally {
    stop()
    rmSync(clusterRoot, { recursive: true, force: true })
  }
})
