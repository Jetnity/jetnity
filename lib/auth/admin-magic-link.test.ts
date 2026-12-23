import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

import {
  ADMIN_CALLBACK_WEITER,
  ADMIN_NACH_CALLBACK,
  adminMagicLinkRedirect,
  istAdminCallbackWeiter,
} from '@/lib/auth/admin-magic-link'
import { callbackZielAusSuche } from '@/lib/auth/callback-abschluss'
import { erlaubtesNaechstesZiel, SICHERES_NACH_ANMELDUNG } from '@/lib/auth/naechstes-ziel'

const hier = dirname(fileURLToPath(import.meta.url))

describe('Admin-Magic-Link', () => {
  test('leitet über den bestehenden Callback und legt keine Konten an', () => {
    const login = readFileSync(join(hier, '../../app/(public)/admin/login/actions.ts'), 'utf8')
    assert.equal(adminMagicLinkRedirect('https://jetnity.test'), 'https://jetnity.test/auth/callback?weiter=admin')
    assert.equal(istAdminCallbackWeiter(ADMIN_CALLBACK_WEITER), true)
    assert.equal(istAdminCallbackWeiter('reisen'), false)
    assert.match(login, /shouldCreateUser: false/)
    assert.match(login, /adminMagicLinkRedirect\(site\)/)
    assert.equal(login.includes('shouldCreateUser: true'), false)
    assert.equal(login.includes('emailRedirectTo: `${site}/admin`'), false)
    assert.equal(login.includes('signUp'), false)
  })

  test('Callback bringt den Admin-Weiter-Wert nach /admin, Consumer-next nicht', () => {
    assert.equal(callbackZielAusSuche(new URLSearchParams('weiter=admin')), ADMIN_NACH_CALLBACK)
    assert.equal(callbackZielAusSuche(new URLSearchParams('next=/admin')), SICHERES_NACH_ANMELDUNG)
    assert.equal(erlaubtesNaechstesZiel('/admin'), SICHERES_NACH_ANMELDUNG)
    assert.equal(
      callbackZielAusSuche(new URLSearchParams('weiter=admin&next=/reisen')),
      ADMIN_NACH_CALLBACK,
    )
  })
})
