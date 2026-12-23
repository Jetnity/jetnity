import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { DECEMBER_PINS, METHOD_DIGEST, PACKAGE_DIGEST, buildPackage, guardV10, manifestFor, sourceDigest, v8Pins } from '../../../scripts/db/official-truth-at-source-v4/assemble.mjs'
import { AT_CH_METHOD_V3_CANDIDATE } from './at-ch-v3-method-candidate'
import { readAtVisaInput } from './at-visa-http'
import { presentAtVisaReadbacks } from './at-visitor-display'

const root = new URL('../../../scripts/db/official-truth-at-source-v4/', import.meta.url)
const pkg = buildPackage()
const files = pkg.files as Record<string, string>
const commit = files['production-source-v4.COMMIT-CANDIDATE.sql']
const probe = files['production-source-v4.ROLLBACK-PROBE.sql']
const withdrawal = files['production-source-v4.WITHDRAWAL.sql']
const readOnly = [files['production-read-only-preflight.sql'], files['production-post-commit-readback.sql']]
/** SQL without comments, so a remark can neither satisfy nor break a rule. */
const code = (sql: string) => sql.replace(/--[^\n]*/g, '')

test('the source V4 files are exactly the assembled CANDIDATE / UNAPPLIED package', () => {
  for (const [name, text] of Object.entries(files)) {
    assert.equal(readFileSync(new URL(name, root), 'utf8'), text, name)
    assert.match(text, /^-- CANDIDATE \/ (UNAPPLIED|NOT EXECUTED)/, name)
    assert.doesNotMatch(text, /@[A-Z0-9_]+@/, name)
  }
  assert.deepEqual(JSON.parse(readFileSync(new URL('PACKAGE-MANIFEST.json', root), 'utf8')), manifestFor(pkg))
  assert.deepEqual(readdirSync(root).filter(name => /^production-/.test(name)).sort(), Object.keys(files).sort())
  assert.match(commit, /\nCOMMIT;\n$/)
  assert.doesNotMatch(probe, /\nCOMMIT;/)
  for (const sql of readOnly) {
    assert.match(sql, /REPEATABLE READ READ ONLY;/)
    assert.doesNotMatch(code(sql), /\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|GRANT|REVOKE|COMMIT)\b/)
    assert.doesNotMatch(code(sql), /owner_id|auth_session_id/)
  }
})

test('pins come from the merged revision 3 candidate and stay bound in every place', () => {
  assert.equal(METHOD_DIGEST, AT_CH_METHOD_V3_CANDIDATE.binding.methodDigest)
  assert.equal(PACKAGE_DIGEST, AT_CH_METHOD_V3_CANDIDATE.binding.packageDigest)
  const candidate = readFileSync(new URL('./at-ch-v3-method-candidate.ts', import.meta.url), 'utf8')
  for (const [id, sha, bytes] of DECEMBER_PINS) {
    assert.ok(candidate.includes(`id: '${id}', bytes: ${bytes},\n    sha256: '${sha}'`), id)
    assert.equal(commit.split(`('${id}','${sha}',${bytes})`).length, 3, 'CHECK and insert: ' + id)
  }
  assert.equal(sourceDigest(), '12dd861251695a5f69cf49cd388b8e10a1ba0fda8c45e581e45d775f89bc9a41')
  // The unknown Production epoch is an input everywhere, never a literal.
  assert.doesNotMatch(code(commit), /\b(method_epoch|epoch)\s*(=|<>|IS DISTINCT FROM)\s*\d/)
  assert.match(commit, /method_epoch integer NOT NULL CHECK\(method_epoch>0\)/)
})

test('the package is append-only and never opens, schedules or rewrites the historical lane', () => {
  const sql = code(commit)
  assert.doesNotMatch(sql, /cron\.(schedule|alter_job|unschedule)|net\.http_(get|post|delete)\s*\(|DISABLE TRIGGER|DROP (TABLE|FUNCTION|SCHEMA|POLICY|TRIGGER|CONSTRAINT)/i)
  const altered = [...sql.matchAll(/ALTER TABLE ([\w.%]+)/g)].map(match => match[1])
  assert.deepEqual([...new Set(altered)].sort(), ['official_v3_at_production_private.%I', 'official_v3_guard_private.bg1_prod_ch_at_source_v10'])
  const created = [...sql.matchAll(/CREATE TABLE ([\w.]+)/g)].map(match => match[1].split('.')[1])
  assert.deepEqual(created.sort(), ['bg1_prod_ch_at_source_v10', 'ch_renewal_go_v4', 'ch_source_owner_decisions_v4',
    'ch_source_qualifications_v4', 'ch_visa_facts_v4', 'ch_visa_publication_v4'])
  const replaced = [...sql.matchAll(/CREATE OR REPLACE FUNCTION ([\w.]+)/g)].map(match => match[1])
  assert.deepEqual(replaced.sort(), ['official_v3_guard_private.assert_catalog_v1', 'official_v3_guard_private.catalog_status_v1',
    'official_v3_guard_private.require_open_v1', 'public.jetnity_source_bound_at_visa_v1', 'public.official_v3_guard_alarm_status_v1'])
  // Inside function bodies too: only V4 rows and the V10 guard row are written.
  const written = [...sql.matchAll(/(?:INSERT INTO|DELETE FROM|TRUNCATE TABLE|\bUPDATE) (official_v3[\w.]+)/g)].map(match => match[1].split('.')[1])
  assert.deepEqual([...new Set(written)].sort(), ['bg1_prod_ch_at_source_v10', 'ch_source_owner_decisions_v4', 'ch_source_qualifications_v4', 'ch_visa_facts_v4'])
  const granted = [...sql.matchAll(/GRANT EXECUTE ON FUNCTION ([\s\S]*?) TO (\w+);/g)]
  assert.equal(granted.length, 1)
  assert.equal(granted[0][2], 'authenticated')
  assert.deepEqual(granted[0][1].match(/public\.\w+/g), ['public.official_v3_at_ch_source_approve_v4', 'public.official_v3_at_ch_source_confirm_v4'])
  assert.doesNotMatch(code(withdrawal), /\b(DROP|DELETE|TRUNCATE|UPDATE|ALTER)\b/)
})

test('BG1 keeps every V8 predicate, treats V7 as a stop and only appends V10', () => {
  assert.equal((v8Pins() as Record<string, string>)['official_v3_guard_private.assert_catalog_v1()'], 'e2bfd58ca4c95fe9cfea8415499ee3c60f37fd15a4e203acd63703e1c47826ca')
  const guard = guardV10()
  const stage3 = readFileSync(new URL('../official-truth-at-stage3/production-stage3.COMMIT-CANDIDATE.sql', root), 'utf8')
  for (const pin of stage3.slice(stage3.indexOf('CREATE OR REPLACE FUNCTION official_v3_guard_private.assert_catalog_v1()')).match(/<>'[a-f0-9]{64}'/g) ?? []) {
    assert.ok(guard.includes(pin), pin)
  }
  assert.equal(guard.split('bg1_prod_ch_at_source_v10 v WHERE v.singleton').length, 3)
  assert.equal(guard.split('bg1_prod_ch_at_stage3_v8 v WHERE v.singleton').length, 3)
  assert.equal(guard.split("bg1_prod_ch_at_source_rollback_v7') IS NOT NULL").length, 4)
  assert.doesNotMatch(code(commit), /CREATE TABLE official_v3_guard_private\.bg1_prod_ch_at_source_rollback_v7/)
  assert.equal(JSON.parse(readFileSync(new URL('PACKAGE-MANIFEST.json', root), 'utf8')).v7EmergencyMarker, 'RESERVED_ABSENT')
})

test('a source V4 answer stays undisplayable until a separate web decision', () => {
  const now = Date.now()
  const at = (offset: number) => new Date(now + offset).toISOString()
  const answer = (sourceAuthorityVersion: number) => ({
    status: 'accepted', sourceAuthorityVersion, citizenshipCountryCode: 'CH', destinationCountryCode: 'AT', documentType: 'passport',
    visaEffect: 'not_required', visaMode: 'visa_exempt', ruleVersion: 83,
    sourceCheckedAt: at(-120_000), verifiedAt: at(-60_000), expiresAt: at(3_000_000),
    sourceUrls: ['https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/start.html',
      'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html',
      'https://www.bmeia.gv.at/oeb-bern/reise-nach-oesterreich/einreise-und-aufenthalt/wie-stelle-ich-einen-antrag/'],
  })
  const input = readAtVisaInput({ destinationCountryCode: 'AT', citizenshipCountryCodes: ['CH'] })
  assert.ok(input)
  const status = (version: number) => presentAtVisaReadbacks(input, [{ country: 'CH', data: answer(version) }], new Date(now), true).cells[0].results[0].status
  assert.notEqual(status(3), 'unavailable')
  assert.equal(status(4), 'unavailable')
})
