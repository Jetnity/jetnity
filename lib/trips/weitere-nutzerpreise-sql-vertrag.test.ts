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
        constraint trip_items_preis_vollstaendig check ((price_amount is null) = (price_currency is null)),
        constraint trip_items_price_bereich check (price_amount is null or price_amount >= 0)
      );
    `)
    db.ok(readFileSync(CANDIDATE, 'utf8'))
    db.ok(`
      create trigger trip_items_flug_handelsfelder_schuetzen
        before insert or update of price_amount, price_currency, provider, external_ref, booking_url, kind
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
})
