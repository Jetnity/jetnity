import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

const PREDECESSOR = 'supabase/migrations/20260829140000_trip_item_commercial_provenance.sql'
const CANDIDATE = 'scripts/db/endpunkt-zeitzonen-1/endpoint-timezones.CANDIDATE.sql'
const CAR_CANDIDATE = 'scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql'
const OWNER = 'a0000000-0000-4000-8000-0000000000a1'

function funktionAus(sql: string): string {
  const start = sql.indexOf('create or replace function public.reise_anlegen(_reise jsonb)')
  assert.ok(start >= 0, 'reise_anlegen fehlt')
  const end = sql.indexOf('\n$$;', start)
  assert.ok(end > start, 'reise_anlegen ist unvollständig')
  return sql.slice(start, end + 4)
}

function postgresBin(): { bin: string; major: '16' | '17' } {
  // Core CI has PostgreSQL 16. This workspace and the hosted PG17 jobs have 17.
  // Selector, ci.yml and package.json stay pinned; the native proof uses the
  // engine that is actually installed and fails closed if neither exists.
  for (const major of ['17', '16'] as const) {
    const bin = `/usr/lib/postgresql/${major}/bin`
    if (existsSync(join(bin, 'initdb')) && existsSync(join(bin, 'pg_ctl')) && existsSync(join(bin, 'psql'))) {
      return { bin, major }
    }
  }
  throw new Error('PostgreSQL 16 or 17 is required for the native Z27 proof')
}

test('Z27 SQL-Kandidat bleibt ausserhalb der installierten Migrationen', () => {
  const sql = readFileSync(CANDIDATE, 'utf8')
  const live = readFileSync('supabase/migrations/20260817120000_reiseschema.sql', 'utf8')
  assert.match(sql, /REVIEW CANDIDATE ONLY. NOT INSTALLED/)
  assert.equal(CANDIDATE.startsWith('supabase/migrations/'), false)
  assert.match(live, /time_zone text/)
  assert.doesNotMatch(live, /departure_time_zone/)
  assert.match(sql, /departure_time_zone/)
  assert.match(sql, /arrival_time_zone/)
  assert.doesNotMatch(sql, /drop table|truncate |delete from public.trip_items/i)
  assert.doesNotMatch(sql, /create policy|alter role|create role/i)
  assert.match(sql, /security invoker/)
  assert.match(funktionAus(sql), /departure_time_zone/)
})

type Cluster = {
  ok: (sql: string, role?: string, uid?: string) => string
  fail: (sql: string, code: string, role?: string, uid?: string) => string
  stop: () => void
}

function cluster(): Cluster {
  const { bin: PG } = postgresBin()
  const root = mkdtempSync(join(tmpdir(), 'jetnity-endpunkt-zeitzonen-'))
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
  const run = (sql: string, role?: string, uid?: string) => {
    const prelude = [
      uid ? `select set_config('request.jwt.claim.sub', '${uid}', false);` : `select set_config('request.jwt.claim.sub', '', false);`,
      role ? `set role ${role};` : '',
    ].join('\n')
    return spawnSync(join(PG, 'psql'), ['-X', '--no-psqlrc', '-Atq', '-h', socket, '-U', 'fixture', '-d', 'postgres',
      '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'], {
      env, input: `${prelude}\n${sql}`, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    })
  }
  return {
    ok(sql, role, uid) {
      const result = run(sql, role, uid)
      assert.equal(result.status, 0, result.stderr)
      return result.stdout.trim().split('\n').filter(Boolean).at(-1) ?? ''
    },
    fail(sql, code, role, uid) {
      const result = run(sql, role, uid)
      assert.notEqual(result.status, 0, result.stdout)
      assert.ok(result.stderr.includes(code), result.stderr)
      return result.stderr
    },
    stop,
  }
}

const BOOTSTRAP = `
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
create function public.liste_ohne_doppelte(werte text[]) returns boolean language sql immutable as $$
  select werte is null or cardinality(werte) = cardinality(array(select distinct unnest(werte)))
$$;
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  client_ref text not null,
  title text not null,
  origin text,
  origin_place_id text,
  start_date date,
  end_date date,
  travellers smallint not null default 1,
  currency text not null default 'CHF',
  budget_amount numeric,
  status text not null default 'draft',
  pace text not null default 'balanced',
  interests text[] not null default '{}',
  travel_wish text,
  day_stage_assignment_mode text,
  unique (user_id, client_ref),
  unique (id, user_id)
);
create table public.trip_stages (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null,
  user_id uuid not null,
  position smallint not null default 1,
  name text not null,
  country_code text,
  arrival_date date,
  departure_date date,
  latitude double precision,
  longitude double precision,
  place_id text,
  created_at timestamptz not null default now(),
  unique (id, trip_id)
);
create table public.trip_days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null,
  user_id uuid not null,
  day_index smallint not null,
  day_date date,
  title text,
  stage_id uuid
);
create table public.trip_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null,
  user_id uuid not null,
  day_id uuid,
  stage_id uuid,
  kind text not null,
  title text not null,
  note text,
  position smallint not null default 1,
  starts_on date,
  starts_at time,
  ends_on date,
  ends_at time,
  time_zone text,
  price_amount numeric,
  price_currency text,
  provider text,
  external_ref text,
  booking_url text,
  booking_status text not null default 'unconfirmed',
  booking_source text,
  booking_confirmed_at timestamptz,
  mobility_mode text,
  origin_place_id text,
  destination_place_id text,
  origin_name text,
  destination_name text,
  connection_ref text,
  mobility_changes smallint,
  mobility_evidence text,
  rental_supplier text,
  vehicle_class text,
  transmission text,
  rental_evidence text,
  metadata jsonb not null default '{}'::jsonb,
  constraint trip_items_reihenfolge check (
    ends_on is null
    or ends_on > starts_on
    or (ends_on = starts_on and (ends_at is null or starts_at is null or ends_at >= starts_at))
  )
);
create function public.flug_route_itinerary_metadata(_kind text, _itinerary jsonb)
returns jsonb language sql immutable as $$ select '{}'::jsonb $$;
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on public.trips, public.trip_stages, public.trip_days, public.trip_items to authenticated;
insert into auth.users(id) values ('${OWNER}');
`

function reiseJson(clientRef: string, items: unknown[]) {
  return JSON.stringify({
    client_ref: clientRef,
    title: 'TEST Zeitzonen',
    origin: 'Zürich',
    start_date: '2027-01-10',
    end_date: '2027-01-11',
    travellers: 1,
    currency: 'CHF',
    stages: [{ position: 1, name: 'Bangkok', country_code: 'TH', arrival_date: '2027-01-11', departure_date: '2027-01-11' }],
    days: [{ day_index: 1, day_date: '2027-01-10', stage_position: 1, items }],
    ungeplante: [],
  })
}

describe('Z27 nativer SQL-Vertrag', () => {
  let db: Cluster

  before(() => {
    db = cluster()
    db.ok(BOOTSTRAP)
    db.ok(funktionAus(readFileSync(PREDECESSOR, 'utf8')))
    db.ok('revoke all on function public.reise_anlegen(jsonb) from public, anon; grant execute on function public.reise_anlegen(jsonb) to authenticated;')
  }, { timeout: 60_000 })

  after(() => { db?.stop() })

  test('Z27 nativ: Vorgänger verwirft Endpunktzonen, Kandidat erhält sie und schützt Altbestand', { timeout: 60_000 }, () => {
    const { major } = postgresBin()
    assert.match(db.ok('show server_version_num;'), major === '17' ? /^17/ : /^16/)
    db.ok(`select public.reise_anlegen($json$${reiseJson('vorgaenger', [{
      kind: 'transfer', title: 'Vorgaenger', position: 1, starts_on: '2027-01-10', starts_at: '18:00',
      ends_on: '2027-01-11', ends_at: '10:00', origin_name: 'Zürich', destination_name: 'Bangkok',
      mobility_mode: 'rail', departure_time_zone: 'Europe/Zurich', arrival_time_zone: 'Asia/Bangkok',
      time_zone: 'Europe/Zurich',
    }])}$json$::jsonb);`, 'authenticated', OWNER)
    assert.equal(db.ok(`select count(*) from information_schema.columns where table_name = 'trip_items' and column_name = 'departure_time_zone';`), '0')
    assert.equal(db.ok(`select coalesce(time_zone, 'null') from public.trip_items where title = 'Vorgaenger';`), 'null')

    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at)
      select id, user_id, 'transfer', 'Rueckwaerts', '2027-01-11', '01:00', '2027-01-10', '08:00' from public.trips where client_ref = 'vorgaenger';`, 'trip_items_reihenfolge')

    db.ok(readFileSync(CANDIDATE, 'utf8'))
    db.ok(`select public.reise_anlegen($json$${reiseJson('kandidat', [{
      kind: 'transfer', title: 'Kandidat', position: 1, starts_on: '2027-01-10', starts_at: '18:00',
      ends_on: '2027-01-11', ends_at: '10:00', origin_name: 'Zürich', destination_name: 'Bangkok',
      mobility_mode: 'rail', departure_time_zone: 'Europe/Zurich', arrival_time_zone: 'Asia/Bangkok',
    }])}$json$::jsonb);`, 'authenticated', OWNER)
    assert.equal(db.ok(`select departure_time_zone || ':' || arrival_time_zone from public.trip_items where title = 'Kandidat';`), 'Europe/Zurich:Asia/Bangkok')
    db.ok(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Datumsgrenze', '2027-01-11', '01:00', '2027-01-10', '08:00', 'Pacific/Auckland', 'America/Los_Angeles' from public.trips where client_ref = 'kandidat';`)
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, departure_time_zone)
      select id, user_id, 'transfer', 'Offset', '+01:00' from public.trips where client_ref = 'kandidat';`, 'trip_items_departure_time_zone_format')
    assert.equal(db.ok(`select coalesce(time_zone, 'null') from public.trip_items where title = 'Vorgaenger';`), 'null')
    assert.equal(db.ok(`select prosecdef::text from pg_proc where proname = 'reise_anlegen';`), 'false')
  })
})

describe('B02 SQL-Reihenfolgevertrag', () => {
  let db: Cluster

  before(() => {
    db = cluster()
    db.ok(BOOTSTRAP)
    db.ok(funktionAus(readFileSync(PREDECESSOR, 'utf8')))
    db.ok('revoke all on function public.reise_anlegen(jsonb) from public, anon; grant execute on function public.reise_anlegen(jsonb) to authenticated;')
    db.ok(readFileSync(CANDIDATE, 'utf8'))
    db.ok(`select public.reise_anlegen($json$${reiseJson('b02', [{
      kind: 'transfer', title: 'Basis', position: 1, starts_on: '2027-01-10', starts_at: '18:00',
      ends_on: '2027-01-11', ends_at: '10:00', origin_name: 'Zürich', destination_name: 'Bangkok',
      mobility_mode: 'rail',
    }])}$json$::jsonb);`, 'authenticated', OWNER)
  }, { timeout: 60_000 })

  after(() => { db?.stop() })

  test('B02 bestehende Einträge ohne Zonen behalten den bisherigen Vertrag', { timeout: 60_000 }, () => {
    const { major } = postgresBin()
    assert.match(db.ok('show server_version;'), major === '17' ? /PostgreSQL 17|17\./ : /PostgreSQL 16|16\./)
    db.ok(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at)
      select id, user_id, 'transfer', 'Gleicher Tag', '2027-01-10', '18:00', '2027-01-10', '18:00' from public.trips where client_ref = 'b02';`)
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at)
      select id, user_id, 'transfer', 'Ohne Zone rueckwaerts', '2027-01-11', '01:00', '2027-01-10', '08:00' from public.trips where client_ref = 'b02';`, 'trip_items_reihenfolge')
  })

  test('B02 gültige Zeitfolge über Zeitzonengrenzen bleibt möglich', { timeout: 60_000 }, () => {
    db.ok(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Datumsgrenze B02', '2027-01-11', '01:00', '2027-01-10', '08:00', 'Pacific/Auckland', 'America/Los_Angeles' from public.trips where client_ref = 'b02';`)
    assert.equal(db.ok(`select count(*) from public.trip_items where title = 'Datumsgrenze B02';`), '1')
  })

  test('B02 ungültige Kennung, negative Folge, DST und fremde Art geben die Zeitfolge nicht frei', { timeout: 60_000 }, () => {
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Ungueltig', '2027-01-11', '01:00', '2027-01-10', '08:00', 'Not/AZone', 'America/Los_Angeles' from public.trips where client_ref = 'b02';`, 'time zone')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Negativ', '2027-01-10', '18:00', '2027-01-10', '10:00', 'Asia/Bangkok', 'Europe/Zurich' from public.trips where client_ref = 'b02';`, 'trip_items_reihenfolge')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'DST Luecke', '2027-03-28', '02:30', '2027-03-27', '12:00', 'Europe/Zurich', 'America/Los_Angeles' from public.trips where client_ref = 'b02';`, 'trip_items_reihenfolge')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'DST Mehrdeutig', '2027-10-31', '02:30', '2027-10-30', '12:00', 'Europe/Zurich', 'America/Los_Angeles' from public.trips where client_ref = 'b02';`, 'trip_items_reihenfolge')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'stay', 'Aufenthalt', '2027-01-11', '01:00', '2027-01-10', '08:00', 'Pacific/Auckland', 'America/Los_Angeles' from public.trips where client_ref = 'b02';`, 'trip_items_reihenfolge')
    assert.equal(db.ok(`select count(*) from public.trip_items where title in ('Ungueltig', 'Negativ', 'DST Luecke', 'DST Mehrdeutig', 'Aufenthalt');`), '0')
  })

  test('B02 reise_anlegen bleibt der kanonische Vorgänger plus Endpunktzonen', () => {
    const predecessor = funktionAus(readFileSync(PREDECESSOR, 'utf8'))
    const candidate = funktionAus(readFileSync(CANDIDATE, 'utf8'))
    const ohneZonen = candidate
      .replaceAll('    departure_time_zone, arrival_time_zone,\n', '')
      .replaceAll("    nullif(p.wert ->> 'departure_time_zone', ''),\n    nullif(p.wert ->> 'arrival_time_zone', ''),\n", '')
      .replaceAll("in ('rail', 'bus', 'ferry', 'transfer', 'car')", "in ('rail', 'bus', 'ferry', 'transfer')")
    assert.equal(ohneZonen, predecessor)
    assert.equal(db.ok(`select prosecdef::text from pg_proc where proname = 'reise_anlegen';`), 'false')
    assert.equal(db.ok(`select count(*) from pg_policy where polrelid = 'public.trip_items'::regclass;`), '0')
  })
})

function kompatibilitaet(erste: string, zweite: string) {
  const db = cluster()
  try {
    db.ok(BOOTSTRAP)
    db.ok(`alter table public.trip_items add constraint trip_items_mobility_mode_werte check (mobility_mode is null or mobility_mode in ('rail', 'bus', 'ferry', 'transfer'));`)
    db.ok(funktionAus(readFileSync(PREDECESSOR, 'utf8')))
    db.ok('revoke all on function public.reise_anlegen(jsonb) from public, anon; grant execute on function public.reise_anlegen(jsonb) to authenticated;')
    db.ok(readFileSync(erste, 'utf8'))
    db.ok(readFileSync(zweite, 'utf8'))
    db.ok(`select public.reise_anlegen($json$${reiseJson(`union-${erste.includes('car') ? 'car' : 'zone'}`, [{
      kind: 'transfer', title: 'Union', position: 1, starts_on: '2027-01-10', starts_at: '18:00',
      ends_on: '2027-01-11', ends_at: '10:00', origin_name: 'Zürich', destination_name: 'Mailand',
      mobility_mode: 'car', departure_time_zone: 'Europe/Zurich', arrival_time_zone: 'Europe/Rome',
    }])}$json$::jsonb);`, 'authenticated', OWNER)
    assert.equal(db.ok(`select mobility_mode || ':' || departure_time_zone || ':' || arrival_time_zone from public.trip_items where title = 'Union';`), 'car:Europe/Zurich:Europe/Rome')
    assert.equal(db.ok(`select prosecdef::text from pg_proc where proname = 'reise_anlegen';`), 'false')
  } finally {
    db.stop()
  }
}

test('B02 #1360 bleibt in beiden Installationsreihenfolgen erhalten', { timeout: 60_000 }, () => {
  kompatibilitaet(CANDIDATE, CAR_CANDIDATE)
  kompatibilitaet(CAR_CANDIDATE, CANDIDATE)
})

describe('B02-R1/R2 vollständige Endpunktzeitfolge', () => {
  let db: Cluster

  before(() => {
    db = cluster()
    db.ok(BOOTSTRAP)
    db.ok(funktionAus(readFileSync(PREDECESSOR, 'utf8')))
    db.ok('revoke all on function public.reise_anlegen(jsonb) from public, anon; grant execute on function public.reise_anlegen(jsonb) to authenticated;')
    db.ok(readFileSync(CANDIDATE, 'utf8'))
    db.ok(`select public.reise_anlegen($json$${reiseJson('b02r', [{
      kind: 'transfer', title: 'Basis R', position: 1, starts_on: '2027-01-10', starts_at: '18:00',
      ends_on: '2027-01-11', ends_at: '10:00', origin_name: 'Zürich', destination_name: 'Bangkok',
      mobility_mode: 'rail',
    }])}$json$::jsonb);`, 'authenticated', OWNER)
  }, { timeout: 60_000 })

  after(() => { db?.stop() })

  test('B02-R1 Lord Howe und weitere nicht einstündige Übergänge bleiben unbestimmt', { timeout: 60_000 }, () => {
    const { major } = postgresBin()
    assert.match(db.ok('show server_version;'), major === '17' ? /17\./ : /16\./)
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Lord Howe mehrdeutig', '2027-04-04', '01:30', '2027-04-04', '03:00', 'Australia/Lord_Howe', 'Australia/Lord_Howe' from public.trips where client_ref = 'b02r';`, 'trip_items_reihenfolge')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Lord Howe Luecke', '2027-10-03', '02:00', '2027-10-03', '04:00', 'Australia/Lord_Howe', 'Australia/Lord_Howe' from public.trips where client_ref = 'b02r';`, 'trip_items_reihenfolge')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Troll mehrdeutig', '2027-10-31', '01:00', '2027-10-31', '04:00', 'Antarctica/Troll', 'Antarctica/Troll' from public.trips where client_ref = 'b02r';`, 'trip_items_reihenfolge')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Casey mehrdeutig', '2023-03-09', '01:00', '2023-03-09', '05:00', 'Antarctica/Casey', 'Antarctica/Casey' from public.trips where client_ref = 'b02r';`, 'trip_items_reihenfolge')
    assert.equal(db.ok(`select count(*) from public.trip_items where title in ('Lord Howe mehrdeutig', 'Lord Howe Luecke', 'Troll mehrdeutig', 'Casey mehrdeutig');`), '0')
  })

  test('B02-R2 lokal aufsteigende Folge begründet bei vollständigen Endpunktangaben keine tatsächliche Folge', { timeout: 60_000 }, () => {
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Lokal positiv negativ', '2027-01-10', '10:00', '2027-01-10', '12:00', 'Europe/Zurich', 'Asia/Bangkok' from public.trips where client_ref = 'b02r';`, 'trip_items_reihenfolge')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Lokal positiv ungueltig', '2027-01-10', '10:00', '2027-01-10', '12:00', 'Not/AZone', 'Europe/Zurich' from public.trips where client_ref = 'b02r';`, 'time zone')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Lokal positiv mehrdeutig', '2027-10-31', '02:30', '2027-10-31', '04:00', 'Europe/Zurich', 'Europe/Zurich' from public.trips where client_ref = 'b02r';`, 'trip_items_reihenfolge')
    db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Lokal positiv Luecke', '2027-03-28', '02:30', '2027-03-28', '04:00', 'Europe/Zurich', 'Europe/Zurich' from public.trips where client_ref = 'b02r';`, 'trip_items_reihenfolge')
    db.ok(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at)
      select id, user_id, 'flight', 'Altbestand lokal', '2027-01-10', '10:00', '2027-01-10', '12:00' from public.trips where client_ref = 'b02r';`)
    db.ok(`insert into public.trip_items (trip_id, user_id, kind, title, starts_on, starts_at, ends_on, ends_at, departure_time_zone, arrival_time_zone)
      select id, user_id, 'flight', 'Vollstaendig positiv', '2027-01-10', '18:00', '2027-01-11', '10:00', 'Europe/Zurich', 'Asia/Bangkok' from public.trips where client_ref = 'b02r';`)
    assert.equal(db.ok(`select count(*) from public.trip_items where title in ('Lokal positiv negativ', 'Lokal positiv ungueltig', 'Lokal positiv mehrdeutig', 'Lokal positiv Luecke');`), '0')
    assert.equal(db.ok(`select count(*) from public.trip_items where title in ('Altbestand lokal', 'Vollstaendig positiv');`), '2')
  })
})
