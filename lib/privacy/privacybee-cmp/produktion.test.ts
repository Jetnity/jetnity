import '@/scripts/privacybee-cmp-widget-consent-s2/anbieter-node'
import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

import { runTestBootstrap } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { readCmpController, resetSharedCmpController } from '@/lib/privacy/privacybee-cmp/abo'
import { buildBootstrapSource, productionBootstrapSource, readBakedProductionGate } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { productionPolicy } from '@/lib/privacy/privacybee-cmp/bundle'
import {
  checkProductionExecution,
  consumeProductionGrant,
  nextParentGeneration,
  PARENT_GENERATION_LIMIT,
  releaseProductionExecution,
  requestProductionExecution,
} from '@/lib/privacy/privacybee-cmp/produktion'
import {
  CMP_RELEASE_AUTHORIZED,
} from '@/lib/privacy/privacybee-cmp/vertrag'
import {
  PRODUCTION_POLICY_TABLE,
  validateProductionPolicy,
} from '@/lib/privacy/privacybee-cmp/produktionspolitik'
import {
  CMP_CHILD_ORIGIN,
  CMP_PARENT_ORIGIN,
  DISCOVERCARS_ARTIFACT_SHA256,
  DISCOVERCARS_EMBED_PATH,
  TWELVEGO_ARTIFACT_SHA256,
  TWELVEGO_EMBED_PATH,
} from '@/lib/privacy/privacybee-cmp/produktionspolitik'

const COMMIT = '0123456789abcdef0123456789abcdef01234567'

function basis(patch: Record<string, unknown> = {}) {
  return validateProductionPolicy({
    providerId: 'discovercars',
    policyId: 'discovercars-analytics',
    requiredOptional: ['ANALYTICS_STORAGE'],
    processingPolicyRevision: 'rev1',
    disclosureRevision: 'notice1',
    artifactSha256: DISCOVERCARS_ARTIFACT_SHA256,
    parentOrigin: CMP_PARENT_ORIGIN,
    childOrigin: CMP_CHILD_ORIGIN,
    embedPath: DISCOVERCARS_EMBED_PATH,
    protocolRevision: 1,
    networkPolicyRevision: 'net1',
    hostSelectionCommit: COMMIT,
    sandbox: 'allow-scripts allow-same-origin',
    ...patch,
  })
}

describe('produktive capability naht', () => {
  test('bei aktiver CMP bleibt DiscoverCars geschlossen, ohne Gate gibt es keine Capability', () => {
    assert.equal(CMP_RELEASE_AUTHORIZED, true)
    assert.equal(PRODUCTION_POLICY_TABLE.discovercars, null)
    assert.equal(Object.isFrozen(PRODUCTION_POLICY_TABLE), true)
    assert.equal(Object.isFrozen(PRODUCTION_POLICY_TABLE.twelvego), true)
    assert.equal(Object.isFrozen(PRODUCTION_POLICY_TABLE.twelvego.requiredOptional), true)
    assert.deepEqual(PRODUCTION_POLICY_TABLE.twelvego.requiredOptional, ['ANALYTICS_STORAGE'])
    assert.equal(PRODUCTION_POLICY_TABLE.twelvego.policyId, 'twelvego-general-chf-20261031-r1')
    assert.equal(PRODUCTION_POLICY_TABLE.twelvego.hostSelectionCommit, 'f056b01d63ac7d61650864734a9b44eb6484989e')
    assert.equal(PRODUCTION_POLICY_TABLE.twelvego.artifactSha256, TWELVEGO_ARTIFACT_SHA256)
    assert.equal(PRODUCTION_POLICY_TABLE.twelvego.embedPath, TWELVEGO_EMBED_PATH)
    assert.equal(PRODUCTION_POLICY_TABLE.twelvego.sandbox, 'allow-scripts allow-same-origin allow-forms allow-popups')
    assert.equal(productionPolicy('discovercars'), null)
    assert.equal(productionPolicy('twelvego')?.policyId, 'twelvego-general-chf-20261031-r1')
    assert.equal(requestProductionExecution('discovercars', 'scope-alpha'), null)
    assert.equal(requestProductionExecution('twelvego', 'scope-alpha'), null)
    assert.equal(readCmpController().live, null)
    assert.equal(nextParentGeneration(0), 1)
    assert.equal(nextParentGeneration(PARENT_GENERATION_LIMIT - 1), PARENT_GENERATION_LIMIT)
    assert.equal(nextParentGeneration(PARENT_GENERATION_LIMIT), null)
  })

  test('Policy-ID, Commit, Revision und Sandbox sind streng gebunden', () => {
    assert.ok(basis())
    assert.equal(basis({ policyId: 'NOT A VALID / POLICY!' }), null)
    assert.equal(basis({ hostSelectionCommit: 'TODO' }), null)
    assert.equal(basis({ processingPolicyRevision: 'TODO' }), null)
    assert.equal(basis({ sandbox: 'arbitrary-invalid-token' }), null)
    assert.equal(basis({ sandbox: 'allow-scripts' }), null)
    assert.equal(basis({ sandbox: 'allow-scripts allow-same-origin allow-top-navigation' }), null)
    assert.ok(basis({ sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups' }))
    assert.equal(basis({ requiredOptional: ['SECURITY_STORAGE'] }), null)
    assert.equal(basis({ providerId: 'discovercars', embedPath: '/embed/twelvego' }), null)
  })

  test('ein gebackener Kill bleibt auch bei freigegebenem Bootstrap-Literal geschlossen', () => {
    const kill = runTestBootstrap(buildBootstrapSource({ release: true, killDenied: true }), undefined)
    assert.deepEqual(readBakedProductionGate(), { releaseAllowed: true, killDenied: true })
    assert.equal(kill.scripts.length, 0)
    assert.equal((globalThis as { __jetnityCmp?: { scripts?: number } }).__jetnityCmp?.scripts ?? 0, 0)
    assert.equal(requestProductionExecution('discovercars', 'scope-alpha'), null)
    assert.equal(requestProductionExecution('twelvego', 'scope-alpha'), null)
    assert.equal(readCmpController().live, null)
    runTestBootstrap(buildBootstrapSource({ release: true, killDenied: false }), undefined)
    assert.deepEqual(readBakedProductionGate(), { releaseAllowed: true, killDenied: false })
    assert.equal(requestProductionExecution('discovercars', 'scope-alpha'), null)
    assert.equal(readCmpController().live, null)
  })

  test('12Go benötigt beide Freigaben, Skript, Ready und explizite Analytics-Einwilligung', () => {
    resetSharedCmpController()
    const werte = {
      SECURITY_STORAGE: true,
      FUNCTIONALITY_STORAGE: true,
      ANALYTICS_STORAGE: true,
      AD_STORAGE: false,
      AD_USER_DATA: false,
      AD_PERSONALIZATION: false,
      PERSONALIZATION_STORAGE: false,
    }
    const api = {
      getAllConsents: () => werte,
      getConsent: (name: string) => werte[name as keyof typeof werte],
      hasExplicitConsent: () => true,
    }
    const gesperrt = () => {
      assert.equal(requestProductionExecution('twelvego', 'scope-alpha'), null)
      assert.equal(requestProductionExecution('discovercars', 'scope-alpha'), null)
      assert.equal(readCmpController().live, null)
    }
    runTestBootstrap(productionBootstrapSource(), api)
    assert.equal(readBakedProductionGate()?.releaseAllowed, true)
    gesperrt()
    const nurBanner = runTestBootstrap(buildBootstrapSource({ bannerRelease: true, providerRelease: false, killDenied: false }), api)
    nurBanner.scripts[0]!.onload()
    nurBanner.ready()
    assert.deepEqual(readBakedProductionGate(), { releaseAllowed: false, killDenied: false })
    gesperrt()
    runTestBootstrap(buildBootstrapSource({ bannerRelease: false, providerRelease: true, killDenied: false }), api)
    gesperrt()
    runTestBootstrap(buildBootstrapSource({ bannerRelease: true, providerRelease: true, killDenied: true }), api)
    gesperrt()
    const source = buildBootstrapSource({ bannerRelease: true, providerRelease: true, killDenied: false })
    const defekt = runTestBootstrap(source, api)
    defekt.ready()
    gesperrt()
    defekt.scripts[0]!.onerror()
    defekt.scripts[0]!.onload()
    gesperrt()

    const banner = runTestBootstrap(source, api)
    banner.scripts[0]!.onload()
    gesperrt()
    banner.ready()
    for (const ungueltig of [undefined, {}, { ...api, hasExplicitConsent: () => false }, { ...api, getConsent: () => true }]) {
      banner.win.PrivacyBee = ungueltig
      gesperrt()
    }
    banner.win.PrivacyBee = api
    werte.ANALYTICS_STORAGE = false
    gesperrt()
    werte.ANALYTICS_STORAGE = true
    const capability = requestProductionExecution('twelvego', 'scope-alpha')
    assert.ok(capability)
    assert.equal(checkProductionExecution({ ...capability }), false)
    assert.equal(consumeProductionGrant({ ...capability }), null)
    assert.equal(capability.src, `${CMP_CHILD_ORIGIN}${TWELVEGO_EMBED_PATH}`)
    assert.equal(checkProductionExecution(capability), true)
    const grant = consumeProductionGrant(capability)
    assert.equal(grant?.policyId, 'twelvego-general-chf-20261031-r1')
    assert.equal(grant?.artifactSha256, TWELVEGO_ARTIFACT_SHA256)
    assert.ok(grant && grant.parentGeneration >= 1)
    assert.equal(consumeProductionGrant(capability), null)
    assert.equal(checkProductionExecution(capability), true)
    assert.equal(requestProductionExecution('discovercars', 'scope-alpha'), null)
    releaseProductionExecution(capability)
    assert.equal(readCmpController().live, null)
    assert.equal(requestProductionExecution('discovercars', 'scope-alpha'), null)

    const entzogen = requestProductionExecution('twelvego', 'scope-alpha')
    assert.ok(entzogen)
    werte.ANALYTICS_STORAGE = false
    banner.changed()
    assert.equal(readCmpController().live, null)
    werte.ANALYTICS_STORAGE = true
    banner.changed()
    assert.equal(readCmpController().live, null)
    assert.equal(checkProductionExecution(entzogen), false)
    assert.equal(consumeProductionGrant(entzogen), null)

    const verloren = requestProductionExecution('twelvego', 'scope-alpha')
    assert.ok(verloren)
    banner.win.PrivacyBee = undefined
    assert.equal(consumeProductionGrant(verloren), null)
    banner.win.PrivacyBee = api
    assert.equal(checkProductionExecution(verloren), false)
    const aktiv = requestProductionExecution('twelvego', 'scope-alpha')
    assert.ok(aktiv)
    banner.scripts[0]!.onerror()
    assert.equal(readCmpController().live, null)
    assert.equal(checkProductionExecution(aktiv), false)
    assert.equal(consumeProductionGrant(aktiv), null)
    gesperrt()
  })

  test('die öffentliche Fassade mit dem Testmodul beachtet Kill, Grant und Provider-Pin', () => {
    const verzeichnis = mkdtempSync(join(tmpdir(), 'cmp-fassade-'))
    const ausgabe = join(verzeichnis, 'probe.js')
    execFileSync(join(process.cwd(), 'node_modules/esbuild/bin/esbuild'), [
      join(process.cwd(), 'scripts/privacybee-cmp-widget-consent-s2/fassade-probe.ts'),
      '--bundle',
      '--platform=node',
      '--format=cjs',
      `--alias:@=${process.cwd()}`,
      `--alias:@/lib/privacy/widget-consent/vertrag=${join(process.cwd(), 'scripts/privacybee-cmp-widget-consent-s2/anbieter-mock.ts')}`,
      `--alias:@/lib/privacy/privacybee-cmp/produktionspolitik=${join(process.cwd(), 'scripts/privacybee-cmp-widget-consent-s2/politik-mock.ts')}`,
      `--outfile=${ausgabe}`,
    ], { stdio: 'inherit' })
    const text = execFileSync(process.execPath, [ausgabe], { encoding: 'utf8' })
    assert.match(text, /probe ok/)
  })
})
