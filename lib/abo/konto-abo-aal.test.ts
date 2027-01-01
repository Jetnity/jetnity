import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TEST_KONTO } from './stripe/fixtures'

test('Abo-Seite · zweite Schranke vor der Kontolesung mit festem Rückweg', async t => {
  const faktor = { id: 'f1', status: 'verified', factor_type: 'totp' }
  const konto = { id: TEST_KONTO, is_anonymous: false, factors: [faktor] }
  let user: typeof konto | null = konto
  let authFehler = false
  let aal = 'aal1'
  let aalFehler = false
  const gelesen: unknown[] = []
  const auth = {
    getUser: async () => ({ data: { user }, error: authFehler ? new Error() : null }),
    mfa: {
      getAuthenticatorAssuranceLevel: async () => ({
        data: { currentLevel: aal, nextLevel: 'aal1' }, error: aalFehler ? new Error() : null,
      }),
    },
  }
  t.mock.module('@/lib/supabase/server', { namedExports: { createServerComponentClient: async () => ({ auth }) } })
  t.mock.module('@/lib/auth/mfa-nachweis', { namedExports: { durchsetzungLesen: async () => 'AKTIV' } })
  t.mock.module('@/lib/jetnity-pro/lesen-server', {
    namedExports: { kontoAnzeige: async (identitaet: unknown) => { gelesen.push(identitaet); return null } },
  })
  const { default: seite } = await import('@/app/account/abo/page')
  async function gesperrt(ziel: string) {
    await assert.rejects(seite(), { digest: 'NEXT_REDIRECT;replace;' + ziel + ';307;' })
    assert.deepEqual(gelesen, [])
  }

  user = null
  await gesperrt('/login')
  user = { ...konto, is_anonymous: true }
  await gesperrt('/login')
  user = konto
  authFehler = true
  await gesperrt('/login')
  authFehler = false

  const zweiterFaktor = '/auth/zwei-faktor?next=%2Faccount%2Fabo'
  await gesperrt(zweiterFaktor)
  aal = 'aal2'
  aalFehler = true
  await gesperrt(zweiterFaktor)
  aalFehler = false
  await seite()
  assert.deepEqual(gelesen, [konto])
})
