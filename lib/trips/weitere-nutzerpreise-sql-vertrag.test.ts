import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

const CANDIDATE = 'scripts/db/weitere-nutzerpreise-1/flight-activity-user-price.CANDIDATE.sql'
const PREISZEIT = 'scripts/db/preiszeitpunkt-herkunft-1/price-origin-time.CANDIDATE.sql'

function postgresBin(): string {
  for (const major of ['17', '16'] as const) {
    const bin = `/usr/lib/postgresql/${major}/bin`
    if (existsSync(join(bin, 'initdb')) && existsSync(join(bin, 'pg_ctl')) && existsSync(join(bin, 'psql'))) return bin
  }
  throw new Error('PostgreSQL 16 or 17 is required for the native further-user-price proof')
}

test('SQL-Kandidat bleibt ausserhalb der installierten Migrationen', () => {
  const sql = readFileSync(CANDIDATE, 'utf8')
  assert.match(sql, /REVIEW CANDIDATE ONLY. NOT INSTALLED/)
  assert.equal(CANDIDATE.startsWith('supabase/migrations/'), false)
  assert.doesNotMatch(sql, /drop table|truncate |delete from public.trip_items/i)
  assert.doesNotMatch(sql, /create policy|alter role|create role/i)
  assert.doesNotMatch(sql, /create or replace function public.reise_anlegen/)
  assert.doesNotMatch(readFileSync(PREISZEIT, 'utf8'), /trip_items_flug_handelsfelder_schuetzen/)
})

type Cluster = { ok: (sql: string) => string; fail: (sql: string, code: string) => string; stop: () => void }

function cluster(): Cluster {
  const PG = postgresBin()
  const root = mkdtempSync(join(tmpdir(), 'jetnity-weitere-preise-'))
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

describe('nativer SQL-Vertrag weitere Nutzerpreise', () => {
  let db: Cluster
  before(() => {
    db = cluster()
    db.ok(`
      create role authenticated;
      create role anon;
      grant authenticated to fixture;
      create table public.trip_items (
        id serial primary key,
        kind text not null,
        price_amount numeric(12,2),
        price_currency text,
        provider text,
        external_ref text,
        booking_url text,
        booking_status text not null default 'unconfirmed',
        booking_source text,
        booking_confirmed_at timestamptz,
        price_origin text,
        price_as_of text,
        constraint trip_items_preis_vollstaendig check ((price_amount is null) = (price_currency is null)),
        constraint trip_items_price_bereich check (price_amount is null or price_amount >= 0)
      );
    `)
    db.ok(readFileSync(CANDIDATE, 'utf8'))
    db.ok(`
      create trigger trip_items_flug_handelsfelder_schuetzen
        before insert or update of price_amount, price_currency, provider, external_ref, booking_url, kind, booking_status, booking_source, booking_confirmed_at
        on public.trip_items
        for each row
        execute function public.trip_items_flug_handelsfelder_schuetzen();
      grant select, insert, update on public.trip_items to authenticated;
      grant usage, select on sequence public.trip_items_id_seq to authenticated;
    `)
  })
  after(() => db.stop())

  test('manual flight and activity prices persist for authenticated', () => {
    db.ok(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency) values ('flight', 640, 'CHF')`)
    db.ok(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency) values ('activity', 0, 'EUR')`)
    assert.equal(db.ok(`select price_amount from public.trip_items where kind = 'flight'`), '640.00')
    assert.equal(db.ok(`select price_amount from public.trip_items where kind = 'activity'`), '0.00')
  })

  test('provider fields stay stripped and provider flights keep stored prices', () => {
    db.ok(`insert into public.trip_items(kind, price_amount, price_currency, provider, external_ref) values ('flight', 600, 'CHF', 'fixture', 'flt-1')`)
    db.ok(`set role authenticated; update public.trip_items set price_amount = 1, price_currency = 'EUR', provider = 'other' where external_ref = 'flt-1'`)
    assert.equal(db.ok(`select price_amount || price_currency || provider from public.trip_items where external_ref = 'flt-1'`), '600.00CHFfixture')
    db.ok(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency, provider) values ('activity', 12, 'CHF', 'viator')`)
    assert.equal(db.ok(`select provider is null from public.trip_items where kind = 'activity' and price_amount = 12`), 't')
  })

  test('stay and note prices stay fail-closed; transfer prices stay writable', () => {
    db.ok(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency) values ('stay', 300, 'CHF')`)
    db.ok(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency) values ('note', 5, 'CHF')`)
    db.ok(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency) values ('transfer', 75, 'EUR')`)
    assert.equal(db.ok(`select price_amount is null from public.trip_items where kind = 'stay'`), 't')
    assert.equal(db.ok(`select price_amount is null from public.trip_items where kind = 'note'`), 't')
    assert.equal(db.ok(`select price_amount from public.trip_items where kind = 'transfer'`), '75.00')
    db.fail(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency) values ('activity', -1, 'CHF')`, 'trip_items_price_bereich')
  })

  test('booked flights and commercially marked activities keep stored prices', () => {
    db.ok(`insert into public.trip_items(kind, price_amount, price_currency, booking_status, booking_source, booking_confirmed_at) values ('flight', 410, 'CHF', 'booked', 'user', '2026-12-01T10:00:00Z')`)
    db.ok(`set role authenticated; update public.trip_items set price_amount = 1, price_currency = 'EUR' where kind = 'flight' and booking_status = 'booked'`)
    assert.equal(db.ok(`select price_amount || price_currency || booking_status from public.trip_items where kind = 'flight' and booking_status = 'booked'`), '410.00CHFbooked')
    db.ok(`insert into public.trip_items(kind, price_amount, price_currency, booking_status, booking_source, booking_confirmed_at) values ('activity', 22, 'EUR', 'unconfirmed', 'user', null)`)
    db.ok(`set role authenticated; update public.trip_items set price_amount = 3, price_currency = 'CHF' where kind = 'activity' and booking_source = 'user'`)
    assert.equal(db.ok(`select price_amount || price_currency from public.trip_items where kind = 'activity' and booking_source = 'user'`), '22.00EUR')
  })

  test('kind changes stay fail-closed and rental prices stay writable', () => {
    const noteId = db.ok(`insert into public.trip_items(kind, price_amount, price_currency) values ('note', null, null) returning id`)
    db.ok(`set role authenticated; update public.trip_items set kind = 'flight', price_amount = 9, price_currency = 'CHF' where id = ${noteId}`)
    assert.equal(db.ok(`select price_amount is null and price_currency is null from public.trip_items where id = ${noteId}`), 't')
    db.ok(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency) values ('rental_car', 80, 'CHF')`)
    assert.equal(db.ok(`select price_amount from public.trip_items where kind = 'rental_car'`), '80.00')
  })

  test('price origin columns stay compatible with the #1364 candidate', () => {
    db.ok(readFileSync(PREISZEIT, 'utf8'))
    db.ok(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency, price_origin, price_as_of) values ('flight', 50, 'CHF', 'manual', '2026-12-23')`)
    db.ok(`set role authenticated; update public.trip_items set price_amount = 55, price_currency = 'CHF', price_origin = null, price_as_of = null where kind = 'flight' and price_amount = 50`)
    assert.equal(db.ok(`select price_amount || coalesce(price_origin, '') || coalesce(price_as_of, '') from public.trip_items where kind = 'flight' and price_amount = 55`), '55.00')
  })

  test('price evidence binding stays compatible with the #1364 candidate', () => {
    db.ok(readFileSync(PREISZEIT, 'utf8'))
    db.ok(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency, price_origin, price_as_of) values ('activity', 18, 'CHF', 'user_intake', '2026-12-20')`)
    db.ok(`set role authenticated; update public.trip_items set price_amount = 18, price_currency = 'CHF' where kind = 'activity' and price_amount = 18`)
    assert.equal(db.ok(`select price_origin || '|' || price_as_of from public.trip_items where kind = 'activity' and price_amount = 18`), 'user_intake|2026-12-20')
    db.ok(`set role authenticated; update public.trip_items set price_amount = 21, price_currency = 'EUR', price_origin = null, price_as_of = null where kind = 'activity' and price_amount = 18`)
    assert.equal(db.ok(`select price_amount || price_currency || coalesce(price_origin, '') || coalesce(price_as_of, '') from public.trip_items where kind = 'activity' and price_amount = 21`), '21.00EUR')
    db.fail(`set role authenticated; update public.trip_items set price_amount = null, price_currency = null, price_origin = 'manual' where kind = 'activity' and price_amount = 21`, 'trip_items_price_nachweis_braucht_betrag')
    db.fail(`set role authenticated; insert into public.trip_items(kind, price_amount, price_currency, price_origin) values ('flight', 9, 'CHF', 'persisted_snapshot')`, 'trip_items_price_origin_werte')
  })
})
