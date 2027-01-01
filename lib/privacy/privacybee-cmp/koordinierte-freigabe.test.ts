import assert from 'node:assert/strict'
import { test } from 'node:test'

import { flugDatenschutzErlaubt } from '@/lib/providers/travelpayouts/rahmen'
import { FLUG_INLINE_P2_RELEASE_AUTHORIZED } from '@/lib/providers/travelpayouts/freigabe'
import { runTestBootstrap } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { VENDOR_SCRIPT_EXECUTION_AUTHORIZED } from '../widget-consent/vertrag'
import { flightCmpApi, productionBootstrapSource, providerCmpApi, widgetCmpApi } from './bootstrap'
import { requestProductionExecution } from './produktion'
import { CMP_BANNER_RELEASE_AUTHORIZED, CMP_CATEGORIES, CMP_OPTIONAL_CATEGORIES, CMP_RELEASE_AUTHORIZED } from './vertrag'

test('Auslieferungsstand ohne Modulattrappen trennt Flüge von allen übrigen Anbietern', t => {
  assert.deepEqual([
    CMP_BANNER_RELEASE_AUTHORIZED, CMP_RELEASE_AUTHORIZED, FLUG_INLINE_P2_RELEASE_AUTHORIZED,
    VENDOR_SCRIPT_EXECUTION_AUTHORIZED,
  ], [true, true, true, false])
  for (const key of ['window', 'document', 'location', '__jetnityCmp']) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const values = Object.fromEntries(CMP_CATEGORIES.map(key => [key, true]))
  let explicit = false
  const api = {
    getAllConsents: () => values,
    getConsent: (key: string) => values[key],
    hasExplicitConsent: () => explicit,
  }
  const erlaubt = () => flugDatenschutzErlaubt(flightCmpApi())
  const banner = runTestBootstrap(productionBootstrapSource(''), api)
  assert.equal(banner.scripts.length, 1)
  assert.equal(flightCmpApi(), undefined)
  banner.scripts[0]!.onload()
  assert.equal(flightCmpApi(), undefined)
  banner.ready()
  assert.equal(erlaubt(), false)
  explicit = true
  assert.equal(erlaubt(), true)
  assert.equal(providerCmpApi(), undefined)
  assert.equal(widgetCmpApi(), undefined)
  for (const id of ['twelvego', 'discovercars'] as const) {
    assert.equal(requestProductionExecution(id, 'koordinierte-freigabe'), null)
  }
  assert.equal(CMP_OPTIONAL_CATEGORIES.length, 5)
  for (const key of CMP_OPTIONAL_CATEGORIES) {
    values[key] = false
    assert.equal(erlaubt(), false, key)
    values[key] = true
  }
  assert.equal(erlaubt(), true)
  banner.scripts[0]!.onerror()
  assert.equal(erlaubt(), false)
  const denied = runTestBootstrap(productionBootstrapSource('aus'), api)
  denied.ready()
  assert.equal(denied.scripts.length, 0)
  assert.equal(flightCmpApi(), undefined)
})
