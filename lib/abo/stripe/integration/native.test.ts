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
  stripeAboObjekt,
  stripeAboStand,
  stripeEreignis,
  TEST_ANBIETER_STAND,
  TEST_GEHEIMNIS,
  TEST_JETZT_MS,
} from '@/lib/abo/stripe/fixtures'
import { stripeSignaturKopf } from '@/lib/abo/stripe/webhook'
import { integrationLokalVerarbeiten } from '@/lib/abo/stripe/integration/verarbeitung'
import type { FingerEingabe } from '@/lib/abo/stripe/integration/fingerabdruck'
import {
  ereignisIdentitaetLesen,
  identitaetSqlWerte,
  IDENTITAET_SOLL_HASH_ABO,
} from '@/lib/abo/stripe/integration/identitaet'
import * as PersistenzFehlerModul from '@/lib/abo/stripe/integration/persistenzfehler'
import {
  persistenzFehlerErzeugen,
  persistenzFehlerNachSchreibport,
  sitzungAnlegen,
  sitzungNachFehler,
  sitzungWiederverwendenErlaubt,
  transaktionAusfuehren,
} from '@/lib/abo/stripe/integration/persistenzfehler'
import type { VerarbeitungsEingabe } from '@/lib/abo/stripe/integration/speicher'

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

function lokaleBins() {
  const wurzel = process.env.STRIPE_S3_PG_BIN ?? process.env.STRIPE_S2_PG_BIN
  if (wurzel) {
    return {
      initdb: join(wurzel, 'initdb'),
      pg_ctl: join(wurzel, 'pg_ctl'),
      postgres: join(wurzel, 'postgres'),
      psql: join(wurzel, 'psql'),
    }
  }
  return findLocalPgBins()
}

function starten(): Cluster {
  const bins = lokaleBins()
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
  const bins = lokaleBins()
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
    lauf('-v', 'VERBOSITY=verbose', '-c', `SET ROLE ${rolle}; SET request.jwt.claims = '{"role":"${rolle}"}'`, '-c', text)
  const sqlBool = (wert: boolean | null) => (wert === null ? 'NULL' : wert ? 'TRUE' : 'FALSE')
  const identitaetSql = (eingabe: VerarbeitungsEingabe) => {
    const werte = identitaetSqlWerte(eingabe.identitaet)
    return [
      sqlText(eingabe.ereignisIdentitaet),
      sqlText(werte.objektArt),
      sqlText(werte.objektArtLage),
      sqlText(werte.kunde),
      sqlText(werte.kundeLage),
      sqlText(werte.abo),
      sqlText(werte.aboLage),
      sqlZeit(werte.ereignisErstellt),
      sqlText(werte.statusRoh),
      sqlText(werte.statusRohLage),
      sqlZeit(werte.periodeAb),
      sqlText(werte.periodeAbLage),
      sqlZeit(werte.periodeBis),
      sqlText(werte.periodeBisLage),
      sqlBool(werte.cancelAtPeriodEnd),
      sqlText(werte.cancelAtPeriodEndLage),
      sqlText(werte.pauseCollectionLage),
      sqlText(werte.pauseVerhalten),
      sqlText(werte.pauseVerhaltenLage),
      sqlZeit(werte.pauseWiederaufnahme),
      sqlText(werte.pauseWiederaufnahmeLage),
    ].join(', ')
  }
  const sqlstateAusFehler = (fehler: unknown) => {
    const text = fehler instanceof Error ? `${fehler.message}\n${'stderr' in fehler ? String((fehler as { stderr?: string }).stderr ?? '') : ''}` : String(fehler)
    const treffer = text.match(/SQLSTATE:\s*([A-Z0-9]{5})/) ?? text.match(/ERROR:\s+([A-Z0-9]{5}):/)
    if (treffer?.[1]) return treffer[1]
    if (fehler && typeof fehler === 'object' && 'code' in fehler && typeof (fehler as { code: unknown }).code === 'string') {
      const code = (fehler as { code: string }).code
      return /^[A-Z0-9]{5}$/.test(code) || code === 'ECONNRESET' ? code : null
    }
    return null
  }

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

  const snapshotMitVersion = (
    teile: Parameters<typeof stripeAboStand>[0] = {},
    version: string | null = TEST_ANBIETER_STAND,
  ) => {
    const stand = stripeAboStand(teile) as Record<string, unknown>
    if (version !== null) stand.anbieterStand = version
    return stand
  }
  let snapshot: unknown = snapshotMitVersion()
  let sitzung = sitzungAnlegen()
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
        'ereignisIdentitaet', ereignis_identitaet,
        'ausgang', ausgang,
        'konto', konto,
        'uebernahme', uebernahme,
        'identitaet', json_build_object(
          'format', identitaet_format,
          'ereignisId', ereignis_id,
          'ereignisTyp', ereignis_typ,
          'objektArt', json_build_object('lage', objekt_art_lage, 'wert', objekt_art),
          'kunde', json_build_object('lage', kunde_lage, 'wert', kunde_ref),
          'abo', json_build_object('lage', abo_lage, 'wert', abo_ref),
          'ereignisErstellt', to_char(ereignis_erstellt AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
          'statusRoh', json_build_object('lage', status_roh_lage, 'wert', status_roh),
          'periodeAb', json_build_object('lage', periode_ab_lage, 'wert', CASE WHEN periode_ab_roh IS NULL THEN NULL ELSE to_char(periode_ab_roh AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END),
          'periodeBis', json_build_object('lage', periode_bis_lage, 'wert', CASE WHEN periode_bis_roh IS NULL THEN NULL ELSE to_char(periode_bis_roh AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END),
          'cancelAtPeriodEnd', json_build_object('lage', cancel_at_period_end_lage, 'wert', cancel_at_period_end),
          'pauseCollection', json_build_object('lage', pause_collection_lage, 'wert', NULL),
          'pauseVerhalten', json_build_object('lage', pause_verhalten_lage, 'wert', pause_verhalten),
          'pauseWiederaufnahme', json_build_object('lage', pause_wiederaufnahme_lage, 'wert', CASE WHEN pause_wiederaufnahme IS NULL THEN NULL ELSE to_char(pause_wiederaufnahme AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END)
        )
      ) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = '${id}'`)
      return zeile ? JSON.parse(zeile) : null
    },
    anbieterStandLesen: async () => snapshot,
    fingerabdruckBilden: finger,
    dauerhaftVerarbeiten: async (eingabe: VerarbeitungsEingabe) => {
      let letzterFehler: unknown
      const ausgang = await transaktionAusfuehren({
        sitzung,
        beginnen: async () => undefined,
        arbeiten: async () => {
          try {
            const roh = await als('service_role', `SELECT public.stripe_ereignis_verarbeiten(${sqlText(eingabe.ereignisId)}, ${sqlText(eingabe.ereignisTyp)}, ${identitaetSql(eingabe)}, ${sqlText(eingabe.fingerabdruck)}, ${sqlText(eingabe.status)}, ${sqlZeit(eingabe.gueltigAb)}, ${sqlZeit(eingabe.gueltigBis)}, ${sqlZeit(eingabe.anbieterStand)})`)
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
          } catch (fehler) {
            letzterFehler = fehler
            throw fehler
          }
        },
        commitSenden: async () => undefined,
        zurueckrollen: async () => {
          const sqlstate = sqlstateAusFehler(letzterFehler)
          const verbindungsfehler = !sqlstate || sqlstate === 'ECONNRESET' || sqlstate.startsWith('08') || sqlstate === '57P01' || sqlstate === '57P02' || sqlstate === '57P03'
          if (verbindungsfehler) return false
          try {
            await sql('SELECT 1')
            return true
          } catch {
            return false
          }
        },
      })
      if (!ausgang.ok) throw ausgang.fehler
      return ausgang.wert
    },
    sitzungWiederverwendenErlaubt: () => sitzungWiederverwendenErlaubt(sitzung),
    sitzungNeu: () => { sitzung = sitzungAnlegen() },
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
    snapshot = snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:01:00.000Z')
    const ende = stripeEreignis({ id: 'evt_nativ_ende' })
    ende.created = Math.floor(TEST_JETZT_MS / 1000) + 20
    assert.equal((await senden(ende)).ok, true)
    snapshot = snapshotMitVersion({ status: 'active' }, TEST_ANBIETER_STAND)
    const nachStand = await senden(stripeEreignis({ id: 'evt_nativ_1' }))
    assert.equal(nachStand.ok && nachStand.ausgang, 'WIEDERHOLUNG')
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_synthetisch_1'`), 'beendet')
    const anderes = stripeEreignis({ id: 'evt_nativ_1', object: stripeAboObjekt({ customer: 'cus_anders' }) })
    const konflikt = await senden(anderes)
    assert.equal(konflikt.ok, false)
    if (!konflikt.ok) assert.equal(konflikt.grund, 'WIDERSPRUCH')
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_synthetisch_1'`), 'beendet')
    snapshot = snapshotMitVersion()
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
    const statusVorher = await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_synthetisch_1'`)
    snapshot = snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:03:00.000Z')
    const fehlerEreignis = stripeEreignis({ id: 'evt_nativ_fehler' })
    fehlerEreignis.created = Math.floor(TEST_JETZT_MS / 1000) + 180
    const ausgang = await senden(fehlerEreignis)
    await sql(`DROP TRIGGER block_ereignis ON stripe_ereignis_private.ereignisse`)
    snapshot = snapshotMitVersion()
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) assert.equal(ausgang.grund, 'PERSISTENZ')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_fehler'`), '0')
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_synthetisch_1'`), statusVorher)
  })

  await t.test('ignorierte Widersprüche, fehlende Version und Portfehler bleiben geschlossen', async () => {
    const ignoriert = await senden(stripeEreignis({ id: 'evt_nativ_ignoriert', type: 'charge.succeeded' }))
    assert.equal(ignoriert.ok && ignoriert.ausgang, 'IGNORIERT')
    const ignoriertKonflikt = await senden(stripeEreignis({
      id: 'evt_nativ_ignoriert',
      type: 'charge.succeeded',
      object: stripeAboObjekt({ customer: 'cus_anders' }),
    }))
    assert.equal(ignoriertKonflikt.ok, false)
    if (!ignoriertKonflikt.ok) assert.equal(ignoriertKonflikt.grund, 'WIDERSPRUCH')

    snapshot = snapshotMitVersion({}, null)
    const ohneVersion = await senden(stripeEreignis({ id: 'evt_nativ_ohne_version' }))
    snapshot = snapshotMitVersion()
    assert.equal(ohneVersion.ok, false)
    if (!ohneVersion.ok) assert.equal(ohneVersion.grund, 'EVIDENZ')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_ohne_version'`), '0')

    snapshot = snapshotMitVersion({ status: 'active' }, '2026-12-15T11:00:00.000Z')
    const spaet = stripeEreignis({ id: 'evt_nativ_spaet' })
    spaet.created = Math.floor(TEST_JETZT_MS / 1000) + 240
    const spaetAusgang = await senden(spaet)
    snapshot = snapshotMitVersion()
    assert.equal(spaetAusgang.ok && spaetAusgang.uebernahme, 'VERALTET')
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_synthetisch_1'`), 'beendet')

    const riesig = stripeEreignis({ id: 'evt_nativ_zeit' })
    riesig.created = 1e20
    const roh = JSON.stringify(riesig)
    const zeit = await integrationLokalVerarbeiten({
      rohkoerper: roh,
      signaturKopf: stripeSignaturKopf(roh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports,
    })
    assert.equal(zeit.ok, false)
    if (!zeit.ok) assert.equal(zeit.grund, 'EREIGNIS')

    const lesenFehler = await integrationLokalVerarbeiten({
      rohkoerper: JSON.stringify(stripeEreignis({ id: 'evt_nativ_lesen' })),
      signaturKopf: stripeSignaturKopf(JSON.stringify(stripeEreignis({ id: 'evt_nativ_lesen' })), TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: {
        ...ports,
        ereignisLesen: async () => {
          throw new Error('Ereignisbuch nicht lesbar')
        },
      },
    })
    assert.equal(lesenFehler.ok, false)
    if (!lesenFehler.ok) assert.equal(lesenFehler.grund, 'PERSISTENZ')

    const bindungFehler = await integrationLokalVerarbeiten({
      rohkoerper: JSON.stringify(stripeEreignis({ id: 'evt_nativ_bindung' })),
      signaturKopf: stripeSignaturKopf(JSON.stringify(stripeEreignis({ id: 'evt_nativ_bindung' })), TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: {
        ...ports,
        identitaetLesen: async () => {
          throw new Error('Bindung nicht lesbar')
        },
      },
    })
    assert.equal(bindungFehler.ok, false)
    if (!bindungFehler.ok) assert.equal(bindungFehler.grund, 'PERSISTENZ')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id IN ('evt_nativ_lesen', 'evt_nativ_bindung', 'evt_nativ_zeit')`), '0')
  })

  await t.test('konkurrierender Widerspruch und verlorene Commit-Antwort bleiben ohne zweiten Stand', async () => {
    let n = 0
    const parallelPorts = {
      ...ports,
      anbieterStandLesen: async () => {
        n += 1
        return n === 1
          ? snapshotMitVersion({ status: 'active' }, '2026-12-15T12:04:00.000Z')
          : snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:05:00.000Z')
      },
    }
    const a = stripeEreignis({ id: 'evt_nativ_parallel' })
    const b = stripeEreignis({ id: 'evt_nativ_parallel', object: stripeAboObjekt({ id: 'sub_anders' }) })
    const rohA = JSON.stringify(a)
    const rohB = JSON.stringify(b)
    const antworten = await Promise.all([
      integrationLokalVerarbeiten({
        rohkoerper: rohA,
        signaturKopf: stripeSignaturKopf(rohA, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
        geheimnis: TEST_GEHEIMNIS,
        jetztMs: TEST_JETZT_MS,
        ports: parallelPorts,
      }),
      integrationLokalVerarbeiten({
        rohkoerper: rohB,
        signaturKopf: stripeSignaturKopf(rohB, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
        geheimnis: TEST_GEHEIMNIS,
        jetztMs: TEST_JETZT_MS,
        ports: parallelPorts,
      }),
    ])
    assert.equal(antworten.filter((ausgang) => ausgang.ok).length, 1)
    assert.equal(antworten.filter((ausgang) => !ausgang.ok).length, 1)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_parallel'`), '1')
    const gespeichertAbo = await sql(`SELECT abo_ref FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_parallel'`)
    const nachlauf = gespeichertAbo === 'sub_anders' ? a : b
    const nachlaufRoh = JSON.stringify(nachlauf)
    const nachlaufAusgang = await integrationLokalVerarbeiten({
      rohkoerper: nachlaufRoh,
      signaturKopf: stripeSignaturKopf(nachlaufRoh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: parallelPorts,
    })
    assert.equal(nachlaufAusgang.ok, false)
    if (!nachlaufAusgang.ok) assert.equal(nachlaufAusgang.grund, 'WIDERSPRUCH')

    let verloren = true
    const commitPorts = {
      ...ports,
      dauerhaftVerarbeiten: async (eingabe: VerarbeitungsEingabe) => {
        const ausgang = await ports.dauerhaftVerarbeiten(eingabe)
        if (verloren) {
          verloren = false
          const unbekannt = persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' })
          sitzungNachFehler(sitzung, unbekannt)
          throw unbekannt
        }
        return ausgang
      },
    }
    snapshot = snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:04:00.000Z')
    const commitEreignis = stripeEreignis({ id: 'evt_nativ_commit' })
    const commitRoh = JSON.stringify(commitEreignis)
    const commit = await integrationLokalVerarbeiten({
      rohkoerper: commitRoh,
      signaturKopf: stripeSignaturKopf(commitRoh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: commitPorts,
    })
    assert.equal(commit.ok, false)
    if (!commit.ok) {
      assert.equal(commit.grund, 'PERSISTENZ')
      assert.equal(commit.wiederaufnahme, true)
      assert.equal(commit.speicher, 'UNBEKANNT')
    }
    const gleicheSitzung = await integrationLokalVerarbeiten({
      rohkoerper: commitRoh,
      signaturKopf: stripeSignaturKopf(commitRoh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: commitPorts,
    })
    assert.equal(gleicheSitzung.ok, false)
    if (!gleicheSitzung.ok) assert.equal(gleicheSitzung.speicher, 'UNBEKANNT')
    sitzung = sitzungAnlegen()
    const wieder = await integrationLokalVerarbeiten({
      rohkoerper: commitRoh,
      signaturKopf: stripeSignaturKopf(commitRoh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: commitPorts,
    })
    snapshot = snapshotMitVersion()
    assert.equal(wieder.ok && wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_commit'`), '1')
  })

  await t.test('R2: Hash-Parität, Wiederholung ohne Anbieter und manipulierte Identität', async () => {
    const roh = JSON.stringify(stripeEreignis({ id: 'evt_nativ_1' }))
    const gelesen = ereignisIdentitaetLesen(roh)
    assert.equal(gelesen.ok, true)
    if (!gelesen.ok) return
    const werte = identitaetSqlWerte(gelesen.identitaet)
    const pgHash = await sql(`SELECT stripe_ereignis_private.ereignis_identitaet_bilden(${sqlText(gelesen.identitaet.ereignisId)}, ${sqlText(gelesen.identitaet.ereignisTyp)}, ${sqlText(werte.objektArt)}, ${sqlText(werte.objektArtLage)}, ${sqlText(werte.kunde)}, ${sqlText(werte.kundeLage)}, ${sqlText(werte.abo)}, ${sqlText(werte.aboLage)}, ${sqlZeit(werte.ereignisErstellt)}, ${sqlText(werte.statusRoh)}, ${sqlText(werte.statusRohLage)}, ${sqlZeit(werte.periodeAb)}, ${sqlText(werte.periodeAbLage)}, ${sqlZeit(werte.periodeBis)}, ${sqlText(werte.periodeBisLage)}, ${sqlBool(werte.cancelAtPeriodEnd)}, ${sqlText(werte.cancelAtPeriodEndLage)}, ${sqlText(werte.pauseCollectionLage)}, ${sqlText(werte.pauseVerhalten)}, ${sqlText(werte.pauseVerhaltenLage)}, ${sqlZeit(werte.pauseWiederaufnahme)}, ${sqlText(werte.pauseWiederaufnahmeLage)})`)
    assert.equal(pgHash, gelesen.hash)
    assert.equal(await sql(`SELECT ereignis_identitaet FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_1'`), gelesen.hash)
    const soll = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis()))
    assert.equal(soll.ok && soll.hash, IDENTITAET_SOLL_HASH_ABO)
    snapshot = null
    const wieder = await senden(stripeEreignis({ id: 'evt_nativ_1' }))
    snapshot = snapshotMitVersion()
    assert.equal(wieder.ok && wieder.ausgang, 'WIEDERHOLUNG')
    await sql(`UPDATE stripe_ereignis_private.ereignisse SET ereignis_identitaet = '${'a'.repeat(64)}' WHERE ereignis_id = 'evt_nativ_1'`)
    const hashKaputt = await senden(stripeEreignis({ id: 'evt_nativ_1' }))
    assert.equal(hashKaputt.ok, false)
    await sql(`UPDATE stripe_ereignis_private.ereignisse SET ereignis_identitaet = '${gelesen.hash}', status_roh = 'canceled' WHERE ereignis_id = 'evt_nativ_1'`)
    const felderKaputt = await senden(stripeEreignis({ id: 'evt_nativ_1' }))
    assert.equal(felderKaputt.ok, false)
    await sql(`UPDATE stripe_ereignis_private.ereignisse SET status_roh = 'active' WHERE ereignis_id = 'evt_nativ_1'`)
    await assert.rejects(
      () => als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_alt', 'customer.subscription.updated', '${'d'.repeat(64)}', 'cus_synthetisch_1', 'sub_synthetisch_1', 'aktiv', '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z', '2026-06-01T00:00:00Z')`),
      /does not exist|existiert nicht/,
    )
  })

  await t.test('R3: ignorierte Ereignisse ohne Snapshot-Version und belastbarer Transaktionsnachweis', async () => {
    const ignoriert = await senden(stripeEreignis({ id: 'evt_nativ_r3_ignoriert', type: 'charge.succeeded' }))
    assert.equal(ignoriert.ok && ignoriert.ausgang, 'IGNORIERT')
    assert.equal(await sql(`SELECT anbieter_stand IS NULL FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r3_ignoriert'`), 't')
    assert.equal(await sql(`SELECT ereignis_erstellt IS NOT NULL FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r3_ignoriert'`), 't')
    const wieder = await senden(stripeEreignis({ id: 'evt_nativ_r3_ignoriert', type: 'charge.succeeded' }))
    assert.equal(wieder.ok && wieder.ausgang, 'WIEDERHOLUNG')
    const zeit = stripeEreignis({ id: 'evt_nativ_r3_ignoriert', type: 'charge.succeeded' })
    zeit.created = Math.floor(TEST_JETZT_MS / 1000) + 33
    const konflikt = await senden(zeit)
    assert.equal(konflikt.ok, false)
    if (!konflikt.ok) assert.equal(konflikt.grund, 'WIDERSPRUCH')

    const fake = stripeEreignis({ id: 'evt_nativ_r3_fake', type: 'charge.succeeded' })
    const fakeRoh = JSON.stringify(fake)
    const gelesen = ereignisIdentitaetLesen(fakeRoh)
    assert.equal(gelesen.ok, true)
    if (!gelesen.ok) return
    const fakeEingabe = {
      ereignisId: gelesen.identitaet.ereignisId,
      ereignisTyp: gelesen.identitaet.ereignisTyp,
      kunde: 'cus_synthetisch_1',
      abo: 'sub_synthetisch_1',
      status: null,
      gueltigAb: null,
      gueltigBis: null,
      anbieterStand: gelesen.identitaet.ereignisErstellt,
      fingerabdruck: await finger({
        ereignisId: gelesen.identitaet.ereignisId,
        ereignisTyp: gelesen.identitaet.ereignisTyp,
        kunde: 'cus_synthetisch_1',
        abo: 'sub_synthetisch_1',
        status: null,
        gueltigAb: null,
        gueltigBis: null,
        anbieterStand: gelesen.identitaet.ereignisErstellt,
      }),
      jetztMs: TEST_JETZT_MS,
      ereignisIdentitaet: gelesen.hash,
      identitaet: gelesen.identitaet,
    }
    await assert.rejects(() => ports.dauerhaftVerarbeiten(fakeEingabe))
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r3_fake'`), '0')

    const resetPorts = {
      ...ports,
      dauerhaftVerarbeiten: async (eingabe: VerarbeitungsEingabe) => {
        await ports.dauerhaftVerarbeiten(eingabe)
        const unbekannt = persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' })
        sitzungNachFehler(sitzung, unbekannt)
        const fehler = new Error('read ECONNRESET') as Error & { code: string }
        fehler.code = 'ECONNRESET'
        throw fehler
      },
    }
    snapshot = snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:05:00.000Z')
    const resetRoh = JSON.stringify(stripeEreignis({ id: 'evt_nativ_r3_reset' }))
    const reset = await integrationLokalVerarbeiten({
      rohkoerper: resetRoh,
      signaturKopf: stripeSignaturKopf(resetRoh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: resetPorts,
    })
    snapshot = snapshotMitVersion()
    assert.equal(reset.ok, false)
    if (!reset.ok) {
      assert.equal(reset.speicher, 'UNBEKANNT')
      assert.equal(reset.geschrieben, null)
      assert.equal(reset.wiederaufnahme, true)
    }
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r3_reset'`), '1')
    const gleicheSitzung = await integrationLokalVerarbeiten({
      rohkoerper: resetRoh,
      signaturKopf: stripeSignaturKopf(resetRoh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: resetPorts,
    })
    assert.equal(gleicheSitzung.ok, false)
    if (!gleicheSitzung.ok) assert.equal(gleicheSitzung.speicher, 'UNBEKANNT')
    sitzung = sitzungAnlegen()
    const wiederaufnahme = await integrationLokalVerarbeiten({
      rohkoerper: resetRoh,
      signaturKopf: stripeSignaturKopf(resetRoh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports,
    })
    assert.equal(wiederaufnahme.ok && wiederaufnahme.ausgang, 'WIEDERHOLUNG')

    const ohneRollback = persistenzFehlerNachSchreibport({ code: 'JT001' })
    assert.equal(ohneRollback.code, 'UNBEKANNT')
    const ohneSqlstate = persistenzFehlerNachSchreibport(Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }))
    assert.equal(ohneSqlstate.code, 'UNBEKANNT')
  })

  await t.test('R4: Rollback-Nachweis nur nach tatsächlicher Transaktion', async () => {
    assert.equal('rollbackNachweisBestaetigen' in PersistenzFehlerModul, false)
    assert.equal('persistenzFehlerNachRollback' in PersistenzFehlerModul, false)
    const ohneTransaktion = persistenzFehlerNachSchreibport(
      persistenzFehlerErzeugen({ code: 'WIDERSPRUCH', phase: 'VOR_COMMIT', sqlstate: 'JT001' }),
    )
    assert.equal(ohneTransaktion.code, 'UNBEKANNT')

    const nachweisRoh = JSON.stringify(stripeEreignis({ id: 'evt_nativ_r4_nachweis' }))
    const nachweisGelesen = ereignisIdentitaetLesen(nachweisRoh)
    assert.equal(nachweisGelesen.ok, true)
    if (!nachweisGelesen.ok) return
    let rollbackFehler: unknown
    try {
      await ports.dauerhaftVerarbeiten({
        ereignisId: nachweisGelesen.identitaet.ereignisId,
        ereignisTyp: nachweisGelesen.identitaet.ereignisTyp,
        kunde: 'cus_synthetisch_1',
        abo: 'sub_synthetisch_1',
        status: 'aktiv',
        gueltigAb: '2026-01-01T00:00:00.000Z',
        gueltigBis: '2026-06-01T00:00:00.000Z',
        anbieterStand: TEST_ANBIETER_STAND,
        fingerabdruck: 'kein-gueltiger-fingerabdruck',
        jetztMs: TEST_JETZT_MS,
        ereignisIdentitaet: nachweisGelesen.hash,
        identitaet: nachweisGelesen.identitaet,
      })
    } catch (fehler) {
      rollbackFehler = fehler
    }
    assert.ok(rollbackFehler && typeof rollbackFehler === 'object')
    assert.equal(Object.isFrozen(rollbackFehler), true)
    assert.throws(() => {
      ;(rollbackFehler as { code: string }).code = 'UNBEKANNT'
    })
    const kopie = persistenzFehlerNachSchreibport({ ...(rollbackFehler as object) })
    assert.equal(kopie.code, 'UNBEKANNT')
    const bestaetigt = persistenzFehlerNachSchreibport(rollbackFehler)
    assert.equal(bestaetigt.speicher, 'UNVERAENDERT')
    assert.equal(bestaetigt.geschrieben, false)
    const wiederverwendet = persistenzFehlerNachSchreibport(rollbackFehler)
    assert.equal(wiederverwendet.code, 'UNBEKANNT')

    const fremdQuelle = stripeEreignis({ id: 'evt_nativ_r4_fremd_quelle' })
    const fremdRoh = JSON.stringify(fremdQuelle)
    const fremdGelesen = ereignisIdentitaetLesen(fremdRoh)
    assert.equal(fremdGelesen.ok, true)
    if (!fremdGelesen.ok) return
    let fremderNachweis: unknown
    try {
      await ports.dauerhaftVerarbeiten({
        ereignisId: fremdGelesen.identitaet.ereignisId,
        ereignisTyp: fremdGelesen.identitaet.ereignisTyp,
        kunde: 'cus_synthetisch_1',
        abo: 'sub_synthetisch_1',
        status: 'aktiv',
        gueltigAb: '2026-01-01T00:00:00.000Z',
        gueltigBis: '2026-06-01T00:00:00.000Z',
        anbieterStand: TEST_ANBIETER_STAND,
        fingerabdruck: 'kein-gueltiger-fingerabdruck',
        jetztMs: TEST_JETZT_MS,
        ereignisIdentitaet: fremdGelesen.hash,
        identitaet: fremdGelesen.identitaet,
      })
    } catch (fehler) {
      fremderNachweis = fehler
    }
    assert.ok(fremderNachweis)
    const commitPorts = {
      ...ports,
      dauerhaftVerarbeiten: async (eingabe: VerarbeitungsEingabe) => {
        await ports.dauerhaftVerarbeiten(eingabe)
        throw fremderNachweis
      },
    }
    snapshot = snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:05:00.000Z')
    const commitRoh = JSON.stringify(stripeEreignis({ id: 'evt_nativ_r4_fremd' }))
    const commit = await integrationLokalVerarbeiten({
      rohkoerper: commitRoh,
      signaturKopf: stripeSignaturKopf(commitRoh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: commitPorts,
    })
    snapshot = snapshotMitVersion()
    assert.equal(commit.ok, false)
    if (!commit.ok) {
      assert.equal(commit.speicher, 'UNBEKANNT')
      assert.equal(commit.geschrieben, null)
      assert.equal(commit.wiederaufnahme, true)
    }
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r4_fremd'`), '1')

    const rollbackRoh = JSON.stringify(stripeEreignis({ id: 'evt_nativ_r4_rollback' }))
    const rollbackGelesen = ereignisIdentitaetLesen(rollbackRoh)
    assert.equal(rollbackGelesen.ok, true)
    if (!rollbackGelesen.ok) return
    await assert.rejects(
      () => ports.dauerhaftVerarbeiten({
        ereignisId: rollbackGelesen.identitaet.ereignisId,
        ereignisTyp: rollbackGelesen.identitaet.ereignisTyp,
        kunde: 'cus_synthetisch_1',
        abo: 'sub_synthetisch_1',
        status: 'aktiv',
        gueltigAb: '2026-01-01T00:00:00.000Z',
        gueltigBis: '2026-06-01T00:00:00.000Z',
        anbieterStand: TEST_ANBIETER_STAND,
        fingerabdruck: 'kein-gueltiger-fingerabdruck',
        jetztMs: TEST_JETZT_MS,
        ereignisIdentitaet: rollbackGelesen.hash,
        identitaet: rollbackGelesen.identitaet,
      }),
      (fehler: unknown) => {
        const geprueft = persistenzFehlerNachSchreibport(fehler)
        assert.equal(geprueft.speicher, 'UNVERAENDERT')
        assert.equal(geprueft.geschrieben, false)
        return true
      },
    )
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r4_rollback'`), '0')
  })

  await t.test('Paket bleibt unangewendet ausserhalb dieses Wegwerf-Clusters', async () => {
    assert.equal(await sql(`SELECT to_regnamespace('stripe_ereignis_private') IS NOT NULL`), 't')
    const env = Object.keys(process.env).filter((name) => /^(DATABASE_URL|SUPABASE_.*URL|POSTGRES)/i.test(name))
    assert.deepEqual(env, [])
  })
})
