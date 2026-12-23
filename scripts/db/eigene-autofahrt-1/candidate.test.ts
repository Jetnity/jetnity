import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const sql = readFileSync('scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql', 'utf8')
const live = readFileSync('supabase/migrations/20260821120000_trip_items_mobility.sql', 'utf8')
const currentFn = readFileSync('supabase/migrations/20260829140000_trip_item_commercial_provenance.sql', 'utf8')

test('SQL-Kandidat bleibt ausserhalb der installierten Migrationen', () => {
  assert.match(sql, /REVIEW CANDIDATE ONLY. NOT INSTALLED/)
  assert.match(sql, /mobility_mode in \('rail', 'bus', 'ferry', 'transfer', 'car'\)/)
  assert.equal(sql.includes("in ('rail', 'bus', 'ferry', 'transfer')"), false)
  assert.match(sql, /add column if not exists departure_time_zone text/)
  assert.match(sql, /add column if not exists arrival_time_zone text/)
  assert.match(live, /in \('rail', 'bus', 'ferry', 'transfer'\)/)
  assert.doesNotMatch(live, /'car'/)
  assert.match(currentFn, /in \('rail', 'bus', 'ferry', 'transfer'\)/)
  assert.doesNotMatch(currentFn, /'car'/)
  assert.doesNotMatch(sql, /drop table|truncate |delete from public.trip_items/i)
  assert.doesNotMatch(sql, /create policy|alter role|create role/i)
  assert.match(sql, /_uid uuid := \(select auth.uid\(\)\);/)
})
