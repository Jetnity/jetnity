// Aktivierungsvertrag: vollständige Zustandsmatrix, dann derselbe Vertrag gegen einen
// lokalen Server. Kein gehosteter Dienst.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, beforeEach, describe, mock, test } from 'node:test'

import { durchsetzungLesen, wiederherstellungAnbieten, wiederherstellungLesen } from './mfa-nachweis'
import {
  MFA_VERTRAG,
  durchsetzungHaelt,
  durchsetzungZustand,
  mfaAnker,
  wiederherstellungZustand,
  type DurchsetzungZustand,
  type Freigabe,
  type Installation,
} from './mfa-rollout'
import { aal2PflichtGilt, aal2PflichtMoeglich } from './zweiter-faktor-pflicht'

const KENNUNG = '0f8fad5b-d9cb-469f-a165-70867728950e'
const BASIS = { NEXT_PUBLIC_SUPABASE_URL: 'http://auth.invalid', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'platzhalter' }
const CODES_AN = { ...BASIS, JETNITY_MFA_RECOVERY_CODES: 'true' }
const mitAnker = (wert: string | undefined) => ({ ...CODES_AN, JETNITY_MFA_AAL2_ENFORCEMENT: wert })

const KEINER = [undefined, '', '  ', 'false', 'FALSE', '0']
const GEWOLLT = ['true', '1', ' TRUE ']
const GESETZT = [KENNUNG, ` ${KENNUNG.toUpperCase()} `]
// Abgeschnitten, verlängert, vertippt oder mit Anführungszeichen eingetragen.
const UNLESBAR = [KENNUNG.slice(0, -1), `${KENNUNG}0`, 'ture', 'ja', `"${KENNUNG}"`]

describe('Zustandsmatrix der Durchsetzung', () => {
  test('die Umgebungsvariable ist Anker, Wunsch, nichts oder beschädigt', () => {
    for (const [art, werte] of Object.entries({ KEINER, GEWOLLT, GESETZT, UNLESBAR })) {
      for (const wert of werte) {
        assert.deepEqual(mfaAnker(mitAnker(wert)), { art, kennung: art === 'GESETZT' ? KENNUNG : null }, String(wert))
      }
    }
  })

  // Zeile: Aussage der Datenbank. Spalten: kein Anker, `true`, Kennung, beschädigt.
  const MATRIX: Record<Freigabe, [DurchsetzungZustand, DurchsetzungZustand, DurchsetzungZustand, DurchsetzungZustand]> = {
    FREIGEGEBEN: ['AKTIV', 'AKTIV', 'AKTIV', 'AKTIV'],
    WIDERRUFEN: ['WIDERRUFEN', 'WIDERRUFEN', 'WIDERRUFEN', 'NACHWEIS_VERLOREN'],
    NIE: ['PREPARED_DISABLED', 'BLOCKIERT', 'NACHWEIS_VERLOREN', 'NACHWEIS_VERLOREN'],
    NICHT_INSTALLIERT: ['PREPARED_DISABLED', 'BLOCKIERT', 'NACHWEIS_VERLOREN', 'NACHWEIS_VERLOREN'],
    ANKER_UNBEKANNT: ['NACHWEIS_VERLOREN', 'NACHWEIS_VERLOREN', 'NACHWEIS_VERLOREN', 'NACHWEIS_VERLOREN'],
    NICHT_PRUEFBAR: ['NICHT_PRUEFBAR', 'NICHT_PRUEFBAR', 'NICHT_PRUEFBAR', 'NICHT_PRUEFBAR'],
  }

  test('jede Kombination hat genau den dokumentierten Zustand', () => {
    for (const [freigabe, zeile] of Object.entries(MATRIX)) {
      for (const [spalte, werte] of [KEINER, GEWOLLT, GESETZT, UNLESBAR].entries()) {
        for (const wert of werte) {
          assert.equal(durchsetzungZustand(mitAnker(wert), freigabe as Freigabe), zeile[spalte], `${freigabe}/${wert}`)
        }
      }
    }
  })

  test('aus ist sie nur ohne Spur einer Freigabe oder nach einem Widerruf', () => {
    const aus = Object.entries(MATRIX).flatMap(([freigabe, zeile]) =>
      zeile.flatMap((zustand, spalte) => (durchsetzungHaelt(zustand) ? [] : [`${freigabe}/${spalte}`])))
    assert.deepEqual(aus, [
      'WIDERRUFEN/0', 'WIDERRUFEN/1', 'WIDERRUFEN/2', 'NIE/0', 'NIE/1', 'NICHT_INSTALLIERT/0', 'NICHT_INSTALLIERT/1',
    ])
  })

  test('ein unbekannter künftiger Zustand hält', () => {
    assert.equal(durchsetzungHaelt(durchsetzungZustand(BASIS, 'NEU' as Freigabe)), true)
    assert.equal(durchsetzungHaelt('NEU' as DurchsetzungZustand), true)
  })

  test('eine Freigabe hält ohne Wiederherstellung und ohne Dienstschlüssel', () => {
    for (const umgebung of [{}, BASIS, { ...CODES_AN, SUPABASE_SERVICE_ROLE_KEY: ' ' }]) {
      assert.equal(durchsetzungZustand(umgebung, 'FREIGEGEBEN'), 'AKTIV')
    }
  })
})

test('Wiederherstellungscodes: Schalter, Konfiguration und Installation', () => {
  const alle: Installation[] = ['INSTALLIERT', 'ABWEICHEND', 'NICHT_INSTALLIERT', 'NICHT_PRUEFBAR']
  for (const installation of alle) {
    assert.equal(wiederherstellungZustand(BASIS, installation), 'PREPARED_DISABLED')
    for (const fehlt of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
      assert.equal(wiederherstellungZustand({ ...CODES_AN, [fehlt]: ' ' }, installation), 'BLOCKIERT')
    }
  }
  assert.deepEqual(alle.map((installation) => wiederherstellungZustand(CODES_AN, installation)), [
    'AKTIV', 'BLOCKIERT', 'BLOCKIERT', 'NICHT_PRUEFBAR',
  ])
})

test('die Admin-Pflicht kennt den Rollout nicht', () => {
  for (const datei of ['admin-guard.ts', 'admin-aal.ts']) {
    assert.doesNotMatch(readFileSync(join(__dirname, datei), 'utf8'), /mfa-rollout|mfa-nachweis|zweiter-faktor-pflicht|JETNITY_MFA/, datei)
  }
})

describe('Nachweis aus der Datenbank', () => {
  type Rueckgabe = { status: number; body: unknown } | 'abbruch' | 'haengt'
  let server: Server
  let url = ''
  let freigabe: Rueckgabe
  let installation: Rueckgabe
  let abfragen: { name: string; schluessel: string | undefined; anker?: unknown }[] = []
  let lauf = 0
  const sagt = (stand: string, anker_bekannt = true): Rueckgabe => ({ status: 200, body: { stand, anker_bekannt } })
  const vertrag = (mehr: Record<string, unknown> = {}): Rueckgabe => ({
    status: 200, body: { vertrag: MFA_VERTRAG, abweichungen: 0, ...mehr },
  })
  const FEHLT: Rueckgabe = { status: 404, body: { code: 'PGRST202', message: 'x' } }
  // Jeder Fall bekommt eigene Schlüssel und damit einen leeren Zwischenspeicher.
  const umgebung = (anker?: string, basis: Record<string, string> = CODES_AN) => {
    lauf += 1
    return {
      ...basis, NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: `anon-${lauf}`,
      SUPABASE_SERVICE_ROLE_KEY: `dienst-${lauf}`, JETNITY_MFA_AAL2_ENFORCEMENT: anker,
    }
  }
  const UNKLAR: Rueckgabe[] = [
    { status: 401, body: { message: 'Invalid API key' } },
    { status: 403, body: { code: '42501', message: 'x' } },
    { status: 404, body: { code: '42883', message: 'x' } },
    { status: 404, body: { code: '3F000', message: 'x' } },
    { status: 404, body: { code: '42P01', message: 'x' } },
    { status: 503, body: { code: 'PGRST002', message: 'x' } },
    { status: 502, body: '<html>' },
    { status: 200, body: null },
    { status: 200, body: {} },
    'abbruch',
  ]

  before(async () => {
    server = createServer((req, res) => {
      const name = /^\/rest\/v1\/rpc\/(\w+)/.exec(req.url ?? '')?.[1] ?? assert.fail(req.url)
      let inhalt = ''
      req.on('data', (teil) => { inhalt += teil })
      req.on('end', () => {
        abfragen.push({ name, schluessel: req.headers.apikey as string | undefined, anker: inhalt ? JSON.parse(inhalt)._anker : undefined })
        const antwort = name === 'mfa_aal2_durchsetzung' ? freigabe : installation
        if (antwort === 'haengt') return
        if (antwort === 'abbruch') { req.socket.destroy(); return }
        res.writeHead(antwort.status, { 'content-type': 'application/json' })
        res.end(typeof antwort.body === 'string' ? antwort.body : JSON.stringify(antwort.body))
      })
    })
    await new Promise<void>((fertig) => server.listen(0, '127.0.0.1', fertig))
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  after(() => { server.closeAllConnections(); server.close() })
  beforeEach(() => { abfragen = []; freigabe = sagt('freigegeben'); installation = vertrag() })

  test('Auslieferung ohne Paket: nichts gilt, mit oder ohne Schalter', async () => {
    freigabe = FEHLT
    installation = FEHLT
    for (const anker of [undefined, 'false', 'true']) {
      const env = umgebung(anker)
      assert.equal(await aal2PflichtGilt(env), false)
      assert.equal(await wiederherstellungLesen(env), 'BLOCKIERT')
      assert.equal(await wiederherstellungAnbieten(env), false)
    }
  })

  test('eine wirksame Freigabe übersteht jede verlorene oder beschädigte Einstellung', async () => {
    for (const anker of [KENNUNG, undefined, '', 'false', '0', 'true', 'ture', KENNUNG.slice(4)]) {
      for (const ohne of ['JETNITY_MFA_RECOVERY_CODES', 'SUPABASE_SERVICE_ROLE_KEY', 'beide', 'nichts']) {
        const env: Record<string, string | undefined> = umgebung(anker)
        if (ohne === 'beide') { delete env.JETNITY_MFA_RECOVERY_CODES; delete env.SUPABASE_SERVICE_ROLE_KEY }
        else delete env[ohne]
        assert.equal(await aal2PflichtGilt(env), true, `${anker}/${ohne}`)
      }
    }
    for (const ohne of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']) {
      assert.equal(await aal2PflichtGilt({ ...umgebung(), [ohne]: undefined }), true, ohne)
    }
  })

  test('ein Widerruf beendet sie, auch wenn die Kennung noch gesetzt ist', async () => {
    freigabe = sagt('widerrufen')
    for (const anker of [undefined, 'true', KENNUNG]) {
      const env = umgebung(anker)
      assert.equal(await durchsetzungLesen(env), 'WIDERRUFEN')
      assert.equal(await aal2PflichtGilt(env), false)
    }
  })

  test('mit Anker ist verlorener Nachweis kein Widerruf', async () => {
    for (const fall of [
      FEHLT, // falsches Projekt, Paket weg oder Funktion umbenannt
      sagt('nie', false), // Tabelle leer
      sagt('widerrufen', false), // ältere Sicherung kennt nur die vorige Freigabe
    ]) {
      freigabe = fall
      const env = umgebung(KENNUNG)
      assert.equal(await durchsetzungLesen(env), 'NACHWEIS_VERLOREN', JSON.stringify(fall))
      assert.equal(await aal2PflichtGilt(env), true)
    }
    freigabe = sagt('freigegeben', false)
    assert.equal(await durchsetzungLesen(umgebung(KENNUNG)), 'AKTIV')
  })

  test('jede unklare Antwort hält die Pflicht, mit und ohne Anker', async () => {
    const pruefen = async (fall: Rueckgabe, anker?: string) => {
      freigabe = fall
      const env = umgebung(anker)
      assert.equal(await durchsetzungLesen(env), 'NICHT_PRUEFBAR', `${JSON.stringify(fall)}/${anker}`)
      assert.equal(await aal2PflichtGilt(env), true)
    }
    for (const fall of [...UNKLAR, sagt('aktiv'), { status: 200, body: { stand: true, anker_bekannt: true } }]) {
      for (const anker of [undefined, 'true', KENNUNG]) await pruefen(fall, anker)
    }
    // Ob dieser Widerruf die eingetragene Freigabe meint, steht hier nicht.
    await pruefen({ status: 200, body: { stand: 'widerrufen' } }, KENNUNG)
  })

  test('ausgeschaltete, abweichende oder gestörte Wiederherstellung berührt die Pflicht nicht', async () => {
    for (const fall of [vertrag({ abweichungen: 1 }), vertrag({ vertrag: MFA_VERTRAG + 1 }), FEHLT, ...UNKLAR]) {
      installation = fall
      assert.equal(await aal2PflichtGilt(umgebung(KENNUNG)), true)
    }
  })

  test('Codes: nur eine geprüfte Installation ist aktiv, Unklares bleibt sichtbar', async () => {
    assert.equal(await wiederherstellungLesen(umgebung()), 'AKTIV')
    for (const fall of [vertrag({ abweichungen: 1 }), vertrag({ vertrag: MFA_VERTRAG + 1 }), FEHLT]) {
      installation = fall
      assert.equal(await wiederherstellungLesen(umgebung()), 'BLOCKIERT')
    }
    for (const fall of [...UNKLAR, vertrag({ abweichungen: null })]) {
      installation = fall
      const env = umgebung()
      assert.equal(await wiederherstellungLesen(env), 'NICHT_PRUEFBAR', JSON.stringify(fall))
      assert.equal(await wiederherstellungAnbieten(env), true)
    }
  })

  test('die Freigabe wird mit dem öffentlichen Schlüssel gelesen, die Installation mit dem Dienstschlüssel', async () => {
    const env = umgebung(KENNUNG)
    await durchsetzungLesen(env)
    await wiederherstellungLesen(env)
    assert.deepEqual(abfragen.map(({ name, schluessel, anker }) => [name, schluessel, anker]), [
      ['mfa_aal2_durchsetzung', env.NEXT_PUBLIC_SUPABASE_ANON_KEY, KENNUNG],
      ['mfa_wiederherstellung_vertrag', env.SUPABASE_SERVICE_ROLE_KEY, undefined],
    ])
    abfragen = []
    assert.equal(await wiederherstellungAnbieten(umgebung(undefined, BASIS)), false)
    assert.deepEqual(abfragen, [], 'ohne Schalter keine Abfrage der Installation')
  })

  test('mit Anker beginnt die Prüfung ohne Datenbank, ohne Anker entscheidet sie zuerst', async () => {
    for (const anker of [KENNUNG, 'true', 'ture']) assert.equal(await aal2PflichtMoeglich(umgebung(anker)), true)
    assert.equal(abfragen.length, 0)
    assert.equal(await aal2PflichtMoeglich(umgebung()), true)
    freigabe = FEHLT
    assert.equal(await aal2PflichtMoeglich(umgebung()), false)
    assert.equal(abfragen.length, 2)
  })

  test('eine hängende Datenbank endet nach der Frist und hält', async () => {
    freigabe = 'haengt'
    const beginn = Date.now()
    assert.equal(await aal2PflichtGilt(umgebung()), true)
    assert.ok(Date.now() - beginn < 10_000)
  })

  test('gleichzeitige und nahe Anfragen teilen eine Abfrage; danach wirkt ein Widerruf', async (t) => {
    const env = umgebung(KENNUNG)
    await Promise.all(Array.from({ length: 20 }, () => aal2PflichtGilt(env)))
    assert.equal(abfragen.length, 1)
    freigabe = sagt('widerrufen')
    assert.equal(await aal2PflichtGilt(env), true)
    const spaeter = Date.now() + 31_000
    t.mock.method(Date, 'now', () => spaeter)
    assert.equal(await aal2PflichtGilt(env), false)
    assert.equal(abfragen.length, 2)
  })

  test('nach einem Widerruf hebt ein Ausfall ihn nicht dauerhaft auf; eine Störung wird bald neu geprüft', async (t) => {
    freigabe = { status: 503, body: {} }
    const env = umgebung(KENNUNG)
    assert.equal(await aal2PflichtGilt(env), true)
    freigabe = sagt('widerrufen')
    const spaeter = Date.now() + 6_000
    t.mock.method(Date, 'now', () => spaeter)
    assert.equal(await aal2PflichtGilt(env), false)
  })

  test('kein Protokolleintrag nennt Kennung oder Schlüssel', async (t) => {
    const zeilen: string[] = []
    t.mock.method(console, 'error', (...teile: unknown[]) => { zeilen.push(teile.join(' ')) })
    freigabe = FEHLT
    installation = FEHLT
    const env = umgebung(KENNUNG)
    await durchsetzungLesen(env)
    await wiederherstellungLesen(env)
    assert.equal(zeilen.length, 2)
    assert.match(zeilen[0], /NACHWEIS_VERLOREN/)
    for (const zeile of zeilen) assert.doesNotMatch(zeile, new RegExp(`${KENNUNG}|anon-|dienst-`))
  })

  test('die Route erreicht den Dienst nur bei geprüfter Installation', async () => {
    const attrappe = mock.module('@/lib/supabase/server', {
      namedExports: { createRouteHandlerClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) } }) },
    })
    const namen = Object.keys(umgebung())
    const vorher = Object.fromEntries(namen.map((name) => [name, process.env[name]]))
    try {
      const { wiederherstellungBeantworten } = await import('./wiederherstellung-anfrage')
      for (const [fall, status, code, stand] of [
        [vertrag(), 200, undefined, undefined],
        [vertrag({ abweichungen: 2 }), 503, 'nicht_verfuegbar', 'BLOCKIERT'],
        [FEHLT, 503, 'nicht_verfuegbar', 'BLOCKIERT'],
        [{ status: 500, body: {} }, 503, 'ausfall', undefined],
      ] as const) {
        installation = fall
        Object.assign(process.env, umgebung(''))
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
