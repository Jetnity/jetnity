import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { applyAdminAal, parseAalLookup } from '@/lib/auth/admin-aal'
import { decideAdminAccess } from '@/lib/auth/admin-access'
import { AT_CH_METHOD_V2_CANDIDATE } from './at-ch-v2-method-candidate'
import { AT_CH_METHOD_V3_CANDIDATE } from './at-ch-v3-method-candidate'
import {
  buildHumanCommand, humanRpcArguments, readHumanJournal, readHumanReceipt, readHumanRelease,
  HUMAN_METHOD_DEV_URL, HUMAN_METHOD_PRODUCTION_URL,
  type HumanAction, type HumanRelease, type HumanRequest, type HumanSnapshot,
} from '../official-truth-product-v3/method/human-contract'

// Synthetic heads only. The epochs below are test values. They say nothing
// about the live Production head, which this change deliberately does not know.
const ACTOR = '11111111-1111-4111-8111-111111111111'
const REV2_ID = 'hmr1_feb439d56d8a60334d0151683f46114b'
const REV3_ID = 'hmr1_4776cb96908ee132d88bfb45ae703293'
const DEV_ID = 'hmr1_7b99e62adbb78c89b4e45e8772c1fc09'
const V2_FLAG = 'JETNITY_OFFICIAL_AT_PRODUCTION_METHOD_OWNER_V2'
const V3_FLAG = 'JETNITY_OFFICIAL_AT_PRODUCTION_METHOD_OWNER_V3'
const HEAD: HumanSnapshot = {
  methodId: 'jetnity-destination-primary-at-visa', revision: 2,
  methodDigest: 'fe161a865c50d26be4a41c1b122fcd14efb3b39bc9100fd66b13304dfca07a4e',
  packageDigest: '6584d20adcc08e94edc4a74cad6c780b6db9c7ce89fff8e89afb0d23380e27a0',
  epoch: 7, status: 'approved', approvalMode: 'until_revoked', approvalUntil: null,
}
const PRODUCTION = {
  VERCEL_ENV: 'production', VERCEL_PROJECT_ID: 'prj_wTTVawPItEO7a4HihEmaU3PsuaXM',
  VERCEL_GIT_REPO_OWNER: 'Jetnity', VERCEL_GIT_REPO_SLUG: 'jetnity', VERCEL_GIT_COMMIT_REF: 'main',
} as const
const DEV = { ...PRODUCTION, VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'feat/official-truth-at-owned-20261116' } as const
const ENVIRONMENT = [...Object.keys(PRODUCTION), V2_FLAG, V3_FLAG, 'JETNITY_OFFICIAL_AT_PRODUCTION_VISITOR_V1']

const previous = new Map(ENVIRONMENT.map(key => [key, process.env[key]]))
function setEnvironment(values: Readonly<Record<string, string | undefined>>) {
  for (const key of ENVIRONMENT) {
    if (values[key] === undefined) delete process.env[key]
    else process.env[key] = values[key]
  }
}

let target: string | undefined = HUMAN_METHOD_PRODUCTION_URL
let clientCalls = 0
let gateOpen = false

test('CH→AT revision 3 Owner selection', async t => {
  t.after(() => setEnvironment(Object.fromEntries(previous)))
  t.mock.module(new URL('../../supabase/server.ts', import.meta.url), { namedExports: {
    getServerSupabaseUrl() { return target },
    async createServerComponentClient() { clientCalls++; throw Error('unexpected Supabase client') },
    async createRouteHandlerClient() {
      return {
        from(table: string) {
          if (table !== 'profiles') throw Error('unexpected table ' + table)
          return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { status: 'active' }, error: null }) }) }) }
        },
      }
    },
  } })
  t.mock.module(new URL('../../auth/admin-guard.ts', import.meta.url), { namedExports: {
    async requireAdminApi() {
      return gateOpen
        ? { ok: true, role: 'owner', grant: 'role', user: { id: ACTOR } }
        : { ok: false, response: Response.json({ error: 'mfa_required' }, { status: 403 }) }
    },
  } })
  const { getAtHumanRelease, atChMethodV3Release } = await import('./at-human-release')
  const { austriaProductionMethodV3Selection, selectedAustriaProductionMethodV3 } = await import('./at-production-selection')
  const { runHumanMethodRequest } = await import('../official-truth-product-v3/method/human-server')
  const { POST } = await import('../../../app/api/admin/official-truth/method/route')

  await t.test('is off by default and keeps the revision 2 and Dev contracts byte-identical', () => {
    target = HUMAN_METHOD_PRODUCTION_URL
    setEnvironment(PRODUCTION)
    assert.equal(selectedAustriaProductionMethodV3(), 'off')
    assert.equal(getAtHumanRelease(), null)
    setEnvironment({ ...PRODUCTION, [V2_FLAG]: 'enabled' })
    const revision2 = getAtHumanRelease()
    assert.equal(revision2?.selectionId, REV2_ID)
    assert.equal(revision2?.revision, 2)
    assert.equal(revision2?.predecessorRevision, 1)
    assert.equal(revision2?.expectedHead?.epoch, 1)
    assert.equal(revision2?.methodDigest, AT_CH_METHOD_V2_CANDIDATE.binding.methodDigest)
    assert.equal(revision2?.packageDigest, AT_CH_METHOD_V2_CANDIDATE.binding.packageDigest)
    target = HUMAN_METHOD_DEV_URL
    setEnvironment(DEV)
    const dev = getAtHumanRelease()
    assert.equal(dev?.selectionId, DEV_ID)
    assert.equal(dev?.revision, 1)
    assert.equal(dev?.expectedHead, null)
    assert.equal(dev?.targetUrl, HUMAN_METHOD_DEV_URL)
  })

  await t.test('stays closed even when selected, because no live head is known', async () => {
    target = HUMAN_METHOD_PRODUCTION_URL
    setEnvironment({ ...PRODUCTION, [V3_FLAG]: 'enabled' })
    assert.equal(selectedAustriaProductionMethodV3(), 'selected')
    assert.equal(getAtHumanRelease(), null)
    for (const action of ['stage', 'approve', 'revoke'] as const) {
      const request: HumanRequest = { schema: 1, selectionId: REV3_ID, action, operationId: 'maop1_' + 'a'.repeat(32), intent: 'mutate' }
      const outcome = await runHumanMethodRequest(request, ACTOR, new AbortController().signal)
      assert.equal(outcome.status, 'unresolved')
    }
    assert.equal(clientCalls, 0)
  })

  await t.test('never falls back to another revision when the selection is faulty', () => {
    target = HUMAN_METHOD_PRODUCTION_URL
    for (const flag of ['', 'true', 'ENABLED', ' enabled', '1']) {
      setEnvironment({ ...PRODUCTION, [V2_FLAG]: 'enabled', [V3_FLAG]: flag })
      assert.equal(selectedAustriaProductionMethodV3(), 'refused', JSON.stringify(flag))
      assert.equal(getAtHumanRelease(), null, JSON.stringify(flag))
    }
    setEnvironment({ ...PRODUCTION, [V2_FLAG]: 'enabled', [V3_FLAG]: 'enabled' })
    assert.equal(selectedAustriaProductionMethodV3(), 'refused', 'two revisions at once')
    assert.equal(getAtHumanRelease(), null)
    for (const key of Object.keys(PRODUCTION)) {
      setEnvironment({ ...PRODUCTION, [V3_FLAG]: 'enabled', [key]: 'other' })
      assert.equal(selectedAustriaProductionMethodV3(), 'refused', key)
      assert.equal(getAtHumanRelease(), null, key)
    }
    for (const wrong of [undefined, HUMAN_METHOD_DEV_URL, HUMAN_METHOD_PRODUCTION_URL + '/', 'https://example.invalid']) {
      target = wrong
      setEnvironment({ ...PRODUCTION, [V3_FLAG]: 'enabled' })
      assert.equal(selectedAustriaProductionMethodV3(), 'refused')
    }
    target = HUMAN_METHOD_DEV_URL
    setEnvironment({ ...DEV, [V3_FLAG]: 'enabled' })
    assert.equal(getAtHumanRelease(), null, 'a leaked flag closes the Dev selection instead of reusing it')
    const input = { ownerRelease: 'enabled', deploymentEnv: 'production', projectId: PRODUCTION.VERCEL_PROJECT_ID,
      repoOwner: 'Jetnity', repoSlug: 'jetnity', branch: 'main', supabaseUrl: HUMAN_METHOD_PRODUCTION_URL }
    assert.equal(austriaProductionMethodV3Selection(input, undefined), 'selected')
    assert.equal(austriaProductionMethodV3Selection(input, 'enabled'), 'refused')
    assert.equal(austriaProductionMethodV3Selection({ ...input, ownerRelease: undefined }, 'enabled'), 'off')
  })

  await t.test('binds the exact revision 3 package to an approved revision 2 head', () => {
    const release = atChMethodV3Release(HEAD)
    assert.ok(release)
    assert.equal(release.selectionId, REV3_ID)
    assert.equal(new Set([REV2_ID, REV3_ID, DEV_ID, 'hmr1_da2391387e35c2e0ab0b5f048852ec6e',
      'hmr1_fad09ef526aeea7eeeb3fb1f22c894f1', 'hmr1_6820db8992a74c52947bc59cb085a214']).size, 6)
    assert.equal(release.targetUrl, HUMAN_METHOD_PRODUCTION_URL)
    assert.equal(release.revision, 3)
    assert.equal(release.predecessorRevision, 2)
    assert.deepEqual(release.expectedHead, HEAD)
    assert.equal(release.methodDigest, '714040d9d3d212af5be98b0a291a685bba9c9d6a402a66d02961dd56e720c6b0')
    assert.equal(release.packageDigest, '608a63e7f6969d943aa7f76ef5ed1c23364f95e991d5dbe57c559720be9043da')
    assert.equal(release.scope.citizenship, 'CH')
    assert.equal(release.scope.document, 'swiss_passport')
    for (const predecessor of [
      null, { ...HEAD, revision: 1 }, { ...HEAD, revision: 3 }, { ...HEAD, methodId: 'another-method' },
      { ...HEAD, methodDigest: '0'.repeat(64) }, { ...HEAD, packageDigest: '0'.repeat(64) }, { ...HEAD, epoch: 0 },
      { ...HEAD, status: 'revoked' as const, approvalMode: null },
      { ...HEAD, approvalMode: 'until' as const, approvalUntil: '2027-01-01T00:00:00.000Z' },
    ]) assert.equal(atChMethodV3Release(predecessor), null)
  })

  await t.test('refuses wrong digests, wrong or November source pins and a changed state', () => {
    const next = AT_CH_METHOD_V3_CANDIDATE
    type Candidate = typeof next
    const [matrix, entry, bmeia] = next.sourcePins
    const pins = (...sourcePins: readonly unknown[]) => ({ ...next, sourcePins }) as unknown as Candidate
    for (const altered of [
      { ...next, binding: { ...next.binding, methodDigest: '0'.repeat(64) } },
      { ...next, binding: { ...next.binding, packageDigest: '0'.repeat(64) } },
      { ...next, binding: { ...next.binding, revision: 2 } },
      { ...next, binding: AT_CH_METHOD_V2_CANDIDATE.binding },
      { ...next, predecessorRevision: 1 },
      { ...next, status: 'APPROVED' },
      { ...next, method: { ...next.method, status: 'APPROVED' } },
      pins(), pins(matrix, entry), pins(entry, matrix, bmeia), pins(matrix, entry, bmeia, bmeia),
      pins({ ...matrix, originalSha256: 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778', originalBytes: 498415 }, entry, bmeia),
      pins(matrix, { ...entry, originalSha256: 'ab2b735bf53e21a83c447fe9cfefabd7ffc54406f68793d01acac421fd6c301e' }, bmeia),
      pins(matrix, entry, { ...bmeia, originalSha256: 'b8ae6ea71f8ca44556ec30be7921de9c18c26211da1a6175d9b5c0bda85aabc8' }),
      pins(matrix, entry, { ...bmeia, originalBytes: 172429 }),
      pins(matrix, entry, { ...bmeia, watchState: 'unchanged_exact' }),
      pins(matrix, entry, { ...bmeia, url: 'https://example.invalid/' }),
    ]) assert.equal(atChMethodV3Release(HEAD, altered as Candidate), null)
  })

  await t.test('decoder admits revision 3 only for Production, CH and an approved revision 2 head', () => {
    const release = atChMethodV3Release(HEAD)
    assert.ok(release)
    assert.deepEqual(readHumanRelease(release), release)
    for (const altered of [
      { targetUrl: HUMAN_METHOD_DEV_URL }, { revision: 4, predecessorRevision: 3 }, { expectedHead: null },
      { predecessorRevision: 1 }, { predecessorRevision: null }, { methodId: 'another-method' },
      { expectedHead: { ...HEAD, revision: 3, methodDigest: release.methodDigest, packageDigest: release.packageDigest } },
      { expectedHead: { ...HEAD, status: 'revoked', approvalMode: null } },
      { scope: { ...release.scope, citizenship: 'DE' } }, { scope: { ...release.scope, citizenship: 'PRIORITY_50' } },
      { scope: { ...release.scope, document: 'national_passport' } }, { scope: { ...release.scope, destination: 'DE' } },
      { scope: { ...release.scope, conditions: 'unconditional' } }, { scope: { ...release.scope, route: 'transit' } },
    ]) assert.equal(readHumanRelease({ ...release, ...altered }), null, JSON.stringify(altered))
  })

  await t.test('sends the exact synthetic head and accepts only its exact receipt', () => {
    const release: HumanRelease | null = atChMethodV3Release(HEAD)
    assert.ok(release)
    const operation = (action: HumanAction) => ({ schema: 1 as const, selectionId: REV3_ID, action, operationId: 'maop1_' + 'b'.repeat(32) })
    const stage = buildHumanCommand(release, operation('stage'))
    const approve = buildHumanCommand(release, operation('approve'))
    assert.ok(stage && approve)
    assert.equal(buildHumanCommand(release, { ...operation('approve'), selectionId: REV2_ID }), null)
    assert.equal(humanRpcArguments(stage).confirm.p_predecessor_revision, 2)
    const args = humanRpcArguments(approve).confirm
    assert.equal(args.p_expected_revision, 2)
    assert.equal(args.p_expected_epoch, 7)
    assert.equal(args.p_expected_method_digest, HEAD.methodDigest)
    assert.equal(args.p_expected_package_digest, HEAD.packageDigest)
    assert.equal(args.p_expected_status, 'approved')
    const after = { ...HEAD, revision: 3, methodDigest: release.methodDigest, packageDigest: release.packageDigest, epoch: 8 }
    const receipt = { status: 'recorded', operationId: operation('approve').operationId, action: 'approve', command: approve,
      actorId: ACTOR, recordedAt: '2026-12-23T20:00:00.000000Z', before: HEAD, after }
    assert.equal(readHumanReceipt(receipt, release, operation('approve'), ACTOR)?.status, 'recorded')
    for (const altered of [{ before: { ...HEAD, epoch: 6 } }, { after: { ...after, epoch: 9 } }, { before: null }]) {
      assert.equal(readHumanReceipt({ ...receipt, ...altered }, release, operation('approve'), ACTOR), null)
    }
    const revision2Journal = JSON.stringify(readHumanJournal(null, REV2_ID))
    assert.equal(readHumanJournal(revision2Journal, REV3_ID), null, 'a revision 2 journal never confirms revision 3')
  })

  await t.test('a missing Owner or AAL2 session is refused before any database client exists', async () => {
    target = HUMAN_METHOD_PRODUCTION_URL
    setEnvironment({ ...PRODUCTION, [V3_FLAG]: 'enabled' })
    const body = JSON.stringify({ schema: 1, selectionId: REV3_ID, action: 'approve', operationId: 'maop1_' + 'c'.repeat(32), intent: 'mutate' })
    const call = () => POST(new Request('https://jetnity.invalid/api/admin/official-truth/method', {
      method: 'POST', body, headers: { origin: 'https://jetnity.invalid', 'content-type': 'application/json' },
    }))
    gateOpen = false
    assert.equal((await call()).status, 403)
    gateOpen = true
    const response = await call()
    assert.equal(response.status, 409)
    assert.equal(((await response.json()) as { status: string }).status, 'unresolved')
    assert.equal(clientCalls, 0)
    const user = { id: ACTOR, email: 'owner@example.invalid' }, allowlist = new Set<string>()
    const capability = 'official-truth-freigeben' as const
    const owner = decideAdminAccess({ user, lookup: { status: 'ok', role: 'owner' }, allowlist, capability })
    assert.deepEqual(applyAdminAal(owner, parseAalLookup({ currentLevel: 'aal1', nextLevel: 'aal2' })), { allowed: false, denial: 'aal2-required' })
    assert.deepEqual(applyAdminAal(owner, { status: 'ok', currentLevel: 'aal2' }), { allowed: true, role: 'owner', grant: 'role' })
    assert.equal(decideAdminAccess({ user, lookup: { status: 'ok', role: 'admin' }, allowlist, capability }).allowed, false)
  })

  await t.test('opens no visitor answer and adds no public flag', () => {
    const release = readFileSync(new URL('./at-human-release.ts', import.meta.url), 'utf8')
    const selection = readFileSync(new URL('./at-production-selection.ts', import.meta.url), 'utf8')
    const visitor = readFileSync(new URL('./at-visitor-release-server.ts', import.meta.url), 'utf8')
    assert.match(release, /const observedProductionV3Predecessor: HumanSnapshot \| null = null/)
    assert.doesNotMatch(release + selection, /NEXT_PUBLIC_/)
    assert.match(visitor, /const APPROVED_COPY: AtApprovedVisitorCopy \| null = null/)
    assert.equal(AT_CH_METHOD_V3_CANDIDATE.positiveCustomerFacts, 0)
  })
})
