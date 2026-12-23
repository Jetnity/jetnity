import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { routesWegHatAuthCookie } from './routes-sitzung'

describe('Routen-Sitzung', () => {
  test('erkennt Supabase-Auth-Cookies und ignoriert fremde Cookies', () => {
    assert.equal(routesWegHatAuthCookie(new Headers({ cookie: 'sb-abc-auth-token=xyz' })), true)
    assert.equal(routesWegHatAuthCookie(new Headers({ cookie: 'theme=light; sb-abc-auth-token.0=xyz' })), true)
    assert.equal(routesWegHatAuthCookie(new Headers({ cookie: 'theme=light' })), false)
    assert.equal(routesWegHatAuthCookie(new Headers()), false)
  })
})
