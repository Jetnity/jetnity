import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

const CANDIDATE = 'scripts/db/preiszeitpunkt-herkunft-1/price-origin-time.CANDIDATE.sql'
const CAR = 'scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql'
const ZONEN = 'scripts/db/endpunkt-zeitzonen-1/endpoint-timezones.CANDIDATE.sql'
const FLUG = 'scripts/db/flugnummer-segment-1/flight-number.CANDIDATE.sql'

function postgresBin(): string {
  for (const major of ['17', '16'] as const) {
    const bin = `/usr/lib/postgresql/${major}/bin`
    if (existsSync(join(bin, 'initdb')) && existsSync(join(bin, 'pg_ctl')) && existsSync(join(bin, 'psql'))) return bin
  }
  throw new Error('PostgreSQL 16 or 17 is required for the native price-origin proof')
}

test('SQL-Kandidat bleibt ausserhalb der installierten Migrationen', () => {
  const sql = readFileSync(CANDIDATE, 'utf8')
  const live = readFileSync('supabase/migrations/20260817120000_reiseschema.sql', 'utf8')
  assert.match(sql, /REVIEW CANDIDATE ONLY. NOT INSTALLED/)
  assert.equal(CANDIDATE.startsWith('supabase/migrations/'), false)
  assert.doesNotMatch(live, /price_origin|price_as_of/)
  assert.match(sql, /price_origin/)
  assert.match(sql, /price_as_of/)
  assert.doesNotMatch(sql, /drop table|truncate |delete from public.trip_items/i)
  assert.doesNotMatch(sql, /create policy|alter role|create role/i)
  assert.doesNotMatch(sql, /create or replace function public.reise_anlegen/)
  assert.doesNotMatch(readFileSync(CAR, 'utf8'), /price_origin/)
  assert.doesNotMatch(readFileSync(ZONEN, 'utf8'), /price_origin/)
  assert.doesNotMatch(readFileSync(FLUG, 'utf8'), /price_origin/)
})

type Cluster = { ok: (sql: string) => string; fail: (sql: string, code: string) => string; stop: () => void }

function cluster(): Cluster {
  const PG = postgresBin()
  const root = mkdtempSync(join(tmpdir(), 'jetnity-preiszeitpunkt-'))
  const data = join(root, 'data')
  const socket = join(root, 'socket')
  mkdirSync(socket)
  const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, LANG: 'C', LC_ALL: 'C', NODE_ENV: 'test' }
  let started = false
  const stop = () => {
    try { if (started) execFileSync(join(PG, 'pg_ctl'), ['-D', data, '-m', 'immediate', 'stop'], { env, stdio: 'ignore' }) }
    finally { rmSync(root, { recursive: true, force: true }) }
  }
  try {
    execFileSync(join(PG, 'initdb'), ['-D', data, '--username=fixture', '--auth-local=trust', '--encoding=UTF8', '--no-locale'], { env, stdio: 'pipe' })
    execFileSync(join(PG, 'pg_ctl'), ['-D', data, '-l', join(root, 'log'), '-w', 'start', '-o',
      `-c listen_addresses= -c unix_socket_directories=${socket} -c shared_buffers=16MB`], { env, stdio: 'pipe' })
    started = true
  } catch (error) { stop(); throw error }
  const run = (sql: string) => spawnSync(join(PG, 'psql'), ['-X', '--no-psqlrc', '-Atq', '-h', socket, '-U', 'fixture', '-d', 'postgres',
    '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'], { env, input: sql, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  return {
    ok(sql) {
      const result = run(sql)
      assert.equal(result.status, 0, result.stderr)
      return result.stdout.trim()
    },
    fail(sql, code) {
      const result = run(sql)
      assert.notEqual(result.status, 0, result.stdout)
      assert.ok(result.stderr.includes(code), result.stderr)
      return result.stderr
    },
    stop,
  }
}

describe('nativer SQL-Vertrag Preiszeitpunkt', () => {
  let db: Cluster
  before(() => {
    db = cluster()
    db.ok(`
      create table public.trip_items (
        id uuid primary key default gen_random_uuid(),
        price_amount numeric(12,2),
        price_currency text,
        provider text
      );
    `)
    db.ok(readFileSync(CANDIDATE, 'utf8'))
  }, { timeout: 60_000 })
  after(() => db.stop())

  test('gültiger Nutzerpreis mit Datum und ohne Preisstand', () => {
    db.ok(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-12-23')`)
    db.ok(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', null)`)
    db.ok(`insert into public.trip_items(price_amount, price_currency, provider) values (300, 'CHF', 'legacy')`)
    assert.equal(db.ok(`select count(*) from public.trip_items where price_origin is null and provider = 'legacy'`), '1')
  })

  test('Anbieterquelle, ungültiges Datum und Nachweis ohne Betrag scheitern', () => {
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin) values (75, 'EUR', 'persisted_snapshot')`, 'trip_items_price_origin_werte')
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '23.12.2026')`, 'trip_items_price_as_of_format')
    db.fail(`insert into public.trip_items(price_origin, price_as_of) values ('user_intake', '2026-12-23')`, 'trip_items_price_nachweis_braucht_betrag')
  })

  test('Zeitpunkt mit Zone bleibt Zeitpunkt, Datum bleibt Datum', () => {
    db.ok(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (10, 'CHF', 'manual', '2026-12-20T09:15:00Z')`)
    assert.equal(db.ok(`select price_as_of from public.trip_items where price_origin = 'manual'`), '2026-12-20T09:15:00Z')
    assert.equal(db.ok(`select price_as_of from public.trip_items where price_as_of = '2026-12-23'`), '2026-12-23')
  })

  test('Kalender, Uhrzeit und Offset folgen dem TypeScript-Vertrag', () => {
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-13-01')`, 'trip_items_price_as_of_format')
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-12-32')`, 'trip_items_price_as_of_format')
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-02-31')`, 'trip_items_price_as_of_format')
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-02-29')`, 'trip_items_price_as_of_format')
    db.ok(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2024-02-29')`)
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-04-31')`, 'trip_items_price_as_of_format')
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-12-20T24:00:00Z')`, 'trip_items_price_as_of_format')
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-12-20T09:60:00Z')`, 'trip_items_price_as_of_format')
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-12-20T09:15:60Z')`, 'trip_items_price_as_of_format')
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-12-20T09:15:00+15:00')`, 'trip_items_price_as_of_format')
    db.fail(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (75, 'EUR', 'user_intake', '2026-12-20T09:15:00+00:60')`, 'trip_items_price_as_of_format')
    db.ok(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (11, 'CHF', 'manual', '2026-12-20T09:15:00+02:00')`)
    db.ok(`insert into public.trip_items(price_amount, price_currency, price_origin, price_as_of) values (12, 'CHF', 'manual', null)`)
    assert.equal(db.ok(`select price_as_of from public.trip_items where price_amount = 11`), '2026-12-20T09:15:00+02:00')
    assert.equal(db.ok(`select count(*) from public.trip_items where price_amount = 12 and price_as_of is null`), '1')
    assert.doesNotMatch(readFileSync(CANDIDATE, 'utf8'), /create (or replace )?function/i)
  })
})
