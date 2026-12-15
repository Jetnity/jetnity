import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, test, type TestContext } from 'node:test'

import { ENTWICKLUNGS_PROJEKT_REF, PRODUKTIONS_PROJEKT_REF } from '@/lib/account/kontoloeschung-vertrag'
import { budgetAnschliessen, budgetBindungPasst, budgetIstAngeschlossen, budgetQuelle, type GemeinsamesBudget } from './budget'
import { budgetBereitstellen } from './budget-datenbank'
import { gemeinsamesBudgetDoppelgaenger } from './budget-doppelgaenger'
import {
  unsplashOrtsfoto,
  unsplashSendungsfehler,
  unsplashVerwendungMelden,
  unsplashZuruecksetzen,
  unsplashZustand,
  type OrtLesung,
  type OrtsfotoOptionen,
} from './unsplash'
import { unsplashProduktionsprobe } from './produktion'
import { SCHLUESSEL, antwort, netzMocken, treffer, zermattOrt } from './unsplash-testhilfen'

// Gemeinsames Stundenbudget für jeden Aufruf von api.unsplash.com (Suche, Meldung, Wiederholung): Die Tests prüfen den
// Vertrag zum Speicher mit einem Doppelgänger. Sie sind KEIN Nachweis, dass im Betrieb ein gemeinsamer, atomarer
// Speicher angeschlossen ist; ohne ihn bleibt Unsplash aus (letzter Test und `budget.ts`).

const MIT_SCHLUESSEL = { UNSPLASH_ACCESS_KEY: SCHLUESSEL, VERCEL_ENV: 'preview' }
const INSTANZ = Symbol.for('jetnity.travel-images.unsplash')
const MELDEADRESSE = (id: string) => `https://api.unsplash.com/photos/${id}/download?ixid=ixid-${id}`

let lesung: OrtLesung
function optionen(zusatz: Partial<OrtsfotoOptionen> = {}): OrtsfotoOptionen {
  return { lesen: async () => lesung, client: undefined, umgebung: MIT_SCHLUESSEL, ...zusatz }
}
function ort(i: number): string {
  const id = `geonames:${7000000 + i}`
  lesung = { art: 'ort', ort: { ...zermattOrt, id } }
  return id
}
function suchtreffer(i = 0): Record<string, unknown> {
  const id = `Foto${String(i).padStart(4, '0')}`
  return treffer({ id, description: 'Matterhorn above Zermatt', links: { download_location: MELDEADRESSE(id) } })
}

/** Führt `arbeit` als eigene «Instanz» aus: eigener Zwischenspeicher, eigene Pause, aber derselbe gemeinsame Port. */
async function alsInstanz<T>(instanzen: Map<number, unknown>, nr: number, arbeit: () => Promise<T>): Promise<T> {
  const halter = globalThis as unknown as Record<symbol, unknown>
  const davor = halter[INSTANZ]
  halter[INSTANZ] = instanzen.get(nr)
  try {
    return await arbeit()
  } finally {
    instanzen.set(nr, halter[INSTANZ])
    halter[INSTANZ] = davor
  }
}

beforeEach(() => {
  unsplashZuruecksetzen()
  lesung = { art: 'ort', ort: zermattOrt }
})
afterEach(() => {
  budgetAnschliessen(null)
  unsplashZuruecksetzen()
})

function meldekennungVon(foto: { meldung?: string }): string {
  assert.ok(foto.meldung, 'das Foto trägt eine Meldekennung')
  return foto.meldung
}

test('Parallelität: 120 gleichzeitige Suchen nach verschiedenen Orten ergeben höchstens 40 Aufrufe, auch bei langsamem Speicher', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger({ verzoegerungMs: 3 })
  budgetAnschliessen(port)
  const aufrufe = netzMocken(t, () => antwort([]))
  const orte = Array.from({ length: 120 }, (_, i) => `geonames:${7100000 + i}`)
  const ergebnisse = await Promise.all(
    orte.map((id, i) =>
      unsplashOrtsfoto(id, 'CH', optionen({
        lesen: async () => ({ art: 'ort', ort: { ...zermattOrt, id, name: `Dorf${i}`, sourceName: `Dorf${i}` } }),
      })),
    ),
  )
  assert.equal(aufrufe.length, 40, 'genau das Gesamtbudget, nie mehr')
  assert.equal(port.reserviert(), 40, 'jede Reservierung entspricht genau einem Aufruf')
  assert.equal(ergebnisse.filter((e) => e.art === 'nicht-verfuegbar' && e.grund === 'limit').length, 80)
  assert.ok(aufrufe.length < 50, 'unter dem Demo-Limit von 50 je Stunde')
})

test('Mehrere Instanzen: jede hat ihren eigenen Zwischenspeicher, das Budget zählt alle zusammen', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger()
  budgetAnschliessen(port)
  const aufrufe = netzMocken(t, () => antwort([]))
  const instanzen = new Map<number, unknown>()
  const ergebnisse: string[] = []
  for (let i = 0; i < 90; i += 1) {
    const id = ort(i)
    const e = await alsInstanz(instanzen, i % 3, () => unsplashOrtsfoto(id, 'CH', optionen()))
    ergebnisse.push(e.art === 'nicht-verfuegbar' ? e.grund : e.art)
  }
  assert.equal(instanzen.size, 3, 'drei getrennte Zustandshalter')
  assert.equal(aufrufe.length, 40, 'zusammen 40 und nicht 40 je Instanz')
  assert.equal(port.reserviert(), aufrufe.length)
  assert.equal(ergebnisse.filter((e) => e === 'limit').length, 50)
})

test('Mischlast: Suche, Meldung und Wiederholung teilen sich dieselben 40 je Stunde (nicht je Art)', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger()
  budgetAnschliessen(port)
  const aufrufe = netzMocken(t, (n, url) => (url.pathname === '/search/photos' ? antwort([suchtreffer(n)]) : new Response('{"url":"https://images.unsplash.com/x"}', { status: 200 })))
  const kennungen: string[] = []
  for (let i = 0; i < 20; i += 1) {
    const e = await unsplashOrtsfoto(ort(i), 'CH', optionen())
    assert.equal(e.art, 'foto', `Suche ${i}`)
    if (e.art === 'foto') kennungen.push(meldekennungVon(e.foto))
  }
  assert.equal(aufrufe.length, 20, '20 Suchen')
  for (const kennung of kennungen) assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'gemeldet')
  assert.equal(aufrufe.length, 40, '20 Suchen und 20 Meldungen sind zusammen 40')
  assert.equal(port.reserviert(), 40)

  const weitere = await unsplashOrtsfoto(ort(99), 'CH', optionen())
  assert.deepEqual(weitere, { art: 'nicht-verfuegbar', grund: 'limit' }, 'die 41. Suche geht nicht hinaus')
  const neu = await unsplashOrtsfoto(ort(0), 'CH', optionen())
  assert.equal(neu.art, 'foto', 'aus dem Zwischenspeicher, ohne Aufruf')
  assert.equal(aufrufe.length, 40, 'kein Aufruf über 40')
})

test('Mischlast: die Meldung verdrängt keine Suche und umgekehrt, wenn das Budget erschöpft ist (beide «zurückgestellt»)', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger({ limit: 2 })
  budgetAnschliessen(port)
  const aufrufe = netzMocken(t, () => antwort([suchtreffer(1)]))
  const erste = await unsplashOrtsfoto(ort(1), 'CH', optionen())
  assert.equal(erste.art, 'foto')
  const kennung = erste.art === 'foto' ? meldekennungVon(erste.foto) : ''
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'gemeldet')
  assert.equal(aufrufe.length, 2)
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'bereits')
  assert.deepEqual(await unsplashOrtsfoto(ort(2), 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 2)
})

test('Wiederholung: jede Wiederholung eines Fehlschlags kostet eine Reservierung', async (t) => {
  let jetzt = 4_000_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const port = gemeinsamesBudgetDoppelgaenger({ limit: 4, uhr: () => jetzt })
  budgetAnschliessen(port)
  const aufrufe = netzMocken(t, () => new Response('boom', { status: 500 }))
  const id = ort(1)
  assert.deepEqual(await unsplashOrtsfoto(id, 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'fehler' })
  jetzt += 6 * 60_000
  assert.deepEqual(await unsplashOrtsfoto(id, 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'fehler' })
  jetzt += 6 * 60_000
  assert.deepEqual(await unsplashOrtsfoto(id, 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'fehler' })
  jetzt += 6 * 60_000
  assert.deepEqual(await unsplashOrtsfoto(id, 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'fehler' })
  jetzt += 6 * 60_000
  assert.deepEqual(await unsplashOrtsfoto(id, 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' }, 'die fünfte Wiederholung hat kein Budget mehr')
  assert.equal(aufrufe.length, 4)
  assert.equal(port.reserviert(), 4, 'Reservierungen und echte Aufrufe stimmen überein')
})

test('Zurücksetzen: nach Ablauf des Stundenfensters steht das Budget wieder zur Verfügung', async (t) => {
  let jetzt = 4_100_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const port = gemeinsamesBudgetDoppelgaenger({ limit: 3, uhr: () => jetzt })
  budgetAnschliessen(port)
  const aufrufe = netzMocken(t, () => antwort([]))
  for (let i = 0; i < 3; i += 1) await unsplashOrtsfoto(ort(i), 'CH', optionen())
  assert.deepEqual(await unsplashOrtsfoto(ort(3), 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 3)
  jetzt += 59 * 60_000
  assert.deepEqual(await unsplashOrtsfoto(ort(4), 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' }, 'nach 59 Minuten noch gesperrt')
  jetzt += 2 * 60_000
  assert.equal((await unsplashOrtsfoto(ort(5), 'CH', optionen())).art, 'kein-foto', 'nach über einer Stunde wieder frei')
  assert.equal(aufrufe.length, 4)
})

test('B05 B06: 401, 403 und 429 schreiben die gemeinsame Sperre, bevor eine weitere Instanz reserviert', async (t) => {
  const instanzen = new Map<number, unknown>()
  const aufrufe = netzMocken(t, (n) => new Response('Rate Limit Exceeded', { status: n === 1 ? 401 : n === 2 ? 403 : 429 }))
  const sperren: number[] = []
  for (const [index, statusName] of ['401', '403', '429'].entries()) {
    const port = gemeinsamesBudgetDoppelgaenger()
    budgetAnschliessen(port)
    unsplashZuruecksetzen()
    assert.deepEqual(
      await alsInstanz(instanzen, index * 2, () => unsplashOrtsfoto(ort(index * 3 + 1), 'CH', optionen())),
      { art: 'nicht-verfuegbar', grund: statusName === '401' ? 'fehler' : 'limit' },
      statusName,
    )
    assert.deepEqual(port.anbieterLimits(), [900], `${statusName}: die Sperre ist geschrieben, bevor die Funktion zurückkehrt`)
    sperren.push(...port.anbieterLimits())
    assert.deepEqual(await alsInstanz(instanzen, index * 2 + 1, () => unsplashOrtsfoto(ort(index * 3 + 2), 'CH', optionen())), { art: 'nicht-verfuegbar', grund: 'limit' })
    assert.deepEqual(await alsInstanz(instanzen, index * 2, () => unsplashOrtsfoto(ort(index * 3 + 3), 'CH', optionen())), { art: 'nicht-verfuegbar', grund: 'limit' })
  }
  assert.deepEqual(sperren, [900, 900, 900])
  assert.equal(aufrufe.length, 3, 'je Status genau ein Aufruf, danach keine weitere Instanz')
})

test('B10: scheitert das Schreiben der Sperre, bleibt jede Instanz dieser Prozesskopie zu und kein lokaler Zähler übernimmt', async (t) => {
  const instanzen = new Map<number, unknown>()
  let reservierungen = 0
  let sendungOffen = false
  budgetAnschliessen({
    freigeben: async () => {
      if (sendungOffen) return { ok: false, retryAfterSec: 60 }
      reservierungen += 1
      sendungOffen = true
      return { ok: true, kennung: '00000000-0000-4000-8000-000000000001' }
    },
    sendungSchliessen: async () => { sendungOffen = false },
    anbieterLimit: async () => { throw new Error('schreiben fehlgeschlagen') },
  })
  const aufrufe = netzMocken(t, () => new Response('Rate Limit Exceeded', { status: 429 }))
  assert.deepEqual(
    await alsInstanz(instanzen, 1, () => unsplashOrtsfoto(ort(1), 'CH', optionen())),
    { art: 'nicht-verfuegbar', grund: 'limit' },
  )
  assert.equal(aufrufe.length, 1)
  assert.deepEqual(
    await alsInstanz(instanzen, 2, () => unsplashOrtsfoto(ort(2), 'CH', optionen())),
    { art: 'nicht-verfuegbar', grund: 'limit' },
    'die zweite Instanz kennt die Pause nicht und darf trotzdem nicht anfragen',
  )
  assert.equal(aufrufe.length, 1)
  assert.equal(reservierungen, 1, 'die zweite Instanz reserviert nicht mehr')
  assert.equal(budgetQuelle(MIT_SCHLUESSEL), 'gemeinsam')
  assert.equal(budgetQuelle({ NODE_ENV: 'development' }), 'gemeinsam')
})

test('eine offene Sendung gibt vor dem Absenden keine zweite Freigabe', async (t) => {
  let offen = false
  let freigaben = 0
  budgetAnschliessen({
    freigeben: async () => {
      if (offen) return { ok: false, retryAfterSec: 60 }
      freigaben += 1
      offen = true
      return { ok: true, kennung: '00000000-0000-4000-8000-000000000001' }
    },
    sendungSchliessen: async () => { throw new Error('antwort verloren') },
  })
  const aufrufe = netzMocken(t, () => antwort([suchtreffer(1)]))
  const erstes = await unsplashOrtsfoto(ort(1), 'CH', optionen())
  assert.equal(erstes.art, 'foto')
  assert.equal(aufrufe.length, 1)
  assert.deepEqual(await unsplashOrtsfoto(ort(2), 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 1, 'die nächste Freigabe bleibt zu, solange die Sendung offen ist')
  assert.equal(freigaben, 1)
})

test('A1: bricht der Antwortkörper ab, bleibt die Sendung zu und es geht kein zweiter Aufruf hinaus', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger()
  budgetAnschliessen(port)
  const strom = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"results":['))
      controller.error(new Error('übertragung abgebrochen'))
    },
  })
  const aufrufe = netzMocken(t, () => new Response(strom, { status: 200 }))
  assert.deepEqual(await unsplashOrtsfoto(ort(1), 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'fehler' })
  assert.equal(port.reserviert(), 1)
  assert.deepEqual(await unsplashOrtsfoto(ort(2), 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 1, 'ein unvollständiger Körper öffnet das gemeinsame Budget nicht wieder')
})

test('A2: der Adapter schliesst nur die Kennung, die diese Freigabe bekommen hat', async (t) => {
  const erste = '00000000-0000-4000-8000-000000000001'
  const zweite = '00000000-0000-4000-8000-000000000002'
  let naechste = erste
  let offen: string | null = null
  const geschlossen: string[] = []
  const port: GemeinsamesBudget = {
    freigeben: async () => {
      if (offen) return { ok: false, retryAfterSec: 60 }
      offen = naechste
      return { ok: true, kennung: naechste }
    },
    sendungSchliessen: async (kennung) => {
      geschlossen.push(kennung)
      if (kennung === offen) offen = null
    },
  }
  budgetAnschliessen(port)
  const aufrufe = netzMocken(t, () => antwort([suchtreffer(1)]))
  assert.equal((await unsplashOrtsfoto(ort(1), 'CH', optionen())).art, 'foto')
  assert.deepEqual(geschlossen, [erste], 'die abgeschlossene Suche übergibt die Kennung dieser Freigabe')
  naechste = zweite
  offen = zweite
  await port.sendungSchliessen(erste)
  assert.equal(offen, zweite, 'eine verspätete Abschlussmeldung der ersten Kennung lässt die spätere Sendung stehen')
  assert.deepEqual(await unsplashOrtsfoto(ort(2), 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 1)
})

test('ohne Freigabe geht keine Anfrage hinaus', async (t) => {
  budgetAnschliessen({ freigeben: async () => ({ ok: false, retryAfterSec: 60 }), sendungSchliessen: async () => undefined })
  const aufrufe = netzMocken(t, () => antwort([suchtreffer(1)]))
  assert.deepEqual(await unsplashOrtsfoto(ort(1), 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 0)
})

test('Header des Anbieters: bleibt weniger als der Abstand zum Limit übrig, pausiert die Instanz, auch wenn der eigene Zähler Platz sähe', async (t) => {
  const faelle: Array<{ kopf: Record<string, string>; pausiert: boolean; wann: string }> = [
    { kopf: { 'x-ratelimit-limit': '50', 'x-ratelimit-remaining': '11' }, pausiert: false, wann: '11 von 50 übrig: Abstand 10 gewahrt' },
    { kopf: { 'x-ratelimit-limit': '50', 'x-ratelimit-remaining': '10' }, pausiert: true, wann: '10 von 50 übrig: 40 sind verbraucht' },
    { kopf: { 'x-ratelimit-remaining': '10' }, pausiert: true, wann: 'ohne Limit-Header gilt das Demo-Limit 50' },
    { kopf: { 'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': '961' }, pausiert: false, wann: 'höheres Limit: Abstand bleibt «Limit minus 40»' },
    { kopf: { 'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': '960' }, pausiert: true, wann: '40 verbraucht, auch bei höherem Limit' },
    { kopf: { 'x-ratelimit-remaining': 'abc' }, pausiert: false, wann: 'unlesbarer Wert wird ignoriert' },
    { kopf: { 'x-ratelimit-remaining': '' }, pausiert: false, wann: 'leerer Wert wird ignoriert' },
  ]
  for (const fall of faelle) {
    unsplashZuruecksetzen()
    budgetAnschliessen(gemeinsamesBudgetDoppelgaenger())
    const aufrufe = netzMocken(t, () => antwort([], fall.kopf))
    await unsplashOrtsfoto(ort(1), 'CH', optionen())
    const naechste = await unsplashOrtsfoto(ort(2), 'CH', optionen())
    assert.equal(aufrufe.length, fall.pausiert ? 1 : 2, fall.wann)
    if (fall.pausiert) assert.deepEqual(naechste, { art: 'nicht-verfuegbar', grund: 'limit' }, fall.wann)
    t.mock.restoreAll()
  }
})

test('Pause nach Ablauf: nach 15 Minuten wird wieder aufgerufen (ein Aufruf als Probe, ebenfalls aus dem Budget)', async (t) => {
  let jetzt = 4_200_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const port = gemeinsamesBudgetDoppelgaenger({ uhr: () => jetzt })
  budgetAnschliessen(port)
  const aufrufe = netzMocken(t, (n) => (n === 1 ? new Response('x', { status: 403 }) : antwort([])))
  await unsplashOrtsfoto(ort(1), 'CH', optionen())
  jetzt += 14 * 60_000
  await unsplashOrtsfoto(ort(2), 'CH', optionen())
  assert.equal(aufrufe.length, 1)
  jetzt += 2 * 60_000
  await unsplashOrtsfoto(ort(3), 'CH', optionen())
  assert.equal(aufrufe.length, 2)
  assert.equal(port.reserviert(), 2)
})

test('Ausfall des Speichers: Ausnahme, Ablehnung, unlesbare Antwort und Zeitüberschreitung ergeben nie einen Aufruf', async (t) => {
  const kaputte: Array<[string, GemeinsamesBudget]> = [
    ['wirft', { freigeben: () => { throw new Error('Datenbank nicht erreichbar') }, sendungSchliessen: async () => undefined }],
    ['lehnt ab', { freigeben: () => Promise.reject(new Error('Verbindung getrennt')), sendungSchliessen: async () => undefined }],
    ['null', { freigeben: async () => null as never, sendungSchliessen: async () => undefined }],
    ['ohne ok', { freigeben: async () => ({}) as never, sendungSchliessen: async () => undefined }],
    ['ok als Text', { freigeben: async () => ({ ok: 'true' }) as never, sendungSchliessen: async () => undefined }],
    ['nein ohne Frist', { freigeben: async () => ({ ok: false }) as never, sendungSchliessen: async () => undefined }],
    ['Frist negativ', { freigeben: async () => ({ ok: false, retryAfterSec: -5 }) as never, sendungSchliessen: async () => undefined }],
    ['nein', { freigeben: async () => ({ ok: false, retryAfterSec: 30 }), sendungSchliessen: async () => undefined }],
  ]
  for (const [name, port] of kaputte) {
    unsplashZuruecksetzen()
    budgetAnschliessen(port)
    const aufrufe = netzMocken(t, () => antwort([suchtreffer(1)]))
    assert.deepEqual(await unsplashOrtsfoto(ort(1), 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' }, name)
    assert.equal(aufrufe.length, 0, `${name}: kein Aufruf ohne gültige Reservierung`)
    t.mock.restoreAll()
  }
})

test('Ausfall des Speichers: hängt er, bricht die Reservierung nach zwei Sekunden ab, und es geht nichts hinaus', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  budgetAnschliessen({ freigeben: () => new Promise(() => undefined), sendungSchliessen: async () => undefined })
  const aufrufe = netzMocken(t, () => antwort([]))
  const lauf = unsplashOrtsfoto(ort(1), 'CH', optionen())
  await new Promise((fertig) => setImmediate(fertig))
  t.mock.timers.tick(2000)
  assert.deepEqual(await lauf, { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 0)
})

test('Ausfall des Speichers während der Meldung: nichts geht hinaus, die Meldung bleibt zurückgestellt', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger()
  budgetAnschliessen(port)
  netzMocken(t, () => antwort([suchtreffer(1)]))
  const e = await unsplashOrtsfoto(ort(1), 'CH', optionen())
  const kennung = e.art === 'foto' ? meldekennungVon(e.foto) : ''
  budgetAnschliessen({ freigeben: async () => { throw new Error('weg') }, sendungSchliessen: async () => undefined })
  const aufrufe = netzMocken(t, () => new Response('{}', { status: 200 }))
  assert.equal(await unsplashVerwendungMelden(kennung, { umgebung: MIT_SCHLUESSEL }), 'zurueckgestellt')
  assert.equal(aufrufe.length, 0)
})

test('B12: ohne angeschlossenen gemeinsamen Speicher bleibt Unsplash aus, auch lokal und in Preview', async (t) => {
  budgetAnschliessen(null)
  const aufrufe = netzMocken(t, () => antwort([suchtreffer(1)]))
  const ohneSpeicher = [
    MIT_SCHLUESSEL,
    { ...MIT_SCHLUESSEL, NODE_ENV: 'production' },
    { ...MIT_SCHLUESSEL, NODE_ENV: 'test' },
    { ...MIT_SCHLUESSEL, NODE_ENV: 'development' },
    { UNSPLASH_ACCESS_KEY: SCHLUESSEL, VERCEL_ENV: 'development', NODE_ENV: 'development' },
    { UNSPLASH_ACCESS_KEY: SCHLUESSEL },
  ]
  for (const umgebung of ohneSpeicher) {
    assert.equal(budgetQuelle(umgebung), null)
    assert.deepEqual(unsplashZustand(umgebung), { aktiv: false, grund: 'ohne-gemeinsames-budget' })
    assert.deepEqual(await unsplashOrtsfoto(ort(1), 'CH', optionen({ umgebung })), { art: 'nicht-verfuegbar', grund: 'aus' })
  }
  assert.equal(aufrufe.length, 0, 'kein lokaler Ersatz-Zähler und kein Aufruf')
  assert.equal(await unsplashVerwendungMelden('x.y', { umgebung: MIT_SCHLUESSEL }), 'aus')

  const schluessel = { SUPABASE_SERVICE_ROLE_KEY: 'kein-echter-schluessel' }
  const falsch = { ...schluessel, NEXT_PUBLIC_SUPABASE_URL: 'https://beispiel.invalid' }
  const produktion = { ...schluessel, NEXT_PUBLIC_SUPABASE_URL: `https://${PRODUKTIONS_PROJEKT_REF}.supabase.co` }
  const entwicklung = { ...schluessel, NEXT_PUBLIC_SUPABASE_URL: `https://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co` }
  for (const [name, umgebung] of [
    ['preview', { ...falsch, VERCEL_ENV: 'preview' }],
    ['production', { ...falsch, VERCEL_ENV: 'production' }],
    ['node-development', { ...falsch, NODE_ENV: 'development' }],
    ['ohne-umgebung', falsch],
    ['development-fremde-url', { ...falsch, VERCEL_ENV: 'development' }],
    ['development-production-url', { ...produktion, VERCEL_ENV: 'development' }],
    ['development-http', { ...schluessel, NEXT_PUBLIC_SUPABASE_URL: `http://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co`, VERCEL_ENV: 'development' }],
    ['development-anderer-port', { ...schluessel, NEXT_PUBLIC_SUPABASE_URL: `https://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co:8443`, VERCEL_ENV: 'development' }],
  ] as const) {
    budgetBereitstellen(umgebung)
    assert.equal(budgetIstAngeschlossen(), false, name)
  }
  budgetBereitstellen({ ...entwicklung, VERCEL_ENV: 'development' })
  assert.equal(budgetIstAngeschlossen(), true, 'nur das bekannte DEVELOPMENT-Projekt schliesst den vorbereiteten Zähler an')
  budgetBereitstellen({
    ...entwicklung,
    NEXT_PUBLIC_SUPABASE_URL: `https://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co:8443`,
    VERCEL_ENV: 'development',
  })
  assert.equal(budgetIstAngeschlossen(), false, 'dieselbe Domain auf einem anderen HTTPS-Port trennt die schon angeschlossene Datenbank')
  budgetAnschliessen(null)

  budgetAnschliessen(gemeinsamesBudgetDoppelgaenger())
  assert.equal(budgetQuelle({ NODE_ENV: 'production' }), 'gemeinsam')
})

test('B13: Production bleibt vollständig gesperrt, auch mit angeschlossenem Speicher und Schlüssel', async (t) => {
  budgetAnschliessen(null)
  budgetBereitstellen({
    VERCEL_ENV: 'production',
    UNSPLASH_ACCESS_KEY: SCHLUESSEL,
    NEXT_PUBLIC_SUPABASE_URL: 'https://beispiel.invalid',
    SUPABASE_SERVICE_ROLE_KEY: 'kein-echter-schluessel',
  })
  assert.equal(budgetIstAngeschlossen(), false, 'Production schliesst den Zähler nicht an')
  budgetAnschliessen({ freigeben: async () => ({ ok: true, kennung: '00000000-0000-4000-8000-000000000001' }), sendungSchliessen: async () => undefined })
  const aufrufe = netzMocken(t, () => antwort([suchtreffer(1)]))
  const umgebung = { VERCEL_ENV: 'production', UNSPLASH_ACCESS_KEY: SCHLUESSEL, NEXT_PUBLIC_SUPABASE_URL: 'https://beispiel.invalid', SUPABASE_SERVICE_ROLE_KEY: 'kein-echter-schluessel' }
  assert.deepEqual(unsplashZustand(umgebung), { aktiv: false, grund: 'production' })
  assert.deepEqual(await unsplashOrtsfoto(ort(1), 'CH', optionen({ umgebung })), { art: 'nicht-verfuegbar', grund: 'aus' })
  assert.equal(await unsplashVerwendungMelden('x.y', { umgebung }), 'aus')
  assert.equal(aufrufe.length, 0)
})

test('Aufbau: api.unsplash.com wird an genau einer Stelle aufgerufen, und sie reserviert zuerst', () => {
  const quelle = readFileSync(join(process.cwd(), 'lib/travel-images/unsplash.ts'), 'utf8')
  const aufrufe = [...quelle.matchAll(/\bfetch\s*\(/g)]
  assert.equal(aufrufe.length, 1, 'ein einziger fetch-Aufruf in der ganzen Anbindung')
  const funktion = /async function apiAnfrage\([\s\S]*?\n}\n/.exec(quelle)?.[0] ?? ''
  assert.ok(funktion.includes('await fetch('), 'der Aufruf liegt in `apiAnfrage`')
  assert.ok(funktion.indexOf('budgetFreigeben') > 0 && funktion.indexOf('budgetFreigeben') < funktion.indexOf('await fetch('), 'die Freigabe steht vor dem Absenden')
  assert.equal(funktion.includes('budgetSendungSchliessen'), false, 'apiAnfrage schliesst die Sendung nicht, der Körper ist dort noch nicht gelesen')
  const suchen = /async function suchen\([\s\S]*?\n}\n/.exec(quelle)?.[0] ?? ''
  const lesen = suchen.indexOf('await antwortVollstaendig')
  const schliessen = suchen.indexOf('budgetSendungSchliessen(kennung)')
  assert.ok(lesen > 0 && schliessen > lesen, 'die Suche schliesst erst nach dem vollständigen Körper')
  const abbruch = funktion.slice(funktion.lastIndexOf('catch'))
  assert.equal(abbruch.includes('budgetSendungSchliessen'), false, 'eine verlorene Antwort lässt die Sendung offen')
  assert.doesNotMatch(quelle, /lokalesBudget/)
  assert.doesNotMatch(quelle, /budgetDarfSenden|budgetReservieren/)
  assert.doesNotMatch(quelle, /stundenBudget|meldeBudget|BUDGET_KENNUNG|MELDE_KENNUNG/, 'kein eigener Zähler je Art mehr')
  for (const datei of ['lib/travel-images/seiten.ts', 'app/api/travel-images/route.ts', 'app/api/travel-images/verwendet/route.ts']) {
    assert.doesNotMatch(readFileSync(join(process.cwd(), datei), 'utf8'), /\bfetch\s*\(|api\.unsplash\.com/, `${datei} ruft die API nie selbst auf`)
  }
})

function dienstJwt(projekt: string, role = 'service_role'): string {
  const kopf = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')
  const koerper = Buffer.from(JSON.stringify({ iss: 'supabase', role, ref: projekt })).toString('base64url')
  return `${kopf}.${koerper}.signaturteil`
}

const KENNUNG = '11111111-1111-4111-8111-111111111111'

function produktionUmfeld(zusatz: Record<string, string | undefined> = {}) {
  return {
    VERCEL_ENV: 'production',
    UNSPLASH_PRODUCTION_ENABLED: 'true',
    UNSPLASH_ACCESS_KEY: SCHLUESSEL,
    NEXT_PUBLIC_SUPABASE_URL: `https://${PRODUKTIONS_PROJEKT_REF}.supabase.co`,
    SUPABASE_SERVICE_ROLE_KEY: dienstJwt(PRODUKTIONS_PROJEKT_REF),
    ...zusatz,
  }
}

function entwicklungUmfeld() {
  return {
    VERCEL_ENV: 'development',
    UNSPLASH_ACCESS_KEY: SCHLUESSEL,
    NEXT_PUBLIC_SUPABASE_URL: `https://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co`,
    SUPABASE_SERVICE_ROLE_KEY: 'kein-echter-schluessel',
  }
}

function postgrestMocken(t: TestContext, status: number) {
  const ziele: string[] = []
  t.mock.method(globalThis, 'fetch', async (eingabe: RequestInfo | URL) => {
    const url = typeof eingabe === 'string' ? eingabe : eingabe instanceof URL ? eingabe.toString() : eingabe.url
    ziele.push(url)
    if (url.includes('api.unsplash.com')) return antwort([suchtreffer(1)])
    return new Response(
      status === 200 ? JSON.stringify({ ok: true, kennung: KENNUNG }) : JSON.stringify({ message: 'JWT', code: 'PGRST301' }),
      { status, headers: { 'content-type': 'application/json' } },
    )
  })
  return ziele
}

test('der Datenbank-Port bleibt an Umgebung und Projekt gebunden', async (t) => {
  const entwicklung = entwicklungUmfeld()
  const produktion = produktionUmfeld()
  budgetBereitstellen(entwicklung)
  assert.equal(budgetBindungPasst({
    umgebung: 'development',
    projekt: ENTWICKLUNGS_PROJEKT_REF,
    origin: `https://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co`,
  }), true)
  assert.deepEqual(unsplashProduktionsprobe(produktion, SCHLUESSEL), { bereit: false, grund: 'budget' })

  const wechsel = postgrestMocken(t, 200)
  assert.equal((await unsplashOrtsfoto(ort(2), 'CH', optionen({ umgebung: entwicklung }))).art, 'foto')
  const entwicklungZiele = wechsel.filter((url) => url.includes('.supabase.co'))
  assert.ok(entwicklungZiele.every((url) => url.startsWith(`https://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co`)))
  const schnitt = wechsel.length
  assert.equal((await unsplashOrtsfoto(ort(3), 'CH', optionen({ umgebung: produktion }))).art, 'foto')
  const danach = wechsel.slice(schnitt)
  const produktionRpc = danach.filter((url) => url.includes('/rest/v1/rpc/'))
  assert.ok(produktionRpc.length >= 1)
  assert.ok(produktionRpc.every((url) => url.startsWith(`https://${PRODUKTIONS_PROJEKT_REF}.supabase.co`)))
  assert.equal(danach.some((url) => url.includes(ENTWICKLUNGS_PROJEKT_REF)), false)
  assert.equal(budgetBindungPasst({
    umgebung: 'production',
    projekt: PRODUKTIONS_PROJEKT_REF,
    origin: `https://${PRODUKTIONS_PROJEKT_REF}.supabase.co`,
  }), true)

  budgetAnschliessen(null)
  unsplashZuruecksetzen()
  budgetBereitstellen(produktion)
  for (const [name, umgebung] of [
    ['preview', { ...produktion, VERCEL_ENV: 'preview' }],
    ['schalter-aus', { ...produktion, UNSPLASH_PRODUCTION_ENABLED: 'false' }],
    ['fremdes-projekt', { ...produktion, NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co' }],
    ['dienst-fehlt', { ...produktion, SUPABASE_SERVICE_ROLE_KEY: undefined }],
    ['dienst-ungueltig', { ...produktion, SUPABASE_SERVICE_ROLE_KEY: dienstJwt(PRODUKTIONS_PROJEKT_REF, 'anon') }],
  ] as const) {
    budgetBereitstellen(produktion)
    budgetBereitstellen(umgebung)
    assert.equal(budgetIstAngeschlossen(), false, name)
  }

  budgetBereitstellen(produktion)
  const abgelehnt = postgrestMocken(t, 401)
  assert.deepEqual(await unsplashOrtsfoto(ort(4), 'CH', optionen({ umgebung: produktion })), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(abgelehnt.some((url) => url.includes('api.unsplash.com')), false)
  assert.ok(abgelehnt.some((url) => url.includes('/rest/v1/rpc/unsplash_budget_freigeben')))
})

test('Aufbau: die Bestandsaufnahme zu vorhandenen Speichern stimmt mit dem Code überein (kein Unsplash-Bereich, nur ein Port)', () => {
  const sql = readFileSync(join(process.cwd(), 'supabase/migrations/20260901020000_provider_cost_guard_s6a.sql'), 'utf8')
  assert.doesNotMatch(sql, /unsplash|travel_images|ortsfoto/i, 'die Kostenschranke kennt keinen Unsplash-Bereich')
  assert.match(sql, /domain in \(\s*'flights', 'hotels', 'activities', 'mobility', 'rental_cars',\s*'readiness', 'safety', 'seasonal'\s*\)/)
  const adapter = readFileSync(join(process.cwd(), 'lib/provider-ops/persistent-cost-guard.ts'), 'utf8')
  assert.match(adapter, /Absichtlich nur ein Port/)
  const modell = readFileSync(join(process.cwd(), 'supabase/migrations/20260818040000_modellnutzung.sql'), 'utf8')
  assert.match(modell, /funktion in \('reisevorschlag'\)/, 'auch die Modellkontingente sind auf einen anderen Zweck begrenzt')
})

// Echter HTTP-Adapter, ausschliesslich synthetische Fetch-Antworten. Der Speicher
// unterscheidet Schreiben und Empfang der Antwort. Es gibt keinen Netzwerk-Fallback.
function budgetHttp(t: TestContext, ausfall?: 'freigabe' | 'abschluss' | 'vor-schreiben') {
  let offen: string | null = null
  const freigaben: string[] = []
  const abschluesse: string[] = []
  const ablauf: string[] = []
  const fremd = '00000000-0000-4000-8000-000000000099'
  t.mock.method(globalThis, 'fetch', async (eingabe: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(eingabe instanceof Request ? eingabe.url : eingabe)
    if (url.hostname === 'api.unsplash.com') {
      if (url.pathname === '/search/photos') {
        ablauf.push('suche')
        return antwort([suchtreffer(freigaben.length)])
      }
      ablauf.push('meldung')
      return new Response('{}')
    }
    if (url.pathname.endsWith('/unsplash_budget_freigeben')) {
      ablauf.push('freigabe')
      if (offen) return Response.json({ ok: false, retryAfterSec: 60 })
      offen = `00000000-0000-4000-8000-${String(freigaben.length + 1).padStart(12, '0')}`
      freigaben.push(offen)
      if (ausfall === 'freigabe') throw new Error('Antwort nach Speicherung verloren')
      return Response.json({ ok: true, kennung: offen })
    }
    if (url.pathname.endsWith('/unsplash_budget_sendung_schliessen')) {
      ablauf.push('abschluss')
      const { sendungs_kennung: kennung } = JSON.parse(String(init?.body))
      abschluesse.push(kennung)
      if (ausfall === 'vor-schreiben' && abschluesse.length === 1) return new Response('Fehler', { status: 503 })
      if (kennung !== offen) return Response.json({ ok: false })
      offen = null
      if (ausfall === 'abschluss') {
        offen = fremd // ein zweiter Prozess bekommt zwischen Schreiben und erneutem Abschluss eine neue Freigabe
        throw new Error('Bestätigung nach Abschluss verloren')
      }
      return Response.json({ ok: true })
    }
    ablauf.push('unerwartet')
    throw new Error('unerwarteter Testaufruf')
  })
  return { freigaben, abschluesse, ablauf, offen: () => offen, fremd }
}

test('HTTP: gespeicherte Freigabe ohne Antwort bleibt unklar, kein Anbieteraufruf oder erfundener Abschluss', async (t) => {
  const stand = budgetHttp(t, 'freigabe')
  const anfrage = optionen({ umgebung: entwicklungUmfeld() })
  assert.deepEqual(await unsplashOrtsfoto(ort(1), 'CH', anfrage), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.deepEqual(stand.ablauf, ['freigabe'])
  assert.deepEqual(unsplashSendungsfehler(), { vorgang: 'suche', phase: 'freigabe', kennungBekannt: false, angenommen: false })
  assert.equal((await unsplashOrtsfoto(ort(2), 'CH', anfrage)).art, 'nicht-verfuegbar')
  assert.equal(stand.freigaben.length, 1)
  assert.equal(stand.offen(), stand.freigaben[0])
  assert.deepEqual(stand.ablauf, ['freigabe', 'freigabe'])
})

test('HTTP: gespeicherter Abschluss ohne Antwort, späteres Nein bleibt unklar und schützt die fremde Sendung', async (t) => {
  const stand = budgetHttp(t, 'abschluss')
  const anfrage = optionen({ umgebung: entwicklungUmfeld() })
  assert.equal((await unsplashOrtsfoto(ort(1), 'CH', anfrage)).art, 'foto')
  assert.deepEqual(stand.ablauf, ['freigabe', 'suche', 'abschluss', 'abschluss'])
  assert.deepEqual(stand.abschluesse, [stand.freigaben[0], stand.freigaben[0]])
  assert.deepEqual(unsplashSendungsfehler(), { vorgang: 'suche', phase: 'abschluss', kennungBekannt: true, angenommen: false })
  assert.deepEqual(await unsplashOrtsfoto(ort(2), 'CH', anfrage), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(stand.offen(), stand.fremd)
  assert.equal(stand.freigaben.length, 1)
})

test('HTTP: synthetische Production-Tore, Suche, begrenzter Abschluss, Meldung und Folgeabruf', async (t) => {
  const stand = budgetHttp(t, 'vor-schreiben')
  const umgebung = produktionUmfeld()
  const aus = { ...umgebung, UNSPLASH_PRODUCTION_ENABLED: 'false' }
  assert.deepEqual(await unsplashOrtsfoto(ort(1), 'CH', optionen({ umgebung: aus })), { art: 'nicht-verfuegbar', grund: 'aus' })
  assert.deepEqual(stand.ablauf, [])
  const foto = await unsplashOrtsfoto(ort(1), 'CH', optionen({ umgebung }))
  assert.ok(foto.art === 'foto' && foto.foto.meldung)
  assert.equal(await unsplashVerwendungMelden(foto.foto.meldung, { umgebung }), 'gemeldet')
  assert.equal(await unsplashVerwendungMelden(foto.foto.meldung, { umgebung }), 'bereits')
  assert.equal((await unsplashOrtsfoto(ort(2), 'CH', optionen({ umgebung }))).art, 'foto')
  assert.equal(await unsplashVerwendungMelden(foto.foto.meldung, { umgebung: aus }), 'aus')
  assert.deepEqual(stand.ablauf, [
    'freigabe', 'suche', 'abschluss', 'abschluss',
    'freigabe', 'meldung', 'abschluss',
    'freigabe', 'suche', 'abschluss',
  ])
  assert.deepEqual(stand.abschluesse, [stand.freigaben[0], ...stand.freigaben])
  assert.equal(stand.offen(), null)
  assert.equal(unsplashSendungsfehler(), null)
})
