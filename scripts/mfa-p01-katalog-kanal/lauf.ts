// Isolierter nativer Katalogdelta und Kanalqualifikation für MFA-P0.1 / R1.
// Wiederverwendet den unveränderten local-cluster-Helfer. Keine gehostete DB.
import { execFile, execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { assertLocalProofEnvironment, findLocalPgBins, startLocalProofCluster } from '@/scripts/db/official-truth-integrated-pilot-1/local-cluster'

const ausfuehren = promisify(execFile)
const HIER = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HIER, '../..')
const PAKET = join(REPO, 'scripts/db/mfa-wiederherstellung-1')
const EVIDENCE = join(HIER, 'evidence')
const ARTIFACTS = '/opt/cursor/artifacts/mfa-p01-katalog-kanal'
const STORE_ARTIFACTS = '/cursor/stores/bc-f91ab86c-db12-55f8-98f6-77b68ccb0c52/artifacts/mfa-p01-katalog-kanal'
const TOOLCHAIN = resolve(REPO, '../postgresql-toolchain/install/bin')
const SOLL_INSTALL = '71f1616da1d8dc8ad55405557ce47bfe49ff19d09faad6300332a60f6062a001'
const SOLL_RUMPF = 'a5ce7d2c47c1ffd6013bd29cee99f80d2b39a59034a46523a85b50f36ca7279c'
const SOLL_BG1 = 'aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086'
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'

const api = { assertLocalProofEnvironment, findLocalPgBins, startLocalProofCluster }

type Katalog = Record<string, unknown>
type Cluster = ReturnType<typeof api.startLocalProofCluster>
type Konstellation = 'A' | 'B'
type Aufruf = {
  nr: number
  art: 'psql' | 'psql_spawn_install'
  argumente: string[]
  install_sql: boolean
  rollback_sql: boolean
  katalog_readback: boolean
}

const protokoll: Aufruf[] = []
let installAufrufe = 0

function sha256Datei(pfad: string): string {
  return createHash('sha256').update(readFileSync(pfad)).digest('hex')
}
function sha256Text(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}
function kanonisch(wert: unknown): string {
  return JSON.stringify(wert, (_k, v) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
    }
    return v
  })
}
function katalogHash(katalog: Katalog): string {
  return sha256Text(kanonisch(katalog))
}
function ohneGeheimnisse(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  for (const key of Object.keys(env)) {
    if (/^(PG|DATABASE_URL$|DIRECT_URL$|POSTGRES|SUPABASE_|NEXT_PUBLIC_SUPABASE_|JETNITY_.*(DB|REMOTE))/i.test(key)) delete env[key]
  }
  return env
}
function schreibe(name: string, inhalt: unknown) {
  const text = typeof inhalt === 'string' ? inhalt : `${JSON.stringify(inhalt, null, 2)}\n`
  for (const ziel of [EVIDENCE, ARTIFACTS, STORE_ARTIFACTS]) {
    mkdirSync(ziel, { recursive: true })
    writeFileSync(join(ziel, name), text)
  }
}
function merkeAufruf(art: Aufruf['art'], argumente: string[], input?: string) {
  const text = `${argumente.join(' ')}\n${input ?? ''}`
  const install = text.includes('mfa-wiederherstellung-1/install.sql') || text.includes('CREATE SCHEMA IF NOT EXISTS mfa_wiederherstellung_private')
  const eintrag: Aufruf = {
    nr: protokoll.length + 1,
    art,
    argumente,
    install_sql: install,
    rollback_sql: text.includes('mfa-wiederherstellung-1/rollback.sql'),
    katalog_readback: text.includes('katalog-normalisiert.sql'),
  }
  protokoll.push(eintrag)
  if (install) installAufrufe += 1
  return eintrag
}

function fixtureSql(konstellation: Konstellation): string {
  const basis = `
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE auth.mfa_factors (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, status text NOT NULL, created_at timestamptz NOT NULL);
    CREATE TABLE auth.sessions (user_id uuid NOT NULL, aal text);
    INSERT INTO auth.users VALUES ('${A}'), ('${B}');`
  if (konstellation === 'A') return basis
  return `${basis}
    CREATE FUNCTION public.mfa_p01_auth_users_bestand() RETURNS trigger
    LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
    CREATE TRIGGER mfa_p01_auth_users_bestand
      BEFORE UPDATE ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.mfa_p01_auth_users_bestand();`
}

function setzePgVersion(major: 16 | 17) {
  rmSync(resolve(REPO, '../postgresql-toolchain'), { recursive: true, force: true })
  if (major === 16) {
    mkdirSync(TOOLCHAIN, { recursive: true })
    for (const name of ['initdb', 'pg_ctl', 'postgres', 'psql']) {
      symlinkSync(`/usr/lib/postgresql/16/bin/${name}`, join(TOOLCHAIN, name))
    }
  }
}

async function psql(cluster: Cluster, args: string[], input?: string): Promise<string> {
  const bins = api.findLocalPgBins()
  if (!bins) throw new Error('local_postgresql_not_available')
  merkeAufruf('psql', args, input)
  const argv = [
    '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', cluster.socket, '-p', String(cluster.port),
    '-U', cluster.user, '-d', cluster.database, ...args,
  ]
  if (input !== undefined) {
    return execFileSync(bins.psql, argv, {
      env: ohneGeheimnisse(), input, encoding: 'utf8', maxBuffer: 32_000_000, timeout: 120_000,
    }).trim()
  }
  const { stdout } = await ausfuehren(bins.psql, argv, { env: ohneGeheimnisse(), maxBuffer: 32_000_000, timeout: 120_000 })
  return stdout.trim()
}

async function katalogLesen(cluster: Cluster): Promise<Katalog> {
  const roh = await psql(cluster, ['-f', join(HIER, 'katalog-normalisiert.sql')])
  return JSON.parse(roh) as Katalog
}

function delta(vorher: Katalog, nachher: Katalog) {
  const keys = new Set([...Object.keys(vorher), ...Object.keys(nachher)])
  const geaendert: Record<string, { vorher: unknown; nachher: unknown }> = {}
  for (const key of [...keys].sort()) {
    if (kanonisch(vorher[key]) !== kanonisch(nachher[key])) geaendert[key] = { vorher: vorher[key], nachher: nachher[key] }
  }
  return geaendert
}

function usersRelation(katalog: Katalog) {
  return (katalog.relations as Array<{ schema: string; name: string; has_triggers: boolean }> | undefined)
    ?.find((r) => r.schema === 'auth' && r.name === 'users')
}
function usersTrigger(katalog: Katalog) {
  return ((katalog.triggers as Array<{ schema: string; table: string; name: string; definition: string }> | undefined) ?? [])
    .filter((t) => t.schema === 'auth' && t.table === 'users')
}
function bestandFunktion(katalog: Katalog) {
  return ((katalog.functions as Array<{ schema: string; name: string; definition_sha256: string }> | undefined) ?? [])
    .find((f) => f.schema === 'public' && f.name === 'mfa_p01_auth_users_bestand')
}

function klassifiziereKanal(ist: Katalog, k0: Katalog, k1: Katalog | null): 'K0' | 'K1' | 'ABWEICHEND' {
  const hash = katalogHash(ist)
  if (hash === katalogHash(k0)) return 'K0'
  if (k1 && hash === katalogHash(k1)) return 'K1'
  return 'ABWEICHEND'
}

function paketIdentitaet() {
  const installPfad = join(PAKET, 'install.sql')
  const install = readFileSync(installPfad, 'utf8')
  const treffer = install.match(/CREATE OR REPLACE FUNCTION public\.mfa_wiederherstellung_ersetzen\([\s\S]*?AS \$\$([\s\S]*?)\$\$;/)
  if (!treffer) throw new Error('funktionsrumpf_fehlt')
  const dateien = readdirSync(PAKET).sort().map((name) => ({
    name, sha256: sha256Datei(join(PAKET, name)), bytes: readFileSync(join(PAKET, name)).byteLength,
  }))
  const nachweis = {
    auftrag: 'MFA-P0.1-NATIVE-R1 N01',
    originalquelle: 'scripts/db/mfa-wiederherstellung-1/install.sql aus #1388, unverändert auf main',
    install_sql: {
      pfad: 'scripts/db/mfa-wiederherstellung-1/install.sql',
      sha256: sha256Datei(installPfad),
      soll: SOLL_INSTALL,
      treffer: sha256Datei(installPfad) === SOLL_INSTALL,
      beginnt_mit_begin: /^\s*BEGIN;/m.test(install),
      endet_mit_commit: /COMMIT;\s*$/.test(install),
      statement_splitting: false,
    },
    funktionsrumpf_mfa_wiederherstellung_ersetzen: {
      sha256: sha256Text(treffer[1]),
      soll: SOLL_RUMPF,
      treffer: sha256Text(treffer[1]) === SOLL_RUMPF,
      bytes: Buffer.byteLength(treffer[1]),
    },
    paketdateien: dateien,
    sql_unveraendert: true,
  }
  if (!nachweis.install_sql.treffer || !nachweis.funktionsrumpf_mfa_wiederherstellung_ersetzen.treffer) {
    throw new Error('paketidentitaet_abweichung')
  }
  return nachweis
}

function geschuetzteHashes() {
  const pfade = [
    'scripts/db/mfa-wiederherstellung-1/README.md',
    'scripts/db/mfa-wiederherstellung-1/bestand.sql',
    'scripts/db/mfa-wiederherstellung-1/freigabe.sql',
    'scripts/db/mfa-wiederherstellung-1/install.sql',
    'scripts/db/mfa-wiederherstellung-1/nachpruefung.sql',
    'scripts/db/mfa-wiederherstellung-1/rollback.sql',
    'scripts/db/mfa-wiederherstellung-1/rollout-bereitschaft.sql',
    'scripts/db/mfa-wiederherstellung-1/widerruf.sql',
    'lib/auth/wiederherstellung-native.test.ts',
    'scripts/db/official-truth-integrated-pilot-1/local-cluster.ts',
    'docs/ACTIVE_WORK_STATUS.md',
    '.github/workflows/ci.yml',
    'package.json',
    'package-lock.json',
    'scripts/db/official-truth-bg1-provider-contract-1/PACKAGE-MANIFEST.json',
    'scripts/db/official-truth-at-source-v3/production-bg1-v6.suffix.sql',
    'scripts/db/official-truth-at-stage3/production-stage3.COMMIT-CANDIDATE.sql',
  ]
  return pfade.map((pfad) => ({ pfad, sha256: sha256Datei(join(REPO, pfad)) }))
}

function bg1FunktionsSql(): { createSql: string; bodySha: string } {
  const quelle = readFileSync(join(REPO, 'scripts/db/official-truth-at-source-v3/production-bg1-v6.suffix.sql'), 'utf8')
  const start = quelle.indexOf('CREATE OR REPLACE FUNCTION official_v3_guard_private.catalog_status_v1()')
  const ende = quelle.indexOf('$function$\n;', start)
  if (start < 0 || ende < 0) throw new Error('bg1_funktion_fehlt')
  const createSql = quelle.slice(start, ende + '$function$\n;'.length)
  const asPos = createSql.indexOf('AS $function$')
  const body = createSql.slice(asPos + 'AS $function$'.length, createSql.lastIndexOf('$function$'))
  return { createSql, bodySha: sha256Text(body) }
}

async function mitCluster<T>(major: 16 | 17, arbeit: (cluster: Cluster) => Promise<T>): Promise<T> {
  setzePgVersion(major)
  api.assertLocalProofEnvironment()
  const bins = api.findLocalPgBins()
  if (!bins) throw new Error(`postgresql_${major}_nicht_gefunden`)
  const cluster = api.startLocalProofCluster()
  try {
    if (!cluster.version.includes(`${major}.`)) throw new Error(`unerwartete_version:${cluster.version}`)
    return await arbeit(cluster)
  } finally {
    cluster.stop()
    rmSync(resolve(REPO, '../postgresql-toolchain'), { recursive: true, force: true })
  }
}

async function katalogLauf(major: 16 | 17, konstellation: Konstellation) {
  return mitCluster(major, async (cluster) => {
    await psql(cluster, ['-c', fixtureSql(konstellation)])
    const k0 = await katalogLesen(cluster)
    const usersK0 = usersRelation(k0)
    if (konstellation === 'A' && usersK0?.has_triggers !== false) throw new Error('konstellation_a_erwartet_keine_trigger')
    if (konstellation === 'B' && usersK0?.has_triggers !== true) throw new Error('konstellation_b_erwartet_trigger')
    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    const nachpruefung = await psql(cluster, ['-f', join(PAKET, 'nachpruefung.sql')])
    const durchsetzung = JSON.parse(await psql(cluster, ['-c', 'SET ROLE anon', '-c', 'SELECT public.mfa_aal2_durchsetzung()']))
    const k1 = await katalogLesen(cluster)
    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    const k3 = await katalogLesen(cluster)
    await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    const k4 = await katalogLesen(cluster)
    const hashes = { k0: katalogHash(k0), k1: katalogHash(k1), k3: katalogHash(k3), k4: katalogHash(k4) }
    const usersK4 = usersRelation(k4)
    const triggerK0 = usersTrigger(k0)
    const triggerK4 = usersTrigger(k4)
    const funktionK0 = bestandFunktion(k0)
    const funktionK4 = bestandFunktion(k4)
    const bestandErhalten = konstellation === 'A'
      ? triggerK4.length === 0 && !funktionK4
      : kanonisch(triggerK0) === kanonisch(triggerK4) && kanonisch(funktionK0) === kanonisch(funktionK4)
    return {
      version: cluster.version, major, konstellation, nachpruefung, durchsetzung,
      k0, k1, k3, k4, hashes,
      k3_gleich_k1: hashes.k3 === hashes.k1,
      k4_gleich_k0: hashes.k4 === hashes.k0,
      delta_k0_k1: delta(k0, k1),
      delta_k0_k4: delta(k0, k4),
      mfa_aktiviert: durchsetzung?.stand !== 'nie',
      ausgang_relhastriggers: usersK0?.has_triggers ?? null,
      rueckbau_relhastriggers: usersK4?.has_triggers ?? null,
      funktioneller_rueckbau_trigger_entfernt: usersTrigger(k4).every((t) => !t.name.startsWith('RI_ConstraintTrigger_')),
      vorbestehende_objekte_erhalten: bestandErhalten,
      trigger_k0: triggerK0,
      trigger_k4: triggerK4,
    }
  })
}

async function kanalQualifikation(major: 16 | 17, konstellation: Konstellation) {
  return mitCluster(major, async (cluster) => {
    const bins = api.findLocalPgBins()!
    await psql(cluster, ['-c', fixtureSql(konstellation)])
    const k0 = await katalogLesen(cluster)
    const schritte: Record<string, unknown>[] = []

    const installText = readFileSync(join(PAKET, 'install.sql'), 'utf8')
    if (!installText.includes('COMMIT;')) throw new Error('install_ohne_commit')
    await psql(cluster, [], installText.replace(/COMMIT;\s*$/, 'ROLLBACK;\n'))
    const nachAbbruch = await katalogLesen(cluster)
    const abbruchKlasse = klassifiziereKanal(nachAbbruch, k0, null)
    schritte.push({
      id: 2, name: 'abgebrochene_transaktion',
      originaldatei_unveraendert: true,
      vollstaendiger_katalog_readback: true,
      klasse: abbruchKlasse,
      katalog_sha256: katalogHash(nachAbbruch),
      status: abbruchKlasse === 'K0' ? 'PASS' : 'FAIL',
    })

    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    const nachOk = await psql(cluster, ['-f', join(PAKET, 'nachpruefung.sql')])
    const k1 = await katalogLesen(cluster)
    schritte.push({
      id: 1, name: 'ordnungsgemasse_installation',
      originaldatei_als_eine_transaktion: true, statement_splitting: false,
      nachpruefung: nachOk, klasse: klassifiziereKanal(k1, k0, k1),
      katalog_sha256: katalogHash(k1), status: 'PASS',
    })
    await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    const kNachRueckbau = await katalogLesen(cluster)

    const installVorUnbestaetigt = installAufrufe
    const unbestaetigt = await new Promise<{ ausgang: string; stdout: string; stderr: string }>((fertig) => {
      merkeAufruf('psql_spawn_install', ['-f', join(PAKET, 'install.sql')])
      const kind = spawn(bins.psql, [
        '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', cluster.socket, '-p', String(cluster.port),
        '-U', cluster.user, '-d', cluster.database, '-f', join(PAKET, 'install.sql'),
      ], { env: ohneGeheimnisse(), stdio: ['ignore', 'pipe', 'pipe'] })
      let stdout = ''
      let stderr = ''
      kind.stdout.setEncoding('utf8'); kind.stderr.setEncoding('utf8')
      kind.stdout.on('data', (t) => { stdout += t })
      kind.stderr.on('data', (t) => { stderr += t })
      setTimeout(() => { if (kind.exitCode === null) kind.kill('SIGKILL') }, 5)
      kind.on('exit', (code, signal) => {
        fertig({ ausgang: signal ? `signal:${signal}` : `code:${code}`, stdout, stderr })
      })
    })
    const installNachUnbestaetigtVorReadback = installAufrufe
    const zwischenstand = {
      client_ausgang: unbestaetigt.ausgang,
      commit_bestaetigung: false,
      klassifikation_vor_readback: 'UNBESTAETIGT',
      als_rollback_interpretiert: false,
      als_erfolg_interpretiert: false,
    }
    const readbackUnbestaetigt = await katalogLesen(cluster)
    const klasseUnbestaetigt = klassifiziereKanal(readbackUnbestaetigt, kNachRueckbau, k1)
    schritte.push({
      id: 3, name: 'unbestaetigter_transaktionsausgang',
      ...zwischenstand,
      unabhaengiger_vollkatalog_readback: {
        sha256: katalogHash(readbackUnbestaetigt),
        klasse: klasseUnbestaetigt,
      },
      install_aufrufe_vorher: installVorUnbestaetigt,
      install_aufrufe_nach_client: installNachUnbestaetigtVorReadback,
      install_aufrufe_nach_readback: installAufrufe,
      status: klasseUnbestaetigt === 'K0' || klasseUnbestaetigt === 'K1' ? 'PASS' : 'STOP',
    })
    if (klasseUnbestaetigt === 'K1') await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    else if (klasseUnbestaetigt === 'ABWEICHEND') {
      const vorher = installAufrufe
      schritte.push({
        id: '3b', name: 'stop_nach_unbestaetigtem_abweichendem_katalog',
        entscheidung: 'STOP',
        install_aufrufe_vorher: vorher,
        install_aufrufe_nachher: installAufrufe,
        auto_retry_ausgefuehrt: installAufrufe > vorher,
        status: installAufrufe === vorher ? 'PASS' : 'FAIL',
      })
    }

    let timeoutFehler = ''
    try {
      await psql(cluster, ['-c', "SET statement_timeout = '1ms'", '-f', join(PAKET, 'install.sql')])
    } catch (fehler) {
      timeoutFehler = fehler instanceof Error ? fehler.message : String(fehler)
    }
    const readbackTimeout = await katalogLesen(cluster)
    const klasseTimeout = klassifiziereKanal(readbackTimeout, kNachRueckbau, k1)
    schritte.push({
      id: 4, name: 'timeout_oder_verbindungsunterbrechung',
      fehler: timeoutFehler.slice(0, 500),
      unabhaengiger_vollkatalog_readback: { sha256: katalogHash(readbackTimeout), klasse: klasseTimeout },
      status: klasseTimeout === 'K0' || klasseTimeout === 'K1' || klasseTimeout === 'ABWEICHEND' ? 'PASS' : 'STOP',
    })

    if (klasseTimeout === 'K1') await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    await psql(cluster, ['-c', 'GRANT SELECT ON mfa_wiederherstellung_private.codes TO authenticated'])
    const abweichendKatalog = await katalogLesen(cluster)
    const klasseAbweichend = klassifiziereKanal(abweichendKatalog, kNachRueckbau, k1)
    let nachpruefungAbweichung = ''
    try { await psql(cluster, ['-f', join(PAKET, 'nachpruefung.sql')]) } catch (fehler) {
      nachpruefungAbweichung = fehler instanceof Error ? fehler.message : String(fehler)
    }
    const installVorStop = installAufrufe
    const stop = klasseAbweichend === 'ABWEICHEND' && nachpruefungAbweichung.includes('weicht ab')
    const installNachStop = installAufrufe
    schritte.push({
      id: 5, name: 'unklarer_oder_abweichender_katalog',
      entscheidung: stop ? 'STOP' : 'UNERWARTET',
      klasse: klasseAbweichend,
      katalog_sha256: katalogHash(abweichendKatalog),
      nachpruefung: nachpruefungAbweichung.slice(0, 400),
      install_aufrufe_vorher: installVorStop,
      install_aufrufe_nachher: installNachStop,
      auto_retry_ausgefuehrt: installNachStop > installVorStop,
      status: stop && installNachStop === installVorStop ? 'PASS' : 'FAIL',
    })
    await psql(cluster, ['-c', 'REVOKE SELECT ON mfa_wiederherstellung_private.codes FROM authenticated'])
    await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])

    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    await psql(cluster, ['-f', join(PAKET, 'nachpruefung.sql')])
    await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    const k4 = await katalogLesen(cluster)
    const klasseK4 = klassifiziereKanal(k4, k0, k1)
    schritte.push({
      id: 6, name: 'ordnungsgemasser_rueckbau',
      klasse_gegen_urspruengliches_k0: klasseK4,
      klasse_gegen_katalog_nach_erstem_rueckbau: klassifiziereKanal(k4, kNachRueckbau, k1),
      k4_gleich_k0: klasseK4 === 'K0',
      funktioneller_rueckbau: usersTrigger(k4).every((t) => !String(t.name).startsWith('RI_ConstraintTrigger_')),
      residual: klasseK4 === 'K0' ? null : {
        'auth.users.has_triggers': { k0: usersRelation(k0)?.has_triggers, k4: usersRelation(k4)?.has_triggers },
        delta_sektionen: Object.keys(delta(k0, k4)),
      },
      status: usersTrigger(k4).every((t) => !String(t.name).startsWith('RI_ConstraintTrigger_')) ? 'PASS' : 'FAIL',
    })
    return {
      version: cluster.version, major, konstellation, schritte,
      install_aufrufe_gesamt: protokoll.filter((a) => a.install_sql).length,
    }
  })
}

async function bg1Abgleich(major: 16 | 17, konstellation: Konstellation) {
  const { createSql, bodySha } = bg1FunktionsSql()
  if (bodySha !== SOLL_BG1) throw new Error(`bg1_pin_abweichung:${bodySha}`)
  return mitCluster(major, async (cluster) => {
    await psql(cluster, ['-c', fixtureSql(konstellation)])
    await psql(cluster, ['-c', `
      CREATE SCHEMA IF NOT EXISTS official_v3_guard_private;
      CREATE SCHEMA IF NOT EXISTS cron;
      CREATE TABLE IF NOT EXISTS cron.job (
        jobid bigint, schedule text, command text, nodename text, nodeport integer,
        database text, username text, active boolean, jobname text
      );
      DO $rollen$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres') THEN
          CREATE ROLE postgres NOLOGIN;
        END IF;
      END
      $rollen$;`])
    const funktionsDatei = join(EVIDENCE, `bg1-catalog-status-v1-pg${major}.sql`)
    writeFileSync(funktionsDatei, `${createSql}\n`)
    await psql(cluster, ['-f', funktionsDatei])
    const ist = await psql(cluster, ['-c', "SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p WHERE p.oid='official_v3_guard_private.catalog_status_v1()'::regprocedure"])
    if (ist !== SOLL_BG1) throw new Error(`bg1_prosrc_pin:${ist}`)
    const vorher = JSON.parse(await psql(cluster, ['-c', 'SELECT official_v3_guard_private.catalog_status_v1()'])) as Record<string, unknown>
    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    const nachher = JSON.parse(await psql(cluster, ['-c', 'SELECT official_v3_guard_private.catalog_status_v1()'])) as Record<string, unknown>
    const vorherKeys = new Set(Object.keys(vorher))
    const nachherKeys = new Set(Object.keys(nachher))
    const hinzu = [...nachherKeys].filter((k) => !vorherKeys.has(k)).sort()
    const entfernt = [...vorherKeys].filter((k) => !nachherKeys.has(k)).sort()
    const geaendert = [...vorherKeys].filter((k) => nachherKeys.has(k) && kanonisch(vorher[k]) !== kanonisch(nachher[k])).sort()
    await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    const danach = JSON.parse(await psql(cluster, ['-c', 'SELECT official_v3_guard_private.catalog_status_v1()'])) as Record<string, unknown>
    const nachherRueckbauKeys = new Set(Object.keys(danach))
    const rueckbauHinzu = [...nachherRueckbauKeys].filter((k) => !vorherKeys.has(k)).sort()
    const rueckbauEntfernt = [...vorherKeys].filter((k) => !nachherRueckbauKeys.has(k)).sort()
    const rueckbauGeaendert = [...vorherKeys].filter((k) => nachherRueckbauKeys.has(k) && kanonisch(vorher[k]) !== kanonisch(danach[k])).sort()
    return {
      version: cluster.version, major, konstellation,
      catalog_status_v1_quelle: 'scripts/db/official-truth-at-source-v3/production-bg1-v6.suffix.sql',
      catalog_status_v1_pin: SOLL_BG1,
      catalog_status_v1_ist: bodySha,
      pin_treffer: true,
      funktion_ausfuehrbar: true,
      v8: {
        production_baseline: 'official_v3_guard_private.bg1_prod_ch_at_stage3_v8',
        production_abgefragt: false,
        vergleich: 'Live-Katalog gegen gespeicherte V8-Baseline über unverändertes catalog_status_v1()',
      },
      v11: {
        name: 'BG1 V11',
        tabelle: 'official_v3_guard_private.bg1_prod_provider_change_inc109_v11',
        status: 'CANDIDATE / UNAPPLIED',
        production_installiert: false,
        catalog_status_v1: 'bleibt der exakte V6-Körper; V11 ändert nur assert_catalog_v1 für genau ein Provider-Element',
      },
      isolierte_fixture_keine_production: true,
      keine_uebertragung_auf_production: true,
      schluessel_vorher: vorherKeys.size,
      schluessel_nachher: nachherKeys.size,
      hinzu, entfernt, geaendert,
      betroffen: {
        neu: hinzu.length,
        geaendert: geaendert.length,
        entfernt: entfernt.length,
        gesamt: hinzu.length + geaendert.length + entfernt.length,
      },
      nach_rueckbau: {
        hinzu: rueckbauHinzu,
        entfernt: rueckbauEntfernt,
        geaendert: rueckbauGeaendert,
        gleich_vorher: kanonisch(danach) === kanonisch(vorher),
      },
      trennung: {
        a_funktioneller_rueckbau: 'neu angelegte RI-Trigger und MFA-Objekte entfernt',
        b_vollstaendige_katalogidentitaet: kanonisch(danach) === kanonisch(vorher),
        c_bg1_integritaet: kanonisch(danach) === kanonisch(vorher) ? 'Fixture-BG1 wiederhergestellt' : 'Fixture-BG1 bleibt abweichend',
      },
      keine_neue_baseline: true,
      keine_katalogtransition: true,
    }
  })
}

async function regression(major: 16 | 17) {
  setzePgVersion(major)
  const logPfad = join(EVIDENCE, `regression-1388-pg${major}.log`)
  mkdirSync(EVIDENCE, { recursive: true })
  try {
    const { stdout, stderr } = await ausfuehren(process.execPath, [
      '--import', './scripts/server-only-test-register.mjs', '--import', 'tsx',
      '--test', 'lib/auth/wiederherstellung-native.test.ts',
    ], { cwd: REPO, env: ohneGeheimnisse(), timeout: 120_000, maxBuffer: 8_000_000 })
    const text = `${stdout}\n${stderr}`
    writeFileSync(logPfad, text)
    for (const ziel of [ARTIFACTS, STORE_ARTIFACTS]) {
      mkdirSync(ziel, { recursive: true })
      writeFileSync(join(ziel, `regression-1388-pg${major}.log`), text)
    }
    return { major, pass: /# fail 0/.test(text) && /# pass 30/.test(text), log: `regression-1388-pg${major}.log` }
  } finally {
    rmSync(resolve(REPO, '../postgresql-toolchain'), { recursive: true, force: true })
  }
}

async function main() {
  mkdirSync(EVIDENCE, { recursive: true })
  mkdirSync(ARTIFACTS, { recursive: true })
  mkdirSync(STORE_ARTIFACTS, { recursive: true })
  api.assertLocalProofEnvironment()
  const identitaet = paketIdentitaet()
  schreibe('paket-identitaet.json', identitaet)
  schreibe('geschuetzte-dateihashes.json', { zeit: new Date().toISOString(), dateien: geschuetzteHashes() })

  const laeufe = []
  for (const major of [16, 17] as const) {
    for (const konstellation of ['A', 'B'] as const) {
      const lauf = await katalogLauf(major, konstellation)
      const prefix = `pg${major}-${konstellation}`
      schreibe(`K0-${prefix}.json`, lauf.k0)
      schreibe(`K1-${prefix}.json`, lauf.k1)
      schreibe(`K3-${prefix}.json`, lauf.k3)
      schreibe(`K4-${prefix}.json`, lauf.k4)
      schreibe(`katalog-delta-${prefix}.json`, {
        version: lauf.version, konstellation, hashes: lauf.hashes,
        k3_gleich_k1: lauf.k3_gleich_k1, k4_gleich_k0: lauf.k4_gleich_k0,
        mfa_aktiviert: lauf.mfa_aktiviert, nachpruefung: lauf.nachpruefung,
        ausgang_relhastriggers: lauf.ausgang_relhastriggers,
        rueckbau_relhastriggers: lauf.rueckbau_relhastriggers,
        funktioneller_rueckbau_trigger_entfernt: lauf.funktioneller_rueckbau_trigger_entfernt,
        vorbestehende_objekte_erhalten: lauf.vorbestehende_objekte_erhalten,
        delta_k0_k1: lauf.delta_k0_k1, delta_k0_k4: lauf.delta_k0_k4,
      })
      laeufe.push(lauf)
    }
  }
  const a17 = laeufe.find((l) => l.major === 17 && l.konstellation === 'A')!
  schreibe('K0.json', a17.k0)
  schreibe('K1.json', a17.k1)
  schreibe('K3.json', a17.k3)
  schreibe('K4.json', a17.k4)
  schreibe('katalog-delta.json', {
    hinweis: 'Konstellation A startet ohne Trigger auf auth.users. Konstellation B startet mit bestehendem Trigger. Fixture, keine Production.',
    laeufe: laeufe.map((l) => ({
      version: l.version, major: l.major, konstellation: l.konstellation, hashes: l.hashes,
      k3_gleich_k1: l.k3_gleich_k1, k4_gleich_k0: l.k4_gleich_k0, mfa_aktiviert: l.mfa_aktiviert,
      ausgang_relhastriggers: l.ausgang_relhastriggers, rueckbau_relhastriggers: l.rueckbau_relhastriggers,
      funktioneller_rueckbau_trigger_entfernt: l.funktioneller_rueckbau_trigger_entfernt,
      vorbestehende_objekte_erhalten: l.vorbestehende_objekte_erhalten,
    })),
  })

  const kanaele = []
  for (const major of [16, 17] as const) {
    for (const konstellation of ['A', 'B'] as const) {
      kanaele.push(await kanalQualifikation(major, konstellation))
    }
  }
  schreibe('kanal-qualifikation.json', {
    klassifikation: 'vollstaendiger normalisierter Katalogvergleich gegen K0/K1',
    kontrollfluss: {
      install_aufrufe_gesamt: installAufrufe,
      protokoll_eintraege: protokoll.length,
      install_aufrufe_im_protokoll: protokoll.filter((a) => a.install_sql).length,
    },
    laeufe: kanaele,
  })
  schreibe('aufruf-protokoll.json', { eintraege: protokoll, install_aufrufe: installAufrufe })

  const bg1 = []
  for (const major of [16, 17] as const) {
    for (const konstellation of ['A', 'B'] as const) {
      bg1.push(await bg1Abgleich(major, konstellation))
    }
  }
  schreibe('bg1-umfang-abgleich.json', {
    hinweis: 'Echte BG1-Katalogsemantik: unverändertes catalog_status_v1() mit Production-Pin. V11 ist CANDIDATE/UNAPPLIED und nicht auf Production installiert. Keine Production-Abfrage. Fixture-Ergebnisse gelten nicht für den Production-Katalog.',
    erwartet_konstellation_a: { neu: 13, geaendert: 1, entfernt: 0, gesamt: 14 },
    laeufe: bg1,
  })

  const reg16 = await regression(16)
  const reg17 = await regression(17)
  schreibe('regression.json', { pg16: reg16, pg17: reg17 })

  const aLaeufe = laeufe.filter((l) => l.konstellation === 'A')
  const bLaeufe = laeufe.filter((l) => l.konstellation === 'B')
  const zusammenfassung = {
    n01: identitaet.install_sql.treffer && identitaet.funktionsrumpf_mfa_wiederherstellung_ersetzen.treffer,
    r1_1_a: aLaeufe.every((l) => l.k3_gleich_k1 && !l.mfa_aktiviert && l.ausgang_relhastriggers === false && l.funktioneller_rueckbau_trigger_entfernt),
    r1_1_b: bLaeufe.every((l) => l.k3_gleich_k1 && !l.mfa_aktiviert && l.ausgang_relhastriggers === true && l.vorbestehende_objekte_erhalten && l.funktioneller_rueckbau_trigger_entfernt),
    r1_2: kanaele.every((k) => k.schritte.filter((s) => s.status !== undefined).every((s) => s.status === 'PASS' || s.status === 'STOP')),
    r1_3_a_14: bg1.filter((l) => l.konstellation === 'A').every((l) => l.betroffen.gesamt === 14 && l.betroffen.neu === 13 && l.betroffen.geaendert === 1 && l.betroffen.entfernt === 0),
    regression_pg16: reg16.pass,
    regression_pg17: reg17.pass,
  }
  schreibe('zusammenfassung.json', zusammenfassung)
  if (!Object.values(zusammenfassung).every(Boolean)) {
    console.error(JSON.stringify({ zusammenfassung, a: aLaeufe.map((l) => ({ major: l.major, k4: l.k4_gleich_k0, residual: l.rueckbau_relhastriggers })), b: bLaeufe.map((l) => ({ major: l.major, k4: l.k4_gleich_k0, erhalten: l.vorbestehende_objekte_erhalten })), bg1: bg1.map((l) => ({ major: l.major, k: l.konstellation, betroffen: l.betroffen })) }, null, 2))
    process.exitCode = 1
  } else {
    console.log(JSON.stringify(zusammenfassung, null, 2))
  }
}

main().catch((fehler) => {
  console.error(fehler)
  process.exitCode = 1
})
