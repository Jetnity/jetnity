import assert from 'node:assert/strict'
import { test } from 'node:test'

import { airaloP1AffiliateUmwandeln } from '@/lib/providers/airalo/affiliate'
import { airaloP1FeedLesen, airaloP1Provider } from '@/lib/providers/airalo/port'

test('Provider-Port und Feed bleiben ohne Anfrage und ohne Schema', () => {
  const antwort = airaloP1Provider().angeboteLesen('JP')
  assert.equal(antwort.angefragt, false)
  assert.deepEqual(antwort.angebote, [])
  assert.equal(airaloP1FeedLesen().schema, null)
  assert.equal(airaloP1AffiliateUmwandeln('https://www.airalo.com/x').href, null)
})
