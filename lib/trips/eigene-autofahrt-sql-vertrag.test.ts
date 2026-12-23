// Isolated SQL contract proof for the uninstalled own-car candidate.
// Temporary local PostgreSQL only. No hosted database, no Supabase project.

import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'

const PG = '/usr/lib/postgresql/16/bin'
const PREDECESSOR = 'supabase/migrations/20260829140000_trip_item_commercial_provenance.sql'
const CANDIDATE = 'scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql'
const CHECK_SOURCE = 'supabase/migrations/20260821120000_trip_items_mobility.sql'
const OWNER = 'a0000000-0000-4000-8000-0000000000a1'
const OTHER = 'b0000000-0000-4000-8000-0000000000b2'

function funktionAus(sql: string): string {
  const start = sql.indexOf('create or replace function public.reise_anlegen(_reise jsonb)')
  assert.ok(start >= 0, 'reise_anlegen fehlt')
  const end = sql.indexOf('\n$$;', start)
  assert.ok(end > start, 'reise_anlegen ist unvollständig')
  return sql.slice(start, end + 4)
}

function ohneCarAllowlist(body: string): string {
  return body.replaceAll("in ('rail', 'bus', 'ferry', 'transfer', 'car')", "in ('rail', 'bus', 'ferry', 'transfer')")
}

function ohneEndpunktzonen(body: string): string {
  return body
    .replaceAll('    departure_time_zone, arrival_time_zone,\n', '')
    .replaceAll("    nullif(p.wert ->> 'departure_time_zone', ''),\n    nullif(p.wert ->> 'arrival_time_zone', ''),\n", '')
}

test('Kandidat unterscheidet sich vom kanonischen Vorgänger nur um die freigegebene car-Allowlist', () => {
  const predecessor = readFileSync(PREDECESSOR, 'utf8')
  const candidate = readFileSync(CANDIDATE, 'utf8')
  const check = readFileSync(CHECK_SOURCE, 'utf8')
  assert.match(predecessor, /create or replace function public.reise_anlegen\(_reise jsonb\)/)
  assert.equal(predecessor.includes("create or replace function public.reise_anlegen"), true)
  assert.doesNotMatch(predecessor.slice(predecessor.lastIndexOf('create or replace function public.reise_anlegen')), /'car'/)
  assert.match(check, /mobility_mode in \('rail', 'bus', 'ferry', 'transfer'\)/)
  const vorher = funktionAus(predecessor)
  const nachher = funktionAus(candidate)
  assert.equal(ohneCarAllowlist(ohneEndpunktzonen(nachher)), vorher)
  assert.equal((nachher.match(/'car'/g) ?? []).length, 4)
  assert.match(candidate, /security invoker/)
  assert.match(candidate, /set search_path = public, pg_temp/)
  assert.match(candidate, /_uid uuid := \(select auth.uid\(\)\);/)
  assert.match(candidate, /on conflict \(user_id, client_ref\) do nothing/)
  assert.match(candidate, /revoke all on function public.reise_anlegen\(jsonb\) from public, anon;/)
  assert.match(candidate, /grant execute on function public.reise_anlegen\(jsonb\) to authenticated;/)
  assert.match(candidate, /mobility_mode in \('rail', 'bus', 'ferry', 'transfer', 'car'\)/)
  assert.doesNotMatch(candidate, /security definer/i)
  assert.equal(CANDIDATE.startsWith('supabase/migrations/'), false)
})

type Cluster = {
  ok: (sql: string, role?: string, uid?: string) => string
  fail: (sql: string, code: string, role?: string, uid?: string) => string
  stop: () => void
}

function cluster(): Cluster {
  const root = mkdtempSync(join(tmpdir(), 'jetnity-eigene-autofahrt-'))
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
      const lines = result.stdout.trim().split('\n').filter(Boolean)
      return lines.at(-1) ?? ''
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
  constraint trip_items_mobility_mode_werte
    check (mobility_mode is null or mobility_mode in ('rail', 'bus', 'ferry', 'transfer'))
);
create function public.flug_route_itinerary_metadata(_kind text, _itinerary jsonb)
returns jsonb language sql immutable as $$ select '{}'::jsonb $$;
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on public.trips, public.trip_stages, public.trip_days, public.trip_items to authenticated;
insert into auth.users(id) values ('${OWNER}'), ('${OTHER}');
`

function reiseJson(clientRef: string, items: unknown[], ungeplant: unknown[] = []) {
  return JSON.stringify({
    client_ref: clientRef,
    title: 'TEST Autofahrt',
    origin: 'Luzern',
    start_date: '2026-12-09',
    end_date: '2026-12-10',
    travellers: 1,
    currency: 'CHF',
    stages: [{ position: 1, name: 'Mailand', country_code: 'IT', arrival_date: '2026-12-09', departure_date: '2026-12-10' }],
    days: [{ day_index: 1, day_date: '2026-12-09', stage_position: 1, items }],
    ungeplante: ungeplant,
  })
}

function punkt(mode: string | null, title: string, extra: Record<string, unknown> = {}) {
  return {
    kind: 'transfer', title, position: 1, starts_on: '2026-12-09',
    origin_name: 'Luzern', destination_name: 'Mailand', mobility_mode: mode,
    booking_status: 'unconfirmed', provider: 'fremd', external_ref: 'x', booking_url: 'https://example.invalid',
    ...extra,
  }
}

let db: Cluster

before(() => {
  db = cluster()
  db.ok(BOOTSTRAP)
  db.ok(funktionAus(readFileSync(PREDECESSOR, 'utf8')))
  db.ok('revoke all on function public.reise_anlegen(jsonb) from public, anon; grant execute on function public.reise_anlegen(jsonb) to authenticated;')
}, { timeout: 60_000 })

after(() => { db?.stop() })

test('nativ: Vorgänger setzt car auf null, Kandidat erhält geplante und ungeplante Autofahrt', { timeout: 60_000 }, () => {
  db.ok(`select public.reise_anlegen($json$${reiseJson('vorgaenger-car', [punkt('car', 'Geplant Vorgänger')], [punkt('car', 'Ungeplant Vorgänger')])}$json$::jsonb);`, 'authenticated', OWNER)
  assert.equal(db.ok(`select count(*) from public.trip_items where title like '%Vorgänger%' and mobility_mode is null;`), '2')
  assert.equal(db.ok(`select count(*) from public.trip_items where mobility_mode = 'car';`), '0')

  db.ok(readFileSync(CANDIDATE, 'utf8'))

  const geplant = db.ok(`select public.reise_anlegen($json$${reiseJson('kandidat-geplant', [punkt('car', 'Geplant Kandidat')])}$json$::jsonb);`, 'authenticated', OWNER)
  const ungeplant = db.ok(`select public.reise_anlegen($json$${reiseJson('kandidat-ungeplant', [], [punkt('car', 'Ungeplant Kandidat')])}$json$::jsonb);`, 'authenticated', OWNER)
  assert.equal(db.ok(`select mobility_mode || ':' || coalesce(day_id::text, 'offen') from public.trip_items where title = 'Geplant Kandidat';`).startsWith('car:'), true)
  assert.equal(db.ok(`select mobility_mode || ':' || coalesce(day_id::text, 'offen') from public.trip_items where title = 'Ungeplant Kandidat';`), 'car:offen')
  assert.equal(db.ok(`select user_id from public.trips where id = '${geplant}';`), OWNER)
  assert.equal(db.ok(`select user_id from public.trips where id = '${ungeplant}';`), OWNER)
})

test('nativ: bestehende Modi, Mietwagen, Buchung, Idempotenz und Rechte bleiben erhalten', { timeout: 60_000 }, () => {
  for (const mode of ['rail', 'bus', 'ferry', 'transfer'] as const) {
    db.ok(`select public.reise_anlegen($json$${reiseJson(`modus-${mode}`, [punkt(mode, `Modus ${mode}`)])}$json$::jsonb);`, 'authenticated', OWNER)
    assert.equal(db.ok(`select mobility_mode from public.trip_items where title = 'Modus ${mode}';`), mode)
  }
  db.ok(`select public.reise_anlegen($json$${reiseJson('mietwagen', [{
    kind: 'rental_car', title: 'Mietwagen Vertrag', position: 1, origin_name: 'Bahnhof', destination_name: 'Hotel',
    rental_supplier: 'TEST', vehicle_class: 'compact', transmission: 'manual', booking_status: 'booked',
    provider: 'fremd', external_ref: 'x', booking_url: 'https://example.invalid',
  }])}$json$::jsonb);`, 'authenticated', OWNER)
  assert.equal(db.ok(`select kind || ':' || rental_supplier || ':' || vehicle_class || ':' || transmission || ':' || booking_status || ':' || booking_source || ':' || coalesce(provider, 'null') from public.trip_items where title = 'Mietwagen Vertrag';`), 'rental_car:TEST:compact:manual:booked:user:null')

  const erste = db.ok(`select public.reise_anlegen($json$${reiseJson('idempotent-car', [punkt('car', 'Idempotent')])}$json$::jsonb);`, 'authenticated', OWNER)
  const zweite = db.ok(`select public.reise_anlegen($json$${reiseJson('idempotent-car', [punkt('rail', 'Anders')])}$json$::jsonb);`, 'authenticated', OWNER)
  assert.equal(erste, zweite)
  assert.equal(db.ok(`select count(*) from public.trip_items where title = 'Anders';`), '0')
  assert.equal(db.ok(`select mobility_mode from public.trip_items where title = 'Idempotent';`), 'car')

  db.fail(`select public.reise_anlegen($json$${reiseJson('anon-car', [punkt('car', 'Anon')])}$json$::jsonb);`, '42501', 'anon', OWNER)
  db.fail(`insert into public.trip_items (trip_id, user_id, kind, title, mobility_mode) select id, user_id, 'transfer', 'Ungültig', 'spaceship' from public.trips where client_ref = 'kandidat-geplant';`, 'trip_items_mobility_mode_werte')

  assert.equal(db.ok(`select prosecdef::text || ':' || array_to_string(proconfig, ',') from pg_proc where proname = 'reise_anlegen';`), 'false:search_path=public, pg_temp')
  assert.equal(db.ok(`select has_function_privilege('authenticated', 'public.reise_anlegen(jsonb)', 'execute')::text || ':' || has_function_privilege('anon', 'public.reise_anlegen(jsonb)', 'execute')::text;`), 'true:false')
  assert.equal(db.ok(`select day_stage_assignment_mode from public.trips where client_ref = 'kandidat-geplant';`), 'single_destination')
  assert.equal(db.ok(`select count(*) from public.trip_items where title = 'Geplant Kandidat' and provider is null and external_ref is null and booking_url is null and booking_status = 'unconfirmed';`), '1')
})
