import { vorbereiteterPreisvertrag } from '../unterkunft-nutzerpreis'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { PunktZeile } from '@/lib/trips/abbildung'
import { reisedatenLesen } from '@/lib/trips/manuelle-reisedaten'
import { accountPlanSchreiben } from './account-write'

const trip = '00000000-0000-4000-8000-000000000001'
const day = '00000000-0000-4000-8000-000000000002'
const item = '00000000-0000-4000-8000-000000000003'
const version = '2026-12-05T12:00:00Z'
const original: PunktZeile = { id: item, updated_at: version, day_id: day, stage_id: 'stage-a', kind: 'transfer', title: 'TEST Fähre', note: null,
  position: 1, starts_on: '2026-12-09', starts_at: '20:00:00', ends_on: '2026-12-10', ends_at: '07:00:00',
  price_amount: 75, price_currency: 'EUR', provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
  mobility_mode: 'ferry', mobility_evidence: 'user', origin_name: 'Ancona', destination_name: 'Split', created_at: version }
const daten = { ...reisedatenLesen(), priceAmount: 80, priceCurrency: 'EUR', mobilityMode: 'ferry' as const, originName: 'Ancona', destinationName: 'Split' }
const inhalt = { kind: 'transfer' as const, title: original.title, note: null, startsOn: original.starts_on, startsAt: '21:00', endsOn: original.ends_on, endsAt: '07:00', reisedaten: daten }
const eingabe = { tripId: trip, itemId: item, expectedVersion: version, aenderung: { art: 'inhalt', dayId: day, inhalt } }
type Call = { table: string; action: string; values?: unknown; predicates: [string, string, unknown][] }
/** Boundary double: no live database; captures owner/version predicates and server acknowledgements. */
function dbMit(antworten: unknown[]) {
  const calls: Call[] = []; const queue = [...antworten]
  const db = { from(table: string) {
    const call: Call = { table, action: 'select', predicates: [] }; calls.push(call)
    const next = () => { assert.ok(queue.length > 0, 'Unexpected additional query/write'); return { data: queue.shift(), error: null } }
    const builder = {
      select() { return builder }, update(values: unknown) { call.action = 'update'; call.values = values; return builder },
      insert(values: unknown) { call.action = 'insert'; call.values = values; return builder },
      eq(key: string, value: unknown) { call.predicates.push(['eq', key, value]); return builder },
      is(key: string, value: unknown) { call.predicates.push(['is', key, value]); return builder },
      order() { return builder }, limit() { return builder }, maybeSingle: async () => next(),
      then(resolve: (v: unknown) => unknown) { return Promise.resolve(next()).then(resolve) },
    }; return builder
  } } as unknown as SupabaseClient<Database>
  return { db, calls }
}

test('Konto: gleicher Eintrag; Owner, Reise, Version und Buchungsschutz sind Schreibbedingungen', async () => {
  const { db, calls } = dbMit([original, { id: day }, { ...original, starts_at: '21:00:00', price_amount: 80, updated_at: '2026-12-05T12:00:01Z' }])
  const result = await accountPlanSchreiben(db, 'test-owner', 'bearbeiten', eingabe)
  assert.equal(result.id, item); assert.equal(result.priceAmount, 80); assert.equal(result.startsAt, '21:00')
  const write = calls.find(c => c.action === 'update')!
  for (const pair of [['id', item], ['trip_id', trip], ['user_id', 'test-owner'], ['updated_at', version], ['kind', 'transfer'], ['booking_status', 'unconfirmed']]) {
    assert.ok(write.predicates.some(p => p[0] === 'eq' && p[1] === pair[0] && p[2] === pair[1]))
  }
  for (const key of ['provider', 'external_ref', 'booking_url']) assert.ok(write.predicates.some(p => p[0] === 'is' && p[1] === key && p[2] === null))
  for (const key of ['metadata', 'stage_id', 'booking_status', 'booking_source', 'provider', 'time_zone']) assert.equal(key in (write.values as object), false)
})

test('Konto: kein Schreibversuch ohne Sitzung, bei fremdem Tag, veraltetem oder geschütztem Original', async () => {
  const leer = dbMit([]); await assert.rejects(accountPlanSchreiben(leer.db, null, 'bearbeiten', eingabe), /anmelden|melde/i); assert.equal(leer.calls.length, 0)
  for (const row of [null, { ...original, updated_at: '2026-12-05T12:00:02Z' }, { ...original, booking_status: 'booked' }, { ...original, provider: 'example' }, { ...original, external_ref: 'example' }]) {
    const t = dbMit([row]); await assert.rejects(accountPlanSchreiben(t.db, 'test-owner', 'bearbeiten', eingabe), /geändert/)
    assert.equal(t.calls.some(c => c.action !== 'select'), false)
  }
  const fremd = dbMit([original, null]); await assert.rejects(accountPlanSchreiben(fremd.db, 'test-owner', 'bearbeiten', eingabe), /Tag/)
  assert.equal(fremd.calls.some(c => c.action !== 'select'), false)
  const verloren = dbMit([original, { id: day }, null]); await assert.rejects(accountPlanSchreiben(verloren.db, 'test-owner', 'bearbeiten', eingabe), /geändert/)
  assert.equal(verloren.calls.filter(c => c.action === 'update').length, 1, 'No retry after concurrent change')
})

test('Konto: neue manuelle Daten erhalten dieselbe stabile Kennung; verlorene Antwort erzeugt keine Kopie', async () => {
  const value = { tripId: trip, dayId: day, clientRef: item, ...inhalt }
  const saved = { ...original, starts_at: '21:00:00', price_amount: 80 }
  const neu = dbMit([{ id: day, stage_id: 'stage-a' }, null, [{ position: 3 }], saved])
  const result = await accountPlanSchreiben(neu.db, 'test-owner', 'anlegen', value)
  assert.equal(result.id, item)
  const insert = neu.calls.find(c => c.action === 'insert')!.values as Record<string, unknown>
  assert.equal(insert.id, item); assert.equal(insert.stage_id, 'stage-a'); assert.equal(insert.position, 4)
  assert.equal(insert.mobility_evidence, 'user'); assert.equal(insert.destination_name, 'Split'); assert.equal(insert.price_amount, 80)
  const wieder = dbMit([{ id: day, stage_id: 'stage-a' }, saved])
  assert.equal((await accountPlanSchreiben(wieder.db, 'test-owner', 'anlegen', value)).id, item)
  assert.equal(wieder.calls.some(c => c.action !== 'select'), false)
  const konflikt = dbMit([{ id: day, stage_id: 'stage-a' }, { ...saved, price_amount: 81 }])
  await assert.rejects(accountPlanSchreiben(konflikt.db, 'test-owner', 'anlegen', value), /geändert/)
})

test('Unterkunftspreis: vorbereiteter Kontoadapter verlangt Eigentümer, Original, Version und passende Rücklesung', async () => {
  const preis = { version: 1, scope: 'stay_total', source: 'user', amountMinor: 30_000, currency: 'CHF' } as const
  const row = { ...original, kind: 'stay', user_id: 'test-owner', trip_id: trip, price_amount: null, price_currency: null }
  const request = { ...eingabe, aenderung: { art: 'inhalt', dayId: day, inhalt: {
    kind: 'stay', title: row.title, note: null, startsAt: null, endsAt: null, userStayPrice: preis,
  } } }
  const off = dbMit([])
  await assert.rejects(accountPlanSchreiben(off.db, 'test-owner', 'bearbeiten', request), /Unterkunftspreis/)
  assert.equal(off.calls.length, 0)
  for (const delta of [{ user_id: 'fremd' }, { trip_id: day }, { id: day }, { updated_at: '2026-12-05T12:00:05Z' },
    { provider: 'TEST' }, { external_ref: 'TEST' }, { booking_url: 'https://example.invalid' }, { booking_status: 'booked' },
    { booking_source: 'user' }, { price_amount: 0 }, { price_currency: 'CHF' }]) {
    const t = dbMit([{ ...row, ...delta }])
    await assert.rejects(accountPlanSchreiben(t.db, 'test-owner', 'bearbeiten', request, vorbereiteterPreisvertrag))
    assert.equal(t.calls.filter(c => c.action === 'update').length, 0)
  }
  const fresh = { ...row, updated_at: '2026-12-05T12:00:01Z', user_stay_price: preis }
  const t = dbMit([row, { id: day }, fresh])
  const result = await accountPlanSchreiben(t.db, 'test-owner', 'bearbeiten', request, vorbereiteterPreisvertrag)
  assert.deepEqual(result.userStayPrice, preis)
  const writes = t.calls.filter(c => c.action === 'update')
  assert.equal(writes.length, 1)
  assert.deepEqual((writes[0]!.values as Record<string, unknown>).user_stay_price, preis)
  assert.equal('price_amount' in (writes[0]!.values as object), false)
  for (const key of ['user_id', 'trip_id', 'id', 'updated_at', 'kind', 'booking_status', 'price_amount', 'price_currency',
    'provider', 'external_ref', 'booking_url', 'booking_source', 'booking_confirmed_at']) {
    assert.ok(writes[0]!.predicates.some(([, feld]) => feld === key))
  }
  for (const delta of [{ user_stay_price: null }, { id: day }, { user_id: 'fremd' }, { trip_id: day }, { user_stay_price: { ...preis, amountMinor: 1 } }]) {
    const lost = dbMit([row, { id: day }, { ...fresh, ...delta }])
    await assert.rejects(accountPlanSchreiben(lost.db, 'test-owner', 'bearbeiten', request, vorbereiteterPreisvertrag), /bestätigt/)
    assert.equal(lost.calls.filter(c => c.action === 'update').length, 1)
  }
})
