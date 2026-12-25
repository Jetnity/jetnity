// Echtes PostgreSQL im eigenen Wegwerf-Cluster. Nie gegen eine gehostete Datenbank.
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'

import { findLocalPgBins } from '@/scripts/db/official-truth-integrated-pilot-1/local-cluster'
import {
  stripeAboStand,
  stripeEreignis,
  TEST_GEHEIMNIS,
  TEST_JETZT_MS,
} from '@/lib/abo/stripe/fixtures'
import { stripeSignaturKopf } from '@/lib/abo/stripe/webhook'
import { integrationLokalVerarbeiten } from '@/lib/abo/stripe/integration/verarbeitung'
import type { FingerEingabe } from '@/lib/abo/stripe/integration/fingerabdruck'

const ausfuehren = promisify(execFile)
const PAKET = join(process.cwd(), 'scripts/db/stripe-ereignisvertrag-1')
const ABO_PAKET = join(process.cwd(), 'scripts/db/abo-ki-kontingent-1')
const MIGRATIONEN = ['20260818040000_modellnutzung', '20260819010000_modell_kontingent_nur_server', '20260820040000_modell_reiseaenderung', '20260917090000_modell_reisebegleiter']

type Cluster = {
  root: string
  socket: string
  user: string
  version: string
  stop: () => void
}

function starten(): Cluster {
  const bins = findLocalPgBins()
  if (!bins) throw new Error('local_postgresql_not_available')
  const root = mkdtempSync(join(tmpdir(), 'stripe-s3-'))
  const data = join(root, 'data')
  const socket = join(root, 'socket')
  mkdirSync(socket, { mode: 0o700 })
  const env = { ...process.env }
  for (const key of Object.keys(env)) if (/^(PG|PSQL)/.test(key)) delete env[key]
  const user = 'ot_pilot_owner'
  const run = (path: string, args: string[], timeout = 45_000) =>
    execFileSync(path, args, { env, encoding: 'utf8', stdio: 'pipe', timeout, maxBuffer: 4_194_304 })
  run(bins.initdb, ['-D', data, '--no-locale', '--encoding=UTF8', '--auth-local=trust', '--auth-host=reject', '--username', user, '--no-sync'], 60_000)
  writeFileSync(join(data, 'postgresql.auto.conf'), [
    "listen_addresses = ''",
    `unix_socket_directories = '${socket.replaceAll("'", "''")}'`,
    'unix_socket_permissions = 0700',
    'port = 5432',
    "timezone = 'UTC'",
    'log_statement = none',
  ].join('\n'))
  const start = () => run(bins.pg_ctl, ['-D', data, '-l', join(root, 'postgres.log'), '-w', '-t', '30', 'start'])
  const stop = () => {
    try { run(bins.pg_ctl, ['-D', data, '-m', 'fast', '-w', '-t', '20', 'stop']) } catch { /* already stopped */ }
  }
  start()
  return {
    root,
    socket,
    user,
    version: run(bins.postgres, ['--version']).trim(),
    stop: () => { stop(); rmSync(root, { recursive: true, force: true }) },
  }
}

function sqlText(wert: string | null) {
  return wert === null ? 'NULL' : `'${wert.replaceAll("'", "''")}'`
}

function sqlZeit(wert: string | null) {
  return wert === null ? 'NULL' : `'${wert}'::timestamptz`
}

test('Stripe-Integration nativ gegen den unangewendeten Ereignisvertrag', async (t) => {
  const bins = findLocalPgBins()
  if (!bins) throw new Error('local_postgresql_not_available')
  const cluster = starten()
  t.after(() => cluster.stop())
  t.diagnostic(cluster.version)

  const lauf = async (...argumente: string[]) =>
    (await ausfuehren(bins.psql, [
      '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', cluster.socket, '-p', '5432', '-U', cluster.user, '-d', 'postgres', ...argumente,
    ])).stdout.trim()
  const sql = (text: string) => lauf('-c', text)
  const datei = (name: string, paket = PAKET) => lauf('-f', join(paket, name))
  const als = (rolle: string, text: string) =>
    lauf('-c', `SET ROLE ${rolle}; SET request.jwt.claims = '{"role":"${rolle}"}'`, '-c', text)

  await sql(`
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, is_anonymous boolean NOT NULL DEFAULT false, deleted_at timestamptz);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role' $$;
    CREATE FUNCTION public.darf_betrieb_lesen() RETURNS boolean LANGUAGE sql AS 'SELECT false';`)
  for (const name of MIGRATIONEN) await lauf('-f', join(process.cwd(), 'supabase/migrations', `${name}.sql`))
  await datei('install.sql', ABO_PAKET)
  await datei('install.sql')
  await datei('nachpruefung.sql')

  const konto = '11111111-1111-4111-8111-111111111111'
  const fremd = '22222222-2222-4222-8222-222222222222'
  await sql(`INSERT INTO auth.users VALUES ('${konto}', false, NULL), ('${fremd}', false, NULL)`)
  assert.equal(await als('service_role', `SELECT public.stripe_identitaet_binden('${konto}', 'cus_synthetisch_1', 'sub_synthetisch_1')`), 'GEBUNDEN')

  const finger = (eingabe: FingerEingabe) => sql(
    `SELECT stripe_ereignis_private.fingerabdruck_bilden(${sqlText(eingabe.ereignisId)}, ${sqlText(eingabe.ereignisTyp)}, ${sqlText(eingabe.kunde)}, ${sqlText(eingabe.abo)}, ${sqlText(eingabe.status)}, ${sqlZeit(eingabe.gueltigAb)}, ${sqlZeit(eingabe.gueltigBis)}, ${sqlZeit(eingabe.anbieterStand)})`,
  )

  let snapshot: unknown = stripeAboStand()
  const ports = {
    identitaetLesen: async ({ kunde, abo }: { kunde: string; abo: string }) => {
      const zeile = await sql(`SELECT konto FROM stripe_ereignis_private.abos WHERE abo_ref = '${abo}' AND kunde_ref = '${kunde}'`)
      return zeile ? { konto: zeile } : null
    },
    ereignisLesen: async (id: string) => {
      const zeile = await sql(`SELECT json_build_object(
        'ereignisId', ereignis_id,
        'ereignisTyp', ereignis_typ,
        'kunde', kunde_ref,
        'abo', abo_ref,
        'status', status,
        'gueltigAb', CASE WHEN gueltig_ab IS NULL THEN NULL ELSE to_char(gueltig_ab AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END,
        'gueltigBis', CASE WHEN gueltig_bis IS NULL THEN NULL ELSE to_char(gueltig_bis AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END,
        'anbieterStand', CASE WHEN anbieter_stand IS NULL THEN NULL ELSE to_char(anbieter_stand AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END,
        'fingerabdruck', fingerabdruck,
        'ausgang', ausgang,
        'konto', konto,
        'uebernahme', uebernahme
      ) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = '${id}'`)
      return zeile ? JSON.parse(zeile) : null
    },
    anbieterStandLesen: async () => snapshot,
    fingerabdruckBilden: finger,
    dauerhaftVerarbeiten: async (eingabe: FingerEingabe & { fingerabdruck: string; jetztMs: number }) => {
      const roh = await als('service_role', `SELECT public.stripe_ereignis_verarbeiten(${sqlText(eingabe.ereignisId)}, ${sqlText(eingabe.ereignisTyp)}, ${sqlText(eingabe.fingerabdruck)}, ${sqlText(eingabe.kunde)}, ${sqlText(eingabe.abo)}, ${sqlText(eingabe.status)}, ${sqlZeit(eingabe.gueltigAb)}, ${sqlZeit(eingabe.gueltigBis)}, ${sqlZeit(eingabe.anbieterStand)})`)
      const gelesen = JSON.parse(roh) as {
        ok: true
        ausgang: 'VERARBEITET' | 'IGNORIERT' | 'WIEDERHOLUNG'
        ereignis_geschrieben: boolean
        abo_geaendert: boolean
        abo_gueltig: boolean
        uebernahme: 'UEBERNOMMEN' | 'UNVERAENDERT' | 'VERALTET' | 'WIDERSPRUCH' | null
      }
      return {
        ok: true as const,
        ausgang: gelesen.ausgang,
        ereignisGeschrieben: gelesen.ereignis_geschrieben,
        aboGeaendert: gelesen.abo_geaendert,
        aboGueltig: gelesen.abo_gueltig,
        uebernahme: gelesen.uebernahme,
      }
    },
  }

  const senden = async (ereignis: ReturnType<typeof stripeEreignis>, extra: { kopf?: string; rohkoerper?: string } = {}) => {
    const rohkoerper = extra.rohkoerper ?? JSON.stringify(ereignis)
    return integrationLokalVerarbeiten({
      rohkoerper,
      signaturKopf: extra.kopf ?? stripeSignaturKopf(rohkoerper, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports,
    })
  }

  await t.test('gültige Signatur verbindet Eingang und dauerhaften Vertrag', async () => {
    const ausgang = await senden(stripeEreignis({ id: 'evt_nativ_1' }))
    assert.equal(ausgang.ok, true)
    assert.equal(ausgang.ok && ausgang.ausgang, 'VERARBEITET')
    assert.equal(ausgang.ok && ausgang.aboGueltig, true)
    assert.equal(ausgang.produktberechtigt, false)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_1'`), '1')
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_synthetisch_1'`), 'aktiv')
    assert.equal(await sql(`SELECT count(*) FROM abo_private.ki_verbrauch`), '0')
  })

  await t.test('ungültige Signatur und manipuliertes Ereignis schreiben nichts', async () => {
    const ereignis = stripeEreignis({ id: 'evt_nativ_sig' })
    const roh = JSON.stringify(ereignis)
    assert.equal((await senden(ereignis, { kopf: 't=1,v1=00' })).ok, false)
    const manipuliert = JSON.stringify({ ...ereignis, type: 'customer.subscription.deleted' })
    assert.equal((await senden(ereignis, { rohkoerper: manipuliert, kopf: stripeSignaturKopf(roh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)) })).ok, false)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_sig'`), '0')
  })

  await t.test('identische Wiederholung und widersprüchliche Identität', async () => {
    const wieder = await senden(stripeEreignis({ id: 'evt_nativ_1' }))
    assert.equal(wieder.ok && wieder.ausgang, 'WIEDERHOLUNG')
    const anderes = stripeEreignis({ id: 'evt_nativ_1' })
    anderes.created = Math.floor(TEST_JETZT_MS / 1000) + 30
    const konflikt = await senden(anderes)
    assert.equal(konflikt.ok, false)
    if (!konflikt.ok) assert.equal(konflikt.grund, 'WIDERSPRUCH')
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_synthetisch_1'`), 'aktiv')
  })

  await t.test('fehlende Zuordnung und fremdes Konto bleiben ohne Teilzustand', async () => {
    const fehlt = await integrationLokalVerarbeiten({
      rohkoerper: JSON.stringify(stripeEreignis({ id: 'evt_nativ_fehlt', object: { id: 'sub_unbekannt', object: 'subscription', customer: 'cus_unbekannt', status: 'active', cancel_at_period_end: false, pause_collection: null, current_period_start: 1_796_083_200, current_period_end: 1_798_761_600 } })),
      signaturKopf: stripeSignaturKopf(JSON.stringify(stripeEreignis({ id: 'evt_nativ_fehlt', object: { id: 'sub_unbekannt', object: 'subscription', customer: 'cus_unbekannt', status: 'active', cancel_at_period_end: false, pause_collection: null, current_period_start: 1_796_083_200, current_period_end: 1_798_761_600 } })), TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports,
    })
    assert.equal(fehlt.ok, false)
    if (!fehlt.ok) assert.equal(fehlt.grund, 'ZUORDNUNG')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_fehlt'`), '0')
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE anbieter_ref = 'sub_unbekannt'`), '0')
  })

  await t.test('Fehler im dauerhaften Ereignisbuch hinterlässt keinen Teilzustand', async () => {
    await sql(`CREATE OR REPLACE FUNCTION public.s3_block_ereignis() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'ereignisbuch blockiert'; END $$`)
    await sql(`CREATE TRIGGER block_ereignis BEFORE INSERT ON stripe_ereignis_private.ereignisse FOR EACH STATEMENT EXECUTE FUNCTION public.s3_block_ereignis()`)
    snapshot = stripeAboStand({ status: 'canceled' })
    const fehlerEreignis = stripeEreignis({ id: 'evt_nativ_fehler' })
    fehlerEreignis.created = Math.floor(TEST_JETZT_MS / 1000) + 180
    const ausgang = await senden(fehlerEreignis)
    await sql(`DROP TRIGGER block_ereignis ON stripe_ereignis_private.ereignisse`)
    snapshot = stripeAboStand()
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) assert.equal(ausgang.grund, 'PERSISTENZ')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_fehler'`), '0')
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_synthetisch_1'`), 'aktiv')
  })

  await t.test('Paket bleibt unangewendet ausserhalb dieses Wegwerf-Clusters', async () => {
    assert.equal(await sql(`SELECT to_regnamespace('stripe_ereignis_private') IS NOT NULL`), 't')
    const env = Object.keys(process.env).filter((name) => /^(DATABASE_URL|SUPABASE_.*URL|POSTGRES)/i.test(name))
    assert.deepEqual(env, [])
  })
})
