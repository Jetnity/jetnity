import assert from 'node:assert/strict'
import { afterEach, beforeEach, test, type TestContext } from 'node:test'

import { GET } from '@/app/api/travel-images/route'
import { budgetAnschliessen } from './budget'
import { gemeinsamesBudgetDoppelgaenger } from './budget-doppelgaenger'
import { unsplashZuruecksetzen } from './unsplash'

const SCHLUESSEL = 'route-test-schluessel-nur-fuer-tests'
const ALT = { key: process.env.UNSPLASH_ACCESS_KEY, env: process.env.VERCEL_ENV }

beforeEach(() => {
  budgetAnschliessen(gemeinsamesBudgetDoppelgaenger())
  unsplashZuruecksetzen()
  delete process.env.UNSPLASH_ACCESS_KEY
  delete process.env.VERCEL_ENV
})
afterEach(() => {
  unsplashZuruecksetzen()
  budgetAnschliessen(null)
  if (ALT.key === undefined) delete process.env.UNSPLASH_ACCESS_KEY
  else process.env.UNSPLASH_ACCESS_KEY = ALT.key
  if (ALT.env === undefined) delete process.env.VERCEL_ENV
  else process.env.VERCEL_ENV = ALT.env
})

function anfrage(query: string): Request {
  return new Request(`https://jetnity.test/api/travel-images?${query}`, { headers: { 'x-forwarded-for': '203.0.113.7' } })
}

function netz(t: TestContext): string[] {
  const hosts: string[] = []
  t.mock.method(globalThis, 'fetch', async (eingabe: RequestInfo | URL) => {
    hosts.push(new URL(String(eingabe)).hostname)
    throw new Error('Netz in diesem Test nicht erreichbar')
  })
  return hosts
}

test('ungültige Anfrage: 400 mit Grund «ungueltig», ohne Netz und ohne Zwischenspeicher', async (t) => {
  const hosts = netz(t)
  for (const query of ['', 'place=geonames:1', 'place=geonames:1&country=CH&name=Paris', 'place=a&place=b&country=CH']) {
    const antwort = await GET(anfrage(query))
    assert.equal(antwort.status, 400, query)
    assert.deepEqual(await antwort.json(), { photo: null, grund: 'ungueltig' })
    assert.equal(antwort.headers.get('cache-control'), 'no-store')
  }
  assert.deepEqual(hosts, [])
})

test('ohne Schlüssel bleibt der bisherige Weg: nie ein Unsplash-Aufruf, «kein Foto» ist kein Fehler', async (t) => {
  const hosts = netz(t)
  const antwort = await GET(anfrage('place=geonames:2661552&country=CH'))
  assert.equal(antwort.status, 200)
  assert.deepEqual(await antwort.json(), { photo: null, grund: 'kein-foto' })
  assert.equal(antwort.headers.get('cache-control'), 'public, max-age=30, s-maxage=60')
  assert.ok(!hosts.includes('api.unsplash.com'))
})

test('Production bleibt aus, solange der Schalter fehlt, und speichert die Antwort nicht', async (t) => {
  process.env.UNSPLASH_ACCESS_KEY = SCHLUESSEL
  process.env.VERCEL_ENV = 'production'
  const hosts = netz(t)
  const antwort = await GET(anfrage('place=geonames:2661553&country=CH'))
  assert.deepEqual(await antwort.json(), { photo: null, grund: 'kein-foto' })
  assert.equal(antwort.headers.get('cache-control'), 'private, no-store')
  assert.ok(!hosts.includes('api.unsplash.com'))
})

test('mit Schlüssel aber nicht lesbarer Ortsreferenz: keine Suche, Grund «nicht-verfuegbar»', async (t) => {
  process.env.UNSPLASH_ACCESS_KEY = SCHLUESSEL
  process.env.VERCEL_ENV = 'preview'
  const hosts = netz(t)
  const antwort = await GET(anfrage('place=geonames:2661554&country=CH'))
  assert.equal(antwort.status, 200)
  const inhalt = await antwort.json()
  assert.deepEqual(inhalt, { photo: null, grund: 'nicht-verfuegbar' })
  assert.ok(!JSON.stringify(inhalt).includes(SCHLUESSEL))
  assert.ok(!hosts.includes('api.unsplash.com'), 'ohne belegten Ort wird nie gesucht')
  assert.equal(antwort.headers.get('cache-control'), 'public, max-age=30, s-maxage=60')
})
