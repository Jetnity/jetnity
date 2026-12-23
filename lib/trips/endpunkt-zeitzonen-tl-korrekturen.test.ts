import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { PunktZeile } from '@/lib/trips/abbildung'
import { planpunktAus } from '@/lib/trips/abbildung'
import { reisedatenLesen } from '@/lib/trips/manuelle-reisedaten'
import { accountPlanSchreiben } from '@/lib/trips/trip-plan-integrated/account-write'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import {
  ZEITZONE_GESPERRT,
  type PlanpunktMitEndpunktzeitzonen,
} from '@/lib/trips/endpunkt-zeitzonen'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import type { Trip } from '@/types/trips'

const trip = '00000000-0000-4000-8000-000000000001'
const day = '00000000-0000-4000-8000-000000000002'
const item = '00000000-0000-4000-8000-0000000000c4'
const version = '2026-12-23T12:00:00Z'
const daten = { ...reisedatenLesen(), mobilityMode: 'rail' as const, originName: 'Zürich', destinationName: 'Bangkok' }

type Call = { action: string; values?: unknown }

function originalZeile(zonen?: { departure_time_zone?: string | null; arrival_time_zone?: string | null }): PunktZeile {
  return {
    id: item, updated_at: version, day_id: day, stage_id: 'stage-a', kind: 'transfer',
    title: 'TEST Zeitzone', note: null, position: 1, starts_on: '2027-01-10', starts_at: '18:00:00',
    ends_on: '2027-01-11', ends_at: '10:00:00', price_amount: null, price_currency: null, provider: null,
    external_ref: null, booking_url: null, booking_status: 'unconfirmed', mobility_mode: 'rail',
    mobility_evidence: 'user', origin_name: 'Zürich', destination_name: 'Bangkok', created_at: version,
    ...zonen,
  }
}

function dbMit(antworten: unknown[]) {
  const calls: Call[] = []
  const queue = [...antworten]
  const db = {
    from() {
      const call: Call = { action: 'select' }
      calls.push(call)
      const next = () => ({ data: queue.shift() ?? null, error: null })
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

function inhalt(extra: Record<string, unknown> = {}) {
  return {
    kind: 'transfer' as const, title: 'TEST Zeitzone', note: null, startsOn: '2027-01-10', startsAt: '18:00',
    endsOn: '2027-01-11', endsAt: '10:00', reisedaten: daten, ...extra,
  }
}

function bearbeiten(extra: Record<string, unknown> = {}, expectedVersion = version) {
  return {
    tripId: trip, itemId: item, expectedVersion,
    aenderung: { art: 'inhalt' as const, dayId: day, inhalt: inhalt(extra) },
  }
}

function hatZeitzonenspalten(values: unknown): boolean {
  if (!values || typeof values !== 'object') return false
  return 'departure_time_zone' in values || 'arrival_time_zone' in values
}

function schreibaufrufe(calls: Call[]): Call[] {
  return calls.filter((call) => call.action === 'update' || call.action === 'insert')
}

test('B01 ohne Vertrag: undefined, null, leer, einseitig und beidseitig schreiben keine Zeitzonenspalten', async () => {
  const faelle: Array<Record<string, unknown>> = [
    {},
    { departureTimeZone: undefined, arrivalTimeZone: undefined },
    { departureTimeZone: null, arrivalTimeZone: null },
    { departureTimeZone: '', arrivalTimeZone: '' },
    { departureTimeZone: null },
    { arrivalTimeZone: '' },
    { departureTimeZone: 'Europe/Zurich' },
    { arrivalTimeZone: 'Asia/Bangkok' },
    { departureTimeZone: 'Europe/Zurich', arrivalTimeZone: 'Asia/Bangkok' },
  ]
  for (const extra of faelle) {
    const row = originalZeile()
    const { db, calls } = dbMit([row, { id: day }, { ...row, starts_at: '18:00:00', updated_at: '2026-12-23T12:00:01Z' }])
    const fehlend = extra.departureTimeZone === undefined && extra.arrivalTimeZone === undefined
    if (!fehlend) {
      await assert.rejects(() => accountPlanSchreiben(db, 'test-owner', 'bearbeiten', bearbeiten(extra)), new RegExp(ZEITZONE_GESPERRT))
      assert.equal(schreibaufrufe(calls).length, 0, JSON.stringify(extra))
      continue
    }
    const ergebnis = await accountPlanSchreiben(db, 'test-owner', 'bearbeiten', bearbeiten(extra))
    const writes = schreibaufrufe(calls)
    assert.equal(writes.length, 1, JSON.stringify(extra))
    assert.equal(hatZeitzonenspalten(writes[0]?.values), false, JSON.stringify(writes[0]?.values))
    assert.equal((ergebnis as PlanpunktMitEndpunktzeitzonen).departureTimeZone ?? null, null)
    assert.equal((ergebnis as PlanpunktMitEndpunktzeitzonen).arrivalTimeZone ?? null, null)
  }
})

test('B01 ohne Vertrag: Anlegen mit null oder leer übergibt keine neuen Spalten', async () => {
  {
    const created = originalZeile()
    const { db, calls } = dbMit([
      { id: day, stage_id: 'stage-a' },
      null,
      [{ position: 1 }],
      created,
    ])
    await accountPlanSchreiben(db, 'test-owner', 'anlegen', {
      tripId: trip, dayId: day, clientRef: item, ...inhalt(),
    })
    const writes = schreibaufrufe(calls)
    assert.equal(writes.length, 1)
    assert.equal(writes[0]?.action, 'insert')
    assert.equal(hatZeitzonenspalten(writes[0]?.values), false, JSON.stringify(writes[0]?.values))
  }
  for (const extra of [{ departureTimeZone: null, arrivalTimeZone: null }, { departureTimeZone: '', arrivalTimeZone: '' }, { departureTimeZone: 'Europe/Zurich' }, { departureTimeZone: 'Europe/Zurich', arrivalTimeZone: 'Asia/Bangkok' }]) {
    const { db, calls } = dbMit([{ id: day, stage_id: 'stage-a' }])
    await assert.rejects(() => accountPlanSchreiben(db, 'test-owner', 'anlegen', {
      tripId: trip, dayId: day, clientRef: item, ...inhalt(extra),
    }), new RegExp(ZEITZONE_GESPERRT))
    assert.equal(schreibaufrufe(calls).length, 0, JSON.stringify(extra))
  }
})

test('B01 Gast und Konto bleiben ohne Vertrag konsistent gesperrt', () => {
  const reise = aufenthaltFixture() as Trip
  const original = reise.days[0]!.items[0]!
  for (const extra of [
    { departureTimeZone: null, arrivalTimeZone: null },
    { departureTimeZone: '', arrivalTimeZone: '' },
    { departureTimeZone: 'Europe/Zurich' },
    { departureTimeZone: 'Europe/Zurich', arrivalTimeZone: 'Asia/Bangkok' },
  ]) {
    assert.throws(() => punktAendern(reise, original, {
      art: 'inhalt', dayId: original.dayId,
      inhalt: inhalt({ title: original.title, note: original.note, ...extra }),
    }), new RegExp(ZEITZONE_GESPERRT))
  }
  const ohneFelder = punktAendern(reise, original, {
    art: 'inhalt', dayId: original.dayId,
    inhalt: inhalt({ title: original.title, note: original.note }),
  })
  const punkt = ohneFelder.days[0]!.items[0]! as PlanpunktMitEndpunktzeitzonen
  assert.equal(punkt.departureTimeZone ?? null, null)
  assert.equal(punkt.arrivalTimeZone ?? null, null)
})

test('B03 Konto erhält gespeicherte Originalzonen ohne Vertrag', async () => {
  const bestand = [
    { departure_time_zone: 'Europe/Zurich', arrival_time_zone: null },
    { departure_time_zone: null, arrival_time_zone: 'Asia/Bangkok' },
    { departure_time_zone: 'Europe/Zurich', arrival_time_zone: 'Asia/Bangkok' },
  ]
  const aenderungen: Array<Record<string, unknown>> = [
    {},
    { departureTimeZone: null, arrivalTimeZone: null },
    { departureTimeZone: '', arrivalTimeZone: '' },
    { departureTimeZone: 'America/New_York', arrivalTimeZone: 'America/Los_Angeles' },
  ]
  for (const zonen of bestand) {
    for (const extra of aenderungen) {
      const row = originalZeile(zonen)
      const { db, calls } = dbMit([row, { id: day }, { ...row, updated_at: '2026-12-23T12:00:01Z' }])
      const fehlend = !('departureTimeZone' in extra) && !('arrivalTimeZone' in extra)
      if (!fehlend) {
        await assert.rejects(() => accountPlanSchreiben(db, 'test-owner', 'bearbeiten', bearbeiten(extra)), new RegExp(ZEITZONE_GESPERRT))
        assert.equal(schreibaufrufe(calls).length, 0)
        const gelesen = planpunktAus(row) as PlanpunktMitEndpunktzeitzonen
        assert.equal(gelesen.departureTimeZone, zonen.departure_time_zone)
        assert.equal(gelesen.arrivalTimeZone, zonen.arrival_time_zone)
        continue
      }
      const ergebnis = await accountPlanSchreiben(db, 'test-owner', 'bearbeiten', bearbeiten(extra)) as PlanpunktMitEndpunktzeitzonen
      const writes = schreibaufrufe(calls)
      assert.equal(writes.length, 1)
      assert.equal(hatZeitzonenspalten(writes[0]?.values), false, JSON.stringify(writes[0]?.values))
      assert.equal(ergebnis.departureTimeZone, zonen.departure_time_zone)
      assert.equal(ergebnis.arrivalTimeZone, zonen.arrival_time_zone)
    }
  }
})

test('B03 reine Tageszuordnung, Retry und Revisionskonflikt ändern keine Originalzonen', async () => {
  const row = originalZeile({ departure_time_zone: 'Europe/Zurich', arrival_time_zone: 'Asia/Bangkok' })
  const tag = dbMit([row, { id: day }, { ...row, day_id: null, updated_at: '2026-12-23T12:00:01Z' }])
  const verschoben = await accountPlanSchreiben(tag.db, 'test-owner', 'bearbeiten', {
    tripId: trip, itemId: item, expectedVersion: version,
    aenderung: { art: 'platzierung', dayId: null },
  }) as PlanpunktMitEndpunktzeitzonen
  assert.equal(schreibaufrufe(tag.calls).length, 1)
  assert.equal(hatZeitzonenspalten(schreibaufrufe(tag.calls)[0]?.values), false)
  assert.equal(verschoben.departureTimeZone, 'Europe/Zurich')
  assert.equal(verschoben.arrivalTimeZone, 'Asia/Bangkok')

  const retry = dbMit([
    { id: day, stage_id: 'stage-a' },
    row,
  ])
  const wiederholt = await accountPlanSchreiben(retry.db, 'test-owner', 'anlegen', {
    tripId: trip, dayId: day, clientRef: item, ...inhalt(),
  }) as PlanpunktMitEndpunktzeitzonen
  assert.equal(schreibaufrufe(retry.calls).length, 0)
  assert.equal(wiederholt.departureTimeZone, 'Europe/Zurich')
  assert.equal(wiederholt.arrivalTimeZone, 'Asia/Bangkok')

  const konflikt = dbMit([{ ...row, updated_at: '2026-12-23T13:00:00Z' }])
  await assert.rejects(() => accountPlanSchreiben(konflikt.db, 'test-owner', 'bearbeiten', bearbeiten()), /geändert/)
  assert.equal(schreibaufrufe(konflikt.calls).length, 0)
  const gelesen = planpunktAus(row) as PlanpunktMitEndpunktzeitzonen
  assert.equal(gelesen.departureTimeZone, 'Europe/Zurich')
  assert.equal(gelesen.arrivalTimeZone, 'Asia/Bangkok')
})
