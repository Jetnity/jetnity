// Aktivierungsvertrag: reine Zustände, dann der Nachweis gegen einen lokalen Server.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, beforeEach, describe, mock, test } from 'node:test'

import { mfaRolloutLesen, wiederherstellungAnbieten } from './mfa-nachweis'
import { MFA_VERTRAG, mfaRollout, mfaSchalter, type MfaNachweis } from './mfa-rollout'
import { aal2PflichtGilt } from './zweiter-faktor-pflicht'

const BASIS = { NEXT_PUBLIC_SUPABASE_URL: 'http://auth.invalid', SUPABASE_SERVICE_ROLE_KEY: 'platzhalter' }
const CODES_AN = { ...BASIS, JETNITY_MFA_RECOVERY_CODES: 'true' }
const ALLES_AN = { ...CODES_AN, JETNITY_MFA_AAL2_ENFORCEMENT: 'true' }
const ALLE_NACHWEISE = (['INSTALLIERT', 'ABWEICHEND', 'NICHT_INSTALLIERT', 'NICHT_PRUEFBAR'] as const)
  .flatMap((installation) => [true, false].map((freigabe): MfaNachweis => ({ installation, freigabe })))

describe('Zustände aus Aktivierung, Installation und Freigabe', () => {
  test('ohne Schalter bleibt beides aus, egal was die Datenbank sagt', () => {
    for (const nachweis of ALLE_NACHWEISE) {
      assert.deepEqual(mfaRollout(BASIS, nachweis), { wiederherstellung: 'PREPARED_DISABLED', durchsetzung: 'PREPARED_DISABLED' })
    }
  })

  test('Schalter ohne Dienstschlüssel, URL oder Wiederherstellung sind blockiert, auch mit Freigabe', () => {
    const fertig: MfaNachweis = { installation: 'INSTALLIERT', freigabe: true }
    for (const fehlt of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
      assert.deepEqual(mfaRollout({ ...ALLES_AN, [fehlt]: ' ' }, fertig), { wiederherstellung: 'BLOCKIERT', durchsetzung: 'BLOCKIERT' })
    }
    assert.deepEqual(mfaRollout({ ...BASIS, JETNITY_MFA_AAL2_ENFORCEMENT: 'true' }, fertig), {
      wiederherstellung: 'PREPARED_DISABLED', durchsetzung: 'BLOCKIERT',
    })
    assert.equal(mfaSchalter({ ...ALLES_AN, JETNITY_MFA_AAL2_ENFORCEMENT: 'ja' }).durchsetzung, false)
  })

  test('mit beiden Schaltern entscheidet allein der Nachweis', () => {
    const erwartet: [MfaNachweis['installation'], boolean, string, string][] = [
      ['INSTALLIERT', true, 'AKTIV', 'AKTIV'],
      ['INSTALLIERT', false, 'AKTIV', 'BLOCKIERT'],
      // Neue Codes nicht mehr in abweichende Tabellen, aber die Pflicht bleibt.
      ['ABWEICHEND', true, 'BLOCKIERT', 'AKTIV'],
      ['ABWEICHEND', false, 'BLOCKIERT', 'BLOCKIERT'],
      ['NICHT_INSTALLIERT', true, 'BLOCKIERT', 'BLOCKIERT'],
      ['NICHT_INSTALLIERT', false, 'BLOCKIERT', 'BLOCKIERT'],
      ['NICHT_PRUEFBAR', true, 'NICHT_PRUEFBAR', 'NICHT_PRUEFBAR'],
      ['NICHT_PRUEFBAR', false, 'NICHT_PRUEFBAR', 'NICHT_PRUEFBAR'],
    ]
    for (const [installation, freigabe, wiederherstellung, durchsetzung] of erwartet) {
      assert.deepEqual(mfaRollout(ALLES_AN, { installation, freigabe }), { wiederherstellung, durchsetzung }, `${installation}/${freigabe}`)
      assert.equal(mfaRollout(CODES_AN, { installation, freigabe }).durchsetzung, 'PREPARED_DISABLED')
    }
  })
})

test('die Admin-Pflicht kennt den Rollout nicht', () => {
  for (const datei of ['admin-guard.ts', 'admin-aal.ts']) {
    assert.doesNotMatch(readFileSync(join(__dirname, datei), 'utf8'), /mfa-rollout|mfa-nachweis|zweiter-faktor-pflicht|JETNITY_MFA/, datei)
  }
})

describe('Nachweis aus der Datenbank', () => {
  let server: Server
  let url = ''
  let antwort: { status: number; body: unknown } | 'abbruch' | 'haengt'
  let abfragen = 0
  let lauf = 0
  const vertrag = (mehr: Record<string, unknown> = {}) => ({
    status: 200, body: { vertrag: MFA_VERTRAG, abweichungen: 0, freigabe: true, ...mehr },
  })
  // Jeder Fall bekommt einen eigenen Schlüssel und damit einen leeren Zwischenspeicher.
  const umgebung = (basis: Record<string, string> = ALLES_AN) => ({
    ...basis, NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: `platzhalter-${++lauf}`,
  })

  before(async () => {
    server = createServer((req, res) => {
      assert.match(req.url ?? '', /^\/rest\/v1\/rpc\/mfa_wiederherstellung_vertrag/)
      abfragen += 1
      if (antwort === 'haengt') return
      if (antwort === 'abbruch') { req.socket.destroy(); return }
      res.writeHead(antwort.status, { 'content-type': 'application/json' })
      res.end(typeof antwort.body === 'string' ? antwort.body : JSON.stringify(antwort.body))
    })
    await new Promise<void>((fertig) => server.listen(0, '127.0.0.1', fertig))
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  after(() => { server.closeAllConnections(); server.close() })
  beforeEach(() => { abfragen = 0; antwort = vertrag() })

  test('ohne Schalter keine Datenbankabfrage', async () => {
    for (const basis of [BASIS, { ...BASIS, JETNITY_MFA_AAL2_ENFORCEMENT: 'true' }]) {
      await mfaRolloutLesen(umgebung(basis))
      assert.equal(await aal2PflichtGilt(umgebung(basis)), false)
      assert.equal(await wiederherstellungAnbieten(umgebung(basis)), false)
    }
    assert.equal(await aal2PflichtGilt(umgebung(CODES_AN)), false)
    assert.equal(abfragen, 0)
  })

  test('installiert und freigegeben: Pflicht gilt; ohne Freigabe nicht', async () => {
    assert.equal(await aal2PflichtGilt(umgebung()), true)
    antwort = vertrag({ freigabe: false })
    const env = umgebung()
    assert.equal(await aal2PflichtGilt(env), false)
    assert.deepEqual(await mfaRolloutLesen(env), { wiederherstellung: 'AKTIV', durchsetzung: 'BLOCKIERT' })
  })

  test('nicht installiert: weder Codes noch Pflicht', async () => {
    antwort = { status: 404, body: { code: 'PGRST202', message: 'x' } }
    const env = umgebung()
    assert.deepEqual(await mfaRolloutLesen(env), { wiederherstellung: 'BLOCKIERT', durchsetzung: 'BLOCKIERT' })
    assert.equal(await aal2PflichtGilt(env), false)
    assert.equal(await wiederherstellungAnbieten(env), false)
  })

  test('abweichende Rechte oder eine andere Vertragsfassung sperren die Codes, nicht die Pflicht', async () => {
    for (const mehr of [{ abweichungen: 1 }, { vertrag: MFA_VERTRAG + 1 }]) {
      antwort = vertrag(mehr)
      assert.deepEqual(await mfaRolloutLesen(umgebung()), { wiederherstellung: 'BLOCKIERT', durchsetzung: 'AKTIV' })
    }
  })

  test('jede unklare Antwort ist nicht prüfbar und hält die Pflicht', async () => {
    const unklar: (typeof antwort)[] = [
      { status: 401, body: { message: 'Invalid API key' } },
      { status: 403, body: { code: '42501', message: 'x' } },
      { status: 404, body: { code: '42883', message: 'x' } },
      { status: 404, body: { code: '3F000', message: 'x' } },
      { status: 503, body: { code: 'PGRST002', message: 'x' } },
      { status: 502, body: '<html>' },
      { status: 200, body: null },
      { status: 200, body: {} },
      vertrag({ freigabe: 'true' }),
      vertrag({ abweichungen: null }),
      'abbruch',
    ]
    for (const fall of unklar) {
      antwort = fall
      const env = umgebung()
      assert.deepEqual(await mfaRolloutLesen(env), { wiederherstellung: 'NICHT_PRUEFBAR', durchsetzung: 'NICHT_PRUEFBAR' }, JSON.stringify(fall))
      assert.equal(await aal2PflichtGilt(env), true)
    }
  })

  test('eine hängende Datenbank endet nach der Frist als nicht prüfbar', async () => {
    antwort = 'haengt'
    const beginn = Date.now()
    assert.equal(await aal2PflichtGilt(umgebung()), true)
    assert.ok(Date.now() - beginn < 10_000)
  })

  test('gleichzeitige und nahe Anfragen teilen eine Abfrage; danach wirkt ein Widerruf', async (t) => {
    const env = umgebung()
    await Promise.all(Array.from({ length: 20 }, () => aal2PflichtGilt(env)))
    assert.equal(abfragen, 1)
    antwort = vertrag({ freigabe: false })
    assert.equal(await aal2PflichtGilt(env), true)
    const spaeter = Date.now() + 31_000
    t.mock.method(Date, 'now', () => spaeter)
    assert.equal(await aal2PflichtGilt(env), false)
    assert.equal(abfragen, 2)
  })

  test('eine Störung wird nach kurzer Zeit neu geprüft', async (t) => {
    antwort = { status: 503, body: {} }
    const env = umgebung()
    assert.equal((await mfaRolloutLesen(env)).wiederherstellung, 'NICHT_PRUEFBAR')
    antwort = vertrag()
    const spaeter = Date.now() + 6_000
    t.mock.method(Date, 'now', () => spaeter)
    assert.equal((await mfaRolloutLesen(env)).wiederherstellung, 'AKTIV')
  })

  test('die Route erreicht den Dienst nur bei geprüfter Installation', async () => {
    const attrappe = mock.module('@/lib/supabase/server', {
      namedExports: { createRouteHandlerClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) } }) },
    })
    const vorher = Object.fromEntries(Object.keys(ALLES_AN).map((name) => [name, process.env[name]]))
    try {
      const { wiederherstellungBeantworten } = await import('./wiederherstellung-anfrage')
      for (const [fall, status, code, stand] of [
        [vertrag(), 200, undefined, undefined],
        [vertrag({ freigabe: false }), 200, undefined, undefined],
        [vertrag({ abweichungen: 2 }), 503, 'nicht_verfuegbar', 'BLOCKIERT'],
        [{ status: 404, body: { code: 'PGRST202' } }, 503, 'nicht_verfuegbar', 'BLOCKIERT'],
        [{ status: 500, body: {} }, 503, 'ausfall', undefined],
      ] as const) {
        antwort = fall
        Object.assign(process.env, umgebung(CODES_AN))
        let erreicht = false
        const gelesen = await wiederherstellungBeantworten(new Request('http://jetnity.test/x'), async () => {
          erreicht = true
          return { status: 200, body: { ok: true } }
        })
        const inhalt = await gelesen.json()
        assert.deepEqual([gelesen.status, inhalt.code, inhalt.stand, erreicht], [status, code, stand, status === 200])
      }
    } finally {
      attrappe.restore()
      for (const [name, wert] of Object.entries(vorher)) {
        if (wert === undefined) delete process.env[name]
        else process.env[name] = wert
      }
    }
  })
})
