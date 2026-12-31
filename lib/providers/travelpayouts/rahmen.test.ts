import assert from 'node:assert/strict'
import { before, mock, test } from 'node:test'

import { installTestBanner } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import type { FlugRahmenPhase } from './rahmen'

let FLUG_HOEHE_MAX: number
let FLUG_HOEHE_MIN: number
let flugRahmen: typeof import('./rahmen').flugRahmen
let flugRahmenHoehe: typeof import('./rahmen').flugRahmenHoehe
let flugRahmenHoeheUeberlauf: typeof import('./rahmen').flugRahmenHoeheUeberlauf
let flugRahmenNachricht: typeof import('./rahmen').flugRahmenNachricht

before(async () => {
  mock.module(new URL('./freigabe.ts', import.meta.url).href, {
    namedExports: { FLUG_INLINE_P2_RELEASE_AUTHORIZED: true },
  })
  const rahmen = await import('./rahmen')
  FLUG_HOEHE_MAX = rahmen.FLUG_HOEHE_MAX
  FLUG_HOEHE_MIN = rahmen.FLUG_HOEHE_MIN
  flugRahmen = rahmen.flugRahmen
  flugRahmenHoehe = rahmen.flugRahmenHoehe
  flugRahmenHoeheUeberlauf = rahmen.flugRahmenHoeheUeberlauf
  flugRahmenNachricht = rahmen.flugRahmenNachricht
})

const origin = 'https://jetnity-flights.example'
const source = {} as Window

function ereignis(data: unknown, patch: { origin?: string; source?: Window | null } = {}) {
  return {
    source: patch.source === undefined ? source : patch.source,
    origin: patch.origin ?? origin,
    data,
  }
}

test('height messages require exact source, origin, integer bounds and a rising sequence field', () => {
  const gut = ereignis({
    type: 'jetnity-flight-widget',
    status: 'hoehe',
    hoehe: 1280,
    seq: 1,
  })
  assert.deepEqual(flugRahmenHoehe(gut, source, origin), { hoehe: 1280, seq: 1 })
  assert.equal(flugRahmenNachricht(gut, source, origin), null)
  assert.equal(flugRahmenHoehe(ereignis(gut.data, { source: {} as Window }), source, origin), null)
  assert.equal(flugRahmenHoehe(ereignis(gut.data, { origin: 'https://attacker.example' }), source, origin), null)
  assert.equal(flugRahmenHoehe(ereignis(gut.data, { source: null }), source, origin), null)
})

test('implausible, stale-shaped or extra height payloads are rejected', () => {
  const basis = { type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 900, seq: 2 }
  for (const data of [
    { ...basis, hoehe: FLUG_HOEHE_MIN - 1 },
    { ...basis, hoehe: FLUG_HOEHE_MAX + 1 },
    { ...basis, hoehe: 900.5 },
    { ...basis, hoehe: Number.NaN },
    { ...basis, hoehe: Number.POSITIVE_INFINITY },
    { ...basis, hoehe: '900' },
    { ...basis, seq: 0 },
    { ...basis, seq: 1.2 },
    { ...basis, extra: true },
    { type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 900 },
    { type: 'jetnity-flight-widget', status: 'bereit', hoehe: 900, seq: 1 },
    { type: 'other', status: 'hoehe', hoehe: 900, seq: 1 },
  ])
    assert.equal(flugRahmenHoehe(ereignis(data), source, origin), null, JSON.stringify(data))
  assert.deepEqual(
    flugRahmenHoehe(ereignis({ ...basis, hoehe: FLUG_HOEHE_MIN, seq: 1 }), source, origin),
    { hoehe: FLUG_HOEHE_MIN, seq: 1 },
  )
  assert.deepEqual(
    flugRahmenHoehe(ereignis({ ...basis, hoehe: FLUG_HOEHE_MAX, seq: 9 }), source, origin),
    { hoehe: FLUG_HOEHE_MAX, seq: 9 },
  )
})

test('a height above the contract cap is overflow, not a usable clipped height', () => {
  const basis = { type: 'jetnity-flight-widget', status: 'hoehe', hoehe: FLUG_HOEHE_MAX + 1, seq: 3 }
  assert.deepEqual(flugRahmenHoeheUeberlauf(ereignis(basis), source, origin), { hoehe: FLUG_HOEHE_MAX + 1, seq: 3 })
  assert.equal(flugRahmenHoehe(ereignis(basis), source, origin), null)
  assert.equal(flugRahmenHoeheUeberlauf(ereignis({ ...basis, hoehe: FLUG_HOEHE_MAX }), source, origin), null)
  assert.equal(flugRahmenHoeheUeberlauf(ereignis({ ...basis, hoehe: 900.5 }), source, origin), null)
  assert.equal(flugRahmenHoeheUeberlauf(ereignis(basis, { origin: 'https://attacker.example' }), source, origin), null)
  assert.equal(flugRahmenHoeheUeberlauf(ereignis({ ...basis, extra: true }), source, origin), null)
})

function rahmenStand(t: { after: (fn: () => void) => void }) {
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
  const storage = new Map<string, string>()
  const consents = {
    SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true,
    ANALYTICS_STORAGE: true, AD_STORAGE: true, AD_USER_DATA: true,
    AD_PERSONALIZATION: true, PERSONALIZATION_STORAGE: true,
  }
  const win = Object.assign(new EventTarget(), {
    location: { origin: 'https://jetnity.example' },
    PrivacyBee: {
      getConsent: (category: string) => consents[category as keyof typeof consents],
      getAllConsents: () => consents,
      hasExplicitConsent: () => true,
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
  installTestBanner(t)
  const phases: FlugRahmenPhase[] = []
  const host = { replaceChildren: (frame: Frame) => { current = frame } } as unknown as HTMLElement
  const stop = flugRahmen(host, `${origin}/?flightSearch=ZRH1511BKK2`, phase => phases.push(phase))
  const frame = current as Frame | null
  assert.ok(frame, 'Ergebnisrahmen fehlt')
  const senden = (data: unknown, patch: { origin?: string; source?: Window | null } = {}) => {
    const event = {
      origin: patch.origin ?? origin,
      source: patch.source === undefined ? frame.contentWindow : patch.source,
      data,
    } as MessageEvent
    for (const listener of listeners.get('message') ?? []) listener(event)
  }
  return { frame, phases, senden, stop, vorhanden: () => current !== null }
}

test('stale or duplicate overflow heights leave a loaded result frame unchanged', t => {
  const stand = rahmenStand(t)
  stand.senden({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 1280, seq: 2 })
  stand.senden({ type: 'jetnity-flight-widget', status: 'bereit' })
  assert.equal(stand.frame.style.height, '1280px')
  assert.equal(stand.frame.dataset.flugHoehe, '1280')
  assert.equal(stand.phases.at(-1), 'bereit')

  stand.senden({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: FLUG_HOEHE_MAX + 1, seq: 1 })
  stand.senden({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: FLUG_HOEHE_MAX + 1, seq: 2 })
  stand.senden({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 1400, seq: 2 })
  stand.senden(
    { type: 'jetnity-flight-widget', status: 'hoehe', hoehe: FLUG_HOEHE_MAX + 1, seq: 9 },
    { origin: 'https://attacker.example' },
  )
  stand.senden(
    { type: 'jetnity-flight-widget', status: 'hoehe', hoehe: FLUG_HOEHE_MAX + 1, seq: 9 },
    { source: {} as Window },
  )

  assert.equal(stand.vorhanden(), true)
  assert.equal(stand.frame.style.height, '1280px')
  assert.equal(stand.frame.dataset.flugHoehe, '1280')
  assert.equal(stand.phases.at(-1), 'bereit')
  assert.equal(stand.phases.includes('hoehe-fehler'), false)
  stand.stop()
})

test('a current valid overflow height still fails closed and removes the frame', t => {
  const stand = rahmenStand(t)
  stand.senden({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 1280, seq: 2 })
  stand.senden({ type: 'jetnity-flight-widget', status: 'bereit' })
  stand.senden({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: FLUG_HOEHE_MAX + 1, seq: 3 })
  assert.equal(stand.vorhanden(), false)
  assert.equal(stand.phases.at(-1), 'hoehe-fehler')
})
