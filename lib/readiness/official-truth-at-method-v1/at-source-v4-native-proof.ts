// Synthetic PostgreSQL 17 proof for the UNAPPLIED Austria source V4 package.
// Test support only: runs inside the owned local cluster of at-stage3-native.test.ts.
// Not the Production catalog, not the real December bytes, no Owner receipt.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DECEMBER_PINS, SEMANTIC_SCOPE, buildPackage, sourceDigest, v8Pins } from '../../../scripts/db/official-truth-at-source-v4/assemble.mjs'

export type ProofCluster = Readonly<{ psql(sql: string): string; tuples(sql: string): string }>
type Stage3Parent = Readonly<{ fixture: string; install: string }>

const read = (path: string) => readFileSync(new URL('../../../scripts/db/' + path, import.meta.url), 'utf8')
const files = buildPackage().files as Record<string, string>
const ASSERT = 'official_v3_guard_private.assert_catalog_v1()'
export const OWNER = '11111111-1111-4111-8111-111111111111'
export const SESSION = '22222222-2222-4222-8222-222222222222'
const operation = (letter: string) => `atsrc4_${letter.repeat(32)}`
const go = (letter: string) => `atrenew4_${letter.repeat(32)}`

export const authFixture = `CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY,deleted_at timestamptz,is_anonymous boolean NOT NULL DEFAULT false,banned_until timestamptz);
CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL,aal text,not_after timestamptz);
CREATE TABLE public.profiles(user_id uuid PRIMARY KEY,role text NOT NULL,status text NOT NULL);
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $f$
 SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $f$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $f$ SELECT (auth.jwt()->>'sub')::uuid $f$;
INSERT INTO auth.users(id) VALUES('${OWNER}');
INSERT INTO auth.sessions(id,user_id,aal) VALUES('${SESSION}','${OWNER}','aal2');
INSERT INTO public.profiles VALUES('${OWNER}','owner','active');
`

export function ownActiveSession() {
  const source = read('official-truth-v3-private-owner-guards-1/install-candidate.sql')
  const start = source.indexOf('create function jetnity_ot_auth.own_active_session_v1()')
  const end = source.indexOf('end $$;', start)
  assert.ok(start >= 0 && end > start)
  return source.slice(start, end + 'end $$;'.length)
}

const decemberFixture = `CREATE FUNCTION public.fixture_december_v4(p_source text) RETURNS bytea LANGUAGE sql AS $f$
 SELECT CASE WHEN source_id='bmeia-bern-how-to-apply'
  THEN convert_to(replace(convert_from(raw_body,'UTF8'),'Synthetic rule','Synthetic December rule'),'UTF8')
  ELSE raw_body||convert_to(' December','UTF8') END
 FROM official_v3_at_production_private.ch_source_originals_v3 WHERE source_id=p_source $f$;
CREATE FUNCTION public.fixture_seed_december_v4(p_batch bigint,p_drift text DEFAULT NULL,p_assets boolean DEFAULT false,
 p_age interval DEFAULT '1 minute',p_collect interval DEFAULT '1 second')
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog AS $f$
DECLARE id text; b bytea; h text; i integer:=0; t timestamptz:=clock_timestamp()-p_age;
BEGIN
 INSERT INTO official_v3_at_production_private.watch_batches_v1 VALUES(p_batch,t);
 FOR id IN SELECT source_id FROM official_v3_at_production_private.ch_source_originals_v3 ORDER BY source_id LOOP
  i:=i+1; b:=public.fixture_december_v4(id);
  IF id=p_drift THEN b:=b||convert_to(' Semantic change','UTF8'); END IF;
  IF p_assets AND id='bmeia-bern-how-to-apply' THEN
   b:=convert_to(replace(convert_from(b,'UTF8'),'1794830959','1799999999'),'UTF8'); END IF;
  h:=encode(sha256(b),'hex');
  INSERT INTO official_v3_at_production_private.watch_requests_v1 VALUES(p_batch,id,p_batch*10+i,t);
  INSERT INTO official_v3_at_production_private.watch_observations_v1 VALUES(p_batch,id,200,'changed',h,octet_length(b),t+p_collect);
  INSERT INTO official_v3_at_production_private.ch_source_http_bodies_v3(source_id,raw_body) VALUES(id,b) ON CONFLICT DO NOTHING;
  INSERT INTO official_v3_at_production_private.ch_source_http_receipts_v3 VALUES(p_batch,id,p_batch*10+i,h,octet_length(b),t+p_collect,'changed');
 END LOOP;
END $f$;
`

// Stands in for the natural five-minute run, which only Production can provide.
const syntheticFullProof = `DO $f$
DECLARE t timestamptz:=clock_timestamp(); g bigint;
BEGIN
 UPDATE official_v3_guard_private.state_v1 SET generation=generation+1,last_observed=t,last_finished=t,last_started=t,
  last_due=t,last_proof_started=t,valid_until=t+interval '5 minutes 30 seconds' WHERE singleton RETURNING generation INTO g;
 INSERT INTO official_v3_guard_private.runs_v1 VALUES('complete',g,t,t,t,t);
END $f$;
`
const bg1Expired = `UPDATE official_v3_guard_private.state_v1 SET valid_until=clock_timestamp()-interval '1 second' WHERE singleton;\n`

export function expectStop(cluster: ProofCluster, sql: string, sqlstate: string, message: string) {
  let stderr: string | null = null
  try {
    cluster.psql('\\set VERBOSITY verbose\n' + sql)
  } catch (error) {
    stderr = error && typeof error === 'object' && 'stderr' in error ? String(error.stderr) : ''
  }
  assert.notEqual(stderr, null, 'script completed instead of ' + message)
  const primary = stderr?.split('\n').find(line => line.startsWith('ERROR:')) ?? 'no ERROR line'
  assert.ok(primary.startsWith(`ERROR:  ${sqlstate}: ${message}`), `wanted ${sqlstate} ${message}\n${primary}`)
}

/** Replaces only installation-bound literals: eight historical digests, the assert pin and the December bytes. */
function localisePackage(cluster: ProofCluster, healthy: string) {
  const historical = healthy.slice(healthy.indexOf('ARRAY['), healthy.indexOf('];')).match(/[a-f0-9]{40,64}/g) ?? []
  assert.equal(historical.length, 8)
  const values = cluster.tuples(`SELECT concat_ws(',',s.provider_digest,r.predecessor_provider_digest,a.predecessor_provider_digest,
   a.definition_digest,o.migration_blob,w.candidate_sha256,encode(sha256(convert_to(t.catalog::text,'UTF8')),'hex'),
   encode(sha256(convert_to(k.catalog::text,'UTF8')),'hex'))
  FROM official_v3_guard_private.status_baseline_v1 s,official_v3_guard_private.rolling_quota_baseline_v1 r,
   official_v3_guard_private.admin_runtime_baseline_v1 a,official_v3_guard_private.saved_offers_baseline_v1 o,
   official_v3_guard_private.weather_quota_baseline_v1 w,official_v3_guard_private.bg1_transient_baseline_v3 t,
   official_v3_guard_private.query_cost_baseline_v1 k;`).split(',')
  assert.equal(values.length, 8)
  const assertPin = cluster.tuples(`SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='${ASSERT}'::regprocedure;`)
  const synthetic = DECEMBER_PINS.map(([id]) => {
    const [sha, bytes] = cluster.tuples(`SELECT encode(sha256(b),'hex')||','||octet_length(b) FROM public.fixture_december_v4('${id}') AS b;`).split(',')
    return [id, sha, Number(bytes)] as [string, string, number]
  })
  return {
    digest: sourceDigest(synthetic),
    localise(sql: string) {
      let text = sql
      historical.forEach((pin, index) => { text = text.replaceAll(pin, values[index]) })
      text = text.replaceAll((v8Pins() as Record<string, string>)[ASSERT], assertPin)
      DECEMBER_PINS.forEach(([id, sha, bytes], index) => {
        text = text.replaceAll(`('${id}','${sha}',${bytes})`, `('${id}','${synthetic[index][1]}',${synthetic[index][2]})`)
      })
      text = text.replaceAll(sourceDigest(), sourceDigest(synthetic))
      for (const [, sha] of DECEMBER_PINS) assert.equal(text.includes(sha), false)
      return text
    },
  }
}

export function proveSourceV4(cluster: ProofCluster, parent: Stage3Parent) {
  cluster.psql([parent.fixture, authFixture, ownActiveSession(), decemberFixture].join('\n'))
  cluster.psql(parent.install)
  const healthy = read('unsplash-budget-test-komposition/gesund.sql')
  cluster.psql(`BEGIN;\nSELECT set_config('jetnity.unsplash_test_komposition','nur-test',true);\n${healthy}\nCOMMIT;`)

  const { digest, localise } = localisePackage(cluster, healthy)
  const commit = localise(files['production-source-v4.COMMIT-CANDIDATE.sql'])
  const expected = `SELECT set_config('jetnity.at_source_v4_expected_v8_catalog_digest',
   (SELECT encode(sha256(convert_to(catalog::text,'UTF8')),'hex')
    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton),false);\n`
  const preflight = () => JSON.parse(cluster.tuples(localise(files['production-read-only-preflight.sql'])))
  const history = () => cluster.tuples(`SELECT concat_ws('#',
   (SELECT string_agg(t::text,'|' ORDER BY source_id) FROM official_v3_at_production_private.ch_source_qualifications_v3 t),
   (SELECT string_agg(t::text,'|' ORDER BY operation_id) FROM official_v3_at_production_private.ch_source_owner_decisions_v3 t),
   (SELECT count(*) FROM official_v3_at_production_private.ch_visa_facts_v3),
   (SELECT count(*) FROM official_v3_at_production_private.ch_visa_publication_v3),
   (SELECT encode(sha256(convert_to(t::text,'UTF8')),'hex') FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 t));`)

  // Every wrong parent stops the install before the first object exists.
  expectStop(cluster, expected + commit, 'P7996', 'AT_SOURCE_V4_BG1_NOT_CURRENT')
  cluster.psql(syntheticFullProof)
  expectStop(cluster, commit, 'P7996', 'AT_SOURCE_V4_V8_CATALOG_DIGEST_REQUIRES_FRESH_READBACK')
  expectStop(cluster, expected + files['production-source-v4.COMMIT-CANDIDATE.sql'], 'P7996', 'AT_SOURCE_V4_V8_PARENT_FUNCTION_DRIFT')
  for (const marker of ['bg1_prod_ch_at_source_rollback_v7', 'bg1_prod_unsplash_budget_v9', 'bg1_prod_unknown_v11']) {
    expectStop(cluster, `${expected}BEGIN;\nCREATE TABLE official_v3_guard_private.${marker}(singleton boolean);\n${commit}`,
      'P7996', 'AT_SOURCE_V4_V8_PARENT_REQUIRED')
  }
  expectStop(cluster, `${expected}BEGIN;\nINSERT INTO official_v3_at_production_private.ch_stage3_renewal_hold_v1(reason) VALUES('append_only_withdrawal');\n${commit}`,
    'P7996', 'AT_SOURCE_V4_V3_LANE_NOT_IDLE')
  assert.equal(preflight().december_originals['bmi-general-entry'].archived, false)
  expectStop(cluster, expected + commit, 'P7996', 'AT_V4_DECEMBER_ORIGINALS_NOT_ARCHIVED')

  cluster.psql('SELECT public.fixture_seed_december_v4(700);')
  const delta = 'DO $v4_delta$'
  assert.equal(commit.split(delta).length, 2)
  for (const [foreign, kind] of [
    ['CREATE TABLE official_v3_at_production_private.foreign_v4_probe(id int);', 'added'],
    ['GRANT EXECUTE ON FUNCTION official_v3_at_production_private.renew_ch_v1() TO anon;', 'added'],
    ['ALTER TABLE official_v3_at_production_private.ch_visa_facts_v3 NO FORCE ROW LEVEL SECURITY;', 'changed'],
    ['DROP POLICY postgres_only ON official_v3_at_production_private.ch_visa_facts_v3;', 'removed'],
  ]) {
    expectStop(cluster, expected + commit.replace(delta, () => foreign + '\n' + delta), 'P7996', 'AT_SOURCE_V4_FOREIGN_CATALOG_DRIFT ' + kind)
  }
  const ready = preflight()
  assert.equal(ready.bg1_alarm, 'current')
  assert.equal(ready.v8_catalog_equals_live, true)
  assert.deepEqual([ready.v7_present, ready.v9_unsplash_present, ready.v10_present], [false, false, false])
  assert.deepEqual([ready.unknown_successors, ready.parent_function_drift], [[], []])
  assert.deepEqual([ready.method_head.revision, ready.method_head.epoch, ready.method_head.status], [2, 2, 'approved'])
  for (const [id] of DECEMBER_PINS) {
    assert.equal(ready.december_originals[id].archived && ready.december_originals[id].bytes_match, true)
    assert.equal(ready.latest_batch.sources[id].december_exact, true)
  }

  // Clean rollback, then the synthetic commit. History and V8 stay identical.
  const before = history()
  assert.match(cluster.psql(expected + localise(files['production-source-v4.ROLLBACK-PROBE.sql'])), /AT_SOURCE_V4_ROLLBACK_PROBE_CLEAN/)
  cluster.psql('SELECT official_v3_guard_private.assert_catalog_v1();')
  assert.equal(history(), before)
  cluster.psql(expected + commit)
  assert.equal(history(), before)
  cluster.psql('SELECT official_v3_guard_private.assert_catalog_v1();')
  expectStop(cluster, 'SELECT official_v3_guard_private.require_open_v1();', 'P7902', 'bg1 recovery fresh full proof required')
  const installed = JSON.parse(cluster.tuples(localise(files['production-post-commit-readback.sql'])))
  assert.deepEqual([installed.source_digest_match, installed.v10_catalog_equals_live, installed.bg1_alarm], [true, true, 'unavailable'])
  assert.deepEqual([installed.qualifications_v4, installed.owner_decisions_v4, installed.renewal_go_v4, installed.facts_v4, installed.publication_v4], [3, 0, 0, 0, 0])
  expectStop(cluster, expected + commit, 'P7996', 'AT_SOURCE_V4_V8_PARENT_REQUIRED')

  // Owner + AAL2, exact Rev. 3 head and epoch, exact pins, current BG1.
  const claims = (aal = 'aal2') => `SET request.jwt.claims='${JSON.stringify({
    sub: OWNER, session_id: SESSION, role: 'authenticated', aal, exp: Math.floor(Date.now() / 1000) + 3_600,
  })}';\nSET ROLE authenticated;\n`
  const approve = (letter: string, epoch = 7, pin = digest) =>
    `SELECT public.official_v3_at_ch_source_approve_v4('${operation(letter)}','${pin}',${epoch})->>'status';`
  const denied = 'official truth authority unavailable'
  expectStop(cluster, claims() + approve('a'), 'P7902', 'bg1 recovery fresh full proof required')
  cluster.psql(syntheticFullProof)
  expectStop(cluster, claims() + approve('a'), '42501', 'AT_V4_OWNER_SOURCE_METHOD_REFUSED')
  expectStop(cluster, claims() + approve('a', 2), '42501', 'AT_V4_OWNER_SOURCE_METHOD_REFUSED')
  cluster.psql(`UPDATE official_v3_method_private.heads_v1 SET revision=3,epoch=7,
   method_digest='714040d9d3d212af5be98b0a291a685bba9c9d6a402a66d02961dd56e720c6b0',
   package_digest='608a63e7f6969d943aa7f76ef5ed1c23364f95e991d5dbe57c559720be9043da';`)
  expectStop(cluster, 'SET ROLE anon;\n' + approve('a'), '42501', 'permission denied for function')
  expectStop(cluster, 'SET ROLE authenticated;\n' + approve('a'), '42501', 'AT_V4_OWNER_SOURCE_REQUEST_REFUSED')
  expectStop(cluster, claims('aal1') + approve('a'), '42501', denied)
  expectStop(cluster, `BEGIN;\nUPDATE public.profiles SET role='admin';\n` + claims() + approve('a'), '42501', denied)
  expectStop(cluster, `BEGIN;\nUPDATE auth.sessions SET aal='aal1';\n` + claims() + approve('a'), '42501', denied)
  expectStop(cluster, claims() + approve('a', 7, 'f'.repeat(64)), '42501', 'AT_V4_OWNER_SOURCE_REQUEST_REFUSED')
  expectStop(cluster, claims() + approve('a', 8), '42501', 'AT_V4_OWNER_SOURCE_METHOD_REFUSED')
  expectStop(cluster, `BEGIN;\n${bg1Expired}` + claims() + approve('a'), 'P7902', 'bg1 integrity unavailable')
  for (const [id] of DECEMBER_PINS) {
    expectStop(cluster, `BEGIN;\nSELECT public.fixture_seed_december_v4(701,'${id}');\n` + claims() + approve('a'), '42501', 'AT_V4_OWNER_SOURCE_CHANGED')
  }
  expectStop(cluster, `BEGIN;\nSELECT official_v3_at_production_private.fixture_seed(701,clock_timestamp()-interval '1 minute');\n` + claims() + approve('a'),
    '42501', 'AT_V4_OWNER_SOURCE_CHANGED')
  assert.match(cluster.psql(`BEGIN;\nSELECT public.fixture_seed_december_v4(701,NULL,true);\n${claims()}${approve('a')}\nROLLBACK;`), /recorded/)
  assert.equal(cluster.tuples('SELECT count(*) FROM official_v3_at_production_private.ch_source_owner_decisions_v4;'), '0')
  assert.equal(cluster.tuples(claims() + approve('a')), 'recorded')
  assert.equal(cluster.tuples(claims() + approve('a')), 'recorded')
  expectStop(cluster, claims() + approve('b'), '23505', 'AT_V4_OWNER_DECISION_ALREADY_RECORDED')
  const confirm = (letter: string) => cluster.tuples(`${claims()}SELECT public.official_v3_at_ch_source_confirm_v4('${operation(letter)}','${digest}')->>'status';`)
  assert.deepEqual([confirm('a'), confirm('b')], ['confirmed', 'absent'])

  // Facts need their own Go. A private fact is still no public answer.
  const authorise = (letter: string, batch: number, predecessor: number) => `INSERT INTO official_v3_at_production_private.ch_renewal_go_v4
   VALUES('${go(letter)}','${operation('a')}',${batch},${predecessor},official_v3_at_production_private.fixture_digest(${batch}),7,
    clock_timestamp(),clock_timestamp()+interval '5 minutes');\n`
  const renew = (letter: string) => `SELECT official_v3_at_production_private.renew_ch_v4('${go(letter)}');`
  const privateStatus = `SELECT official_v3_at_production_private.read_ch_v4('CH')->>'status';`
  const publicStatus = (passport: string) => `SELECT public.jetnity_source_bound_at_visa_v1(${passport})->>'status';`
  const rolledBack = (setup: string, query: string) => cluster.tuples(`BEGIN;\n${setup}${query}\nROLLBACK;`)
  assert.equal(cluster.tuples(renew('a')), '0')
  cluster.psql(authorise('a', 700, 82))
  assert.equal(rolledBack(bg1Expired, renew('a')), '0')
  assert.equal(cluster.tuples(renew('a')), '1')
  assert.equal(cluster.tuples(renew('a')), '0')
  assert.equal(cluster.tuples('SELECT version_id FROM official_v3_at_production_private.ch_visa_facts_v4;'), '83')
  assert.equal(cluster.tuples(privateStatus), 'accepted')
  assert.equal(cluster.tuples(`SET ROLE anon;\n${publicStatus("'CH'")}`), 'unavailable')

  const release = `INSERT INTO official_v3_at_production_private.ch_visa_publication_v4(decision,source_operation_id,approved_fact_version)
   VALUES('release','${operation('a')}',83);\n`
  assert.equal(rolledBack(release, publicStatus("'CH'")), 'accepted')
  for (const passport of ["'DE'", "'FR'", "'ES'", "'IT'", "'IN'", "'ch'", "'CH,DE'", 'NULL']) {
    assert.equal(rolledBack(release, publicStatus(passport)), 'unavailable', passport)
  }
  const rev2 = `UPDATE official_v3_method_private.heads_v1 SET revision=2,epoch=8,
   method_digest='fe161a865c50d26be4a41c1b122fcd14efb3b39bc9100fd66b13304dfca07a4e',
   package_digest='6584d20adcc08e94edc4a74cad6c780b6db9c7ce89fff8e89afb0d23380e27a0';\n`
  for (const broken of [
    bg1Expired, rev2,
    'UPDATE official_v3_method_private.heads_v1 SET epoch=8;\n',
    `UPDATE official_v3_method_private.heads_v1 SET status='revoked';\n`,
    `SELECT public.fixture_seed_december_v4(701,'bmi-general-entry');\n`,
    'CREATE TABLE official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7(singleton boolean);\n',
  ]) assert.equal(rolledBack(release + broken, publicStatus("'CH'")).split('\n').at(-1), 'unavailable', broken)

  // A semantic change after the decision is not erased by a later clean batch.
  assert.equal(rolledBack(`SELECT public.fixture_seed_december_v4(701);\nSELECT public.fixture_seed_december_v4(702);\n` + authorise('b', 702, 83), renew('b')).split('\n').at(-1), '1')
  assert.equal(rolledBack(`SELECT public.fixture_seed_december_v4(701,'bmi-general-entry');\nSELECT public.fixture_seed_december_v4(702);\n` + authorise('b', 702, 83), renew('b')).split('\n').at(-1), '0')

  // ATV4-F1: 3600 seconds from the request, for decision, renewal, fact and answer.
  const fresh = (age: string) => cluster.tuples(`SELECT official_v3_at_production_private.source_fresh_ch_v4(t,t+interval '${age}')
   FROM (VALUES('2026-12-23T12:00:00Z'::timestamptz)) AS v(t);`)
  assert.deepEqual(['0 seconds', '3599.999999 seconds', '3600 seconds', '3600.000001 seconds', '70 minutes', '-0.000001 seconds'].map(fresh),
    ['t', 't', 'f', 'f', 'f', 'f'])
  assert.equal(cluster.tuples('SELECT official_v3_at_production_private.source_fresh_ch_v4(NULL,clock_timestamp());'), 'f')
  assert.equal(cluster.tuples(`SELECT expires_at=source_checked_at+interval '3600 seconds' AND source_checked_at=(SELECT min(requested_at)
    FROM official_v3_at_production_private.watch_requests_v1 WHERE batch_id=source_batch_id) FROM official_v3_at_production_private.ch_visa_facts_v4;`), 't')
  const aged = (age: string, collect = '1 second') => `SELECT public.fixture_seed_december_v4(702,NULL,false,'${age}','${collect}');\n`
  const approveAged = (age: string, collect?: string) => `BEGIN;\nUPDATE official_v3_method_private.heads_v1 SET epoch=9;\n${aged(age, collect)}${claims()}${approve('c', 9)}`
  const renewAged = (age: string, collect?: string) => rolledBack(aged(age, collect) + authorise('b', 702, 83), renew('b')).split('\n').at(-1)
  assert.match(cluster.psql(approveAged('3570 seconds') + '\nROLLBACK;'), /recorded/)
  assert.equal(renewAged('3570 seconds'), '1')
  // A late collection is allowed, but it cannot make an old request fresh again.
  assert.equal(renewAged('3570 seconds', '6 minutes'), '1')
  for (const [age, collect] of [['3600 seconds', '1 second'], ['3601 seconds', '6 minutes'], ['65 minutes', '1 second'], ['65 minutes', '6 minutes']]) {
    expectStop(cluster, approveAged(age, collect), '42501', 'AT_V4_OWNER_SOURCE_CHANGED')
    assert.equal(renewAged(age, collect), '0', age)
  }
  const factAt = (expiry: string) => `BEGIN;\nINSERT INTO official_v3_at_production_private.ch_visa_facts_v4(version_id,authorization_id,source_operation_id,
    source_batch_id,source_digest,method_epoch,source_checked_at,verified_at,expires_at)
   SELECT 84,'${go('b')}',source_operation_id,702,source_digest,7,source_checked_at,source_checked_at+interval '10 minutes',source_checked_at+interval '${expiry}'
   FROM official_v3_at_production_private.ch_visa_facts_v4;`
  for (const expiry of ['3599.999999 seconds', '3600 seconds']) {
    assert.equal(rolledBack(aged('1 minute') + authorise('b', 702, 83), factAt(expiry).replace('BEGIN;\n', '') + '\nSELECT count(*) FROM official_v3_at_production_private.ch_visa_facts_v4;').split('\n').at(-1), '2', expiry)
  }
  expectStop(cluster, factAt('3600.000001 seconds'), '23514', 'new row for relation "ch_visa_facts_v4" violates check constraint')
  // The same published answer closes by itself when the source reaches the limit.
  assert.deepEqual(rolledBack(aged('3592 seconds') + authorise('b', 702, 83) + release, `${renew('b')}
   ${publicStatus("'CH'")}
   DO $f$ BEGIN PERFORM pg_sleep(8.1); END $f$;
   ${publicStatus("'CH'")}`).split('\n').slice(-3), ['1', 'accepted', 'unavailable'])

  // ATV4-F2: the full scope is stored with the decision and the fact, and named in the answer.
  assert.equal(cluster.tuples(`SELECT string_agg(DISTINCT semantic_scope,',') FROM (SELECT semantic_scope FROM official_v3_at_production_private.ch_source_qualifications_v4
   UNION ALL SELECT semantic_scope FROM official_v3_at_production_private.ch_source_owner_decisions_v4
   UNION ALL SELECT semantic_scope FROM official_v3_at_production_private.ch_visa_facts_v4) AS scopes;`), SEMANTIC_SCOPE)
  assert.equal(cluster.tuples(`SELECT official_v3_at_production_private.read_ch_v4('CH')->>'semanticScope';`), SEMANTIC_SCOPE)

  // The old V3 lane cannot answer from a revision 3 head, and private rows stay private and immutable.
  assert.equal(cluster.tuples(`SELECT official_v3_at_production_private.read_ch_v3('CH')->>'status';`), 'unavailable')
  for (const role of ['anon', 'authenticated', 'service_role']) {
    expectStop(cluster, `SET ROLE ${role};\nSELECT * FROM official_v3_at_production_private.ch_visa_facts_v4;`, '42501', 'permission denied for schema')
  }
  for (const table of ['ch_source_qualifications_v4', 'ch_source_owner_decisions_v4', 'ch_visa_facts_v4']) {
    expectStop(cluster, `DELETE FROM official_v3_at_production_private.${table};`, 'P7999', 'fixture immutable')
  }
  cluster.psql('SELECT official_v3_guard_private.assert_catalog_v1();')

  // Withdrawal is an append-only hold for both lanes.
  const marker = `SET jetnity.at_source_v4_withdrawal='production:qscbgcdmivbbnzrcyegn:AT-SOURCE-V4-WITHDRAWAL';\n`
  expectStop(cluster, files['production-source-v4.WITHDRAWAL.sql'], 'P7997', 'AT_SOURCE_V4_WITHDRAWAL_PREDECESSOR_STOP')
  assert.match(cluster.psql(marker + files['production-source-v4.WITHDRAWAL-REHEARSAL.sql']), /AT_SOURCE_V4_WITHDRAWAL_REHEARSAL_ROLLED_BACK/)
  assert.equal(cluster.tuples(privateStatus), 'accepted')
  cluster.psql(release)
  assert.equal(cluster.tuples(publicStatus("'CH'")), 'accepted')
  cluster.psql(marker + files['production-source-v4.WITHDRAWAL.sql'])
  assert.deepEqual([cluster.tuples(publicStatus("'CH'")), cluster.tuples(privateStatus)], ['unavailable', 'unavailable'])
  assert.equal(cluster.tuples('SELECT count(*) FROM official_v3_at_production_private.ch_visa_facts_v4;'), '1')
  cluster.psql('SELECT official_v3_guard_private.assert_catalog_v1();')
}
