// Der echte Proxy mit dem echten Supabase-Client gegen einen lokalen Auth-Server.
import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, describe, test } from 'node:test'

import { NextRequest } from 'next/server'

import { proxy } from '../../proxy'

const FAKTOR = { id: 'f1', factor_type: 'totp', status: 'verified', created_at: '2026-12-01T00:00:00Z' }
const KENNUNG = '0f8fad5b-d9cb-469f-a165-70867728950e'
const NAMEN = [
  'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY',
  'JETNITY_MFA_RECOVERY_CODES', 'JETNITY_MFA_AAL2_ENFORCEMENT',
] as const
const vorher = Object.fromEntries(NAMEN.map((name) => [name, process.env[name]]))

let server: Server
let faktoren: unknown[] | undefined
let ausfall = false
let nutzerAbfragen = 0
let nachweisAbfragen = 0
let nachweis: { status: number; body: unknown }
let lauf = 0

const NICHT_INSTALLIERT = { status: 404, body: { code: 'PGRST202' } }
/** Neuer Schlüssel je Antwort, damit kein Nachweis aus dem vorigen Fall gilt. */
function datenbankSagt(antwort: typeof nachweis | string, anker_bekannt = true) {
  nachweis = typeof antwort === 'string' ? { status: 200, body: { stand: antwort, anker_bekannt } } : antwort
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = `anon-${++lauf}`
}

const teil = (wert: unknown) => Buffer.from(JSON.stringify(wert)).toString('base64url')
const jwt = (aal: string) => {
  const jetzt = Math.floor(Date.now() / 1000)
  return `${teil({ alg: 'HS256', typ: 'JWT' })}.${teil({ sub: 'u1', aal, exp: jetzt + 3600, iat: jetzt, session_id: 's1' })}.${teil('signatur')}`
}

function sitzung(aal: 'aal1' | 'aal2', abgelaufen = false): string {
  const ablauf = Math.floor(Date.now() / 1000) + (abgelaufen ? -60 : 3600)
  return `sb-127-auth-token=base64-${teil({
    access_token: jwt(aal), refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: ablauf,
    // Der Browser schreibt dieses Feld selbst. Hier behauptet er: kein Faktor.
    user: { id: 'u1', factors: [] },
  })}`
}

function anfrage(pfad: string, cookie?: string, method = 'GET') {
  return proxy(new NextRequest(`http://jetnity.test${pfad}`, { method, headers: cookie ? { cookie } : {} }))
}

const durchgelassen = (antwort: Response) => antwort.headers.get('x-middleware-next') === '1'

before(async () => {
  server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json')
    if (req.url?.startsWith('/rest/v1/rpc/mfa_aal2_durchsetzung')) {
      nachweisAbfragen += 1
      res.statusCode = nachweis.status
      res.end(JSON.stringify(nachweis.body))
      return
    }
    if (ausfall) { res.statusCode = 500; res.end('{"msg":"kaputt"}'); return }
    if (req.url?.startsWith('/auth/v1/token')) {
      const jetzt = Math.floor(Date.now() / 1000)
      res.end(JSON.stringify({
        access_token: jwt('aal1'), refresh_token: 'r2', token_type: 'bearer', expires_in: 3600, expires_at: jetzt + 3600,
        user: { id: 'u1', factors: faktoren },
      }))
      return
    }
    nutzerAbfragen += 1
    res.end(JSON.stringify({ id: 'u1', aud: 'authenticated', email: 'a@example.test', factors: faktoren }))
  })
  await new Promise<void>((fertig) => server.listen(0, '127.0.0.1', fertig))
  process.env.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

after(() => {
  server.close()
  for (const name of NAMEN) {
    if (vorher[name] === undefined) delete process.env[name]
    else process.env[name] = vorher[name]
  }
})

beforeEach(() => {
  faktoren = [FAKTOR]
  ausfall = false
  nutzerAbfragen = 0
  nachweisAbfragen = 0
  datenbankSagt('freigegeben')
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'platzhalter'
  process.env.JETNITY_MFA_RECOVERY_CODES = 'true'
  process.env.JETNITY_MFA_AAL2_ENFORCEMENT = KENNUNG
})

describe('Proxy: AAL1 zu AAL2', () => {
  test('AAL1 mit bestätigtem Faktor geht zur 2FA-Seite und behält das Ziel', async () => {
    for (const pfad of ['/account', '/account/security?tab=x', '/reisen', '/reisen/abc', '/planen?idee=rom']) {
      const antwort = await anfrage(pfad, sitzung('aal1'))
      assert.equal(antwort.status, 307, pfad)
      const ziel = new URL(antwort.headers.get('location')!)
      assert.equal(ziel.pathname, '/auth/zwei-faktor', pfad)
      assert.equal(ziel.searchParams.get('next'), pfad)
      assert.equal(antwort.headers.get('cache-control'), 'no-store')
    }
  })

  test('AAL2 und Konten ohne Faktor kommen durch', async () => {
    assert.equal(durchgelassen(await anfrage('/account', sitzung('aal2'))), true)
    assert.equal(durchgelassen(await anfrage('/reisen', sitzung('aal2'))), true)
    faktoren = undefined
    assert.equal(durchgelassen(await anfrage('/account', sitzung('aal1'))), true)
    assert.equal(durchgelassen(await anfrage('/reisen', sitzung('aal1'))), true)
    assert.equal(nachweisAbfragen, 0)
  })

  test('Anmelden, Callback, 2FA, Reset und ihre API werden nie umgeleitet oder abgefragt', async () => {
    for (const pfad of [
      '/login?next=/account', '/register', '/auth/callback?code=x', '/auth/update-password', '/auth/zwei-faktor?next=/account',
      '/api/auth/wiederherstellungscodes', '/api/auth/wiederherstellungscodes/einloesen', '/admin/login', '/',
    ]) {
      assert.equal(durchgelassen(await anfrage(pfad, sitzung('aal1'))), true, pfad)
    }
    assert.equal(nutzerAbfragen, 0)
  })

  test('Gäste nutzen Reisen und Planen ohne Auth-Abfrage weiter; Konto führt zur Anmeldung', async () => {
    assert.equal(durchgelassen(await anfrage('/reisen')), true)
    assert.equal(durchgelassen(await anfrage('/planen')), true)
    assert.equal(nutzerAbfragen, 0)
    const konto = await anfrage('/account')
    assert.equal(new URL(konto.headers.get('location')!).pathname, '/login')
  })

  test('eine Server Action bekommt 403 statt einer Umleitung', async () => {
    const antwort = await anfrage('/reisen', sitzung('aal1'), 'POST')
    assert.equal(antwort.status, 403)
    assert.equal((await antwort.json()).error, 'aal2-required')
  })

  test('ein Ausfall des Auth-Servers ist 503 und kein Durchlass', async () => {
    ausfall = true
    assert.equal((await anfrage('/account', sitzung('aal1'))).status, 503)
    assert.equal((await anfrage('/reisen', sitzung('aal1'))).status, 503)
  })

  test('ein dabei erneuertes Token geht mit der Umleitung an den Browser', async () => {
    const antwort = await anfrage('/account', sitzung('aal1', true))
    assert.equal(new URL(antwort.headers.get('location')!).pathname, '/auth/zwei-faktor')
    assert.match(antwort.headers.get('set-cookie') ?? '', /sb-127-auth-token=/)
  })

  test('Admin bleibt beim Admin-Guard', async () => {
    assert.equal(durchgelassen(await anfrage('/admin/mfa', sitzung('aal1'))), true)
    assert.equal(durchgelassen(await anfrage('/admin', sitzung('aal1'))), true)
  })

  const zurZweiFaktorSeite = async (pfad: string) => {
    const ziel = (await anfrage(pfad, sitzung('aal1'))).headers.get('location')
    return ziel !== null && new URL(ziel).pathname === '/auth/zwei-faktor'
  }

  test('nie freigegeben oder nicht installiert: Verhalten wie bisher, mit und ohne Schalter', async () => {
    for (const antwort of [NICHT_INSTALLIERT, 'nie']) {
      for (const anker of ['', 'false', 'true']) {
        process.env.JETNITY_MFA_AAL2_ENFORCEMENT = anker
        ausfall = false
        datenbankSagt(antwort)
        for (const pfad of ['/account', '/reisen']) assert.equal(durchgelassen(await anfrage(pfad, sitzung('aal1'))), true, pfad)
        assert.equal(durchgelassen(await anfrage('/reisen', sitzung('aal1'), 'POST')), true)
        ausfall = true
        assert.equal(durchgelassen(await anfrage('/reisen', sitzung('aal1'))), true)
        assert.equal((await anfrage('/account', sitzung('aal1'))).status, 503)
      }
    }
  })

  test('ohne Anker und ohne Freigabe kostet /reisen eine Nachweisabfrage und keine beim Auth-Server', async () => {
    delete process.env.JETNITY_MFA_AAL2_ENFORCEMENT
    datenbankSagt(NICHT_INSTALLIERT)
    for (let i = 0; i < 5; i += 1) assert.equal(durchgelassen(await anfrage('/reisen', sitzung('aal1'))), true)
    assert.deepEqual([nachweisAbfragen, nutzerAbfragen], [1, 0])
  })

  test('eine wirksame Freigabe hält ohne Anker, ohne Wiederherstellung und ohne Dienstschlüssel', async () => {
    delete process.env.JETNITY_MFA_AAL2_ENFORCEMENT
    delete process.env.JETNITY_MFA_RECOVERY_CODES
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    for (const pfad of ['/account', '/reisen']) {
      assert.equal(await zurZweiFaktorSeite(pfad), true, pfad)
      assert.equal(durchgelassen(await anfrage(pfad, sitzung('aal2'))), true, pfad)
    }
  })

  test('mit Anker hält sie auch, wenn die Datenbank nichts mehr weiss; ein Widerruf beendet sie', async () => {
    for (const [antwort, bekannt] of [[NICHT_INSTALLIERT, false], ['nie', false], ['widerrufen', false]] as const) {
      datenbankSagt(antwort, bekannt)
      assert.equal(await zurZweiFaktorSeite('/account'), true)
      assert.equal(await zurZweiFaktorSeite('/reisen'), true)
    }
    datenbankSagt('widerrufen')
    for (const pfad of ['/account', '/reisen']) assert.equal(durchgelassen(await anfrage(pfad, sitzung('aal1'))), true, pfad)
  })

  test('nicht prüfbarer Nachweis: AAL1 bleibt draussen, die 2FA-Seite und bestätigte Sitzungen bleiben offen', async () => {
    for (const anker of ['', KENNUNG]) {
      process.env.JETNITY_MFA_AAL2_ENFORCEMENT = anker
      datenbankSagt({ status: 500, body: {} })
      for (const pfad of ['/account', '/reisen']) {
        assert.equal(await zurZweiFaktorSeite(pfad), true)
        assert.equal(durchgelassen(await anfrage(pfad, sitzung('aal2'))), true)
      }
      assert.equal(durchgelassen(await anfrage('/auth/zwei-faktor', sitzung('aal1'))), true)
      assert.equal(durchgelassen(await anfrage('/reisen')), true)
    }
  })
})
