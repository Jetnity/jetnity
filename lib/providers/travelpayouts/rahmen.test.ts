import assert from 'node:assert/strict'
import test from 'node:test'

import {
  FLUG_HOEHE_MAX,
  FLUG_HOEHE_MIN,
  flugRahmenHoehe,
  flugRahmenHoeheUeberlauf,
  flugRahmenNachricht,
} from './rahmen'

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
