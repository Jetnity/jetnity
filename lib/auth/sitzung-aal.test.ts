import assert from 'node:assert/strict'
import { afterEach, describe, test } from 'node:test'

import { aal2DurchsetzungAktiv, mfaRollout, wiederherstellungAktiv } from './mfa-rollout'
import { leserOhneZweitenFaktor, sitzungAalPruefen, verifizierteFaktoren, zweiterFaktorFehlt } from './sitzung-aal'

const FAKTOR = { id: 'f1', factor_type: 'totp', status: 'verified', created_at: '2026-12-01T00:00:00Z' }
const BASIS = { NEXT_PUBLIC_SUPABASE_URL: 'http://auth.invalid', SUPABASE_SERVICE_ROLE_KEY: 'platzhalter' }
const ALLES_AN = { ...BASIS, JETNITY_MFA_RECOVERY_CODES: 'true', JETNITY_MFA_AAL2_ENFORCEMENT: 'true' }

function auth(currentLevel: string | null, error: unknown = null) {
  const aufrufe = { n: 0 }
  return {
    aufrufe,
    mfa: {
      getAuthenticatorAssuranceLevel: async () => {
        aufrufe.n += 1
        return { data: error ? null : { currentLevel, nextLevel: 'aal1' }, error }
      },
    },
  }
}

const vorher = { ...process.env }
afterEach(() => {
  for (const name of Object.keys(ALLES_AN)) {
    if (vorher[name] === undefined) delete process.env[name]
    else process.env[name] = vorher[name]
  }
})

describe('MFA-Rollout-Gate', () => {
  test('ohne Schalter ist beides vorbereitet, aber aus', () => {
    assert.deepEqual(mfaRollout(BASIS), { wiederherstellung: 'PREPARED_DISABLED', durchsetzung: 'PREPARED_DISABLED' })
    assert.deepEqual(mfaRollout({ ...BASIS, JETNITY_MFA_RECOVERY_CODES: 'false' }).wiederherstellung, 'PREPARED_DISABLED')
  })

  test('Durchsetzung ohne Wiederherstellungscodes bleibt blockiert und wirkungslos', () => {
    const nurDurchsetzung = { ...BASIS, JETNITY_MFA_AAL2_ENFORCEMENT: 'true' }
    assert.equal(mfaRollout(nurDurchsetzung).durchsetzung, 'BLOCKIERT')
    assert.equal(aal2DurchsetzungAktiv(nurDurchsetzung), false)
  })

  test('ohne Dienstschlüssel sind auch eingeschaltete Codes blockiert', () => {
    const ohneSchluessel = { ...ALLES_AN, SUPABASE_SERVICE_ROLE_KEY: ' ' }
    assert.deepEqual(mfaRollout(ohneSchluessel), { wiederherstellung: 'BLOCKIERT', durchsetzung: 'BLOCKIERT' })
    assert.equal(wiederherstellungAktiv(ohneSchluessel), false)
  })

  test('mit beiden Schaltern und Dienstschlüssel sind beide aktiv', () => {
    assert.deepEqual(mfaRollout(ALLES_AN), { wiederherstellung: 'AKTIV', durchsetzung: 'AKTIV' })
  })
})

describe('Sitzung gegen zweiten Faktor', () => {
  test('ohne bestätigten Faktor ist AAL1 genug und AAL wird nicht gelesen', async () => {
    const a = auth('aal1')
    assert.equal(await sitzungAalPruefen(a, {}), 'erfuellt')
    assert.equal(await sitzungAalPruefen(a, { factors: [{ ...FAKTOR, status: 'unverified' }] }), 'erfuellt')
    assert.equal(a.aufrufe.n, 0)
  })

  test('mit bestätigtem Faktor verlangt AAL1 die Bestätigung, auch wenn nextLevel aus dem Cookie aal1 sagt', async () => {
    assert.equal(await sitzungAalPruefen(auth('aal1'), { factors: [FAKTOR] }), 'zweiter_faktor_noetig')
    assert.equal(await sitzungAalPruefen(auth(null), { factors: [FAKTOR] }), 'zweiter_faktor_noetig')
    assert.equal(await sitzungAalPruefen(auth('aal2'), { factors: [FAKTOR] }), 'erfuellt')
  })

  test('Fehler und unlesbare Faktoren sind unbekannt, nie erfüllt', async () => {
    assert.equal(await sitzungAalPruefen(auth('aal2', new Error('x')), { factors: [FAKTOR] }), 'unbekannt')
    assert.equal(await sitzungAalPruefen(auth('aal2'), { factors: 'kaputt' }), 'unbekannt')
    assert.equal(await sitzungAalPruefen(auth('aal2'), { factors: [{ id: 'f1' }] }), 'unbekannt')
    assert.equal(verifizierteFaktoren({ factors: [null] }), null)
  })

  test('die zweite Schranke fragt bei geschlossenem Gate nichts und ist bei offenem fail-closed', async () => {
    const zu = auth('aal1')
    assert.equal(await zweiterFaktorFehlt(zu, { factors: [FAKTOR] }), false)
    assert.equal(zu.aufrufe.n, 0)

    Object.assign(process.env, ALLES_AN)
    assert.equal(await zweiterFaktorFehlt(auth('aal1'), { factors: [FAKTOR] }), true)
    assert.equal(await zweiterFaktorFehlt(auth('aal2'), { factors: [FAKTOR] }), false)
    assert.equal(await zweiterFaktorFehlt(auth('aal2', new Error('x')), { factors: [FAKTOR] }), true)
    assert.equal(await zweiterFaktorFehlt(auth('aal1'), {}), false)
  })

  test('Lesewege: Gast bleibt Gast, ein Ausfall sperrt', async () => {
    Object.assign(process.env, ALLES_AN)
    const mit = (user: { factors?: unknown } | null, error: { name?: string } | null) => ({
      ...auth('aal1'),
      getUser: async () => ({ data: { user }, error }),
    })
    assert.equal(await leserOhneZweitenFaktor(mit(null, { name: 'AuthSessionMissingError' })), false)
    assert.equal(await leserOhneZweitenFaktor(mit(null, { name: 'AuthRetryableFetchError' })), true)
    assert.equal(await leserOhneZweitenFaktor(mit({ factors: [FAKTOR] }, null)), true)
    assert.equal(await leserOhneZweitenFaktor(mit({}, null)), false)
  })
})
