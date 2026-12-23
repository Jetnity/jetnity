// Builds the CANDIDATE / UNAPPLIED Austria source V4 package on top of the
// installed Stage 3 (V8) state. Does not connect to a database, does not read
// Production and does not invent a Production digest, head or epoch.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { OWNER_PIN, V6_FUNCTION_PINS, guardExtension, v6Pins } from '../official-truth-at-stage3/assemble.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const local = name => readFileSync(join(here, name), 'utf8')
const v6Path = join(here, '../official-truth-at-source-v3/production-bg1-v6.suffix.sql')
const bmeiaPath = join(here, '../official-truth-at-source-v3/bmeia-theme-assets-v3.function.sql')
const wrapperPath = join(here, '../official-truth-at-stage2/public-wrapper.CANDIDATE.sql')

/** @type {ReadonlyArray<readonly [id: string, sha256: string, bytes: number]>} */
export const DECEMBER_PINS = Object.freeze([
  ['bmeia-bern-how-to-apply', '3393b2e24e41e1090324982ec42db99bc137c03f7f6fabd918abb9a72fda77b3', 172428],
  ['bmi-general-entry', '6d47d0c66def2a636b6fb6d3f07011476364a667068770b047426134386a4eb8', 91655],
  ['bmi-visa-nationality-matrix', '987dcc9513a7cac0d59a6f1a6f8738fafd81e334cc152b2a2b5b782f17084fbb', 499104],
])
export const METHOD_DIGEST = '714040d9d3d212af5be98b0a291a685bba9c9d6a402a66d02961dd56e720c6b0'
export const PACKAGE_DIGEST = '608a63e7f6969d943aa7f76ef5ed1c23364f95e991d5dbe57c559720be9043da'

/** operatingProposal.primaryMaxAgeSeconds of the revision 3 method. */
export const PRIMARY_MAX_AGE_SECONDS = 3600
/** Full approved preparation scope, stored with every decision and fact. */
export const SEMANTIC_SCOPE = 'CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY'

const sha256 = text => createHash('sha256').update(text).digest('hex')

/** Same formula as the V6 and V8 source digest: ordered by source id. */
export function sourceDigest(pins = DECEMBER_PINS) {
  return sha256([...pins].sort(([a], [b]) => (a < b ? -1 : 1)).map(pin => pin.join(':')).join('|'))
}

function replaceOnce(text, from, to, label) {
  if (text.split(from).length !== 2) throw new Error('Expected exactly one splice: ' + label)
  return text.replace(from, () => to)
}

function statement(sql, signature) {
  const start = sql.indexOf('CREATE OR REPLACE FUNCTION ' + signature)
  const open = sql.indexOf('AS $function$', start)
  const close = sql.indexOf('$function$', open + 'AS $function$'.length)
  if (start < 0 || open < 0 || close < 0) throw new Error('Missing function ' + signature)
  return {
    text: sql.slice(start, sql.indexOf(';', close) + 1),
    body: sql.slice(open + 'AS $function$'.length, close),
  }
}

function taggedBody(sql, tag) {
  const open = sql.indexOf(`AS $${tag}$`)
  const start = open + `AS $${tag}$`.length
  const close = sql.indexOf(`$${tag}$`, start)
  if (open < 0 || close < 0) throw new Error('Missing body ' + tag)
  return sql.slice(start, close)
}

const [CATALOG, ASSERT, REQUIRE, ALARM] = V6_FUNCTION_PINS.map(([signature]) => signature)

/** Exact bodies of the V8 state this package may be installed on. */
export function v8Pins() {
  const guard = guardExtension()
  return {
    [CATALOG]: v6Pins()[CATALOG],
    [ASSERT]: sha256(statement(guard, ASSERT).body),
    [REQUIRE]: sha256(statement(guard, REQUIRE).body),
    [ALARM]: sha256(statement(guard, ALARM).body),
    'jetnity_ot_auth.require_current_owner_session_v1()': OWNER_PIN,
    'official_v3_at_production_private.bmeia_theme_assets_v3(text,text)': sha256(taggedBody(readFileSync(bmeiaPath, 'utf8'), 'assets')),
    'public.jetnity_source_bound_at_visa_v1(text)': sha256(taggedBody(readFileSync(wrapperPath, 'utf8'), 'visitor')),
  }
}

/** The V8 guard plus the V10 row. Every historical predicate and pin stays. */
export function guardV10() {
  const guard = guardExtension()
  const catalog = replaceOnce(
    statement(readFileSync(v6Path, 'utf8'), CATALOG).text,
    "'official_v3_at_ch_source_approve_v3','official_v3_at_ch_source_confirm_v3'))",
    "'official_v3_at_ch_source_approve_v3','official_v3_at_ch_source_confirm_v3','official_v3_at_ch_source_approve_v4','official_v3_at_ch_source_confirm_v4'))",
    'catalog function list',
  )
  let assertFn = statement(guard, ASSERT).text
  assertFn = replaceOnce(assertFn,
    '  stage3_v8 official_v3_guard_private.bg1_prod_ch_at_stage3_v8%ROWTYPE;',
    '  stage3_v8 official_v3_guard_private.bg1_prod_ch_at_stage3_v8%ROWTYPE;\n  source_v10 official_v3_guard_private.bg1_prod_ch_at_source_v10%ROWTYPE;',
    'assert variable')
  assertFn = replaceOnce(assertFn,
    '  SELECT * INTO STRICT stage3_v8 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;',
    '  SELECT * INTO STRICT stage3_v8 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;\n  SELECT * INTO STRICT source_v10 FROM official_v3_guard_private.bg1_prod_ch_at_source_v10 WHERE singleton;',
    'assert read')
  assertFn = replaceOnce(assertFn,
    ' OR stage3_v8.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1() THEN',
    ` OR source_v10.predecessor_catalog_digest IS DISTINCT FROM
   encode(sha256(convert_to(stage3_v8.catalog::text,'UTF8')),'hex')
 OR source_v10.predecessor_baseline_digest IS DISTINCT FROM
   encode(sha256(convert_to((to_jsonb(stage3_v8)||
       jsonb_build_object('proof_not_before',extract(epoch FROM stage3_v8.proof_not_before)))::text,'UTF8')),'hex')
 OR source_v10.required_generation<=stage3_v8.required_generation
 OR source_v10.proof_not_before<=stage3_v8.proof_not_before
 OR source_v10.source_digest IS DISTINCT FROM
    (SELECT encode(sha256(convert_to(string_agg(source_id||':'||original_sha||':'||
       original_bytes::text,'|' ORDER BY source_id COLLATE "C"),'UTF8')),'hex')
     FROM official_v3_at_production_private.ch_source_qualifications_v4)
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v4)<>3
 OR source_v10.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1() THEN`,
    'assert catalog')
  const v8Read = '    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v WHERE v.singleton;\n'
  const v10Read = `${v8Read}  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_source_v10 v WHERE v.singleton;
`
  return [
    '-- Append-only guard extension on V8. Historical pins and predicates stay.',
    '-- catalog_status_v1 only gains the two new public Owner function names.',
    catalog,
    assertFn,
    replaceOnce(statement(guard, REQUIRE).text, v8Read, v10Read, 'require generation'),
    replaceOnce(statement(guard, ALARM).text, v8Read, v10Read, 'alarm generation'),
  ].join('\n')
}

function fill(text) {
  const filled = text
    .replaceAll('@DECEMBER_PINS@', DECEMBER_PINS.map(([id, sha, bytes]) => `  ('${id}','${sha}',${bytes})`).join(',\n'))
    .replaceAll('@SOURCE_DIGEST@', sourceDigest())
    .replaceAll('@METHOD_DIGEST@', METHOD_DIGEST)
    .replaceAll('@PACKAGE_DIGEST@', PACKAGE_DIGEST)
    .replaceAll('@PRIMARY_MAX_AGE_SECONDS@', String(PRIMARY_MAX_AGE_SECONDS))
    .replaceAll('@SEMANTIC_SCOPE@', SEMANTIC_SCOPE)
    .replaceAll('@V8_PINS@', Object.entries(v8Pins()).map(([signature, pin]) => `  ('${signature}','${pin}')`).join(',\n'))
    .replaceAll('@HISTORY_SNAPSHOT@', HISTORY_SNAPSHOT)
    .replaceAll('@KNOWN_BASELINES@', KNOWN_BASELINES)
  if (/@[A-Z0-9_]+@/.test(filled)) throw new Error('Unfilled placeholder')
  return filled.trimEnd()
}

// Successors this repository knows. V7 is an emergency stop, V9 (Unsplash) also
// extends V8. Any of them present means the V8 parent assumption is wrong.
const KNOWN_BASELINES = `('bg1_prod_ch_at_qualified_v5'),('bg1_prod_ch_at_source_v6'),('bg1_prod_ch_at_stage3_v8')`

// Everything historical this package promises not to touch, as one digest.
const HISTORY_SNAPSHOT = `encode(sha256(convert_to(concat_ws('#',
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.source_id COLLATE "C") FROM official_v3_at_production_private.ch_source_qualifications_v2 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.source_id COLLATE "C") FROM official_v3_at_production_private.ch_source_qualifications_v3 t),
  (SELECT string_agg(t.source_id||':'||t.raw_sha,'|' ORDER BY t.source_id COLLATE "C") FROM official_v3_at_production_private.ch_source_originals_v3 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.operation_id COLLATE "C") FROM official_v3_at_production_private.ch_source_owner_decisions_v3 t),
  (SELECT count(*)::text||':'||coalesce(max(version_id),0)::text FROM official_v3_at_production_private.ch_visa_facts_v1),
  (SELECT count(*)::text||':'||coalesce(max(version_id),0)::text FROM official_v3_at_production_private.ch_visa_facts_v2),
  (SELECT count(*)::text||':'||coalesce(max(version_id),0)::text FROM official_v3_at_production_private.ch_visa_facts_v3),
  (SELECT count(*)::text||':'||coalesce(max(decision_seq),0)::text FROM official_v3_at_production_private.ch_visa_publication_v3),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.method_id COLLATE "C") FROM official_v3_method_private.heads_v1 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.jobid) FROM cron.job t)
 ),'UTF8')),'hex')`

export function buildPackage() {
  const body = [
    fill(local('install-open.sql')),
    fill(local('module-source-v4.sql')),
    fill(local('module-facts-v4.sql')),
    guardV10().trimEnd(),
    fill(local('install-close.sql')),
    '',
  ].join('\n')
  const settings = `BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='25s';
SET LOCAL lock_timeout='3s';
SET LOCAL idle_in_transaction_session_timeout='25s';
SET LOCAL jetnity.at_source_v4_assembler='package';
`
  const digestRule = `-- The release sets the V8 catalog digest from a fresh read-only preflight first:
-- SET jetnity.at_source_v4_expected_v8_catalog_digest='<64 hex>';
-- An empty or different digest stops the install. This file does not embed one.
`
  const withdrawal = fill(local('withdrawal-body.sql')) + '\n'
  return {
    pins: v8Pins(),
    files: {
      'production-read-only-preflight.sql': fill(local('preflight-template.sql')) + '\n',
      'production-source-v4.ROLLBACK-PROBE.sql': `-- CANDIDATE / UNAPPLIED. Atomic probe, ROLLBACK only.
${digestRule}${settings}${body}ROLLBACK;
DO $v4_probe_clean$
BEGIN
 IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_v10') IS NOT NULL
 OR to_regclass('official_v3_at_production_private.ch_source_qualifications_v4') IS NOT NULL
 OR to_regprocedure('public.official_v3_at_ch_source_approve_v4(text,text,integer)') IS NOT NULL
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_ROLLBACK_LEAK' USING ERRCODE='P7996'; END IF;
END $v4_probe_clean$;
SELECT 'AT_SOURCE_V4_ROLLBACK_PROBE_CLEAN' AS proof;
`,
      'production-source-v4.COMMIT-CANDIDATE.sql': `-- CANDIDATE / UNAPPLIED. Never execute without a separate Production PO-Go.
${digestRule}${settings}${body}COMMIT;
`,
      'production-post-commit-readback.sql': fill(local('readback-template.sql')) + '\n',
      'production-source-v4.WITHDRAWAL-REHEARSAL.sql': `${withdrawal}ROLLBACK;
SELECT 'AT_SOURCE_V4_WITHDRAWAL_REHEARSAL_ROLLED_BACK' AS proof;
`,
      'production-source-v4.WITHDRAWAL.sql': `${withdrawal}COMMIT;
`,
    },
  }
}

export function manifestFor(pkg) {
  return {
    schema: 'jetnity.official-truth-at-source-v4.unapplied-package.v1',
    status: 'CANDIDATE_UNAPPLIED',
    productionExecution: 'NOT_RUN',
    parent: 'official_v3_guard_private.bg1_prod_ch_at_stage3_v8',
    successor: 'official_v3_guard_private.bg1_prod_ch_at_source_v10',
    v7EmergencyMarker: 'RESERVED_ABSENT',
    unsplashV9: 'MUST_BE_ABSENT_OR_PACKAGE_MUST_BE_REBASED',
    productionMethodHeadAndEpoch: 'UNKNOWN_READ_IN_PREFLIGHT',
    sourceDigest: sourceDigest(),
    methodDigest: METHOD_DIGEST,
    packageDigest: PACKAGE_DIGEST,
    primaryMaxAgeSeconds: PRIMARY_MAX_AGE_SECONDS,
    semanticScope: SEMANTIC_SCOPE,
    visitorScopeEnforcement: 'MISSING_ACTIVATION_PREREQUISITE',
    parentFunctionSha256: pkg.pins,
    order: Object.keys(pkg.files),
    files: Object.entries(pkg.files).map(([name, text]) => ({ name, sha256: sha256(text), bytes: Buffer.byteLength(text) })),
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const pkg = buildPackage()
  for (const [name, text] of Object.entries(pkg.files)) writeFileSync(join(here, name), text)
  writeFileSync(join(here, 'PACKAGE-MANIFEST.json'), JSON.stringify(manifestFor(pkg), null, 2) + '\n')
  console.log(JSON.stringify(pkg.pins, null, 2))
}
