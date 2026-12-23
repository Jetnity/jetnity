import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import {
  FLUGNUMMER_GESPERRT,
  flugnummerAngabeLesen,
  flugnummerLesen,
  flugnummernAnwenden,
  itineraryFlugnummern,
  vorbereiteterFlugnummernvertrag,
} from '@/lib/trips/flugnummer-segment'
import { gastFlugRouteManuellSetzen, gastreiseSpeichern } from '@/lib/trips/gastspeicher'
import { meldungAus, NICHT_ANGEMELDET } from '@/lib/trips/anlegen'
import type { flugRouteManuellSetzen } from '@/lib/trips/aktionen'
import type { FlugRouteItinerary, RoutePunkt } from '@/lib/route/domain'
import type { Trip, TripItem } from '@/types/trips'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const VERTRAG: typeof vorbereiteterFlugnummernvertrag = vorbereiteterFlugnummernvertrag
const zrh: RoutePunkt = { airportCode: 'ZRH', city: 'Zürich', countryCode: 'CH', country: 'Schweiz' }
const doh: RoutePunkt = { airportCode: 'DOH', city: 'Doha', countryCode: 'QA', country: 'Katar' }
const bkk: RoutePunkt = { airportCode: 'BKK', city: 'Bangkok', countryCode: 'TH', country: 'Thailand' }
const sin: RoutePunkt = { airportCode: 'SIN', city: 'Singapur', countryCode: 'SG', country: 'Singapur' }

function speicher() {
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const ablage = new Map<string, string>()
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => ablage.get(key) ?? null,
        setItem: (key: string, value: string) => ablage.set(key, value),
        removeItem: (key: string) => ablage.delete(key),
      },
    },
  })
  return () => {
    if (vorher) Object.defineProperty(globalThis, 'window', vorher)
    else delete (globalThis as { window?: unknown }).window
  }
}

function segment(
  origin: RoutePunkt,
  destination: RoutePunkt,
  departureDate: string,
  departureTime: string,
  arrivalDate: string,
  arrivalTime: string,
  flightNumber?: string,
) {
  return { origin, destination, departureDate, departureTime, arrivalDate, arrivalTime, ...(flightNumber ? { flightNumber } : {}) }
}

function itinerary(segments: ReturnType<typeof segment>[]): FlugRouteItinerary {
  return { v: 1, type: 'flight_route_itinerary', legs: [{ segments }] }
}

function manuell(
  origin: string,
  destination: string,
  departureDate: string,
  departureTime: string,
  arrivalDate: string,
  arrivalTime: string,
  flightNumber?: string | null,
) {
  return {
    origin, destination, departureDate, departureTime, arrivalDate, arrivalTime,
    ...(flightNumber !== undefined ? { flightNumber } : {}),
  }
}

function reiseMitFlug(segments: ReturnType<typeof segment>[], extra: Partial<TripItem> = {}): Trip {
  const reise = aufenthaltFlugFixture()
  reise.days[0]!.items = [n12Punkt({
    id: 'flug-1', kind: 'flight', title: 'TEST Flug', dayId: 'day-1', stageId: 'stage-a',
    startsOn: '2027-01-10', startsAt: '09:00', endsOn: '2027-01-11', endsAt: '07:00',
    routeItinerary: itinerary(segments),
    ...extra,
  })]
  return reise
}

function laden<T>(path: string, dependencies: Record<string, unknown>): T {
  const filename = resolve(root, path)
  const code = ts.transpileModule(readFileSync(filename, 'utf8'), {
    fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const loaded = { exports: {} }
  new Function('require', 'module', 'exports', code)((name: string) =>
    Object.hasOwn(dependencies, name) ? dependencies[name] : require(name.startsWith('@/') ? resolve(root, name.slice(2)) : name),
  loaded, loaded.exports)
  return loaded.exports as T
}

const zweiSegmente = [
  segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88'),
  segment(doh, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00', 'EK 372'),
]

describe('B01 Segmentidentität und Bestandsschutz', () => {
  test('B01 gleiches Segment mit unveränderten Daten behält die Nummer', () => {
    const bisher = itinerary(zweiSegmente)
    const neu = flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
      segment(doh, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
      manuell('DOH', 'BKK', '2027-01-10', '20:00', '2027-01-11', '07:00'),
    ])
    assert.deepEqual(itineraryFlugnummern(neu), ['EK 88', 'EK 372'])
  })

  test('B01 gleiche Flughäfen mit anderem Abflugdatum übernehmen keine Nummer', () => {
    const bisher = itinerary(zweiSegmente)
    assert.throws(() => flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-11', '09:00', '2027-01-11', '18:00'),
      segment(doh, bkk, '2027-01-11', '20:00', '2027-01-12', '07:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-11', '09:00', '2027-01-11', '18:00'),
      manuell('DOH', 'BKK', '2027-01-11', '20:00', '2027-01-12', '07:00'),
    ]), new RegExp(FLUGNUMMER_GESPERRT))
  })

  test('B01 gleiche Flughäfen mit anderer Abflugzeit übernehmen keine Nummer', () => {
    const bisher = itinerary(zweiSegmente)
    assert.throws(() => flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-10', '11:00', '2027-01-10', '18:00'),
      segment(doh, bkk, '2027-01-10', '21:00', '2027-01-11', '07:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-10', '11:00', '2027-01-10', '18:00'),
      manuell('DOH', 'BKK', '2027-01-10', '21:00', '2027-01-11', '07:00'),
    ]), new RegExp(FLUGNUMMER_GESPERRT))
  })

  test('B01 unnummerierte Route bleibt bei Datums- und Zeitwechsel speicherbar', () => {
    const bisher = itinerary([
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
      segment(doh, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00'),
    ])
    const nachDatum = flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-11', '09:00', '2027-01-11', '18:00'),
      segment(doh, bkk, '2027-01-11', '20:00', '2027-01-12', '07:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-11', '09:00', '2027-01-11', '18:00'),
      manuell('DOH', 'BKK', '2027-01-11', '20:00', '2027-01-12', '07:00'),
    ])
    const nachZeit = flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-10', '11:00', '2027-01-10', '18:00'),
      segment(doh, bkk, '2027-01-10', '21:00', '2027-01-11', '07:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-10', '11:00', '2027-01-10', '18:00'),
      manuell('DOH', 'BKK', '2027-01-10', '21:00', '2027-01-11', '07:00'),
    ])
    assert.deepEqual(itineraryFlugnummern(nachDatum), [null, null])
    assert.deepEqual(itineraryFlugnummern(nachZeit), [null, null])
  })

  test('B01 Gast ohne Vertrag sperrt Datums- und Zeitwechsel nummerierter Segmente', () => {
    const stop = speicher()
    try {
      const reise = reiseMitFlug(zweiSegmente)
      gastreiseSpeichern(reise, undefined, undefined, undefined, VERTRAG)
      assert.throws(() => gastFlugRouteManuellSetzen(reise, 'flug-1', [
        manuell('ZRH', 'DOH', '2027-01-11', '09:00', '2027-01-11', '18:00'),
        manuell('DOH', 'BKK', '2027-01-11', '20:00', '2027-01-12', '07:00'),
      ]), new RegExp(FLUGNUMMER_GESPERRT))
      assert.throws(() => gastFlugRouteManuellSetzen(reise, 'flug-1', [
        manuell('ZRH', 'DOH', '2027-01-10', '11:00', '2027-01-10', '18:00'),
        manuell('DOH', 'BKK', '2027-01-10', '21:00', '2027-01-11', '07:00'),
      ]), new RegExp(FLUGNUMMER_GESPERRT))
    } finally { stop() }
  })

  test('B01 Datumswechsel nach Umordnung folgt der Segmentidentität, nicht den Flughäfen allein', () => {
    const bisher = itinerary([
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88'),
      segment(zrh, doh, '2027-01-20', '09:00', '2027-01-20', '18:00', 'EK 90'),
    ])
    const neu = flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-20', '09:00', '2027-01-20', '18:00'),
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-20', '09:00', '2027-01-20', '18:00'),
      manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
    ])
    assert.deepEqual(itineraryFlugnummern(neu), ['EK 90', 'EK 88'])
  })

  test('B01 eingefügtes Segment überträgt keine Nummer auf das neue Segment', () => {
    const bisher = itinerary(zweiSegmente)
    const neu = flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
      segment(doh, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00'),
      segment(bkk, sin, '2027-01-11', '09:00', '2027-01-11', '12:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
      manuell('DOH', 'BKK', '2027-01-10', '20:00', '2027-01-11', '07:00'),
      manuell('BKK', 'SIN', '2027-01-11', '09:00', '2027-01-11', '12:00'),
    ])
    assert.deepEqual(itineraryFlugnummern(neu), ['EK 88', 'EK 372', null])
  })

  test('B01 entferntes nummeriertes Segment wird nicht still gelöscht', () => {
    const bisher = itinerary(zweiSegmente)
    assert.throws(() => flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
    ]), new RegExp(FLUGNUMMER_GESPERRT))
  })

  test('B01 umgeordnete Segmente behalten die Nummer des tatsächlichen Segments', () => {
    const bisher = itinerary(zweiSegmente)
    const neu = flugnummernAnwenden(bisher, itinerary([
      segment(doh, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00'),
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
    ]), [
      manuell('DOH', 'BKK', '2027-01-10', '20:00', '2027-01-11', '07:00'),
      manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
    ])
    assert.deepEqual(itineraryFlugnummern(neu), ['EK 372', 'EK 88'])
  })

  test('B01 wiederholte Flughafenpaare bleiben über Datum und Zeit unterscheidbar', () => {
    const bisher = itinerary([
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88'),
      segment(doh, zrh, '2027-01-12', '10:00', '2027-01-12', '14:00', 'EK 89'),
      segment(zrh, doh, '2027-01-20', '09:00', '2027-01-20', '18:00', 'EK 90'),
    ])
    const neu = flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-20', '09:00', '2027-01-20', '18:00'),
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
      segment(doh, zrh, '2027-01-12', '10:00', '2027-01-12', '14:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-20', '09:00', '2027-01-20', '18:00'),
      manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
      manuell('DOH', 'ZRH', '2027-01-12', '10:00', '2027-01-12', '14:00'),
    ])
    assert.deepEqual(itineraryFlugnummern(neu), ['EK 90', 'EK 88', 'EK 89'])
  })

  test('B01 identische Wiederholungen ohne eindeutige Lage bleiben fail-closed', () => {
    const bisher = itinerary([
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88'),
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 89'),
    ])
    assert.throws(() => flugnummernAnwenden(bisher, itinerary([
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
      segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
    ]), [
      manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
      manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
    ]), new RegExp(FLUGNUMMER_GESPERRT))
  })

  test('B01 Bestandsschutz prüft die Nummer am tatsächlichen Segment, nicht nur die Reihenfolge', () => {
    const stop = speicher()
    try {
      const reise = reiseMitFlug(zweiSegmente)
      gastreiseSpeichern(reise, undefined, undefined, undefined, VERTRAG)
      const verdreht = reiseMitFlug([
        segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 372'),
        segment(doh, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00', 'EK 88'),
      ])
      assert.throws(() => gastreiseSpeichern(verdreht), new RegExp(FLUGNUMMER_GESPERRT))
    } finally { stop() }
  })
})

describe('B02 TypeScript-Validierungsparität', () => {
  test('B02 fehlend, null, leer und gültige Zeichenfolgen bleiben unterscheidbar', () => {
    assert.equal(flugnummerAngabeLesen(undefined), 'fehlend')
    assert.equal(flugnummerAngabeLesen(null), 'leer')
    assert.equal(flugnummerAngabeLesen(''), 'leer')
    assert.equal(flugnummerAngabeLesen('   '), 'leer')
    assert.equal(flugnummerLesen('ek 88'), 'EK 88')
    assert.equal(flugnummerLesen('  u2 1234  '), 'U2 1234')
  })

  test('B02 Steuerzeichen gelten vor der Normalisierung als ungültig', () => {
    assert.equal(flugnummerAngabeLesen('EK\n88'), 'ungueltig')
    assert.equal(flugnummerAngabeLesen('EK\t88'), 'ungueltig')
    assert.equal(flugnummerLesen('EK\n88'), null)
  })

  test('B02 Zahl, Boolean, Array und Objekt sind keine Flugnummer', () => {
    for (const wert of [88, true, false, ['EK 88'], { flightNumber: 'EK 88' }]) {
      assert.equal(flugnummerAngabeLesen(wert), 'ungueltig')
      assert.equal(flugnummerLesen(wert), null)
    }
  })
})

describe('B03 Kontobestandsschutz', () => {
  function kontoStand(metadata: Record<string, unknown>) {
    const zeile = {
      id: 'aaaaaaaa-0000-4000-8000-000000000002',
      kind: 'flight',
      provider: null,
      external_ref: null,
      booking_url: null,
      metadata,
    }
    const writes: unknown[] = []
    const supabase = {
      from(table: string) {
        const query = {
          select() { return query },
          update(payload: unknown) { writes.push(payload); Object.assign(zeile, payload as object); return query },
          eq() { return query },
          is() { return query },
          async in() {
            return { data: ['ZRH', 'DOH', 'BKK', 'SIN'].map((iata) => ({ iata, country_code: 'CH', city: iata, country: 'Test', name: iata })), error: null }
          },
          async maybeSingle() {
            return { data: { ...zeile, metadata: zeile.metadata }, error: null, status: 200 }
          },
        }
        assert.ok(['trip_items', 'airports'].includes(table))
        return query
      },
    }
    const actions = laden<{ flugRouteManuellSetzen: typeof flugRouteManuellSetzen }>('lib/trips/aktionen.ts', {
      'next/cache': { revalidatePath: () => undefined },
      '@/lib/trips/anlegen': { meldungAus, NICHT_ANGEMELDET, konto: async () => ({ supabase, benutzerId: 'owner' }) },
    })
    return { actions, writes, zeile }
  }

  const bestand = {
    routeItinerary: itinerary(zweiSegmente),
    departureTimeZone: 'Europe/Zurich',
    arrivalTimeZone: 'Asia/Bangkok',
    keep: 'protected',
  }

  test('B03 ohne Vertrag schreibt das Konto keine neue Flugnummer', async () => {
    const { actions, writes } = kontoStand({
      routeItinerary: itinerary([segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00')]),
    })
    const ergebnis = await actions.flugRouteManuellSetzen({
      tripId: 'aaaaaaaa-0000-4000-8000-000000000001',
      itemId: 'aaaaaaaa-0000-4000-8000-000000000002',
      segments: [manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88')],
    })
    assert.equal(ergebnis.ok, false)
    assert.equal(writes.length, 0)
  })

  test('B03 ohne Vertrag bleiben vorhandene Nummern am tatsächlichen Segment', async () => {
    const { actions, writes, zeile } = kontoStand(bestand)
    const ergebnis = await actions.flugRouteManuellSetzen({
      tripId: 'aaaaaaaa-0000-4000-8000-000000000001',
      itemId: 'aaaaaaaa-0000-4000-8000-000000000002',
      segments: [
        manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
        manuell('DOH', 'BKK', '2027-01-10', '20:00', '2027-01-11', '07:00'),
      ],
    })
    assert.equal(ergebnis.ok, true, ergebnis.ok ? '' : ergebnis.meldung)
    assert.equal(writes.length, 1)
    const geschrieben = writes[0] as { metadata: { routeItinerary: FlugRouteItinerary; departureTimeZone?: string; arrivalTimeZone?: string; keep?: string } }
    assert.deepEqual(itineraryFlugnummern(geschrieben.metadata.routeItinerary), ['EK 88', 'EK 372'])
    assert.equal(geschrieben.metadata.departureTimeZone, 'Europe/Zurich')
    assert.equal(geschrieben.metadata.arrivalTimeZone, 'Asia/Bangkok')
    assert.equal(geschrieben.metadata.keep, 'protected')
    const gelesen = (zeile.metadata as { routeItinerary: FlugRouteItinerary }).routeItinerary
    assert.deepEqual(itineraryFlugnummern(gelesen), ['EK 88', 'EK 372'])
  })

  test('B03 ohne Vertrag sperrt null und leer ohne Schreibaufruf', async () => {
    for (const flightNumber of [null, ''] as const) {
      const { actions, writes } = kontoStand(bestand)
      const ergebnis = await actions.flugRouteManuellSetzen({
        tripId: 'aaaaaaaa-0000-4000-8000-000000000001',
        itemId: 'aaaaaaaa-0000-4000-8000-000000000002',
        segments: [
          manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00', flightNumber),
          manuell('DOH', 'BKK', '2027-01-10', '20:00', '2027-01-11', '07:00'),
        ],
      })
      assert.equal(ergebnis.ok, false)
      assert.equal(writes.length, 0)
    }
  })

  test('B03 ohne Vertrag schreibt Datumswechsel keine Nutzlast', async () => {
    const { actions, writes } = kontoStand(bestand)
    const ergebnis = await actions.flugRouteManuellSetzen({
      tripId: 'aaaaaaaa-0000-4000-8000-000000000001',
      itemId: 'aaaaaaaa-0000-4000-8000-000000000002',
      segments: [
        manuell('ZRH', 'DOH', '2027-01-11', '09:00', '2027-01-11', '18:00'),
        manuell('DOH', 'BKK', '2027-01-11', '20:00', '2027-01-12', '07:00'),
      ],
    })
    assert.equal(ergebnis.ok, false)
    assert.equal(writes.length, 0)
  })

  test('B03 ohne Vertrag schreibt Zeitwechsel keine Nutzlast', async () => {
    const { actions, writes } = kontoStand(bestand)
    const ergebnis = await actions.flugRouteManuellSetzen({
      tripId: 'aaaaaaaa-0000-4000-8000-000000000001',
      itemId: 'aaaaaaaa-0000-4000-8000-000000000002',
      segments: [
        manuell('ZRH', 'DOH', '2027-01-10', '11:00', '2027-01-10', '18:00'),
        manuell('DOH', 'BKK', '2027-01-10', '21:00', '2027-01-11', '07:00'),
      ],
    })
    assert.equal(ergebnis.ok, false)
    assert.equal(writes.length, 0)
  })

  test('B03 unnummerierte Kontoroute bleibt bei Datumswechsel schreibbar', async () => {
    const { actions, writes, zeile } = kontoStand({
      routeItinerary: itinerary([
        segment(zrh, doh, '2027-01-10', '09:00', '2027-01-10', '18:00'),
        segment(doh, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00'),
      ]),
      departureTimeZone: 'Europe/Zurich',
      arrivalTimeZone: 'Asia/Bangkok',
      keep: 'protected',
    })
    const ergebnis = await actions.flugRouteManuellSetzen({
      tripId: 'aaaaaaaa-0000-4000-8000-000000000001',
      itemId: 'aaaaaaaa-0000-4000-8000-000000000002',
      segments: [
        manuell('ZRH', 'DOH', '2027-01-11', '09:00', '2027-01-11', '18:00'),
        manuell('DOH', 'BKK', '2027-01-11', '20:00', '2027-01-12', '07:00'),
      ],
    })
    assert.equal(ergebnis.ok, true, ergebnis.ok ? '' : ergebnis.meldung)
    assert.equal(writes.length, 1)
    const geschrieben = writes[0] as { metadata: { routeItinerary: FlugRouteItinerary; keep?: string } }
    assert.deepEqual(itineraryFlugnummern(geschrieben.metadata.routeItinerary), [null, null])
    assert.equal(geschrieben.metadata.keep, 'protected')
    assert.deepEqual(itineraryFlugnummern((zeile.metadata as { routeItinerary: FlugRouteItinerary }).routeItinerary), [null, null])
  })

  test('B03 unklare Routenänderung löst keinen Schreibaufruf aus', async () => {
    const { actions, writes } = kontoStand(bestand)
    const ergebnis = await actions.flugRouteManuellSetzen({
      tripId: 'aaaaaaaa-0000-4000-8000-000000000001',
      itemId: 'aaaaaaaa-0000-4000-8000-000000000002',
      segments: [
        manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
      ],
    })
    assert.equal(ergebnis.ok, false)
    assert.equal(writes.length, 0)
  })

  test('B03 Retry erhält Nummern, Revisionskonflikt schreibt nicht erfolgreich', async () => {
    const { actions, writes, zeile } = kontoStand(bestand)
    const nutzlast = {
      tripId: 'aaaaaaaa-0000-4000-8000-000000000001',
      itemId: 'aaaaaaaa-0000-4000-8000-000000000002',
      segments: [
        manuell('ZRH', 'DOH', '2027-01-10', '09:00', '2027-01-10', '18:00'),
        manuell('DOH', 'BKK', '2027-01-10', '20:00', '2027-01-11', '07:00'),
      ],
    }
    const erste = await actions.flugRouteManuellSetzen(nutzlast)
    assert.equal(erste.ok, true, erste.ok ? '' : erste.meldung)
    const retry = await actions.flugRouteManuellSetzen(nutzlast)
    assert.equal(retry.ok, true, retry.ok ? '' : retry.meldung)
    assert.equal(writes.length, 2)
    assert.deepEqual(itineraryFlugnummern((zeile.metadata as { routeItinerary: FlugRouteItinerary }).routeItinerary), ['EK 88', 'EK 372'])

    const konflikt = kontoStand(bestand)
    const originalUpdate = konflikt.zeile
    const supabaseKonflikt = {
      from(table: string) {
        const query = {
          select() { return query },
          update(payload: unknown) { konflikt.writes.push(payload); return query },
          eq() { return query },
          is() { return query },
          async in() {
            return { data: ['ZRH', 'DOH', 'BKK'].map((iata) => ({ iata, country_code: 'CH', city: iata, country: 'Test', name: iata })), error: null }
          },
          async maybeSingle() {
            if (konflikt.writes.length) return { data: null, error: null, status: 200 }
            return { data: { ...originalUpdate, metadata: originalUpdate.metadata }, error: null, status: 200 }
          },
        }
        assert.ok(['trip_items', 'airports'].includes(table))
        return query
      },
    }
    const actionsKonflikt = laden<{ flugRouteManuellSetzen: typeof flugRouteManuellSetzen }>('lib/trips/aktionen.ts', {
      'next/cache': { revalidatePath: () => undefined },
      '@/lib/trips/anlegen': { meldungAus, NICHT_ANGEMELDET, konto: async () => ({ supabase: supabaseKonflikt, benutzerId: 'owner' }) },
    })
    const ergebnis = await actionsKonflikt.flugRouteManuellSetzen(nutzlast)
    assert.equal(ergebnis.ok, false)
    assert.match(ergebnis.ok ? '' : ergebnis.meldung, /inzwischen geändert/)
    assert.deepEqual(itineraryFlugnummern((bestand.routeItinerary)), ['EK 88', 'EK 372'])
  })
})
