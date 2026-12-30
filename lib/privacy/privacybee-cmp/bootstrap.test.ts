import '@/scripts/privacybee-cmp-widget-consent-s2/anbieter-node'
import { getEventListeners } from 'node:events'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'

import { activityWidgetSearch } from '@/lib/activities/widget-konfiguration'
import { installTestBanner, runTestBootstrap } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { bannerReady, buildBootstrapSource, productionBootstrapSource, widgetCmpApi } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { CMP_BANNER_SRC, CMP_CATEGORIES, CMP_WEBSITE_ID } from '@/lib/privacy/privacybee-cmp/vertrag'

function ausfuehren(source: string, hostname: string) {
  const scripts: { src: string }[] = []
  const listeners: string[] = []
  const sandbox: Record<string, unknown> = {
    location: { hostname },
    __jetnityOptionalCalls: 0,
    __jetnityOptionalSawBanner: false,
    __jetnityOptionalStart() {
      sandbox.__jetnityOptionalCalls = Number(sandbox.__jetnityOptionalCalls) + 1
      sandbox.__jetnityOptionalSawBanner = scripts.length > 0
      sandbox.__jetnityListenersAtAttempt = listeners.length
      return true
    },
    document: {
      addEventListener(type: string) { listeners.push(type) },
      querySelector() { return null },
      createElement() {
        const el: { src: string; async: boolean; setAttribute: () => void } = {
          src: '',
          async: true,
          setAttribute() {},
        }
        return el
      },
      head: { appendChild(el: { src: string }) { scripts.push(el) } },
      documentElement: { appendChild(el: { src: string }) { scripts.push(el) } },
    },
  }
  sandbox.window = sandbox
  runInNewContext(source, sandbox)
  const root = sandbox.__jetnityCmp as {
    bannerAllowed?: boolean
    releaseAllowed?: boolean
    phase?: string
    scripts?: number
    booted?: number
    order?: string
    optionalAttempt?: string
    listeners?: number
  }
  return {
    scripts,
    listeners,
    root,
    calls: sandbox.__jetnityOptionalCalls,
    sawBanner: sandbox.__jetnityOptionalSawBanner,
    listenersAtAttempt: sandbox.__jetnityListenersAtAttempt,
  }
}

describe('cmp bootstrap ausfuehrung', () => {
  test('D0R102: der gesicherte Inline-Bootstrap steht einmal am Anfang des Layout-Heads', () => {
    const layout = readFileSync('app/layout.tsx', 'utf8')
    assert.match(layout, /<head>\s*<script id="jetnity-cmp-bootstrap" dangerouslySetInnerHTML=\{\{ __html: CMP_BOOTSTRAP \}\} \/>/)
    assert.equal(layout.match(/id="jetnity-cmp-bootstrap"/g)?.length, 1)
    assert.match(layout, /const CMP_BOOTSTRAP = productionBootstrapSource\(\)/)
  })

  test('R101/R102: ohne vollständigen Bootstrap wird selbst eine vorhandene API nicht gelesen', t => {
    const old = Object.getOwnPropertyDescriptor(globalThis, 'window')
    const api = {}
    let reads = 0
    const win = { get PrivacyBee() { reads++; return api } }
    Object.defineProperty(globalThis, 'window', { value: win, configurable: true })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, 'window', old)
      else Reflect.deleteProperty(globalThis, 'window')
    })
    assert.equal(widgetCmpApi(), undefined)
    const banner = installTestBanner(t)
    const original = { ...banner }
    for (const key of Object.keys(original)) {
      Reflect.deleteProperty(banner, key)
      assert.equal(widgetCmpApi(), undefined, key)
      Object.assign(banner, original)
    }
    for (const patch of [{ loaded: true }, { ready: '1' }, { killDenied: true }, { scripts: 2 }, { failed: 1 }]) {
      Object.assign(banner, patch)
      assert.equal(widgetCmpApi(), undefined)
      Object.assign(banner, original)
      Reflect.deleteProperty(banner, 'failed')
    }
    location.hostname = 'www.jetnity.com'
    assert.equal(widgetCmpApi(), undefined)
    location.hostname = 'jetnity.com'
    banner.releaseAllowed = false
    assert.equal(bannerReady(), true)
    assert.equal(widgetCmpApi(), undefined)
    assert.equal(reads, 0)
    banner.releaseAllowed = true
    assert.equal(widgetCmpApi(), api)
    assert.equal(reads, 1)
    Object.defineProperty(win, 'PrivacyBee', { get() { throw new Error('API nicht lesbar') } })
    assert.equal(widgetCmpApi(), undefined)
  })

  test('CMP-R105-F1: Widerruf überlebt Snapshot, Abmeldung und erneuten Einstieg nur für die beendete Suche', t => {
    for (const key of ['window', 'document', 'location', '__jetnityCmp']) {
      const previous = Object.getOwnPropertyDescriptor(globalThis, key)
      t.after(() => {
        if (previous) Object.defineProperty(globalThis, key, previous)
        else Reflect.deleteProperty(globalThis, key)
      })
    }
    const values = Object.fromEntries(CMP_CATEGORIES.map(key => [key, true]))
    const api = {
      getAllConsents: () => values, getConsent: (key: string) => values[key], hasExplicitConsent: () => true,
    }
    const banner = runTestBootstrap(buildBootstrapSource({ release: true, killDenied: false }), api)
    const entry = 'synthetic-trip/one'
    const old = activityWidgetSearch(entry)
    const observations: string[] = []
    const stop = old.subscribe(() => observations.push(old.read()))
    assert.equal(old.read(), 'waiting')
    banner.scripts[0]!.onload()
    banner.ready()
    assert.equal(old.read(), 'active')
    values.ANALYTICS_STORAGE = false
    banner.changed()
    stop()
    const denied = activityWidgetSearch(entry, true)
    values.ANALYTICS_STORAGE = true
    banner.changed()
    assert.deepEqual(observations, ['waiting', 'active', 'retired'])
    assert.equal(widgetCmpApi(), api)
    assert.equal(old.read(), 'retired')
    assert.equal(denied.read(), 'retired')
    assert.equal(activityWidgetSearch(entry).read(), 'retired')
    assert.equal(activityWidgetSearch('synthetic-trip/two').read(), 'active')
    const fresh = activityWidgetSearch(entry, true)
    assert.equal(fresh.read(), 'active')
    assert.equal(old.read(), 'retired')
    // Even a plain read observing API loss ends only that search.
    banner.win.PrivacyBee = undefined
    assert.equal(fresh.read(), 'retired')
    banner.win.PrivacyBee = api
    assert.equal(fresh.read(), 'retired')
    assert.equal(activityWidgetSearch(entry, true).read(), 'active')
  })

  test('CMP-R105-F2: ein Dokumentbeobachter überlebt die letzte Abmeldung und endet mit dem Widerruf', t => {
    for (const key of ['window', 'document', 'location', '__jetnityCmp']) {
      const previous = Object.getOwnPropertyDescriptor(globalThis, key)
      t.after(() => {
        if (previous) Object.defineProperty(globalThis, key, previous)
        else Reflect.deleteProperty(globalThis, key)
      })
    }
    const values = Object.fromEntries(CMP_CATEGORIES.map(key => [key, true]))
    const banner = runTestBootstrap(buildBootstrapSource({ release: true, killDenied: false }), {
      getAllConsents: () => values, getConsent: (key: string) => values[key], hasExplicitConsent: () => true,
    })
    banner.scripts[0]!.onload()
    banner.ready()
    const listeners = () => getEventListeners(document, 'privacybee:consent-changed').length
    const baseline = listeners()
    const entry = 'restored-trip/stage'
    const old = activityWidgetSearch(entry)
    for (let i = 0; i < 20; i++) {
      const search = i === 0 ? old : activityWidgetSearch(entry, true)
      const other = activityWidgetSearch('independent/' + i)
      assert.equal(search.read(), 'active')
      assert.equal(other.read(), 'active')
      let notified = 0
      const stop = search.subscribe(() => notified++)
      assert.equal(listeners(), baseline + 2)
      stop()
      assert.equal(listeners(), baseline + 1)
      values.ANALYTICS_STORAGE = false
      banner.changed()
      assert.equal(listeners(), baseline)
      values.ANALYTICS_STORAGE = true
      banner.changed()
      assert.equal(notified, 0)
      assert.equal(activityWidgetSearch(entry).read(), 'retired')
      assert.equal(old.read(), 'retired')
      assert.equal(search.read(), 'retired')
      assert.equal(other.read(), 'retired')
      assert.equal(listeners(), baseline)
    }
  })

  test('Banner und Anbieterausführung sind unabhängig, der Produktstand gibt Banner und CMP frei', () => {
    for (const bannerRelease of [true, false]) for (const providerRelease of [true, false]) {
      const source = buildBootstrapSource({ bannerRelease, providerRelease, killDenied: false })
      const { root, scripts } = ausfuehren(source, 'jetnity.com')
      assert.equal(root.bannerAllowed, bannerRelease)
      assert.equal(root.releaseAllowed, providerRelease)
      assert.equal(scripts.length, Number(bannerRelease))
      assert.equal(Reflect.set(root, 'releaseAllowed', !providerRelease), false)
    }
    const product = ausfuehren(productionBootstrapSource(''), 'jetnity.com')
    assert.equal(product.root.bannerAllowed, true)
    assert.equal(product.root.releaseAllowed, true)
    assert.equal(product.scripts.length, 1)
  })

  test('Freigabe wahr und Kill-Switch aus setzt auf jetnity.com kein Skript', () => {
    const text = buildBootstrapSource({ release: true, killDenied: true })
    const lauf = ausfuehren(text, 'jetnity.com')
    assert.equal(lauf.scripts.length, 0)
    assert.equal(lauf.root.phase, 'denied')
    assert.equal(lauf.listeners.includes('privacybee:ready'), true)
    assert.equal(lauf.calls, 1)
    assert.equal(lauf.root.optionalAttempt, 'blocked')
    assert.equal(lauf.root.order, 'listeners-before-optional')
    assert.equal(lauf.listenersAtAttempt, 2)
    assert.equal(lauf.sawBanner, false)
    assert.equal(text.includes('optionalAttempt="ran"'), false)
    assert.equal(text.includes('acceptAll'), false)
    assert.equal(text.indexOf('addEventListener') < text.indexOf('__jetnityOptionalStart'), true)
    assert.equal(text.indexOf('__jetnityOptionalStart') < text.indexOf('createElement'), true)
  })

  test('Freigabe falsch, Kill aus, und unlizenzierte Hosts bleiben ohne Skript', () => {
    assert.equal(ausfuehren(buildBootstrapSource({ release: false, killDenied: false }), 'jetnity.com').scripts.length, 0)
    assert.equal(ausfuehren(buildBootstrapSource({ release: true, killDenied: false }), 'www.jetnity.com').scripts.length, 0)
    assert.equal(ausfuehren(buildBootstrapSource({ release: true, killDenied: false }), 'widgets.jetnity.com').scripts.length, 0)
    assert.equal(ausfuehren(buildBootstrapSource({ release: true, killDenied: false }), '127.0.0.1').scripts.length, 0)
    const prod = productionBootstrapSource('aus')
    const prodLauf = ausfuehren(prod, 'jetnity.com')
    assert.equal(prodLauf.scripts.length, 0)
    assert.equal(prodLauf.calls, 1)
    assert.equal(prodLauf.root.optionalAttempt, 'blocked')
    assert.equal(prod.includes('true===true'), true)
  })

  test('D0R101/102/106: beide Listener vor dem einzigen korrekt konfigurierten Banner im Head', () => {
    const text = buildBootstrapSource({ release: true, killDenied: false })
    const listeners: string[] = []
    const attributes = new Map<string, string>()
    const scripts: string[] = []
    const sandbox: Record<string, unknown> = {
      location: { hostname: 'jetnity.com' },
      document: {
        addEventListener(type: string) { listeners.push(type) },
        querySelector() { return null },
        createElement(tag: string) {
          assert.equal(tag, 'script')
          return { src: '', async: true, setAttribute: (key: string, value: string) => attributes.set(key, value) }
        },
        head: {
          appendChild(el: { src: string; async: boolean }) {
            assert.deepEqual(listeners, ['privacybee:ready', 'privacybee:consent-changed'])
            assert.equal(el.async, false)
            assert.deepEqual(Object.fromEntries(attributes), {
              'data-website-id': CMP_WEBSITE_ID,
              'data-jetnity-cmp': 'banner',
            })
            scripts.push(el.src)
          },
        },
      },
    }
    sandbox.window = sandbox
    runInNewContext(text, sandbox)
    runInNewContext(text, sandbox)
    assert.deepEqual(scripts, [CMP_BANNER_SRC])
    assert.equal(listeners.length, 2)
  })
})
