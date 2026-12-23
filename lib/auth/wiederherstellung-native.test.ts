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

test('MFA-Wiederherstellung nativ: Installation, Rechte, Einmal-Verbrauch, Sperre, Kaskade, Rückbau', async (t) => {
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
    INSERT INTO auth.users VALUES ('${A}'), ('${B}');`)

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
      await assert.rejects(() => lauf('-c', `SET ROLE ${rolle}`, '-c', `SELECT public.mfa_wiederherstellung_stand('${A}')`), /permission denied/)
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

  await t.test('die Rollout-Zählung wertet nur Sätze, die zum Faktor passen', async () => {
    await sql(`INSERT INTO auth.mfa_factors (user_id, status, created_at) VALUES
      ('${A}', 'verified', now() - interval '1 day'), ('${B}', 'verified', now() + interval '1 day')`)
    await ersetzen(B)
    assert.equal(await datei('rollout-bereitschaft.sql'), '2|1|1')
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
