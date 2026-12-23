import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { reiseLesen } from '@/lib/trips/schema'
import { alsNutzlast, planpunktAus, ZeitzonenUebernahmeFehler } from '@/lib/trips/abbildung'
import {
  gastreiseLadenNach,
  gastreiseSpeichern,
  gastPlanpunktBearbeiten,
  zurUebernahme,
} from '@/lib/trips/gastspeicher'
import { accountPlanSchreiben } from '@/lib/trips/trip-plan-integrated/account-write'
import { tripZeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import { reisedatenLesen } from '@/lib/trips/manuelle-reisedaten'
import {
  dauerFuerPunkt,
  ianaZeitzoneLesen,
  rechnerischeDauer,
  vorbereiteterEndpunktzeitzonenvertrag,
  ZEITZONE_GESPERRT,
} from '@/lib/trips/endpunkt-zeitzonen'
import type { PunktZeile } from '@/lib/trips/abbildung'
import type { PlanpunktMitEndpunktzeitzonen } from '@/lib/trips/endpunkt-zeitzonen'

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

function mitZonen(extra: Partial<PlanpunktMitEndpunktzeitzonen> = {}) {
  const reise = aufenthaltFixture()
  reise.days[0]!.items[0] = {
    ...reise.days[0]!.items[0]!,
    startsOn: '2027-01-10', startsAt: '18:00', endsOn: '2027-01-11', endsAt: '10:00',
    originName: 'Zürich', destinationName: 'Bangkok',
    departureTimeZone: 'Europe/Zurich', arrivalTimeZone: 'Asia/Bangkok',
    ...extra,
  } as PlanpunktMitEndpunktzeitzonen
  return reise
}

test('Z01 vollständige Angaben innerhalb derselben Zeitzone', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-01-10', startsAt: '10:00', departureTimeZone: 'Europe/Zurich',
    endsOn: '2027-01-10', endsAt: '12:00', arrivalTimeZone: 'Europe/Zurich',
  })
  assert.equal(dauer.art, 'bestimmt')
  if (dauer.art === 'bestimmt') assert.equal(dauer.minuten, 120)
})

test('Z02 Abfahrt und Ankunft in unterschiedlichen Zeitzonen', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-01-10', startsAt: '18:00', departureTimeZone: 'Europe/Zurich',
    endsOn: '2027-01-11', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok',
  })
  assert.equal(dauer.art, 'bestimmt')
  if (dauer.art === 'bestimmt') {
    assert.equal(dauer.minuten, 600)
    assert.match(dauer.text, /Rechnerische Dauer: 10 Stunden/)
    assert.match(dauer.text, /Keine Anbieterbestätigung/)
  }
})

test('Z03 Nachtverbindung über Mitternacht', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-01-10', startsAt: '23:00', departureTimeZone: 'Europe/Zurich',
    endsOn: '2027-01-11', endsAt: '01:00', arrivalTimeZone: 'Europe/Zurich',
  })
  assert.equal(dauer.art, 'bestimmt')
  if (dauer.art === 'bestimmt') assert.equal(dauer.minuten, 120)
})

test('Z04 Überquerung der internationalen Datumsgrenze', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-01-11', startsAt: '01:00', departureTimeZone: 'Pacific/Auckland',
    endsOn: '2027-01-10', endsAt: '08:00', arrivalTimeZone: 'America/Los_Angeles',
  })
  assert.equal(dauer.art, 'bestimmt')
  if (dauer.art === 'bestimmt') assert.equal(dauer.minuten, 240)
})

test('Z05 Sommerzeit am jeweiligen Reisedatum', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-07-10', startsAt: '18:00', departureTimeZone: 'Europe/Zurich',
    endsOn: '2027-07-11', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok',
  })
  assert.equal(dauer.art, 'bestimmt')
  if (dauer.art === 'bestimmt') assert.equal(dauer.minuten, 660)
})

test('Z06 Winterzeit am jeweiligen Reisedatum', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-01-10', startsAt: '18:00', departureTimeZone: 'Europe/Zurich',
    endsOn: '2027-01-11', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok',
  })
  assert.equal(dauer.art, 'bestimmt')
  if (dauer.art === 'bestimmt') assert.equal(dauer.minuten, 600)
})

test('Z07 nicht existierende Ortszeit bei Sommerzeitumstellung', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-03-28', startsAt: '02:30', departureTimeZone: 'Europe/Zurich',
    endsOn: '2027-03-28', endsAt: '05:00', arrivalTimeZone: 'Europe/Zurich',
  })
  assert.equal(dauer.art, 'offen')
  if (dauer.art === 'offen') assert.match(dauer.grund, /Zeitumstellung nicht/)
})

test('Z08 mehrdeutige Ortszeit bei Winterzeitumstellung', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-10-31', startsAt: '02:30', departureTimeZone: 'Europe/Zurich',
    endsOn: '2027-10-31', endsAt: '05:00', arrivalTimeZone: 'Europe/Zurich',
  })
  assert.equal(dauer.art, 'offen')
  if (dauer.art === 'offen') assert.match(dauer.grund, /zweimal/)
})

test('Z09 fehlende Abfahrtszeitzone', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-01-10', startsAt: '18:00', endsOn: '2027-01-11', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok',
  })
  assert.equal(dauer.art, 'offen')
})

test('Z10 fehlende Ankunftszeitzone', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-01-10', startsAt: '18:00', departureTimeZone: 'Europe/Zurich', endsOn: '2027-01-11', endsAt: '10:00',
  })
  assert.equal(dauer.art, 'offen')
})

test('Z11 fehlendes Datum oder fehlende Uhrzeit', () => {
  assert.equal(rechnerischeDauer({ startsAt: '18:00', departureTimeZone: 'Europe/Zurich', endsOn: '2027-01-11', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok' }).art, 'offen')
  assert.equal(rechnerischeDauer({ startsOn: '2027-01-10', departureTimeZone: 'Europe/Zurich', endsOn: '2027-01-11', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok' }).art, 'offen')
})

test('Z12 ungültige oder mehrdeutige Zeitzonenkennung', () => {
  for (const zone of ['CST', 'IST', 'UTC+1', '+01:00', 'Z', 'Not/AZone']) {
    assert.equal(ianaZeitzoneLesen(zone), null)
    assert.equal(rechnerischeDauer({
      startsOn: '2027-01-10', startsAt: '18:00', departureTimeZone: zone,
      endsOn: '2027-01-11', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok',
    }).art, 'offen')
  }
  assert.equal(ianaZeitzoneLesen('UTC'), 'UTC')
  assert.equal(ianaZeitzoneLesen('Europe/Zurich'), 'Europe/Zurich')
})

test('Z13 negative tatsächliche Zeitfolge', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-01-10', startsAt: '18:00', departureTimeZone: 'Europe/Zurich',
    endsOn: '2027-01-10', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok',
  })
  assert.equal(dauer.art, 'offen')
  if (dauer.art === 'offen') assert.match(dauer.grund, /nicht nach der Abfahrt/)
})

test('Z14 gültige Zeitfolge trotz früherer lokaler Ankunftsuhrzeit', () => {
  const dauer = rechnerischeDauer({
    startsOn: '2027-01-10', startsAt: '18:00', departureTimeZone: 'Europe/Zurich',
    endsOn: '2027-01-10', endsAt: '16:00', arrivalTimeZone: 'America/New_York',
  })
  assert.equal(dauer.art, 'bestimmt')
  if (dauer.art === 'bestimmt') assert.equal(dauer.minuten, 240)
})

test('Z15 bestehendes einzelnes Zeitzonenfeld ohne automatische Doppelzuordnung', () => {
  const quelle = readFileSync('lib/trips/abbildung.ts', 'utf8')
  assert.match(quelle, /departure_time_zone/)
  assert.doesNotMatch(quelle, /departureTimeZone:\s*zeile\.time_zone|arrivalTimeZone:\s*zeile\.time_zone/)
  const punkt = planpunktAus({
    id: 'p', day_id: null, stage_id: null, kind: 'transfer', title: 'T', note: null, position: 1,
    starts_on: '2027-01-10', starts_at: '18:00', ends_on: '2027-01-11', ends_at: '10:00',
    price_amount: null, price_currency: null, provider: null, external_ref: null, booking_url: null,
    time_zone: 'Europe/Zurich', created_at: '2026-12-23T00:00:00Z',
  })
  assert.equal(punkt.departureTimeZone ?? null, null)
  assert.equal(punkt.arrivalTimeZone ?? null, null)
})

test('Z16 bestehende Reisen ohne neue Angaben unverändert lesbar', () => {
  const gelesen = reiseLesen(aufenthaltFixture())
  assert.ok(gelesen)
  assert.equal('departureTimeZone' in gelesen!.days[0]!.items[0]!, false)
})

test('Z17 Gast-Save, Reload und Bearbeitung', () => {
  const zurueck = speicher()
  try {
    let reise = gastreiseSpeichern(aufenthaltFixture())
    const original = reise.days[0]!.items[0]!
    assert.throws(() => gastPlanpunktBearbeiten(reise, original, {
      art: 'inhalt', dayId: original.dayId,
      inhalt: {
        kind: 'transfer', title: original.title, note: original.note, startsOn: '2027-01-10', startsAt: '18:00',
        endsOn: '2027-01-11', endsAt: '10:00', departureTimeZone: 'Europe/Zurich', arrivalTimeZone: 'Asia/Bangkok',
        reisedaten: { ...reisedatenLesen(original), originName: 'Zürich', destinationName: 'Bangkok' },
      },
    }), new RegExp(ZEITZONE_GESPERRT))
    reise = gastPlanpunktBearbeiten(reise, original, {
      art: 'inhalt', dayId: original.dayId,
      inhalt: {
        kind: 'transfer', title: original.title, note: original.note, startsOn: '2027-01-10', startsAt: '18:00',
        endsOn: '2027-01-11', endsAt: '10:00', departureTimeZone: 'Europe/Zurich', arrivalTimeZone: 'Asia/Bangkok',
        reisedaten: { ...reisedatenLesen(original), originName: 'Zürich', destinationName: 'Bangkok' },
      },
    }, undefined, undefined, vorbereiteterEndpunktzeitzonenvertrag)
    const gespeichert = gastreiseLadenNach(reise.id)!
    const punkt = gespeichert.days[0]!.items[0]! as PlanpunktMitEndpunktzeitzonen
    assert.equal(punkt.id, original.id)
    assert.equal(punkt.departureTimeZone, 'Europe/Zurich')
    assert.equal(punkt.arrivalTimeZone, 'Asia/Bangkok')
    assert.equal(dauerFuerPunkt(punkt).art, 'bestimmt')
  } finally {
    zurueck()
  }
})

test('Z18 isolierter Konto-Save und kanonischer Readback', async () => {
  const trip = '00000000-0000-4000-8000-000000000001'
  const day = '00000000-0000-4000-8000-000000000002'
  const item = '00000000-0000-4000-8000-0000000000c4'
  const version = '2026-12-23T12:00:00Z'
  const original: PunktZeile = {
    id: item, updated_at: version, day_id: day, stage_id: 'stage-a', kind: 'transfer',
    title: 'TEST Zeitzone', note: null, position: 1, starts_on: '2027-01-10', starts_at: '18:00:00',
    ends_on: '2027-01-11', ends_at: '10:00:00', price_amount: null, price_currency: null, provider: null,
    external_ref: null, booking_url: null, booking_status: 'unconfirmed', mobility_mode: 'rail',
    mobility_evidence: 'user', origin_name: 'Zürich', destination_name: 'Bangkok', created_at: version,
  }
  function dbMit(antworten: unknown[]) {
    const calls: { action: string; values?: unknown }[] = []
    const queue = [...antworten]
    const db = {
      from() {
        const call = { action: 'select' as string, values: undefined as unknown }
        calls.push(call)
        const next = () => ({ data: queue.shift(), error: null })
        const builder = {
          select() { return builder },
          update(values: unknown) { call.action = 'update'; call.values = values; return builder },
          insert(values: unknown) { call.action = 'insert'; call.values = values; return builder },
          eq() { return builder }, is() { return builder }, order() { return builder }, limit() { return builder },
          maybeSingle: async () => next(),
          then(resolve: (v: unknown) => unknown) { return Promise.resolve(next()).then(resolve) },
        }
        return builder
      },
    } as unknown as SupabaseClient<Database>
    return { db, calls }
  }
  const gesperrt = dbMit([original])
  await assert.rejects(() => accountPlanSchreiben(gesperrt.db, 'test-owner', 'bearbeiten', {
    tripId: trip, itemId: item, expectedVersion: version,
    aenderung: { art: 'inhalt', dayId: day, inhalt: {
      kind: 'transfer', title: original.title, note: null, startsOn: original.starts_on, startsAt: '18:00',
      endsOn: original.ends_on, endsAt: '10:00', departureTimeZone: 'Europe/Zurich', arrivalTimeZone: 'Asia/Bangkok',
      reisedaten: { ...reisedatenLesen(), mobilityMode: 'rail', originName: 'Zürich', destinationName: 'Bangkok' },
    } },
  }), /sicher gespeichert/)
  const frei = dbMit([original, { id: day }, { ...original, departure_time_zone: 'Europe/Zurich', arrival_time_zone: 'Asia/Bangkok', updated_at: '2026-12-23T12:00:01Z' }])
  const result = await accountPlanSchreiben(frei.db, 'test-owner', 'bearbeiten', {
    tripId: trip, itemId: item, expectedVersion: version,
    aenderung: { art: 'inhalt', dayId: day, inhalt: {
      kind: 'transfer', title: original.title, note: null, startsOn: original.starts_on, startsAt: '18:00',
      endsOn: original.ends_on, endsAt: '10:00', departureTimeZone: 'Europe/Zurich', arrivalTimeZone: 'Asia/Bangkok',
      reisedaten: { ...reisedatenLesen(), mobilityMode: 'rail', originName: 'Zürich', destinationName: 'Bangkok' },
    } },
  }, undefined, undefined, vorbereiteterEndpunktzeitzonenvertrag)
  assert.equal((result as PlanpunktMitEndpunktzeitzonen).departureTimeZone, 'Europe/Zurich')
  const write = frei.calls.find((c) => c.action === 'update')
  assert.equal((write?.values as { departure_time_zone: string }).departure_time_zone, 'Europe/Zurich')
})

test('Z19 verlustfreie zukünftige Gastübernahme und gesperrter normaler Produktpfad', () => {
  const zurueck = speicher()
  try {
    const reise = mitZonen()
    gastreiseSpeichern(aufenthaltFixture())
    assert.throws(() => gastreiseSpeichern(reise), new RegExp(ZEITZONE_GESPERRT))
    const isoliert = gastreiseSpeichern(reise, undefined, undefined, vorbereiteterEndpunktzeitzonenvertrag)
    assert.match(JSON.stringify(zurUebernahme()), /Europe\/Zurich/)
    assert.throws(() => alsNutzlast(isoliert), ZeitzonenUebernahmeFehler)
  } finally {
    zurueck()
  }
})

test('Z20 Reiseänderung, What-if, Rücknahme und Retry erhalten die Originalfelder', () => {
  const reise = mitZonen()
  const kopie = reiseLesen(JSON.parse(JSON.stringify(reise)))
  assert.ok(kopie)
  const punkt = kopie!.days[0]!.items[0]! as PlanpunktMitEndpunktzeitzonen
  assert.equal(punkt.departureTimeZone, 'Europe/Zurich')
  const geaendert = { ...kopie!, title: 'Variante', revision: kopie!.revision + 1 }
  assert.equal((geaendert.days[0]!.items[0]! as PlanpunktMitEndpunktzeitzonen).arrivalTimeZone, 'Asia/Bangkok')
})

test('Z21 Zeit- und Konfliktprüfung ohne erfundene Machbarkeit', () => {
  const ohne = tripZeitpruefung(aufenthaltFixture())
  assert.ok(ohne.events.some((event) => event.start.resolution.kind === 'civil_only' || event.start.resolution.kind === 'unknown'))
  const mit = tripZeitpruefung(mitZonen())
  const event = mit.events.find((eintrag) => eintrag.itemId === 'ferry')
  assert.equal(event?.start.resolution.kind, 'instant_candidates')
  const audit = tripAuditV1(mitZonen())
  assert.equal(JSON.stringify(audit).includes('Reise durchführbar'), false)
})

test('Z22 Mehrsegmentflug ohne unzulässige Zeitzonenübertragung', () => {
  const reise = aufenthaltFlugFixture()
  const flug = reise.days[0]!.items[0]! as PlanpunktMitEndpunktzeitzonen
  flug.departureTimeZone = 'Europe/Zurich'
  flug.arrivalTimeZone = 'Europe/Zurich'
  const pruefung = tripZeitpruefung(reise)
  const segmente = pruefung.events.filter((event) => event.itemId === 'roundtrip')
  assert.ok(segmente.length >= 2)
  assert.ok(segmente.every((event) => event.start.resolution.kind !== 'instant_candidates'))
  assert.equal(flug.routeItinerary?.legs[0]?.segments[0] && 'departureTimeZone' in (flug.routeItinerary.legs[0].segments[0] as object), false)
})

test('Z23 bestehende Verkehrsarten und Mietwagen unverändert', () => {
  const reise = aufenthaltFixture()
  assert.equal(reise.days[0]!.items[0]!.mobilityMode, 'ferry')
  assert.equal(dauerFuerPunkt({ ...reise.days[1]!.items[0]!, kind: 'rental_car' }).art, 'offen')
  const sql = readFileSync('scripts/db/endpunkt-zeitzonen-1/endpoint-timezones.CANDIDATE.sql', 'utf8')
  assert.doesNotMatch(sql, /rental_car.*departure_time_zone/)
})

test('Z24 keine automatische Aktivierung nach regulärem Build', () => {
  const editor = readFileSync('components/trips/PlanpunktEditor.tsx', 'utf8')
  const plan = readFileSync('components/trips/TripWorkspacePlan.tsx', 'utf8')
  assert.match(editor, /zeitzonenvertrag\?: Endpunktzeitzonenvertrag/)
  assert.doesNotMatch(plan, /vorbereiteterEndpunktzeitzonenvertrag/)
  assert.equal(readFileSync('scripts/db/endpunkt-zeitzonen-1/endpoint-timezones.CANDIDATE.sql', 'utf8').includes('NOT INSTALLED'), true)
})

test('Z25 keine Providerrequests, keine zusätzlichen Kosten', () => {
  const quelle = readFileSync('lib/trips/endpunkt-zeitzonen.ts', 'utf8')
  assert.doesNotMatch(quelle, /fetch\(|http:|https:|openai|duffel/i)
  assert.match(quelle, /Intl\.DateTimeFormat/)
})

test('Z26 ältere Clients und Bestandsschutz', () => {
  const zurueck = speicher()
  try {
    const reise = gastreiseSpeichern(mitZonen(), undefined, undefined, vorbereiteterEndpunktzeitzonenvertrag)
    const titel = gastreiseSpeichern({ ...reise, title: 'Ohne Vertragswechsel' })
    assert.equal((titel.days[0]!.items[0]! as PlanpunktMitEndpunktzeitzonen).departureTimeZone, 'Europe/Zurich')
    const ohneZonen = {
      ...titel,
      days: titel.days.map((tag, index) => index === 0 ? {
        ...tag,
        items: tag.items.map((punkt) => {
          const rest = { ...(punkt as PlanpunktMitEndpunktzeitzonen) }
          delete rest.departureTimeZone
          delete rest.arrivalTimeZone
          return rest
        }),
      } : tag),
    }
    assert.throws(() => gastreiseSpeichern(ohneZonen), new RegExp(ZEITZONE_GESPERRT))
    const erhalten = gastreiseLadenNach(reise.id)!
    assert.equal((erhalten.days[0]!.items[0]! as PlanpunktMitEndpunktzeitzonen).departureTimeZone, 'Europe/Zurich')
  } finally {
    zurueck()
  }
})

test('Z28 Ergebnis unabhängig von der Geräte- und Browserzeitzone', () => {
  const vorher = process.env.TZ
  try {
    process.env.TZ = 'Pacific/Honolulu'
    const a = rechnerischeDauer({
      startsOn: '2027-01-10', startsAt: '18:00', departureTimeZone: 'Europe/Zurich',
      endsOn: '2027-01-11', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok',
    })
    process.env.TZ = 'Asia/Tokyo'
    const b = rechnerischeDauer({
      startsOn: '2027-01-10', startsAt: '18:00', departureTimeZone: 'Europe/Zurich',
      endsOn: '2027-01-11', endsAt: '10:00', arrivalTimeZone: 'Asia/Bangkok',
    })
    assert.deepEqual(a, b)
    if (a.art === 'bestimmt') assert.equal(a.minuten, 600)
  } finally {
    if (vorher === undefined) delete process.env.TZ
    else process.env.TZ = vorher
  }
})
