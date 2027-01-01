// Echtes PostgreSQL im eigenen Wegwerf-Cluster. Nie gegen eine gehostete Datenbank.
import assert from 'node:assert/strict'
import { execFile, execFileSync, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { randomUUID } from 'node:crypto'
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
  TEST_KUNDE,
  TEST_PERIODE_ENDE,
  TEST_PERIODE_START,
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
  persistenzFehlerPruefen,
  schreibvorgangKontextAnlegen,
  sitzungAnlegen,
  sitzungNachFehler,
  sitzungWiederverwendenErlaubt,
  type PersistenzCode,
  type PersistenzFehler,
  type PersistenzPhase,
  type SchreibvorgangKontext,
  type SitzungLage,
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

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((fertig) => {
    resolve = fertig
  })
  return { promise, resolve }
}

type NativerKanalAusgang =
  | { ok: true; text: string }
  | { ok: false; sqlstate: string | null; text: string }

type NativerTransaktionskanal = {
  befehl: (sql: string) => Promise<NativerKanalAusgang>
}

type PsqlSitzung = {
  kanal: NativerTransaktionskanal
  schliessen: () => void
}

const echteTransaktionskanaele = new WeakSet<NativerTransaktionskanal>()

type KontextLage = 'OFFEN' | 'LAUFEND' | 'ROLLBACK_BEREIT' | 'NACHWEIS' | 'GESCHLOSSEN'

type NachweisEintrag = {
  kontext: SchreibvorgangKontext
  verbraucht: boolean
}

const kontextLagen = new WeakMap<SchreibvorgangKontext, KontextLage>()
const rollbackNachweise = new WeakMap<object, NachweisEintrag>()
const SQLSTATE_CODE: Record<string, PersistenzCode> = {
  JT001: 'WIDERSPRUCH',
  JT002: 'ZUORDNUNG',
  JT003: 'EVIDENZ',
}

function sqlstateLesen(wert: unknown): string | null {
  if (!wert || typeof wert !== 'object' || !('code' in wert) || typeof (wert as { code: unknown }).code !== 'string') return null
  return (wert as { code: string }).code
}

function unbekannt(phase: PersistenzPhase, sqlstate: string | null = null): PersistenzFehler {
  return persistenzFehlerPruefen({
    name: 'PersistenzFehler',
    code: 'UNBEKANNT',
    speicher: 'UNBEKANNT',
    wiederaufnahme: true,
    geschrieben: null,
    sqlstate,
    phase,
  })
}

function kontextLage(kontext: SchreibvorgangKontext | null | undefined): KontextLage | null {
  if (!kontext || typeof kontext !== 'object') return null
  return kontextLagen.get(kontext) ?? null
}

function kontextSchliessen(kontext: SchreibvorgangKontext): void {
  if (kontextLagen.has(kontext)) kontextLagen.set(kontext, 'GESCHLOSSEN')
}

function schreibvorgangBeginnen(kontext: SchreibvorgangKontext): boolean {
  if (!kontext || typeof kontext !== 'object' || !Object.isFrozen(kontext)) return false
  const lage = kontextLage(kontext)
  if (lage === null) {
    kontextLagen.set(kontext, 'LAUFEND')
    return true
  }
  if (lage !== 'OFFEN') return false
  kontextLagen.set(kontext, 'LAUFEND')
  return true
}

function schreibvorgangNachCommitSchliessen(kontext: SchreibvorgangKontext): void {
  kontextSchliessen(kontext)
}

function schreibvorgangRollbackBereitstellen(kontext: SchreibvorgangKontext): boolean {
  if (kontextLage(kontext) !== 'LAUFEND') return false
  kontextLagen.set(kontext, 'ROLLBACK_BEREIT')
  return true
}

function schreibvorgangUnbekanntSchliessen(
  kontext: SchreibvorgangKontext,
  sitzung: SitzungLage,
  phase: PersistenzPhase,
  fehler: unknown,
): PersistenzFehler {
  const unbekanntFehler = unbekannt(phase === 'VOR_COMMIT' ? 'COMMIT_GESENDET' : phase, sqlstateLesen(fehler))
  kontextSchliessen(kontext)
  sitzungNachFehler(sitzung, unbekanntFehler)
  return unbekanntFehler
}

function nachweisAusstellen(fehler: PersistenzFehler, kontext: SchreibvorgangKontext): PersistenzFehler {
  if (kontextLage(kontext) !== 'ROLLBACK_BEREIT') {
    return unbekannt(fehler.phase, fehler.sqlstate)
  }
  const geprueft = persistenzFehlerPruefen(fehler)
  if (geprueft.speicher !== 'UNVERAENDERT' || (geprueft.phase !== 'LESEN' && geprueft.phase !== 'VOR_COMMIT')) {
    kontextSchliessen(kontext)
    return unbekannt(geprueft.phase, geprueft.sqlstate)
  }
  rollbackNachweise.set(geprueft, { kontext, verbraucht: false })
  kontextLagen.set(kontext, 'NACHWEIS')
  return geprueft
}

function persistenzFehlerNachBestaetigtemRollback(wert: unknown, kontext: SchreibvorgangKontext): PersistenzFehler {
  if (wert && typeof wert === 'object' && (wert as PersistenzFehler).name === 'PersistenzFehler') {
    const geprueft = persistenzFehlerPruefen(wert)
    if (geprueft.code === 'UNBEKANNT') {
      kontextSchliessen(kontext)
      return geprueft
    }
    return nachweisAusstellen(persistenzFehlerErzeugen({
      code: geprueft.code,
      phase: 'VOR_COMMIT',
      sqlstate: geprueft.sqlstate,
    }), kontext)
  }
  const sqlstate = sqlstateLesen(wert)
  const bekannt = sqlstate ? SQLSTATE_CODE[sqlstate] : undefined
  if (bekannt) {
    return nachweisAusstellen(persistenzFehlerErzeugen({ code: bekannt, phase: 'VOR_COMMIT', sqlstate }), kontext)
  }
  return nachweisAusstellen(persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT', sqlstate }), kontext)
}

function persistenzFehlerNachAdapterRollback(
  wert: unknown,
  kontext: SchreibvorgangKontext,
): PersistenzFehler {
  if (kontextLage(kontext) !== 'ROLLBACK_BEREIT') {
    kontextSchliessen(kontext)
    return unbekannt('COMMIT_GESENDET', sqlstateLesen(wert))
  }
  return persistenzFehlerNachBestaetigtemRollback(wert, kontext)
}

function nativerSchreibfehlerPruefen(
  wert: unknown,
  kontext?: SchreibvorgangKontext | null,
): PersistenzFehler {
  if (!wert || typeof wert !== 'object' || !Object.isFrozen(wert)) {
    const sqlstate = sqlstateLesen(wert)
    const phase = wert && typeof wert === 'object' && typeof (wert as PersistenzFehler).phase === 'string'
      ? (wert as PersistenzFehler).phase
      : 'COMMIT_GESENDET'
    return unbekannt(phase === 'LESEN' ? 'COMMIT_GESENDET' : phase, sqlstate)
  }
  const eintrag = rollbackNachweise.get(wert)
  const lage = kontextLage(kontext)
  if (
    !eintrag
    || eintrag.verbraucht
    || !kontext
    || eintrag.kontext !== kontext
    || lage !== 'NACHWEIS'
  ) {
    const sqlstate = sqlstateLesen(wert)
    const phase = typeof (wert as PersistenzFehler).phase === 'string'
      ? (wert as PersistenzFehler).phase
      : 'COMMIT_GESENDET'
    return unbekannt(phase === 'LESEN' ? 'COMMIT_GESENDET' : phase, sqlstate)
  }
  const geprueft = persistenzFehlerPruefen(wert)
  if (geprueft.speicher !== 'UNVERAENDERT') return unbekannt(geprueft.phase, geprueft.sqlstate)
  eintrag.verbraucht = true
  kontextSchliessen(kontext)
  return geprueft
}

async function nativerAdapterSchreiben<T>(eingabe: {
  kontext: SchreibvorgangKontext
  sitzung: SitzungLage
  kanal: NativerTransaktionskanal
  schreiben: () => Promise<T>
  commitSenden?: () => Promise<void>
  nachBeginn?: () => Promise<void>
}): Promise<T> {
  if (
    !echteTransaktionskanaele.has(eingabe.kanal)
    || !sitzungWiederverwendenErlaubt(eingabe.sitzung)
    || !schreibvorgangBeginnen(eingabe.kontext)
  ) {
    throw persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' })
  }
  let phase: PersistenzFehler['phase'] = 'VOR_COMMIT'
  let begonnenOk = false
  try {
    const begonnen = await eingabe.kanal.befehl('BEGIN')
    if (!begonnen.ok) {
      throw persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET', sqlstate: begonnen.sqlstate })
    }
    begonnenOk = true
    if (eingabe.nachBeginn) await eingabe.nachBeginn()
    const wert = await eingabe.schreiben()
    phase = 'COMMIT_GESENDET'
    if (eingabe.commitSenden) await eingabe.commitSenden()
    else {
      const commit = await eingabe.kanal.befehl('COMMIT')
      if (!commit.ok) {
        throw persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET', sqlstate: commit.sqlstate })
      }
    }
    phase = 'NACH_COMMIT'
    schreibvorgangNachCommitSchliessen(eingabe.kontext)
    return wert
  } catch (fehler) {
    if (phase === 'VOR_COMMIT' && begonnenOk) {
      let zurueck = false
      try {
        const rollback = await eingabe.kanal.befehl('ROLLBACK')
        zurueck = rollback.ok
      } catch {
        zurueck = false
      }
      if (zurueck && schreibvorgangRollbackBereitstellen(eingabe.kontext)) {
        const typisiert = persistenzFehlerNachAdapterRollback(fehler, eingabe.kontext)
        sitzungNachFehler(eingabe.sitzung, typisiert)
        throw typisiert
      }
    }
    throw schreibvorgangUnbekanntSchliessen(
      eingabe.kontext,
      eingabe.sitzung,
      phase === 'VOR_COMMIT' ? 'COMMIT_GESENDET' : phase,
      fehler,
    )
  }
}

function psqlSitzungOeffnen(
  psql: string,
  cluster: Cluster,
): PsqlSitzung {
  const env = { ...process.env }
  for (const key of Object.keys(env)) if (/^(PG|PSQL)/.test(key)) delete env[key]
  const kind = spawn(psql, [
    '-X', '-q', '-A', '-t',
    '-v', 'ON_ERROR_STOP=0',
    '-v', 'VERBOSITY=verbose',
    '-h', cluster.socket, '-p', '5432', '-U', cluster.user, '-d', 'postgres',
  ], { env, stdio: ['pipe', 'pipe', 'pipe'] }) as ChildProcessWithoutNullStreams
  let stdout = ''
  let stderr = ''
  kind.stdout.setEncoding('utf8')
  kind.stderr.setEncoding('utf8')
  kind.stdout.on('data', (teil: string) => { stdout += teil })
  kind.stderr.on('data', (teil: string) => { stderr += teil })
  let kette = Promise.resolve()
  const befehl = (sql: string) => {
    const lauf = kette.then(async () => {
      const marke = randomUUID().replaceAll('-', '')
      const start = `__S3B_${marke}__`
      const ende = `__S3E_${marke}__`
      const vorherOut = stdout.length
      const vorherErr = stderr.length
      kind.stdin.write(`\\echo ${start}\n${sql};\n\\echo ${ende}\n`)
      const begonnen = Date.now()
      while (!stdout.slice(vorherOut).includes(ende)) {
        if (Date.now() - begonnen > 15_000) throw new Error('psql_sitzung_timeout')
        await new Promise((fertig) => setTimeout(fertig, 10))
      }
      const out = stdout.slice(vorherOut)
      const err = stderr.slice(vorherErr)
      const startIdx = out.indexOf(start)
      const endeIdx = out.indexOf(ende)
      const text = out.slice(startIdx + start.length, endeIdx).trim()
      const sqlstateTreffer = err.match(/SQLSTATE:\s*([A-Z0-9]{5})/) ?? err.match(/ERROR:\s+([A-Z0-9]{5}):/)
      if (err.includes('ERROR:') || sqlstateTreffer) {
        return { ok: false as const, sqlstate: sqlstateTreffer?.[1] ?? null, text: `${text}\n${err}`.trim() }
      }
      return { ok: true as const, text }
    })
    kette = lauf.then(() => undefined, () => undefined)
    return lauf
  }
  const kanal = { befehl }
  echteTransaktionskanaele.add(kanal)
  return {
    kanal,
    schliessen: () => {
      try { kind.stdin.end() } catch { /* already closed */ }
      try { kind.kill() } catch { /* already stopped */ }
    },
  }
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
  let schreibSitzung = psqlSitzungOeffnen(bins.psql, cluster)
  t.after(() => schreibSitzung.schliessen())
  let antwortVerloren = false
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
    schreibadapter: {
      dauerhaftVerarbeiten: async (eingabe: VerarbeitungsEingabe, kontext?: SchreibvorgangKontext) => {
        const vorgang = kontext ?? schreibvorgangKontextAnlegen()
        return nativerAdapterSchreiben({
          kontext: vorgang,
          sitzung,
          kanal: schreibSitzung.kanal,
          schreiben: async () => {
            const rolle = await schreibSitzung.kanal.befehl(`SET ROLE service_role; SET request.jwt.claims = '{"role":"service_role"}'`)
            if (!rolle.ok) {
              const fehler = new Error(rolle.text) as Error & { code: string | null }
              fehler.code = rolle.sqlstate
              throw fehler
            }
            const geschrieben = await schreibSitzung.kanal.befehl(
              `SELECT public.stripe_ereignis_verarbeiten(${sqlText(eingabe.ereignisId)}, ${sqlText(eingabe.ereignisTyp)}, ${identitaetSql(eingabe)}, ${sqlText(eingabe.fingerabdruck)}, ${sqlText(eingabe.status)}, ${sqlZeit(eingabe.gueltigAb)}, ${sqlZeit(eingabe.gueltigBis)}, ${sqlZeit(eingabe.anbieterStand)})`,
            )
            if (!geschrieben.ok) {
              const fehler = new Error(geschrieben.text) as Error & { code: string | null }
              fehler.code = geschrieben.sqlstate
              throw fehler
            }
            const gelesen = JSON.parse(geschrieben.text) as {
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
          commitSenden: async () => {
            const commit = await schreibSitzung.kanal.befehl('COMMIT')
            if (!commit.ok) {
              const fehler = new Error(commit.text) as Error & { code: string | null }
              fehler.code = commit.sqlstate
              throw fehler
            }
            if (antwortVerloren) {
              antwortVerloren = false
              throw persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' })
            }
          },
        })
      },
      schreibfehlerPruefen: nativerSchreibfehlerPruefen,
    },
    sitzungWiederverwendenErlaubt: () => sitzungWiederverwendenErlaubt(sitzung),
    sitzungNeu: () => {
      sitzung = sitzungAnlegen()
      schreibSitzung.schliessen()
      schreibSitzung = psqlSitzungOeffnen(bins.psql, cluster)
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

  // Beide Snapshots waren beim signierten Eingang aktiv. Erst die echte Clusterzeit
  // unterscheidet bei der Verarbeitung die laufende von der abgelaufenen Periode.
  const clusterSekunde = Number(await sql('SELECT floor(extract(epoch FROM clock_timestamp()))'))
  assert.ok(Number.isSafeInteger(clusterSekunde) && clusterSekunde > 0)
  const periodeVerarbeiten = async (abo: string, bis: number) => {
    const ab = clusterSekunde - 86_400
    const eingang = clusterSekunde - 120
    assert.equal(await als('service_role', `SELECT public.stripe_identitaet_binden(
      ${sqlText(konto)}, ${sqlText(TEST_KUNDE)}, ${sqlText(abo)})`), 'GEBUNDEN')
    const objekt = stripeAboObjekt({ id: abo, current_period_start: ab, current_period_end: bis })
    const ereignis = stripeEreignis({ id: `evt_${abo}`, object: objekt })
    ereignis.created = eingang
    const rohkoerper = JSON.stringify(ereignis)
    const stand = snapshotMitVersion(
      { id: abo, currentPeriodStart: ab, currentPeriodEnd: bis },
      new Date(eingang * 1000).toISOString(),
    )
    const ausgang = await integrationLokalVerarbeiten({
      rohkoerper,
      signaturKopf: stripeSignaturKopf(rohkoerper, TEST_GEHEIMNIS, eingang),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: eingang * 1000,
      ports: { ...ports, anbieterStandLesen: async () => stand },
    })
    assert.equal(ausgang.ok, true)
    assert.equal(ausgang.ok && ausgang.ausgang, 'VERARBEITET')
    assert.equal(ausgang.ereignisGeschrieben, true)
    assert.equal(ausgang.aboGeaendert, true)
    assert.equal(ausgang.uebernahme, 'UEBERNOMMEN')
    assert.equal(ausgang.produktberechtigt, false)
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = ${sqlText(abo)}
      AND gueltig_ab = to_timestamp(${ab}) AND gueltig_bis = to_timestamp(${bis})`), 'aktiv')
    return ausgang
  }

  await t.test('gültige Signatur verbindet Eingang und dauerhaften Vertrag mit aktuell gültiger Periode', async () => {
    const ausgang = await periodeVerarbeiten('sub_nativ_laufend', clusterSekunde + 86_400)
    assert.equal(ausgang.ok && ausgang.aboGueltig, true)
  })

  await t.test('eine seit dem Eingang abgelaufene Periode ist trotz aktivem Anbieterstatus ungültig', async () => {
    const ausgang = await periodeVerarbeiten('sub_nativ_abgelaufen', clusterSekunde - 60)
    assert.equal(ausgang.ok && ausgang.aboGueltig, false)
  })

  await t.test('historischer Identitätsvektor für Wiederholung und Hash-Parität bleibt unverändert', async () => {
    const ausgang = await senden(stripeEreignis({ id: 'evt_nativ_1' }))
    assert.equal(ausgang.ok, true)
    assert.equal(ausgang.ok && ausgang.ausgang, 'VERARBEITET')
    assert.equal(ausgang.produktberechtigt, false)
    const gespeichert = await ports.ereignisLesen('evt_nativ_1')
    assert.equal(gespeichert?.gueltigAb, new Date(TEST_PERIODE_START * 1000).toISOString())
    assert.equal(gespeichert?.gueltigBis, new Date(TEST_PERIODE_ENDE * 1000).toISOString())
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
      schreibadapter: {
        ...ports.schreibadapter,
        dauerhaftVerarbeiten: async (eingabe: VerarbeitungsEingabe) => {
          const ausgang = await ports.schreibadapter.dauerhaftVerarbeiten(eingabe)
          if (verloren) {
            verloren = false
            const unbekannt = persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' })
            sitzungNachFehler(sitzung, unbekannt)
            throw unbekannt
          }
          return ausgang
        },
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
    const fakeKontext = schreibvorgangKontextAnlegen()
    await assert.rejects(() => ports.schreibadapter.dauerhaftVerarbeiten(fakeEingabe, fakeKontext))
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r3_fake'`), '0')

    const resetPorts = {
      ...ports,
      schreibadapter: {
        ...ports.schreibadapter,
        dauerhaftVerarbeiten: async (eingabe: VerarbeitungsEingabe) => {
          await ports.schreibadapter.dauerhaftVerarbeiten(eingabe)
          const unbekannt = persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' })
          sitzungNachFehler(sitzung, unbekannt)
          const fehler = new Error('read ECONNRESET') as Error & { code: string }
          fehler.code = 'ECONNRESET'
          throw fehler
        },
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

    const ohneRollback = persistenzFehlerNachSchreibport({ code: 'JT001' }, schreibvorgangKontextAnlegen())
    assert.equal(ohneRollback.code, 'UNBEKANNT')
    const ohneSqlstate = persistenzFehlerNachSchreibport(Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }), schreibvorgangKontextAnlegen())
    assert.equal(ohneSqlstate.code, 'UNBEKANNT')
  })

  await t.test('R4: Rollback-Nachweis nur nach tatsächlicher Transaktion', async () => {
    assert.equal('rollbackNachweisBestaetigen' in PersistenzFehlerModul, false)
    assert.equal('persistenzFehlerNachRollback' in PersistenzFehlerModul, false)
    assert.equal('transaktionAusfuehren' in PersistenzFehlerModul, false)
    assert.equal('speicherSchreibvorgangAusfuehren' in PersistenzFehlerModul, false)
    assert.equal('nativerSchreibvorgangAusfuehren' in PersistenzFehlerModul, false)
    const ohneTransaktion = persistenzFehlerNachSchreibport(
      persistenzFehlerErzeugen({ code: 'WIDERSPRUCH', phase: 'VOR_COMMIT', sqlstate: 'JT001' }),
      schreibvorgangKontextAnlegen(),
    )
    assert.equal(ohneTransaktion.code, 'UNBEKANNT')

    const nachweisRoh = JSON.stringify(stripeEreignis({ id: 'evt_nativ_r4_nachweis' }))
    const nachweisGelesen = ereignisIdentitaetLesen(nachweisRoh)
    assert.equal(nachweisGelesen.ok, true)
    if (!nachweisGelesen.ok) return
    const nachweisKontext = schreibvorgangKontextAnlegen()
    let rollbackFehler: unknown
    try {
      await ports.schreibadapter.dauerhaftVerarbeiten({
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
      }, nachweisKontext)
    } catch (fehler) {
      rollbackFehler = fehler
    }
    assert.ok(rollbackFehler && typeof rollbackFehler === 'object')
    assert.equal(Object.isFrozen(rollbackFehler), true)
    assert.throws(() => {
      ;(rollbackFehler as { code: string }).code = 'UNBEKANNT'
    })
    const kopie = nativerSchreibfehlerPruefen({ ...(rollbackFehler as object) }, nachweisKontext)
    assert.equal(kopie.code, 'UNBEKANNT')
    const bestaetigt = nativerSchreibfehlerPruefen(rollbackFehler, nachweisKontext)
    assert.equal(bestaetigt.speicher, 'UNVERAENDERT')
    assert.equal(bestaetigt.geschrieben, false)
    const wiederverwendet = nativerSchreibfehlerPruefen(rollbackFehler, nachweisKontext)
    assert.equal(wiederverwendet.code, 'UNBEKANNT')

    const fremdQuelle = stripeEreignis({ id: 'evt_nativ_r4_fremd_quelle' })
    const fremdRoh = JSON.stringify(fremdQuelle)
    const fremdGelesen = ereignisIdentitaetLesen(fremdRoh)
    assert.equal(fremdGelesen.ok, true)
    if (!fremdGelesen.ok) return
    const fremdKontext = schreibvorgangKontextAnlegen()
    let fremderNachweis: unknown
    try {
      await ports.schreibadapter.dauerhaftVerarbeiten({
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
      }, fremdKontext)
    } catch (fehler) {
      fremderNachweis = fehler
    }
    assert.ok(fremderNachweis)
    const commitPorts = {
      ...ports,
      schreibadapter: {
        ...ports.schreibadapter,
        dauerhaftVerarbeiten: async (eingabe: VerarbeitungsEingabe, kontext?: SchreibvorgangKontext) => {
          await ports.schreibadapter.dauerhaftVerarbeiten(eingabe, kontext)
          throw fremderNachweis
        },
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
    const rollbackKontext = schreibvorgangKontextAnlegen()
    await assert.rejects(
      () => ports.schreibadapter.dauerhaftVerarbeiten({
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
      }, rollbackKontext),
      (fehler: unknown) => {
        const geprueft = nativerSchreibfehlerPruefen(fehler, rollbackKontext)
        assert.equal(geprueft.speicher, 'UNVERAENDERT')
        assert.equal(geprueft.geschrieben, false)
        return true
      },
    )
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r4_rollback'`), '0')
  })

  await t.test('R5: native Vorgangsbindung, Kanalrollback und G01–G07', async () => {
    const fingerFalsch = async (id: string) => {
      const gelesen = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis({ id })))
      assert.equal(gelesen.ok, true)
      if (!gelesen.ok) throw new Error('identitaet')
      return {
        ereignisId: gelesen.identitaet.ereignisId,
        ereignisTyp: gelesen.identitaet.ereignisTyp,
        kunde: 'cus_synthetisch_1',
        abo: 'sub_synthetisch_1',
        status: 'aktiv',
        gueltigAb: '2026-01-01T00:00:00.000Z',
        gueltigBis: '2026-06-01T00:00:00.000Z',
        anbieterStand: TEST_ANBIETER_STAND,
        fingerabdruck: 'kein-gueltiger-fingerabdruck',
        jetztMs: TEST_JETZT_MS,
        ereignisIdentitaet: gelesen.hash,
        identitaet: gelesen.identitaet,
      } satisfies VerarbeitungsEingabe
    }
    const rollbackNativ = async (id: string, sitzungLokal: PsqlSitzung, bereit?: () => void, warten?: Promise<void>) => {
      const kontext = schreibvorgangKontextAnlegen()
      try {
        await nativerAdapterSchreiben({
          kontext,
          sitzung: sitzungAnlegen(),
          kanal: sitzungLokal.kanal,
          nachBeginn: async () => {
            bereit?.()
            if (warten) await warten
          },
          schreiben: async () => {
            const geschrieben = await sitzungLokal.kanal.befehl(
              `SET ROLE service_role; SELECT public.stripe_ereignis_verarbeiten(${sqlText(id)}, 'customer.subscription.updated', ${identitaetSql(await fingerFalsch(id))}, 'kein-gueltiger-fingerabdruck', 'aktiv', '2026-01-01T00:00:00.000Z'::timestamptz, '2026-06-01T00:00:00.000Z'::timestamptz, '${TEST_ANBIETER_STAND}'::timestamptz)`,
            )
            if (!geschrieben.ok) {
              const fehler = new Error(geschrieben.text) as Error & { code: string | null }
              fehler.code = geschrieben.sqlstate
              throw fehler
            }
            return geschrieben.text
          },
        })
        throw new Error('Rollback erwartet')
      } catch (fehler) {
        return { kontext, fehler }
      }
    }

    const aBereit = deferred()
    const bBereit = deferred()
    const frei = deferred()
    const sitzungA = psqlSitzungOeffnen(bins.psql, cluster)
    const sitzungB = psqlSitzungOeffnen(bins.psql, cluster)
    t.after(() => { sitzungA.schliessen(); sitzungB.schliessen() })
    const laufA = rollbackNativ('evt_nativ_r5_g01_a', sitzungA, () => aBereit.resolve(), frei.promise)
    const laufB = rollbackNativ('evt_nativ_r5_g01_b', sitzungB, () => bBereit.resolve(), frei.promise)
    await Promise.all([aBereit.promise, bBereit.promise])
    frei.resolve()
    const [ausA, ausB] = await Promise.all([laufA, laufB])
    assert.equal(nativerSchreibfehlerPruefen(ausA.fehler, ausA.kontext).speicher, 'UNVERAENDERT')
    assert.equal(nativerSchreibfehlerPruefen(ausB.fehler, ausB.kontext).speicher, 'UNVERAENDERT')

    const g03A = deferred()
    const g03B = deferred()
    const g03Frei = deferred()
    const sitzungC = psqlSitzungOeffnen(bins.psql, cluster)
    const sitzungD = psqlSitzungOeffnen(bins.psql, cluster)
    t.after(() => { sitzungC.schliessen(); sitzungD.schliessen() })
    const laufC = rollbackNativ('evt_nativ_r5_g03_a', sitzungC, () => g03A.resolve(), g03Frei.promise)
    const laufD = rollbackNativ('evt_nativ_r5_g03_b', sitzungD, () => g03B.resolve(), g03Frei.promise)
    await Promise.all([g03A.promise, g03B.promise])
    g03Frei.resolve()
    const [ausC, ausD] = await Promise.all([laufC, laufD])
    assert.equal(nativerSchreibfehlerPruefen(ausC.fehler, ausD.kontext).code, 'UNBEKANNT')
    assert.equal(nativerSchreibfehlerPruefen(ausD.fehler, ausC.kontext).code, 'UNBEKANNT')

    snapshot = snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:06:00.000Z')
    const commitKontext = schreibvorgangKontextAnlegen()
    const commitEingabe = await (async () => {
      const gelesen = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis({ id: 'evt_nativ_r5_g02' })))
      assert.equal(gelesen.ok, true)
      if (!gelesen.ok) throw new Error('identitaet')
      return {
        ereignisId: gelesen.identitaet.ereignisId,
        ereignisTyp: gelesen.identitaet.ereignisTyp,
        kunde: 'cus_synthetisch_1',
        abo: 'sub_synthetisch_1',
        status: 'beendet',
        gueltigAb: '2026-12-01T00:00:00.000Z',
        gueltigBis: '2027-01-01T00:00:00.000Z',
        anbieterStand: '2026-12-15T12:06:00.000Z',
        fingerabdruck: await finger({
          ereignisId: gelesen.identitaet.ereignisId,
          ereignisTyp: gelesen.identitaet.ereignisTyp,
          kunde: 'cus_synthetisch_1',
          abo: 'sub_synthetisch_1',
          status: 'beendet',
          gueltigAb: '2026-12-01T00:00:00.000Z',
          gueltigBis: '2027-01-01T00:00:00.000Z',
          anbieterStand: '2026-12-15T12:06:00.000Z',
        }),
        jetztMs: TEST_JETZT_MS,
        ereignisIdentitaet: gelesen.hash,
        identitaet: gelesen.identitaet,
      } satisfies VerarbeitungsEingabe
    })()
    await ports.schreibadapter.dauerhaftVerarbeiten(commitEingabe, commitKontext)
    const sitzungE = psqlSitzungOeffnen(bins.psql, cluster)
    t.after(() => sitzungE.schliessen())
    const ausE = await rollbackNativ('evt_nativ_r5_g02_a', sitzungE)
    const fremd = nativerSchreibfehlerPruefen(ausE.fehler, commitKontext)
    assert.equal(fremd.code, 'UNBEKANNT')
    assert.equal(fremd.geschrieben, null)
    assert.equal(fremd.wiederaufnahme, true)
    snapshot = snapshotMitVersion()

    assert.equal('transaktionAusfuehren' in PersistenzFehlerModul, false)
    assert.equal('speicherSchreibvorgangAusfuehren' in PersistenzFehlerModul, false)
    assert.equal('nativerSchreibvorgangAusfuehren' in PersistenzFehlerModul, false)
    const g04Kontext = schreibvorgangKontextAnlegen()
    const g04 = persistenzFehlerNachSchreibport(
      persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT' }),
      g04Kontext,
    )
    assert.equal(g04.code, 'UNBEKANNT')
    assert.equal('stripeSchreibadapterLauf' in PersistenzFehlerModul, false)
    assert.equal('adapterLaufBinden' in PersistenzFehlerModul, false)
    assert.equal('adapterAufrufErlaubt' in PersistenzFehlerModul, false)
    const g04OhneRollback = nativerSchreibfehlerPruefen(
      persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT' }),
      g04Kontext,
    )
    assert.equal(g04OhneRollback.code, 'UNBEKANNT')
    const fingierterKanal = {
      befehl: async () => ({ ok: true as const, text: '' }),
    }
    const g04FakeKontext = schreibvorgangKontextAnlegen()
    await assert.rejects(
      () => nativerAdapterSchreiben({
        kontext: g04FakeKontext,
        sitzung: sitzungAnlegen(),
        kanal: fingierterKanal,
        schreiben: async () => {
          throw persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT' })
        },
      }),
      (fehler: unknown) => {
        const geprueft = nativerSchreibfehlerPruefen(fehler, g04FakeKontext)
        assert.equal(geprueft.code, 'UNBEKANNT')
        assert.equal(geprueft.geschrieben, null)
        assert.equal(geprueft.wiederaufnahme, true)
        return true
      },
    )

    const g05Kontext = schreibvorgangKontextAnlegen()
    const g05Eingabe = await fingerFalsch('evt_nativ_r5_g05')
    await assert.rejects(
      () => ports.schreibadapter.dauerhaftVerarbeiten(g05Eingabe, g05Kontext),
      (fehler: unknown) => {
        const geprueft = nativerSchreibfehlerPruefen(fehler, g05Kontext)
        assert.equal(geprueft.speicher, 'UNVERAENDERT')
        assert.equal(geprueft.geschrieben, false)
        return true
      },
    )
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r5_g05'`), '0')

    antwortVerloren = true
    const g06Gelesen = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis({ id: 'evt_nativ_r5_g06' })))
    assert.equal(g06Gelesen.ok, true)
    if (!g06Gelesen.ok) return
    const g06Eingabe = {
      ereignisId: g06Gelesen.identitaet.ereignisId,
      ereignisTyp: g06Gelesen.identitaet.ereignisTyp,
      kunde: 'cus_synthetisch_1',
      abo: 'sub_synthetisch_1',
      status: 'aktiv',
      gueltigAb: '2026-12-01T00:00:00.000Z',
      gueltigBis: '2027-01-01T00:00:00.000Z',
      anbieterStand: TEST_ANBIETER_STAND,
      fingerabdruck: await finger({
        ereignisId: g06Gelesen.identitaet.ereignisId,
        ereignisTyp: g06Gelesen.identitaet.ereignisTyp,
        kunde: 'cus_synthetisch_1',
        abo: 'sub_synthetisch_1',
        status: 'aktiv',
        gueltigAb: '2026-12-01T00:00:00.000Z',
        gueltigBis: '2027-01-01T00:00:00.000Z',
        anbieterStand: TEST_ANBIETER_STAND,
      }),
      jetztMs: TEST_JETZT_MS,
      ereignisIdentitaet: g06Gelesen.hash,
      identitaet: g06Gelesen.identitaet,
    } satisfies VerarbeitungsEingabe
    const g06Kontext = schreibvorgangKontextAnlegen()
    let g06Fehler: unknown
    try {
      await ports.schreibadapter.dauerhaftVerarbeiten(g06Eingabe, g06Kontext)
    } catch (fehler) {
      g06Fehler = fehler
    }
    const g06 = nativerSchreibfehlerPruefen(g06Fehler, g06Kontext)
    assert.equal(g06.speicher, 'UNBEKANNT')
    assert.equal(g06.geschrieben, null)
    assert.equal(g06.wiederaufnahme, true)
    assert.equal(await sql('SELECT 1'), '1')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nativ_r5_g06'`), '1')
    sitzung = sitzungAnlegen()
    schreibSitzung.schliessen()
    schreibSitzung = psqlSitzungOeffnen(bins.psql, cluster)

    const g07Kontext = schreibvorgangKontextAnlegen()
    let g07Fehler: unknown
    try {
      await ports.schreibadapter.dauerhaftVerarbeiten(await fingerFalsch('evt_nativ_r5_g07'), g07Kontext)
    } catch (fehler) {
      g07Fehler = fehler
    }
    assert.ok(g07Fehler && typeof g07Fehler === 'object')
    assert.equal(Object.isFrozen(g07Fehler), true)
    assert.equal(nativerSchreibfehlerPruefen({ ...(g07Fehler as object) }, g07Kontext).code, 'UNBEKANNT')
    assert.equal(nativerSchreibfehlerPruefen(g07Fehler, g07Kontext).speicher, 'UNVERAENDERT')
    assert.equal(nativerSchreibfehlerPruefen(g07Fehler, g07Kontext).code, 'UNBEKANNT')
  })

  await t.test('Paket bleibt unangewendet ausserhalb dieses Wegwerf-Clusters', async () => {
    assert.equal(await sql(`SELECT to_regnamespace('stripe_ereignis_private') IS NOT NULL`), 't')
    const env = Object.keys(process.env).filter((name) => /^(DATABASE_URL|SUPABASE_.*URL|POSTGRES)/i.test(name))
    assert.deepEqual(env, [])
  })
})
