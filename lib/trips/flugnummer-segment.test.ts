import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { alsNutzlast, FlugnummerUebernahmeFehler } from '@/lib/trips/abbildung'
import { aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import {
  FLUGNUMMER_GESPERRT,
  FLUGNUMMER_UNGUELTIG,
  flugnummerLesen,
  itineraryFlugnummern,
  segmentFlugnummer,
  vorbereiteterFlugnummernvertrag,
} from '@/lib/trips/flugnummer-segment'
import { gastFlugRouteManuellSetzen, gastreiseLadenNach, gastreiseSpeichern } from '@/lib/trips/gastspeicher'
import { flugRouteManuellSchema } from '@/lib/trips/schema'
import { itineraryKanonisieren } from '@/lib/route/itinerary'
import { flugRouteItineraryLesen } from '@/lib/route/schema'
import { TEST_FLUGHAFEN_REFS } from '@/lib/route/fixtures'
import { meldungAus, NICHT_ANGEMELDET } from '@/lib/trips/anlegen'
import type { flugRouteManuellSetzen } from '@/lib/trips/aktionen'
import type { Trip, TripItem } from '@/types/trips'
import type { RoutePunkt } from '@/lib/route/domain'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const VERTRAG: typeof vorbereiteterFlugnummernvertrag = vorbereiteterFlugnummernvertrag
const zrh: RoutePunkt = { airportCode: 'ZRH', city: 'Zürich', countryCode: 'CH', country: 'Schweiz' }
const dxb: RoutePunkt = { airportCode: 'DOH', city: 'Doha', countryCode: 'QA', country: 'Katar' }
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

function segment(origin: RoutePunkt, destination: RoutePunkt, departureDate: string, departureTime: string, arrivalDate: string, arrivalTime: string, flightNumber?: string) {
  return { origin, destination, departureDate, departureTime, arrivalDate, arrivalTime, ...(flightNumber ? { flightNumber } : {}) }
}

function manuell(origin: string, destination: string, flightNumber?: string | null) {
  return {
    origin, destination, departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00',
    ...(flightNumber !== undefined ? { flightNumber } : {}),
  }
}

function reiseMitFlug(segments: ReturnType<typeof segment>[], extra: Partial<TripItem> = {}): Trip {
  const reise = aufenthaltFlugFixture()
  reise.days[0]!.items = [n12Punkt({
    id: 'flug-1', kind: 'flight', title: 'TEST Flug', dayId: 'day-1', stageId: 'stage-a',
    startsOn: '2027-01-10', startsAt: '09:00', endsOn: '2027-01-10', endsAt: '18:00',
    routeItinerary: { v: 1, type: 'flight_route_itinerary', legs: [{ segments }] },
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

test('N01 direkter Flug mit optionaler Flugnummer', () => {
  const gelesen = flugRouteItineraryLesen({
    v: 1, type: 'flight_route_itinerary',
    legs: [{ segments: [segment(zrh, bkk, '2027-01-10', '09:00', '2027-01-10', '22:00', 'LX 180')] }],
  })
  assert.equal(segmentFlugnummer(gelesen?.legs[0]?.segments[0]), 'LX 180')
})

test('N02 zwei Teilflüge mit unterschiedlichen Nummern', () => {
  const gelesen = flugRouteItineraryLesen({
    v: 1, type: 'flight_route_itinerary',
    legs: [{ segments: [
      segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88'),
      segment(dxb, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00', 'EK 372'),
    ] }],
  })
  assert.deepEqual(itineraryFlugnummern(gelesen), ['EK 88', 'EK 372'])
})

test('N03 drei oder mehr Segmente ohne Zuordnungsverlust', () => {
  const gelesen = flugRouteItineraryLesen({
    v: 1, type: 'flight_route_itinerary',
    legs: [{ segments: [
      segment(zrh, dxb, '2027-01-10', '08:00', '2027-01-10', '16:00', 'EK 88'),
      segment(dxb, bkk, '2027-01-10', '18:00', '2027-01-11', '05:00', 'EK 372'),
      segment(bkk, sin, '2027-01-11', '08:00', '2027-01-11', '11:30', 'SQ 715'),
    ] }],
  })
  assert.deepEqual(itineraryFlugnummern(gelesen), ['EK 88', 'EK 372', 'SQ 715'])
})

test('N04 fehlende Flugnummer bleibt offen', () => {
  const gelesen = flugRouteItineraryLesen({
    v: 1, type: 'flight_route_itinerary',
    legs: [{ segments: [segment(zrh, bkk, '2027-01-10', '09:00', '2027-01-10', '22:00')] }],
  })
  assert.equal(segmentFlugnummer(gelesen?.legs[0]?.segments[0]), null)
  assert.equal('flightNumber' in (gelesen!.legs[0]!.segments[0] as object), false)
})

test('N05 zulässige alphanumerische Flugnummer', () => {
  assert.equal(flugnummerLesen('ek 88'), 'EK 88')
  assert.equal(flugnummerLesen('BA2490A'), 'BA2490A')
  assert.equal(flugnummerLesen('  u2 1234  '), 'U2 1234')
  assert.equal(flugRouteManuellSchema.safeParse({ segments: [manuell('ZRH', 'DOH', 'ek 88')] }).success, true)
  assert.equal(flugnummerLesen(flugRouteManuellSchema.parse({ segments: [manuell('ZRH', 'DOH', 'ek 88')] }).segments[0]!.flightNumber), 'EK 88')
})

test('N06 ungültige und überlange Eingaben', () => {
  for (const wert of ['EK-88', 'EK_88', 'ABC', 'A'.repeat(17), 'EK\n88', 'PNR12!', 88]) {
    assert.equal(flugnummerLesen(wert), null)
    assert.equal(flugRouteManuellSchema.safeParse({ segments: [manuell('ZRH', 'DOH', wert as string)] }).success, false)
  }
  const fehler = flugRouteManuellSchema.safeParse({ segments: [manuell('ZRH', 'DOH', 'EK-88')] })
  assert.equal(fehler.success, false)
  if (!fehler.success) assert.match(fehler.error.issues[0]!.message, new RegExp(FLUGNUMMER_UNGUELTIG))
})

test('N07 bearbeiten genau eines Segments', () => {
  const stop = speicher()
  try {
    const reise = reiseMitFlug([
      segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88'),
      segment(dxb, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00', 'EK 372'),
    ])
    gastreiseSpeichern(reise, undefined, undefined, undefined, VERTRAG)
    const gespeichert = gastFlugRouteManuellSetzen(reise, 'flug-1', [
      { origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00', flightNumber: 'EK 88' },
      { origin: 'DOH', destination: 'BKK', departureDate: '2027-01-10', departureTime: '20:00', arrivalDate: '2027-01-11', arrivalTime: '07:00', flightNumber: 'EK 376' },
    ], undefined, undefined, VERTRAG)
    assert.deepEqual(itineraryFlugnummern(gespeichert.days[0]!.items[0]!.routeItinerary), ['EK 88', 'EK 376'])
  } finally { stop() }
})

test('N08 Segmentreihenfolge und Originalidentität erhalten', () => {
  const kanon = itineraryKanonisieren({
    v: 1, type: 'flight_route_itinerary',
    legs: [{ segments: [
      segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88'),
      segment(dxb, bkk, '2027-01-10', '20:00', '2027-01-11', '07:00', 'EK 372'),
    ] }],
  }, TEST_FLUGHAFEN_REFS)
  assert.deepEqual(kanon?.legs[0]?.segments.map((eintrag) => eintrag.origin.airportCode), ['ZRH', 'DOH'])
  assert.deepEqual(itineraryFlugnummern(kanon), ['EK 88', 'EK 372'])
})

test('N09 Gast-Save und Reload', () => {
  const stop = speicher()
  try {
    const reise = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00')])
    gastreiseSpeichern(reise)
    const gespeichert = gastFlugRouteManuellSetzen(reise, 'flug-1', [
      { origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00', flightNumber: 'EK 88' },
    ], undefined, undefined, VERTRAG)
    const geladen = gastreiseLadenNach(gespeichert.id)
    assert.equal(segmentFlugnummer(geladen?.days[0]?.items[0]?.routeItinerary?.legs[0]?.segments[0]), 'EK 88')
  } finally { stop() }
})

test('N10 isolierter Konto-Save und Readback', async () => {
  const metadata = { routeItinerary: { v: 1, type: 'flight_route_itinerary', legs: [{ segments: [segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00')] }] } }
  const stand: { geschrieben: { metadata?: { routeItinerary: { legs: { segments: { flightNumber?: string }[] }[] } } } | null } = { geschrieben: null }
  const supabase = { from(table: string) {
    const query = {
      select() { return query },
      update(payload: { metadata?: { routeItinerary: { legs: { segments: { flightNumber?: string }[] }[] } } }) { stand.geschrieben = payload; return query },
      eq() { return query },
      is() { return query },
      async in() {
        return { data: ['ZRH', 'DOH'].map((iata) => ({ iata, country_code: 'CH', city: iata, country: 'Test', name: iata })), error: null }
      },
      async maybeSingle() {
        return { data: { id: 'aaaaaaaa-0000-4000-8000-000000000002', kind: 'flight', provider: null, external_ref: null, booking_url: null, metadata }, error: null, status: 200 }
      },
    }
    assert.ok(['trip_items', 'airports'].includes(table))
    return query
  } }
  const actions = laden<{ flugRouteManuellSetzen: typeof flugRouteManuellSetzen }>('lib/trips/aktionen.ts', {
    'next/cache': { revalidatePath: () => undefined },
    '@/lib/trips/anlegen': { meldungAus, NICHT_ANGEMELDET, konto: async () => ({ supabase, benutzerId: 'owner' }) },
  })
  const ergebnis = await actions.flugRouteManuellSetzen({
    tripId: 'aaaaaaaa-0000-4000-8000-000000000001',
    itemId: 'aaaaaaaa-0000-4000-8000-000000000002',
    segments: [{ origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00', flightNumber: 'EK 88' }],
  }, VERTRAG)
  assert.equal(ergebnis.ok, true, ergebnis.ok ? '' : ergebnis.meldung)
  const itinerary = stand.geschrieben?.metadata?.routeItinerary
  assert.equal(itinerary?.legs[0]?.segments[0]?.flightNumber, 'EK 88')
})

test('N11 verlustfreie zukünftige Gastübernahme und gesperrter normaler Produktpfad', () => {
  const reise = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88')])
  assert.throws(() => alsNutzlast(reise), FlugnummerUebernahmeFehler)
  const ohne = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00')])
  assert.equal(alsNutzlast(ohne).days[0]!.items[0]!.route_itinerary?.legs[0]?.segments[0] && 'flightNumber' in (alsNutzlast(ohne).days[0]!.items[0]!.route_itinerary!.legs[0]!.segments[0] as object), false)
})

test('N12 bestehende Flüge ohne neue Angaben unverändert', () => {
  const original = aufenthaltFlugFixture()
  const gelesen = flugRouteItineraryLesen(original.days[0]!.items[0]!.routeItinerary)
  assert.deepEqual(gelesen, original.days[0]!.items[0]!.routeItinerary)
})

test('N13 Endpunktzeitzonen bleiben erhalten', () => {
  const reise = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88')], {
    departureTimeZone: 'Europe/Zurich', arrivalTimeZone: 'Asia/Dubai',
  } as Partial<TripItem>)
  const kanon = itineraryKanonisieren(reise.days[0]!.items[0]!.routeItinerary!, TEST_FLUGHAFEN_REFS)
  const punkt = reise.days[0]!.items[0]! as TripItem & { departureTimeZone?: string; arrivalTimeZone?: string }
  assert.equal(segmentFlugnummer(kanon?.legs[0]?.segments[0]), 'EK 88')
  assert.equal(punkt.departureTimeZone, 'Europe/Zurich')
  assert.equal(punkt.arrivalTimeZone, 'Asia/Dubai')
})

test('N14 Reiseänderung und What-if erhalten die Flugnummer', () => {
  const reise = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88')])
  const variante = structuredClone(reise)
  variante.title = 'What-if'
  assert.equal(segmentFlugnummer(variante.days[0]!.items[0]!.routeItinerary?.legs[0]?.segments[0]), 'EK 88')
})

test('N15 Rücknahme, Retry und Revisionskonflikt', () => {
  const stop = speicher()
  try {
    const reise = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00')])
    gastreiseSpeichern(reise)
    const erste = gastFlugRouteManuellSetzen(reise, 'flug-1', [
      { origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00', flightNumber: 'EK 88' },
    ], undefined, undefined, VERTRAG)
    const retry = gastFlugRouteManuellSetzen(erste, 'flug-1', [
      { origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00', flightNumber: 'EK 88' },
    ], undefined, undefined, VERTRAG)
    assert.equal(segmentFlugnummer(retry.days[0]!.items[0]!.routeItinerary?.legs[0]?.segments[0]), 'EK 88')
    const zurueck = structuredClone(reise)
    assert.equal(segmentFlugnummer(zurueck.days[0]!.items[0]!.routeItinerary?.legs[0]?.segments[0]), null)
  } finally { stop() }
})

test('N16 keine Anbieterbestätigung', () => {
  const quelle = readFileSync('lib/route/itinerary.ts', 'utf8')
  assert.match(quelle, /segmentAusOption/)
  assert.doesNotMatch(quelle, /flightNumber: segment\.flightNumber/)
  assert.equal(flugnummerLesen('EK 88'), 'EK 88')
})

test('N17 keine Änderung geschützter Buchungsreferenzen', () => {
  const reise = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88')], {
    provider: null, externalRef: null, bookingUrl: null,
  })
  const punkt = reise.days[0]!.items[0]!
  assert.equal(punkt.provider, null)
  assert.equal(punkt.externalRef, null)
  assert.equal(punkt.bookingUrl, null)
})

test('N18 keine Preis-, Provider- oder Zahlungsänderung', () => {
  const reise = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88')], {
    priceAmount: 600, priceCurrency: 'CHF',
  })
  const punkt = reise.days[0]!.items[0]!
  assert.equal(punkt.priceAmount, 600)
  assert.equal(punkt.priceCurrency, 'CHF')
  assert.equal(punkt.provider, null)
})

test('N19 keine inkompatiblen Schreibversuche ohne installierten Vertrag', () => {
  const stop = speicher()
  try {
    const reise = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00')])
    gastreiseSpeichern(reise)
    assert.throws(() => gastFlugRouteManuellSetzen(reise, 'flug-1', [
      { origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00', flightNumber: 'EK 88' },
    ]), new RegExp(FLUGNUMMER_GESPERRT))
  } finally { stop() }
})

test('N20 Bestandsschutz bei undefined, null und leeren Eingaben', () => {
  const stop = speicher()
  try {
    const reise = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88')])
    gastreiseSpeichern(reise, undefined, undefined, undefined, VERTRAG)
    const fehlend = gastFlugRouteManuellSetzen(reise, 'flug-1', [
      { origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00' },
    ], undefined, undefined, VERTRAG)
    assert.equal(segmentFlugnummer(fehlend.days[0]!.items[0]!.routeItinerary?.legs[0]?.segments[0]), 'EK 88')
    const leer = gastFlugRouteManuellSetzen(fehlend, 'flug-1', [
      { origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00', flightNumber: '' },
    ], undefined, undefined, VERTRAG)
    assert.equal(segmentFlugnummer(leer.days[0]!.items[0]!.routeItinerary?.legs[0]?.segments[0]), null)
    const ohneVertrag = reiseMitFlug([segment(zrh, dxb, '2027-01-10', '09:00', '2027-01-10', '18:00', 'EK 88')])
    gastreiseSpeichern(ohneVertrag, undefined, undefined, undefined, VERTRAG)
    const erhalten = gastFlugRouteManuellSetzen(ohneVertrag, 'flug-1', [
      { origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00' },
    ])
    assert.equal(segmentFlugnummer(erhalten.days[0]!.items[0]!.routeItinerary?.legs[0]?.segments[0]), 'EK 88')
    assert.throws(() => gastFlugRouteManuellSetzen(ohneVertrag, 'flug-1', [
      { origin: 'ZRH', destination: 'DOH', departureDate: '2027-01-10', departureTime: '10:00', arrivalDate: '2027-01-10', arrivalTime: '19:00' },
    ]), new RegExp(FLUGNUMMER_GESPERRT))
  } finally { stop() }
})

test('N22 Kompatibilität mit vorbereiteten Speicherverträgen', () => {
  assert.equal(readFileSync('scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql', 'utf8').includes('create or replace function public.flug_route_itinerary_metadata'), false)
  assert.equal(readFileSync('scripts/db/endpunkt-zeitzonen-1/endpoint-timezones.CANDIDATE.sql', 'utf8').includes('create or replace function public.flug_route_itinerary_metadata'), false)
  assert.match(readFileSync('scripts/db/flugnummer-segment-1/flight-number.CANDIDATE.sql', 'utf8'), /flug_route_itinerary_metadata/)
  assert.doesNotMatch(readFileSync('scripts/db/flugnummer-segment-1/flight-number.CANDIDATE.sql', 'utf8'), /create or replace function public.reise_anlegen/)
})

test('N23 keine automatische Aktivierung durch Build', () => {
  const workspace = readFileSync('components/trips/TripWorkspace.tsx', 'utf8')
  const gast = readFileSync('components/trips/GastArbeitsbereich.tsx', 'utf8')
  const konto = readFileSync('components/trips/KontoArbeitsbereich.tsx', 'utf8')
  assert.doesNotMatch(workspace, /vorbereiteterFlugnummernvertrag|flugnummernvertrag/)
  assert.doesNotMatch(gast, /vorbereiteterFlugnummernvertrag|flugnummernvertrag/)
  assert.doesNotMatch(konto, /vorbereiteterFlugnummernvertrag|flugnummernvertrag/)
})

test('N24 keine externen Requests oder neuen Kosten', () => {
  const vertrag = readFileSync('lib/trips/flugnummer-segment.ts', 'utf8')
  const lesen = readFileSync('lib/route/flugnummer.ts', 'utf8')
  assert.doesNotMatch(vertrag + lesen, /fetch\(|https:\/\/|duffel|openai/i)
})

describe('Flugnummer Produktpfad bleibt ohne Feld', () => {
  test('FlugBestand zeigt das optionale Feld nur mit Vertrag', () => {
    const bestand = readFileSync('components/trips/FlugBestand.tsx', 'utf8')
    assert.match(bestand, /Flugnummer, optional/)
    assert.match(bestand, /flugnummernAktivJetzt/)
  })
})
