import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { routesWegSitzungAusLookup } from './routes-sitzung'

describe('Routen-Sitzung', () => {
  test('fehlende Sitzung bleibt legitimer Gast', () => {
    assert.deepEqual(routesWegSitzungAusLookup({
      user: null,
      error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' },
    }), { art: 'gast' })
    assert.deepEqual(routesWegSitzungAusLookup({
      user: null,
      error: { name: 'AuthSessionMissingError', status: 401, message: 'Auth session missing!' },
    }), { art: 'gast' })
    assert.deepEqual(routesWegSitzungAusLookup({ user: null, error: null }), { art: 'gast' })
  })

  test('bestätigte Kontositzung wird als Konto erkannt', () => {
    assert.deepEqual(routesWegSitzungAusLookup({
      user: { id: 'konto-1', is_anonymous: false },
      error: null,
    }), { art: 'konto', kennung: 'user:konto-1' })
  })

  test('anonyme Sitzung bleibt Gast und öffnet kein Kontingentkonto', () => {
    assert.deepEqual(routesWegSitzungAusLookup({
      user: { id: 'anon-1', is_anonymous: true },
      error: null,
    }), { art: 'gast' })
  })

  test('ungültige Sitzung und unbestätigte Auth-Zustände bleiben getrennt', () => {
    assert.deepEqual(routesWegSitzungAusLookup({
      user: null,
      error: { name: 'AuthApiError', status: 403, message: 'invalid JWT' },
    }), { art: 'ungueltig' })
    assert.deepEqual(routesWegSitzungAusLookup({
      user: null,
      error: { name: 'AuthApiError', status: 401, message: 'invalid JWT' },
    }), { art: 'ungueltig' })
    assert.deepEqual(routesWegSitzungAusLookup({
      user: null,
      error: { name: 'AuthApiError', status: 401, message: 'JWT expired' },
    }), { art: 'ungueltig' })
    assert.deepEqual(routesWegSitzungAusLookup({
      user: null,
      error: { name: 'AuthApiError', status: 401, message: 'invalid claim' },
    }), { art: 'ungueltig' })
    assert.deepEqual(routesWegSitzungAusLookup({
      user: null,
      error: { status: 401, message: 'unauthorized' },
    }), { art: 'ungueltig' })
    assert.deepEqual(routesWegSitzungAusLookup({
      user: null,
      error: { name: 'AuthRetryableFetchError', status: 503, message: 'Auth unavailable' },
    }), { art: 'unbestaetigt' })
    assert.deepEqual(routesWegSitzungAusLookup({
      user: null,
      error: { message: 'fetch failed' },
    }), { art: 'unbestaetigt' })
  })
})
