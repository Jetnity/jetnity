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

function aufbau(optionen: { aal?: string; totpAlter?: number; faktoren?: unknown; schritteFehler?: string } = {}) {
  const schritte: string[] = []
  let satz: { salz: string; erstelltUm: string; offen: Set<string>; gesamt: number } | null = null
  const schritt = (name: string) => {
    schritte.push(name)
    if (optionen.schritteFehler === name) throw new Error(name)
  }
  const dienst: WiederherstellungDienst = {
    async stand() {
      return satz ? { vorhanden: true, offen: satz.offen.size, gesamt: satz.gesamt, erstelltUm: satz.erstelltUm } : { vorhanden: false }
    },
    async ersetzen(_konto, salz, hashes) {
      schritt('ersetzen')
      satz = { salz, erstelltUm: new Date(JETZT).toISOString(), offen: new Set(hashes), gesamt: hashes.length }
      return this.stand(KONTO)
    },
    async versuch() {
      schritt('versuch')
      return satz ? { stand: 'offen', satzId: 's1', salz: satz.salz, erstelltUm: satz.erstelltUm } : { stand: 'keine' }
    },
    async einloesen(_konto, _satz, hash) {
      schritt('einloesen')
      return satz?.offen.delete(hash) ?? false
    },
    async loeschen() { schritt('loeschen'); satz = null },
    async faktoren() { schritt('faktoren'); return [{ id: 'f1', status: 'verified' }, { id: 'f2', status: 'unverified' }] },
    async faktorEntfernen(_konto, faktor) { schritt(`entfernen:${faktor}`) },
  }
  const sitzung: Sitzung = {
    konto: { id: KONTO, factors: 'faktoren' in optionen ? optionen.faktoren : [FAKTOR] },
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
      signOut: async () => { schritt('andere_abmelden'); return { error: null } },
    },
  }
  return { dienst, sitzung, schritte, satz: () => satz }
}

async function mitCodes(optionen: Parameters<typeof aufbau>[0] = {}) {
  const a = aufbau(optionen)
  const satz = await codesatzErzeugen()
  await a.dienst.ersetzen(KONTO, satz.salz, satz.hashes)
  a.schritte.length = 0
  return { ...a, codes: satz.codes }
}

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
    for (const code of codes) assert.equal(a.satz()!.offen.has(code), false)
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

  test('vor dem zweiten Faktor nennt der Stand keine Zahlen', async () => {
    const a = await mitCodes({ aal: 'aal1' })
    assert.deepEqual((await standLesen(a.dienst, a.sitzung)).body, { ok: true, stand: 'AKTIV' })
  })
})

describe('Wiederherstellungscodes: Einlösen', () => {
  test('die Reihenfolge schützt: prüfen, entwerten, andere abmelden, dann Faktoren entfernen', async () => {
    const a = await mitCodes({ aal: 'aal1' })
    assert.deepEqual(await codeEinloesen(a.dienst, a.sitzung, a.codes[3].toLowerCase()), { status: 200, body: { ok: true } })
    assert.deepEqual(a.schritte, [
      'faktoren', 'versuch', 'einloesen', 'andere_abmelden', 'entfernen:f1', 'entfernen:f2', 'loeschen',
    ])
  })

  test('ein Code gilt genau einmal', async () => {
    const a = await mitCodes({ aal: 'aal1', schritteFehler: 'andere_abmelden' })
    const erster = await codeEinloesen(a.dienst, a.sitzung, a.codes[0])
    assert.deepEqual([erster.status, erster.body.code], [503, 'abschluss_offen'])
    assert.equal(a.schritte.some((s) => s.startsWith('entfernen')), false)
    const zweiter = await codeEinloesen(a.dienst, a.sitzung, a.codes[0])
    assert.deepEqual([zweiter.status, zweiter.body.code], [400, 'code_ungueltig'])
    assert.equal(a.satz()!.offen.size, CODE_ANZAHL - 1)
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
    for (const antwort of antworten) assert.deepEqual(antwort, { status: 400, body: { ok: false, code: 'code_ungueltig' } })
    assert.equal(veraltet.satz()!.offen.size, CODE_ANZAHL)
  })

  test('ist die Auth-Verwaltung nicht erreichbar, verbraucht das keinen Code', async () => {
    const a = await mitCodes({ schritteFehler: 'faktoren' })
    await assert.rejects(() => codeEinloesen(a.dienst, a.sitzung, a.codes[0]))
    assert.equal(a.satz()!.offen.size, CODE_ANZAHL)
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
