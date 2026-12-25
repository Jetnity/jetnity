// Echtes PostgreSQL im eigenen Wegwerf-Cluster. Nie gegen eine gehostete Datenbank.
import assert from 'node:assert/strict'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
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

function starten(): Cluster {
  const bins = findLocalPgBins()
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

function fingerabdruck(teile: string[]): string {
  return createHash('sha256').update(teile.join('|')).digest('hex')
}

test('Stripe-Ereignisvertrag nativ', async (t) => {
  const bins = findLocalPgBins()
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
  const fp = (id: string, typ: string, kunde: string, abo: string, status = stand.status, anbieter = stand.anbieter) =>
    fingerabdruck([id, typ, kunde, abo, status, stand.von, stand.bis, anbieter])
  const verarbeiten = (id: string, kunde: string, abo: string, teile: Partial<typeof stand> & { typ?: string; finger?: string } = {}) => {
    const typ = teile.typ ?? 'customer.subscription.updated'
    const status = teile.status ?? stand.status
    const anbieter = teile.anbieter ?? stand.anbieter
    const finger = teile.finger ?? fp(id, typ, kunde, abo, status, anbieter)
    return als('service_role', `SELECT public.stripe_ereignis_verarbeiten('${id}', '${typ}', '${finger}', '${kunde}', '${abo}', '${status}', '${stand.von}', '${stand.bis}', '${anbieter}')`)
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
    assert.equal(erst.berechtigt, true)
    assert.equal(erst.uebernahme, 'UEBERNOMMEN')
    const wieder = JSON.parse(await verarbeiten(`evt_${marke}`, kunde, abo))
    assert.equal(wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(wieder.geschrieben, false)
    assert.equal(wieder.berechtigt, true)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_${marke}'`), '1')
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE anbieter_ref = '${abo}'`), '1')
  }

  await t.test('Erstverarbeitung, identische Wiederholung und widersprüchliche Ereignisidentität', async () => {
    await vertragslauf('erst')
    await assert.rejects(
      () => verarbeiten('evt_erst', 'cus_erst', 'sub_erst', { finger: 'a'.repeat(64) }),
      /Widersprüchliche Ereignisidentität/,
    )
    assert.equal(await sql(`SELECT fingerabdruck FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_erst'`), fp('evt_erst', 'customer.subscription.updated', 'cus_erst', 'sub_erst'))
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
    const ignoriert = JSON.parse(await als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_checkout', 'checkout.session.completed', '${'b'.repeat(64)}', NULL, NULL, NULL, NULL, NULL, NULL)`))
    assert.equal(ignoriert.ausgang, 'IGNORIERT')
    assert.equal(ignoriert.berechtigt, false)
    const unbekannt = JSON.parse(await als('service_role', `SELECT public.stripe_ereignis_verarbeiten('evt_unbekannt', 'charge.succeeded', '${'c'.repeat(64)}', NULL, NULL, NULL, NULL, NULL, NULL)`))
    assert.equal(unbekannt.ausgang, 'IGNORIERT')
    assert.equal(unbekannt.berechtigt, false)
  })

  await t.test('verspätetes und widersprüchliches Anbieterereignis überschreibt keinen neueren Stand unzulässig', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_zeit', 'sub_zeit')
    assert.equal(JSON.parse(await verarbeiten('evt_neu', 'cus_zeit', 'sub_zeit', { status: 'beendet', anbieter: '2026-07-01T00:00:00Z' })).uebernahme, 'UEBERNOMMEN')
    const spaet = JSON.parse(await verarbeiten('evt_alt', 'cus_zeit', 'sub_zeit', { status: 'aktiv', anbieter: '2026-06-01T00:00:00Z' }))
    assert.equal(spaet.uebernahme, 'VERALTET')
    assert.equal(spaet.berechtigt, false)
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_zeit'`), 'beendet')
    const widerspruch = JSON.parse(await verarbeiten('evt_gleich', 'cus_zeit', 'sub_zeit', { status: 'aktiv', anbieter: '2026-07-01T00:00:00Z' }))
    assert.equal(widerspruch.uebernahme, 'WIDERSPRUCH')
    assert.equal(widerspruch.berechtigt, false)
    assert.equal(await sql(`SELECT status FROM abo_private.abos WHERE anbieter_ref = 'sub_zeit'`), 'unklar')
  })

  await t.test('Wiederholung nach Kündigung liest die aktuelle Berechtigung, nicht das historische Ergebnis', async () => {
    const konto = await neuesKonto()
    await binden(konto, 'cus_kuend', 'sub_kuend')
    assert.equal(JSON.parse(await verarbeiten('evt_kuend_aktiv', 'cus_kuend', 'sub_kuend')).berechtigt, true)
    assert.equal(JSON.parse(await verarbeiten('evt_kuend_ende', 'cus_kuend', 'sub_kuend', { status: 'beendet', anbieter: '2026-08-01T00:00:00Z' })).berechtigt, false)
    const wieder = JSON.parse(await verarbeiten('evt_kuend_aktiv', 'cus_kuend', 'sub_kuend'))
    assert.equal(wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(wieder.berechtigt, false)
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
    assert.equal(wieder.geschrieben, false)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = 'evt_commit'`), '1')
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE anbieter_ref = 'sub_commit'`), '1')
  })

  await t.test('unabhängige Konten bleiben getrennt; Kontolöschung erfindet keine Aufbewahrungsfrist', async () => {
    const a = await neuesKonto()
    const b = await neuesKonto()
    await binden(a, 'cus_a', 'sub_a')
    await binden(b, 'cus_b', 'sub_b')
    assert.equal(JSON.parse(await verarbeiten('evt_a', 'cus_a', 'sub_a')).berechtigt, true)
    assert.equal(JSON.parse(await verarbeiten('evt_b', 'cus_b', 'sub_b')).berechtigt, true)
    await sql(`DELETE FROM auth.users WHERE id = '${a}'`)
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos WHERE konto = '${a}'`), '0')
    await assert.rejects(() => verarbeiten('evt_a2', 'cus_a', 'sub_a'), /Konto ist nicht bestätigt|Identitätsbindung/)
    assert.equal(await sql(`SELECT count(*) FROM stripe_ereignis_private.kunden WHERE konto = '${a}'`), '1')
    assert.equal(JSON.parse(await verarbeiten('evt_b', 'cus_b', 'sub_b')).berechtigt, true)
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
      await assert.rejects(() => als(rolle, `SELECT public.stripe_ereignis_verarbeiten('evt_r', 'customer.subscription.updated', '${'d'.repeat(64)}', 'cus_r', 'sub_r', 'aktiv', '2026-01-01T00:00:00Z', '2099-01-01T00:00:00Z', '2026-06-01T00:00:00Z')`), /permission denied/)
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
      ['GRANT EXECUTE ON FUNCTION public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz) TO authenticated', 'REVOKE EXECUTE ON FUNCTION public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz) FROM authenticated'],
    ]) {
      await sql(kaputt)
      await assert.rejects(() => datei('nachpruefung.sql'), /./)
      await sql(heil)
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
    assert.equal(JSON.parse(await verarbeiten('evt_regel', 'cus_regel', 'sub_regel', { status: 'zahlung_offen' })).berechtigt, false)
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

  await t.test('Installationsidempotenz, unerwartete Abhängigkeit und defensiver Rückbau', async () => {
    await datei('install.sql')
    await datei('nachpruefung.sql')
    await sql(`CREATE VIEW public.s2_fremde_sicht AS SELECT ereignis_id FROM stripe_ereignis_private.ereignisse`)
    await sql('DELETE FROM stripe_ereignis_private.ereignisse; DELETE FROM stripe_ereignis_private.abos; DELETE FROM stripe_ereignis_private.kunden')
    await assert.rejects(() => datei('rollback.sql'), /unerwartete Abhängigkeit|cannot drop|abhängt|dependent/i)
    await sql('DROP VIEW public.s2_fremde_sicht')
    const vorher = await sql(`SELECT count(*) FROM abo_private.abos`)
    await datei('rollback.sql')
    await datei('rollback.sql')
    assert.equal(await sql(`SELECT to_regnamespace('stripe_ereignis_private') IS NULL`), 't')
    assert.equal(await sql(`SELECT count(*) FROM abo_private.abos`), vorher)
    assert.equal(await sql(`SELECT to_regprocedure('public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)') IS NOT NULL`), 't')
  })

  void lesen
})
