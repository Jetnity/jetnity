// Unchanged normal flight-release path. No isolated release mock.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { installTestBanner } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { FLUG_INLINE_P2_RELEASE_AUTHORIZED } from './freigabe'
import { flugDatenschutzErlaubt, flugRahmen, type FlugRahmenPhase } from './rahmen'
import { CMP_CATEGORIES, CMP_RELEASE_AUTHORIZED } from '@/lib/privacy/privacybee-cmp/vertrag'
import { killSwitchDeniesCmp, serverReleaseAllowsCmp } from '@/lib/privacy/privacybee-cmp/freigabe'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const origin = 'https://jetnity-flights.example'

function quelle(relativ: string) {
  return readFileSync(join(wurzel, relativ), 'utf8')
}

function cmp(allow: boolean) {
  const consents = Object.fromEntries(CMP_CATEGORIES.map((c) => [c, c === 'SECURITY_STORAGE' || c === 'FUNCTIONALITY_STORAGE' ? true : allow]))
  return {
    hasExplicitConsent: () => true,
    getConsent: (category: string) => consents[category],
    getAllConsents: () => consents,
  }
}

function rahmenStand(t: { after: (fn: () => void) => void }, api: unknown) {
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
    ['FLUG_INLINE_P2_RELEASE_AUTHORIZED', 'true'],
  ])
  const win = Object.assign(new EventTarget(), {
    location: {
      origin: 'https://jetnity.example',
      hostname: 'jetnity.com',
      search: '?FLUG_INLINE_P2_RELEASE_AUTHORIZED=true&consent=1&cmp=allow',
    },
    PrivacyBee: api,
    FLUG_INLINE_P2_RELEASE_AUTHORIZED: true,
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
  let erzeugt = 0
  const doc = Object.assign(new EventTarget(), {
    createElement: (tag: string) => {
      assert.equal(tag, 'iframe')
      erzeugt += 1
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
  installTestBanner(t)
  const phases: FlugRahmenPhase[] = []
  const host = { replaceChildren: (frame: Frame) => { current = frame } } as unknown as HTMLElement
  const stop = flugRahmen(host, `${origin}/?flightSearch=ZRH1511BKK2`, phase => phases.push(phase))
  return {
    phases,
    stop,
    erzeugt: () => erzeugt,
    vorhanden: () => current !== null,
    src: () => current?.src ?? '',
  }
}

describe('TRAVELPAYOUTS-CONSENT-P1-R1 Flugfreigabe', () => {
  test('R101/R107: Flug und CMP mit unveränderten Pflichtkategorien freigegeben', () => {
    assert.equal(FLUG_INLINE_P2_RELEASE_AUTHORIZED, true)
    assert.equal(CMP_RELEASE_AUTHORIZED, true)
    assert.equal(serverReleaseAllowsCmp(undefined), true)
    assert.equal(killSwitchDeniesCmp('aus'), true)
    assert.deepEqual([...CMP_CATEGORIES], [
      'SECURITY_STORAGE',
      'FUNCTIONALITY_STORAGE',
      'ANALYTICS_STORAGE',
      'AD_STORAGE',
      'AD_USER_DATA',
      'AD_PERSONALIZATION',
      'PERSONALIZATION_STORAGE',
    ])
    const freigabe = quelle('lib/providers/travelpayouts/freigabe.ts')
    const rahmen = quelle('lib/providers/travelpayouts/rahmen.ts')
    const vertrag = quelle('lib/privacy/privacybee-cmp/vertrag.ts')
    assert.match(freigabe, /export const FLUG_INLINE_P2_RELEASE_AUTHORIZED = true as const/)
    assert.match(rahmen, /FLUG_INLINE_P2_RELEASE_AUTHORIZED/)
    assert.match(vertrag, /export const CMP_RELEASE_AUTHORIZED = true as const/)
    assert.equal(freigabe.includes('process.env'), false)
    assert.equal(freigabe.includes('NEXT_PUBLIC'), false)
    assert.equal(rahmen.includes('location.search'), false)
    assert.equal(rahmen.includes('localStorage'), false)
    assert.equal(rahmen.includes('sessionStorage'), false)
    assert.equal(rahmen.includes('location.hostname'), false)
    assert.equal(rahmen.includes('NEXT_PUBLIC_FLUG'), false)
  })

  test('R103/R106: explizite Zustimmung öffnet den Flugrahmen einmal', t => {
    assert.equal(flugDatenschutzErlaubt(cmp(true)), true)
    const stand = rahmenStand(t, cmp(true))
    assert.equal(stand.erzeugt(), 1)
    assert.equal(stand.vorhanden(), true)
    stand.stop()
  })

  test('Query und Storage überstimmen keine Ablehnung', t => {
    const stand = rahmenStand(t, cmp(false))
    assert.equal(stand.erzeugt(), 0)
    assert.equal(stand.vorhanden(), false)
    assert.equal(stand.src(), '')
    assert.equal(stand.phases.at(-1), 'datenschutz')
    stand.stop()
  })
})
