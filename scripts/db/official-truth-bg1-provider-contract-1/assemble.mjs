// Builds the CANDIDATE / UNAPPLIED provider change package for Incident 109 on
// top of the installed Stage 3 (V8) state. Does not connect to a database, does
// not read Production and does not invent a Production value: every unknown fact
// stays REQUIRES_PRODUCTION_READBACK, and the install gate refuses it.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { guardExtension } from '../official-truth-at-stage3/assemble.mjs'
import { v8Pins } from '../official-truth-at-source-v4/assemble.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const local = name => readFileSync(join(here, name), 'utf8')

export const OPEN = 'REQUIRES_PRODUCTION_READBACK'
export const SUCCESSOR = 'official_v3_guard_private.bg1_prod_provider_change_inc109'
export const TRANSPORT_KEY = 'transport:production_http_id_allocator_v4'
const LIST_PATH = ['native', 'stored_transport_consumers']
const CHANGED_FIELDS = ['definition', 'proconfig']
const REQUIRED_APPROVALS = [
  { role: 'TECHNICAL_LEAD', scope: 'CONTRACT_REVIEW' },
  { role: 'PRODUCT_OWNER', scope: 'PRODUCTION_INSTALL' },
]

const ASSERT = 'official_v3_guard_private.assert_catalog_v1()'
const REQUIRE = 'official_v3_guard_private.require_open_v1()'
const ALARM = 'public.official_v3_guard_alarm_status_v1()'

// V7 is an emergency stop. Unsplash V9 and Austria V10 also extend V8 today.
// Any of them present means the V8 parent assumption is wrong.
const KNOWN_BASELINES = `('bg1_prod_ch_at_qualified_v5'),('bg1_prod_ch_at_source_v6'),('bg1_prod_ch_at_stage3_v8')`

// Everything historical this package promises not to touch, as one digest. The
// older baselines are bound by the digest chain that assert_catalog_v1 checks.
const HISTORY_SNAPSHOT = `encode(sha256(convert_to(concat_ws('#',
  (SELECT to_jsonb(t)::text FROM official_v3_guard_private.state_v1 t WHERE t.singleton),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.due_at,t.generation) FROM official_v3_guard_private.runs_v1 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.generation) FROM official_v3_guard_private.incidents_v1 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.operation_id COLLATE "C") FROM official_v3_guard_private.owner_operations_v1 t),
  (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 t WHERE t.singleton)
 ),'UTF8')),'hex')`

const sha256 = text => createHash('sha256').update(text).digest('hex')
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right)

export const readClassification = () => JSON.parse(local('object-classification.v1.json'))
export const readContract = () => JSON.parse(local('provider-change-contract.v1.json'))

/**
 * Names who maintains an object. Exact identity only, and only for objects of
 * the reviewed baseline. The answer never relaxes a check.
 */
export function classifyObject(identity, inBaseline = true, register = readClassification()) {
  if (!inBaseline) return register.default
  if (register.providerManaged.some(entry => entry.identity === identity)) return 'PROVIDER_MANAGED'
  const [schema, rest = ''] = identity.split('.')
  if (register.jetnityManaged.schemas.includes(schema)) return 'JETNITY_MANAGED'
  if (schema === 'public' && register.jetnityManaged.publicObjects.includes(rest.split('(')[0])) return 'JETNITY_MANAGED'
  return register.default
}

function keys(value, expected, label) {
  if (!value || typeof value !== 'object' || !same(Object.keys(value).sort(), [...expected].sort())) {
    throw new Error('BG1 provider contract: unexpected shape of ' + label)
  }
}

/** Throws on every contract that is not one exact, evidenced change. Returns the still open facts. */
export function checkContract(contract) {
  const must = (ok, label) => { if (!ok) throw new Error('BG1 provider contract: ' + label) }
  const open = []
  const fact = (value, label, valid) => {
    if (value === OPEN) open.push(label)
    else must(valid(value), label)
  }
  const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
  const textList = value => value === null || Array.isArray(value) && value.every(item => typeof item === 'string')
  const name = value => typeof value === 'string' && /^[a-z_][a-z0-9_]*$/.test(value)
  const count = value => Number.isSafeInteger(value) && value > 0

  keys(contract, ['schema', 'contractId', 'contractVersion', 'status', 'incident', 'object', 'unchanged', 'change', 'evidence', 'requiredApprovals', 'approvalMaxAgeHours'], 'contract')
  must(contract.schema === 'jetnity.bg1-provider-change-contract' && contract.contractId === 'BG1-PROVIDER-INC109', 'schema or id')
  must(count(contract.contractVersion) && contract.status === 'CANDIDATE_UNAPPLIED', 'version or status')

  const { incident, object, unchanged, change } = contract
  keys(incident, ['number', 'supportTicket', 'expectedKeys', 'actualKeys', 'deviatingKeys', 'guardIncidentGeneration'], 'incident')
  must(incident.number === 109 && incident.supportTicket === 'SU-597069', 'incident identity')
  must(count(incident.expectedKeys) && incident.expectedKeys === incident.actualKeys && incident.deviatingKeys === 1, 'incident evidence')
  fact(incident.guardIncidentGeneration, 'incident.guardIncidentGeneration', count)

  keys(object, ['identity', 'classification', 'catalogKey', 'catalogPath'], 'object')
  must(/^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*\([a-z0-9_ ,.]*\)$/.test(object.identity), 'object identity must be exact')
  must(object.classification === 'PROVIDER_MANAGED' && classifyObject(object.identity) === 'PROVIDER_MANAGED', 'object is not registered as PROVIDER_MANAGED')
  must(object.catalogKey === TRANSPORT_KEY && same(object.catalogPath, LIST_PATH), 'catalog location')

  keys(unchanged, ['owner', 'acl', 'securityDefiner', 'language'], 'unchanged')
  fact(unchanged.owner, 'unchanged.owner', name)
  fact(unchanged.acl, 'unchanged.acl', textList)
  fact(unchanged.securityDefiner, 'unchanged.securityDefiner', value => typeof value === 'boolean')
  fact(unchanged.language, 'unchanged.language', name)

  keys(change, ['operation', 'fields', 'predecessor', 'successor'], 'change')
  must(change.operation === 'CREATE OR REPLACE FUNCTION' && same(change.fields, CHANGED_FIELDS), 'only definition and proconfig may change')
  keys(change.predecessor, ['baseline', 'catalogSha256', 'elementSha256', 'definitionSha256', 'proconfig'], 'predecessor')
  keys(change.successor, ['elementSha256', 'definitionSha256', 'proconfig'], 'successor')
  must(change.predecessor.baseline === 'official_v3_guard_private.bg1_prod_ch_at_stage3_v8', 'predecessor baseline')
  fact(change.predecessor.catalogSha256, 'change.predecessor.catalogSha256', digest)
  for (const side of ['predecessor', 'successor']) {
    fact(change[side].elementSha256, `change.${side}.elementSha256`, digest)
    fact(change[side].definitionSha256, `change.${side}.definitionSha256`, digest)
  }
  fact(change.predecessor.proconfig, 'change.predecessor.proconfig', textList)
  must(same(change.successor.proconfig, ['search_path=pg_catalog, pg_temp']), 'successor search_path')
  for (const field of ['elementSha256', 'definitionSha256']) {
    must(change.predecessor[field] === OPEN || change.predecessor[field] !== change.successor[field], field + ' must differ')
  }

  must(Array.isArray(contract.evidence) && contract.evidence.length > 0, 'provider evidence')
  for (const item of contract.evidence) {
    keys(item, ['source', 'receivedAt', 'transmittedBy', 'originalInRepository', 'statement', 'authorizes'], 'evidence')
    must(same(item.authorizes, []), 'provider evidence never authorizes an install or a resume')
  }
  must(same(contract.requiredApprovals, REQUIRED_APPROVALS), 'required approvals')
  must(count(contract.approvalMaxAgeHours) && contract.approvalMaxAgeHours <= 24, 'approval age')
  return open
}

function replaceOnce(text, from, to, label) {
  if (text.split(from).length !== 2) throw new Error('Expected exactly one splice: ' + label)
  return text.replace(from, () => to)
}

function statement(sql, signature) {
  const start = sql.indexOf('CREATE OR REPLACE FUNCTION ' + signature)
  const close = sql.indexOf('$function$', sql.indexOf('AS $function$', start) + 'AS $function$'.length)
  if (start < 0 || close < start) throw new Error('Missing function ' + signature)
  return sql.slice(start, sql.indexOf(';', close) + 1)
}

/** The V8 guard plus the provider row. Every historical predicate and pin stays. */
export function guardProvider(contractDigest) {
  const guard = guardExtension()
  let assertFn = statement(guard, ASSERT)
  assertFn = replaceOnce(assertFn,
    '  stage3_v8 official_v3_guard_private.bg1_prod_ch_at_stage3_v8%ROWTYPE;',
    `  stage3_v8 official_v3_guard_private.bg1_prod_ch_at_stage3_v8%ROWTYPE;\n  provider_change ${SUCCESSOR}%ROWTYPE;`,
    'assert variable')
  assertFn = replaceOnce(assertFn,
    '  SELECT * INTO STRICT stage3_v8 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;',
    `  SELECT * INTO STRICT stage3_v8 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;\n  SELECT * INTO STRICT provider_change FROM ${SUCCESSOR} WHERE singleton;`,
    'assert read')
  assertFn = replaceOnce(assertFn,
    ' OR stage3_v8.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1() THEN',
    ` OR provider_change.predecessor_catalog_digest IS DISTINCT FROM
   encode(sha256(convert_to(stage3_v8.catalog::text,'UTF8')),'hex')
 OR provider_change.predecessor_baseline_digest IS DISTINCT FROM
   encode(sha256(convert_to((to_jsonb(stage3_v8)||
       jsonb_build_object('proof_not_before',extract(epoch FROM stage3_v8.proof_not_before)))::text,'UTF8')),'hex')
 OR provider_change.required_generation<=stage3_v8.required_generation
 OR provider_change.proof_not_before<=stage3_v8.proof_not_before
 OR provider_change.source_digest IS DISTINCT FROM stage3_v8.source_digest
 OR provider_change.contract_digest IS DISTINCT FROM '${contractDigest}'
 OR encode(sha256(convert_to(provider_change.contract_text,'UTF8')),'hex') IS DISTINCT FROM provider_change.contract_digest
 OR official_v3_guard_private.bg1_provider_change_exact_v1(
   stage3_v8.catalog->'${TRANSPORT_KEY}',
   provider_change.catalog->'${TRANSPORT_KEY}',
   provider_change.contract_text::jsonb) IS DISTINCT FROM true
 OR provider_change.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1() THEN`,
    'assert catalog')
  const v8Read = '    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v WHERE v.singleton;\n'
  const successorRead = `${v8Read}  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM ${SUCCESSOR} v WHERE v.singleton;
`
  return [
    '-- Append-only guard extension on V8. Historical pins and predicates stay.',
    '-- catalog_status_v1 stays the exact V6 body: the provider object stays visible.',
    assertFn,
    replaceOnce(statement(guard, REQUIRE), v8Read, successorRead, 'require generation'),
    replaceOnce(statement(guard, ALARM), v8Read, successorRead, 'alarm generation'),
  ].join('\n')
}

/** V8 bodies this package may be installed on, plus the key helper it reuses. */
function parentPins() {
  const stage3 = readFileSync(join(here, '../official-truth-at-stage3/production-stage3.COMMIT-CANDIDATE.sql'), 'utf8')
  const start = stage3.indexOf('AS $allow$')
  const end = stage3.indexOf('$allow$', start + 'AS $allow$'.length)
  if (start < 0 || end < 0) throw new Error('Missing Stage 3 key helper')
  return {
    ...v8Pins(),
    'official_v3_guard_private.stage3_added_key_allowed_v1(text,oid[])': sha256(stage3.slice(start + 'AS $allow$'.length, end)),
  }
}

export function buildPackage(contract = readContract()) {
  const openFacts = checkContract(contract)
  const contractText = JSON.stringify(contract)
  if (/[$@]/.test(contractText)) throw new Error('BG1 provider contract: unsafe character for the SQL literal')
  const contractDigest = sha256(contractText)
  const pins = parentPins()
  const register = readClassification()
  const rows = values => values.map(value => `  ('${value}')`).join(',\n')
  const values = {
    CONTRACT_TEXT: contractText,
    CONTRACT_DIGEST: contractDigest,
    SUCCESSOR,
    TRANSPORT_KEY,
    KNOWN_BASELINES,
    HISTORY_SNAPSHOT,
    V8_PINS: Object.entries(pins).map(([signature, pin]) => `  ('${signature}','${pin}')`).join(',\n'),
    PROVIDER_OBJECTS: rows(register.providerManaged.map(entry => entry.identity)),
    JETNITY_SCHEMAS: rows(register.jetnityManaged.schemas),
    JETNITY_PUBLIC: rows(register.jetnityManaged.publicObjects),
  }
  const fill = name => local(name).trimEnd().replace(/@([A-Z0-9_]+)@/g, (_, key) => {
    if (!Object.hasOwn(values, key)) throw new Error('Unknown placeholder ' + key)
    return values[key]
  })
  const body = [
    fill('install-open.sql'), fill('guard-helper.sql'), fill('install-table.sql'),
    guardProvider(contractDigest), fill('install-close.sql'), '',
  ].join('\n')
  const settings = `BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='25s';
SET LOCAL lock_timeout='3s';
SET LOCAL idle_in_transaction_session_timeout='25s';
SET LOCAL jetnity.bg1_provider_assembler='package';
`
  const approvalRule = `-- The release sets both approvals for exactly this contract digest first:
-- SET jetnity.bg1_provider_approvals='[{"role":..,"scope":..,"contractDigest":..,
--  "packageHead":"<40 hex>","reference":"https://..","approvedAt":"YYYY-MM-DDTHH:MM:SSZ"},..]';
-- The provider's support answer is evidence. It is never one of these approvals.
-- This package never resumes Incident 109 and never changes the provider function.
`
  return {
    contractDigest,
    openFacts,
    pins,
    files: {
      'production-read-only-preflight.sql': fill('preflight-template.sql') + '\n',
      'production-provider-inc109.ROLLBACK-PROBE.sql': `-- CANDIDATE / UNAPPLIED. Atomic probe, ROLLBACK only.
${approvalRule}${settings}${body}ROLLBACK;
DO $provider_probe_clean$
BEGIN
 IF to_regclass('${SUCCESSOR}') IS NOT NULL
 OR to_regprocedure('official_v3_guard_private.bg1_provider_change_exact_v1(jsonb,jsonb,jsonb)') IS NOT NULL
 THEN RAISE EXCEPTION 'BG1_PROVIDER_ROLLBACK_LEAK' USING ERRCODE='P7996'; END IF;
END $provider_probe_clean$;
SELECT 'BG1_PROVIDER_ROLLBACK_PROBE_CLEAN' AS proof;
`,
      'production-provider-inc109.COMMIT-CANDIDATE.sql': `-- CANDIDATE / UNAPPLIED. Never execute without a separate Production PO-Go.
${approvalRule}${settings}${body}COMMIT;
`,
      'production-post-commit-readback.sql': fill('readback-template.sql') + '\n',
    },
  }
}

export function manifestFor(pkg) {
  return {
    schema: 'jetnity.bg1-provider-change.unapplied-package.v1',
    status: 'CANDIDATE_UNAPPLIED',
    productionExecution: 'NOT_RUN',
    incident109: 'HOLD',
    installable: pkg.openFacts.length === 0,
    openFacts: pkg.openFacts,
    contractDigest: pkg.contractDigest,
    parent: 'official_v3_guard_private.bg1_prod_ch_at_stage3_v8',
    successor: SUCCESSOR,
    bg1VersionNumber: 'NOT_ASSIGNED',
    v7EmergencyMarker: 'RESERVED_ABSENT',
    unsplashV9: 'MUST_BE_ABSENT_AND_REBASED_AFTERWARDS',
    austriaV10: 'MUST_BE_ABSENT_AND_REBASED_AFTERWARDS',
    resume: 'NOT_INCLUDED_OWNER_AAL2_ONLY',
    parentFunctionSha256: pkg.pins,
    order: Object.keys(pkg.files),
    files: Object.entries(pkg.files).map(([name, text]) => ({ name, sha256: sha256(text), bytes: Buffer.byteLength(text) })),
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const pkg = buildPackage()
  for (const [name, text] of Object.entries(pkg.files)) writeFileSync(join(here, name), text)
  writeFileSync(join(here, 'PACKAGE-MANIFEST.json'), JSON.stringify(manifestFor(pkg), null, 2) + '\n')
  console.log(JSON.stringify({ contractDigest: pkg.contractDigest, openFacts: pkg.openFacts }, null, 2))
}
