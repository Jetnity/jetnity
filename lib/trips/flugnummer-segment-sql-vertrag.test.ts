import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

const PREDECESSOR = 'supabase/migrations/20260824140000_flug_route_itinerary_untrusted_surface.sql'
const PUNKT = 'supabase/migrations/20260822140000_flug_route_itinerary_airport_truth.sql'
const CANDIDATE = 'scripts/db/flugnummer-segment-1/flight-number.CANDIDATE.sql'
const CAR = 'scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql'
const ZONEN = 'scripts/db/endpunkt-zeitzonen-1/endpoint-timezones.CANDIDATE.sql'

function postgresBin(): string {
  for (const major of ['17', '16'] as const) {
    const bin = `/usr/lib/postgresql/${major}/bin`
    if (existsSync(join(bin, 'initdb')) && existsSync(join(bin, 'pg_ctl')) && existsSync(join(bin, 'psql'))) return bin
  }
  throw new Error('PostgreSQL 16 or 17 is required for the native N21 proof')
}

function funktionAus(sql: string, name: string): string {
  const start = sql.indexOf(`create or replace function public.${name}`)
  assert.ok(start >= 0, `${name} fehlt`)
  const end = sql.indexOf('\n$$;', start)
  assert.ok(end > start, `${name} ist unvollständig`)
  return sql.slice(start, end + 4)
}

test('N21 SQL-Kandidat bleibt ausserhalb der installierten Migrationen', () => {
  const sql = readFileSync(CANDIDATE, 'utf8')
  const live = readFileSync(PREDECESSOR, 'utf8')
  assert.match(sql, /REVIEW CANDIDATE ONLY. NOT INSTALLED/)
  assert.equal(CANDIDATE.startsWith('supabase/migrations/'), false)
  assert.doesNotMatch(live, /flightNumber/)
  assert.match(sql, /flightNumber/)
  assert.doesNotMatch(sql, /drop table|truncate |delete from public.trip_items/i)
  assert.doesNotMatch(sql, /create policy|alter role|create role/i)
  assert.match(sql, /security invoker/)
  assert.doesNotMatch(sql, /create or replace function public.reise_anlegen/)
  assert.doesNotMatch(readFileSync(CAR, 'utf8'), /create or replace function public.flug_route_itinerary_metadata/)
  assert.doesNotMatch(readFileSync(ZONEN, 'utf8'), /create or replace function public.flug_route_itinerary_metadata/)
})

type Cluster = {
  ok: (sql: string) => string
  stop: () => void
}

function cluster(): Cluster {
  const PG = postgresBin()
  const root = mkdtempSync(join(tmpdir(), 'jetnity-flugnummer-'))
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
  const ok = (sql: string) => {
    const result = spawnSync(join(PG, 'psql'), ['-X', '--no-psqlrc', '-Atq', '-h', socket, '-U', 'fixture', '-d', 'postgres',
      '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'], {
      env, input: sql, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    })
    if (result.status !== 0) throw new Error(result.stderr || result.stdout || 'psql failed')
    return result.stdout
  }
  return { ok, stop }
}

const ROUTE = JSON.stringify({
  v: 1,
  type: 'flight_route_itinerary',
  legs: [{
    segments: [
      {
        origin: { airportCode: 'ZRH', countryCode: 'US', city: 'Client', country: 'Client' },
        destination: { airportCode: 'DOH', countryCode: 'US', city: 'Client', country: 'Client' },
        departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00',
        flightNumber: 'ek 88',
      },
      {
        origin: { airportCode: 'DOH' },
        destination: { airportCode: 'BKK' },
        departureDate: '2027-01-10', departureTime: '20:00', arrivalDate: '2027-01-11', arrivalTime: '07:00',
        flightNumber: 'EK 372',
      },
    ],
  }],
})

describe('N21 native SQL-Kanonisierung', () => {
  let db: Cluster
  before(() => {
    db = cluster()
    db.ok(`
      create table public.airports (
        iata text primary key,
        country_code text,
        city text,
        country text
      );
      insert into public.airports values
        ('ZRH', 'CH', 'Zürich', 'Schweiz'),
        ('DOH', 'QA', 'Doha', 'Katar'),
        ('BKK', 'TH', 'Bangkok', 'Thailand');
      do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
      do $$ begin create role anon; exception when duplicate_object then null; end $$;
    `)
    db.ok(funktionAus(readFileSync(PUNKT, 'utf8'), 'flug_route_punkt_aus_iata'))
    db.ok(readFileSync(PREDECESSOR, 'utf8'))
  }, { timeout: 60_000 })
  after(() => db.stop())

  test('N21 Vorgänger verwirft Segmentnummern, Kandidat erhält sie', () => {
    const vorher = db.ok(`select public.flug_route_itinerary_metadata('flight', $json$${ROUTE}$json$::jsonb)::text`)
    assert.doesNotMatch(vorher, /flightNumber/)
    db.ok(readFileSync(CANDIDATE, 'utf8'))
    const nachher = db.ok(`select public.flug_route_itinerary_metadata('flight', $json$${ROUTE}$json$::jsonb)::text`)
    assert.match(nachher, /"flightNumber": "EK 88"/)
    assert.match(nachher, /"flightNumber": "EK 372"/)
    assert.match(nachher, /"countryCode": "CH"/)
    assert.doesNotMatch(nachher, /"countryCode": "US"/)
    const ungueltig = db.ok(`select public.flug_route_itinerary_metadata('flight', $json$${JSON.stringify({
      v: 1, type: 'flight_route_itinerary',
      legs: [{ segments: [{ origin: { airportCode: 'ZRH' }, destination: { airportCode: 'DOH' }, flightNumber: 'EK-88' }] }],
    })}$json$::jsonb)::text`)
    assert.match(ungueltig, /"airportCode": "ZRH"/)
    assert.doesNotMatch(ungueltig, /flightNumber/)
    assert.notEqual(ungueltig.trim(), '{}')
  })

  test('B02 SQL prüft Typ, Steuerzeichen und Parität ohne die Route zu beschädigen', () => {
    db.ok(readFileSync(CANDIDATE, 'utf8'))
    const version = db.ok('show server_version').trim()
    assert.match(version, /^(16|17)\./)
    const basis = {
      origin: { airportCode: 'ZRH' }, destination: { airportCode: 'DOH' },
      departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00',
    }
    const lesen = (flightNumber: unknown) => db.ok(`select public.flug_route_itinerary_metadata('flight', $json$${JSON.stringify({
      v: 1, type: 'flight_route_itinerary', legs: [{ segments: [{ ...basis, flightNumber }] }],
    })}$json$::jsonb)::text`)
    assert.match(lesen('ek 88'), /"flightNumber": "EK 88"/)
    assert.doesNotMatch(lesen(null), /flightNumber/)
    assert.doesNotMatch(lesen(''), /flightNumber/)
    for (const wert of [88, true, ['EK 88'], { n: 'EK 88' }, 'EK\n88', 'EK\t88', 'EK-88']) {
      const text = lesen(wert)
      assert.match(text, /"airportCode": "ZRH"/)
      assert.doesNotMatch(text, /flightNumber/)
      assert.notEqual(text.trim(), '{}')
    }
  })
})
