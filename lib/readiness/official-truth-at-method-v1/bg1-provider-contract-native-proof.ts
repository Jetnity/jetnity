// Synthetic PostgreSQL 17 proof for the UNAPPLIED BG1 provider change package.
// Test support only: runs inside the owned local cluster of at-stage3-native.test.ts.
// Not the Production catalog, not the real provider function, no natural audit
// run and no real approval. The Owner resume functions are the original bodies.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildPackage as buildSourceV4 } from '../../../scripts/db/official-truth-at-source-v4/assemble.mjs'
import { OPEN, SUCCESSOR, TRANSPORT_KEY, buildPackage, manifestFor, readContract } from '../../../scripts/db/official-truth-bg1-provider-contract-1/assemble.mjs'
import { OWNER, SESSION, authFixture, expectStop, ownActiveSession, type ProofCluster } from './at-source-v4-native-proof'

type Contract = ReturnType<typeof readContract>
type Approval = Readonly<Record<string, string>>

const read = (path: string) => readFileSync(new URL('../../../scripts/db/' + path, import.meta.url), 'utf8')
const ASSERT = 'official_v3_guard_private.assert_catalog_v1()'
const TARGET = 'extensions.grant_pg_net_access()'
const CHANGED = 'production rolling protected catalog changed'
const HEAD = 'a'.repeat(40)

/** The committed contract with all fourteen evidenced facts open again, as merged in #1377. */
export function reopenContract(): Contract {
  const contract = readContract()
  contract.incident.guardIncidentGeneration = OPEN
  Object.assign(contract.unchanged, { owner: OPEN, acl: OPEN, securityDefiner: OPEN, language: OPEN })
  Object.assign(contract.change.predecessor, { catalogSha256: OPEN, elementSha256: OPEN, definitionSha256: OPEN, proconfig: OPEN })
  Object.assign(contract.change.successor, { elementSha256: OPEN, definitionSha256: OPEN, definitionReviewReference: 'REQUIRES_DEFINITION_REVIEW' })
  Object.assign(contract.evidence[0], { originalSha256: 'REQUIRES_ORIGINAL_REVIEW', originalReviewReference: 'REQUIRES_ORIGINAL_REVIEW' })
  return contract
}

function between(source: string, start: string, end: string) {
  const from = source.indexOf(start)
  const to = source.indexOf(end, from)
  assert.ok(from >= 0 && to > from, start)
  return source.slice(from, to + end.length)
}

/** The original Owner resume path and the installed V3 latch, unchanged. */
function resumeAuthority() {
  const owner = read('official-truth-v3-background-guard-1/parts/owner.sql')
  const state = read('official-truth-v3-background-guard-1/parts/state.sql')
  const latch = read('official-truth-bg1-self-heal-dev-1/production-bg1-v3-chain-exact.CANDIDATE-ROLLBACK.sql')
  return [
    `ALTER TABLE official_v3_guard_private.state_v1 ADD COLUMN incident_at timestamptz;
ALTER TABLE official_v3_guard_private.runs_v1 ADD COLUMN incident_generation bigint;
ALTER TABLE official_v3_method_private.heads_v1 ADD COLUMN approval_mode text,ADD COLUMN approval_until timestamptz;
INSERT INTO official_v3_method_private.heads_v1(method_id,status,revision,epoch,method_digest,package_digest,approval_mode) VALUES(
 'jetnity-destination-primary-ch-de-visa','approved',1,3,
 '44ce02752da05796bef98c55b5099b81f915fe6b0975472e163721a06793bdb3',
 '0beb25db2e1f6e4c2c96d61ded30b59a8e06a32ed94498903fbeecc3b6f267e9','synthetic');`,
    between(state, 'CREATE TABLE official_v3_guard_private.incidents_v1 (', '\n);'),
    between(state, 'CREATE TABLE official_v3_guard_private.owner_operations_v1 (', '\n);'),
    between(latch, 'CREATE OR REPLACE FUNCTION official_v3_guard_private.latch_incident_v1(', 'END $$;'),
    ...['official_v3_guard_private.owner_session_v1()', 'official_v3_guard_private.current_method_v1()',
      'official_v3_guard_private.incident_snapshot_v1()', 'public.official_v3_guard_resume_v1(', 'public.official_v3_guard_confirm_v1(']
      .map(signature => between(owner, 'CREATE FUNCTION ' + signature, 'END $$;')),
    `REVOKE ALL ON FUNCTION public.official_v3_guard_resume_v1(text,text),public.official_v3_guard_confirm_v1(text,text,text) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.official_v3_guard_resume_v1(text,text),public.official_v3_guard_confirm_v1(text,text,text) TO authenticated;`,
  ].join('\n')
}

const providerFunction = (name: string, path = '') => `CREATE OR REPLACE FUNCTION extensions.${name}()
 RETURNS event_trigger LANGUAGE plpgsql ${path} AS $provider$
BEGIN
 IF false THEN ALTER FUNCTION net.http_get(text) SECURITY DEFINER; END IF;
END $provider$;
`
const providerFixture = `CREATE ROLE fixture_provider_admin NOLOGIN;
CREATE SCHEMA extensions;
${providerFunction('grant_pg_net_access')}${providerFunction('fixture_other_provider')}
ALTER FUNCTION ${TARGET} OWNER TO fixture_provider_admin;
ALTER FUNCTION extensions.fixture_other_provider() OWNER TO fixture_provider_admin;
REVOKE ALL ON FUNCTION ${TARGET} FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ${TARGET} TO postgres;
`
const reviewedChange = providerFunction('grant_pg_net_access', 'SET search_path = pg_catalog, pg_temp')

// Stands in for the natural five-minute audit_v1 run, which only Production can provide.
const syntheticFullProof = `DO $f$
DECLARE t timestamptz:=clock_timestamp(); g bigint; i bigint;
BEGIN
 PERFORM official_v3_guard_private.assert_catalog_v1();
 UPDATE official_v3_guard_private.state_v1 SET generation=generation+1,last_observed=t,last_finished=t,last_started=t,
  last_due=t,last_proof_started=t,valid_until=t+interval '5 minutes 30 seconds' WHERE singleton
  RETURNING generation,incident_generation INTO g,i;
 INSERT INTO official_v3_guard_private.runs_v1(outcome,generation,due_at,started_at,proof_started_at,finished_at,incident_generation)
  VALUES('complete',g,t,t,t,t,i);
END $f$;
`
const latchRefusal = `SELECT official_v3_guard_private.latch_incident_v1(
 date_bin(interval '5 minutes',clock_timestamp(),timestamptz '2000-01-01 00:00:00+00'),'refused');\n`

// SYNTHETIC TEST DATA. No person gave these approvals and they release nothing.
const approvalsFor = (contractDigest: string): Approval[] => {
  const approvedAt = new Date(Date.now() - 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z')
  return [
    { role: 'TECHNICAL_LEAD', scope: 'CONTRACT_REVIEW', contractDigest, packageHead: HEAD, reference: 'https://example.invalid/SYNTHETIC-TEST-DATA/tl', approvedAt },
    { role: 'PRODUCT_OWNER', scope: 'PRODUCTION_INSTALL', contractDigest, packageHead: HEAD, reference: 'https://example.invalid/SYNTHETIC-TEST-DATA/po', approvedAt },
  ]
}
const approve = (value: unknown) => `SET jetnity.bg1_provider_approvals='${JSON.stringify(value)}';\n`

/** Replaces only installation-bound literals: eight historical digests and the V8 assert pin. */
function localiser(cluster: ProofCluster, healthy: string, assertPin: string) {
  const historical = healthy.slice(healthy.indexOf('ARRAY['), healthy.indexOf('];')).match(/[a-f0-9]{40,64}/g) ?? []
  const values = cluster.tuples(`SELECT concat_ws(',',s.provider_digest,r.predecessor_provider_digest,a.predecessor_provider_digest,
   a.definition_digest,o.migration_blob,w.candidate_sha256,encode(sha256(convert_to(t.catalog::text,'UTF8')),'hex'),
   encode(sha256(convert_to(k.catalog::text,'UTF8')),'hex'))
  FROM official_v3_guard_private.status_baseline_v1 s,official_v3_guard_private.rolling_quota_baseline_v1 r,
   official_v3_guard_private.admin_runtime_baseline_v1 a,official_v3_guard_private.saved_offers_baseline_v1 o,
   official_v3_guard_private.weather_quota_baseline_v1 w,official_v3_guard_private.bg1_transient_baseline_v3 t,
   official_v3_guard_private.query_cost_baseline_v1 k;`).split(',')
  const livePin = cluster.tuples(`SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='${ASSERT}'::regprocedure;`)
  assert.deepEqual([historical.length, values.length], [8, 8])
  return (sql: string) => historical.reduce((text, pin, index) => text.replaceAll(pin, values[index]), sql).replaceAll(assertPin, livePin)
}

export function proveProviderContract(cluster: ProofCluster, parent: Readonly<{ fixture: string; install: string }>) {
  cluster.psql([parent.fixture, authFixture, ownActiveSession(), providerFixture, resumeAuthority()].join('\n'))
  cluster.psql(parent.install)
  const healthy = read('unsplash-budget-test-komposition/gesund.sql')
  cluster.psql(`BEGIN;\nSELECT set_config('jetnity.unsplash_test_komposition','nur-test',true);\n${healthy}\nCOMMIT;`)
  const committed = buildPackage()
  const localise = localiser(cluster, healthy, (committed.pins as Record<string, string>)[ASSERT])
  const packageFor = (contract: Contract) => {
    const pkg = buildPackage(contract)
    const files = pkg.files as Record<string, string>
    return {
      digest: pkg.contractDigest,
      unlocalised: files['production-provider-inc109-v11.COMMIT-CANDIDATE.sql'],
      commit: localise(files['production-provider-inc109-v11.COMMIT-CANDIDATE.sql']),
      probe: localise(files['production-provider-inc109-v11.ROLLBACK-PROBE.sql']),
      preflight: () => JSON.parse(cluster.tuples(localise(files['production-read-only-preflight.sql']))),
      readback: () => JSON.parse(cluster.tuples(localise(files['production-post-commit-readback.sql']))),
    }
  }
  const runAssert = `SELECT ${ASSERT};`
  const requireOpen = 'SELECT official_v3_guard_private.require_open_v1();'
  const alarm = () => cluster.tuples(`SELECT public.official_v3_guard_alarm_status_v1()->>'status';`)
  const history = () => cluster.tuples(`SELECT concat_ws('#',
   (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 t),
   (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') FROM official_v3_guard_private.bg1_prod_ch_at_source_v6 t),
   (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY generation) FROM official_v3_guard_private.incidents_v1 t),
   (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY due_at,generation) FROM official_v3_guard_private.runs_v1 t),
   (SELECT to_jsonb(t)::text FROM official_v3_guard_private.state_v1 t),
   (SELECT count(*) FROM official_v3_guard_private.owner_operations_v1));`)
  const providerSource = () => cluster.tuples(`SELECT encode(sha256(convert_to(pg_get_functiondef('${TARGET}'::regprocedure),'UTF8')),'hex')
   ||pg_get_userbyid(proowner)||proacl::text||prosecdef::text||proconfig::text FROM pg_proc WHERE oid='${TARGET}'::regprocedure;`)
  const drifted = (change: string) => expectStop(cluster, `BEGIN;\n${change}\n${runAssert}`, 'P7905', CHANGED)

  // 1. The unchanged catalog stays valid. Every unreviewed drift stays blocked.
  cluster.psql(syntheticFullProof)
  cluster.psql(runAssert + requireOpen)
  assert.equal(alarm(), 'current')
  const jetnityDrift = 'ALTER FUNCTION official_v3_at_production_private.renew_ch_v1() SECURITY DEFINER;'
  const providerDrift = 'ALTER FUNCTION extensions.fixture_other_provider() SET search_path=pg_catalog;'
  for (const change of [jetnityDrift, providerDrift, reviewedChange, 'ALTER FUNCTION auth.uid() SECURITY DEFINER;',
    'CREATE TABLE official_v3_guard_private.fixture_unknown(id integer);']) drifted(change)
  const v9Gate = `BEGIN;\nSELECT set_config('jetnity.unsplash_production_install','kandidat',true);\n${localise(read('unsplash-budget-production-1/guard-anfang.sql'))}`
  cluster.psql(v9Gate + '\nROLLBACK;')
  assert.equal(packageFor(readContract()).preflight().deviating_keys, 0)

  // 2. Synthetic incident: the reviewed provider change arrives, BG1 refuses and latches once.
  cluster.psql(reviewedChange)
  const provider = providerSource()
  expectStop(cluster, runAssert, 'P7905', CHANGED)
  cluster.psql(latchRefusal + latchRefusal)
  assert.equal(cluster.tuples('SELECT incident_generation-resumed_generation FROM official_v3_guard_private.state_v1;'), '1')
  assert.equal(alarm(), 'unavailable')
  expectStop(cluster, requireOpen, 'P7902', 'bg1 integrity unavailable')

  // 3. The read-only preflight finds one key, one element and its class. It accepts nothing.
  const evidence = history()
  const found = packageFor(readContract()).preflight()
  assert.equal(history(), evidence)
  assert.deepEqual([found.deviating_keys, found.expected_keys === found.actual_keys], [1, true])
  assert.deepEqual([found.transport_paths_changed, found.changed_fields], [['native.stored_transport_consumers'], ['definition', 'proconfig']])
  assert.deepEqual(found.deviations.map((item: Record<string, string>) => [item.scope, item.object, item.state, item.class]), [
    ['catalog', null, 'changed', 'UNCLASSIFIED'], ['transport_consumer', TARGET, 'changed', 'PROVIDER_MANAGED']])
  assert.equal(found.deviations[0].key, TRANSPORT_KEY)
  assert.deepEqual([found.v7_present, found.unknown_successors, found.parent_function_drift], [false, [], []])
  assert.deepEqual(found.contract_values.successor.proconfig, ['search_path=pg_catalog, pg_temp'])
  assert.match(found.live_definition, /SET search_path TO 'pg_catalog', 'pg_temp'/)

  assert.deepEqual([found.guard_state.incident_open, found.pinned_definition_text], [true, 'NOT_AVAILABLE_DIGEST_ONLY'])

  // It runs only read-only, as postgres and on the reviewed STABLE body, and writes nothing.
  const surface = manifestFor(committed).readOnlyPreflight
  const preflight = localise((committed.files as Record<string, string>)[surface.file])
  assert.equal(cluster.tuples(`SELECT count(DISTINCT proname),bool_and(provolatile<>'v') FROM pg_proc
   WHERE pronamespace='pg_catalog'::regnamespace AND proname IN (${surface.builtinFunctions.map((name: string) => `'${name}'`).join(',')});`),
  `${surface.builtinFunctions.length}|t`)
  assert.match(cluster.tuples(preflight.replace(/ROLLBACK;\n$/, "SELECT 'xid '||(pg_current_xact_id_if_assigned() IS NULL);\nROLLBACK;\n")), /\nxid true$/)
  const context = 'BG1_PROVIDER_PREFLIGHT_CONTEXT'
  expectStop(cluster, preflight.replace('READ ONLY;', 'READ WRITE;'), 'P7996', context)
  expectStop(cluster, preflight.replace('REPEATABLE READ READ ONLY;', 'READ COMMITTED READ ONLY;'), 'P7996', context)
  expectStop(cluster, 'SET ROLE service_role;\n' + preflight, 'P7996', context)
  const catalogFunction = 'official_v3_guard_private.catalog_status_v1()'
  expectStop(cluster, preflight.replace(surface.projectFunctions[catalogFunction], 'f'.repeat(64)), 'P7996', 'BG1_PROVIDER_PREFLIGHT_CATALOG_FUNCTION')
  cluster.psql(`ALTER FUNCTION ${catalogFunction} VOLATILE;`)
  expectStop(cluster, preflight, 'P7996', 'BG1_PROVIDER_PREFLIGHT_CATALOG_FUNCTION')
  cluster.psql(`ALTER FUNCTION ${catalogFunction} STABLE;`)
  assert.equal(history(), evidence)

  // A contract with open facts is not installable even with approvals.
  const open = packageFor(reopenContract())
  expectStop(cluster, approve(approvalsFor(open.digest)) + open.commit, 'P7996', 'BG1_PROVIDER_CONTRACT_INCOMPLETE')
  // The committed contract is complete. It still needs approvals and fits no catalog but the one it was read from.
  const final = packageFor(readContract())
  expectStop(cluster, final.commit, 'P7996', 'BG1_PROVIDER_APPROVALS_REQUIRED')
  for (const sql of [final.commit, final.probe]) expectStop(cluster, approve(approvalsFor(final.digest)) + sql, 'P7996', 'BG1_PROVIDER_V8_CATALOG_DIGEST_MISMATCH')
  assert.equal(history(), evidence)

  // 4. The same contract, bound to this synthetic catalog instead of Production.
  const complete = (edit: (contract: Contract) => void = () => {}) => {
    const contract = readContract()
    const values = structuredClone(found.contract_values)
    contract.incident.expectedKeys = found.expected_keys
    contract.incident.actualKeys = found.actual_keys
    contract.incident.guardIncidentGeneration = values.guardIncidentGeneration
    contract.unchanged = values.unchanged
    Object.assign(contract.change.predecessor, values.predecessor)
    Object.assign(contract.change.successor, values.successor, { definitionReviewReference: 'https://example.invalid/definition' })
    Object.assign(contract.evidence[0], { originalSha256: 'e'.repeat(64), originalReviewReference: 'https://example.invalid/original' })
    edit(contract)
    return contract
  }
  // Every Production value is known, but nobody has checked the original support answer.
  const unread = packageFor(complete(contract => { contract.evidence[0].originalSha256 = 'REQUIRES_ORIGINAL_REVIEW' }))
  expectStop(cluster, approve(approvalsFor(unread.digest)) + unread.commit, 'P7996', 'BG1_PROVIDER_CONTRACT_INCOMPLETE')
  const reviewed = packageFor(complete())
  const granted = approvalsFor(reviewed.digest)
  const approved = approve(granted) + reviewed.commit

  // Missing or invalid approvals. The provider's support is no approver.
  expectStop(cluster, reviewed.commit, 'P7996', 'BG1_PROVIDER_APPROVALS_REQUIRED')
  for (const value of ['yes', { role: 'PRODUCT_OWNER' }]) {
    expectStop(cluster, (value === 'yes' ? "SET jetnity.bg1_provider_approvals='yes';\n" : approve(value)) + reviewed.commit, 'P7996', 'BG1_PROVIDER_APPROVALS_REQUIRED')
  }
  const [lead, productOwner] = granted
  const invalid: Approval[][] = [
    [], [lead], [productOwner], [lead, lead], [...granted, lead],
    [lead, { ...productOwner, role: 'SUPABASE_SUPPORT' }],
    [lead, { ...productOwner, scope: 'RESUME' }],
    [lead, { ...productOwner, contractDigest: open.digest }],
    [lead, { ...productOwner, packageHead: 'b'.repeat(40) }],
    [lead, { ...productOwner, reference: '' }],
    [lead, { ...productOwner, approvedAt: '2026-12-01T00:00:00Z' }],
    [lead, { ...productOwner, approvedAt: '2099-01-01T00:00:00Z' }],
    [lead, { ...productOwner, approvedAt: '2026-99-99T00:00:00Z' }],
  ]
  for (const value of invalid) expectStop(cluster, approve(value) + reviewed.commit, 'P7996', 'BG1_PROVIDER_APPROVALS_INVALID')

  expectStop(cluster, approve(granted) + reviewed.unlocalised, 'P7996', 'BG1_PROVIDER_V8_PARENT_FUNCTION_DRIFT')

  // A fully approved contract that does not describe the live change exactly is refused.
  const flip = (value: unknown) => (String(value).startsWith('0') ? '1' : '0') + String(value).slice(1)
  const wrong: [(contract: Contract) => void, string][] = [
    [contract => { contract.incident.guardIncidentGeneration = Number(contract.incident.guardIncidentGeneration) + 1 }, 'BG1_PROVIDER_INCIDENT_NOT_HELD'],
    [contract => { contract.change.predecessor.catalogSha256 = flip(contract.change.predecessor.catalogSha256) }, 'BG1_PROVIDER_V8_CATALOG_DIGEST_MISMATCH'],
    [contract => { contract.change.predecessor.elementSha256 = flip(contract.change.predecessor.elementSha256) }, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    [contract => { contract.change.successor.elementSha256 = flip(contract.change.successor.elementSha256) }, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    [contract => { contract.change.successor.definitionSha256 = flip(contract.change.successor.definitionSha256) }, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    [contract => { contract.unchanged.owner = 'postgres' }, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    [contract => { contract.incident.expectedKeys += 1; contract.incident.actualKeys += 1 }, 'BG1_PROVIDER_INCIDENT_EVIDENCE_MISMATCH'],
  ]
  for (const [edit, message] of wrong) {
    const pkg = packageFor(complete(edit))
    expectStop(cluster, approve(approvalsFor(pkg.digest)) + pkg.commit, 'P7996', message)
  }
  assert.equal(packageFor(complete()).digest, reviewed.digest)

  // Any further deviation keeps the whole change blocked, whoever maintains the object.
  for (const [drift, message] of [
    [jetnityDrift, 'BG1_PROVIDER_ADDITIONAL_DRIFT function:'],
    ['CREATE TABLE official_v3_at_production_private.fixture_unknown(id integer);', 'BG1_PROVIDER_ADDITIONAL_DRIFT '],
    ['ALTER TABLE official_v3_guard_private.bg1_prod_ch_at_stage3_v8 NO FORCE ROW LEVEL SECURITY;', 'BG1_PROVIDER_ADDITIONAL_DRIFT '],
    ['DROP POLICY postgres_only ON official_v3_guard_private.bg1_prod_ch_at_stage3_v8;', 'BG1_PROVIDER_ADDITIONAL_DRIFT '],
    ['ALTER FUNCTION auth.uid() SECURITY DEFINER;', 'BG1_PROVIDER_ADDITIONAL_DRIFT function:'],
    [providerDrift, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    ['UPDATE cron.job SET active=false WHERE jobid=6;', 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    [`GRANT EXECUTE ON FUNCTION ${TARGET} TO anon;`, 'BG1_PROVIDER_ADDITIONAL_DRIFT shared:'],
    [`GRANT EXECUTE ON FUNCTION ${TARGET} TO PUBLIC;`, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    [`ALTER FUNCTION ${TARGET} OWNER TO postgres;`, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    [`ALTER FUNCTION ${TARGET} SECURITY DEFINER;`, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    [`ALTER FUNCTION ${TARGET} SET search_path=public;`, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
    [`ALTER FUNCTION ${TARGET} SET statement_timeout='1s';`, 'BG1_PROVIDER_CHANGE_NOT_EXACT'],
  ]) expectStop(cluster, `${approve(granted)}BEGIN;\n${drift}\n${reviewed.commit}`, 'P7996', message)

  // Foreign objects smuggled into the install itself, and foreign successors.
  const delta = 'DO $provider_delta$'
  assert.equal(reviewed.commit.split(delta).length, 2)
  for (const [foreign, kind] of [
    ['CREATE TABLE official_v3_guard_private.fixture_smuggled(id integer);', 'added'],
    [`ALTER FUNCTION ${TARGET} RESET ALL;`, 'changed ' + TRANSPORT_KEY],
  ]) expectStop(cluster, approve(granted) + reviewed.commit.replace(delta, () => foreign + '\n' + delta), 'P7996', 'BG1_PROVIDER_FOREIGN_INSTALL_DELTA ' + kind)
  for (const marker of ['bg1_prod_ch_at_source_rollback_v7', 'bg1_prod_unsplash_budget_v9', 'bg1_prod_ch_at_source_v10', 'bg1_prod_unknown']) {
    expectStop(cluster, `${approve(granted)}BEGIN;\nCREATE TABLE official_v3_guard_private.${marker}(singleton boolean);\n${reviewed.commit}`,
      'P7996', 'BG1_PROVIDER_V8_PARENT_REQUIRED')
  }
  // The prepared successors cannot start while the incident is open.
  const sourceV4 = (buildSourceV4().files as Record<string, string>)['production-source-v4.COMMIT-CANDIDATE.sql']
  expectStop(cluster, sourceV4, 'P7996', 'AT_SOURCE_V4_BG1_NOT_CURRENT')
  expectStop(cluster, v9Gate, 'P7996', 'UNSPLASH_BG1_GUARD_ABWEICHUNG')

  // 5. Clean rollback, then the synthetic commit. Evidence and provider function stay.
  assert.equal(history(), evidence)
  assert.match(cluster.psql(approve(granted) + reviewed.probe), /BG1_PROVIDER_ROLLBACK_PROBE_CLEAN/)
  assert.equal(history(), evidence)
  expectStop(cluster, runAssert, 'P7905', CHANGED)
  cluster.psql(approved)
  assert.deepEqual([history(), providerSource()], [evidence, provider])
  cluster.psql(runAssert)

  // Installed is not resumed: no old proof counts and nothing opens by itself.
  const installed = reviewed.readback()
  assert.deepEqual([installed.contract_digest_match, installed.v8_catalog_digest_match, installed.catalog_equals_live, installed.provider_definition_match], [true, true, true, true])
  assert.deepEqual([installed.fresh_full_proof, installed.owner_resume_required, installed.bg1_alarm, installed.v7_present], [false, true, 'unavailable', false])
  assert.equal(installed.required_generation, installed.current_generation + 1)
  expectStop(cluster, requireOpen, 'P7902', 'bg1 integrity unavailable')
  const forgedResume = 'BEGIN;\nUPDATE official_v3_guard_private.state_v1 SET resumed_generation=incident_generation;\n'
  expectStop(cluster, forgedResume + requireOpen, 'P7902', 'bg1 recovery fresh full proof required')
  assert.equal(cluster.tuples(`${forgedResume}SELECT public.official_v3_guard_alarm_status_v1()->>'status';\nROLLBACK;`), 'unavailable')
  // A raised generation with a proof started before the successor is still old.
  expectStop(cluster, `${forgedResume}UPDATE official_v3_guard_private.state_v1 SET generation=generation+5;
   INSERT INTO official_v3_guard_private.runs_v1 SELECT 'complete',generation,last_due,last_started,last_proof_started,last_finished,incident_generation
    FROM official_v3_guard_private.state_v1;\n${requireOpen}`, 'P7902', 'bg1 recovery fresh full proof required')

  // 6. Protected resume: Owner, AAL2, exact selection and a new full proof.
  const claims = (aal = 'aal2') => `SET request.jwt.claims='${JSON.stringify({
    sub: OWNER, session_id: SESSION, role: 'authenticated', aal, exp: Math.floor(Date.now() / 1000) + 3_600,
  })}';\nSET ROLE authenticated;\n`
  const selection = () => cluster.tuples(`SELECT encode(sha256(convert_to(official_v3_guard_private.incident_snapshot_v1()::text,'UTF8')),'hex');`)
  const operation = `op3_${'d'.repeat(32)}`
  const resume = (pin = selection()) => `SELECT public.official_v3_guard_resume_v1('${operation}','${pin}')->>'result';`
  const needsProof = 'bg1 fresh post-incident proof required'
  expectStop(cluster, claims() + resume(), 'P7906', needsProof)
  cluster.psql(syntheticFullProof)
  const proven = reviewed.readback()
  assert.deepEqual([proven.fresh_full_proof, proven.owner_resume_required, proven.bg1_alarm], [true, true, 'unavailable'])
  expectStop(cluster, requireOpen, 'P7902', 'bg1 integrity unavailable')
  const denied = 'official truth authority unavailable'
  expectStop(cluster, 'SET ROLE anon;\n' + resume(), '42501', 'permission denied for function')
  expectStop(cluster, 'SET ROLE service_role;\n' + resume(), '42501', 'permission denied for function')
  expectStop(cluster, 'SET ROLE authenticated;\n' + resume(), '42501', denied)
  expectStop(cluster, claims('aal1') + resume(), '42501', denied)
  expectStop(cluster, `BEGIN;\nUPDATE public.profiles SET role='admin';\n` + claims() + resume(), '42501', denied)
  expectStop(cluster, claims() + resume('f'.repeat(64)), 'P7906', needsProof)
  expectStop(cluster, `BEGIN;\n${providerDrift}\n` + claims() + resume(), 'P7905', CHANGED)
  assert.equal(cluster.tuples('SELECT count(*) FROM official_v3_guard_private.owner_operations_v1;'), '0')
  assert.equal(cluster.tuples(claims() + resume()), 'resumed')
  cluster.psql(requireOpen)
  assert.equal(alarm(), 'current')
  assert.equal(cluster.tuples(`SELECT string_agg(reason,',') FROM official_v3_guard_private.incidents_v1;`), 'refused')

  // 7. The successor is as strict as V8: the old state, a next provider update
  // and any Jetnity drift are blocked again. A new change needs a new contract.
  for (const change of [jetnityDrift, providerDrift, providerFunction('grant_pg_net_access'),
    `ALTER FUNCTION ${TARGET} SECURITY DEFINER;`, `GRANT EXECUTE ON FUNCTION ${TARGET} TO anon;`,
    'ALTER FUNCTION auth.uid() SECURITY DEFINER;', `ALTER TABLE ${SUCCESSOR} NO FORCE ROW LEVEL SECURITY;`,
    'CREATE TABLE official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7(singleton boolean);',
    `ALTER TABLE ${SUCCESSOR} DISABLE TRIGGER immutable_rows;\nUPDATE ${SUCCESSOR} SET contract_text=contract_text||' ';\nALTER TABLE ${SUCCESSOR} ENABLE TRIGGER immutable_rows;`,
  ]) drifted(change)
  expectStop(cluster, approved, 'P7996', 'BG1_PROVIDER_V8_PARENT_REQUIRED')
  expectStop(cluster, sourceV4, 'P7996', 'AT_SOURCE_V4_V8_PARENT_REQUIRED')
  expectStop(cluster, v9Gate, 'P7996', 'UNSPLASH_BG1_GUARD_ABWEICHUNG')
  for (const role of ['anon', 'authenticated', 'service_role']) {
    expectStop(cluster, `SET ROLE ${role};\nSELECT * FROM ${SUCCESSOR};`, '42501', 'permission denied for schema')
  }
  for (const statement of [`DELETE FROM ${SUCCESSOR};`, `TRUNCATE ${SUCCESSOR};`]) expectStop(cluster, statement, 'P7999', 'fixture immutable')
  cluster.psql(runAssert + requireOpen)
  assert.equal(alarm(), 'current')
}
