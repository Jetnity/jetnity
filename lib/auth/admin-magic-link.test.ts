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
import { decideAdminAccess } from '@/lib/auth/admin-access'
import {
  applyAdminAal,
  entscheideAdminLoginFortgang,
  parseAalLookup,
  ADMIN_STEP_UP_PFAD,
} from '@/lib/auth/admin-aal'
import { callbackZielAusSuche, PASSWORT_AKTUALISIEREN } from '@/lib/auth/callback-abschluss'
import { erlaubtesNaechstesZiel, SICHERES_NACH_ANMELDUNG } from '@/lib/auth/naechstes-ziel'

const hier = dirname(fileURLToPath(import.meta.url))
const lese = (relativ: string) => readFileSync(join(hier, relativ), 'utf8')

const USER = { id: 'konto-1', email: 'chef@jetnity.com' }
const rolle = decideAdminAccess({
  user: USER,
  lookup: { status: 'ok', role: 'admin' },
  allowlist: new Set<string>(),
})
const zuNiedrig = decideAdminAccess({
  user: USER,
  lookup: { status: 'ok', role: 'user' },
  allowlist: new Set<string>(),
})
const aal1 = parseAalLookup({ currentLevel: 'aal1', nextLevel: 'aal2' })
const aal2 = parseAalLookup({ currentLevel: 'aal2', nextLevel: 'aal2' })
const aalKaputt = parseAalLookup(null, { message: 'mfa unavailable' })
const rolleAal1 = applyAdminAal(rolle, aal1)
const rolleAal2 = applyAdminAal(rolle, aal2)
const ohneRolle = applyAdminAal(zuNiedrig, aal2)
const aalAusfall = applyAdminAal(rolle, aalKaputt)

describe('Admin-Magic-Link', () => {
  test('leitet über den bestehenden Callback und legt keine Konten an', () => {
    const login = lese('../../app/(public)/admin/login/actions.ts')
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

  test('öffentliche Magic-Link-Antwort enumeriert kein Konto', () => {
    const login = lese('../../app/(public)/admin/login/actions.ts')
    const seite = lese('../../app/(public)/admin/login/page.tsx')
    const magic = login.slice(login.indexOf('export async function sendMagicLinkAction'))
    assert.match(magic, /return \{ ok: true, magicSent: true \}/)
    assert.equal(magic.includes('nicht freigegeben'), false)
    assert.equal(magic.includes('kein Konto'), false)
    assert.equal(magic.includes('shouldCreateUser: true'), false)
    assert.match(seite, /Magic Link gesendet\. Bitte E-Mail prüfen\./)
    assert.equal(seite.includes('existiert'), false)
  })

  test('nach dem Callback bleibt die zentrale Admin-Authority und AAL2-Pflicht', () => {
    const layout = lese('../../app/(admin)/layout.tsx')
    const guard = lese('./admin-guard.ts')
    const mfa = lese('../../app/(public)/admin/mfa/page.tsx')
    assert.match(layout, /requireAdminPage\(\{ surface: 'admin-bereich' \}\)/)
    assert.match(guard, /evaluateAdminAccess/)
    assert.match(guard, /applyAdminAal/)
    assert.match(guard, /if \(decision\.denial === 'aal2-required'\) redirect\(ADMIN_STEP_UP_PFAD\)/)
    assert.match(mfa, /aal2-required/)
    assert.equal(ADMIN_STEP_UP_PFAD, '/admin/mfa')

    assert.equal(rolleAal2.allowed, true)
    assert.deepEqual(entscheideAdminLoginFortgang(rolleAal2), { art: 'freigeben' })

    assert.deepEqual(rolleAal1, { allowed: false, denial: 'aal2-required' })
    assert.deepEqual(entscheideAdminLoginFortgang(rolleAal1), { art: 'step-up' })

    assert.deepEqual(ohneRolle, { allowed: false, denial: 'forbidden' })
    assert.equal(entscheideAdminLoginFortgang(ohneRolle).art, 'ablehnen')

    assert.deepEqual(aalAusfall, { allowed: false, denial: 'aal-lookup-failed' })
    assert.equal(entscheideAdminLoginFortgang(aalAusfall).art, 'ablehnen')
  })

  test('Consumer-Login und Passwortwiederherstellung bleiben unverändert', () => {
    const consumer = lese('../../components/auth/LoginForm.tsx')
    const callback = lese('./callback-abschluss.ts')
    const update = lese('../../app/auth/update-password/page.tsx')
    assert.match(consumer, /erlaubtesNaechstesZiel/)
    assert.equal(consumer.includes('weiter=admin'), false)
    assert.equal(erlaubtesNaechstesZiel('/admin'), SICHERES_NACH_ANMELDUNG)
    assert.match(callback, /istPasswortWiederherstellung/)
    assert.equal(PASSWORT_AKTUALISIEREN, '/auth/update-password')
    assert.match(update, /Passwort/)
    assert.equal(callback.includes("pathname === '/admin'"), false)
  })
})
