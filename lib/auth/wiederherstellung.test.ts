import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { describe, test } from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  codeEinloesen,
  codesErzeugen,
  satzPasstZuFaktoren,
  standLesen,
  type Sitzung,
} from './wiederherstellung-ablauf'
import { wiederherstellungBeantworten } from './wiederherstellung-anfrage'
import { NichtInstalliert, wiederherstellungDienst, type WiederherstellungDienst } from './wiederherstellung-dienst'
import { CODE_ANZAHL, codeHashen, codeNormalisieren, codesatzErzeugen } from './wiederherstellungscodes'

const KONTO = 'u1'
const FAKTOR = { id: 'f1', factor_type: 'totp', status: 'verified', created_at: '2026-12-01T00:00:00Z' }
const JETZT = Date.parse('2026-12-23T12:00:00Z')

const TAG_MS = 24 * 60 * 60 * 1000
const STUNDE_MS = 60 * 60 * 1000

type Optionen = {
  aal?: string
  totpAlter?: number
  faktoren?: unknown
  /** Diese Schritte scheitern, bevor sie wirken. */
  scheitert?: string[]
  /** Diese Schritte wirken, aber ihre Antwort geht verloren. */
  antwortVerloren?: string[]
}

/**
 * Datenbank, Auth-Server und Sitzungen als getrennte Stände, wie im Betrieb. Jeder
 * Schritt kann davor oder danach scheitern. Das SQL dazu läuft in
 * wiederherstellung-native.test.ts gegen echtes PostgreSQL.
 */
function aufbau(optionen: Optionen = {}) {
  const schritte: string[] = []
  const welt = {
    jetzt: JETZT,
    satz: null as null | { id: string; salz: string; erstelltUm: string; hashes: Map<string, number | null> },
    faktoren: [
      { ...FAKTOR },
      { id: 'f2', factor_type: 'totp', status: 'unverified', created_at: '2026-12-02T00:00:00Z' },
    ],
    sitzungen: new Set(['eigene', 'fremde']),
    scheitert: new Set(optionen.scheitert),
    antwortVerloren: new Set(optionen.antwortVerloren),
    /** Läuft vor dem genannten Schritt, als käme etwas anderes dazwischen. */
    dazwischen: {} as Record<string, () => void>,
  }
  let nummer = 0
  async function schritt<T>(name: string, wirkung: () => T): Promise<T> {
    schritte.push(name)
    welt.dazwischen[name]?.()
    if (welt.scheitert.has(name)) throw new Error(name)
    const ergebnis = wirkung()
    if (welt.antwortVerloren.has(name)) throw new Error(`${name}_antwort`)
    return ergebnis
  }
  const dienst: WiederherstellungDienst = {
    stand: async () => welt.satz
      ? {
          vorhanden: true, satzId: welt.satz.id, gesamt: welt.satz.hashes.size, erstelltUm: welt.satz.erstelltUm,
          offen: [...welt.satz.hashes.values()].filter((um) => um === null).length,
        }
      : { vorhanden: false },
    ersetzen: (_konto, erwartet, salz, hashes) => schritt('ersetzen', () => {
      if ((welt.satz?.id ?? null) !== erwartet) return null
      welt.satz = {
        id: `s${++nummer}`, salz, erstelltUm: new Date(welt.jetzt).toISOString(), hashes: new Map(hashes.map((hash) => [hash, null])),
      }
      return { satzId: welt.satz.id, erstelltUm: welt.satz.erstelltUm }
    }),
    versuch: () => schritt('versuch', () => welt.satz
      ? { stand: 'offen' as const, satzId: welt.satz.id, salz: welt.satz.salz, erstelltUm: welt.satz.erstelltUm }
      : { stand: 'keine' as const }),
    einloesen: (_konto, satzId, hash, neu) => schritt('einloesen', () => {
      if (welt.satz?.id !== satzId) return null
      const um = welt.satz.hashes.get(hash)
      if (um === null && neu) { welt.satz.hashes.set(hash, welt.jetzt); return new Date(welt.jetzt).toISOString() }
      return typeof um === 'number' && um > welt.jetzt - TAG_MS ? new Date(um).toISOString() : null
    }),
    loeschen: (_konto, satzId) => schritt('loeschen', () => { if (welt.satz?.id === satzId) welt.satz = null }),
    faktoren: () => schritt('faktoren', () => welt.faktoren.map((faktor) => ({ ...faktor }))),
    faktorEntfernen: (_konto, id) => schritt(`entfernen:${id}`, () => {
      if (!welt.faktoren.some((faktor) => faktor.id === id)) throw new Error('mfa_factor_not_found')
      welt.faktoren = welt.faktoren.filter((faktor) => faktor.id !== id)
    }),
    andereAbmelden: (token) => schritt('andere_abmelden', () => {
      if (!welt.sitzungen.has(token)) throw new Error('session_not_found')
      welt.sitzungen = new Set([token])
    }),
  }
  const sitzung: Sitzung = {
    // Wie `auth.getUser()`: Jede neue Anfrage sieht den Stand beim Auth-Server.
    get konto() { return { id: KONTO, factors: 'faktoren' in optionen ? optionen.faktoren : welt.faktoren } },
    auth: {
      mfa: {
        getAuthenticatorAssuranceLevel: async () => ({
          data: {
            currentLevel: optionen.aal ?? 'aal2',
            currentAuthenticationMethods: [
              { method: 'password', timestamp: JETZT / 1000 },
              { method: 'totp', timestamp: JETZT / 1000 - (optionen.totpAlter ?? 5) },
            ],
          },
          error: null,
        }),
      },
      getSession: async () => ({ data: { session: { access_token: 'eigene' } } }),
    },
  }
  return { dienst, sitzung, schritte, welt, satz: () => welt.satz, offen: async () => {
    const stand = await dienst.stand(KONTO)
    return stand.vorhanden ? stand.offen : 0
  } }
}

async function mitCodes(optionen: Optionen = {}) {
  const a = aufbau(optionen)
  const { scheitert, antwortVerloren } = a.welt
  Object.assign(a.welt, { scheitert: new Set(), antwortVerloren: new Set() })
  const satz = await codesatzErzeugen()
  await a.dienst.ersetzen(KONTO, null, satz.salz, satz.hashes)
  Object.assign(a.welt, { scheitert, antwortVerloren, jetzt: JETZT + STUNDE_MS })
  a.schritte.length = 0
  return { ...a, codes: satz.codes }
}

const einloesen = (a: Awaited<ReturnType<typeof mitCodes>>, code: string = a.codes[0]) => codeEinloesen(a.dienst, a.sitzung, code)
const verifizierte = (a: ReturnType<typeof aufbau>) => a.welt.faktoren.filter(({ status }) => status === 'verified').map(({ id }) => id)
const FERTIG = { status: 200, body: { ok: true } }
const OFFEN = { status: 503, body: { ok: false, code: 'abschluss_offen' } }
const UNGUELTIG = { status: 400, body: { ok: false, code: 'code_ungueltig' } }

describe('Wiederherstellungscodes: Erzeugen und Hashen', () => {
  test('zehn verschiedene 80-Bit-Codes, gespeichert wird nur scrypt mit Salz', async () => {
    const satz = await codesatzErzeugen()
    assert.equal(satz.codes.length, CODE_ANZAHL)
    assert.equal(new Set(satz.codes).size, CODE_ANZAHL)
    for (const code of satz.codes) assert.match(code, /^(?:[0-9A-HJKMNP-TV-Z]{4}-){3}[0-9A-HJKMNP-TV-Z]{4}$/)
    assert.match(satz.salz, /^[0-9a-f]{32}$/)
    for (const [i, hash] of satz.hashes.entries()) {
      assert.match(hash, /^[0-9a-f]{64}$/)
      assert.equal(hash, await codeHashen(codeNormalisieren(satz.codes[i])!, satz.salz))
    }
    const zweiter = await codesatzErzeugen()
    assert.notEqual(zweiter.salz, satz.salz)
    assert.notEqual(await codeHashen(codeNormalisieren(satz.codes[0])!, zweiter.salz), satz.hashes[0])
  })

  test('Abschreibfehler werden vereinheitlicht, Fremdes abgelehnt', () => {
    assert.equal(codeNormalisieren(' oil0-abcd efgh–jkmn '), '0110ABCDEFGHJKMN')
    assert.equal(codeNormalisieren('ABCD-ABCD-ABCD'), null)
    assert.equal(codeNormalisieren('UUUU-ABCD-ABCD-ABCD'), null)
    assert.equal(codeNormalisieren(''), null)
  })
})

describe('Wiederherstellungscodes: Erstellen', () => {
  test('frische TOTP-Bestätigung liefert den Klartext einmal; der Stand nennt nur Zahlen', async () => {
    const a = aufbau()
    const antwort = await codesErzeugen(a.dienst, a.sitzung, JETZT)
    assert.equal(antwort.status, 200)
    const codes = antwort.body.codes as string[]
    assert.equal(codes.length, CODE_ANZAHL)
    for (const code of codes) assert.equal(a.satz()!.hashes.has(code), false)
    const stand = await standLesen(a.dienst, a.sitzung)
    assert.equal(stand.body.offen, CODE_ANZAHL)
    for (const code of codes) assert.equal(JSON.stringify(stand).includes(code), false)
  })

  test('AAL1 oder eine alte Bestätigung reicht nicht', async () => {
    for (const optionen of [{ aal: 'aal1' }, { totpAlter: 601 }]) {
      const a = aufbau(optionen)
      const antwort = await codesErzeugen(a.dienst, a.sitzung, JETZT)
      assert.deepEqual([antwort.status, antwort.body.code], [403, 'bestaetigung_noetig'])
      assert.deepEqual(a.schritte, [])
    }
  })

  test('ohne bestätigten Faktor entsteht nichts', async () => {
    const a = aufbau({ faktoren: undefined })
    assert.equal((await codesErzeugen(a.dienst, a.sitzung, JETZT)).status, 409)
  })

  test('gleichzeitig erstellt: nur einer bekommt Codes, und genau die gelten', async () => {
    const a = aufbau()
    const antworten = await Promise.all([1, 2, 3].map(() => codesErzeugen(a.dienst, a.sitzung, JETZT)))
    const mit = antworten.filter(({ status }) => status === 200)
    assert.equal(mit.length, 1)
    for (const antwort of antworten.filter(({ status }) => status !== 200)) {
      assert.deepEqual(antwort, { status: 409, body: { ok: false, code: 'gleichzeitig_erstellt' } })
    }
    const [code] = mit[0].body.codes as string[]
    assert.ok(a.satz()!.hashes.has(await codeHashen(codeNormalisieren(code)!, a.satz()!.salz)))
  })

  test('verschwindet der Faktor währenddessen, erscheinen keine wertlosen Codes', async () => {
    const a = aufbau()
    a.welt.dazwischen.ersetzen = () => { a.welt.faktoren = [] }
    const antwort = await codesErzeugen(a.dienst, a.sitzung, JETZT)
    assert.deepEqual(antwort, { status: 409, body: { ok: false, code: 'kein_faktor' } })
    assert.equal(a.satz(), null)
  })

  test('geht die Antwort verloren, werden keine Codes gezeigt; ein neuer Versuch ergibt einen gültigen Satz', async () => {
    for (const optionen of [{ antwortVerloren: ['ersetzen'] }, { scheitert: ['faktoren'] }]) {
      const a = aufbau(optionen)
      await assert.rejects(() => codesErzeugen(a.dienst, a.sitzung, JETZT))
      a.welt.antwortVerloren.clear()
      a.welt.scheitert.clear()
      const antwort = await codesErzeugen(a.dienst, a.sitzung, JETZT)
      assert.equal(antwort.status, 200)
      assert.equal(await a.offen(), CODE_ANZAHL)
    }
  })

  test('vor dem zweiten Faktor nennt der Stand keine Zahlen', async () => {
    const a = await mitCodes({ aal: 'aal1' })
    assert.deepEqual((await standLesen(a.dienst, a.sitzung)).body, { ok: true, stand: 'AKTIV' })
  })
})

describe('Wiederherstellungscodes: Einlösen', () => {
  test('die Reihenfolge schützt: prüfen, entwerten, andere abmelden, Faktoren entfernen, nachlesen', async () => {
    const a = await mitCodes({ aal: 'aal1' })
    assert.deepEqual(await einloesen(a, a.codes[3].toLowerCase()), FERTIG)
    assert.deepEqual(a.schritte, [
      'faktoren', 'versuch', 'einloesen', 'andere_abmelden', 'entfernen:f1', 'entfernen:f2', 'faktoren', 'loeschen',
    ])
    assert.deepEqual([...a.welt.sitzungen], ['eigene'])
    assert.deepEqual(a.welt.faktoren, [])
  })

  test('falsch, fehlend und veraltet sind von aussen gleich', async () => {
    const falsch = await mitCodes()
    const keine = aufbau()
    const veraltet = await mitCodes({ faktoren: [{ ...FAKTOR, created_at: '2027-01-01T00:00:00Z' }] })
    const antworten = [
      await codeEinloesen(falsch.dienst, falsch.sitzung, '0000-0000-0000-0000'),
      await codeEinloesen(keine.dienst, keine.sitzung, '0000-0000-0000-0000'),
      await codeEinloesen(veraltet.dienst, veraltet.sitzung, veraltet.codes[0]),
    ]
    for (const antwort of antworten) assert.deepEqual(antwort, UNGUELTIG)
    assert.equal(await veraltet.offen(), CODE_ANZAHL)
  })

  test('ist die Auth-Verwaltung nicht erreichbar oder die Sitzung weg, verbraucht das keinen Code', async () => {
    const a = await mitCodes({ scheitert: ['faktoren'] })
    await assert.rejects(() => einloesen(a))
    a.welt.scheitert.clear()
    a.sitzung.auth.getSession = async () => ({ data: { session: null } })
    assert.deepEqual(await einloesen(a), { status: 401, body: { ok: false, code: 'sitzung' } })
    assert.equal(await a.offen(), CODE_ANZAHL)
  })

  test('die Sperre kommt vor dem Hash und nennt die Wartezeit', async () => {
    const a = await mitCodes()
    a.dienst.versuch = async () => ({ stand: 'gesperrt', sekunden: 42 })
    assert.deepEqual(await codeEinloesen(a.dienst, a.sitzung, a.codes[0]), {
      status: 429, body: { ok: false, code: 'gesperrt', sekunden: 42 },
    })
    assert.equal(a.schritte.includes('einloesen'), false)
  })

  test('ein Satz gilt nur mit einem Faktor, der beim Erstellen schon da war', () => {
    const faktor = (created_at: string) => ({ id: 'f', factor_type: 'totp', created_at })
    assert.equal(satzPasstZuFaktoren('2026-12-02T00:00:00Z', [faktor('2026-12-01T00:00:00Z')]), true)
    assert.equal(satzPasstZuFaktoren('2026-12-02T00:00:00Z', [faktor('2026-12-03T00:00:00Z')]), false)
    assert.equal(satzPasstZuFaktoren('2026-12-02T00:00:00Z', [faktor('')]), false)
  })
})

describe('Wiederherstellung über Datenbank, Auth-Server und Sitzungen', () => {
  // Bis zum Entwerten wirft der Ablauf: Die Route antwortet dann `ausfall`, Ergebnis unbekannt.
  const PUNKTE = ['faktoren', 'versuch', 'einloesen', 'andere_abmelden', 'entfernen:f1', 'entfernen:f2', 'loeschen']

  for (const art of ['scheitert', 'antwortVerloren'] as const) {
    for (const punkt of PUNKTE) {
      test(`${punkt} ${art === 'scheitert' ? 'scheitert' : 'wirkt, Antwort verloren'}: kein falscher Erfolg, derselbe Code führt zu Ende`, async () => {
        const a = await mitCodes({ aal: 'aal1', [art]: [punkt] })
        const erste = await einloesen(a).catch(() => null)
        if (erste?.status === 200) {
          assert.deepEqual(verifizierte(a), [])
          assert.deepEqual([...a.welt.sitzungen], ['eigene'])
        }
        // Nie fällt ein Faktor, solange die fremde Sitzung noch lebt.
        if (a.welt.sitzungen.has('fremde')) assert.deepEqual(verifizierte(a), ['f1'])
        assert.ok(a.satz() === null || (await a.offen()) >= CODE_ANZAHL - 1, 'höchstens ein Code verbraucht')

        a.welt[art].clear()
        if (erste?.status !== 200) assert.deepEqual(await einloesen(a), FERTIG)
        assert.deepEqual(verifizierte(a), [])
        assert.deepEqual([...a.welt.sitzungen], ['eigene'])
      })
    }
  }

  test('der letzte Code führt auch nach mehreren Ausfällen noch zum Ziel', async () => {
    const a = await mitCodes({ aal: 'aal1', scheitert: ['andere_abmelden'] })
    for (const [hash] of [...a.satz()!.hashes].slice(1)) a.satz()!.hashes.set(hash, 0)
    assert.equal(await a.offen(), 1)
    assert.deepEqual(await einloesen(a), OFFEN)
    a.welt.scheitert = new Set(['entfernen:f1'])
    assert.deepEqual(await einloesen(a), OFFEN)
    a.welt.jetzt += TAG_MS - 1
    a.welt.scheitert.clear()
    assert.deepEqual(await einloesen(a), FERTIG)
  })

  test('nach 24 Stunden nimmt derselbe Code nichts mehr auf', async () => {
    const a = await mitCodes({ aal: 'aal1', scheitert: ['andere_abmelden'] })
    assert.deepEqual(await einloesen(a), OFFEN)
    a.welt.scheitert.clear()
    a.welt.jetzt += TAG_MS
    assert.deepEqual(await einloesen(a), UNGUELTIG)
    assert.deepEqual(verifizierte(a), ['f1'])
  })

  test('bleibt ein zweiter bestätigter Faktor übrig, ist es kein Erfolg; die Wiederaufnahme entfernt auch ihn', async () => {
    const a = await mitCodes({ aal: 'aal1', scheitert: ['entfernen:f3'] })
    // Jünger als der Codesatz, aber älter als der Beginn: Der Satz passt danach zu keinem Faktor mehr.
    a.welt.faktoren.push({ ...FAKTOR, id: 'f3', created_at: new Date(JETZT + 1000).toISOString() })
    assert.deepEqual(await einloesen(a), OFFEN)
    assert.deepEqual(verifizierte(a), ['f3'])
    a.welt.scheitert.clear()
    assert.deepEqual(await einloesen(a, a.codes[1]), UNGUELTIG, 'ein weiterer Code ist jetzt veraltet und bleibt unverbraucht')
    assert.equal(await a.offen(), CODE_ANZAHL - 1)
    assert.deepEqual(await einloesen(a), FERTIG)
  })

  test('scheitert das Nachlesen, ist das Ergebnis offen, auch wenn alles gewirkt hat', async () => {
    const a = await mitCodes({ aal: 'aal1' })
    a.welt.dazwischen['entfernen:f2'] = () => { a.welt.scheitert.add('faktoren') }
    assert.deepEqual(await einloesen(a), OFFEN)
    a.welt.scheitert.clear()
    assert.deepEqual(await einloesen(a), { status: 409, body: { ok: false, code: 'kein_faktor' } })
  })

  test('eine während der Wiederherstellung neu eingerichtete App bleibt, und es heisst nicht «2FA ist aus»', async () => {
    const a = await mitCodes({ aal: 'aal1' })
    a.welt.dazwischen.andere_abmelden = () => {
      a.welt.faktoren.push({ ...FAKTOR, id: 'neu', created_at: new Date(a.welt.jetzt + 1000).toISOString() })
    }
    assert.deepEqual(await einloesen(a), { status: 409, body: { ok: false, code: 'faktor_neu' } })
    assert.deepEqual(verifizierte(a), ['neu'])
  })

  test('ein eingelöster Code entfernt später nie eine neu eingerichtete App', async () => {
    const a = await mitCodes({ aal: 'aal1', scheitert: ['loeschen'] })
    assert.deepEqual(await einloesen(a), FERTIG)
    a.welt.scheitert.clear()
    a.welt.faktoren = [{ ...FAKTOR, id: 'neu', created_at: new Date(a.welt.jetzt + STUNDE_MS).toISOString() }]
    assert.deepEqual(await einloesen(a), { status: 409, body: { ok: false, code: 'faktor_neu' } })
    assert.deepEqual(await einloesen(a, a.codes[1]), UNGUELTIG)
    assert.deepEqual(verifizierte(a), ['neu'])
  })

  test('ist die eigene Sitzung schon beendet, fällt kein Faktor', async () => {
    const a = await mitCodes({ aal: 'aal1' })
    a.welt.dazwischen.andere_abmelden = () => { a.welt.sitzungen = new Set(['fremde']) }
    assert.deepEqual(await einloesen(a), OFFEN)
    assert.deepEqual(verifizierte(a), ['f1'])
  })

  test('gleichzeitige Einlösungen: gleicher oder verschiedener Code, nie ein falscher Erfolg', async () => {
    for (const wahl of [() => 0, (i: number) => i]) {
      const a = await mitCodes({ aal: 'aal1' })
      const antworten = await Promise.all([0, 1, 2, 3].map((i) => einloesen(a, a.codes[wahl(i)])))
      assert.ok(antworten.some(({ status }) => status === 200))
      assert.deepEqual(verifizierte(a), [])
      for (const { status, body } of antworten) assert.ok(status === 200 || body.code === 'code_ungueltig', String(body.code))
    }
  })

  test('das Aufräumen trifft keinen Satz, der inzwischen neu erstellt wurde', async () => {
    const a = await mitCodes({ aal: 'aal1' })
    a.welt.dazwischen.loeschen = () => { a.welt.satz = { ...a.welt.satz!, id: 'neuer' } }
    assert.deepEqual(await einloesen(a), FERTIG)
    assert.equal(a.satz()?.id, 'neuer')
  })
})

describe('Dienst: nur bestätigte Antworten zählen', () => {
  let antwort: { status: number; body: unknown }
  let anfragen: string[] = []
  async function mitDienst(pruefen: (dienst: WiederherstellungDienst) => Promise<void>) {
    const server = createServer((req, res) => {
      anfragen.push(`${req.method} ${req.url} ${req.headers.authorization}`)
      res.writeHead(antwort.status, { 'content-type': 'application/json' })
      res.end(antwort.status === 204 ? undefined : JSON.stringify(antwort.body))
    })
    await new Promise<void>((fertig) => server.listen(0, '127.0.0.1', fertig))
    const namen = ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
    const vorher = namen.map((name) => process.env[name])
    process.env.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'platzhalter'
    anfragen = []
    try {
      await pruefen(wiederherstellungDienst()!)
    } finally {
      server.closeAllConnections()
      server.close()
      for (const [i, name] of namen.entries()) {
        if (vorher[i] === undefined) delete process.env[name]
        else process.env[name] = vorher[i]
      }
    }
  }

  test('Abmelden der anderen Sitzungen: 401, 403 und 404 sind kein Erfolg', () => mitDienst(async (dienst) => {
    antwort = { status: 204, body: null }
    await dienst.andereAbmelden('token')
    assert.deepEqual(anfragen, ['POST /auth/v1/logout?scope=others Bearer token'])
    for (const status of [401, 403, 404, 500]) {
      antwort = { status, body: { code: 'session_not_found', msg: 'x' } }
      await assert.rejects(() => dienst.andereAbmelden('token'), /wiederherstellung_sitzungen/, String(status))
    }
  }))

  test('eine unlesbare Faktorenliste ist nicht «keine Faktoren»', () => mitDienst(async (dienst) => {
    for (const leer of [null, []]) {
      antwort = { status: 200, body: leer }
      assert.deepEqual(await dienst.faktoren('11111111-1111-4111-8111-111111111111'), [])
    }
    for (const body of [{}, 'x', [null], [{ id: 'f1', status: 'verified' }], [{ ...FAKTOR, created_at: 'gestern' }]]) {
      antwort = { status: 200, body }
      await assert.rejects(() => dienst.faktoren('11111111-1111-4111-8111-111111111111'), /unlesbar/, JSON.stringify(body))
    }
  }))

  test('Einlösen: nur ein lesbarer Zeitpunkt zählt, `null` heisst ungültig, Fehlendes ist ein Fehler', () => mitDienst(async (dienst) => {
    antwort = { status: 200, body: { eingeloest: true, beginn: '2026-12-24T10:00:00+00:00' } }
    assert.equal(await dienst.einloesen(KONTO, 's', 'h', true), '2026-12-24T10:00:00+00:00')
    antwort = { status: 200, body: { eingeloest: false, beginn: null } }
    assert.equal(await dienst.einloesen(KONTO, 's', 'h', true), null)
    for (const body of [{}, { eingeloest: true }, { beginn: 'x' }, null]) {
      antwort = { status: 200, body }
      await assert.rejects(() => dienst.einloesen(KONTO, 's', 'h', true), /unlesbar/)
    }
  }))
})

describe('Wiederherstellungscodes: Betrieb ohne installierte Migration', () => {
  test('bei geschlossenem Gate antwortet die Route PREPARED_DISABLED, ohne eine Sitzung zu lesen', async () => {
    const vorher = process.env.JETNITY_MFA_RECOVERY_CODES
    delete process.env.JETNITY_MFA_RECOVERY_CODES
    try {
      const antwort = await wiederherstellungBeantworten(new Request('http://jetnity.test/x'), async () => assert.fail('nicht erreichbar'))
      assert.equal(antwort.status, 503)
      assert.equal(antwort.headers.get('cache-control'), 'no-store')
      assert.equal((await antwort.json()).stand, 'PREPARED_DISABLED')
    } finally {
      if (vorher !== undefined) process.env.JETNITY_MFA_RECOVERY_CODES = vorher
    }
  })

  test('eine fehlende Funktion ist NichtInstalliert, ein anderer Fehler nicht', async () => {
    let code = 'PGRST202'
    const server = createServer((_req, res) => {
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ code, message: 'x', details: null, hint: null }))
    })
    await new Promise<void>((fertig) => server.listen(0, '127.0.0.1', fertig))
    const vorher = [process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY]
    process.env.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'platzhalter'
    try {
      const dienst = wiederherstellungDienst()!
      await assert.rejects(() => dienst.stand(KONTO), NichtInstalliert)
      code = '57014'
      await assert.rejects(() => dienst.stand(KONTO), (fehler) => !(fehler instanceof NichtInstalliert))
    } finally {
      server.close()
      for (const [i, name] of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].entries()) {
        if (vorher[i] === undefined) delete process.env[name]
        else process.env[name] = vorher[i]
      }
    }
  })

  test('kein Server-Log nennt Code, Salz oder Hash', () => {
    for (const datei of ['wiederherstellung-ablauf.ts', 'wiederherstellung-anfrage.ts', 'wiederherstellung-dienst.ts', 'wiederherstellungscodes.ts']) {
      const quelle = readFileSync(join(__dirname, datei), 'utf8')
      for (const [, argumente] of quelle.matchAll(/console\.\w+\((.*)\)/g)) {
        assert.doesNotMatch(argumente, /\b(?:code|codes|eingabe|salz|hash)\b/, datei)
      }
    }
  })
})
