import assert from 'node:assert/strict'
import test from 'node:test'
import { runTestBootstrap } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { flugDatenschutzErlaubt } from '@/lib/providers/travelpayouts/rahmen'
import { consentApi, flightCmpApi, productionBootstrapSource, providerCmpApi, widgetCmpApi } from './bootstrap'
import { VERZEICHNIS, DIENSTE, ohneServerfreigabe, zweckErfuellt } from './dienste'
import { PRODUCTION_POLICY_TABLE } from './produktionspolitik'
import { readCmpApi } from './schnappschuss'
import { CMP_CATEGORIES, CMP_OPTIONAL_CATEGORIES } from './vertrag'

test('PrivacyBee — every optional subset, with and without an explicit decision, preserves independent releases', t => {
  for (const key of ['window', 'document', 'location', '__jetnityCmp']) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const values = Object.fromEntries(CMP_CATEGORIES.map(key => [key, true]))
  assert.deepEqual(Object.keys(VERZEICHNIS).filter(k => VERZEICHNIS[k as keyof typeof VERZEICHNIS] === 'notwendig'),
    ['vercel', 'supabase', 'privacyBee'])
  assert.deepEqual(DIENSTE.integrationAnalyzer, ['ANALYTICS_STORAGE'])
  assert.equal(DIENSTE.googleMaps, null)
  assert.equal(DIENSTE.openWeather, null)
  let explicit = true
  const api = {
    getAllConsents: () => values,
    getConsent: (key: string) => values[key],
    hasExplicitConsent: () => explicit,
  }
  const banner = runTestBootstrap(productionBootstrapSource(''), api)
  const allowed = () => {
    const current = readCmpApi(consentApi())
    return [zweckErfuellt('googleMaps', current), zweckErfuellt('openWeather', current)]
  }
  assert.deepEqual(allowed(), [false, false])
  banner.scripts[0]!.onload()
  assert.deepEqual(allowed(), [false, false])
  banner.ready()
  assert.deepEqual(allowed(), [false, false])
  assert.deepEqual(DIENSTE.twelveGoWidget, PRODUCTION_POLICY_TABLE.twelvego.requiredOptional)
  assert.equal(PRODUCTION_POLICY_TABLE.discovercars, null)
  assert.equal(ohneServerfreigabe('unsplash'), true)
  assert.equal(ohneServerfreigabe('discoverCars'), true)
  for (const decision of [false, true]) {
    explicit = decision
    for (let mask = 0; mask < 32; mask++) {
      CMP_OPTIONAL_CATEGORIES.forEach((key, i) => { values[key] = Boolean(mask & (1 << i)) })
      const read = readCmpApi(api)
      const all = explicit && mask === 31
      assert.deepEqual(allowed(), [false, false], 'Banner cannot grant map or weather')
      // R3: no caller, including direct policy consumers, can derive a
      // functional choice from ad bits or their coupled personalization bit.
      assert.equal(zweckErfuellt('googleMaps', read), false)
      assert.equal(zweckErfuellt('openWeather', read), false)
      assert.equal(flugDatenschutzErlaubt(flightCmpApi()), all)
      for (const service of ['travelpayouts', 'openStreetMap', 'stay22', 'viator', 'getYourGuide', 'integrationAnalyzer'] as const) {
        assert.equal(zweckErfuellt(service, read), all, service)
      }
      assert.equal(zweckErfuellt('twelveGoWidget', read), decision && values.ANALYTICS_STORAGE)
      assert.equal(zweckErfuellt('twelveGoAffiliate', read), decision && values.AD_STORAGE && values.AD_USER_DATA)
      assert.equal(zweckErfuellt('discoverCars', read), decision && values.AD_STORAGE && values.AD_USER_DATA && values.AD_PERSONALIZATION)
      assert.equal(zweckErfuellt('unsplash', read), false)
      assert.equal(providerCmpApi(), undefined)
      assert.equal(widgetCmpApi(), undefined)
    }
  }
  // Work R2 reported getAllConsents() only, before and after the directory
  // update. Consistent individual reads and explicitness are simulated here.
  assert.equal(VERZEICHNIS.googleMaps, 'Marketing / Media')
  for (const bits of ['1100000', '1110000', '1101111', '1111111']) {
    CMP_CATEGORIES.forEach((key, i) => { values[key] = bits[i] === '1' })
    explicit = true
    const read = readCmpApi(api)
    assert.equal(read.status, 'explicit')
    assert.equal(read.consents.PERSONALIZATION_STORAGE, read.consents.AD_STORAGE)
    assert.deepEqual(allowed(), [false, false], 'No map or weather purpose is explained: ' + bits)
    assert.equal(flugDatenschutzErlaubt(flightCmpApi()), bits === '1111111')
    explicit = false
    assert.equal(readCmpApi(api).status, 'unusable')
    assert.equal(flugDatenschutzErlaubt(flightCmpApi()), false)
  }
  explicit = true
  values.FUNCTIONALITY_STORAGE = false
  assert.deepEqual(allowed(), [false, false])
  values.FUNCTIONALITY_STORAGE = true
  banner.win.PrivacyBee = new Proxy({}, { get() { throw Error('accessor') } })
  assert.deepEqual(allowed(), [false, false])
  assert.equal(readCmpApi(banner.win.PrivacyBee).status, 'unusable')
  banner.win.PrivacyBee = api
  assert.deepEqual(allowed(), [false, false])
  banner.scripts[0]!.onerror()
  assert.deepEqual(allowed(), [false, false])
  const killed = runTestBootstrap(productionBootstrapSource('aus'), api)
  killed.ready()
  assert.equal(killed.scripts.length, 0)
  assert.deepEqual(allowed(), [false, false])
})
