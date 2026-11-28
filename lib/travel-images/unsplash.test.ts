import assert from 'node:assert/strict'
import { afterEach, beforeEach, test, type TestContext } from 'node:test'

import type { Ort } from '@/lib/places/domain'
import {
  KLEIN_BREITE,
  KOPF_BREITE,
  ortsbezug,
  unsplashFotoAus,
  unsplashOrtsfoto,
  unsplashZuruecksetzen,
  unsplashZustand,
  type OrtLesung,
  type OrtsfotoOptionen,
} from './unsplash'

const SCHLUESSEL = 'test-zugangsschluessel-4711-nur-fuer-tests'
const MIT_SCHLUESSEL = { UNSPLASH_ACCESS_KEY: SCHLUESSEL, VERCEL_ENV: 'preview' }

const zermattOrt: Ort = {
  id: 'geonames:2657928',
  source: 'geonames',
  sourceId: '2657928',
  name: 'Zermatt',
  sourceName: 'Zermatt',
  typ: 'city',
  country: 'Switzerland',
  countryCode: 'CH',
  region: 'Valais',
  lat: 46.02,
  lon: 7.75,
  iata: null,
  keywords: null,
  population: 5700,
  featureCode: 'PPL',
}

const bezug = { namen: ['Zermatt'], land: 'CH' }
const anzeige = { name: 'Zermatt', land: 'CH' }

function treffer(abweichung: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'Dwu85P9SOIk',
    slug: 'a-mountain-with-snow-on-it-Dwu85P9SOIk',
    width: 5472,
    height: 3648,
    description: 'Matterhorn above Zermatt',
    alt_description: 'a snow covered mountain',
    sponsorship: null,
    urls: { raw: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?ixid=M3wxfGFiYw&ixlib=rb-4.0.3' },
    user: { name: 'Max Muster', username: 'maxmuster' },
    tags: [{ type: 'search', title: 'zermatt' }, { type: 'search', title: 'switzerland' }],
    ...abweichung,
  }
}

function antwort(ergebnisse: unknown[], kopf: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ total: ergebnisse.length, results: ergebnisse }), {
    status: 200,
    headers: { 'content-type': 'application/json', ...kopf },
  })
}

type Aufruf = { url: URL; kopf: Headers }

function netzMocken(t: TestContext, antworten: (n: number) => Response | Promise<Response>): Aufruf[] {
  const aufrufe: Aufruf[] = []
  t.mock.method(globalThis, 'fetch', async (eingabe: RequestInfo | URL, optionen?: RequestInit) => {
    aufrufe.push({ url: new URL(String(eingabe)), kopf: new Headers(optionen?.headers) })
    return antworten(aufrufe.length)
  })
  return aufrufe
}

let leseAufrufe = 0
let lesung: OrtLesung = { art: 'ort', ort: zermattOrt }
function optionen(zusatz: Partial<OrtsfotoOptionen> = {}): OrtsfotoOptionen {
  return {
    lesen: async () => {
      leseAufrufe += 1
      return lesung
    },
    client: 'ip:1.2.3.4',
    umgebung: MIT_SCHLUESSEL,
    ...zusatz,
  }
}

beforeEach(() => {
  unsplashZuruecksetzen()
  leseAufrufe = 0
  lesung = { art: 'ort', ort: zermattOrt }
})
afterEach(() => unsplashZuruecksetzen())

test('Zustand: Production ist hart aus, ohne Schlüssel gibt es keinen Aufruf', () => {
  assert.deepEqual(unsplashZustand({ VERCEL_ENV: 'production', UNSPLASH_ACCESS_KEY: SCHLUESSEL }), { aktiv: false, grund: 'production' })
  assert.deepEqual(unsplashZustand({ VERCEL_ENV: 'preview' }), { aktiv: false, grund: 'ohne-zugang' })
  assert.deepEqual(unsplashZustand({ UNSPLASH_ACCESS_KEY: '   ' }), { aktiv: false, grund: 'ohne-zugang' })
  assert.deepEqual(unsplashZustand({ VERCEL_ENV: 'preview', UNSPLASH_ACCESS_KEY: SCHLUESSEL }), { aktiv: true, schluessel: SCHLUESSEL })
  assert.deepEqual(unsplashZustand({ UNSPLASH_ACCESS_KEY: SCHLUESSEL }), { aktiv: true, schluessel: SCHLUESSEL })
})

test('Parser: gültiges Querformat wird zum Foto mit Fotograf, Links und Schweizer Alt-Text', () => {
  const foto = unsplashFotoAus(treffer(), bezug, anzeige)
  assert.ok(foto)
  assert.equal(foto.quelle, 'unsplash')
  assert.equal(foto.alt, 'Foto von Zermatt, Schweiz')
  assert.equal(foto.fotograf, 'Max Muster')
  assert.equal(foto.fotografUrl, 'https://unsplash.com/@maxmuster?utm_source=jetnity&utm_medium=referral')
  assert.equal(foto.fotoUrl, 'https://unsplash.com/photos/Dwu85P9SOIk?utm_source=jetnity&utm_medium=referral')
  assert.equal(foto.plattformUrl, 'https://unsplash.com/?utm_source=jetnity&utm_medium=referral')
  assert.equal(foto.lizenzUrl, 'https://unsplash.com/license')
  const gross = new URL(foto.src)
  const klein = new URL(foto.srcKlein)
  assert.equal(gross.hostname, 'images.unsplash.com')
  assert.equal(gross.pathname, '/photo-1531366936337-7c912a4589a7')
  assert.equal(gross.searchParams.get('w'), String(KOPF_BREITE))
  assert.equal(KOPF_BREITE, 1600)
  assert.equal(klein.searchParams.get('w'), String(KLEIN_BREITE))
  assert.equal(gross.searchParams.get('ixid'), 'M3wxfGFiYw', 'die Nachverfolgungs-Kennung der API bleibt erhalten')
  assert.ok(!/ß/.test(JSON.stringify(foto)), 'kein ß im Foto')
})

test('Parser: der Alt-Text kommt nie aus der englischen Beschreibung des Anbieters', () => {
  const foto = unsplashFotoAus(treffer({ alt_description: 'a snow covered mountain Zermatt', description: 'Zermatt <script>x</script>' }), bezug, anzeige)
  assert.ok(foto)
  assert.equal(foto.alt, 'Foto von Zermatt, Schweiz')
  assert.ok(!foto.alt.includes('snow'))
})

test('Parser: Plausibilität — Foto ohne den Ort wird verworfen', () => {
  assert.equal(
    unsplashFotoAus(treffer({ description: null, alt_description: 'a snow covered mountain', slug: 'a-snow-covered-mountain-Dwu85P9SOIk', tags: [{ title: 'alps' }] }), bezug, anzeige),
    null,
  )
})

test('Parser: Plausibilität — Foto aus einem anderen Land wird verworfen', () => {
  const paris = { namen: ['Paris'], land: 'FR' }
  assert.equal(
    unsplashFotoAus(treffer({ description: 'Paris, Texas', tags: [{ title: 'paris' }, { title: 'usa' }] }), paris, { name: 'Paris', land: 'FR' }),
    null,
  )
  assert.equal(unsplashFotoAus(treffer({ location: { name: 'Zermatt', country: 'Italy' } }), bezug, anzeige), null)
})

test('Parser: Pflichtangaben und Bildqualität', () => {
  assert.equal(unsplashFotoAus(treffer({ user: { name: '', username: 'maxmuster' } }), bezug, anzeige), null, 'ohne Fotografen keine Anzeige')
  assert.equal(unsplashFotoAus(treffer({ user: { name: 'Max Muster', username: 'max muster/../x' } }), bezug, anzeige), null)
  assert.equal(unsplashFotoAus(treffer({ user: null }), bezug, anzeige), null)
  assert.equal(unsplashFotoAus(treffer({ width: 1200, height: 800 }), bezug, anzeige), null, 'unter 1600 px Breite')
  assert.equal(unsplashFotoAus(treffer({ width: 3000, height: 3000 }), bezug, anzeige), null, 'Hochformat und Quadrat')
  assert.equal(unsplashFotoAus(treffer({ sponsorship: { sponsor: { name: 'Marke' } } }), bezug, anzeige), null, 'bezahlte Platzierung')
  assert.equal(unsplashFotoAus(treffer({ id: '../../etc' }), bezug, anzeige), null)
  assert.equal(unsplashFotoAus(null, bezug, anzeige), null)
  assert.equal(unsplashFotoAus('x', bezug, anzeige), null)
})

test('Parser: Bildadressen nur vom Unsplash-CDN, nie fremd, nie mit Zugangsdaten', () => {
  for (const raw of [
    'https://evil.example/photo-1531366936337-7c912a4589a7',
    'http://images.unsplash.com/photo-1531366936337-7c912a4589a7',
    'https://images.unsplash.com.evil.example/photo-1531366936337-7c912a4589a7',
    'https://user:pass@images.unsplash.com/photo-1531366936337-7c912a4589a7',
    'https://images.unsplash.com:8443/photo-1531366936337-7c912a4589a7',
    'https://images.unsplash.com/../photo-1531366936337-7c912a4589a7.svg',
    'https://images.unsplash.com/other/path',
    'javascript:alert(1)',
    42,
    null,
  ]) {
    assert.equal(unsplashFotoAus(treffer({ urls: { raw } }), bezug, anzeige), null, String(raw))
  }
})

test('Parser: Steuerzeichen und Überlänge im Namen des Fotografen werden bereinigt', () => {
  const foto = unsplashFotoAus(treffer({ user: { name: `  Max\u202e\u0000   Muster  ${'x'.repeat(200)}`, username: 'maxmuster' } }), bezug, anzeige)
  assert.ok(foto)
  assert.ok(foto.fotograf.length <= 80)
  assert.ok(!/[\u0000-\u001f\u202e]/.test(foto.fotograf))
  assert.ok(foto.fotograf.startsWith('Max Muster'))
})

test('Ortsbezug: Namen und Suche kommen aus dem belegten Ort, nie aus einer Eingabe', () => {
  const ergebnis = ortsbezug({ ...zermattOrt, name: 'Lissabon', sourceName: 'Lisbon', keywords: 'Lisboa, Lizbona' })
  assert.ok(ergebnis)
  assert.deepEqual(ergebnis.bezug.namen, ['Lissabon', 'Lisbon', 'Lisboa', 'Lizbona'])
  assert.equal(ergebnis.bezug.land, 'CH')
  assert.equal(ergebnis.suche, 'Lisbon Switzerland')
  assert.deepEqual(ergebnis.anzeige, { name: 'Lissabon', land: 'CH' })
})

test('Ortsbezug: Länder, Flughäfen und Orte ohne Land werden nicht gesucht', () => {
  assert.equal(ortsbezug({ ...zermattOrt, typ: 'country' }), null)
  assert.equal(ortsbezug({ ...zermattOrt, typ: 'airport' }), null)
  assert.equal(ortsbezug({ ...zermattOrt, countryCode: null }), null)
  assert.equal(ortsbezug({ ...zermattOrt, name: 'Ur', sourceName: 'Ur' }), null)
})

test('Aufruf: Suche mit Schlüssel nur im Kopf, Ort aus der Kennung, Foto zurück', async (t) => {
  const aufrufe = netzMocken(t, () => antwort([treffer()]))
  const ergebnis = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(ergebnis.art, 'foto')
  assert.equal(aufrufe.length, 1)
  const { url, kopf } = aufrufe[0]!
  assert.equal(url.origin + url.pathname, 'https://api.unsplash.com/search/photos')
  assert.equal(url.searchParams.get('query'), 'Zermatt Switzerland')
  assert.equal(url.searchParams.get('orientation'), 'landscape')
  assert.equal(url.searchParams.get('content_filter'), 'high')
  assert.equal(kop(kopf, 'authorization'), `Client-ID ${SCHLUESSEL}`)
  assert.ok(!url.href.includes(SCHLUESSEL), 'der Schlüssel steht nie in der Adresse')
  assert.equal(leseAufrufe, 1)
})

function kop(kopf: Headers, name: string): string | null {
  return kopf.get(name)
}

test('Schlüssel: nie in Rückgabe, Fehler oder Protokoll', async (t) => {
  const protokoll: string[] = []
  for (const stufe of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    t.mock.method(console, stufe, (...teile: unknown[]) => void protokoll.push(teile.map(String).join(' ')))
  }
  netzMocken(t, (n) => {
    if (n === 1) return antwort([treffer()])
    throw new Error(`Netzwerkfehler mit Kopf Client-ID ${SCHLUESSEL}`)
  })
  const gut = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.ok(!JSON.stringify(gut).includes(SCHLUESSEL))
  lesung = { art: 'ort', ort: { ...zermattOrt, id: 'geonames:2657929' } }
  const schlecht = await unsplashOrtsfoto('geonames:2657929', 'CH', optionen())
  assert.deepEqual(schlecht, { art: 'nicht-verfuegbar', grund: 'fehler' })
  assert.ok(!JSON.stringify(schlecht).includes(SCHLUESSEL))
  assert.ok(!protokoll.join('\n').includes(SCHLUESSEL), 'kein Protokolleintrag mit dem Schlüssel')
})

test('Zwischenspeicher: derselbe Ort wird innerhalb von 24 Stunden nur einmal gesucht', async (t) => {
  let jetzt = 3_000_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const aufrufe = netzMocken(t, () => antwort([treffer()]))
  const erster = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  const zweiter = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ client: 'ip:9.9.9.9' }))
  assert.deepEqual(zweiter, erster)
  assert.equal(aufrufe.length, 1)
  assert.equal(leseAufrufe, 1, 'auch die Ortsabfrage entfällt')
  jetzt += 23 * 3600_000
  await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(aufrufe.length, 1, 'nach 23 Stunden noch im Zwischenspeicher')
  jetzt += 2 * 3600_000
  await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(aufrufe.length, 2, 'nach 25 Stunden neu gesucht')
})

test('Zwischenspeicher: gleichzeitige Anfragen teilen sich eine Suche', async (t) => {
  let freigeben: () => void = () => undefined
  const warten = new Promise<void>((weiter) => { freigeben = weiter })
  const aufrufe = netzMocken(t, async () => {
    await warten
    return antwort([treffer()])
  })
  const alle = Promise.all([1, 2, 3, 4].map(() => unsplashOrtsfoto('geonames:2657928', 'CH', optionen())))
  await new Promise((weiter) => setTimeout(weiter, 10))
  freigeben()
  const ergebnisse = await alle
  assert.equal(aufrufe.length, 1)
  assert.ok(ergebnisse.every((e) => e.art === 'foto'))
})

test('Zwischenspeicher: ein Fehler gilt nur kurz, kein Foto gilt einen Tag', async (t) => {
  let jetzt = 3_100_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const aufrufe = netzMocken(t, (n) => (n === 1 ? new Response('boom', { status: 500 }) : antwort([treffer({ description: null, tags: [] })])))
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'fehler' })
  assert.equal(aufrufe.length, 1)
  await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(aufrufe.length, 1, 'innerhalb der Fehlerfrist keine neue Suche')
  jetzt += 6 * 60_000
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen()), { art: 'kein-foto' })
  assert.equal(aufrufe.length, 2)
  jetzt += 3600_000
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen()), { art: 'kein-foto' })
  assert.equal(aufrufe.length, 2, 'kein Foto bleibt einen Tag im Zwischenspeicher')
})

test('Budget: höchstens 40 Suchen pro Stunde, danach «limit» ohne Netzaufruf', async (t) => {
  const jetzt = 3_200_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const aufrufe = netzMocken(t, () => antwort([]))
  const ergebnisse: string[] = []
  for (let i = 0; i < 45; i += 1) {
    const id = `geonames:${3000000 + i}`
    lesung = { art: 'ort', ort: { ...zermattOrt, id, name: `Ort${i}`, sourceName: `Ort${i}` } }
    const e = await unsplashOrtsfoto(id, 'CH', optionen({ client: `ip:10.0.${i}.1` }))
    ergebnisse.push(e.art === 'nicht-verfuegbar' ? e.grund : e.art)
  }
  assert.equal(aufrufe.length, 40)
  assert.ok(aufrufe.length < 50, 'unter dem Demo-Limit von 50 pro Stunde')
  assert.equal(ergebnisse.filter((e) => e === 'limit').length, 5)
})

test('Begrenzung je Client: ein Client kann das Budget nicht allein aufbrauchen', async (t) => {
  const jetzt = 3_300_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const aufrufe = netzMocken(t, () => antwort([]))
  const gesehen: string[] = []
  for (let i = 0; i < 30; i += 1) {
    const id = `geonames:${4000000 + i}`
    lesung = { art: 'ort', ort: { ...zermattOrt, id, name: `Dorf${i}`, sourceName: `Dorf${i}` } }
    const e = await unsplashOrtsfoto(id, 'CH', optionen({ client: 'ip:6.6.6.6' }))
    gesehen.push(e.art)
  }
  assert.equal(aufrufe.length, 24)
  const anderer = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ client: 'ip:7.7.7.7' }))
  assert.notDeepEqual(anderer, { art: 'nicht-verfuegbar', grund: 'limit' }, 'ein anderer Client wird nicht mitbegrenzt')
})

test('Limit des Anbieters: 429 und 403 pausieren alle Suchen, 401 meldet nur Fehler', async (t) => {
  let jetzt = 3_400_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const aufrufe = netzMocken(t, () => new Response('rate limit', { status: 403 }))
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  lesung = { art: 'ort', ort: { ...zermattOrt, id: 'geonames:2657929', name: 'Andermatt', sourceName: 'Andermatt' } }
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657929', 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 1, 'während der Pause kein weiterer Aufruf')
  jetzt += 16 * 60_000
  lesung = { art: 'ort', ort: { ...zermattOrt, id: 'geonames:2657930', name: 'Saas-Fee', sourceName: 'Saas-Fee' } }
  await unsplashOrtsfoto('geonames:2657930', 'CH', optionen())
  assert.equal(aufrufe.length, 2, 'nach der Pause wird wieder gesucht')
})

test('Limit des Anbieters: ein fast aufgebrauchtes Fenster (X-Ratelimit-Remaining) pausiert vorsorglich', async (t) => {
  const jetzt = 3_500_000_000_000
  t.mock.method(Date, 'now', () => jetzt)
  const aufrufe = netzMocken(t, () => antwort([treffer()], { 'x-ratelimit-remaining': '1' }))
  assert.equal((await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())).art, 'foto')
  lesung = { art: 'ort', ort: { ...zermattOrt, id: 'geonames:2657929', name: 'Andermatt', sourceName: 'Andermatt' } }
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657929', 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 1)
})

test('Ohne Schlüssel oder in Production: kein Netzaufruf, keine Ortsabfrage', async (t) => {
  const aufrufe = netzMocken(t, () => antwort([treffer()]))
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ umgebung: { VERCEL_ENV: 'preview' } })), {
    art: 'nicht-verfuegbar',
    grund: 'aus',
  })
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ umgebung: { ...MIT_SCHLUESSEL, VERCEL_ENV: 'production' } })), {
    art: 'nicht-verfuegbar',
    grund: 'aus',
  })
  assert.equal(aufrufe.length, 0)
  assert.equal(leseAufrufe, 0)
})

test('Eingaben: nur belegte GeoNames-Kennungen und Landescodes erreichen die Suche', async (t) => {
  const aufrufe = netzMocken(t, () => antwort([treffer()]))
  for (const [ort, land] of [['Zermatt', 'CH'], ['geonames:abc', 'CH'], ['geonames:2657928', 'Schweiz'], ['geonames:0', 'CH'], ['geonames:1; drop table', 'CH'], ['airport:ZRH', 'CH']] as const) {
    assert.deepEqual(await unsplashOrtsfoto(ort, land, optionen()), { art: 'kein-foto' }, `${ort}/${land}`)
  }
  assert.equal(aufrufe.length, 0)
  assert.equal(leseAufrufe, 0)
})

test('Ort unbekannt oder Lesefehler: keine Suche; ein Lesefehler ist kein «kein Foto»', async (t) => {
  const aufrufe = netzMocken(t, () => antwort([treffer()]))
  lesung = { art: 'unbekannt' }
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen()), { art: 'kein-foto' })
  lesung = { art: 'nicht-verfuegbar' }
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657929', 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'fehler' })
  assert.deepEqual(
    await unsplashOrtsfoto('geonames:2657930', 'CH', optionen({ lesen: async () => { throw new Error('db') } })),
    { art: 'nicht-verfuegbar', grund: 'fehler' },
  )
  assert.equal(aufrufe.length, 0)
})

test('Antwort des Anbieters: unbrauchbare Form und Überlänge ergeben «Fehler», nie eine Ausnahme', async (t) => {
  const formen: Array<() => Response> = [
    () => new Response('<html>nope</html>', { status: 200 }),
    () => new Response(JSON.stringify({ results: 'x' }), { status: 200 }),
    () => new Response(JSON.stringify({ results: [] }).padEnd(600_000, ' '), { status: 200 }),
  ]
  let n = 0
  netzMocken(t, () => formen[n++]!())
  for (let i = 0; i < formen.length; i += 1) {
    const id = `geonames:${5000000 + i}`
    lesung = { art: 'ort', ort: { ...zermattOrt, id, name: `Tal${i}`, sourceName: `Tal${i}` } }
    assert.deepEqual(await unsplashOrtsfoto(id, 'CH', optionen({ client: `ip:2.2.2.${i}` })), { art: 'nicht-verfuegbar', grund: 'fehler' }, `Form ${i}`)
  }
})

test('Suche: nimmt das erste plausible Foto und überspringt unpassende', async (t) => {
  netzMocken(t, () => antwort([
    treffer({ id: 'AAAAAA1', width: 800, height: 600 }),
    treffer({ id: 'BBBBBB2', description: 'Paris Texas', tags: [{ title: 'usa' }] }),
    treffer({ id: 'CCCCCC3', user: { name: 'Erika Beispiel', username: 'erika' } }),
    treffer({ id: 'DDDDDD4' }),
  ]))
  const ergebnis = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(ergebnis.art, 'foto')
  if (ergebnis.art === 'foto') assert.equal(ergebnis.foto.fotograf, 'Erika Beispiel')
})

test('Suche: nur unpassende Treffer ergeben «kein Foto» (nicht «Fehler»)', async (t) => {
  netzMocken(t, () => antwort([treffer({ description: null, tags: [], slug: 'x-Dwu85P9SOIk', alt_description: 'a mountain' })]))
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen()), { art: 'kein-foto' })
})

// ---------------------------------------------------------------------------------------------
// «Download»-Meldung und zweites Foto je Ort
// ---------------------------------------------------------------------------------------------

const MELDEADRESSE = 'https://api.unsplash.com/photos/Dwu85P9SOIk/download?ixid=ZG93bmxvYWQtaXhpZA'

function mitMeldung(adresse: unknown = MELDEADRESSE, abweichung: Record<string, unknown> = {}): Record<string, unknown> {
  return treffer({ links: { self: 'https://api.unsplash.com/photos/Dwu85P9SOIk', download_location: adresse }, ...abweichung })
}

async function hintergrundAbwarten(aufrufe: unknown[], soll: number): Promise<void> {
  for (let i = 0; i < 50 && aufrufe.length < soll; i += 1) await new Promise((fertig) => setImmediate(fertig))
  for (let i = 0; i < 5; i += 1) await new Promise((fertig) => setImmediate(fertig))
}

test('Download-Meldung: ein gezeigtes Foto wird einmal serverseitig gemeldet, mit Schlüssel nur im Kopf', async (t) => {
  const aufrufe = netzMocken(t, (n) => (n === 1 ? antwort([mitMeldung()]) : new Response('{"url":"https://images.unsplash.com/x"}', { status: 200 })))
  const ergebnis = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(ergebnis.art, 'foto')
  await hintergrundAbwarten(aufrufe, 2)
  assert.equal(aufrufe.length, 2, 'Suche und genau eine Meldung')
  const { url, kopf } = aufrufe[1]!
  assert.equal(url.href, MELDEADRESSE, 'die Adresse des Fotos samt ixid, unverändert')
  assert.equal(kopf.get('authorization'), `Client-ID ${SCHLUESSEL}`)
  assert.ok(!url.href.includes(SCHLUESSEL), 'der Schlüssel steht nie in der Adresse')
})

test('Download-Meldung: wiederholte Auslieferung aus dem Zwischenspeicher meldet nicht erneut', async (t) => {
  const aufrufe = netzMocken(t, (n) => (n === 1 ? antwort([mitMeldung()]) : new Response('{}', { status: 200 })))
  for (let i = 0; i < 4; i += 1) {
    assert.equal((await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())).art, 'foto')
    await hintergrundAbwarten(aufrufe, 2)
  }
  assert.equal(aufrufe.length, 2)
})

test('Download-Meldung: die Adresse steht in keiner Rückgabe und in keinem Foto-Wert', async (t) => {
  const aufrufe = netzMocken(t, (n) => (n === 1 ? antwort([mitMeldung()]) : new Response('{}', { status: 200 })))
  const ergebnis = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  await hintergrundAbwarten(aufrufe, 2)
  const text = JSON.stringify(ergebnis)
  assert.ok(!/\/download|ZG93bmxvYWQtaXhpZA|api\.unsplash\.com|links/i.test(text), text)
  assert.ok(!text.includes(SCHLUESSEL))
})

test('Download-Meldung: nur eine streng geprüfte Adresse der API mit der Kennung des Fotos wird aufgerufen', async (t) => {
  const falsch: unknown[] = [
    '',
    null,
    42,
    'http://api.unsplash.com/photos/Dwu85P9SOIk/download?ixid=abc',
    'https://evil.example/photos/Dwu85P9SOIk/download?ixid=abc',
    'https://api.unsplash.com.evil.example/photos/Dwu85P9SOIk/download?ixid=abc',
    'https://user:pw@api.unsplash.com/photos/Dwu85P9SOIk/download?ixid=abc',
    'https://api.unsplash.com:8443/photos/Dwu85P9SOIk/download?ixid=abc',
    'https://api.unsplash.com/photos/ANDERE1234/download?ixid=abc',
    'https://api.unsplash.com/photos/Dwu85P9SOIk/download/../../me',
    'https://api.unsplash.com/photos/Dwu85P9SOIk?ixid=abc',
    'https://api.unsplash.com/me/download',
    'https://api.unsplash.com/photos/Dwu85P9SOIk/download?ixid=a b',
    'https://api.unsplash.com/photos/Dwu85P9SOIk/download?ixid=<script>',
    'https://api.unsplash.com/photos/Dwu85P9SOIk/download?a=1&b=2&c=3&d=4&e=5',
    `https://api.unsplash.com/photos/Dwu85P9SOIk/download?ixid=${'a'.repeat(700)}`,
  ]
  for (const [index, adresse] of falsch.entries()) {
    unsplashZuruecksetzen()
    const aufrufe = netzMocken(t, () => antwort([mitMeldung(adresse)]))
    const ergebnis = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
    assert.equal(ergebnis.art, 'foto', `Foto bleibt anzeigbar (${index})`)
    await hintergrundAbwarten(aufrufe, 2)
    assert.equal(aufrufe.length, 1, `keine Meldung für ${String(adresse).slice(0, 80)}`)
    t.mock.restoreAll()
  }
})

test('Download-Meldung: ein Fehler blockiert nie die Anzeige; höchstens dreimal je Foto', async (t) => {
  const aufrufe = netzMocken(t, (n) => (n === 1 ? antwort([mitMeldung()]) : new Response('Fehler', { status: 500 })))
  for (let i = 0; i < 6; i += 1) {
    assert.equal((await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())).art, 'foto')
    await hintergrundAbwarten(aufrufe, i + 2)
  }
  assert.equal(aufrufe.length, 1 + 3, 'eine Suche und drei Versuche, dann Schluss')
})

test('Download-Meldung: ein Netzfehler wirft nie und wird erneut versucht', async (t) => {
  const aufrufe = netzMocken(t, (n) => {
    if (n === 1) return antwort([mitMeldung()])
    if (n === 2) throw new Error(`Netzwerkfehler mit Kopf Client-ID ${SCHLUESSEL}`)
    return new Response('{}', { status: 200 })
  })
  assert.equal((await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())).art, 'foto')
  await hintergrundAbwarten(aufrufe, 2)
  assert.equal((await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())).art, 'foto')
  await hintergrundAbwarten(aufrufe, 3)
  assert.equal((await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())).art, 'foto')
  await hintergrundAbwarten(aufrufe, 4)
  assert.equal(aufrufe.length, 3, 'nach der erfolgreichen Meldung kein weiterer Aufruf')
})

test('Download-Meldung: 429 des Anbieters pausiert alle weiteren Aufrufe des Anbieters', async (t) => {
  const aufrufe = netzMocken(t, (n) => (n === 1 ? antwort([mitMeldung()]) : new Response('{}', { status: 429 })))
  assert.equal((await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())).art, 'foto')
  await hintergrundAbwarten(aufrufe, 2)
  lesung = { art: 'ort', ort: { ...zermattOrt, id: 'geonames:2657929' } }
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657929', 'CH', optionen()), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 2, 'während der Pause kein weiterer Netzaufruf')
})

test('Download-Meldung: ohne Zugang oder in Production geschieht nichts', async (t) => {
  const aufrufe = netzMocken(t, () => antwort([mitMeldung()]))
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ umgebung: { VERCEL_ENV: 'production', UNSPLASH_ACCESS_KEY: SCHLUESSEL } })), { art: 'nicht-verfuegbar', grund: 'aus' })
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ umgebung: {} })), { art: 'nicht-verfuegbar', grund: 'aus' })
  await hintergrundAbwarten(aufrufe, 1)
  assert.equal(aufrufe.length, 0)
})

test('Zweites Foto: dieselbe Suche liefert bis zu drei geeignete Fotos; jedes wird für sich gemeldet', async (t) => {
  const aufrufe = netzMocken(t, (n) => (n === 1
    ? antwort([
        mitMeldung('https://api.unsplash.com/photos/AAAAAA1/download?ixid=a1', { id: 'AAAAAA1', user: { name: 'Eins', username: 'eins' } }),
        mitMeldung('https://api.unsplash.com/photos/BBBBBB2/download?ixid=b2', { id: 'BBBBBB2', user: { name: 'Zwei', username: 'zwei' } }),
        mitMeldung('https://api.unsplash.com/photos/CCCCCC3/download?ixid=c3', { id: 'CCCCCC3', user: { name: 'Drei', username: 'drei' } }),
        mitMeldung('https://api.unsplash.com/photos/DDDDDD4/download?ixid=d4', { id: 'DDDDDD4', user: { name: 'Vier', username: 'vier' } }),
      ])
    : new Response('{}', { status: 200 })))
  const erstes = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  const zweites = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ nr: 1 }))
  const drittes = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ nr: 2 }))
  const zuweit = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen({ nr: 7 }))
  await hintergrundAbwarten(aufrufe, 4)
  assert.deepEqual([erstes, zweites, drittes, zuweit].map((e) => (e.art === 'foto' ? e.foto.fotograf : e.art)), ['Eins', 'Zwei', 'Drei', 'Eins'])
  assert.equal(aufrufe.filter((a) => a.url.pathname === '/search/photos').length, 1, 'eine einzige Suche')
  assert.deepEqual(
    aufrufe.filter((a) => a.url.pathname.endsWith('/download')).map((a) => a.url.pathname).sort(),
    ['/photos/AAAAAA1/download', '/photos/BBBBBB2/download', '/photos/CCCCCC3/download'],
    'jedes gezeigte Foto genau einmal, das vierte nie (es wurde nicht gezeigt)',
  )
})

test('Seitenaufbau ohne Client: das Gesamtbudget gilt, die Begrenzung je Client nicht', async (t) => {
  netzMocken(t, () => antwort([treffer()]))
  for (let i = 0; i < 30; i += 1) {
    const place = `geonames:${2657000 + i}`
    lesung = { art: 'ort', ort: { ...zermattOrt, id: place } }
    const ergebnis = await unsplashOrtsfoto(place, 'CH', optionen({ client: undefined }))
    assert.equal(ergebnis.art, 'foto', `Ort ${i}`)
  }
  lesung = { art: 'ort', ort: { ...zermattOrt, id: 'geonames:2658000' } }
  const mitClient = await unsplashOrtsfoto('geonames:2658000', 'CH', optionen({ client: 'ip:9.9.9.9' }))
  assert.equal(mitClient.art, 'foto', 'die 30 Aufrufe des Servers haben das Budget dieses Clients nicht verbraucht')
})

test('Zustand: Zwischenspeicher, Meldung und Pause hängen an globalThis, damit Seite und Route ihn teilen', async (t) => {
  // Next.js lädt diese Datei für Seiten und Route-Handler getrennt; nur ein gemeinsamer Halter hält den Zwischenspeicher
  // und die 40 Suchen je Stunde über beide hinweg ein (in der Browser-Abnahme: je Ort genau eine Suche).
  type Halter = { speicher: Map<string, unknown>; meldungen: WeakMap<object, unknown>; pausiertBis: number }
  const halter = () => (globalThis as unknown as Record<symbol, Halter | undefined>)[Symbol.for('jetnity.travel-images.unsplash')]

  netzMocken(t, () => antwort([{ ...treffer(), links: { download_location: 'https://api.unsplash.com/photos/Dwu85P9SOIk/download?ixid=M3wxfGFiYw' } }]))
  const ergebnis = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(ergebnis.art, 'foto')
  assert.ok(halter(), 'der Zustand liegt unter einem Symbol, das jede Kopie der Datei findet')
  assert.equal(halter()!.speicher.size, 1)
  if (ergebnis.art === 'foto') assert.ok(halter()!.meldungen.has(ergebnis.foto), 'die Meldeadresse hängt am Foto im gemeinsamen Halter')

  netzMocken(t, () => new Response('{}', { status: 429 }))
  lesung = { art: 'ort', ort: { ...zermattOrt, id: 'geonames:2658001' } }
  await unsplashOrtsfoto('geonames:2658001', 'CH', optionen())
  assert.ok(halter()!.pausiertBis > Date.now(), 'die Pause steht im gemeinsamen Halter')

  unsplashZuruecksetzen()
  assert.equal(halter()!.speicher.size, 0)
  assert.equal(halter()!.pausiertBis, 0)
})
