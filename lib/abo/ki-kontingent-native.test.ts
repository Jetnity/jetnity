// Echtes PostgreSQL im eigenen Wegwerf-Cluster, mit der echten Kostenschranke aus den
// Migrationen. Nie gegen eine gehostete Datenbank.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'

import { ABO_STATUS, aboStandSchema, type AboStand } from '@/lib/abo/abo-stand'
import { anfrageFingerabdruck, kiEntscheidungLesen } from '@/lib/abo/ki-anfrage'
import { MODELL_GRENZEN } from '@/lib/modell/konfiguration'
import { findLocalPgBins, startLocalProofCluster } from '@/scripts/db/official-truth-integrated-pilot-1/local-cluster'

const ausfuehren = promisify(execFile)
const PAKET = join(process.cwd(), 'scripts/db/abo-ki-kontingent-1')
const MIGRATIONEN = ['20260818040000_modellnutzung', '20260819010000_modell_kontingent_nur_server', '20260820040000_modell_reiseaenderung', '20260917090000_modell_reisebegleiter']
const ANONYM = '00000000-0000-4000-8000-0000000000aa'
const GELOESCHT = '00000000-0000-4000-8000-0000000000ab'
const ALTER_WEG = 'public.modell_kontingent_beanspruchen(text, text, text, uuid)'
const RECHTE = `SELECT has_function_privilege('service_role', '${ALTER_WEG}', 'EXECUTE')`

type Entscheidung = { entscheidung: string; nutzung?: string; basis?: string }

test('KI-Testkontingent und Abo nativ', async (t) => {
  const cluster = startLocalProofCluster()
  t.after(() => cluster.stop())
  const psql = findLocalPgBins()!.psql
  const lauf = async (...argumente: string[]) =>
    (await ausfuehren(psql, [
      '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', cluster.socket, '-p', String(cluster.port), '-U', cluster.user, '-d', cluster.database, ...argumente,
    ])).stdout.trim()
  const sql = (text: string) => lauf('-c', text)
  const datei = (name: string) => lauf('-f', join(PAKET, name))
  const als = (rolle: string, text: string) =>
    lauf('-c', `SET ROLE ${rolle}; SET request.jwt.claims = '{"role":"${rolle}"}'`, '-c', text)

  let nummer = 0
  const neuesKonto = async () => {
    nummer += 1
    const id = `00000000-0000-4000-8000-${String(nummer).padStart(12, '0')}`
    await sql(`INSERT INTO auth.users VALUES ('${id}', false, NULL)`)
    return id
  }
  const anfrage = async (konto: string | null, inhalt: string, funktion = 'reisevorschlag', modell = 'gpt-5.6-terra'): Promise<Entscheidung> =>
    JSON.parse(await als('service_role', `SELECT public.ki_anfrage_beanspruchen('${funktion}', '${modell}', ${konto ? `'${konto}'` : 'NULL'}, '${await anfrageFingerabdruck([inhalt])}')`))
  const stand = (konto: string, teile: Partial<AboStand> = {}): AboStand => aboStandSchema.parse({
    anbieter: 'probe', anbieterRef: `abo-${konto}`, konto, status: 'aktiv',
    gueltigAb: '2026-01-01T00:00:00Z', gueltigBis: '2099-01-01T00:00:00Z', anbieterStand: '2026-06-01T00:00:00Z', ...teile,
  })
  const melden = (s: AboStand) =>
    als('service_role', `SELECT public.abo_stand_uebernehmen('${s.anbieter}', '${s.anbieterRef}', '${s.konto}', '${s.status}', '${s.gueltigAb}', '${s.gueltigBis}', '${s.anbieterStand}')`)
  const verbrauch = async (konto: string) => Number(await sql(`SELECT count(*) FROM abo_private.ki_verbrauch WHERE konto = '${konto}'`))
  const gratis = (zahl: number) => sql(readFileSync(join(PAKET, 'kontingent-setzen.sql'), 'utf8').replace('gratis_anfragen = 0', `gratis_anfragen = ${zahl}`))
  // Die Kostenschranke erlaubt vier Aufrufe je Stunde. Wo sie nicht geprüft wird, soll sie nicht dazwischenkommen.
  const schrankeLeeren = () => sql('DELETE FROM public.model_usage')
  const altern = (konto: string) => sql(`UPDATE abo_private.ki_verbrauch SET erstellt_um = erstellt_um - interval '16 minutes' WHERE konto = '${konto}'`)

  // Hält eine Sperre, bis alle Anfragen unterwegs sind. Ohne das wäre ein Wettlauf Glückssache.
  const gestaut = async <T>(sperre: string, starten: () => Promise<T>[]) => {
    const halter = sql(`BEGIN; ${sperre}; SELECT pg_sleep(1.5); COMMIT`)
    await new Promise((fertig) => setTimeout(fertig, 200))
    const antworten = await Promise.all(starten())
    await halter
    return antworten
  }
  const KOSTENSPERRE = `SELECT pg_advisory_xact_lock(hashtext('public.model_usage'), 0)`

  // Wie bei Supabase: neue Funktionen in public sind zunächst für alle Rollen ausführbar.
  await sql(`
    CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, is_anonymous boolean NOT NULL DEFAULT false, deleted_at timestamptz);
    INSERT INTO auth.users VALUES ('${ANONYM}', true, NULL), ('${GELOESCHT}', false, now());
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role' $$;
    CREATE FUNCTION public.darf_betrieb_lesen() RETURNS boolean LANGUAGE sql AS 'SELECT false';`)

  await t.test('ohne die bestehende Kostenschranke installiert sich nichts', async () => {
    await assert.rejects(() => datei('install.sql'), /Voraussetzung fehlt/)
    assert.equal(await sql(`SELECT to_regnamespace('abo_private') IS NULL`), 't')
  })

  for (const name of MIGRATIONEN) await lauf('-f', join(process.cwd(), 'supabase/migrations', `${name}.sql`))
  await datei('install.sql')

  await t.test('installiert, aber nicht freigegeben: nichts wird erlaubt oder gezählt, der bisherige Weg läuft weiter', async () => {
    assert.match(await datei('nachpruefung.sql'), /gratis_anfragen=5 freigegeben=false/)
    const konto = await neuesKonto()
    await melden(stand(konto))
    assert.deepEqual(await anfrage(konto, 'a'), { entscheidung: 'NICHT_FREIGEGEBEN' })
    assert.equal(await verbrauch(konto), 0)
    assert.match(await als('service_role', `SELECT public.modell_kontingent_beanspruchen('reisevorschlag', 'gpt-5.6-terra', '0123456789abcdef')`), /^[0-9a-f-]{36}$/)
  })

  await t.test('Besucher erreichen nichts, der Dienst nur die zwei Funktionen', async () => {
    const konto = await neuesKonto()
    for (const rolle of ['anon', 'authenticated', 'service_role']) {
      for (const versuch of [
        'SELECT * FROM abo_private.ki_verbrauch', 'SELECT * FROM abo_private.abos',
        'UPDATE abo_private.ki_regel SET gratis_anfragen = 100', 'DELETE FROM abo_private.ki_verbrauch',
      ]) await assert.rejects(() => als(rolle, versuch), /permission denied/, `${rolle}: ${versuch}`)
    }
    for (const rolle of ['anon', 'authenticated']) {
      await assert.rejects(() => als(rolle, `SELECT public.ki_anfrage_beanspruchen('reisevorschlag', 'gpt-5.6-terra', '${konto}', '${'0'.repeat(64)}')`), /permission denied/)
      await assert.rejects(() => als(rolle, `SELECT public.abo_stand_uebernehmen('probe', 'x', '${konto}', 'aktiv', now(), now() + interval '1 day', now())`), /permission denied/)
    }
    // Auch mit versehentlich vergebenem Recht bleibt der Weg ohne Dienst-JWT zu.
    await assert.rejects(() => lauf('-c', `SET request.jwt.claims = '{"role":"authenticated"}'`, '-c', `SELECT public.ki_anfrage_beanspruchen('reisevorschlag', 'gpt-5.6-terra', '${konto}', '${'0'.repeat(64)}')`), /nur über den internen Modellweg/)
  })

  await t.test('die Nachprüfung bemerkt jede Lockerung', async () => {
    for (const [kaputt, heil] of [
      ['GRANT SELECT ON abo_private.abos TO authenticated', 'REVOKE SELECT ON abo_private.abos FROM authenticated'],
      ['GRANT UPDATE (gratis_anfragen) ON abo_private.ki_regel TO service_role', 'REVOKE UPDATE (gratis_anfragen) ON abo_private.ki_regel FROM service_role'],
      ['GRANT USAGE ON SCHEMA abo_private TO anon', 'REVOKE USAGE ON SCHEMA abo_private FROM anon'],
      ['ALTER TABLE abo_private.ki_verbrauch DISABLE ROW LEVEL SECURITY', 'ALTER TABLE abo_private.ki_verbrauch ENABLE ROW LEVEL SECURITY'],
      ['CREATE POLICY offen ON abo_private.abos USING (true)', 'DROP POLICY offen ON abo_private.abos'],
      ['GRANT EXECUTE ON FUNCTION public.ki_anfrage_beanspruchen(text,text,uuid,text) TO authenticated', 'REVOKE EXECUTE ON FUNCTION public.ki_anfrage_beanspruchen(text,text,uuid,text) FROM authenticated'],
      ['ALTER FUNCTION public.ki_anfrage_beanspruchen(text,text,uuid,text) RESET search_path', `ALTER FUNCTION public.ki_anfrage_beanspruchen(text,text,uuid,text) SET search_path = ''`],
      ['UPDATE abo_private.ki_regel SET freigegeben = true', 'UPDATE abo_private.ki_regel SET freigegeben = false'],
    ]) {
      await sql(kaputt)
      await assert.rejects(() => datei('nachpruefung.sql'), kaputt)
      await sql(heil)
      await datei('nachpruefung.sql')
    }
  })

  await datei('freigabe.sql')
  await schrankeLeeren()

  await t.test('die Freigabe schliesst den bisherigen Weg ohne Konto und Kontingent', async () => {
    assert.match(await datei('nachpruefung.sql'), /freigegeben=true/)
    assert.equal(await sql(RECHTE), 'f')
    await assert.rejects(() => als('service_role', `SELECT public.modell_kontingent_beanspruchen('reisevorschlag', 'gpt-5.6-terra', '0123456789abcdef')`), /permission denied/)
  })

  await t.test('ohne angemeldetes Konto keine Anfrage', async () => {
    for (const konto of [null, ANONYM, GELOESCHT, '00000000-0000-4000-8000-0000000000ff']) {
      assert.deepEqual(await anfrage(konto, 'a'), { entscheidung: 'KONTO_ERFORDERLICH' }, String(konto))
    }
    assert.equal(await sql('SELECT count(*) FROM public.model_usage'), '0')
  })

  await t.test('Vorgabe 5: fünf Anfragen, die sechste braucht ein Abo, auch nach einem Jahr', async () => {
    const konto = await neuesKonto()
    for (let i = 1; i <= 5; i += 1) {
      const antwort = await anfrage(konto, `frage ${i}`)
      assert.equal(antwort.basis, 'gratis')
      assert.deepEqual(kiEntscheidungLesen(antwort), { ok: true, id: antwort.nutzung })
      await schrankeLeeren()
    }
    assert.deepEqual(await anfrage(konto, 'frage 6'), { entscheidung: 'ABO_ERFORDERLICH' })
    await sql(`UPDATE abo_private.ki_verbrauch SET erstellt_um = erstellt_um - interval '400 days' WHERE konto = '${konto}'`)
    assert.deepEqual(await anfrage(konto, 'frage 6'), { entscheidung: 'ABO_ERFORDERLICH' })
    await datei('install.sql')
    assert.deepEqual(await anfrage(konto, 'frage 6'), { entscheidung: 'ABO_ERFORDERLICH' }, 'eine zweite Installation setzt nichts zurück')
    assert.equal((await anfrage(await neuesKonto(), 'frage 1')).basis, 'gratis', 'ein anderes Konto ist unberührt')
    await schrankeLeeren()
  })

  await t.test('das Kontingent lässt sich ohne Deploy bis 0 senken und nicht darunter', async () => {
    const konto = await neuesKonto()
    assert.equal((await anfrage(konto, 'a')).entscheidung, 'ERLAUBT')
    await datei('kontingent-setzen.sql')
    assert.match(await datei('nachpruefung.sql'), /gratis_anfragen=0/)
    assert.deepEqual(await anfrage(konto, 'b'), { entscheidung: 'ABO_ERFORDERLICH' })
    assert.deepEqual(await anfrage(await neuesKonto(), 'a'), { entscheidung: 'ABO_ERFORDERLICH' })
    await assert.rejects(() => gratis(-1), /violates check constraint/)
    await datei('install.sql')
    assert.match(await datei('nachpruefung.sql'), /gratis_anfragen=0 freigegeben=true/, 'eine zweite Installation behält beides')
    await gratis(5)
    await schrankeLeeren()
  })

  await t.test('eine Wiederholung zählt einmal, höchstens sechs Modellaufrufe und fünfzehn Minuten lang', async () => {
    const konto = await neuesKonto()
    for (let i = 0; i < 6; i += 1) {
      assert.equal((await anfrage(konto, 'gleich')).entscheidung, 'ERLAUBT')
      await schrankeLeeren()
    }
    assert.deepEqual(await anfrage(konto, 'gleich'), { entscheidung: 'WIEDERHOLUNG_ERSCHOEPFT' })
    assert.equal(await verbrauch(konto), 1)
    await anfrage(konto, 'gleich', 'reisebegleiter')
    assert.equal(await verbrauch(konto), 2, 'eine andere Funktion ist eine andere Anfrage')
    await altern(konto)
    assert.equal((await anfrage(konto, 'gleich')).entscheidung, 'ERLAUBT')
    assert.equal(await verbrauch(konto), 3)
    await schrankeLeeren()
  })

  await t.test('eine begonnene Anfrage darf zu Ende laufen, wenn sie die letzte war', async () => {
    await gratis(1)
    const konto = await neuesKonto()
    assert.equal((await anfrage(konto, 'letzte')).entscheidung, 'ERLAUBT')
    assert.equal((await anfrage(konto, 'letzte', 'reisevorschlag', 'gpt-5.6-sol')).entscheidung, 'ERLAUBT')
    assert.equal((await anfrage(konto, 'neue')).entscheidung, 'ABO_ERFORDERLICH')
    await gratis(5)
    await schrankeLeeren()
  })

  // Alles, was bei der Buchung bestätigt wurde. Nur der Zähler der Modellaufrufe läuft weiter.
  const bestaetigt = (konto: string) => sql(`SELECT json_agg(to_jsonb(v) - 'modellaufrufe' ORDER BY id) FROM abo_private.ki_verbrauch v WHERE konto = '${konto}'`)
  const aufrufe = (konto: string) => sql(`SELECT string_agg(modellaufrufe::text, ',' ORDER BY id) FROM abo_private.ki_verbrauch WHERE konto = '${konto}'`)
  const gebucht = () => sql('SELECT count(*) FROM public.model_usage')

  await t.test('Kontingent 0 stoppt auch die Wiederholung einer begonnenen kostenlosen Anfrage', async () => {
    const konto = await neuesKonto()
    assert.equal((await anfrage(konto, 'begonnen')).entscheidung, 'ERLAUBT')
    const vorher = await bestaetigt(konto)
    await gratis(0)
    for (const modell of ['gpt-5.6-terra', 'gpt-5.6-sol']) {
      assert.deepEqual(await anfrage(konto, 'begonnen', 'reisevorschlag', modell), { entscheidung: 'ABO_ERFORDERLICH' })
    }
    assert.deepEqual([await bestaetigt(konto), await aufrufe(konto), await gebucht()], [vorher, '1', '1'], 'ein Nein bucht nichts und ändert nichts')
    await gratis(5)
    assert.equal((await anfrage(konto, 'begonnen')).entscheidung, 'ERLAUBT')
    assert.deepEqual([await bestaetigt(konto), await aufrufe(konto)], [vorher, '2'])
    await schrankeLeeren()
  })

  await t.test('auch ein nur gesenktes Kontingent gilt für Wiederholungen', async () => {
    const konto = await neuesKonto()
    for (const inhalt of ['a', 'b', 'c']) await anfrage(konto, inhalt)
    await schrankeLeeren()
    await gratis(2)
    for (const inhalt of ['a', 'c']) assert.deepEqual(await anfrage(konto, inhalt), { entscheidung: 'ABO_ERFORDERLICH' })
    await gratis(3)
    assert.equal((await anfrage(konto, 'c')).entscheidung, 'ERLAUBT')
    assert.deepEqual(await anfrage(konto, 'd'), { entscheidung: 'ABO_ERFORDERLICH' })
    assert.equal(await aufrufe(konto), '1,1,2')
    await gratis(5)
    await schrankeLeeren()
  })

  await t.test('eine kostenlos begonnene Anfrage läuft bei Kontingent 0 nur mit gültigem Abo weiter, ohne zweite Buchung', async () => {
    const konto = await neuesKonto()
    await anfrage(konto, 'begonnen')
    const vorher = await bestaetigt(konto)
    await gratis(0)
    const meldungen: [AboStand['status'], string][] = [
      ['zahlung_offen', 'ABO_ERFORDERLICH'], ['unklar', 'ABO_UNKLAR'], ['aktiv', 'ERLAUBT'], ['gekuendigt', 'ERLAUBT'], ['beendet', 'ABO_ERFORDERLICH'],
    ]
    for (const [i, [status, erwartet]] of meldungen.entries()) {
      await melden(stand(konto, { status, anbieterStand: `2026-06-0${i + 1}T00:00:00Z` }))
      const antwort = await anfrage(konto, 'begonnen')
      assert.equal(antwort.entscheidung, erwartet, status)
      if (erwartet === 'ERLAUBT') assert.equal(antwort.basis, 'abo', 'genannt wird, was den Aufruf jetzt erlaubt')
    }
    assert.deepEqual([await bestaetigt(konto), await aufrufe(konto)], [vorher, '3'], 'die Buchung bleibt gratis und einzeln')
    await gratis(5)
    await schrankeLeeren()
  })

  await t.test('ein unklarer Abo-Stand sperrt auch Wiederholungen, egal worauf sie gebucht sind', async () => {
    for (const mitAbo of [false, true]) {
      const konto = await neuesKonto()
      if (mitAbo) await melden(stand(konto))
      assert.equal((await anfrage(konto, 'begonnen')).basis, mitAbo ? 'abo' : 'gratis')
      const vorher = await bestaetigt(konto)
      await melden(stand(konto, { status: 'unklar', anbieterStand: '2026-07-01T00:00:00Z' }))
      assert.deepEqual(await anfrage(konto, 'begonnen'), { entscheidung: 'ABO_UNKLAR' })
      assert.deepEqual([await bestaetigt(konto), await aufrufe(konto)], [vorher, '1'])
    }
    await schrankeLeeren()
  })

  await t.test('endet das Abo, läuft seine Anfrage nicht am Testkontingent vorbei und nicht über sechs Aufrufe', async () => {
    const konto = await neuesKonto()
    await melden(stand(konto))
    for (let i = 0; i < 4; i += 1) await anfrage(konto, 'begonnen')
    await schrankeLeeren()
    await melden(stand(konto, { status: 'beendet', anbieterStand: '2026-07-01T00:00:00Z' }))
    await gratis(0)
    assert.deepEqual(await anfrage(konto, 'begonnen'), { entscheidung: 'ABO_ERFORDERLICH' })
    await gratis(5)
    for (let i = 0; i < 2; i += 1) assert.equal((await anfrage(konto, 'begonnen')).basis, 'gratis')
    assert.deepEqual(await anfrage(konto, 'begonnen'), { entscheidung: 'WIEDERHOLUNG_ERSCHOEPFT' })
    assert.equal(await aufrufe(konto), '4,2')
    await schrankeLeeren()
  })

  await t.test('Kostenschranke, Widerruf und gelöschtes Konto gelten auch für Wiederholungen', async () => {
    const konto = await neuesKonto()
    for (let i = 0; i < MODELL_GRENZEN.jeKennungStunde; i += 1) await anfrage(konto, 'begonnen')
    await assert.rejects(() => anfrage(konto, 'begonnen'), /in der letzten Stunde/)
    assert.equal(await aufrufe(konto), String(MODELL_GRENZEN.jeKennungStunde), 'eine abgelehnte Wiederholung zählt nicht')
    await schrankeLeeren()
    await datei('widerruf.sql')
    assert.deepEqual(await anfrage(konto, 'begonnen'), { entscheidung: 'NICHT_FREIGEGEBEN' })
    await datei('freigabe.sql')
    await sql(`UPDATE auth.users SET deleted_at = now() WHERE id = '${konto}'`)
    assert.deepEqual(await anfrage(konto, 'begonnen'), { entscheidung: 'KONTO_ERFORDERLICH' })
    assert.equal(await gebucht(), '0')
  })

  await t.test('was sich während des Wartens ändert, gilt schon: Kontingent und Ablauf des Abos', async () => {
    const konto = await neuesKonto()
    const kontosperre = `SELECT pg_advisory_xact_lock(hashtext('abo_private.ki_verbrauch'), hashtext('${konto}'))`
    await anfrage(konto, 'begonnen')
    const gesenkt = await gestaut(`${kontosperre}; UPDATE abo_private.ki_regel SET gratis_anfragen = 0`, () => [anfrage(konto, 'begonnen'), anfrage(konto, 'neu')])
    assert.deepEqual(gesenkt, [{ entscheidung: 'ABO_ERFORDERLICH' }, { entscheidung: 'ABO_ERFORDERLICH' }])
    await melden(stand(konto, { gueltigBis: new Date(Date.now() + 1000).toISOString() }))
    assert.deepEqual(await gestaut(kontosperre, () => [anfrage(konto, 'begonnen')]), [{ entscheidung: 'ABO_ERFORDERLICH' }])
    assert.equal(await aufrufe(konto), '1')
    await gratis(5)
    await schrankeLeeren()
  })

  await t.test('Kontingent und Abo ändern sich nicht unter einer laufenden Entscheidung', async () => {
    const konto = await neuesKonto()
    await melden(stand(konto))
    const beendet = stand(konto, { status: 'beendet', anbieterStand: '2026-07-01T00:00:00Z' })
    const [antwort] = await gestaut<Entscheidung | void>(KOSTENSPERRE, () => [
      anfrage(konto, 'laufend'),
      (async () => {
        await new Promise((fertig) => setTimeout(fertig, 400))
        await assert.rejects(() => lauf('-c', `SET lock_timeout = '100ms'`, '-c', 'UPDATE abo_private.ki_regel SET gratis_anfragen = 0'), /lock timeout/)
        await assert.rejects(() => lauf('-c', `SET ROLE service_role; SET request.jwt.claims = '{"role":"service_role"}'; SET lock_timeout = '100ms'`, '-c',
          `SELECT public.abo_stand_uebernehmen('${beendet.anbieter}', '${beendet.anbieterRef}', '${konto}', 'beendet', '${beendet.gueltigAb}', '${beendet.gueltigBis}', '${beendet.anbieterStand}')`), /lock timeout/)
      })(),
    ])
    assert.equal((antwort as Entscheidung).basis, 'abo')
    assert.equal(await melden(beendet), 'UEBERNOMMEN')
    await schrankeLeeren()
  })

  await t.test('zwölf gleichzeitige Anfragen bei einer freien: genau eine kommt durch', async () => {
    await gratis(1)
    const konto = await neuesKonto()
    const antworten = await gestaut(KOSTENSPERRE, () => Array.from({ length: 12 }, (_, i) => anfrage(konto, `parallel ${i}`)))
    assert.equal(antworten.filter((a) => a.entscheidung === 'ERLAUBT').length, 1)
    assert.equal(antworten.filter((a) => a.entscheidung === 'ABO_ERFORDERLICH').length, 11)
    assert.equal(await verbrauch(konto), 1)
    assert.equal(await sql('SELECT count(*) FROM public.model_usage'), '1')
    await gratis(5)
    await schrankeLeeren()
  })

  await t.test('drei gleichzeitige gleiche Anfragen: ein Verbrauch, drei Buchungen', async () => {
    const konto = await neuesKonto()
    const antworten = await gestaut(KOSTENSPERRE, () => Array.from({ length: 3 }, () => anfrage(konto, 'doppelklick')))
    assert.ok(antworten.every((a) => a.entscheidung === 'ERLAUBT'))
    assert.equal(new Set(antworten.map((a) => a.nutzung)).size, 3)
    assert.equal(await verbrauch(konto), 1)
    await schrankeLeeren()
  })

  await t.test('verschiedene Konten gleichzeitig blockieren sich nicht gegenseitig', async () => {
    const konten = [await neuesKonto(), await neuesKonto(), await neuesKonto(), await neuesKonto()]
    const antworten = await Promise.all(konten.flatMap((konto) => [anfrage(konto, 'x'), anfrage(konto, 'y')]))
    assert.ok(antworten.every((a) => a.entscheidung === 'ERLAUBT'))
    for (const konto of konten) assert.equal(await verbrauch(konto), 2)
    await schrankeLeeren()
  })

  await t.test('lehnt die Kostenschranke ab, wird nichts vom Testkontingent verbraucht', async () => {
    const konto = await neuesKonto()
    for (let i = 0; i < MODELL_GRENZEN.jeKennungStunde; i += 1) await anfrage(konto, `n${i}`)
    await assert.rejects(() => anfrage(konto, 'zu viel'), /in der letzten Stunde/)
    assert.equal(await verbrauch(konto), MODELL_GRENZEN.jeKennungStunde)
    await schrankeLeeren()
    await assert.rejects(() => anfrage(konto, 'falsches Modell', 'reisevorschlag', 'unbekannt'), /nicht richtig konfiguriert/)
    await assert.rejects(() => anfrage(konto, 'falsche Funktion', 'unbekannt'), /model_usage_funktion_werte/)
    assert.equal(await verbrauch(konto), MODELL_GRENZEN.jeKennungStunde)
  })

  await t.test('nur ein bestätigtes, laufendes Abo gilt', async () => {
    await gratis(0)
    const faelle: [Partial<AboStand>, string][] = [
      [{ status: 'aktiv' }, 'ERLAUBT'],
      [{ status: 'gekuendigt' }, 'ERLAUBT'],
      [{ status: 'zahlung_offen' }, 'ABO_ERFORDERLICH'],
      [{ status: 'beendet' }, 'ABO_ERFORDERLICH'],
      [{ status: 'unklar' }, 'ABO_UNKLAR'],
      [{ gueltigBis: '2026-02-01T00:00:00Z' }, 'ABO_ERFORDERLICH'],
      [{ gueltigAb: '2098-01-01T00:00:00Z' }, 'ABO_ERFORDERLICH'],
    ]
    for (const [teile, erwartet] of faelle) {
      const konto = await neuesKonto()
      assert.equal(await melden(stand(konto, teile)), 'UEBERNOMMEN')
      assert.equal((await anfrage(konto, 'a')).entscheidung, erwartet, JSON.stringify(teile))
    }
    await gratis(5)
    await schrankeLeeren()
  })

  await t.test('ein Abo schont das Testkontingent, und danach ist der Rest noch da', async () => {
    const konto = await neuesKonto()
    await anfrage(konto, 'gratis')
    await melden(stand(konto))
    assert.equal((await anfrage(konto, 'mit abo')).basis, 'abo')
    await melden(stand(konto, { status: 'beendet', anbieterStand: '2026-07-01T00:00:00Z' }))
    assert.equal((await anfrage(konto, 'mit abo')).basis, 'gratis', 'eine Abo-Anfrage läuft ohne Abo nicht weiter')
    assert.equal(await sql(`SELECT string_agg(basis, ',' ORDER BY id) FROM abo_private.ki_verbrauch WHERE konto = '${konto}'`), 'gratis,abo,gratis')
    await schrankeLeeren()
  })

  await t.test('ein unklarer Abo-Stand verbraucht kein Testkontingent; ein zweites gültiges Abo zählt', async () => {
    const konto = await neuesKonto()
    await melden(stand(konto, { status: 'unklar' }))
    assert.deepEqual(await anfrage(konto, 'a'), { entscheidung: 'ABO_UNKLAR' })
    assert.equal(await verbrauch(konto), 0)
    await melden(stand(konto, { anbieterRef: 'zweites' }))
    assert.equal((await anfrage(konto, 'a')).basis, 'abo')
    await schrankeLeeren()
  })

  await t.test('Abo-Meldungen: doppelt, verspätet, widersprüchlich, aus der Zukunft, für ein fremdes Konto', async () => {
    const konto = await neuesKonto()
    const status = () => sql(`SELECT status FROM abo_private.abos WHERE konto = '${konto}'`)
    const neu = stand(konto, { status: 'beendet', anbieterStand: '2026-07-01T00:00:00Z' })
    assert.equal(await melden(neu), 'UEBERNOMMEN')
    assert.equal(await melden(neu), 'UNVERAENDERT')
    assert.equal(await melden(stand(konto)), 'VERALTET')
    assert.equal(await status(), 'beendet')
    assert.equal(await melden({ ...neu, status: 'aktiv' }), 'WIDERSPRUCH')
    assert.equal(await status(), 'unklar')
    assert.equal(await melden({ ...neu, status: 'aktiv', anbieterStand: '2026-07-02T00:00:00Z' }), 'UEBERNOMMEN')
    assert.equal(await status(), 'aktiv')
    await assert.rejects(() => melden({ ...neu, anbieterStand: '2090-01-01T00:00:00Z' }), /liegt in der Zukunft/)
    const fremd = await neuesKonto()
    await assert.rejects(() => melden({ ...neu, konto: fremd, anbieterStand: '2026-08-01T00:00:00Z' }), /anderen Konto/)
    await assert.rejects(() => melden({ ...neu, anbieterRef: 'niemand', konto: '00000000-0000-4000-8000-0000000000ff' }), /foreign key/)
    const parallel = await gestaut('LOCK TABLE abo_private.abos IN SHARE MODE', () => Array.from({ length: 6 }, () => melden(stand(fremd))))
    assert.deepEqual(parallel.sort(), ['UEBERNOMMEN', ...Array.from({ length: 5 }, () => 'UNVERAENDERT')])
  })

  await t.test('die Statusliste ist in Datenbank und Vertrag dieselbe', async () => {
    const bedingung = await sql(`SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'abos_status_check'`)
    assert.deepEqual([...bedingung.matchAll(/'([a-z_]+)'/g)].map((treffer) => treffer[1]), [...ABO_STATUS])
  })

  await t.test('mit dem Konto verschwinden Verbrauch und Abo', async () => {
    const konto = await neuesKonto()
    await melden(stand(konto))
    await anfrage(konto, 'a')
    await sql(`DELETE FROM auth.users WHERE id = '${konto}'`)
    assert.equal(await sql(`SELECT (SELECT count(*) FROM abo_private.ki_verbrauch WHERE konto = '${konto}') + (SELECT count(*) FROM abo_private.abos WHERE konto = '${konto}')`), '0')
  })

  await t.test('der Rückbau schützt Freigabe und Verbrauch und lässt danach nichts zurück', async () => {
    await assert.rejects(() => datei('rollback.sql'), /zuerst widerruf/)
    await datei('widerruf.sql')
    assert.equal(await sql(RECHTE), 't')
    assert.deepEqual(await anfrage(await neuesKonto(), 'a'), { entscheidung: 'NICHT_FREIGEGEBEN' })
    await assert.rejects(() => datei('rollback.sql'), /braucht einen Produktentscheid/)
    await sql('DELETE FROM abo_private.ki_verbrauch; DELETE FROM abo_private.abos')
    await datei('rollback.sql')
    await datei('rollback.sql')
    assert.equal(await sql(`SELECT to_regnamespace('abo_private') IS NULL AND NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname IN ('ki_anfrage_beanspruchen', 'abo_stand_uebernehmen'))`), 't')
    assert.match(await als('service_role', `SELECT public.modell_kontingent_beanspruchen('reisevorschlag', 'gpt-5.6-terra', '0123456789abcdef')`), /^[0-9a-f-]{36}$/)
  })
})
