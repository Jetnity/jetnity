import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, test } from 'node:test'
import { Client, type QueryResult } from 'pg'

// Isolierte lokale Testdatenbank für Option A. Kein gehosteter Server, kein TCP,
// kein Migrationslauf. Die Prüfsummen stehen in checksums.sha256.

const PAKET = dirname(fileURLToPath(import.meta.url))
const BIN = '/usr/lib/postgresql/17/bin'
const DATEIEN = ['install.sql', 'rollback.sql', 'vorpruefung.sql', 'nachpruefung.sql'] as const

type Urteil = { ok: boolean; retryAfterSec?: number }

let kind: ChildProcess | undefined
let wurzel = ''
let sock = ''
let admin: Client

function datei(name: string): string {
  return readFileSync(join(PAKET, name), 'utf8')
}

async function verbinden(rolle = 'postgres'): Promise<Client> {
  const verbindung = new Client({ host: sock, user: rolle, database: 'unsplash_budget' })
  await verbindung.connect()
  return verbindung
}

async function dienst(): Promise<Client> {
  const verbindung = await verbinden()
  await verbindung.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
  return verbindung
}

async function reservieren(verbindung: Client): Promise<Urteil> {
  const zeile = await verbindung.query('SELECT public.unsplash_budget_reservieren() AS urteil')
  return zeile.rows[0].urteil as Urteil
}

async function leeren(): Promise<void> {
  await admin.query('DELETE FROM unsplash_budget_private.aufrufe')
  await admin.query('DELETE FROM unsplash_budget_private.sperre')
}

function bestand(): Promise<QueryResult> {
  return admin.query(`
    SELECT n.nspname, c.relname, c.relkind
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
      AND n.nspname NOT LIKE 'pg_toast%'
      AND n.nspname NOT LIKE 'pg_temp%'
      AND c.relkind IN ('r', 'i', 'S')
    ORDER BY 1, 2, 3
  `)
}

let oeffnen: (fehler?: unknown) => void = () => undefined
const bereit = new Promise<void>((loesen, ablehnen) => {
  oeffnen = (fehler) => (fehler ? ablehnen(fehler) : loesen())
})
let reihe: Promise<void> = bereit

function fall(name: string, arbeit: () => Promise<void>): void {
  const schritt = reihe.then(arbeit)
  reihe = schritt
  test(name, () => schritt)
}

before(async () => {
  try {
  wurzel = mkdtempSync(join(tmpdir(), 'unsplash-budget-'))
  sock = join(wurzel, 'sock')
  const daten = join(wurzel, 'data')
  const { mkdirSync } = await import('node:fs')
  mkdirSync(sock, { mode: 0o700 })
  await new Promise<void>((fertig, nein) => {
    const lauf = spawn(`${BIN}/initdb`, ['-D', daten, '--username=postgres', '--auth=trust', '--locale=C', '--encoding=UTF8'], { stdio: 'ignore' })
    lauf.on('exit', (code) => (code === 0 ? fertig() : nein(new Error(`initdb ${code}`))))
  })
  kind = spawn(`${BIN}/postgres`, ['-D', daten, '-c', 'listen_addresses=', '-c', `unix_socket_directories=${sock}`, '-c', 'port=5432'], { stdio: 'ignore' })
  const start = Date.now()
  while (Date.now() - start < 10_000) {
    try {
      const probe = new Client({ host: sock, user: 'postgres', database: 'postgres' })
      await probe.connect()
      await probe.query('CREATE DATABASE unsplash_budget')
      await probe.end()
      break
    } catch {
      await new Promise((fertig) => setTimeout(fertig, 100))
    }
  }
  admin = await verbinden()
  const version = await admin.query<{ server_version_num: string }>('SHOW server_version_num')
  const nummer = Number(version.rows[0]?.server_version_num)
  if (!(nummer >= 170000 && nummer < 180000)) {
    throw new Error(`PostgreSQL 17 erforderlich, gelesen ${nummer} aus ${BIN}`)
  }
  await admin.query(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE ROLE unsplash_probe LOGIN;
    ALTER ROLE postgres BYPASSRLS;
    CREATE TABLE public.bestand_marker (id integer PRIMARY KEY);
    INSERT INTO public.bestand_marker VALUES (7);
  `)
  oeffnen()
  } catch (fehler) {
    oeffnen(fehler)
    throw fehler
  }
})

after(async () => {
  await admin?.end().catch(() => undefined)
  if (kind?.pid) kind.kill('SIGTERM')
  if (wurzel) rmSync(wurzel, { recursive: true, force: true })
})

fall('B14 Prüfsummen, Installation und vollständiges Rollback in einer isolierten Datenbank', async () => {
  const summen = datei('checksums.sha256').trim().split('\n')
  assert.equal(summen.length, DATEIEN.length)
  for (const [index, name] of DATEIEN.entries()) {
    const hash = createHash('sha256').update(datei(name)).digest('hex')
    assert.equal(summen[index], `${hash}  ${name}`, name)
  }
  const vorher = await bestand()
  await admin.query(datei('vorpruefung.sql'))
  await admin.query(datei('install.sql'))
  await admin.query(datei('nachpruefung.sql'))
  const marker = await admin.query('SELECT id FROM public.bestand_marker')
  assert.deepEqual(marker.rows, [{ id: 7 }])

  await admin.query(datei('rollback.sql'))
  await admin.query(datei('vorpruefung.sql'))
  const nachher = await bestand()
  assert.deepEqual(nachher.rows, vorher.rows, 'Rollback stellt genau den vorherigen Bestand her')
  assert.deepEqual((await admin.query('SELECT id FROM public.bestand_marker')).rows, [{ id: 7 }])

  await admin.query(datei('install.sql'))
  await admin.query(datei('nachpruefung.sql'))
})

fall('B15 die Installation fügt nur den Zähler hinzu und lässt den Marker unverändert', async () => {
  const namen = (await bestand()).rows.map((zeile) => `${zeile.nspname}.${zeile.relname}`)
  for (const name of namen) {
    assert.ok(
      name.startsWith('public.bestand_marker')
        || name.startsWith('unsplash_budget_private.'),
      name,
    )
  }
  assert.ok(namen.includes('unsplash_budget_private.aufrufe'))
  assert.ok(namen.includes('unsplash_budget_private.sperre'))
  assert.equal(datei('install.sql').includes('ALTER TABLE public.'), false)
  assert.equal(datei('rollback.sql').includes('DROP TABLE public.'), false)
})

fall('B01 Aufrufe 1 bis 40 erlaubt, Aufruf 41 gesperrt, ohne Rückerstattung', async () => {
  await leeren()
  const verbindung = await dienst()
  try {
    for (let n = 1; n <= 40; n += 1) {
      assert.deepEqual(await reservieren(verbindung), { ok: true }, `Aufruf ${n}`)
    }
    const abgelehnt = await reservieren(verbindung)
    assert.equal(abgelehnt.ok, false)
    assert.ok((abgelehnt.retryAfterSec ?? 0) >= 1)
    const zahl = await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.aufrufe')
    assert.equal(zahl.rows[0].n, 40, 'der abgelehnte Aufruf wird nicht gezählt und nichts wird erstattet')
  } finally {
    await verbindung.end()
  }
})

fall('B02 gleichzeitige Reservierungen mehrerer Verbindungen bleiben bei 40', async () => {
  await leeren()
  const verbindungen = await Promise.all(Array.from({ length: 60 }, () => dienst()))
  try {
    const urteile = await Promise.all(verbindungen.map((verbindung) => reservieren(verbindung)))
    const erlaubt = urteile.filter((urteil) => urteil.ok).length
    assert.equal(erlaubt, 40)
    assert.equal(urteile.length - erlaubt, 20)
    const zahl = await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.aufrufe')
    assert.equal(zahl.rows[0].n, 40)
  } finally {
    await Promise.all(verbindungen.map((verbindung) => verbindung.end()))
  }
})

fall('B03 Suche, Meldung und Wiederholung teilen sich dasselbe Fenster', async () => {
  await leeren()
  const verbindung = await dienst()
  try {
    assert.equal(datei('install.sql').includes('date_trunc'), false)
    assert.equal(/suche|meldung|download/i.test(datei('install.sql').split('CREATE FUNCTION public.unsplash_budget_reservieren')[1]!.split('$$;')[0]!), false)
    for (const art of ['suche', 'meldung', 'wiederholung'] as const) {
      const menge = art === 'suche' ? 20 : art === 'meldung' ? 15 : 5
      for (let n = 0; n < menge; n += 1) assert.equal((await reservieren(verbindung)).ok, true, art)
    }
    assert.equal((await reservieren(verbindung)).ok, false, 'der 41. Aufruf, egal welcher Art')
  } finally {
    await verbindung.end()
  }
})

fall('B04 ein Stundenwechsel gibt das Fenster nicht auf einen Schlag frei', async () => {
  await leeren()
  await admin.query(`
    INSERT INTO unsplash_budget_private.aufrufe (reserviert_um)
    SELECT clock_timestamp() - interval '59 minutes' FROM generate_series(1, 40)
  `)
  const verbindung = await dienst()
  try {
    assert.equal((await reservieren(verbindung)).ok, false, '40 Aufrufe von vor 59 Minuten sperren noch')
    await admin.query('DELETE FROM unsplash_budget_private.aufrufe')
    await admin.query(`
      INSERT INTO unsplash_budget_private.aufrufe (reserviert_um)
      SELECT clock_timestamp() - interval '61 minutes' FROM generate_series(1, 40)
    `)
    assert.equal((await reservieren(verbindung)).ok, true, 'dieselben 40 von vor 61 Minuten zählen nicht mehr')
    const imFenster = await admin.query(`
      SELECT count(*)::int AS n FROM unsplash_budget_private.aufrufe
      WHERE reserviert_um > clock_timestamp() - interval '60 minutes'
    `)
    assert.equal(imFenster.rows[0].n, 1, 'nur die neue Reservierung liegt im Fenster, nicht 80')
  } finally {
    await verbindung.end()
  }
})

fall('B05 und B06 eine Limitsperre gilt auf einer zweiten Verbindung und wird nicht verkürzt', async () => {
  await leeren()
  const erste = await dienst()
  const zweite = await dienst()
  try {
    const gesetzt = await erste.query('SELECT public.unsplash_budget_sperren(600) AS urteil')
    assert.equal(gesetzt.rows[0].urteil.ok, true)
    assert.equal((await reservieren(zweite)).ok, false, 'die zweite Verbindung sieht die Sperre')
    const vorher = await admin.query('SELECT bis FROM unsplash_budget_private.sperre')
    await zweite.query('SELECT public.unsplash_budget_sperren(10)')
    const nachher = await admin.query('SELECT bis FROM unsplash_budget_private.sperre')
    assert.ok(nachher.rows[0].bis.getTime() >= vorher.rows[0].bis.getTime(), 'eine kürzere Sperre hebt die längere nicht auf')
    assert.equal((await reservieren(erste)).ok, false)
  } finally {
    await erste.end()
    await zweite.end()
  }
})

fall('B07 Reservierung und Sperre warten auf dieselbe Datenbanksperre', async () => {
  await leeren()
  const halter = await dienst()
  const wartend = await dienst()
  try {
    await halter.query('BEGIN')
    await halter.query('SELECT pg_advisory_xact_lock(17012026, 1326)')
    const vorher = await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.aufrufe')
    await assert.rejects(() => wartend.query('SELECT public.unsplash_budget_reservieren()'), /lock timeout|Zeitlimit|canceling statement/i)
    const zwischen = await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.aufrufe')
    assert.equal(zwischen.rows[0].n, vorher.rows[0].n, 'die wartende Reservierung hat nichts geschrieben')
    await halter.query('SELECT public.unsplash_budget_sperren(120)')
    await halter.query('COMMIT')
    assert.equal((await reservieren(wartend)).ok, false, 'nach der Sperre wird nicht reserviert')
  } finally {
    await halter.query('ROLLBACK').catch(() => undefined)
    await halter.end()
    await wartend.end()
  }
})

fall('B08 die Sperre läuft ab, danach ist genau eine neue Reservierung möglich', async () => {
  await leeren()
  const verbindung = await dienst()
  try {
    await verbindung.query('SELECT public.unsplash_budget_sperren(2)')
    assert.equal((await reservieren(verbindung)).ok, false)
    await admin.query('SELECT pg_sleep(2.2)')
    assert.equal((await reservieren(verbindung)).ok, true)
    const zahl = await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.aufrufe')
    assert.equal(zahl.rows[0].n, 1)
  } finally {
    await verbindung.end()
  }
})

fall('B09 eine blockierte Datenbank schreibt nichts und gilt als Nein', async () => {
  await leeren()
  const halter = await dienst()
  const gesperrt = await dienst()
  try {
    await halter.query('BEGIN')
    await halter.query('SELECT pg_advisory_xact_lock(17012026, 1326)')
    const fehler = await gesperrt.query('SELECT public.unsplash_budget_reservieren()').then(
      () => null,
      (grund: { code?: string }) => grund,
    )
    assert.ok(fehler, 'die Reservierung muss scheitern')
    assert.notEqual(fehler?.code, '0')
    const zahl = await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.aufrufe')
    assert.equal(zahl.rows[0].n, 0)
  } finally {
    await halter.query('ROLLBACK').catch(() => undefined)
    await halter.end()
    await gesperrt.end()
  }
})

fall('B10 eine ungültige Sperre ändert eine bestehende längere Sperre nicht', async () => {
  await leeren()
  const verbindung = await dienst()
  try {
    await verbindung.query('SELECT public.unsplash_budget_sperren(3600)')
    const vorher = await admin.query('SELECT bis FROM unsplash_budget_private.sperre')
    for (const sekunden of [0, -1, 86401]) {
      await assert.rejects(
        () => verbindung.query('SELECT public.unsplash_budget_sperren($1::integer)', [sekunden]),
        /unsplash budget lock/,
      )
    }
    const nachher = await admin.query('SELECT bis FROM unsplash_budget_private.sperre')
    assert.equal(nachher.rows[0].bis.getTime(), vorher.rows[0].bis.getTime())
    assert.equal((await reservieren(verbindung)).ok, false, 'die bestehende Sperre bleibt wirksam')
  } finally {
    await verbindung.end()
  }
})

fall('B11 Besucher, anon und authenticated kommen nicht an den Zähler', async () => {
  const probe = await verbinden('unsplash_probe')
  try {
    await assert.rejects(() => probe.query('SELECT public.unsplash_budget_reservieren()'), /permission denied/i)
    await assert.rejects(() => probe.query('SELECT public.unsplash_budget_darf_senden()'), /permission denied/i)
    await assert.rejects(() => probe.query('SELECT * FROM unsplash_budget_private.aufrufe'), /permission denied/i)
    await admin.query('GRANT EXECUTE ON FUNCTION public.unsplash_budget_reservieren() TO unsplash_probe')
    await probe.query("SELECT set_config('request.jwt.claim.role', 'authenticated', false)")
    await assert.rejects(() => probe.query('SELECT public.unsplash_budget_reservieren()'), /unsplash budget unavailable/)
  } finally {
    await admin.query('REVOKE EXECUTE ON FUNCTION public.unsplash_budget_reservieren() FROM unsplash_probe')
    await probe.end()
  }
  const umgehung = await admin.query(`
    SELECT rolname, rolbypassrls, rolsuper
    FROM pg_roles
    WHERE rolname IN ('postgres', 'service_role')
    ORDER BY rolname
  `)
  assert.deepEqual(umgehung.rows, [
    { rolname: 'postgres', rolbypassrls: true, rolsuper: true },
    { rolname: 'service_role', rolbypassrls: true, rolsuper: false },
  ])
  await admin.query('SET ROLE service_role')
  try {
    await assert.rejects(
      () => admin.query('SELECT * FROM unsplash_budget_private.aufrufe'),
      /permission denied/i,
      'BYPASSRLS ersetzt kein Tabellenrecht',
    )
    await assert.rejects(
      () => admin.query('SELECT * FROM unsplash_budget_private.sperre'),
      /permission denied/i,
    )
  } finally {
    await admin.query('RESET ROLE')
  }
  const spalten = await admin.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'unsplash_budget_private'
    ORDER BY table_name, ordinal_position
  `)
  assert.deepEqual(
    spalten.rows.map((zeile) => zeile.column_name).sort(),
    ['aufruf_id', 'bis', 'id', 'reserviert_um'],
  )
})

fall('B16 die Freigabe vor dem Absenden sieht eine neue Sperre und zählt nicht noch einmal', async () => {
  await leeren()
  const a = await dienst()
  const b = await dienst()
  try {
    assert.equal((await a.query('SELECT public.unsplash_budget_darf_senden() AS urteil')).rows[0].urteil.ok, true)
    assert.equal((await reservieren(a)).ok, true)
    await b.query('SELECT public.unsplash_budget_sperren(600)')
    const darf = (await a.query('SELECT public.unsplash_budget_darf_senden() AS urteil')).rows[0].urteil as Urteil
    assert.equal(darf.ok, false)
    assert.ok((darf.retryAfterSec ?? 0) >= 1)
    const zahl = await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.aufrufe')
    assert.equal(zahl.rows[0].n, 1, 'die bereits gezählte Reservierung wird nicht erstattet und nicht verdoppelt')
    assert.equal((await reservieren(a)).ok, false)
  } finally {
    await a.end()
    await b.end()
  }
})

fall('B17 eine offene Sperrübertragung gibt vor dem Festschreiben keine Freigabe', async () => {
  await leeren()
  const a = await dienst()
  const b = await dienst()
  try {
    await a.query('BEGIN')
    await a.query('SELECT public.unsplash_budget_sperren(600)')
    const lauf = b.query('SELECT public.unsplash_budget_darf_senden() AS urteil')
    const zwischen = await Promise.race([
      lauf.then(() => 'frei' as const),
      new Promise<'wartet'>((fertig) => setTimeout(() => fertig('wartet'), 400)),
    ])
    assert.equal(zwischen, 'wartet', 'B darf nicht senden, solange die Sperre nicht festgeschrieben ist')
    await a.query('COMMIT')
    const urteil = (await lauf).rows[0].urteil as Urteil
    assert.equal(urteil.ok, false)
    const zahl = await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.aufrufe')
    assert.equal(zahl.rows[0].n, 0, 'die Freigabe zählt keinen Aufruf')
  } finally {
    await a.query('ROLLBACK').catch(() => undefined)
    await a.end()
    await b.end()
  }
})

fall('B18 der Rückbau bricht bei einer fremden Abhängigkeit ab und löscht sie nicht', async () => {
  await admin.query(`
    CREATE VIEW public.unsplash_budget_fremd AS
    SELECT aufruf_id FROM unsplash_budget_private.aufrufe
  `)
  await assert.rejects(() => admin.query(datei('rollback.sql')), /unerwartete Abhängigkeit/)
  const sicht = await admin.query("SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname = 'unsplash_budget_fremd'")
  assert.equal(sicht.rowCount, 1, 'die fremde Sicht bleibt')
  const funktion = await admin.query("SELECT proname FROM pg_proc WHERE proname = 'unsplash_budget_reservieren'")
  assert.ok((funktion.rowCount ?? 0) >= 1, 'der Zähler bleibt, wenn der Rückbau abbricht')
  await admin.query('DROP VIEW public.unsplash_budget_fremd')
  await admin.query(datei('rollback.sql'))
  const weg = await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")
  assert.equal(weg.rowCount, 0)
  const marker = await admin.query('SELECT id FROM public.bestand_marker')
  assert.deepEqual(marker.rows, [{ id: 7 }])
})
