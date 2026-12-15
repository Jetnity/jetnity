import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, test, type TestContext } from 'node:test'

import { INSPIRATION_ZIELE } from '@/lib/places/inspiration'
import type { Ort } from '@/lib/places/domain'
import { HERO_ZIEL_ID } from '@/lib/seo/startseitenbild'
import { budgetAnschliessen } from './budget'
import { gemeinsamesBudgetDoppelgaenger } from './budget-doppelgaenger'
import { SEITENORTE, seitenfotos } from './seiten'
import { unsplashZuruecksetzen, type OrtLesung } from './unsplash'

const SCHLUESSEL = 'test-zugangsschluessel-4711-nur-fuer-tests'
const MIT_SCHLUESSEL = { UNSPLASH_ACCESS_KEY: SCHLUESSEL, VERCEL_ENV: 'preview' }
const LAENDER = { Indonesien: 'ID', Portugal: 'PT', Schweiz: 'CH', Niederlande: 'NL' } as const

const baliOrt: Ort = {
  id: 'geonames:1650535',
  source: 'geonames',
  sourceId: '1650535',
  name: 'Bali',
  sourceName: 'Bali',
  typ: 'region',
  country: 'Indonesia',
  countryCode: 'ID',
  region: null,
  lat: -8.4,
  lon: 115.2,
  iata: null,
  keywords: null,
  population: 4200000,
  featureCode: 'ADM1',
}

function treffer(id: string, abweichung: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    slug: `bali-${id}`,
    width: 5472,
    height: 3648,
    description: 'Reisterrassen in Bali',
    alt_description: 'green rice terraces',
    sponsorship: null,
    urls: { raw: `https://images.unsplash.com/photo-${id.toLowerCase()}?ixid=M3wx&ixlib=rb-4.0.3` },
    user: { name: `Fotograf ${id}`, username: `fotograf${id.toLowerCase()}` },
    links: { download_location: `https://api.unsplash.com/photos/${id}/download?ixid=M3wx` },
    tags: [{ type: 'search', title: 'bali' }, { type: 'search', title: 'indonesia' }],
    ...abweichung,
  }
}

function suchantwort(ergebnisse: unknown[]): Response {
  return new Response(JSON.stringify({ total: ergebnisse.length, results: ergebnisse }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

function netzMocken(t: TestContext, antwort: (adresse: URL) => Response | Promise<Response>): URL[] {
  const aufrufe: URL[] = []
  t.mock.method(globalThis, 'fetch', async (eingabe: RequestInfo | URL) => {
    const adresse = new URL(String(eingabe))
    aufrufe.push(adresse)
    return antwort(adresse)
  })
  return aufrufe
}

const lesen = async (): Promise<OrtLesung> => ({ art: 'ort', ort: baliOrt })
const dynamisch = async () => undefined
const absichern = () => undefined

beforeEach(() => {
  budgetAnschliessen(gemeinsamesBudgetDoppelgaenger())
  unsplashZuruecksetzen()
})
afterEach(() => {
  unsplashZuruecksetzen()
  budgetAnschliessen(null)
})

test('SEITENORTE deckt genau die Orte der Reiseideen ab, mit dem richtigen Land, und enthält den Ort des Heroes', () => {
  assert.equal(Object.keys(SEITENORTE).length, INSPIRATION_ZIELE.length)
  for (const ziel of INSPIRATION_ZIELE) {
    assert.equal(SEITENORTE[ziel.zielId], LAENDER[ziel.country], ziel.name)
  }
  assert.ok(Object.hasOwn(SEITENORTE, HERO_ZIEL_ID))
})

test('ohne Zugang (Production oder kein Schlüssel) gibt es kein Foto und keinen Aufruf: die Seite bleibt beim neutralen Motiv', async (t) => {
  const aufrufe = netzMocken(t, () => suchantwort([treffer('Abc123')]))
  const anfragen = [{ schluessel: 'hero', place: HERO_ZIEL_ID }]
  const production = await seitenfotos(anfragen, { lesen, dynamisch, absichern, umgebung: { ...MIT_SCHLUESSEL, VERCEL_ENV: 'production' } })
  const ohne = await seitenfotos(anfragen, { lesen, dynamisch, absichern, umgebung: { VERCEL_ENV: 'preview' } })
  assert.equal(production.size, 0)
  assert.equal(ohne.size, 0)
  assert.equal(aufrufe.length, 0)
})

test('mit Zugang, aber ohne gemeinsames Budget: die Seite wird zur Laufzeit gebaut (nicht vorab), es gibt keine Suche und das Motiv', async (t) => {
  budgetAnschliessen(null)
  const aufrufe = netzMocken(t, () => suchantwort([treffer('Abc123')]))
  let dynamischAufgerufen = 0
  const fotos = await seitenfotos([{ schluessel: 'hero', place: HERO_ZIEL_ID }], {
    lesen,
    dynamisch: async () => { dynamischAufgerufen += 1 },
    absichern,
    umgebung: { ...MIT_SCHLUESSEL, NODE_ENV: 'production' },
  })
  assert.equal(dynamischAufgerufen, 1, 'sonst bliebe die Startseite für immer eine statische Seite mit Motiv, auch wenn der Speicher später angeschlossen wird')
  assert.equal(fotos.size, 0)
  assert.equal(aufrufe.length, 0, 'fail-closed: ohne gemeinsamen Speicher keine einzige Anfrage')
})

test('Production liest den Schalter zur Laufzeit; Preview ohne Schlüssel bleibt statisch', async () => {
  let dynamischAufgerufen = 0
  const zaehlen = async () => { dynamischAufgerufen += 1 }
  await seitenfotos([{ schluessel: 'hero', place: HERO_ZIEL_ID }], { lesen, dynamisch: zaehlen, umgebung: { ...MIT_SCHLUESSEL, VERCEL_ENV: 'production' } })
  assert.equal(dynamischAufgerufen, 1, 'sonst braucht das Ein- oder Ausschalten einen neuen Build')
  await seitenfotos([{ schluessel: 'hero', place: HERO_ZIEL_ID }], { lesen, dynamisch: zaehlen, umgebung: { VERCEL_ENV: 'preview' } })
  assert.equal(dynamischAufgerufen, 1, 'Preview ohne Schlüssel bleibt statisch')
})

test('mit Zugang bekommt jede Anfrage ihr Foto; Hero (nr 1) und Karte (nr 0) zeigen verschiedene Fotos desselben Ortes mit einer einzigen Suche', async (t) => {
  const aufrufe = netzMocken(t, () => suchantwort([treffer('Eins111'), treffer('Zwei222')]))
  const fotos = await seitenfotos(
    [
      { schluessel: 'hero', place: 'geonames:1650535', nr: 1 },
      { schluessel: 'geonames:1650535', place: 'geonames:1650535' },
    ],
    { lesen, dynamisch, absichern, umgebung: MIT_SCHLUESSEL },
  )
  const suchen = aufrufe.filter((adresse) => adresse.pathname === '/search/photos')
  assert.equal(suchen.length, 1, 'Zwischenspeicher: eine Suche für beide Stellen')
  assert.equal(fotos.size, 2)
  assert.notEqual(fotos.get('hero')?.src, fotos.get('geonames:1650535')?.src)
  assert.match(fotos.get('hero')!.src, /photo-zwei222/)
  assert.match(fotos.get('geonames:1650535')!.src, /photo-eins111/)
  assert.equal(fotos.get('hero')!.alt, 'Foto von Bali, Indonesien')
})

test('ein Ort ausserhalb der Reiseideen bekommt kein Foto, nie eine Suche und nie eine Eingabe von aussen', async (t) => {
  const aufrufe = netzMocken(t, () => suchantwort([treffer('Abc123')]))
  const fotos = await seitenfotos(
    [
      { schluessel: 'a', place: 'geonames:999999' },
      { schluessel: 'b', place: '__proto__' },
      { schluessel: 'c', place: 'constructor' },
    ],
    { lesen, dynamisch, absichern, umgebung: MIT_SCHLUESSEL },
  )
  assert.equal(fotos.size, 0)
  assert.equal(aufrufe.length, 0)
})

test('ein Ausfall des Anbieters wirft nie und macht nichts leer: es gibt schlicht kein Foto', async (t) => {
  netzMocken(t, () => new Response('{}', { status: 500 }))
  const fotos = await seitenfotos([{ schluessel: 'hero', place: HERO_ZIEL_ID }], { lesen, dynamisch, absichern, umgebung: MIT_SCHLUESSEL })
  assert.equal(fotos.size, 0)
  unsplashZuruecksetzen()
  netzMocken(t, () => Promise.reject(new Error('Netz weg')))
  const ohneNetz = await seitenfotos([{ schluessel: 'hero', place: HERO_ZIEL_ID }], { lesen, dynamisch, absichern, umgebung: MIT_SCHLUESSEL })
  assert.equal(ohneNetz.size, 0)
})

test('eine langsame Antwort hält die Seite höchstens die Frist auf; was fehlt, bleibt das neutrale Motiv', async (t) => {
  netzMocken(t, () => new Promise<Response>(() => undefined))
  const start = Date.now()
  const fotos = await seitenfotos([{ schluessel: 'hero', place: HERO_ZIEL_ID }], { lesen, dynamisch, absichern, umgebung: MIT_SCHLUESSEL, frist: 40 })
  assert.equal(fotos.size, 0)
  assert.ok(Date.now() - start < 1000, 'die Seite wartet nicht auf den Anbieter')
})

test('Server-Aufrufe verbrauchen kein Kontingent eines Besuchers und der Schlüssel taucht in keinem Foto auf', async (t) => {
  netzMocken(t, () => suchantwort([treffer('Eins111')]))
  const fotos = await seitenfotos([{ schluessel: 'hero', place: HERO_ZIEL_ID }], { lesen, dynamisch, absichern, umgebung: MIT_SCHLUESSEL })
  assert.equal(fotos.size, 1)
  const roh = JSON.stringify([...fotos.entries()])
  assert.ok(!roh.includes(SCHLUESSEL))
  assert.doesNotMatch(roh, /\/download|api\.unsplash\.com/i, 'die Adresse der Download-Meldung bleibt auf dem Server')
  const meldung = fotos.get('hero')?.meldung
  assert.ok(meldung, 'jedes Foto trägt eine signierte Meldekennung statt einer Adresse')
  const nutzlast = Buffer.from(meldung.split('.')[0]!, 'base64url').toString('utf8')
  assert.doesNotMatch(nutzlast, /api\.unsplash\.com|download_location|https?:/i)
  assert.ok(!nutzlast.includes(SCHLUESSEL), 'weder im Klartext noch als Teil der Kennung')
})

test('die Datei ist server-only und nimmt den Schlüssel nie in den Client', () => {
  const quelle = readFileSync(join(process.cwd(), 'lib/travel-images/seiten.ts'), 'utf8')
  assert.match(quelle, /^import 'server-only'/)
  assert.doesNotMatch(quelle, /process\.env|UNSPLASH_ACCESS_KEY/)
})

test('Anzeigefrist: dieselbe Arbeit bleibt bis zum Abschluss gebunden, spätere Seiten nutzen das Foto', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger()
  const antwortFreigeben = Promise.withResolvers<Response>()
  const imAbschluss = Promise.withResolvers<void>()
  const abschlussFreigeben = Promise.withResolvers<void>()
  const aufrufe = netzMocken(t, () => antwortFreigeben.promise)
  let laufzeit: Promise<unknown> | undefined
  let beendet = false
  const registrieren = (arbeit: Promise<unknown>) => {
    assert.equal(aufrufe.length, 0)
    laufzeit = arbeit.then(() => { beendet = true })
  }
  budgetAnschliessen({
    ...port,
    async sendungSchliessen(kennung) {
      imAbschluss.resolve()
      await abschlussFreigeben.promise
      await port.sendungSchliessen(kennung)
    },
  })
  const anfragen = [{ schluessel: 'hero', place: HERO_ZIEL_ID }]
  const erste = await seitenfotos(anfragen, { lesen, dynamisch, absichern: registrieren, umgebung: MIT_SCHLUESSEL, frist: 1 })
  assert.ok(laufzeit)
  assert.equal(erste.size, 0)
  assert.equal(port.reserviert(), 1)
  assert.equal(beendet, false)
  antwortFreigeben.resolve(suchantwort([treffer('Eins111')]))
  await imAbschluss.promise
  assert.equal(beendet, false)
  abschlussFreigeben.resolve()
  await laufzeit
  assert.equal(beendet, true)
  assert.equal(erste.size, 0, 'die bereits ausgelieferte Seite wird nicht nachträglich verändert')
  const zweite = await seitenfotos(anfragen, { lesen, dynamisch, absichern, umgebung: MIT_SCHLUESSEL })
  assert.equal(zweite.size, 1)
  assert.equal(aufrufe.length, 1)
  assert.equal((await port.freigeben()).ok, true)
})

test('Keine Laufzeitabsicherung verfügbar: vor der Freigabe beim Motiv bleiben', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger()
  budgetAnschliessen(port)
  const aufrufe = netzMocken(t, () => suchantwort([treffer('Eins111')]))
  const fotos = await seitenfotos([{ schluessel: 'hero', place: HERO_ZIEL_ID }], {
    lesen, dynamisch, umgebung: MIT_SCHLUESSEL, absichern: () => { throw new Error('keine Laufzeit') },
  })
  assert.equal(fotos.size, 0)
  assert.equal(port.reserviert(), 0)
  assert.equal(aufrufe.length, 0)
})
