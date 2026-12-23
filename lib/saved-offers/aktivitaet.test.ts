import assert from 'node:assert/strict'
import test from 'node:test'

import { gemerkteAktivitaeten } from './aktivitaet'
import type { SavedOffer } from './contract'

const URL_A = 'https://www.getyourguide.com/phuket-city-l187/tour-t411423/'

function eintrag(patch: Partial<SavedOffer>): SavedOffer {
  return {
    id: '11111111-1111-4111-8111-111111111111', source: 'manual', category: 'activity', title: 'Stadtrundgang', url: URL_A,
    destination: 'Phuket', starts_on: null, ends_on: null, starts_at: null, ends_at: null, start_timezone: null, end_timezone: null,
    ...patch,
  } as SavedOffer
}

test('ein Herz erkennt nur undatierte, selbst gemerkte Aktivitäten mit genau diesem Link', () => {
  assert.deepEqual(gemerkteAktivitaeten([eintrag({})]), { [URL_A]: '11111111-1111-4111-8111-111111111111' })
  for (const fremd of [
    { category: 'stay' }, { source: 'discovercars' }, { starts_on: '2027-05-10' }, { ends_on: '2027-05-10' }, { starts_at: '10:00' }, { ends_at: '12:00' },
  ] as Partial<SavedOffer>[]) {
    assert.deepEqual(gemerkteAktivitaeten([eintrag(fremd)]), {}, JSON.stringify(fremd))
  }
})

test('ein datierter eigener Eintrag wird nie durch das Herz der Karte entfernt', () => {
  const ids = gemerkteAktivitaeten([eintrag({ id: '22222222-2222-4222-8222-222222222222', starts_on: '2027-05-10' }), eintrag({})])
  assert.equal(ids[URL_A], '11111111-1111-4111-8111-111111111111')
})
