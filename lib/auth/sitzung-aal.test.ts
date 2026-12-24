import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, test } from 'node:test'

import { sitzungAalPruefen, verifizierteFaktoren } from './sitzung-aal'
import { leserOhneZweitenFaktor, zweiterFaktorFehlt } from './zweiter-faktor-pflicht'

const FAKTOR = { id: 'f1', factor_type: 'totp', status: 'verified', created_at: '2026-12-01T00:00:00Z' }
// Der Nachweis ist hier nie lesbar: Die zweite Schranke muss dann halten.
const GESTOERT = { NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:1', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon', JETNITY_MFA_AAL2_ENFORCEMENT: '' }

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
  for (const name of Object.keys(GESTOERT)) {
    if (vorher[name] === undefined) delete process.env[name]
    else process.env[name] = vorher[name]
  }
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

  test('die zweite Schranke fragt ohne Installation den Auth-Server nicht und hält bei unlesbarem Nachweis', async (t) => {
    const server = createServer((_req, res) => { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"code":"PGRST202"}') })
    await new Promise<void>((fertig) => server.listen(0, '127.0.0.1', fertig))
    t.after(() => { server.closeAllConnections(); server.close() })
    Object.assign(process.env, GESTOERT, { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` })
    const zu = auth('aal1')
    assert.equal(await zweiterFaktorFehlt(zu, { factors: [FAKTOR] }), false)
    assert.equal(zu.aufrufe.n, 0)

    Object.assign(process.env, GESTOERT)
    assert.equal(await zweiterFaktorFehlt(auth('aal1'), { factors: [FAKTOR] }), true)
    assert.equal(await zweiterFaktorFehlt(auth('aal2'), { factors: [FAKTOR] }), false)
    assert.equal(await zweiterFaktorFehlt(auth('aal2', new Error('x')), { factors: [FAKTOR] }), true)
    assert.equal(await zweiterFaktorFehlt(auth('aal1'), {}), false)
  })

  test('Lesewege: Gast bleibt Gast, ein Ausfall sperrt', async () => {
    Object.assign(process.env, GESTOERT)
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
