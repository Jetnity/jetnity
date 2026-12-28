// Echtes PostgreSQL im eigenen Wegwerf-Cluster. Nie gegen eine gehostete Datenbank.
import assert from 'node:assert/strict'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'

import { findLocalPgBins } from '@/scripts/db/official-truth-integrated-pilot-1/local-cluster'

const ausfuehren = promisify(execFile)
const PAKET = join(process.cwd(), 'scripts/db/stripe-ereignisvertrag-1')
const ABO_PAKET = join(process.cwd(), 'scripts/db/abo-ki-kontingent-1')
const MIGRATIONEN = ['20260818040000_modellnutzung', '20260819010000_modell_kontingent_nur_server', '20260820040000_modell_reiseaenderung', '20260917090000_modell_reisebegleiter']
const VOLLLAEUFE = 30
const IDENTISCHE_RUNDEN = 200
const KONFLIKT_RUNDEN = 30

type Cluster = {
  root: string
  data: string
  socket: string
  user: string
  version: string
  stop: () => void
  restart: () => void
}

function lokaleBins() {
  const wurzel = process.env.STRIPE_S2_PG_BIN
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
  const root = mkdtempSync(join(tmpdir(), 'stripe-s2-'))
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
  const version = run(bins.postgres, ['--version']).trim()
  return {
    root, data, socket, user, version,
    stop: () => { stop(); rmSync(root, { recursive: true, force: true }) },
    restart: () => { stop(); start() },
  }
}

test('Stripe-Ereignisvertrag nativ', async (t) => {
  const bins = lokaleBins()
  if (!bins) throw new Error('local_postgresql_not_available')
  const cluster = starten()
  t.after(() => cluster.stop())
  t.diagnostic(cluster.version)

  const psql = bins.psql
  const lauf = async (...argumente: string[]) =>
    (await ausfuehren(psql, [
      '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', cluster.socket, '-p', '5432', '-U', cluster.user, '-d', 'postgres', ...argumente,
    ])).stdout.trim()
  const sql = (text: string) => lauf('-c', text)
  const datei = (name: string, paket = PAKET) => lauf('-f', join(paket, name))
  const als = (rolle: string, text: string) =>
    lauf('-c', `SET ROLE ${rolle}; SET request.jwt.claims = '{"role":"${rolle}"}'`, '-c', text)

  let nummer = 0
  const neuesKonto = async () => {
    nummer += 1
    const id = `00000000-0000-4000-8000-${String(nummer).padStart(12, '0')}`
    await sql(`INSERT INTO auth.users VALUES ('${id}', false, NULL)`)
    return id
  }
  const binden = (konto: string, kunde: string, abo: string) =>
    als('service_role', `SELECT public.stripe_identitaet_binden('${konto}', '${kunde}', '${abo}')`)
  const stand = {
    status: 'aktiv',
    von: '2026-01-01T00:00:00Z',
    bis: '2099-01-01T00:00:00Z',
    anbieter: '2026-06-01T00:00:00Z',
  }
  const sqlText = (wert: string | null) => (wert === null ? 'NULL' : `'${wert}'`)
  const sqlZeit = (wert: string | null) => (wert === null ? 'NULL' : `'${wert}'::timestamptz`)
  const fp = async (
    id: string,
    typ: string,
    kunde: string | null,
    abo: string | null,
    status: string | null = stand.status,
    von: string | null = stand.von,
    bis: string | null = stand.bis,
    anbieter: string | null = stand.anbieter,
  ) => sql(`SELECT stripe_ereignis_private.fingerabdruck_bilden(${sqlText(id)}, ${sqlText(typ)}, ${sqlText(kunde)}, ${sqlText(abo)}, ${sqlText(status)}, ${sqlZeit(von)}, ${sqlZeit(bis)}, ${sqlZeit(anbieter)})`)
  const identitaetSql = async (
    id: string,
    typ: string,
    kunde: string | null,
    abo: string | null,
    teile: {
      erstellt?: string
      statusRoh?: string | null
      statusRohLage?: string
      cancel?: boolean | null
      cancelLage?: string
      pauseLage?: string
      pauseVerhalten?: string | null
      pauseVerhaltenLage?: string
      periodeAb?: string | null
      periodeAbLage?: string
    } = {},
  ) => {
    const erstellt = teile.erstellt ?? '2026-06-01T00:00:00Z'
    const kundeLage = kunde === null ? 'FEHLEND' : 'GUELTIG'
    const aboLage = abo === null ? 'FEHLEND' : 'GUELTIG'
    const statusRoh = teile.statusRoh === undefined ? 'active' : teile.statusRoh
    const statusRohLage = teile.statusRohLage ?? (statusRoh === null ? 'FEHLEND' : 'GUELTIG')
    const cancel = teile.cancel === undefined ? false : teile.cancel
    const cancelLage = teile.cancelLage ?? (cancel === null ? 'NULL' : 'GUELTIG')
    const pauseLage = teile.pauseLage ?? 'NULL'
    const pauseVerhalten = teile.pauseVerhalten === undefined ? null : teile.pauseVerhalten
    const pauseVerhaltenLage = teile.pauseVerhaltenLage ?? (pauseLage === 'GUELTIG' ? (pauseVerhalten === null ? 'FEHLEND' : 'GUELTIG') : 'NULL')
    const periodeAb = teile.periodeAb === undefined ? stand.von : teile.periodeAb
    const periodeAbLage = teile.periodeAbLage ?? (periodeAb === null ? 'FEHLEND' : 'GUELTIG')
    const objektArt = typ.startsWith('customer.subscription.') ? 'subscription' : null
    const objektArtLage = objektArt === null ? 'FEHLEND' : 'GUELTIG'
    const hash = await sql(`SELECT stripe_ereignis_private.ereignis_identitaet_bilden(${sqlText(id)}, ${sqlText(typ)}, ${sqlText(objektArt)}, '${objektArtLage}', ${sqlText(kunde)}, '${kundeLage}', ${sqlText(abo)}, '${aboLage}', ${sqlZeit(erstellt)}, ${sqlText(statusRoh)}, '${statusRohLage}', ${sqlZeit(periodeAb)}, '${periodeAbLage}', ${sqlZeit(stand.bis)}, 'GUELTIG', ${cancel === null ? 'NULL' : cancel ? 'TRUE' : 'FALSE'}, '${cancelLage}', '${pauseLage}', ${sqlText(pauseVerhalten)}, '${pauseVerhaltenLage}', NULL, 'NULL')`)
    return {
      hash,
      sql: `${sqlText(hash)}, ${sqlText(objektArt)}, '${objektArtLage}', ${sqlText(kunde)}, '${kundeLage}', ${sqlText(abo)}, '${aboLage}', ${sqlZeit(erstellt)}, ${sqlText(statusRoh)}, '${statusRohLage}', ${sqlZeit(periodeAb)}, '${periodeAbLage}', ${sqlZeit(stand.bis)}, 'GUELTIG', ${cancel === null ? 'NULL' : cancel ? 'TRUE' : 'FALSE'}, '${cancelLage}', '${pauseLage}', ${sqlText(pauseVerhalten)}, '${pauseVerhaltenLage}', NULL, 'NULL'`,
    }
  }
  const verarbeiten = async (id: string, kunde: string, abo: string, teile: Partial<typeof stand> & { typ?: string; finger?: string; ident?: Parameters<typeof identitaetSql>[4] } = {}) => {
    const typ = teile.typ ?? 'customer.subscription.updated'
    const status = teile.status ?? stand.status
    const anbieter = teile.anbieter ?? stand.anbieter
    const finger = teile.finger ?? await fp(id, typ, kunde, abo, status, stand.von, stand.bis, anbieter)
    const ident = await identitaetSql(id, typ, kunde, abo, teile.ident)
    return als('service_role', `SELECT public.stripe_ereignis_verarbeiten('${id}', '${typ}', ${ident.sql}, '${finger}', '${status}', '${stand.von}', '${stand.bis}', '${anbieter}')`)
  }
  const lesen = async (text: string) => JSON.parse(await verarbeitenRoh(text))
  const verarbeitenRoh = (text: string) => als('service_role', text)

  const wartenAufSperren = async (erwartet: number) => {
    const ende = Date.now() + 10_000
    while (Date.now() < ende) {
      const wartend = Number(await sql(`SELECT count(*) FROM pg_locks WHERE NOT granted`))
      if (wartend >= erwartet) return
      await new Promise((fertig) => setImmediate(fertig))
    }
    throw new Error(`Synchronisationspunkt nicht erreicht: ${erwartet} wartende Sperren`)
  }
  const halten = async (schluesselA: string, schluesselB: string) => {
    const kind = spawn(psql, [
      '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', cluster.socket, '-p', '5432', '-U', cluster.user, '-d', 'postgres',
    ], { stdio: ['pipe', 'pipe', 'pipe'] })
    let bereit = false
    const bereitVersprechen = new Promise<void>((fertig, ablehnen) => {
      kind.stdout.on('data', (stueck) => {
        if (String(stueck).includes('gehalten')) {
          bereit = true
          fertig()
        }
      })
      kind.on('error', ablehnen)
      kind.on('exit', (code) => {
        if (!bereit) ablehnen(new Error(`Halter beendet: ${code}`))
      })
    })
    kind.stdin.write(`SELECT pg_advisory_lock(hashtext('${schluesselA}'), hashtext('${schluesselB}'));\nSELECT 'gehalten';\n`)
    await bereitVersprechen
    return {
      freigeben: async () => {
        kind.stdin.write(`SELECT pg_advisory_unlock(hashtext('${schluesselA}'), hashtext('${schluesselB}'));\n`)
        kind.stdin.end()
        await new Promise((fertig) => kind.on('exit', fertig))
      },
    }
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

  await t.test('ohne die kanonische Übernahme installiert sich nichts', async () => {
    await assert.rejects(() => datei('install.sql'), /Voraussetzung fehlt/)
    assert.equal(await sql(`SELECT to_regnamespace('stripe_ereignis_private') IS NULL`), 't')
  })

  await datei('install.sql', ABO_PAKET)
  await datei('install.sql')
  await datei('install.sql')
  await datei('nachpruefung.sql')

  const vertragslauf = async (marke: string) => {
    const konto = await neuesKonto()
    const kunde = `cus_${marke}`
    const abo = `sub_${marke}`
    assert.equal(await binden(konto, kunde, abo), 'GEBUNDEN')
    assert.equal(await binden(konto, kunde, abo), 'UNVERAENDERT')
    const erst = JSON.parse(await verarbeiten(`evt_${marke}`, kunde, abo))
    assert.equal(erst.ok, true)
    assert.equal(erst.ausgang, 'VERARBEITET')
    assert.equal(erst.abo_gueltig, true)
    assert.equal(erst.ereignis_geschrieben, true)
    assert.equal(erst.abo_geaendert, true)
    assert.equal(erst.uebernahme, 'UEBERNOMMEN')
    assert.equal('berechtigt' in erst, false)
    const wieder = JSON.parse(await verarbeiten(`evt_${marke}`, kunde, abo))
    assert.equal(wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(wieder.ereignis_geschrieben, false)
    assert.equal(wieder.abo_geaendert, false)
    assert.equal(wieder.abo_gueltig, true)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_${marke}'`), '1')
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE anbieter_ref = '${abo}'`), '1')
  }

  await t.test('Erstverarbeitung, identische Wiederholung und widersprüchliche Ereignisidentität', async () => {
    await vertragslauf('erst')
    await assert.rejects(
      () => verarbeiten('evt_erst', 'cus_erst', 'sub_erst', { finger: 'a'.repeat(64) }),
      /Fingerabdruck und Verarbeitungseingaben widersprechen sich/,
    )
    assert.equal(await sql(`SELECT fingerabdruck FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_erst'`), await fp('evt_erst', 'customer.subscription.updated', 'cus_erst', 'sub_erst'))
  })

  await t.test('fehlende oder fremde Zuordnung gibt nichts frei und ändert nichts', async () => {
    const konto = await neuesKonto()
    const fremd = await neuesKonto()
    await binden(konto, 'cus_eigen', 'sub_eigen')
    await assert.rejects(() => verarbeiten('evt_fehlt', 'cus_unbekannt', 'sub_unbekannt'), /Identitätsbindung/)
    await binden(fremd, 'cus_fremd', 'sub_fremd')
    await assert.rejects(() => verarbeiten('evt_fremd', 'cus_fremd', 'sub_eigen'), /Identitätsbindung/)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id IN ('evt_fehlt', 'evt_fremd')`), '0')
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE anbieter_ref IN ('sub_unbekannt', 'sub_eigen')`), '0')
  })

  await t.test('Checkout-Rückkehr und unbekannte Ereignisse bleiben ohne Berechtigung', async () => {
    const checkoutFinger = await fp('evt_checkout', 'checkout.session.completed', null, null, null, null, null, null)
    const checkoutIdent = await identitaetSql('evt_checkout', 'checkout.session.completed', null, null, { statusRoh: null, cancel: null, cancelLage: 'FEHLEND', pauseLage: 'FEHLEND', pauseVerhaltenLage: 'FEHLEND', periodeAb: null, periodeAbLage: 'FEHLEND' })
    const ignoriert = JSON.parse(await als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_checkout', 'checkout.session.completed', ${checkoutIdent.sql}, '${checkoutFinger}', NULL, NULL, NULL, NULL)`))
    assert.equal(ignoriert.ausgang, 'IGNORIERT')
    assert.equal(ignoriert.abo_gueltig, false)
    assert.equal(ignoriert.ereignis_geschrieben, true)
    assert.equal(ignoriert.abo_geaendert, false)
    assert.equal(await sql(`SELECT anbieter_stand IS NULL AND status IS NULL FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_checkout'`), 't')
    const checkoutWiederFinger = await fp('evt_checkout', 'checkout.session.completed', null, null, null, null, null, null)
    const checkoutWieder = JSON.parse(await als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_checkout', 'checkout.session.completed', ${checkoutIdent.sql}, '${checkoutWiederFinger}', NULL, NULL, NULL, NULL)`))
    assert.equal(checkoutWieder.ausgang, 'WIEDERHOLUNG')
    const checkoutZeitIdent = await identitaetSql('evt_checkout', 'checkout.session.completed', null, null, { erstellt: '2026-06-01T00:00:01Z', statusRoh: null, cancel: null, cancelLage: 'FEHLEND', pauseLage: 'FEHLEND', pauseVerhaltenLage: 'FEHLEND', periodeAb: null, periodeAbLage: 'FEHLEND' })
    await assert.rejects(
      () => als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_checkout', 'checkout.session.completed', ${checkoutZeitIdent.sql}, '${checkoutWiederFinger}', NULL, NULL, NULL, NULL)`),
      /Widersprüchliche Ereignisidentität|JT001/,
    )
    assert.equal(await sql(`SELECT anbieter_stand IS NULL FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_checkout'`), 't')
    const fakeFinger = await fp('evt_checkout_fake', 'checkout.session.completed', null, null, null, null, null, '2026-06-01T00:00:00Z')
    const fakeIdent = await identitaetSql('evt_checkout_fake', 'checkout.session.completed', null, null, { statusRoh: null, cancel: null, cancelLage: 'FEHLEND', pauseLage: 'FEHLEND', pauseVerhaltenLage: 'FEHLEND', periodeAb: null, periodeAbLage: 'FEHLEND' })
    await assert.rejects(
      () => als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_checkout_fake', 'checkout.session.completed', ${fakeIdent.sql}, '${fakeFinger}', NULL, NULL, NULL, '2026-06-01T00:00:00Z')`),
      /JT003|Snapshot-Version/,
    )
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_checkout_fake'`), '0')
    const unbekanntFinger = await fp('evt_unbekannt', 'charge.succeeded', null, null, null, null, null, null)
    const unbekanntIdent = await identitaetSql('evt_unbekannt', 'charge.succeeded', null, null, { statusRoh: 'succeeded' })
    const unbekannt = JSON.parse(await als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_unbekannt', 'charge.succeeded', ${unbekanntIdent.sql}, '${unbekanntFinger}', NULL, NULL, NULL, NULL)`))
    assert.equal(unbekannt.ausgang, 'IGNORIERT')
    assert.equal(unbekannt.abo_gueltig, false)
    assert.equal(await sql(`SELECT anbieter_stand IS NULL AND status IS NULL FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_unbekannt'`), 't')
  })

  await t.test('verspätetes und widersprüchliches Anbieterereignis überschreibt keinen neueren Stand unzulässig', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_zeit', 'sub_zeit')
    assert.equal(JSON.parse(await verarbeiten('evt_neu', 'cus_zeit', 'sub_zeit', { status: 'beendet', anbieter: '2026-07-01T00:00:00Z' })).uebernahme, 'UEBERNOMMEN')
    const spaet = JSON.parse(await verarbeiten('evt_alt', 'cus_zeit', 'sub_zeit', { status: 'aktiv', anbieter: '2026-06-01T00:00:00Z' }))
    assert.equal(spaet.uebernahme, 'VERALTET')
    assert.equal(spaet.ereignis_geschrieben, true)
    assert.equal(spaet.abo_geaendert, false)
    assert.equal(spaet.abo_gueltig, false)
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_zeit'`), 'beendet')
    const widerspruch = JSON.parse(await verarbeiten('evt_gleich', 'cus_zeit', 'sub_zeit', { status: 'aktiv', anbieter: '2026-07-01T00:00:00Z' }))
    assert.equal(widerspruch.uebernahme, 'WIDERSPRUCH')
    assert.equal(widerspruch.ereignis_geschrieben, true)
    assert.equal(widerspruch.abo_geaendert, true)
    assert.equal(widerspruch.abo_gueltig, false)
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_zeit'`), 'unklar')
  })

  await t.test('Wiederholung nach Kündigung liest die aktuelle Abo-Gültigkeit, nicht das historische Ergebnis', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_kuend', 'sub_kuend')
    assert.equal(JSON.parse(await verarbeiten('evt_kuend_aktiv', 'cus_kuend', 'sub_kuend')).abo_gueltig, true)
    assert.equal(JSON.parse(await verarbeiten('evt_kuend_ende', 'cus_kuend', 'sub_kuend', { status: 'beendet', anbieter: '2026-08-01T00:00:00Z' })).abo_gueltig, false)
    const wieder = JSON.parse(await verarbeiten('evt_kuend_aktiv', 'cus_kuend', 'sub_kuend'))
    assert.equal(wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(wieder.abo_gueltig, false)
  })

  await t.test('Fehler vor der Übernahme, nach der Übernahme und im Ereignisbuch hinterlassen keinen Teilzustand', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_fehler', 'sub_fehler')
    await sql(`
      CREATE FUNCTION pg_temp.block_abo() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'abo blockiert'; END $$;
    `)
    await sql(`CREATE TRIGGER block_abo BEFORE INSERT ON abo_private.abos FOR EACH STATEMENT EXECUTE FUNCTION pg_temp.block_abo()`).catch(async () => {
      await sql(`CREATE OR REPLACE FUNCTION public.s2_block_abo() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'abo blockiert'; END $$`)
      await sql(`CREATE TRIGGER block_abo BEFORE INSERT ON abo_private.abos FOR EACH STATEMENT EXECUTE FUNCTION public.s2_block_abo()`)
    })
    await assert.rejects(() => verarbeiten('evt_vor', 'cus_fehler', 'sub_fehler'), /abo blockiert/)
    await sql(`DROP TRIGGER IF EXISTS block_abo ON abo_private.abos`)
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE anbieter_ref = 'sub_fehler'`), '0')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_vor'`), '0')

    await sql(`CREATE OR REPLACE FUNCTION public.s2_block_ereignis() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'ereignisbuch blockiert'; END $$`)
    await sql(`CREATE TRIGGER block_ereignis BEFORE INSERT ON stripe_ereignis_private.ereignisse FOR EACH STATEMENT EXECUTE FUNCTION public.s2_block_ereignis()`)
    await assert.rejects(() => verarbeiten('evt_nach', 'cus_fehler', 'sub_fehler'), /ereignisbuch blockiert/)
    await sql(`DROP TRIGGER block_ereignis ON stripe_ereignis_private.ereignisse`)
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE anbieter_ref = 'sub_fehler'`), '0')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_nach'`), '0')
  })

  await t.test('verlorene Commit-Antwort und Wiederaufnahme nach Prozessneustart bleiben idempotent', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_commit', 'sub_commit')
    const erst = JSON.parse(await verarbeiten('evt_commit', 'cus_commit', 'sub_commit'))
    assert.equal(erst.ausgang, 'VERARBEITET')
    // Die Antwort gilt als verloren. Es wird kein Erfolg behauptet; die Wiederaufnahme liest den dauerhaften Stand.
    cluster.restart()
    const wieder = JSON.parse(await verarbeiten('evt_commit', 'cus_commit', 'sub_commit'))
    assert.equal(wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(wieder.ereignis_geschrieben, false)
    assert.equal(wieder.abo_geaendert, false)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_commit'`), '1')
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE anbieter_ref = 'sub_commit'`), '1')
  })

  await t.test('unabhängige Konten bleiben getrennt; Kontolöschung erfindet keine Aufbewahrungsfrist', async () => {
    const a = await neuesKonto()
    const b = await neuesKonto()
    await binden(a, 'cus_a', 'sub_a')
    await binden(b, 'cus_b', 'sub_b')
    assert.equal(JSON.parse(await verarbeiten('evt_a', 'cus_a', 'sub_a')).abo_gueltig, true)
    assert.equal(JSON.parse(await verarbeiten('evt_b', 'cus_b', 'sub_b')).abo_gueltig, true)
    await sql(`DELETE FROM auth.users WHERE id = '${a}'`)
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE konto = '${a}'`), '0')
    await assert.rejects(() => verarbeiten('evt_a2', 'cus_a', 'sub_a'), /Konto ist nicht bestätigt|Identitätsbindung/)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.kunden WHERE konto = '${a}'`), '1')
    assert.equal(JSON.parse(await verarbeiten('evt_b', 'cus_b', 'sub_b')).abo_gueltig, true)
  })

  await t.test('Besucher erreichen nichts, der Dienst nur die zwei Funktionen', async () => {
    for (const rolle of ['anon', 'authenticated', 'service_role']) {
      for (const versuch of [
        'SELECT * FROM stripe_ereignis_private.ereignisse',
        'SELECT * FROM stripe_ereignis_private.kunden',
        'SELECT * FROM stripe_ereignis_private.abos',
      ]) await assert.rejects(() => als(rolle, versuch), /permission denied/, `${rolle}: ${versuch}`)
    }
    const konto = await neuesKonto()
    for (const rolle of ['anon', 'authenticated']) {
      await assert.rejects(() => als(rolle, `SELECT public.stripe_identitaet_binden('${konto}', 'cus_r', 'sub_r')`), /permission denied/)
      await assert.rejects(() => als(rolle, `SELECT public.stripe_ereignis_verarbeiten('evt_r', 'customer.subscription.updated', '${'e'.repeat(64)}', 'subscription', 'GUELTIG', 'cus_r', 'GUELTIG', 'sub_r', 'GUELTIG', '2026-06-01T00:00:00Z', 'active', 'GUELTIG', '2026-01-01T00:00:00Z', 'GUELTIG', '2099-01-01T00:00:00Z', 'GUELTIG', FALSE, 'GUELTIG', 'NULL', NULL, 'NULL', NULL, 'NULL', '${'d'.repeat(64)}', 'aktiv', '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z', '2026-06-01T00:00:00Z')`), /permission denied/)
    }
    await assert.rejects(
      () => lauf('-c', `SET request.jwt.claims = '{"role":"authenticated"}'`, '-c', `SELECT public.stripe_identitaet_binden('${konto}', 'cus_r', 'sub_r')`),
      /nur serverseitig/,
    )
  })

  await t.test('die Nachprüfung bemerkt jede Lockerung', async () => {
    for (const [kaputt, heil] of [
      ['GRANT SELECT ON stripe_ereignis_private.ereignisse TO authenticated', 'REVOKE SELECT ON stripe_ereignis_private.ereignisse FROM authenticated'],
      ['GRANT USAGE ON SCHEMA stripe_ereignis_private TO anon', 'REVOKE USAGE ON SCHEMA stripe_ereignis_private FROM anon'],
      ['ALTER TABLE stripe_ereignis_private.ereignisse DISABLE ROW LEVEL SECURITY', 'ALTER TABLE stripe_ereignis_private.ereignisse ENABLE ROW LEVEL SECURITY'],
      ['CREATE POLICY offen ON stripe_ereignis_private.ereignisse USING (true)', 'DROP POLICY offen ON stripe_ereignis_private.ereignisse'],
      ['GRANT EXECUTE ON FUNCTION public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz) TO authenticated', 'REVOKE EXECUTE ON FUNCTION public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz) FROM authenticated'],
    ]) {
      await sql(kaputt)
      await assert.rejects(() => datei('install.sql'), /Katalog weicht ab/)
      await assert.rejects(() => datei('nachpruefung.sql'), /Katalog weicht ab/)
      await assert.rejects(() => datei('rollback.sql'), /Katalog weicht ab/)
      await sql(heil)
      await datei('install.sql')
      await datei('nachpruefung.sql')
    }
  })

  await t.test('kanonische Berechtigungsregeln bleiben unverändert', async () => {
    const sqlText = readFileSync(join(ABO_PAKET, 'install.sql'), 'utf8')
    assert.match(sqlText, /status IN \('aktiv', 'gekuendigt'\)/)
    const konto = await neuesKonto()
    await binden(konto, 'cus_regel', 'sub_regel')
    await verarbeiten('evt_regel', 'cus_regel', 'sub_regel', { status: 'zahlung_offen' })
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_regel'`), 'zahlung_offen')
    assert.equal(JSON.parse(await verarbeiten('evt_regel', 'cus_regel', 'sub_regel', { status: 'zahlung_offen' })).abo_gueltig, false)
  })

  await t.test('unterschiedliche Ereignisse desselben Abonnements laufen nacheinander und behalten den neueren Stand', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_serie', 'sub_serie')
    const halter = await halten('stripe_ereignis_private.abos', 'sub_serie')
    const alt = verarbeiten('evt_serie_alt', 'cus_serie', 'sub_serie', { status: 'aktiv', anbieter: '2026-06-01T00:00:00Z' })
    const neu = verarbeiten('evt_serie_neu', 'cus_serie', 'sub_serie', { status: 'beendet', anbieter: '2026-07-01T00:00:00Z' })
    await wartenAufSperren(2)
    await halter.freigeben()
    const antworten = await Promise.all([alt, neu])
    assert.equal(antworten.every((zeile) => JSON.parse(zeile).ok === true), true)
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_serie'`), 'beendet')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE abo_ref = 'sub_serie'`), '2')
  })

  await t.test(`${IDENTISCHE_RUNDEN} Runden identischer Parallelzustellung`, async () => {
    for (let runde = 1; runde <= IDENTISCHE_RUNDEN; runde += 1) {
      const konto = await neuesKonto()
      const kunde = `cus_p${runde}`
      const abo = `sub_p${runde}`
      const id = `evt_p${runde}`
      await binden(konto, kunde, abo)
      const halter = await halten('stripe_ereignis_private.ereignisse', id)
      const arbeiter = Array.from({ length: 4 }, () => verarbeiten(id, kunde, abo))
      await wartenAufSperren(4)
      await halter.freigeben()
      const antworten = await Promise.all(arbeiter)
      const gelesen = antworten.map((zeile) => JSON.parse(zeile))
      assert.equal(gelesen.filter((eintrag) => eintrag.ausgang === 'VERARBEITET').length, 1, `Runde ${runde}`)
      assert.equal(gelesen.filter((eintrag) => eintrag.ausgang === 'WIEDERHOLUNG').length, 3, `Runde ${runde}`)
      assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = '${id}'`), '1')
      assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE anbieter_ref = '${abo}'`), '1')
    }
  })

  await t.test(`${KONFLIKT_RUNDEN} Runden konkurrierender widersprüchlicher Zuordnung`, async () => {
    for (let runde = 1; runde <= KONFLIKT_RUNDEN; runde += 1) {
      const a = await neuesKonto()
      const b = await neuesKonto()
      const abo = `sub_k${runde}`
      const halter = await halten('stripe_ereignis_private.abos', abo)
      const links = binden(a, `cus_ka${runde}`, abo).then((wert) => ({ ok: true as const, wert }), (fehler: Error) => ({ ok: false as const, fehler }))
      const rechts = binden(b, `cus_kb${runde}`, abo).then((wert) => ({ ok: true as const, wert }), (fehler: Error) => ({ ok: false as const, fehler }))
      await wartenAufSperren(2)
      await halter.freigeben()
      const [eins, zwei] = await Promise.all([links, rechts])
      const erfolge = [eins, zwei].filter((eintrag) => eintrag.ok)
      const fehler = [eins, zwei].filter((eintrag) => !eintrag.ok)
      assert.equal(erfolge.length, 1, `Runde ${runde}`)
      assert.equal(fehler.length, 1, `Runde ${runde}`)
      assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.abos WHERE abo_ref = '${abo}'`), '1')
      const gewinner = await sql(`SELECT konto FROM stripe_ereignis_private.abos WHERE abo_ref = '${abo}'`)
      assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.kunden WHERE konto = '${gewinner}'`), '1')
      const verlierer = gewinner === a ? b : a
      assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.kunden WHERE konto = '${verlierer}'`), '0')
    }
  })

  await t.test(`${VOLLLAEUFE} unabhängige native Gesamttestläufe`, async () => {
    for (let laufNr = 1; laufNr <= VOLLLAEUFE; laufNr += 1) {
      await vertragslauf(`voll${laufNr}`)
    }
  })

  await t.test('fremde kanonische Abo-Eigentümerschaft verhindert die Bindung und lässt den Speicher unverändert', async () => {
    const eigentuemer = await neuesKonto()
    const fremd = await neuesKonto()
    await als('service_role', `SELECT public.abo_stand_uebernehmen('stripe', 'sub_kanon', '${eigentuemer}', 'aktiv', '${stand.von}', '${stand.bis}', '${stand.anbieter}')`)
    const vorherKunden = await sql(`SELECT count(*) FROM stripe_ereignis_private.kunden`)
    const vorherAbos = await sql(`SELECT count(*) FROM stripe_ereignis_private.abos`)
    const vorherKanon = await sql(`SELECT konto || ':' || status FROM abo_private.abos WHERE anbieter_ref = 'sub_kanon'`)
    await assert.rejects(() => binden(fremd, 'cus_kanon', 'sub_kanon'), /Dieses Abo gehört zu einem anderen Konto/)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.kunden`), vorherKunden)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.abos`), vorherAbos)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.kunden WHERE kunde_ref = 'cus_kanon'`), '0')
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.abos WHERE abo_ref = 'sub_kanon'`), '0')
    assert.equal(await sql(`SELECT konto || ':' || status FROM abo_private.abos WHERE anbieter_ref = 'sub_kanon'`), vorherKanon)
    assert.equal(await binden(eigentuemer, 'cus_kanon', 'sub_kanon'), 'GEBUNDEN')
  })

  await t.test('strukturelle Kontobindung lehnt widersprüchliche Abo-Zeilen ab', async () => {
    const a = await neuesKonto()
    const b = await neuesKonto()
    await sql(`INSERT INTO stripe_ereignis_private.kunden (kunde_ref, konto) VALUES ('cus_fk_a', '${a}'), ('cus_fk_b', '${b}')`)
    await assert.rejects(
      () => sql(`INSERT INTO stripe_ereignis_private.abos (abo_ref, kunde_ref, konto) VALUES ('sub_fk', 'cus_fk_a', '${b}')`),
      /abos_kunde_konto_fk|foreign key/i,
    )
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.abos WHERE abo_ref = 'sub_fk'`), '0')
    await sql(`DELETE FROM stripe_ereignis_private.kunden WHERE kunde_ref IN ('cus_fk_a', 'cus_fk_b')`)
  })

  await t.test('widersprüchliche Verarbeitungseingaben gelten nicht als identische Wiederholung', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_eingabe', 'sub_eingabe')
    const erst = JSON.parse(await verarbeiten('evt_eingabe', 'cus_eingabe', 'sub_eingabe'))
    assert.equal(erst.ausgang, 'VERARBEITET')
    const gespeichert = await sql(`SELECT fingerabdruck || ':' || status FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_eingabe'`)
    const originalFinger = await fp('evt_eingabe', 'customer.subscription.updated', 'cus_eingabe', 'sub_eingabe')
    await assert.rejects(
      () => verarbeiten('evt_eingabe', 'cus_eingabe', 'sub_eingabe', { status: 'beendet', finger: originalFinger }),
      /Fingerabdruck und Verarbeitungseingaben widersprechen sich/,
    )
    await assert.rejects(
      () => verarbeiten('evt_eingabe', 'cus_eingabe', 'sub_eingabe', { ident: { statusRoh: 'canceled' } }),
      /Widersprüchliche Ereignisidentität|JT001/,
    )
    const gleicheIdentitaetNeuerStand = JSON.parse(await verarbeiten('evt_eingabe', 'cus_eingabe', 'sub_eingabe', { status: 'beendet' }))
    assert.equal(gleicheIdentitaetNeuerStand.ausgang, 'WIEDERHOLUNG')
    await assert.rejects(
      () => verarbeiten('evt_neu_falsch', 'cus_eingabe', 'sub_eingabe', { finger: originalFinger }),
      /Fingerabdruck und Verarbeitungseingaben widersprechen sich/,
    )
    assert.equal(await sql(`SELECT fingerabdruck || ':' || status FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_eingabe'`), gespeichert)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_neu_falsch'`), '0')
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_eingabe'`), 'aktiv')
  })

  await t.test('unveränderter Anbieterstand schreibt das Ereignis und ändert den Abo-Stand nicht', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_gleich', 'sub_gleich')
    const erst = JSON.parse(await verarbeiten('evt_gleich_1', 'cus_gleich', 'sub_gleich'))
    assert.equal(erst.uebernahme, 'UEBERNOMMEN')
    assert.equal(erst.ereignis_geschrieben, true)
    assert.equal(erst.abo_geaendert, true)
    const unveraendert = JSON.parse(await verarbeiten('evt_gleich_2', 'cus_gleich', 'sub_gleich'))
    assert.equal(unveraendert.ausgang, 'VERARBEITET')
    assert.equal(unveraendert.uebernahme, 'UNVERAENDERT')
    assert.equal(unveraendert.ereignis_geschrieben, true)
    assert.equal(unveraendert.abo_geaendert, false)
    assert.equal(unveraendert.abo_gueltig, true)
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_gleich'`), 'aktiv')
  })

  await t.test('Wiederholung und konkurrierende kanonische Änderung teilen dieselbe Sperrautorität', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_sperre', 'sub_sperre')
    assert.equal(JSON.parse(await verarbeiten('evt_sperre_alt', 'cus_sperre', 'sub_sperre')).abo_gueltig, true)
    const halter = await halten('abo_private.ki_verbrauch', konto)
    const wieder = verarbeiten('evt_sperre_alt', 'cus_sperre', 'sub_sperre')
    const neu = verarbeiten('evt_sperre_neu', 'cus_sperre', 'sub_sperre', { status: 'beendet', anbieter: '2026-07-01T00:00:00Z' })
    await wartenAufSperren(2)
    await halter.freigeben()
    const [wiederholung, uebernahme] = await Promise.all([wieder, neu])
    assert.equal(JSON.parse(wiederholung).ausgang, 'WIEDERHOLUNG')
    assert.equal(JSON.parse(wiederholung).ereignis_geschrieben, false)
    assert.equal(JSON.parse(uebernahme).ausgang, 'VERARBEITET')
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_sperre'`), 'beendet')
    assert.equal(JSON.parse(await verarbeiten('evt_sperre_alt', 'cus_sperre', 'sub_sperre')).abo_gueltig, false)
  })

  await t.test('kanonischer Fingerabdruck unterscheidet NULL, Leere und Trennzeichen und normalisiert Zeit', async () => {
    const leer = await fp('evt_fp', 'customer.subscription.updated', '', 'sub_fp')
    const fehlt = await fp('evt_fp', 'customer.subscription.updated', null, 'sub_fp')
    assert.notEqual(leer, fehlt)
    const trennerA = await fp('evt_fp', 'customer.subscription.updated', `cus_a${String.fromCharCode(31)}b`, 'sub_fp')
    const trennerB = await fp('evt_fp', 'customer.subscription.updated', 'cus_a', `b${String.fromCharCode(31)}sub_fp`)
    assert.notEqual(trennerA, trennerB)
    const utc = await fp('evt_fp', 'customer.subscription.updated', 'cus_fp', 'sub_fp', 'aktiv', '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z', '2026-06-01T00:00:00Z')
    const versetzt = await fp('evt_fp', 'customer.subscription.updated', 'cus_fp', 'sub_fp', 'aktiv', '2026-01-01T01:00:00+01:00', '2099-01-01T01:00:00+01:00', '2026-06-01T02:00:00+02:00')
    assert.equal(utc, versetzt)
    const konto = await neuesKonto()
    await binden(konto, 'cus_fp', 'sub_fp')
    const erst = JSON.parse(await verarbeiten('evt_fp', 'cus_fp', 'sub_fp'))
    assert.equal(erst.ausgang, 'VERARBEITET')
    const gespeichert = await sql(`SELECT fingerabdruck FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_fp'`)
    const fpIdent = await identitaetSql('evt_fp', 'customer.subscription.updated', 'cus_fp', 'sub_fp')
    const wiederVersetzt = await als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_fp', 'customer.subscription.updated', ${fpIdent.sql}, '${versetzt}', 'aktiv', '2026-01-01T01:00:00+01:00', '2099-01-01T01:00:00+01:00', '2026-06-01T02:00:00+02:00')`)
    assert.equal(JSON.parse(wiederVersetzt).ausgang, 'WIEDERHOLUNG')
    assert.equal(await sql(`SELECT fingerabdruck FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_fp'`), gespeichert)
    await assert.rejects(
      () => als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_fp', 'customer.subscription.updated', ${fpIdent.sql}, '${fehlt}', 'aktiv', '${stand.von}', '${stand.bis}', '${stand.anbieter}')`),
      /Fingerabdruck und Verarbeitungseingaben widersprechen sich|Widersprüchliche Ereignisidentität|unvollständig/,
    )
    assert.equal(await sql(`SELECT fingerabdruck FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_fp'`), gespeichert)
  })

  await t.test('Katalogmanipulation wird von Installation, Nachprüfung und Rückbau abgelehnt', async () => {
    const ablehnen = async (muster: RegExp) => {
      await assert.rejects(() => datei('install.sql'), muster)
      await assert.rejects(() => datei('nachpruefung.sql'), muster)
      await assert.rejects(() => datei('rollback.sql'), muster)
      assert.equal(await sql(`SELECT to_regnamespace('stripe_ereignis_private') IS NOT NULL`), 't')
    }

    await sql(`CREATE TABLE stripe_ereignis_private.fremd (id integer)`)
    await ablehnen(/Katalog weicht ab: Tabellenbestand|Katalog weicht ab: unerwartetes Schemaobjekt/)
    assert.equal(await sql(`SELECT to_regclass('stripe_ereignis_private.fremd') IS NOT NULL`), 't')
    await sql(`DROP TABLE stripe_ereignis_private.fremd`)

    await sql(`ALTER TABLE stripe_ereignis_private.kunden ADD COLUMN extra text`)
    await ablehnen(/Katalog weicht ab: Spalten von kunden/)
    await sql(`ALTER TABLE stripe_ereignis_private.kunden DROP COLUMN extra`)

    await sql(`ALTER TABLE stripe_ereignis_private.kunden ALTER COLUMN gebunden_um SET DEFAULT '2020-01-01T00:00:00Z'`)
    await ablehnen(/Katalog weicht ab: Spalten von kunden/)
    await sql(`ALTER TABLE stripe_ereignis_private.kunden ALTER COLUMN gebunden_um SET DEFAULT pg_catalog.now()`)

    await sql(`ALTER TABLE stripe_ereignis_private.abos DROP CONSTRAINT abos_kunde_konto_fk`)
    await ablehnen(/Katalog weicht ab: Constraints/)
    await sql(`ALTER TABLE stripe_ereignis_private.abos ADD CONSTRAINT abos_kunde_konto_fk FOREIGN KEY (kunde_ref, konto) REFERENCES stripe_ereignis_private.kunden (kunde_ref, konto)`)

    await sql(`ALTER TABLE stripe_ereignis_private.kunden DROP CONSTRAINT kunden_ref_laenge`)
    await sql(`ALTER TABLE stripe_ereignis_private.kunden ADD CONSTRAINT kunden_ref_laenge CHECK (char_length(kunde_ref) BETWEEN 1 AND 201)`)
    await ablehnen(/Katalog weicht ab: Constraints/)
    await sql(`ALTER TABLE stripe_ereignis_private.kunden DROP CONSTRAINT kunden_ref_laenge`)
    await sql(`ALTER TABLE stripe_ereignis_private.kunden ADD CONSTRAINT kunden_ref_laenge CHECK (char_length(kunde_ref) BETWEEN 1 AND 200)`)

    await sql(`ALTER TABLE stripe_ereignis_private.ereignisse DROP CONSTRAINT ereignisse_ausgang`)
    await sql(`ALTER TABLE stripe_ereignis_private.ereignisse ADD CONSTRAINT ereignisse_ausgang CHECK (ausgang IN ('VERARBEITET', 'IGNORIERT')) NOT VALID`)
    await ablehnen(/Katalog weicht ab: Constraints/)
    await sql(`ALTER TABLE stripe_ereignis_private.ereignisse DROP CONSTRAINT ereignisse_ausgang`)
    await sql(`ALTER TABLE stripe_ereignis_private.ereignisse ADD CONSTRAINT ereignisse_ausgang CHECK (ausgang IN ('VERARBEITET', 'IGNORIERT'))`)

    await sql(`DROP INDEX stripe_ereignis_private.stripe_abos_konto_idx`)
    await sql(`CREATE INDEX stripe_abos_konto_idx ON stripe_ereignis_private.abos (kunde_ref)`)
    await ablehnen(/Katalog weicht ab: Indexdefinitionen/)
    await sql(`DROP INDEX stripe_ereignis_private.stripe_abos_konto_idx`)
    await sql(`CREATE INDEX stripe_abos_konto_idx ON stripe_ereignis_private.abos (konto)`)

    await sql(`CREATE FUNCTION stripe_ereignis_private.fremd() RETURNS integer LANGUAGE sql AS 'SELECT 1'`)
    await ablehnen(/Katalog weicht ab: Funktionsbestand/)
    await sql(`DROP FUNCTION stripe_ereignis_private.fremd()`)

    await sql(`CREATE FUNCTION public.s2_trigger() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$`)
    await sql(`CREATE TRIGGER s2_fremd BEFORE INSERT ON stripe_ereignis_private.ereignisse FOR EACH ROW EXECUTE FUNCTION public.s2_trigger()`)
    await ablehnen(/Katalog weicht ab: unerwarteter Trigger/)
    await sql(`DROP TRIGGER s2_fremd ON stripe_ereignis_private.ereignisse`)
    await sql(`DROP FUNCTION public.s2_trigger()`)

    await sql(`CREATE ROLE s2_fremd NOLOGIN`)
    await sql(`ALTER TABLE stripe_ereignis_private.kunden OWNER TO s2_fremd`)
    await ablehnen(/Katalog weicht ab: Eigentümer von kunden/)
    await sql(`ALTER TABLE stripe_ereignis_private.kunden OWNER TO CURRENT_USER`)
    await sql(`DROP ROLE s2_fremd`)

    await sql(`GRANT SELECT (kunde_ref) ON stripe_ereignis_private.kunden TO authenticated`)
    await ablehnen(/Katalog weicht ab: Spalten-ACL von kunden/)
    await sql(`REVOKE SELECT (kunde_ref) ON stripe_ereignis_private.kunden FROM authenticated`)

    await sql(`CREATE ROLE s2_spalte NOLOGIN`)
    await sql(`GRANT SELECT (konto) ON stripe_ereignis_private.abos TO s2_spalte`)
    await ablehnen(/Katalog weicht ab: Spalten-ACL von abos/)
    await sql(`REVOKE SELECT (konto) ON stripe_ereignis_private.abos FROM s2_spalte`)
    await sql(`DROP ROLE s2_spalte`)

    const fkTrigger = await sql(`
      SELECT t.tgname
      FROM pg_trigger t
      JOIN pg_proc p ON p.oid = t.tgfoid
      WHERE t.tgrelid = 'stripe_ereignis_private.abos'::regclass
        AND t.tgisinternal
        AND p.proname = 'RI_FKey_check_ins'
    `)
    await sql(`ALTER TABLE stripe_ereignis_private.abos DISABLE TRIGGER "${fkTrigger}"`)
    await ablehnen(/Katalog weicht ab: Integritätstrigger/)
    await sql(`ALTER TABLE stripe_ereignis_private.abos ENABLE TRIGGER "${fkTrigger}"`)

    const kontoDef = await sql(`SELECT pg_get_functiondef('stripe_ereignis_private.konto_aktiv(uuid)'::regprocedure)`)
    await sql(`CREATE OR REPLACE FUNCTION stripe_ereignis_private.konto_aktiv(_konto uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT true $$`)
    await ablehnen(/Katalog weicht ab: Funktionsrumpf konto_aktiv/)
    await sql(kontoDef)

    await datei('install.sql')
    await datei('nachpruefung.sql')
  })

  await t.test('Installationsidempotenz, unerwartete Abhängigkeit und defensiver Rückbau', async () => {
    await datei('install.sql')
    await datei('nachpruefung.sql')
    await sql(`CREATE VIEW public.s2_fremde_sicht AS SELECT ereignis_id FROM stripe_ereignis_private.ereignisse`)
    await sql('DELETE FROM stripe_ereignis_private.ereignisse; DELETE FROM stripe_ereignis_private.abos; DELETE FROM stripe_ereignis_private.kunden')
    await assert.rejects(() => datei('rollback.sql'), /unerwartete Abhängigkeit|cannot drop|abhängt|dependent/i)
    await sql('DROP VIEW public.s2_fremde_sicht')
    await sql(`ALTER TABLE stripe_ereignis_private.kunden ADD COLUMN extra text`)
    await assert.rejects(() => datei('rollback.sql'), /Katalog weicht ab/)
    assert.equal(await sql(`SELECT to_regnamespace('stripe_ereignis_private') IS NOT NULL`), 't')
    await sql(`ALTER TABLE stripe_ereignis_private.kunden DROP COLUMN extra`)
    const vorher = await sql(`SELECT count(*) FROM abo_private.abos`)
    await datei('rollback.sql')
    await datei('rollback.sql')
    assert.equal(await sql(`SELECT to_regnamespace('stripe_ereignis_private') IS NULL`), 't')
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos`), vorher)
    assert.equal(await sql(`SELECT to_regprocedure('public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)') IS NOT NULL`), 't')
  })

  await t.test('R2: Identität, alte Signatur, Hashmanipulation und Katalog bleiben geschlossen', async () => {
    await datei('install.sql')
    await datei('nachpruefung.sql')
    const konto = await neuesKonto()
    await binden(konto, 'cus_r2', 'sub_r2')
    const erst = JSON.parse(await verarbeiten('evt_r2', 'cus_r2', 'sub_r2'))
    assert.equal(erst.ausgang, 'VERARBEITET')
    await assert.rejects(
      () => verarbeiten('evt_r2', 'cus_r2', 'sub_r2', { ident: { erstellt: '2026-06-02T00:00:00Z' } }),
      /Widersprüchliche Ereignisidentität|JT001/,
    )
    await assert.rejects(
      () => verarbeiten('evt_r2', 'cus_r2', 'sub_r2', { ident: { cancel: true } }),
      /Widersprüchliche Ereignisidentität|JT001/,
    )
    await assert.rejects(
      () => verarbeiten('evt_r2', 'cus_r2', 'sub_r2', { ident: { pauseLage: 'GUELTIG', pauseVerhalten: 'void', pauseVerhaltenLage: 'GUELTIG' } }),
      /Widersprüchliche Ereignisidentität|JT001/,
    )
    const wiederholtOhneNeuenFinger = JSON.parse(await verarbeiten('evt_r2', 'cus_r2', 'sub_r2', { status: 'beendet', anbieter: '2026-07-01T00:00:00Z' }))
    assert.equal(wiederholtOhneNeuenFinger.ausgang, 'WIEDERHOLUNG')
    await sql(`UPDATE stripe_ereignis_private.ereignisse SET ereignis_identitaet = '${'a'.repeat(64)}' WHERE ereignis_id = 'evt_r2'`)
    await assert.rejects(() => verarbeiten('evt_r2', 'cus_r2', 'sub_r2'), /JT003|widersprüchlich/)
    await sql(`UPDATE stripe_ereignis_private.ereignisse SET ereignis_identitaet = (SELECT stripe_ereignis_private.ereignis_identitaet_bilden(ereignis_id, ereignis_typ, objekt_art, objekt_art_lage, kunde_ref, kunde_lage, abo_ref, abo_lage, ereignis_erstellt, status_roh, status_roh_lage, periode_ab_roh, periode_ab_lage, periode_bis_roh, periode_bis_lage, cancel_at_period_end, cancel_at_period_end_lage, pause_collection_lage, pause_verhalten, pause_verhalten_lage, pause_wiederaufnahme, pause_wiederaufnahme_lage) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_r2') WHERE ereignis_id = 'evt_r2'`)
    await sql(`UPDATE stripe_ereignis_private.ereignisse SET status_roh = 'canceled' WHERE ereignis_id = 'evt_r2'`)
    await assert.rejects(() => verarbeiten('evt_r2', 'cus_r2', 'sub_r2'), /JT003|widersprüchlich/)
    await sql(`UPDATE stripe_ereignis_private.ereignisse SET status_roh = 'active' WHERE ereignis_id = 'evt_r2'`)
    await assert.rejects(
      () => als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_alt', 'customer.subscription.updated', '${'d'.repeat(64)}', 'cus_r2', 'sub_r2', 'aktiv', '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z', '2026-06-01T00:00:00Z')`),
      /does not exist|existiert nicht/,
    )
    assert.equal(await sql(`SELECT to_regprocedure('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)') IS NULL`), 't')
  })

  void lesen
})
