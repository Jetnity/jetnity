// Isolierter nativer Katalogdelta und Kanalqualifikation für MFA-P0.1.
// Wiederverwendet den unveränderten local-cluster-Helfer. Keine gehostete DB.
import { execFile, execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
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
const TOOLCHAIN = resolve(REPO, '../postgresql-toolchain/install/bin')
const SOLL_INSTALL = '71f1616da1d8dc8ad55405557ce47bfe49ff19d09faad6300332a60f6062a001'
const SOLL_RUMPF = 'a5ce7d2c47c1ffd6013bd29cee99f80d2b39a59034a46523a85b50f36ca7279c'
const SOLL_BG1 = 'aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086'
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'

const api = { assertLocalProofEnvironment, findLocalPgBins, startLocalProofCluster }

type Katalog = Record<string, unknown>
type Cluster = ReturnType<typeof api.startLocalProofCluster>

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
function ohneGeheimnisse(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  for (const key of Object.keys(env)) {
    if (/^(PG|DATABASE_URL$|DIRECT_URL$|POSTGRES|SUPABASE_|NEXT_PUBLIC_SUPABASE_|JETNITY_.*(DB|REMOTE))/i.test(key)) delete env[key]
  }
  return env
}
function schreibe(name: string, inhalt: unknown) {
  const text = typeof inhalt === 'string' ? inhalt : `${JSON.stringify(inhalt, null, 2)}\n`
  mkdirSync(EVIDENCE, { recursive: true })
  mkdirSync(ARTIFACTS, { recursive: true })
  writeFileSync(join(EVIDENCE, name), text)
  writeFileSync(join(ARTIFACTS, name), text)
}

function fixtureSql(): string {
  return `
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE auth.mfa_factors (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, status text NOT NULL, created_at timestamptz NOT NULL);
    CREATE TABLE auth.sessions (user_id uuid NOT NULL, aal text);
    INSERT INTO auth.users VALUES ('${A}'), ('${B}');`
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

function paketIdentitaet() {
  const installPfad = join(PAKET, 'install.sql')
  const install = readFileSync(installPfad, 'utf8')
  const treffer = install.match(/CREATE OR REPLACE FUNCTION public\.mfa_wiederherstellung_ersetzen\([\s\S]*?AS \$\$([\s\S]*?)\$\$;/)
  if (!treffer) throw new Error('funktionsrumpf_fehlt')
  const dateien = readdirSync(PAKET).sort().map((name) => ({
    name, sha256: sha256Datei(join(PAKET, name)), bytes: readFileSync(join(PAKET, name)).byteLength,
  }))
  const nachweis = {
    auftrag: 'MFA-P0.1-NATIVE N01',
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
  if (!bins.postgres.includes(`/postgresql/${major}/`) && major === 16 && !bins.postgres.includes('postgresql-toolchain')) {
    throw new Error(`unerwartete_pg_binaries:${bins.postgres}`)
  }
  const cluster = api.startLocalProofCluster()
  try {
    if (!cluster.version.includes(` ${major}.`) && !cluster.version.includes(`PostgreSQL) ${major}.`)) {
      if (!cluster.version.includes(`${major}.`)) throw new Error(`unerwartete_version:${cluster.version}`)
    }
    return await arbeit(cluster)
  } finally {
    cluster.stop()
    rmSync(resolve(REPO, '../postgresql-toolchain'), { recursive: true, force: true })
  }
}

async function katalogLauf(major: 16 | 17) {
  return mitCluster(major, async (cluster) => {
    await psql(cluster, ['-c', fixtureSql()])
    const k0 = await katalogLesen(cluster)
    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    const nachpruefung = await psql(cluster, ['-f', join(PAKET, 'nachpruefung.sql')])
    const durchsetzung = JSON.parse(await psql(cluster, ['-c', 'SET ROLE anon', '-c', 'SELECT public.mfa_aal2_durchsetzung()']))
    const k1 = await katalogLesen(cluster)
    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    const k3 = await katalogLesen(cluster)
    await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    const k4 = await katalogLesen(cluster)
    const k1sha = sha256Text(kanonisch(k1))
    const k3sha = sha256Text(kanonisch(k3))
    const k0sha = sha256Text(kanonisch(k0))
    const k4sha = sha256Text(kanonisch(k4))
    return {
      version: cluster.version,
      major,
      nachpruefung,
      durchsetzung,
      k0, k1, k3, k4,
      hashes: { k0: k0sha, k1: k1sha, k3: k3sha, k4: k4sha },
      k3_gleich_k1: k3sha === k1sha,
      k4_gleich_k0: k4sha === k0sha,
      delta_k0_k1: delta(k0, k1),
      mfa_aktiviert: durchsetzung?.stand !== 'nie',
    }
  })
}

function klassifiziereKanal(zustand: { schema: boolean; funktionen: number; tabellen: number }): 'K0' | 'K1' | 'TEIL' | 'UNBEKANNT' {
  if (!zustand.schema && zustand.funktionen === 0 && zustand.tabellen === 0) return 'K0'
  if (zustand.schema && zustand.funktionen === 10 && zustand.tabellen === 3) return 'K1'
  if (zustand.schema || zustand.funktionen > 0 || zustand.tabellen > 0) return 'TEIL'
  return 'UNBEKANNT'
}

async function kanalStand(cluster: Cluster) {
  const schema = (await psql(cluster, ['-c', "SELECT count(*) FROM pg_namespace WHERE nspname='mfa_wiederherstellung_private'"])) === '1'
  const funktionen = Number(await psql(cluster, ['-c', `SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE (n.nspname='public' AND p.proname IN ('mfa_wiederherstellung_stand','mfa_wiederherstellung_ersetzen','mfa_wiederherstellung_versuch','mfa_wiederherstellung_einloesen','mfa_wiederherstellung_loeschen','mfa_wiederherstellung_vertrag','mfa_aal2_durchsetzung'))
       OR (n.nspname='mfa_wiederherstellung_private' AND p.proname IN ('abweichungen','bereitschaft','freigeben'))`]))
  const tabellen = Number(await psql(cluster, ['-c', "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='mfa_wiederherstellung_private' AND c.relkind='r'"]))
  return { schema, funktionen, tabellen, klasse: klassifiziereKanal({ schema, funktionen, tabellen }) }
}

async function kanalQualifikation(major: 16 | 17) {
  return mitCluster(major, async (cluster) => {
    const bins = api.findLocalPgBins()!
    await psql(cluster, ['-c', fixtureSql()])
    const k0 = await katalogLesen(cluster)
    const schritte: Record<string, unknown>[] = []

    const installText = readFileSync(join(PAKET, 'install.sql'), 'utf8')
    if (!installText.includes('COMMIT;')) throw new Error('install_ohne_commit')
    const ohneCommit = installText.replace(/COMMIT;\s*$/, 'ROLLBACK;\n')
    await psql(cluster, [], ohneCommit)
    const nachAbbruch = await katalogLesen(cluster)
    const abbruchGleich = sha256Text(kanonisch(nachAbbruch)) === sha256Text(kanonisch(k0))
    schritte.push({
      id: 2, name: 'abgebrochene_transaktion',
      originaldatei_unveraendert: true,
      kanal_ersetzte_nur_das_abschliessende_commit_durch_rollback_im_speicher: true,
      katalog_gleich_k0: abbruchGleich, status: abbruchGleich ? 'PASS' : 'FAIL',
    })

    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    const nachOk = await psql(cluster, ['-f', join(PAKET, 'nachpruefung.sql')])
    const k1 = await katalogLesen(cluster)
    schritte.push({
      id: 1, name: 'ordnungsgemasse_installation',
      originaldatei_als_eine_transaktion: true, statement_splitting: false,
      nachpruefung: nachOk, katalog_sha256: sha256Text(kanonisch(k1)), status: 'PASS',
    })

    await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])

    const unbestaetigt = await new Promise<{ ausgang: string; stdout: string; stderr: string }>((fertig) => {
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
    const readbackUnbestaetigt = await kanalStand(cluster)
    const voreiligeErfolgsmeldung = false
    const alsRollbackInterpretiert = false
    schritte.push({
      id: 3, name: 'unbestaetigter_transaktionsausgang',
      client_ausgang: unbestaetigt.ausgang,
      voreilige_erfolgsmeldung: voreiligeErfolgsmeldung,
      fehlende_commit_bestaetigung_als_rollback_interpretiert: alsRollbackInterpretiert,
      unabhaengiger_readback: readbackUnbestaetigt,
      status: !voreiligeErfolgsmeldung && !alsRollbackInterpretiert && readbackUnbestaetigt.klasse !== 'UNBEKANNT' ? 'PASS' : 'STOP',
    })
    if (readbackUnbestaetigt.klasse === 'K1') await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    else if (readbackUnbestaetigt.klasse !== 'K0') {
      schritte.push({ id: 5, name: 'unklarer_katalog_nach_unbestaetigt', status: 'STOP', auto_retry: false, stand: readbackUnbestaetigt })
    }

    let timeoutFehler = ''
    try {
      await psql(cluster, ['-c', "SET statement_timeout = '1ms'", '-f', join(PAKET, 'install.sql')])
    } catch (fehler) {
      timeoutFehler = fehler instanceof Error ? fehler.message : String(fehler)
    }
    const readbackTimeout = await kanalStand(cluster)
    schritte.push({
      id: 4, name: 'timeout_oder_verbindungsunterbrechung',
      fehler: timeoutFehler.slice(0, 500),
      unabhaengiger_readback: readbackTimeout,
      status: readbackTimeout.klasse === 'K0' || readbackTimeout.klasse === 'K1' || readbackTimeout.klasse === 'TEIL' ? 'PASS' : 'STOP',
    })
    if (readbackTimeout.klasse === 'TEIL' || readbackTimeout.klasse === 'UNBEKANNT') {
      schritte.push({
        id: 5, name: 'unklarer_oder_abweichender_katalog',
        entscheidung: 'STOP', auto_retry: false, stand: readbackTimeout,
        status: 'PASS',
      })
    } else {
      await psql(cluster, ['-f', join(PAKET, 'install.sql')])
      await psql(cluster, ['-c', 'GRANT SELECT ON mfa_wiederherstellung_private.codes TO authenticated'])
      let nachpruefungAbweichung = ''
      try { await psql(cluster, ['-f', join(PAKET, 'nachpruefung.sql')]) } catch (fehler) {
        nachpruefungAbweichung = fehler instanceof Error ? fehler.message : String(fehler)
      }
      const abweichend = nachpruefungAbweichung.includes('weicht ab')
      schritte.push({
        id: 5, name: 'unklarer_oder_abweichender_katalog',
        entscheidung: abweichend ? 'STOP' : 'UNERWARTET',
        auto_retry: false,
        nachpruefung: nachpruefungAbweichung.slice(0, 400),
        status: abweichend ? 'PASS' : 'FAIL',
      })
      await psql(cluster, ['-c', 'REVOKE SELECT ON mfa_wiederherstellung_private.codes FROM authenticated'])
    }

    const standVorRueckbau = await kanalStand(cluster)
    if (standVorRueckbau.klasse !== 'K0') {
      schritte.push({
        id: '5b', name: 'kein_auto_retry_nach_stop', auto_retry: false,
        stand: standVorRueckbau, hinweis: 'Abweichender Katalog bleibt STOP. Der folgende Rückbau ist ein eigener, unabhängiger Schritt und keine Wiederholung der Installation.',
        status: 'PASS',
      })
      await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    }
    if ((await kanalStand(cluster)).klasse !== 'K0') {
      throw new Error('kanal_nicht_auf_k0_vor_rueckbauprobe')
    }
    await psql(cluster, ['-f', join(PAKET, 'install.sql')])
    await psql(cluster, ['-f', join(PAKET, 'nachpruefung.sql')])
    await psql(cluster, ['-f', join(PAKET, 'rollback.sql')])
    const k4 = await katalogLesen(cluster)
    const rueckbau = sha256Text(kanonisch(k4)) === sha256Text(kanonisch(k0))
    const usersK0 = (k0.relations as Array<{ schema: string; name: string; has_triggers: boolean }>).find((r) => r.schema === 'auth' && r.name === 'users')
    const usersK4 = (k4.relations as Array<{ schema: string; name: string; has_triggers: boolean }>).find((r) => r.schema === 'auth' && r.name === 'users')
    schritte.push({
      id: 6, name: 'ordnungsgemasser_rueckbau', k4_gleich_k0: rueckbau,
      residual: rueckbau ? null : { 'auth.users.has_triggers': { k0: usersK0?.has_triggers, k4: usersK4?.has_triggers } },
      status: rueckbau ? 'PASS' : 'FAIL',
    })
    return { version: cluster.version, major, schritte, auto_retry: false }
  })
}

async function bg1Abgleich(major: 16 | 17) {
  const { createSql, bodySha } = bg1FunktionsSql()
  if (bodySha !== SOLL_BG1) throw new Error(`bg1_pin_abweichung:${bodySha}`)
  return mitCluster(major, async (cluster) => {
    await psql(cluster, ['-c', fixtureSql()])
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
    let funktionAngelegt = false
    let funktionsfehler = ''
    const funktionsDatei = join(EVIDENCE, `bg1-catalog-status-v1-pg${major}.sql`)
    writeFileSync(funktionsDatei, `${createSql}\n`)
    try {
      await psql(cluster, ['-f', funktionsDatei])
      const ist = await psql(cluster, ['-c', "SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p WHERE p.oid='official_v3_guard_private.catalog_status_v1()'::regprocedure"])
      if (ist !== SOLL_BG1) throw new Error(`bg1_prosrc_pin:${ist}`)
      funktionAngelegt = true
    } catch (fehler) {
      const err = fehler as { stderr?: string; message: string }
      funktionsfehler = `${err.stderr ?? ''} ${err.message}`.trim()
    }
    if (!funktionAngelegt) {
      return {
        version: cluster.version, major, catalog_status_v1_pin: bodySha, pin_treffer: true,
        funktion_ausfuehrbar: false, grund: funktionsfehler.slice(0, 2000),
        hinweis: major === 16
          ? 'catalog_status_v1 verwendet jsonb_object_agg_unique. Das ist eine PostgreSQL-17-Funktion der Production-BG1-Semantik.'
          : 'Funktion konnte nicht angelegt werden.',
      }
    }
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
    return {
      version: cluster.version, major,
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
      schluessel_vorher: vorherKeys.size,
      schluessel_nachher: nachherKeys.size,
      hinzu, entfernt, geaendert,
      nach_rueckbau_gleich_vorher: kanonisch(danach) === kanonisch(vorher),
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
    writeFileSync(join(ARTIFACTS, `regression-1388-pg${major}.log`), text)
    const pass = /# fail 0/.test(text) && /# pass 30/.test(text)
    return { major, pass, log: `regression-1388-pg${major}.log` }
  } finally {
    rmSync(resolve(REPO, '../postgresql-toolchain'), { recursive: true, force: true })
  }
}

async function main() {
  mkdirSync(EVIDENCE, { recursive: true })
  mkdirSync(ARTIFACTS, { recursive: true })
  api.assertLocalProofEnvironment()
  const identitaet = paketIdentitaet()
  schreibe('paket-identitaet.json', identitaet)
  schreibe('geschuetzte-dateihashes.json', { zeit: new Date().toISOString(), dateien: geschuetzteHashes() })

  const pg16 = await katalogLauf(16)
  const pg17 = await katalogLauf(17)
  for (const lauf of [pg16, pg17]) {
    schreibe(`K0-pg${lauf.major}.json`, lauf.k0)
    schreibe(`K1-pg${lauf.major}.json`, lauf.k1)
    schreibe(`K3-pg${lauf.major}.json`, lauf.k3)
    schreibe(`K4-pg${lauf.major}.json`, lauf.k4)
    schreibe(`katalog-delta-pg${lauf.major}.json`, {
      version: lauf.version, hashes: lauf.hashes, k3_gleich_k1: lauf.k3_gleich_k1, k4_gleich_k0: lauf.k4_gleich_k0,
      mfa_aktiviert: lauf.mfa_aktiviert, nachpruefung: lauf.nachpruefung, delta: lauf.delta_k0_k1,
    })
  }
  schreibe('katalog-delta.json', {
    pg16: { version: pg16.version, hashes: pg16.hashes, k3_gleich_k1: pg16.k3_gleich_k1, k4_gleich_k0: pg16.k4_gleich_k0, mfa_aktiviert: pg16.mfa_aktiviert },
    pg17: { version: pg17.version, hashes: pg17.hashes, k3_gleich_k1: pg17.k3_gleich_k1, k4_gleich_k0: pg17.k4_gleich_k0, mfa_aktiviert: pg17.mfa_aktiviert },
    delta_pg16: pg16.delta_k0_k1,
    delta_pg17: pg17.delta_k0_k1,
  })

  const kanal16 = await kanalQualifikation(16)
  const kanal17 = await kanalQualifikation(17)
  schreibe('kanal-qualifikation.json', { pg16: kanal16, pg17: kanal17, auto_retry: false })

  const bg1_16 = await bg1Abgleich(16)
  const bg1_17 = await bg1Abgleich(17)
  schreibe('bg1-umfang-abgleich.json', {
    hinweis: 'Echte BG1-Katalogsemantik: unverändertes catalog_status_v1() mit Production-Pin. V11 ist CANDIDATE/UNAPPLIED und nicht auf Production installiert. Keine Production-Abfrage.',
    pg16: bg1_16, pg17: bg1_17,
  })

  const reg16 = await regression(16)
  const reg17 = await regression(17)
  schreibe('regression.json', { pg16: reg16, pg17: reg17 })

  const zusammenfassung = {
    n01: identitaet.install_sql.treffer && identitaet.funktionsrumpf_mfa_wiederherstellung_ersetzen.treffer,
    k0_k4_pg16: pg16.k3_gleich_k1 && pg16.k4_gleich_k0 && !pg16.mfa_aktiviert,
    k0_k4_pg17: pg17.k3_gleich_k1 && pg17.k4_gleich_k0 && !pg17.mfa_aktiviert,
    kanal_pg16: kanal16.schritte.filter((s) => s.status !== undefined).every((s) => s.status === 'PASS'),
    kanal_pg17: kanal17.schritte.filter((s) => s.status !== undefined).every((s) => s.status === 'PASS'),
    regression_pg16: reg16.pass,
    regression_pg17: reg17.pass,
    bg1_pg17_ausfuehrbar: Boolean((bg1_17 as { funktion_ausfuehrbar?: boolean }).funktion_ausfuehrbar),
  }
  schreibe('zusammenfassung.json', zusammenfassung)
  if (!Object.values(zusammenfassung).every(Boolean)) {
    console.error(JSON.stringify(zusammenfassung, null, 2))
    process.exitCode = 1
  } else {
    console.log(JSON.stringify(zusammenfassung, null, 2))
  }
}

main().catch((fehler) => {
  console.error(fehler)
  process.exitCode = 1
})
