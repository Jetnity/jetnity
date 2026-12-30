// Isolated Travelpayouts consent contract. No live CMP, no provider request.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { before, describe, mock, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { installTestBanner } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { CMP_CATEGORIES, CMP_RELEASE_AUTHORIZED } from '@/lib/privacy/privacybee-cmp/vertrag'
import { killSwitchDeniesCmp, serverReleaseAllowsCmp } from '@/lib/privacy/privacybee-cmp/freigabe'
import type { FlugRahmenPhase } from '@/lib/providers/travelpayouts/rahmen'

let flugDatenschutzErlaubt: typeof import('@/lib/providers/travelpayouts/rahmen').flugDatenschutzErlaubt
let flugRahmen: typeof import('@/lib/providers/travelpayouts/rahmen').flugRahmen

before(async () => {
  mock.module(new URL('../../providers/travelpayouts/freigabe.ts', import.meta.url).href, {
    namedExports: { FLUG_INLINE_P2_RELEASE_AUTHORIZED: true },
  })
  const rahmen = await import('@/lib/providers/travelpayouts/rahmen')
  flugDatenschutzErlaubt = rahmen.flugDatenschutzErlaubt
  flugRahmen = rahmen.flugRahmen
})

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const origin = 'https://jetnity-flights.example'

function quelle(relativ: string) {
  return readFileSync(join(wurzel, relativ), 'utf8')
}

function cmp(allow: boolean, explicit = true) {
  const consents = Object.fromEntries(CMP_CATEGORIES.map((c) => [c, c === 'SECURITY_STORAGE' || c === 'FUNCTIONALITY_STORAGE' ? true : allow]))
  return {
    hasExplicitConsent: () => explicit,
    getConsent: (category: string) => consents[category],
    getAllConsents: () => consents,
  }
}

function rahmenStand(t: { after: (fn: () => void) => void }, api: unknown,
  stand: 'bereit' | 'ohne' | 'kein-ready' | 'kein-load' | 'kill' | 'fehler' | 'nur-banner' | 'nur-anbieter' = 'bereit') {
  class Frame extends EventTarget {
    attributes = new Map<string, string>()
    dataset: Record<string, string> = {}
    style: { height?: string } = {}
    src = ''
    title = ''
    className = ''
    allow = ''
    referrerPolicy = ''
    contentWindow = {} as Window
    setAttribute(name: string, value: string) { this.attributes.set(name, value) }
    remove() { current = null }
  }
  let current: Frame | null = null
  const listeners = new Map<string, Set<(event: MessageEvent) => void>>()
  const storage = new Map<string, string>([
    ['jetnity:flugsuche-cmp-observed', '1'],
    ['jetnity:travelpayouts-consent', '1'],
  ])
  const win = Object.assign(new EventTarget(), {
    location: { origin: 'https://jetnity.example', search: '?consent=1&cmp=allow' },
    PrivacyBee: api,
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value) },
    },
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value) },
    },
    addEventListener(type: string, listener: (event: MessageEvent) => void) {
      const set = listeners.get(type) ?? new Set()
      set.add(listener)
      listeners.set(type, set)
    },
    removeEventListener(type: string, listener: (event: MessageEvent) => void) {
      listeners.get(type)?.delete(listener)
    },
  })
  const doc = Object.assign(new EventTarget(), {
    createElement: (tag: string) => {
      assert.equal(tag, 'iframe')
      current = new Frame()
      return current
    },
  })
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'window', { value: win, configurable: true })
  Object.defineProperty(globalThis, 'document', { value: doc, configurable: true })
  t.after(() => {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow)
    else Reflect.deleteProperty(globalThis, 'window')
    if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  const banner = stand === 'ohne' ? undefined : installTestBanner(t)
  if (banner) {
    if (stand === 'kein-ready') banner.ready = 0
    if (stand === 'kein-load') banner.loaded = 0
    if (stand === 'kill') banner.killDenied = true
    if (stand === 'fehler') Object.assign(banner, { failed: 1 })
    if (stand === 'nur-banner') banner.releaseAllowed = false
    if (stand === 'nur-anbieter') banner.bannerAllowed = false
  }
  const phases: FlugRahmenPhase[] = []
  const host = { replaceChildren: (frame: Frame) => { current = frame } } as unknown as HTMLElement
  const stop = flugRahmen(host, `${origin}/?flightSearch=ZRH1511BKK2`, phase => phases.push(phase))
  return {
    win,
    doc,
    banner,
    phases,
    stop,
    vorhanden: () => current !== null,
    src: () => current?.src ?? '',
    quelleFenster: () => current?.contentWindow ?? null,
    senden: (data: unknown, source?: Window | null) => {
      const frame = current
      const event = {
        origin,
        source: source === undefined ? frame?.contentWindow ?? null : source,
        data,
      } as MessageEvent
      for (const listener of listeners.get('message') ?? []) listener(event)
    },
    consent: (next: unknown) => {
      win.PrivacyBee = next
      doc.dispatchEvent(new Event('privacybee:consent-changed'))
    },
  }
}

describe('TRAVELPAYOUTS-CONSENT-P1 Vertrag', () => {
  test('C01/C02/C03: fehlende, ungültige oder widerrufene Einwilligung sperrt', () => {
    assert.equal(flugDatenschutzErlaubt(undefined), false)
    assert.equal(flugDatenschutzErlaubt(null), false)
    assert.equal(flugDatenschutzErlaubt({}), false)
    assert.equal(flugDatenschutzErlaubt(cmp(true, false)), false)
    assert.equal(flugDatenschutzErlaubt(cmp(false)), false)
    assert.equal(flugDatenschutzErlaubt({
      hasExplicitConsent: () => true,
      getConsent: () => true,
      getAllConsents: () => ({ SECURITY_STORAGE: true }),
    }), false)
    assert.equal(flugDatenschutzErlaubt(cmp(true)), true)
  })

  test('C04: CMP ist freigegeben, der Kill-Switch bleibt wirksam', () => {
    assert.equal(CMP_RELEASE_AUTHORIZED, true)
    assert.equal(serverReleaseAllowsCmp(undefined), true)
    assert.equal(serverReleaseAllowsCmp('aus'), false)
    assert.equal(killSwitchDeniesCmp('aus'), true)
    const vertrag = quelle('lib/privacy/privacybee-cmp/vertrag.ts')
    const bootstrap = quelle('lib/privacy/privacybee-cmp/bootstrap.ts')
    const prefs = quelle('components/privacy/PrivacyBeeCmpPreferences.tsx')
    assert.match(vertrag, /export const CMP_RELEASE_AUTHORIZED = true as const/)
    assert.match(vertrag, /CMP_KILL_SWITCH_AUS = PRIVACYBEE_KILL_SWITCH_AUS/)
    assert.match(bootstrap, /providerRelease: CMP_RELEASE_AUTHORIZED/)
    assert.match(bootstrap, /bannerRelease: CMP_BANNER_RELEASE_AUTHORIZED/)
    assert.match(vertrag, /export const CMP_BANNER_RELEASE_AUTHORIZED = true as const/)
    assert.match(prefs, /bannerReady/)
    assert.doesNotMatch(prefs, /bakedProductionGateAllows/)
  })

  test('C05: Query, Storage und Client-Schalter umgehen die Sperre nicht', t => {
    const stand = rahmenStand(t, undefined)
    assert.equal(stand.vorhanden(), false)
    assert.equal(stand.src(), '')
    assert.equal(stand.phases.at(-1), 'datenschutz')
    const rahmen = quelle('lib/providers/travelpayouts/rahmen.ts')
    assert.equal(rahmen.includes('sessionStorage'), false)
    assert.equal(rahmen.includes('localStorage'), false)
    assert.equal(rahmen.includes('location.search'), false)
    assert.equal(rahmen.includes('missing_api'), false)
  })

  for (const gate of ['ohne', 'kein-ready', 'kein-load', 'kill', 'fehler', 'nur-banner', 'nur-anbieter'] as const) {
    test('R101–R104: direkter Aufruf trotz Flugfreigabe und positiver API gesperrt – ' + gate, t => {
      const stand = rahmenStand(t, cmp(true), gate)
      assert.equal(stand.vorhanden(), false)
      assert.equal(stand.src(), '')
      assert.deepEqual(stand.phases, ['datenschutz'])
    })
  }

  test('R105: später Skriptfehler entfernt den Rahmen auch bei unverändert positiver API', t => {
    const stand = rahmenStand(t, cmp(true))
    assert.ok(stand.banner && stand.vorhanden())
    Object.assign(stand.banner, { failed: 1 })
    stand.doc.dispatchEvent(new Event('jetnity:cmp-script'))
    assert.equal(stand.vorhanden(), false)
    stand.consent(cmp(true))
    assert.equal(stand.vorhanden(), false)
    assert.deepEqual(stand.phases, ['laedt', 'datenschutz'])
  })

  test('C06: positiver Fall nur mit isoliertem CMP-Testmock und isolierter Flugfreigabe', t => {
    const stand = rahmenStand(t, cmp(true))
    assert.equal(stand.vorhanden(), true)
    assert.match(stand.src(), /^https:\/\/jetnity-flights\.example\//)
    assert.equal(stand.phases.at(-1), 'laedt')
  })

  test('C08/C09: Widerruf entfernt den Rahmen, verspätete Meldungen bleiben wirkungslos', t => {
    const stand = rahmenStand(t, cmp(true))
    stand.senden({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 1280, seq: 1 })
    stand.senden({ type: 'jetnity-flight-widget', status: 'bereit' })
    assert.equal(stand.vorhanden(), true)
    const entfernt = stand.quelleFenster()
    stand.consent(cmp(false))
    assert.equal(stand.vorhanden(), false)
    assert.equal(stand.phases.at(-1), 'datenschutz')
    stand.senden({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 1600, seq: 2 }, entfernt)
    stand.senden({ type: 'jetnity-flight-widget', status: 'bereit' }, entfernt)
    stand.senden({ type: 'jetnity-flight-widget', status: 'fehler' }, entfernt)
    assert.equal(stand.vorhanden(), false)
    assert.equal(stand.phases.at(-1), 'datenschutz')
    assert.equal(stand.phases.includes('bereit'), true)
    assert.equal(stand.phases.includes('fehler'), false)
  })

  test('C03: verschwundene oder fehlerhafte CMP-API sperrt einen geladenen Rahmen', t => {
    const stand = rahmenStand(t, cmp(true))
    assert.equal(stand.vorhanden(), true)
    stand.consent(undefined)
    assert.equal(stand.vorhanden(), false)
    assert.equal(stand.phases.at(-1), 'datenschutz')
  })

  test('C11: offizielle Einstellungen nur über die bestehende CMP-Oberfläche', () => {
    const ergebnisse = quelle('components/trips/organisieren/fluege/Flugergebnisse.tsx')
    const prefs = quelle('components/privacy/PrivacyBeeCmpPreferences.tsx')
    assert.match(ergebnisse, /<DatenschutzHinweis>/)
    const hinweis = quelle('components/privacy/DatenschutzHinweis.tsx')
    assert.match(hinweis, /<PrivacyBeeCmpPreferences \/>/)
    assert.doesNotMatch(hinweis, /<button|<input|setConsent|acceptAll/)
    assert.match(ergebnisse, /gültige Einwilligung/)
    assert.equal(ergebnisse.includes('eigene Einwilligung'), false)
    assert.match(prefs, /if \(!visible\) return null/)
    assert.match(prefs, /if \(!bannerReady\(\)\) return false/)
    assert.match(quelle('lib/privacy/privacybee-cmp/bootstrap.ts'), /browserHostIstLizenziert\(location.hostname\)/)
  })
})
