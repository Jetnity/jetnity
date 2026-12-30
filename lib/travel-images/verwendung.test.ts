import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'

import * as Verwendet from '@/app/api/travel-images/verwendet/route'
import { POST } from '@/app/api/travel-images/verwendet/route'
import { budgetAnschliessen } from './budget'
import { gemeinsamesBudgetDoppelgaenger } from './budget-doppelgaenger'
import { fotoAusAntwort } from './foto'
import { unsplashOrtsfoto, unsplashVerwendungMelden, unsplashZuruecksetzen, type OrtsfotoOptionen } from './unsplash'
import { SCHLUESSEL, antwort, netzMocken, treffer, zermattOrt } from './unsplash-testhilfen'

// «Download»-Meldung an Unsplash: Auslöser ist die tatsächliche Darstellung im Browser, nie die Suche und nie das
// Ausliefern. Hier alles mit Mocks; das Verhalten der echten API ist getrennt NOT_RUN bis zum Preview-Zugang des PO.

const MIT_SCHLUESSEL = { UNSPLASH_ACCESS_KEY: SCHLUESSEL, VERCEL_ENV: 'preview' }
const ADRESSE = 'https://api.unsplash.com/photos/Dwu85P9SOIk/download?ixid=ZG93bmxvYWQtaXhpZA'
const STUNDE = 3_600_000

function optionen(zusatz: Partial<OrtsfotoOptionen> = {}): OrtsfotoOptionen {
  return { lesen: async () => ({ art: 'ort', ort: zermattOrt }), umgebung: MIT_SCHLUESSEL, ...zusatz }
}

function mitMeldung(id = 'Dwu85P9SOIk', adresse: unknown = `https://api.unsplash.com/photos/${id}/download?ixid=ZG93bmxvYWQtaXhpZA`, abweichung: Record<string, unknown> = {}) {
  return treffer({ id, links: { self: `https://api.unsplash.com/photos/${id}`, download_location: adresse }, ...abweichung })
}

/** Spiegelt die Signatur der Meldekennung, um gültig signierte, aber bösartige Nutzlasten zu bauen. */
function signieren(schluessel: string, nutzlast: unknown): string {
  const abgeleitet = createHmac('sha256', schluessel).update('jetnity.unsplash.verwendet.v1', 'utf8').digest()
  const text = Buffer.from(JSON.stringify(nutzlast), 'utf8').toString('base64url')
  return `${text}.${createHmac('sha256', abgeleitet).update(text, 'utf8').digest('base64url')}`
}

async function fotoMitKennung(): Promise<string> {
  const e = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(e.art, 'foto')
  assert.ok(e.art === 'foto' && e.foto.meldung)
  return e.art === 'foto' ? e.foto.meldung! : ''
}

const ALT = { key: process.env.UNSPLASH_ACCESS_KEY, env: process.env.VERCEL_ENV }

beforeEach(() => {
  budgetAnschliessen(gemeinsamesBudgetDoppelgaenger())
  unsplashZuruecksetzen()
})
afterEach(() => {
  unsplashZuruecksetzen()
  budgetAnschliessen(null)
  if (ALT.key === undefined) delete process.env.UNSPLASH_ACCESS_KEY
  else process.env.UNSPLASH_ACCESS_KEY = ALT.key
  if (ALT.env === undefined) delete process.env.VERCEL_ENV
  else process.env.VERCEL_ENV = ALT.env
})

test('Auslöser: Suche und Auslieferung melden nichts; es geht nur die Suche hinaus', async (t) => {
  const aufrufe = netzMocken(t, () => antwort([mitMeldung()]))
  for (let i = 0; i < 3; i += 1) assert.equal((await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())).art, 'foto')
  for (let i = 0; i < 20; i += 1) await new Promise((fertig) => setImmediate(fertig))
  assert.equal(aufrufe.length, 1)
  assert.equal(aufrufe[0]!.url.pathname, '/search/photos')
  assert.ok(aufrufe.every((a) => !a.url.pathname.endsWith('/download')), 'nie ein Download-Aufruf ohne Meldung des Browsers')
})

test('Kennung: das Foto trägt eine signierte Meldekennung statt einer Adresse, ohne Schlüssel und ohne Host', async (t) => {
  netzMocken(t, () => antwort([mitMeldung()]))
  const kennung = await fotoMitKennung()
  const [nutzlast = '', signatur = ''] = kennung.split('.')
  assert.match(signatur, /^[A-Za-z0-9_-]{43}$/)
  const [id, suche, bis] = JSON.parse(Buffer.from(nutzlast, 'base64url').toString('utf8')) as [string, string, number]
  assert.equal(id, 'Dwu85P9SOIk')
  assert.equal(suche, '?ixid=ZG93bmxvYWQtaXhpZA', 'nur der öffentliche Parameter ixid')
  assert.ok(bis > Date.now() && bis <= Date.now() + 73 * STUNDE)
  assert.ok(!kennung.includes(SCHLUESSEL) && !Buffer.from(nutzlast, 'base64url').toString('utf8').includes(SCHLUESSEL))
  assert.doesNotMatch(Buffer.from(nutzlast, 'base64url').toString('utf8'), /api\.unsplash\.com|download_location|https?:/i)
})

test('Kennung: der Browser übernimmt sie nur in der erwarteten Form; ohne Download-Adresse gibt es keine', async (t) => {
  netzMocken(t, () => antwort([mitMeldung()]))
  const e = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(e.art, 'foto')
  const foto = e.art === 'foto' ? e.foto : null
  assert.ok(fotoAusAntwort(foto)?.meldung)
  for (const falsch of ['', 'abc', 'a.b', `${'x'.repeat(2000)}.${'y'.repeat(43)}`, 42, null, { a: 1 }]) {
    assert.equal(fotoAusAntwort({ ...foto, meldung: falsch })?.meldung, undefined, String(falsch).slice(0, 30))
  }
  assert.ok(fotoAusAntwort({ ...foto, meldung: 'z' }), 'eine ungültige Kennung macht das Foto nicht unbrauchbar')

  unsplashZuruecksetzen()
  netzMocken(t, () => antwort([treffer()]))
  const ohne = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.ok(ohne.art === 'foto' && ohne.foto.meldung === undefined, 'ohne `download_location` keine Kennung (das Foto bleibt anzeigbar)')
})

test('Meldung: genau ein Aufruf an die Adresse des Fotos, mit Schlüssel nur im Kopf, und der Aufruf wartet auf den Anbieter', async (t) => {
  netzMocken(t, () => antwort([mitMeldung()]))
  const kennung = await fotoMitKennung()
  t.mock.restoreAll()
  const ereignisse: string[] = []
  const aufrufe = netzMocken(t, async () => {
    ereignisse.push('Aufruf')
    await new Promise((fertig) => setTimeout(fertig, 30))
    ereignisse.push('Antwort')
    return new Response('{"url":"https://images.unsplash.com/x"}', { status: 200 })
  })
  const ergebnis = await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL })
  ereignisse.push('zurück')
  assert.equal(ergebnis, 'gemeldet')
  assert.deepEqual(ereignisse, ['Aufruf', 'Antwort', 'zurück'], 'kein Hintergrundauftrag: erst die Antwort des Anbieters, dann die Rückgabe')
  assert.equal(aufrufe.length, 1)
  assert.equal(aufrufe[0]!.url.href, ADRESSE)
  assert.equal(aufrufe[0]!.kopf.get('authorization'), `Client-ID ${SCHLUESSEL}`)
  assert.ok(!aufrufe[0]!.url.href.includes(SCHLUESSEL))
})

test('Entdoppelung: dasselbe Foto wird je Instanz einmal gemeldet; gleichzeitige Meldungen teilen sich einen Aufruf', async (t) => {
  netzMocken(t, () => antwort([mitMeldung()]))
  const kennung = await fotoMitKennung()
  t.mock.restoreAll()
  const aufrufe = netzMocken(t, async () => {
    await new Promise((fertig) => setTimeout(fertig, 20))
    return new Response('{}', { status: 200 })
  })
  const gleichzeitig = await Promise.all(Array.from({ length: 6 }, () => unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL })))
  assert.equal(aufrufe.length, 1)
  assert.ok(gleichzeitig.every((e) => e === 'gemeldet'))
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'bereits')
  assert.equal(aufrufe.length, 1)
})

test('Verworfene und nie dargestellte Fotos werden nie gemeldet: nur die Kennung, die der Browser schickt, löst einen Aufruf aus', async (t) => {
  const aufrufe = netzMocken(t, (n) => (n === 1
    ? antwort([
        mitMeldung('AAAAAA1', undefined, { user: { name: 'Eins', username: 'eins' } }),
        mitMeldung('BBBBBB2', undefined, { user: { name: 'Zwei', username: 'zwei' } }),
        mitMeldung('CCCCCC3', undefined, { user: { name: 'Drei', username: 'drei' } }),
        mitMeldung('DDDDDD4', undefined, { user: { name: 'Vier', username: 'vier' } }),
        mitMeldung('XXXXXX5', undefined, { width: 800, height: 600 }),
      ])
    : new Response('{}', { status: 200 })))
  const erstes = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  const zweites = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ nr: 1 }))
  const drittes = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ nr: 2 }))
  assert.ok(erstes.art === 'foto' && zweites.art === 'foto' && drittes.art === 'foto')
  assert.equal(aufrufe.length, 1, 'drei Fotos ausgeliefert, kein Download-Aufruf')
  // Nur das zweite Foto wird im Browser tatsächlich geladen.
  assert.equal(await unsplashVerwendungMelden(zweites.foto.meldung, { umgebung: MIT_SCHLUESSEL }), 'gemeldet')
  assert.deepEqual(aufrufe.filter((a) => a.url.pathname.endsWith('/download')).map((a) => a.url.pathname), ['/photos/BBBBBB2/download'])
})

test('Prüfung: falsche, fremd signierte, manipulierte und abgelaufene Kennungen lösen nichts aus', async (t) => {
  netzMocken(t, () => antwort([mitMeldung()]))
  const echt = await fotoMitKennung()
  t.mock.restoreAll()
  const aufrufe = netzMocken(t, () => new Response('{}', { status: 200 }))
  const [nutzlast = '', signatur = ''] = echt.split('.')
  const andereId = Buffer.from(JSON.stringify(['ANDERE1234', '?ixid=ZG93bmxvYWQtaXhpZA', Date.now() + STUNDE]), 'utf8').toString('base64url')
  const jetzt = Date.now()
  const faelle: Array<[string, unknown]> = [
    ['leer', ''],
    ['Zahl', 42],
    ['null', null],
    ['Objekt', { meldung: echt }],
    ['ohne Punkt', nutzlast],
    ['ohne Signatur', `${nutzlast}.`],
    ['Signatur geändert', `${nutzlast}.${signatur.slice(0, -1)}${signatur.endsWith('A') ? 'B' : 'A'}`],
    ['andere Foto-Kennung, alte Signatur', `${andereId}.${signatur}`],
    ['mit anderem Schlüssel signiert', signieren('anderer-schluessel-nur-fuer-tests', ['Dwu85P9SOIk', '?ixid=abc', jetzt + STUNDE])],
    ['abgelaufen', signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', jetzt - 1000])],
    ['Frist zu weit in der Zukunft', signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', jetzt + 200 * STUNDE])],
    ['Frist kein Zahlenwert', signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', 'bald'])],
    ['Nutzlast kein Feld', signieren(SCHLUESSEL, { id: 'Dwu85P9SOIk' })],
    ['Foto-Kennung mit Pfad', signieren(SCHLUESSEL, ['../me', '', jetzt + STUNDE])],
    ['Foto-Kennung zu kurz', signieren(SCHLUESSEL, ['abc', '', jetzt + STUNDE])],
    ['anderer Host über die Suche', signieren(SCHLUESSEL, ['Dwu85P9SOIk', '@evil.example/x', jetzt + STUNDE])],
    ['anderer Pfad über die Suche', signieren(SCHLUESSEL, ['Dwu85P9SOIk', '/../../me', jetzt + STUNDE])],
    ['Leerzeichen im Parameter', signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=a b', jetzt + STUNDE])],
    ['Skript im Parameter', signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=<script>', jetzt + STUNDE])],
    ['zu viele Parameter', signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?a=1&b=2&c=3&d=4&e=5', jetzt + STUNDE])],
    ['Parameter zu lang', signieren(SCHLUESSEL, ['Dwu85P9SOIk', `?ixid=${'a'.repeat(400)}`, jetzt + STUNDE])],
  ]
  for (const [name, kennung] of faelle) {
    assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'ungueltig', name)
  }
  assert.equal(aufrufe.length, 0, 'keine einzige Kennung dieser Liste ruft die API auf')
  assert.equal(await unsplashVerwendungMelden(signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', jetzt + 71 * STUNDE]), { umgebung: MIT_SCHLUESSEL }), 'gemeldet', 'eine gültige Kennung kurz vor Fristende geht durch')
  assert.equal(aufrufe.length, 1)
})

test('Fehlschläge: höchstens dreimal je Foto, mit Pause dazwischen, jeder Versuch kostet eine Reservierung', async (t) => {
  let jetzt = 5_000_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const port = gemeinsamesBudgetDoppelgaenger({ uhr: () => jetzt })
  budgetAnschliessen(port)
  const kennung = signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', jetzt + 48 * STUNDE])
  const aufrufe = netzMocken(t, () => new Response('Fehler', { status: 500 }))
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'zurueckgestellt')
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'zurueckgestellt')
  assert.equal(aufrufe.length, 1, 'innerhalb der Pause kein zweiter Versuch')
  jetzt += 11 * 60_000
  await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL })
  jetzt += 11 * 60_000
  await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL })
  jetzt += 11 * 60_000
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'zurueckgestellt')
  assert.equal(aufrufe.length, 3, 'nach dem dritten Versuch ist Schluss')
  assert.equal(port.reserviert(), 3)
})

test('Netzfehler und Zeitüberschreitung: kein Wurf; die offene Sendung bleibt zu', async (t) => {
  let jetzt = 5_100_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const kennung = signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', jetzt + 48 * STUNDE])
  const aufrufe = netzMocken(t, () => {
    throw new Error(`Netzwerkfehler mit Kopf Client-ID ${SCHLUESSEL}`)
  })
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'zurueckgestellt')
  jetzt += 11 * 60_000
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'zurueckgestellt')
  assert.equal(aufrufe.length, 1, 'eine verlorene Antwort öffnet keine zweite Freigabe')
})

test('429 bei der Meldung: der Anbieter pausiert alle weiteren Aufrufe, auch die Suche', async (t) => {
  const kennung = signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', Date.now() + 48 * STUNDE])
  const aufrufe = netzMocken(t, () => new Response('{}', { status: 429 }))
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'zurueckgestellt')
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 1)
})

test('Ohne Zugang, in Production oder ohne gemeinsames Budget geschieht nichts', async (t) => {
  const kennung = signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', Date.now() + 48 * STUNDE])
  const aufrufe = netzMocken(t, () => new Response('{}', { status: 200 }))
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: { ...MIT_SCHLUESSEL, VERCEL_ENV: 'production' } }), 'aus')
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: { VERCEL_ENV: 'preview' } }), 'aus')
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: {} }), 'aus')
  budgetAnschliessen(null)
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'aus')
  assert.equal(aufrufe.length, 0)
})

test('Begrenzung je Client: wer in zehn Minuten mehr als 40 Meldungen schickt, wird zurückgestellt', async (t) => {
  budgetAnschliessen(gemeinsamesBudgetDoppelgaenger({ limit: 500 }))
  const aufrufe = netzMocken(t, () => new Response('{}', { status: 200 }))
  const ergebnisse: string[] = []
  for (let i = 0; i < 45; i += 1) {
    const kennung = signieren(SCHLUESSEL, [`Foto${String(i).padStart(6, '0')}`, '?ixid=abc', Date.now() + 48 * STUNDE])
    ergebnisse.push(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL, client: 'ip:6.6.6.6' }))
  }
  assert.equal(ergebnisse.filter((e) => e === 'gemeldet').length, 40)
  assert.equal(ergebnisse.filter((e) => e === 'zurueckgestellt').length, 5)
  assert.equal(aufrufe.length, 40)
  const anderer = await unsplashVerwendungMelden(signieren(SCHLUESSEL, ['ANDERES123', '?ixid=abc', Date.now() + 48 * STUNDE]), { umgebung: MIT_SCHLUESSEL, client: 'ip:7.7.7.7' })
  assert.equal(anderer, 'gemeldet', 'ein anderer Client wird nicht mitbegrenzt')
})

// ---------------------------------------------------------------------------------------------
// Weg `POST /api/travel-images/verwendet`
// ---------------------------------------------------------------------------------------------

function post(inhalt: unknown, kopf: Record<string, string> = { 'content-type': 'application/json' }): Request {
  const body = typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt)
  return new Request('https://jetnity.test/api/travel-images/verwendet', { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.9', ...kopf }, body })
}

test('Weg: nur POST, ohne Cache; sonst nichts exportiert', () => {
  assert.deepEqual(Object.keys(Verwendet).sort(), ['POST'])
})

test('Weg: Eingabe streng geprüft (nur JSON, höchstens 2 KB, genau ein Feld «meldung» als Text), ohne Netz', async (t) => {
  process.env.UNSPLASH_ACCESS_KEY = SCHLUESSEL
  process.env.VERCEL_ENV = 'preview'
  const aufrufe = netzMocken(t, () => new Response('{}', { status: 200 }))
  const faelle: Array<[string, Request, number, string]> = [
    ['kein JSON-Typ', post('{"meldung":"x"}', { 'content-type': 'text/plain' }), 415, 'ungueltig'],
    ['ohne Typ', post('{"meldung":"x"}', {}), 415, 'ungueltig'],
    ['leer', post(''), 400, 'ungueltig'],
    ['zu gross', post(`{"meldung":"${'a'.repeat(3000)}"}`), 413, 'ungueltig'],
    ['kein JSON', post('{nein'), 400, 'ungueltig'],
    ['Liste', post([1, 2]), 400, 'ungueltig'],
    ['null', post('null'), 400, 'ungueltig'],
    ['anderes Feld', post({ url: 'https://api.unsplash.com/photos/x/download' }), 400, 'ungueltig'],
    ['zusätzliches Feld', post({ meldung: 'x', url: 'https://evil.example' }), 400, 'ungueltig'],
    ['Zahl statt Text', post({ meldung: 5 }), 400, 'ungueltig'],
    ['keine Prüfung einer Kennung bei deaktiviertem Dienst', post({ meldung: 'abc' }), 200, 'aus'],
  ]
  for (const [name, anfrage, status, inhalt] of faelle) {
    const antwort = await POST(anfrage)
    assert.equal(antwort.status, status, name)
    assert.deepEqual(await antwort.json(), { status: inhalt }, name)
    assert.equal(antwort.headers.get('cache-control'), 'no-store', name)
  }
  assert.equal(aufrufe.length, 0)
})

test('Weg: selbst eine gültige Kennung bleibt ohne Zweckfreigabe gesperrt', async (t) => {
  process.env.UNSPLASH_ACCESS_KEY = SCHLUESSEL
  process.env.VERCEL_ENV = 'preview'
  const kennung = signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', Date.now() + 48 * STUNDE])
  const aufrufe = netzMocken(t, () => new Response('{"url":"https://images.unsplash.com/x"}', { status: 200 }))
  const erste = await POST(post({ meldung: kennung }))
  assert.equal(erste.status, 200)
  const text = await erste.text()
  assert.deepEqual(JSON.parse(text), { status: 'aus' })
  assert.ok(!text.includes(SCHLUESSEL) && !/unsplash|download/i.test(text))
  assert.deepEqual(await (await POST(post({ meldung: kennung }))).json(), { status: 'aus' })
  assert.equal(aufrufe.length, 0)
  // Retain the underlying adapter's positive and duplicate checks with a synthetic transport.
  assert.equal(await unsplashVerwendungMelden(kennung), 'gemeldet')
  assert.equal(await unsplashVerwendungMelden(kennung), 'bereits')
  assert.equal(aufrufe.length, 1)
})

test('Weg: ohne Zugang oder in Production antwortet er «aus» und ruft nichts auf', async (t) => {
  const kennung = signieren(SCHLUESSEL, ['Dwu85P9SOIk', '?ixid=abc', Date.now() + 48 * STUNDE])
  const aufrufe = netzMocken(t, () => new Response('{}', { status: 200 }))
  delete process.env.UNSPLASH_ACCESS_KEY
  process.env.VERCEL_ENV = 'preview'
  assert.deepEqual(await (await POST(post({ meldung: kennung }))).json(), { status: 'aus' })
  process.env.UNSPLASH_ACCESS_KEY = SCHLUESSEL
  process.env.VERCEL_ENV = 'production'
  assert.deepEqual(await (await POST(post({ meldung: kennung }))).json(), { status: 'aus' })
  assert.equal(aufrufe.length, 0)
})

test('Weg: ohne Konto, ohne Cookies und ohne Dienstrolle; die Datei ruft die API nie selbst auf', () => {
  const quelle = readFileSync(join(process.cwd(), 'app/api/travel-images/verwendet/route.ts'), 'utf8')
  assert.doesNotMatch(quelle, /supabase|service_role|SUPABASE|cookies\(|process\.env|UNSPLASH_ACCESS_KEY|\bfetch\s*\(/)
  assert.match(quelle, /providerOpsRateKennungAus/, 'Begrenzung je Client')
})
