import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'

import { budgetAnschliessen } from './budget'
import { gemeinsamesBudgetDoppelgaenger } from './budget-doppelgaenger'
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
import { SCHLUESSEL, anzeige, antwort, bezug, netzMocken, treffer, zermattOrt } from './unsplash-testhilfen'

const MIT_SCHLUESSEL = { UNSPLASH_ACCESS_KEY: SCHLUESSEL, VERCEL_ENV: 'preview' }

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
  budgetAnschliessen(gemeinsamesBudgetDoppelgaenger())
  unsplashZuruecksetzen()
  leseAufrufe = 0
  lesung = { art: 'ort', ort: zermattOrt }
})
afterEach(() => {
  unsplashZuruecksetzen()
  budgetAnschliessen(null)
})

test('Zustand: Production ist hart aus, ohne Schlüssel gibt es keinen Aufruf', () => {
  assert.deepEqual(unsplashZustand({ VERCEL_ENV: 'production', UNSPLASH_ACCESS_KEY: SCHLUESSEL }), { aktiv: false, grund: 'production' })
  assert.deepEqual(unsplashZustand({ VERCEL_ENV: 'preview' }), { aktiv: false, grund: 'ohne-zugang' })
  assert.deepEqual(unsplashZustand({ UNSPLASH_ACCESS_KEY: '   ' }), { aktiv: false, grund: 'ohne-zugang' })
  assert.deepEqual(unsplashZustand({ VERCEL_ENV: 'preview', UNSPLASH_ACCESS_KEY: SCHLUESSEL }), { aktiv: true, schluessel: SCHLUESSEL })
  assert.deepEqual(unsplashZustand({ UNSPLASH_ACCESS_KEY: SCHLUESSEL }), { aktiv: true, schluessel: SCHLUESSEL })
})

test('Zustand: ohne gemeinsamen Speicher für das Stundenbudget bleibt Unsplash aus, auch mit Schlüssel (fail-closed)', () => {
  budgetAnschliessen(null)
  assert.deepEqual(unsplashZustand({ VERCEL_ENV: 'preview', UNSPLASH_ACCESS_KEY: SCHLUESSEL }), { aktiv: false, grund: 'ohne-gemeinsames-budget' })
  assert.deepEqual(unsplashZustand({ UNSPLASH_ACCESS_KEY: SCHLUESSEL, NODE_ENV: 'production' }), { aktiv: false, grund: 'ohne-gemeinsames-budget' })
  assert.deepEqual(unsplashZustand({ UNSPLASH_ACCESS_KEY: SCHLUESSEL, NODE_ENV: 'test' }), { aktiv: false, grund: 'ohne-gemeinsames-budget' })
  assert.deepEqual(unsplashZustand({ UNSPLASH_ACCESS_KEY: SCHLUESSEL, NODE_ENV: 'development' }), { aktiv: false, grund: 'ohne-gemeinsames-budget' }, 'auch lokal kein Ersatz-Zähler')
  assert.deepEqual(unsplashZustand({ VERCEL_ENV: 'production', UNSPLASH_ACCESS_KEY: SCHLUESSEL, NODE_ENV: 'development' }), { aktiv: false, grund: 'production' })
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
  assert.equal(foto.lizenzUrl, 'https://unsplash.com/license?utm_source=jetnity&utm_medium=referral')
  for (const [adresse, pfad] of [[foto.fotografUrl, '/@maxmuster'], [foto.plattformUrl, '/'], [foto.lizenzUrl, '/license']]) {
    const url = new URL(adresse!)
    assert.equal(url.origin, 'https://unsplash.com')
    assert.equal(url.pathname, pfad)
    assert.deepEqual(url.searchParams.getAll('utm_source'), ['jetnity'])
    assert.deepEqual(url.searchParams.getAll('utm_medium'), ['referral'])
  }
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

test('Limit des Anbieters: 403 pausiert alle Suchen, bis die Pause abgelaufen ist', async (t) => {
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

test('Zustand: Zwischenspeicher, Meldestand und Pause hängen an globalThis, damit Seite und Route ihn teilen', async (t) => {
  // Next.js lädt diese Datei für Seiten und Route-Handler getrennt; nur ein gemeinsamer Halter hält den Zwischenspeicher
  // und die Pause über beide hinweg ein (in der Browser-Abnahme: je Ort genau eine Suche).
  type Halter = { speicher: Map<string, unknown>; meldestand: Map<string, unknown>; pausiertBis: number }
  const halter = () => (globalThis as unknown as Record<symbol, Halter | undefined>)[Symbol.for('jetnity.travel-images.unsplash')]

  netzMocken(t, () => antwort([{ ...treffer(), links: { download_location: 'https://api.unsplash.com/photos/Dwu85P9SOIk/download?ixid=M3wxfGFiYw' } }]))
  const ergebnis = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen())
  assert.equal(ergebnis.art, 'foto')
  assert.ok(halter(), 'der Zustand liegt unter einem Symbol, das jede Kopie der Datei findet')
  assert.equal(halter()!.speicher.size, 1)
  assert.ok(halter()!.meldestand instanceof Map, 'auch der Meldestand liegt im gemeinsamen Halter')

  netzMocken(t, () => new Response('{}', { status: 429 }))
  lesung = { art: 'ort', ort: { ...zermattOrt, id: 'geonames:2658001' } }
  await unsplashOrtsfoto('geonames:2658001', 'CH', optionen())
  assert.ok(halter()!.pausiertBis > Date.now(), 'die Pause steht im gemeinsamen Halter')

  unsplashZuruecksetzen()
  assert.equal(halter()!.speicher.size, 0)
  assert.equal(halter()!.pausiertBis, 0)
})
