// Echtes PostgreSQL im eigenen Wegwerf-Cluster. Nie gegen eine gehostete Datenbank.
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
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
  const oder = (kennung: string | null | undefined) => (kennung ? `'${kennung}'` : 'NULL')
  const ersetzen = async (konto: string, liste = hashes, erwartet?: string | null) =>
    rpc(`ersetzen('${konto}', ${oder(erwartet === undefined ? (await rpc(`stand('${konto}')`)).satz_id : erwartet)}, '${hex(16)}', 'scrypt-16384-8-1-32', ARRAY['${liste.join("','")}'])`)
  const durchsetzung = async (anker?: string) =>
    JSON.parse(await lauf('-c', 'SET ROLE anon', '-c', `SELECT public.mfa_aal2_durchsetzung(${oder(anker)})`))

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
    assert.equal((await ersetzen(A)).ersetzt, true)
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
        `stand('${A}')`, `versuch('${A}')`, `loeschen('${A}', '${B}')`, 'vertrag()', `einloesen('${A}', '${B}', 'x', true)`,
        `ersetzen('${A}', NULL, 'x', 'x', ARRAY['x'])`,
      ]) {
        await assert.rejects(() => lauf('-c', `SET ROLE ${rolle}`, '-c', `SELECT public.mfa_wiederherstellung_${aufruf}`), /permission denied/, aufruf)
      }
    }
  })

  await t.test('nur der öffentliche Schlüssel liest den Stand der Durchsetzung, und der nennt keine Kennung', async () => {
    assert.deepEqual(await durchsetzung(), { stand: 'nie', anker_bekannt: false })
    assert.deepEqual(await durchsetzung(A), { stand: 'nie', anker_bekannt: false })
    for (const rolle of ['authenticated', 'service_role']) {
      await assert.rejects(() => lauf('-c', `SET ROLE ${rolle}`, '-c', 'SELECT public.mfa_aal2_durchsetzung()'), /permission denied/)
    }
  })

  await t.test('die Dienstrolle kann keine Freigabe erteilen, lesen oder ändern', async () => {
    for (const versuch of [
      'SELECT mfa_wiederherstellung_private.freigeben(9)',
      'SELECT * FROM mfa_wiederherstellung_private.freigabe',
      'INSERT INTO mfa_wiederherstellung_private.freigabe VALUES (gen_random_uuid(), now(), 0, 0, 0)',
      'UPDATE mfa_wiederherstellung_private.freigabe SET widerrufen_um = now()',
      'DELETE FROM mfa_wiederherstellung_private.freigabe',
    ]) {
      await assert.rejects(() => lauf('-c', 'SET ROLE service_role', '-c', versuch), /permission denied/, versuch)
    }
  })

  await t.test('jede Abweichung an Form oder Rechten fällt auf und verschwindet nach der Rücknahme', async () => {
    const P = 'mfa_wiederherstellung_private'
    const stand = 'FUNCTION public.mfa_wiederherstellung_stand(uuid)'
    const pflicht = 'FUNCTION public.mfa_aal2_durchsetzung(uuid)'
    assert.deepEqual(await rpc('vertrag()'), { vertrag: 1, abweichungen: 0 })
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
      [`GRANT EXECUTE ON ${pflicht} TO authenticated`, `REVOKE EXECUTE ON ${pflicht} FROM authenticated`],
      [`REVOKE EXECUTE ON ${pflicht} FROM anon`, `GRANT EXECUTE ON ${pflicht} TO anon`],
      [`DROP INDEX ${P}.freigabe_hoechstens_eine_gilt`, `CREATE UNIQUE INDEX freigabe_hoechstens_eine_gilt ON ${P}.freigabe ((true)) WHERE widerrufen_um IS NULL`],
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
    const ergebnisse = await Promise.all(Array.from({ length: 8 }, () => rpc(`einloesen('${A}', '${satz_id}', '${hashes[0]}', true)`)))
    assert.equal(ergebnisse.filter((e) => e.eingeloest).length, 1)
    assert.equal(new Set(ergebnisse.map((e) => e.beginn)).size, 1, 'alle sieben anderen nehmen denselben Vorgang auf')
    assert.equal((await rpc(`stand('${A}')`)).offen, 9)
    assert.deepEqual(await rpc(`einloesen('${B}', '${satz_id}', '${hashes[1]}', true)`), { eingeloest: false, beginn: null })
  })

  await t.test('Wiederaufnahme: nur derselbe Code, 24 Stunden lang, ohne einen weiteren zu entwerten', async () => {
    const { satz_id } = await rpc(`versuch('${A}')`)
    const wieder = (hash: string, neu = false) => rpc(`einloesen('${A}', '${satz_id}', '${hash}', ${neu})`)
    const { beginn } = await wieder(hashes[0])
    assert.ok(beginn)
    assert.deepEqual(await wieder(hashes[0], true), { eingeloest: false, beginn })
    assert.deepEqual(await wieder(hashes[1]), { eingeloest: false, beginn: null })
    assert.equal((await rpc(`stand('${A}')`)).offen, 9)
    const altern = (dauer: string) => sql(`UPDATE mfa_wiederherstellung_private.codes SET eingeloest_um = clock_timestamp() - interval '${dauer}' WHERE eingeloest_um IS NOT NULL`)
    await altern('23 hours 59 minutes')
    assert.ok((await wieder(hashes[0])).beginn)
    await altern('24 hours 1 second')
    assert.deepEqual(await wieder(hashes[0], true), { eingeloest: false, beginn: null })
  })

  await t.test('ein neuer Satz entwertet den alten, auch bei bekannter alter Kennung', async () => {
    const { satz_id } = await rpc(`versuch('${A}')`)
    await rpc(`einloesen('${A}', '${satz_id}', '${hashes[1]}', true)`)
    await ersetzen(A, Array.from({ length: 10 }, () => hex(32)))
    for (const hash of [hashes[1], hashes[2]]) {
      assert.deepEqual(await rpc(`einloesen('${A}', '${satz_id}', '${hash}', true)`), { eingeloest: false, beginn: null })
    }
    assert.equal(await sql('SELECT count(*) FROM mfa_wiederherstellung_private.codes'), '10')
  })

  await t.test('ein verspätetes Löschen trifft den neueren Satz nicht', async () => {
    const alt = (await rpc(`stand('${A}')`)).satz_id
    const { satz_id } = await ersetzen(A, Array.from({ length: 10 }, () => hex(32)))
    await lauf('-c', 'SET ROLE service_role', '-c', `SELECT public.mfa_wiederherstellung_loeschen('${A}', '${alt}')`)
    assert.equal((await rpc(`stand('${A}')`)).satz_id, satz_id)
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

  let kennung = ''
  await t.test('Freigabe nur bei vollständiger Bereitschaft oder ausdrücklich erlaubtem Rest', async () => {
    await assert.rejects(() => datei('freigabe.sql'), /1 Konten mit 2FA haben keine gültigen Codes, erlaubt sind 0/)
    await assert.rejects(() => sql('SELECT mfa_wiederherstellung_private.freigeben(NULL)'), /Grenze fehlt/)
    assert.equal(await sql('SELECT count(*) FROM mfa_wiederherstellung_private.freigabe'), '0')
    assert.equal((await durchsetzung()).stand, 'nie')
    kennung = await sql('SELECT mfa_wiederherstellung_private.freigeben(1)')
    assert.match(kennung, /^[0-9a-f-]{36}$/)
    assert.equal(await datei('freigabe.sql'), kennung, 'eine geltende Freigabe bleibt dieselbe')
    assert.deepEqual(await durchsetzung(kennung), { stand: 'freigegeben', anker_bekannt: true })
    assert.deepEqual(await durchsetzung(A), { stand: 'freigegeben', anker_bekannt: false })
    assert.equal(await sql('SELECT konten_mit_2fa, ohne_codes, hoechstens_ohne_codes FROM mfa_wiederherstellung_private.freigabe'), '2|1|1')
  })

  await t.test('ein neues Konto ohne Codes und ein zweiter Installationslauf heben die Freigabe nicht auf', async () => {
    await sql("INSERT INTO auth.mfa_factors (user_id, status, created_at) VALUES (gen_random_uuid(), 'verified', now())")
    await datei('install.sql')
    assert.equal((await durchsetzung()).stand, 'freigegeben')
    assert.equal(await datei('rollout-bereitschaft.sql'), '0|3|1|2|t')
  })

  await t.test('der Rückbau verlangt zuerst den Widerruf; der Widerruf lässt Codes gültig', async () => {
    await assert.rejects(() => datei('rollback.sql'), /zuerst widerruf\.sql/)
    assert.equal((await rpc(`stand('${B}')`)).offen, 10)
    await datei('widerruf.sql')
    assert.equal(await sql('SELECT count(*) FROM mfa_wiederherstellung_private.freigabe'), '1', 'der Widerruf löscht nichts')
    assert.deepEqual(await durchsetzung(kennung), { stand: 'widerrufen', anker_bekannt: true })
    assert.equal((await rpc(`stand('${B}')`)).offen, 10)
  })

  await t.test('Datenverlust sieht nie wie ein Widerruf aus', async () => {
    const P = 'mfa_wiederherstellung_private'
    const neu = await sql(`SELECT ${P}.freigeben(9)`)
    assert.notEqual(neu, kennung)
    // Eine ältere Sicherung kennt nur die vorige, widerrufene Freigabe.
    await sql(`CREATE TABLE ${P}.kopie AS TABLE ${P}.freigabe; DELETE FROM ${P}.freigabe WHERE kennung = '${neu}'`)
    assert.deepEqual(await durchsetzung(neu), { stand: 'widerrufen', anker_bekannt: false })
    await sql(`DELETE FROM ${P}.freigabe`)
    assert.deepEqual(await durchsetzung(neu), { stand: 'nie', anker_bekannt: false })
    await sql(`ALTER TABLE ${P}.freigabe RENAME TO weg`)
    await assert.rejects(() => durchsetzung(neu), /does not exist/)
    await sql(`ALTER TABLE ${P}.weg RENAME TO freigabe; INSERT INTO ${P}.freigabe TABLE ${P}.kopie; DROP TABLE ${P}.kopie`)
    assert.deepEqual(await durchsetzung(neu), { stand: 'freigegeben', anker_bekannt: true })
  })

  await t.test('acht gleichzeitige Freigaben ergeben eine; eine gescheiterte hinterlässt nichts', async () => {
    const P = 'mfa_wiederherstellung_private'
    await datei('widerruf.sql')
    await assert.rejects(() => datei('freigabe.sql'), /haben keine gültigen Codes/)
    assert.equal((await durchsetzung()).stand, 'widerrufen')
    const kennungen = await Promise.all(Array.from({ length: 8 }, () => sql(`SELECT ${P}.freigeben(9)`)))
    assert.equal(new Set(kennungen).size, 1)
    assert.match(kennungen[0], /^[0-9a-f-]{36}$/)
    assert.equal(await sql(`SELECT count(*) FROM ${P}.freigabe WHERE widerrufen_um IS NULL`), '1')
    await datei('widerruf.sql')
  })

  await t.test('gleichzeitige Sätze: genau einer bekommt Codes, und genau die gelten', async () => {
    const listen = Array.from({ length: 4 }, () => Array.from({ length: 10 }, () => hex(32)))
    const erwartet = (await rpc(`stand('${A}')`)).satz_id
    for (const basis of [erwartet, null]) {
      if (basis === null) await sql(`DELETE FROM mfa_wiederherstellung_private.saetze WHERE user_id = '${A}'`)
      const antworten = await Promise.all(listen.map((liste) => ersetzen(A, liste, basis)))
      const treffer = antworten.filter((antwort) => antwort.ersetzt)
      assert.equal(treffer.length, 1)
      assert.equal((await rpc(`stand('${A}')`)).satz_id, treffer[0].satz_id)
    }
    assert.equal(await sql(`SELECT count(DISTINCT s.satz_id), count(*) FROM mfa_wiederherstellung_private.saetze s
      JOIN mfa_wiederherstellung_private.codes c USING (satz_id) WHERE s.user_id = '${A}'`), '1|10')
  })

  const hashesVon = async (satz: string) =>
    (await sql(`SELECT hash FROM mfa_wiederherstellung_private.codes WHERE satz_id = '${satz}' ORDER BY hash`)).split('\n').filter(Boolean)
  const standPaar = async (konto: string) => {
    const stand = await rpc(`stand('${konto}')`)
    return stand.vorhanden ? `${stand.satz_id}|${stand.offen}|${stand.gesamt}` : 'fehlt'
  }
  const wartenAufSperre = async () => {
    const ende = Date.now() + 10_000
    for (;;) {
      if (await sql(`SELECT count(*) FROM pg_locks WHERE NOT granted`) !== '0') return
      if (Date.now() > ende) throw new Error('keine_beobachtbare_sperre')
      await new Promise((weiter) => setImmediate(weiter))
    }
  }
  const oeffneSitzung = () => {
    const kind = spawn(psql, [
      '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', cluster.socket, '-p', String(cluster.port), '-U', cluster.user, '-d', cluster.database,
    ], { stdio: ['pipe', 'pipe', 'pipe'] })
    let puffer = ''
    let fehler = ''
    kind.stdout.setEncoding('utf8')
    kind.stderr.setEncoding('utf8')
    kind.stdout.on('data', (teil) => { puffer += teil })
    kind.stderr.on('data', (teil) => { fehler += teil })
    const lesenBis = async (marke: string) => {
      for (;;) {
        const stelle = puffer.indexOf(marke)
        if (stelle >= 0) {
          const gelesen = puffer.slice(0, stelle)
          puffer = puffer.slice(stelle + marke.length)
          return gelesen.trim()
        }
        if (kind.exitCode !== null) throw new Error(fehler || `sitzung_endete_vor_${marke}`)
        await new Promise((weiter) => setImmediate(weiter))
      }
    }
    return {
      senden: (text: string) => { kind.stdin.write(`${text}\n`) },
      lesenBis,
      schliessen: async () => {
        kind.stdin.end()
        if (kind.exitCode === null) await new Promise((fertig) => kind.once('exit', fertig))
      },
    }
  }
  const ersetzenSql = (konto: string, erwartet: string | null, liste: string[]) =>
    `SELECT public.mfa_wiederherstellung_ersetzen('${konto}', ${oder(erwartet)}, '${hex(16)}', 'scrypt-16384-8-1-32', ARRAY['${liste.join("','")}'])`

  await t.test('konkurrierende Erstanlage: genau ein Erfolg, und nur dessen Codes gelten', async () => {
    await sql(`DELETE FROM mfa_wiederherstellung_private.saetze WHERE user_id = '${A}'`)
    const listen = Array.from({ length: 4 }, () => Array.from({ length: 10 }, () => hex(32)))
    const antworten = await Promise.all(listen.map((liste) => ersetzen(A, liste, null)))
    const treffer = antworten.filter((antwort) => antwort.ersetzt)
    assert.equal(treffer.length, 1)
    assert.equal(antworten.filter((antwort) => antwort.ersetzt === false).length, 3)
    const stand = await rpc(`stand('${A}')`)
    assert.equal(stand.satz_id, treffer[0].satz_id)
    assert.equal(stand.offen, 10)
    assert.equal(stand.gesamt, 10)
    assert.deepEqual(await hashesVon(treffer[0].satz_id), [...listen[antworten.indexOf(treffer[0])]].sort())
    assert.equal(await sql(`SELECT count(*) FROM mfa_wiederherstellung_private.codes c
      JOIN mfa_wiederherstellung_private.saetze s USING (satz_id) WHERE s.user_id = '${A}'`), '10')
  })

  await t.test('konkurrierende Ersetzung: genau ein Erfolg, der alte Satz gilt nicht mehr', async () => {
    const alt = (await rpc(`stand('${A}')`)).satz_id as string
    const listen = Array.from({ length: 4 }, () => Array.from({ length: 10 }, () => hex(32)))
    const antworten = await Promise.all(listen.map((liste) => ersetzen(A, liste, alt)))
    const treffer = antworten.filter((antwort) => antwort.ersetzt)
    assert.equal(treffer.length, 1)
    const stand = await rpc(`stand('${A}')`)
    assert.equal(stand.satz_id, treffer[0].satz_id)
    assert.notEqual(stand.satz_id, alt)
    assert.deepEqual(await hashesVon(treffer[0].satz_id), [...listen[antworten.indexOf(treffer[0])]].sort())
    assert.equal(await sql(`SELECT count(*) FROM mfa_wiederherstellung_private.codes WHERE satz_id = '${alt}'`), '0')
  })

  await t.test('eine veraltete erwartete Satzidentität ändert den gültigen Satz nicht', async () => {
    const vorher = await standPaar(A)
    const alt = (await rpc(`stand('${A}')`)).satz_id as string
    const neu = await ersetzen(A, Array.from({ length: 10 }, () => hex(32)))
    assert.equal(neu.ersetzt, true)
    const hashesNeu = await hashesVon(neu.satz_id)
    assert.deepEqual(await rpc(`ersetzen('${A}', '${alt}', '${hex(16)}', 'scrypt-16384-8-1-32', ARRAY['${Array.from({ length: 10 }, () => hex(32)).join("','")}'])`), { ersetzt: false })
    assert.equal((await rpc(`stand('${A}')`)).satz_id, neu.satz_id)
    assert.deepEqual(await hashesVon(neu.satz_id), hashesNeu)
    assert.notEqual(await standPaar(A), vorher)
  })

  await t.test('Konfliktverlierer lassen den gültigen Satz unverändert', async () => {
    const satz = (await rpc(`stand('${A}')`)).satz_id as string
    const hashesVorher = await hashesVon(satz)
    const antworten = await Promise.all(Array.from({ length: 4 }, () => ersetzen(A, Array.from({ length: 10 }, () => hex(32)), null)))
    assert.equal(antworten.filter((antwort) => antwort.ersetzt).length, 0)
    assert.equal((await rpc(`stand('${A}')`)).satz_id, satz)
    assert.deepEqual(await hashesVon(satz), hashesVorher)
  })

  await t.test('Fehler und Transaktionsabbruch hinterlassen keinen Teilzustand', async () => {
    const vorher = await standPaar(A)
    const hashesVorher = await hashesVon((await rpc(`stand('${A}')`)).satz_id)
    await assert.rejects(() => ersetzen(A, hashes.slice(0, 3), null))
    assert.equal(await standPaar(A), vorher)
    assert.deepEqual(await hashesVon((await rpc(`stand('${A}')`)).satz_id), hashesVorher)
    const liste = Array.from({ length: 10 }, () => hex(32))
    await lauf('-c', 'BEGIN', '-c', 'SET ROLE service_role', '-c', ersetzenSql(A, (await rpc(`stand('${A}')`)).satz_id, liste), '-c', 'ROLLBACK')
    assert.equal(await standPaar(A), vorher)
    assert.deepEqual(await hashesVon((await rpc(`stand('${A}')`)).satz_id), hashesVorher)
    await sql(`DELETE FROM mfa_wiederherstellung_private.saetze WHERE user_id = '${B}'`)
    await lauf('-c', 'BEGIN', '-c', 'SET ROLE service_role', '-c', ersetzenSql(B, null, liste), '-c', 'ROLLBACK')
    assert.deepEqual(await rpc(`stand('${B}')`), { vorhanden: false })
    assert.equal(await sql(`SELECT count(*) FROM mfa_wiederherstellung_private.codes`), '10')
  })

  await t.test('unabhängige Konten legen gleichzeitig an, ohne einander zu sperren', async () => {
    await sql(`DELETE FROM mfa_wiederherstellung_private.saetze WHERE user_id IN ('${A}', '${B}')`)
    const listeA = Array.from({ length: 10 }, () => hex(32))
    const listeB = Array.from({ length: 10 }, () => hex(32))
    const [antwortA, antwortB] = await Promise.all([ersetzen(A, listeA, null), ersetzen(B, listeB, null)])
    assert.equal(antwortA.ersetzt, true)
    assert.equal(antwortB.ersetzt, true)
    assert.notEqual(antwortA.satz_id, antwortB.satz_id)
    assert.equal((await rpc(`stand('${A}')`)).satz_id, antwortA.satz_id)
    assert.equal((await rpc(`stand('${B}')`)).satz_id, antwortB.satz_id)
    assert.deepEqual(await hashesVon(antwortA.satz_id), [...listeA].sort())
    assert.deepEqual(await hashesVon(antwortB.satz_id), [...listeB].sort())
  })

  await t.test('deterministische Erstanlage: der zweite Aufruf wartet auf den Primärschlüssel und verliert', async () => {
    await sql(`DELETE FROM mfa_wiederherstellung_private.saetze WHERE user_id = '${A}'`)
    const listeA = Array.from({ length: 10 }, () => hex(32))
    const listeB = Array.from({ length: 10 }, () => hex(32))
    const erste = oeffneSitzung()
    const zweite = oeffneSitzung()
    try {
      erste.senden('BEGIN; SET ROLE service_role;')
      erste.senden(`${ersetzenSql(A, null, listeA)};`)
      erste.senden(`SELECT 'ERSTE_BEREIT';`)
      const ersteAntwort = JSON.parse((await erste.lesenBis('ERSTE_BEREIT')).split('\n').filter(Boolean).at(-1) ?? '')
      assert.equal(ersteAntwort.ersetzt, true)
      zweite.senden('BEGIN; SET ROLE service_role;')
      zweite.senden(`${ersetzenSql(A, null, listeB)};`)
      zweite.senden(`SELECT 'ZWEITE_FERTIG';`)
      await wartenAufSperre()
      erste.senden('COMMIT;')
      erste.senden(`SELECT 'ERSTE_COMMIT';`)
      await erste.lesenBis('ERSTE_COMMIT')
      const zweiteAntwort = JSON.parse((await zweite.lesenBis('ZWEITE_FERTIG')).split('\n').filter(Boolean).at(-1) ?? '')
      zweite.senden('COMMIT;')
      assert.deepEqual(zweiteAntwort, { ersetzt: false })
      assert.equal((await rpc(`stand('${A}')`)).satz_id, ersteAntwort.satz_id)
      assert.deepEqual(await hashesVon(ersteAntwort.satz_id), [...listeA].sort())
    } finally {
      await erste.schliessen()
      await zweite.schliessen()
    }
  })

  await t.test('deterministische Ersetzung: der zweite Aufruf wartet auf die Zeilensperre und verliert', async () => {
    const alt = (await rpc(`stand('${A}')`)).satz_id as string
    const listeA = Array.from({ length: 10 }, () => hex(32))
    const listeB = Array.from({ length: 10 }, () => hex(32))
    const erste = oeffneSitzung()
    const zweite = oeffneSitzung()
    try {
      erste.senden('BEGIN; SET ROLE service_role;')
      erste.senden(`${ersetzenSql(A, alt, listeA)};`)
      erste.senden(`SELECT 'ERSTE_BEREIT';`)
      const ersteAntwort = JSON.parse((await erste.lesenBis('ERSTE_BEREIT')).split('\n').filter(Boolean).at(-1) ?? '')
      assert.equal(ersteAntwort.ersetzt, true)
      zweite.senden('BEGIN; SET ROLE service_role;')
      zweite.senden(`${ersetzenSql(A, alt, listeB)};`)
      zweite.senden(`SELECT 'ZWEITE_FERTIG';`)
      await wartenAufSperre()
      erste.senden('COMMIT;')
      erste.senden(`SELECT 'ERSTE_COMMIT';`)
      await erste.lesenBis('ERSTE_COMMIT')
      const zweiteAntwort = JSON.parse((await zweite.lesenBis('ZWEITE_FERTIG')).split('\n').filter(Boolean).at(-1) ?? '')
      zweite.senden('COMMIT;')
      assert.deepEqual(zweiteAntwort, { ersetzt: false })
      assert.equal((await rpc(`stand('${A}')`)).satz_id, ersteAntwort.satz_id)
      assert.deepEqual(await hashesVon(ersteAntwort.satz_id), [...listeA].sort())
    } finally {
      await erste.schliessen()
      await zweite.schliessen()
    }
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
    assert.equal(await sql(`SELECT count(*) FROM pg_proc WHERE proname LIKE 'mfa_%'`), '0')
    assert.equal(await sql(`SELECT count(*) FROM pg_namespace WHERE nspname LIKE 'mfa_%'`), '0')
    await datei('install.sql')
    await datei('nachpruefung.sql')
  })
})
