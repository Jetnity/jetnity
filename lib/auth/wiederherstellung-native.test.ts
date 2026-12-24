// Echtes PostgreSQL im eigenen Wegwerf-Cluster. Nie gegen eine gehostete Datenbank.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'

import { findLocalPgBins, startLocalProofCluster } from '@/scripts/db/official-truth-integrated-pilot-1/local-cluster'

const ausfuehren = promisify(execFile)
const PAKET = join(process.cwd(), 'scripts/db/mfa-wiederherstellung-1')
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const hex = (bytes: number) => randomBytes(bytes).toString('hex')

test('MFA-Wiederherstellung nativ: Installation, Rechte, Einmal-Verbrauch, Sperre, Freigabe, Kaskade, Rückbau', async (t) => {
  const cluster = startLocalProofCluster()
  t.after(() => cluster.stop())
  const psql = findLocalPgBins()!.psql
  const lauf = async (...argumente: string[]) =>
    (await ausfuehren(psql, [
      '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', cluster.socket, '-p', String(cluster.port), '-U', cluster.user, '-d', cluster.database, ...argumente,
    ])).stdout.trim()
  const sql = (text: string) => lauf('-c', text)
  const datei = (name: string) => lauf('-f', join(PAKET, name))
  const rpc = async (aufruf: string) =>
    JSON.parse(await lauf('-c', 'SET ROLE service_role', '-c', `SELECT public.mfa_wiederherstellung_${aufruf}`))
  const hashes = Array.from({ length: 10 }, () => hex(32))
  const ersetzen = (konto: string, liste = hashes) =>
    rpc(`ersetzen('${konto}', '${hex(16)}', 'scrypt-16384-8-1-32', ARRAY['${liste.join("','")}'])`)

  // Wie bei Supabase: neue Funktionen in public sind zunächst für alle Rollen ausführbar.
  await sql(`
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE auth.mfa_factors (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, status text NOT NULL, created_at timestamptz NOT NULL);
    CREATE TABLE auth.sessions (user_id uuid NOT NULL, aal text);
    INSERT INTO auth.users VALUES ('${A}'), ('${B}');`)

  await t.test('der Bestand ist ohne Installation lesbar und nennt nur Zahlen', async () => {
    assert.equal(await datei('bestand.sql'), '0|0')
    await sql(`INSERT INTO auth.mfa_factors (user_id, status, created_at) VALUES ('${A}', 'verified', now()), ('${A}', 'verified', now()), ('${B}', 'verified', now());
      INSERT INTO auth.sessions VALUES ('${A}', 'aal1'), ('${A}', NULL), ('${B}', 'aal1'), ('${B}', 'aal2')`)
    assert.equal(await datei('bestand.sql'), '2|1')
    await sql('DELETE FROM auth.mfa_factors; DELETE FROM auth.sessions')
  })

  await datei('install.sql')
  assert.match(await datei('nachpruefung.sql'), /stimmen/)

  await t.test('ein zweiter Lauf behält vorhandene Codes', async () => {
    assert.deepEqual(await rpc(`stand('${A}')`), { vorhanden: false })
    assert.equal((await ersetzen(A)).offen, 10)
    await datei('install.sql')
    await datei('nachpruefung.sql')
    assert.equal((await rpc(`stand('${A}')`)).offen, 10)
  })

  await t.test('Besucher und Dienst kommen nicht an die Tabellen, Besucher an keine Funktion', async () => {
    for (const rolle of ['anon', 'authenticated', 'service_role']) {
      await assert.rejects(() => lauf('-c', `SET ROLE ${rolle}`, '-c', 'SELECT * FROM mfa_wiederherstellung_private.codes'), /permission denied/)
    }
    for (const rolle of ['anon', 'authenticated']) {
      for (const aufruf of [
        `stand('${A}')`, `versuch('${A}')`, `loeschen('${A}')`, 'vertrag()', `einloesen('${A}', '${B}', 'x')`, `ersetzen('${A}', 'x', 'x', ARRAY['x'])`,
      ]) {
        await assert.rejects(() => lauf('-c', `SET ROLE ${rolle}`, '-c', `SELECT public.mfa_wiederherstellung_${aufruf}`), /permission denied/, aufruf)
      }
    }
  })

  await t.test('die Dienstrolle kann keine Freigabe erteilen, lesen oder ändern', async () => {
    for (const versuch of [
      'SELECT mfa_wiederherstellung_private.freigeben(9)',
      'SELECT * FROM mfa_wiederherstellung_private.freigabe',
      'INSERT INTO mfa_wiederherstellung_private.freigabe VALUES (1, now(), 0, 0, 0)',
      'DELETE FROM mfa_wiederherstellung_private.freigabe',
    ]) {
      await assert.rejects(() => lauf('-c', 'SET ROLE service_role', '-c', versuch), /permission denied/, versuch)
    }
  })

  await t.test('jede Abweichung an Form oder Rechten fällt auf und verschwindet nach der Rücknahme', async () => {
    const P = 'mfa_wiederherstellung_private'
    const stand = 'FUNCTION public.mfa_wiederherstellung_stand(uuid)'
    assert.deepEqual(await rpc('vertrag()'), { vertrag: 1, abweichungen: 0, freigabe: false })
    for (const [kaputt, heil] of [
      [`ALTER TABLE ${P}.codes DISABLE ROW LEVEL SECURITY`, `ALTER TABLE ${P}.codes ENABLE ROW LEVEL SECURITY`],
      [`CREATE POLICY offen ON ${P}.saetze USING (true)`, `DROP POLICY offen ON ${P}.saetze`],
      [`GRANT SELECT ON ${P}.codes TO authenticated`, `REVOKE SELECT ON ${P}.codes FROM authenticated`],
      [`GRANT SELECT (hash) ON ${P}.codes TO anon`, `REVOKE SELECT (hash) ON ${P}.codes FROM anon`],
      [`GRANT INSERT ON ${P}.freigabe TO service_role`, `REVOKE INSERT ON ${P}.freigabe FROM service_role`],
      [`GRANT USAGE ON SCHEMA ${P} TO PUBLIC`, `REVOKE USAGE ON SCHEMA ${P} FROM PUBLIC`],
      [`GRANT EXECUTE ON ${stand} TO PUBLIC`, `REVOKE EXECUTE ON ${stand} FROM PUBLIC`],
      [`REVOKE EXECUTE ON ${stand} FROM service_role`, `GRANT EXECUTE ON ${stand} TO service_role`],
      [`ALTER ${stand} SECURITY INVOKER`, `ALTER ${stand} SECURITY DEFINER`],
      [`ALTER ${stand} RESET search_path`, `ALTER ${stand} SET search_path = ''`],
      [`ALTER ${stand} OWNER TO anon; GRANT EXECUTE ON ${stand} TO service_role`, `ALTER ${stand} OWNER TO CURRENT_USER`],
      [`ALTER ${stand} RENAME TO weg`, 'ALTER FUNCTION public.weg(uuid) RENAME TO mfa_wiederherstellung_stand'],
      [`ALTER TABLE ${P}.saetze ADD COLUMN klartext text`, `ALTER TABLE ${P}.saetze DROP COLUMN klartext`],
      [`ALTER TABLE ${P}.codes RENAME TO weg`, `ALTER TABLE ${P}.weg RENAME TO codes`],
      [`ALTER TABLE ${P}.codes DROP CONSTRAINT codes_hash_check`, `ALTER TABLE ${P}.codes ADD CONSTRAINT codes_hash_check CHECK (hash ~ '^[0-9a-f]{64}$')`],
      [`ALTER TABLE ${P}.freigabe RENAME TO weg`, `ALTER TABLE ${P}.weg RENAME TO freigabe`],
    ]) {
      await sql(kaputt)
      const gelesen = await rpc('vertrag()')
      assert.ok(gelesen.abweichungen > 0, kaputt)
      await assert.rejects(() => datei('nachpruefung.sql'), /weicht ab/, kaputt)
      await assert.rejects(() => sql(`SELECT ${P}.freigeben(99)`), /Installation weicht ab/, kaputt)
      await sql(heil)
      assert.equal((await rpc('vertrag()')).abweichungen, 0, heil)
    }
  })

  await t.test('acht gleichzeitige Einlösungen desselben Codes: genau eine trifft', async () => {
    const { satz_id } = await rpc(`versuch('${A}')`)
    const ergebnisse = await Promise.all(Array.from({ length: 8 }, () => rpc(`einloesen('${A}', '${satz_id}', '${hashes[0]}')`)))
    assert.equal(ergebnisse.filter((e) => e.eingeloest).length, 1)
    assert.equal((await rpc(`stand('${A}')`)).offen, 9)
    assert.equal((await rpc(`einloesen('${B}', '${satz_id}', '${hashes[1]}')`)).eingeloest, false)
  })

  await t.test('ein neuer Satz entwertet den alten, auch bei bekannter alter Kennung', async () => {
    const { satz_id } = await rpc(`versuch('${A}')`)
    await ersetzen(A, Array.from({ length: 10 }, () => hex(32)))
    assert.equal((await rpc(`einloesen('${A}', '${satz_id}', '${hashes[2]}')`)).eingeloest, false)
    assert.equal(await sql('SELECT count(*) FROM mfa_wiederherstellung_private.codes'), '10')
  })

  await t.test('nach zehn Versuchen gesperrt, nach dem Fenster wieder offen', async () => {
    const versuche = await Promise.all(Array.from({ length: 12 }, () => rpc(`versuch('${A}')`)))
    assert.equal(versuche.filter((v) => v.stand === 'offen').length, 10)
    const gesperrt = await rpc(`versuch('${A}')`)
    assert.equal(gesperrt.stand, 'gesperrt')
    assert.ok(gesperrt.sekunden > 0 && gesperrt.sekunden <= 900)
    await sql(`UPDATE mfa_wiederherstellung_private.saetze SET fenster_beginn = fenster_beginn - interval '16 minutes'`)
    assert.equal((await rpc(`versuch('${A}')`)).stand, 'offen')
  })

  await t.test('zu wenige, doppelte oder ungehashte Werte werden abgelehnt', async () => {
    await assert.rejects(() => ersetzen(B, hashes.slice(0, 3)))
    await assert.rejects(() => ersetzen(B, Array.from({ length: 10 }, () => hashes[0])))
    await assert.rejects(() => ersetzen(B, [...hashes.slice(0, 9), 'ABCD-ABCD-ABCD-ABCD']))
    assert.deepEqual(await rpc(`stand('${B}')`), { vorhanden: false })
  })

  await t.test('die Bereitschaft wertet nur Sätze, die zum Faktor passen, und ist keine Freigabe', async () => {
    await sql(`INSERT INTO auth.mfa_factors (user_id, status, created_at) VALUES
      ('${A}', 'verified', now() - interval '1 day'), ('${B}', 'verified', now() + interval '1 day'), (gen_random_uuid(), 'unverified', now())`)
    await ersetzen(B)
    assert.equal(await datei('rollout-bereitschaft.sql'), '0|2|1|1|f')
  })

  await t.test('Freigabe nur bei vollständiger Bereitschaft oder ausdrücklich erlaubtem Rest', async () => {
    await assert.rejects(() => datei('freigabe.sql'), /1 Konten mit 2FA haben keine gültigen Codes, erlaubt sind 0/)
    await assert.rejects(() => sql('SELECT mfa_wiederherstellung_private.freigeben(NULL)'), /Grenze fehlt/)
    assert.equal((await rpc('vertrag()')).freigabe, false)
    await sql('SELECT mfa_wiederherstellung_private.freigeben(1)')
    assert.equal((await rpc('vertrag()')).freigabe, true)
    assert.equal(await sql('SELECT konten_mit_2fa, ohne_codes, hoechstens_ohne_codes FROM mfa_wiederherstellung_private.freigabe'), '2|1|1')
  })

  await t.test('ein neues Konto ohne Codes und ein zweiter Installationslauf heben die Freigabe nicht auf', async () => {
    await sql("INSERT INTO auth.mfa_factors (user_id, status, created_at) VALUES (gen_random_uuid(), 'verified', now())")
    await datei('install.sql')
    assert.deepEqual(await rpc('vertrag()'), { vertrag: 1, abweichungen: 0, freigabe: true })
    assert.equal(await datei('rollout-bereitschaft.sql'), '0|3|1|2|t')
  })

  await t.test('der Rückbau verlangt zuerst den Widerruf; der Widerruf lässt Codes gültig', async () => {
    await assert.rejects(() => datei('rollback.sql'), /zuerst widerruf\.sql/)
    assert.equal((await rpc(`stand('${B}')`)).offen, 10)
    await datei('widerruf.sql')
    assert.equal((await rpc('vertrag()')).freigabe, false)
    assert.equal((await rpc(`stand('${B}')`)).offen, 10)
  })

  await t.test('eine Freigabe aus einer anderen Vertragsfassung zählt nicht', async () => {
    await sql('INSERT INTO mfa_wiederherstellung_private.freigabe VALUES (2, now(), 0, 0, 0)')
    assert.equal((await rpc('vertrag()')).freigabe, false)
    await datei('widerruf.sql')
  })

  await t.test('zwei gleichzeitige Sätze: am Ende gilt genau einer', async () => {
    const listen = Array.from({ length: 4 }, () => Array.from({ length: 10 }, () => hex(32)))
    await Promise.allSettled(listen.map((liste) => ersetzen(A, liste)))
    assert.equal(await sql(`SELECT count(DISTINCT s.satz_id), count(*) FROM mfa_wiederherstellung_private.saetze s
      JOIN mfa_wiederherstellung_private.codes c USING (satz_id) WHERE s.user_id = '${A}'`), '1|10')
  })

  await t.test('hängt etwas Fremdes daran, bricht der Rückbau ab und löscht nichts', async () => {
    await sql('CREATE VIEW public.fremd AS SELECT count(*) FROM mfa_wiederherstellung_private.codes')
    await assert.rejects(() => datei('rollback.sql'), /depends on|other objects/)
    assert.equal((await rpc('vertrag()')).abweichungen, 0)
    assert.equal((await rpc(`stand('${B}')`)).offen, 10)
    await sql('DROP VIEW public.fremd')
  })

  await t.test('Kontolöschung nimmt Codes mit; der Rückbau lässt nichts zurück', async () => {
    await sql(`DELETE FROM auth.users WHERE id = '${A}'`)
    assert.deepEqual(await rpc(`stand('${A}')`), { vorhanden: false })
    assert.equal(await sql('SELECT count(*) FROM mfa_wiederherstellung_private.codes'), '10')
    await datei('rollback.sql')
    await datei('rollback.sql')
    assert.equal(await sql(`SELECT count(*) FROM pg_proc WHERE proname LIKE 'mfa_wiederherstellung%'`), '0')
    assert.equal(await sql(`SELECT count(*) FROM pg_namespace WHERE nspname LIKE 'mfa_%'`), '0')
    await datei('install.sql')
    await datei('nachpruefung.sql')
  })
})
