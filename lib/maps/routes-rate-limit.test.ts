import { test, describe } from 'node:test'
import assert from 'node:assert/strict'

import {
  ROUTES_WEG_RATE_GRENZEN,
  routesWegErlaubt,
  routesWegRateKennungAus,
  routesWegRateLeeren,
} from '@/lib/maps/routes-rate-limit'

describe('Routen-Rate-Limit', () => {
  test('das Fenster lässt die erlaubte Zahl durch und sperrt danach', async () => {
    routesWegRateLeeren()
    let uhr = 1_000_000
    for (let i = 0; i < ROUTES_WEG_RATE_GRENZEN.suchenJeFenster; i++) {
      assert.equal((await routesWegErlaubt('ip:1', () => uhr)).ok, true)
      uhr += 10
    }
    const gesperrt = await routesWegErlaubt('ip:1', () => uhr)
    assert.equal(gesperrt.ok, false)
    if (!gesperrt.ok) assert.ok(gesperrt.retryAfterSec > 0)
  })

  test('eine andere Kennung bleibt frei', async () => {
    routesWegRateLeeren()
    assert.equal((await routesWegErlaubt('ip:a', () => 1)).ok, true)
    assert.equal((await routesWegErlaubt('ip:b', () => 1)).ok, true)
  })

  test('die IP kommt aus dem ersten X-Forwarded-For-Hop', () => {
    const headers = new Headers({ 'x-forwarded-for': '203.0.113.8, 10.0.0.1' })
    assert.equal(routesWegRateKennungAus(headers), 'ip:203.0.113.8')
  })
})
