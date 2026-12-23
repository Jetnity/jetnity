import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, test } from 'node:test'

import { ROUTES_WEG_RATE_GRENZEN, routesWegRateLeeren } from '@/lib/maps/routes-rate-limit'

const ORIGIN = 'https://jetnity.com'
const ENV_KEYS = [
  'VERCEL_ENV',
  'VERCEL_GIT_COMMIT_REF',
  'JETNITY_MAPS_ENABLED',
  'JETNITY_MAPS_ALLOWED_ORIGIN',
  'GOOGLE_MAPS_BROWSER_KEY',
  'GOOGLE_MAPS_MAP_ID',
  'GOOGLE_MAPS_ROUTES_SERVER_KEY',
] as const

const authStand: {
  user: { id: string; is_anonymous: boolean } | null
  error: { name?: string; status?: number; message?: string } | null
  werfen: boolean
} = { user: null, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' }, werfen: false }

function kartenEnvSetzen() {
  process.env.VERCEL_ENV = 'production'
  process.env.VERCEL_GIT_COMMIT_REF = 'main'
  process.env.JETNITY_MAPS_ENABLED = 'true'
  process.env.JETNITY_MAPS_ALLOWED_ORIGIN = ORIGIN
  process.env.GOOGLE_MAPS_BROWSER_KEY = 'test-browser-value-private'
  process.env.GOOGLE_MAPS_MAP_ID = '12345678abcdef00'
  process.env.GOOGLE_MAPS_ROUTES_SERVER_KEY = 'test-routes-server-key'
}

function anfrage(opts: {
  body?: unknown
  origin?: string | null
  site?: string | null
  contentType?: string | null
  cookie?: string
  ip?: string
  raw?: string
} = {}) {
  const headers = new Headers()
  if (opts.origin !== null) headers.set('origin', opts.origin ?? ORIGIN)
  if (opts.site !== null) headers.set('sec-fetch-site', opts.site ?? 'same-origin')
  if (opts.contentType !== null) headers.set('content-type', opts.contentType ?? 'application/json')
  if (opts.cookie) headers.set('cookie', opts.cookie)
  headers.set('x-forwarded-for', opts.ip ?? '203.0.113.10')
  const body = opts.raw ?? JSON.stringify(opts.body ?? {
    von: { lat: 48.8566, lng: 2.3522 },
    nach: { lat: 48.8606, lng: 2.3376 },
    mode: 'WALK',
  })
  return new Request(`${ORIGIN}/api/reisekarte/weg`, { method: 'POST', headers, body })
}

describe('POST /api/reisekarte/weg', () => {
  const vorher = ENV_KEYS.map((key) => process.env[key])

  beforeEach(() => {
    kartenEnvSetzen()
    routesWegRateLeeren()
    authStand.user = null
    authStand.error = { name: 'AuthSessionMissingError', message: 'Auth session missing!' }
    authStand.werfen = false
  })

  afterEach(() => {
    ENV_KEYS.forEach((key, i) => {
      if (vorher[i] === undefined) delete process.env[key]
      else process.env[key] = vorher[i]
    })
    routesWegRateLeeren()
  })

  test('Gast ohne Sitzung darf rechnen, ungültige Sitzung und Missbrauch werden vor Google gestoppt', async (t) => {
    t.mock.module(new URL('../supabase/server.ts', import.meta.url), {
      namedExports: {
        createRouteHandlerClient: async () => {
          if (authStand.werfen) throw new Error('auth unavailable')
          return {
            auth: {
              getUser: async () => ({ data: { user: authStand.user }, error: authStand.error }),
            },
          }
        },
      },
    })
    const { POST } = await import('../../app/api/reisekarte/weg/route')
    const google = t.mock.method(globalThis, 'fetch', async () => Response.json({
      routes: [{
        distanceMeters: 850,
        duration: '640s',
        polyline: { encodedPolyline: 'abcd' },
        warnings: [],
      }],
    }))

    process.env.JETNITY_MAPS_ENABLED = 'false'
    assert.equal((await POST(anfrage())).status, 404)
    kartenEnvSetzen()

    assert.equal((await POST(anfrage({ origin: 'https://evil.example' }))).status, 403)
    assert.equal((await POST(anfrage({ site: 'cross-site' }))).status, 403)
    assert.equal((await POST(anfrage({ contentType: 'text/plain' }))).status, 415)
    assert.equal((await POST(anfrage({ body: { von: { lat: 91, lng: 2 }, nach: { lat: 48, lng: 2 }, mode: 'WALK' } }))).status, 400)
    assert.equal((await POST(anfrage({ body: { von: { lat: 48.8, lng: 2.3 }, nach: { lat: 48.8, lng: 2.3 }, mode: 'WALK' } }))).status, 400)
    assert.equal((await POST(anfrage({ raw: '{kein-json' }))).status, 400)
    assert.equal((await POST(anfrage({ raw: 'x'.repeat(2000) }))).status, 413)

    authStand.error = { name: 'AuthApiError', status: 403, message: 'invalid JWT' }
    assert.equal((await POST(anfrage({ cookie: 'sb-test-auth-token=ungueltig' }))).status, 401)
    authStand.error = { name: 'AuthApiError', status: 401, message: 'invalid JWT' }
    assert.equal((await POST(anfrage({ cookie: 'sb-test-auth-token=ungueltig' }))).status, 401)
    authStand.error = { name: 'AuthApiError', status: 401, message: 'JWT expired' }
    assert.equal((await POST(anfrage({ cookie: 'sb-test-auth-token=abgelaufen' }))).status, 401)
    authStand.error = { name: 'AuthApiError', status: 401, message: 'invalid claim' }
    assert.equal((await POST(anfrage({ cookie: 'sb-test-auth-token=claim' }))).status, 401)
    authStand.error = { name: 'AuthRetryableFetchError', status: 503, message: 'Auth unavailable' }
    assert.equal((await POST(anfrage())).status, 503)
    authStand.werfen = true
    assert.equal((await POST(anfrage())).status, 503)
    authStand.werfen = false
    authStand.error = { name: 'AuthSessionMissingError', message: 'Auth session missing!' }

    assert.equal(google.mock.callCount(), 0)

    const gast = await POST(anfrage())
    assert.equal(gast.status, 200)
    assert.equal(google.mock.callCount(), 1)
    const payload = await gast.json() as { path: string; meters: number }
    assert.equal(payload.path, 'abcd')
    assert.equal(payload.meters, 850)

    authStand.user = { id: 'konto-1', is_anonymous: false }
    authStand.error = null
    const konto = await POST(anfrage({ ip: '203.0.113.11' }))
    assert.equal(konto.status, 200)
    assert.equal(google.mock.callCount(), 2)

    routesWegRateLeeren()
    google.mock.resetCalls()
    authStand.user = null
    authStand.error = { name: 'AuthSessionMissingError', message: 'Auth session missing!' }
    for (let i = 0; i < ROUTES_WEG_RATE_GRENZEN.suchenJeFenster; i++) {
      assert.equal((await POST(anfrage({ ip: '198.51.100.7' }))).status, 200)
    }
    const gesperrt = await POST(anfrage({ ip: '198.51.100.7' }))
    assert.equal(gesperrt.status, 429)
    assert.ok(Number(gesperrt.headers.get('retry-after')) > 0)
    assert.equal(google.mock.callCount(), ROUTES_WEG_RATE_GRENZEN.suchenJeFenster)
  })
})
