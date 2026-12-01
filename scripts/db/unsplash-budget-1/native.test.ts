import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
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

type Urteil = { ok: boolean; retryAfterSec?: number; kennung?: string }

const FREMDE_KENNUNG = '00000000-0000-4000-8000-000000000099'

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
  await admin.query('DELETE FROM unsplash_budget_private.sendung')
  await admin.query('DELETE FROM unsplash_budget_private.aufrufe')
  await admin.query('DELETE FROM unsplash_budget_private.sperre')
}

function kindStarten(code: string): ChildProcess {
  return spawn(process.execPath, ['--input-type=module', '-e', code], {
    cwd: join(PAKET, '../../..'),
    env: { ...process.env, UNSPLASH_BUDGET_SOCK: sock },
    stdio: ['pipe', 'pipe', 'pipe'],
  })
}

function ausgabeVon(prozess: ChildProcess): { text: () => string, fehler: () => string } {
  let text = ''
  let fehler = ''
  prozess.stdout?.setEncoding('utf8')
  prozess.stderr?.setEncoding('utf8')
  prozess.stdout?.on('data', (teil: string) => { text += teil })
  prozess.stderr?.on('data', (teil: string) => { fehler += teil })
  return { text: () => text, fehler: () => fehler }
}

async function warteAuf(text: () => string, muster: string): Promise<void> {
  const start = Date.now()
  while (!text().includes(muster)) {
    if (Date.now() - start > 8_000) throw new Error(`keine Marke ${muster}`)
    await new Promise((fertig) => setTimeout(fertig, 20))
  }
}

function ende(prozess: ChildProcess): Promise<number | null> {
  return endeNach(prozess, 15_000)
}

function endeNach(prozess: ChildProcess, fristMs: number): Promise<number | null> {
  return new Promise((loesen, nein) => {
    const uhr = setTimeout(() => { prozess.kill('SIGKILL'); nein(new Error('Prozesszeit')) }, fristMs)
    prozess.on('error', (fehler) => { clearTimeout(uhr); nein(fehler) })
    prozess.on('exit', (status) => { clearTimeout(uhr); loesen(status) })
  })
}

const KIND_KOPF = `
import pg from 'pg'
const client = new pg.Client({ host: process.env.UNSPLASH_BUDGET_SOCK, user: 'postgres', database: 'unsplash_budget' })
await client.connect()
await client.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
`

const ADAPTER_ORT = {
  id: 'geonames:2657928',
  source: 'geonames',
  sourceId: '2657928',
  name: 'Zermatt',
  sourceName: 'Zermatt',
  typ: 'city',
  country: 'Switzerland',
  countryCode: 'CH',
  region: 'Valais',
  lat: 46.02,
  lon: 7.75,
  iata: null,
  keywords: null,
  population: 5700,
  featureCode: 'PPL',
}

function adapterQuelle(abbruch: boolean): string {
  // Der Kindprozess lädt den echten Adapter. tsx legt die TypeScript-Module
  // unter dem ESM-Eval nur als Default-Export ab. Der Port ruft dieselben
  // drei Funktionen auf, die der Datenbankadapter über PostgREST aufruft.
  // PostgREST selbst wird nicht gestartet.
  return `
import pg from 'pg'
import budget from './lib/travel-images/budget.ts'
import unsplash from './lib/travel-images/unsplash.ts'
const { budgetAnschliessen } = budget
const { unsplashOrtsfoto } = unsplash

const client = new pg.Client({ host: process.env.UNSPLASH_BUDGET_SOCK, user: 'postgres', database: 'unsplash_budget' })
await client.connect()
await client.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
budgetAnschliessen({
  async freigeben() {
    const zeile = await client.query('SELECT public.unsplash_budget_freigeben() AS urteil')
    return zeile.rows[0].urteil
  },
  async sendungSchliessen(kennung) {
    const zeile = await client.query('SELECT public.unsplash_budget_sendung_schliessen($1::uuid) AS urteil', [kennung])
    if (!zeile.rows[0].urteil || zeile.rows[0].urteil.ok !== true) throw new Error('sendung')
  },
  async anbieterLimit(sekunden, kennung) {
    const zeile = await client.query('SELECT public.unsplash_budget_sperren($1::integer, $2::uuid) AS urteil', [sekunden, kennung])
    if (!zeile.rows[0].urteil || zeile.rows[0].urteil.ok !== true) throw new Error('sperre')
  },
})
const aufrufe = []
globalThis.fetch = async (eingabe) => {
  const url = new URL(String(eingabe))
  aufrufe.push(url.hostname + url.pathname)
  if (${abbruch ? 'true' : 'false'}) {
    const strom = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"results":['))
        controller.error(new Error('uebertragung abgebrochen'))
      },
    })
    return new Response(strom, { status: 200 })
  }
  return new Response('{"results":[]}', { status: 200, headers: { 'content-type': 'application/json' } })
}
const ergebnis = await unsplashOrtsfoto('geonames:2657928', 'CH', {
  lesen: async () => ({ art: 'ort', ort: ${JSON.stringify(ADAPTER_ORT)} }),
  umgebung: { UNSPLASH_ACCESS_KEY: 'test-zugangsschluessel-4711-nur-fuer-tests', VERCEL_ENV: 'preview' },
})
process.stdout.write('ADAPTER ' + JSON.stringify({
  pid: process.pid,
  art: ergebnis.art,
  grund: ergebnis.art === 'nicht-verfuegbar' ? ergebnis.grund : '',
  aufrufe,
}) + '\\n')
await client.end()
`
}

function adapterStarten(abbruch: boolean): ChildProcess {
  return spawn(process.execPath, [
    '--import', './scripts/server-only-test-register.mjs',
    '--import', 'tsx',
    '--input-type=module',
    '-e',
    adapterQuelle(abbruch),
  ], {
    cwd: join(PAKET, '../../..'),
    env: { ...process.env, UNSPLASH_BUDGET_SOCK: sock },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

type AdapterBericht = { pid: number; art: string; grund: string; aufrufe: string[] }

async function adapterLauf(abbruch: boolean): Promise<AdapterBericht> {
  const kind = adapterStarten(abbruch)
  const ausgabe = ausgabeVon(kind)
  const status = await endeNach(kind, 45_000)
  const text = ausgabe.text()
  const zeile = text.split('\n').find((teil) => teil.startsWith('ADAPTER '))
  assert.equal(status, 0, ausgabe.fehler() || text)
  assert.ok(zeile, ausgabe.fehler() || text)
  return JSON.parse(zeile.slice('ADAPTER '.length)) as AdapterBericht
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
  assert.ok(namen.includes('unsplash_budget_private.sendung'))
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
    const gesetzt = await erste.query(`SELECT public.unsplash_budget_sperren(600, '${FREMDE_KENNUNG}'::uuid) AS urteil`)
    assert.equal(gesetzt.rows[0].urteil.ok, true)
    assert.equal((await reservieren(zweite)).ok, false, 'die zweite Verbindung sieht die Sperre')
    const vorher = await admin.query('SELECT bis FROM unsplash_budget_private.sperre')
    await zweite.query(`SELECT public.unsplash_budget_sperren(10, '${FREMDE_KENNUNG}'::uuid)`)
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
    await halter.query(`SELECT public.unsplash_budget_sperren(120, '${FREMDE_KENNUNG}'::uuid)`)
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
    await verbindung.query(`SELECT public.unsplash_budget_sperren(2, '${FREMDE_KENNUNG}'::uuid)`)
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
    await verbindung.query(`SELECT public.unsplash_budget_sperren(3600, '${FREMDE_KENNUNG}'::uuid)`)
    const vorher = await admin.query('SELECT bis FROM unsplash_budget_private.sperre')
    for (const sekunden of [0, -1, 86401]) {
      await assert.rejects(
        () => verbindung.query(`SELECT public.unsplash_budget_sperren($1::integer, '${FREMDE_KENNUNG}'::uuid)`, [sekunden]),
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
    await assert.rejects(() => probe.query('SELECT public.unsplash_budget_freigeben()'), /permission denied/i)
    await assert.rejects(
      () => probe.query(`SELECT public.unsplash_budget_sendung_schliessen('${FREMDE_KENNUNG}'::uuid)`),
      /permission denied/i,
    )
    await assert.rejects(() => probe.query('SELECT * FROM unsplash_budget_private.aufrufe'), /permission denied/i)
    await assert.rejects(() => probe.query('SELECT * FROM unsplash_budget_private.sendung'), /permission denied/i)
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
    await assert.rejects(
      () => admin.query('SELECT * FROM unsplash_budget_private.sendung'),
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
    ['aufruf_id', 'bis', 'geoeffnet_um', 'id', 'id', 'kennung', 'reserviert_um'],
  )
})

fall('B16 die Freigabe vor dem Absenden sieht eine neue Sperre und zählt nicht noch einmal', async () => {
  await leeren()
  const a = await dienst()
  const b = await dienst()
  try {
    assert.equal((await a.query('SELECT public.unsplash_budget_darf_senden() AS urteil')).rows[0].urteil.ok, true)
    assert.equal((await reservieren(a)).ok, true)
    await b.query(`SELECT public.unsplash_budget_sperren(600, '${FREMDE_KENNUNG}'::uuid)`)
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
    await a.query(`SELECT public.unsplash_budget_sperren(600, '${FREMDE_KENNUNG}'::uuid)`)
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

fall('B19 gleichzeitige Freigaben lassen genau eine offene Sendung stehen', async () => {
  await leeren()
  const verbindungen = await Promise.all(Array.from({ length: 12 }, () => dienst()))
  try {
    const urteile = await Promise.all(verbindungen.map(async (verbindung) => {
      const zeile = await verbindung.query('SELECT public.unsplash_budget_freigeben() AS urteil')
      return zeile.rows[0].urteil as Urteil
    }))
    assert.equal(urteile.filter((urteil) => urteil.ok).length, 1)
    const stand = await admin.query(`
      SELECT
        (SELECT count(*)::int FROM unsplash_budget_private.sendung) AS sendung,
        (SELECT count(*)::int FROM unsplash_budget_private.aufrufe) AS aufrufe
    `)
    assert.equal(stand.rows[0].sendung, 1)
    assert.equal(stand.rows[0].aufrufe, 1)
    assert.equal((await reservieren(verbindungen[0]!)).ok, false, 'eine offene Sendung lässt auch keine Reservierung zu')
  } finally {
    await Promise.all(verbindungen.map((verbindung) => verbindung.end()))
  }
})

fall('B20 eine abgebrochene Sperrübertragung hält einen zweiten Prozess zu', async () => {
  await leeren()
  const erster = kindStarten(`
    ${KIND_KOPF}
    const frei = await client.query('SELECT public.unsplash_budget_freigeben() AS urteil')
    if (frei.rows[0].urteil.ok !== true) process.exit(2)
    await client.query('BEGIN')
    await client.query('SELECT public.unsplash_budget_sperren(900, $1::uuid)', [frei.rows[0].urteil.kennung])
    process.stdout.write('HALTEN\\n')
    await new Promise(() => undefined)
  `)
  const ersterAusgabe = ausgabeVon(erster)
  const ersterEnde = ende(erster)
  try {
    await warteAuf(ersterAusgabe.text, 'HALTEN')
    erster.kill('SIGKILL')
    assert.equal(await ersterEnde, null, ersterAusgabe.fehler())
    const zweiter = kindStarten(`
      ${KIND_KOPF}
      const frei = await client.query('SELECT public.unsplash_budget_freigeben() AS urteil')
      const darf = await client.query('SELECT public.unsplash_budget_darf_senden() AS urteil')
      const stand = await client.query(\`
        SELECT
          (SELECT count(*)::int FROM unsplash_budget_private.sperre) AS sperre,
          (SELECT count(*)::int FROM unsplash_budget_private.sendung) AS sendung,
          (SELECT count(*)::int FROM unsplash_budget_private.aufrufe) AS aufrufe
      \`)
      process.stdout.write(JSON.stringify({
        frei: frei.rows[0].urteil,
        darf: darf.rows[0].urteil,
        sperre: stand.rows[0].sperre,
        sendung: stand.rows[0].sendung,
        aufrufe: stand.rows[0].aufrufe,
      }))
      await client.end()
    `)
    const zweiterAusgabe = ausgabeVon(zweiter)
    const status = await ende(zweiter)
    assert.equal(status, 0, zweiterAusgabe.fehler())
    const gelesen = JSON.parse(zweiterAusgabe.text()) as { frei: Urteil, darf: Urteil, sperre: number, sendung: number, aufrufe: number }
    assert.equal(gelesen.frei.ok, false, 'Prozess B findet keine gespeicherte Sperre und darf trotzdem nicht senden')
    assert.equal(gelesen.darf.ok, false)
    assert.equal(gelesen.sperre, 0, 'die abgebrochene Übertragung hat keine Sperrzeile hinterlassen')
    assert.equal(gelesen.sendung, 1)
    assert.equal(gelesen.aufrufe, 1, 'Prozess B hat keinen weiteren Aufruf gezählt')
  } finally {
    if (erster.exitCode === null && !erster.killed) erster.kill('SIGKILL')
    await ersterEnde.catch(() => undefined)
  }
})

fall('B21 die offene Sendung schliesst das Fenster bis zur verarbeiteten Antwort', async () => {
  await leeren()
  const halter = kindStarten(`
    ${KIND_KOPF}
    const frei = await client.query('SELECT public.unsplash_budget_freigeben() AS urteil')
    if (frei.rows[0].urteil.ok !== true) process.exit(2)
    process.stdout.write('OFFEN\\n')
    const teile = []
    for await (const stueck of process.stdin) teile.push(stueck)
    if (!Buffer.concat(teile).toString().includes('schliessen')) process.exit(3)
    const zu = await client.query('SELECT public.unsplash_budget_sendung_schliessen($1::uuid) AS urteil', [frei.rows[0].urteil.kennung])
    if (zu.rows[0].urteil.ok !== true) process.exit(4)
    process.stdout.write('ZU\\n')
    await client.end()
  `)
  const halterAusgabe = ausgabeVon(halter)
  const fertig = ende(halter)
  try {
    await warteAuf(halterAusgabe.text, 'OFFEN')
    const zweiter = kindStarten(`
      ${KIND_KOPF}
      const frei = await client.query('SELECT public.unsplash_budget_freigeben() AS urteil')
      process.stdout.write(JSON.stringify(frei.rows[0].urteil))
      await client.end()
    `)
    const zweiterAusgabe = ausgabeVon(zweiter)
    assert.equal(await ende(zweiter), 0, zweiterAusgabe.fehler())
    assert.equal(JSON.parse(zweiterAusgabe.text()).ok, false)
    halter.stdin?.end('schliessen\n')
    assert.equal(await fertig, 0, halterAusgabe.fehler())
    assert.match(halterAusgabe.text(), /ZU/)
    const dritter = kindStarten(`
      ${KIND_KOPF}
      const frei = await client.query('SELECT public.unsplash_budget_freigeben() AS urteil')
      process.stdout.write(JSON.stringify(frei.rows[0].urteil))
      await client.end()
    `)
    const dritterAusgabe = ausgabeVon(dritter)
    assert.equal(await ende(dritter), 0, dritterAusgabe.fehler())
    assert.equal(JSON.parse(dritterAusgabe.text()).ok, true)
  } finally {
    if (halter.exitCode === null && !halter.killed) {
      halter.kill('SIGKILL')
      await fertig.catch(() => undefined)
    }
  }
})

fall('B22 ein Fehler in Installation oder Rückbau hinterlässt keinen Teilzustand', async () => {
  const abbruchVorDrop = datei('rollback.sql').replace(
    'DROP FUNCTION IF EXISTS public.unsplash_budget_sendung_schliessen(uuid);',
    "DO $abbruch$\nBEGIN\n  RAISE EXCEPTION 'rollback abbruch';\nEND\n$abbruch$;\nDROP FUNCTION IF EXISTS public.unsplash_budget_sendung_schliessen(uuid);",
  )
  const abbruchNachDrop = datei('rollback.sql').replace(
    'DROP FUNCTION IF EXISTS public.unsplash_budget_sendung_schliessen(uuid);',
    "DROP FUNCTION IF EXISTS public.unsplash_budget_sendung_schliessen(uuid);\nDO $abbruch$\nBEGIN\n  RAISE EXCEPTION 'rollback nach drop';\nEND\n$abbruch$;",
  )
  const abbruchInstall = `${datei('install.sql')}\nDO $abbruch$\nBEGIN\n  RAISE EXCEPTION 'install abbruch';\nEND\n$abbruch$;\n`
  const abbruchNachpruefung = datei('nachpruefung.sql').replace(
    /^COMMIT;/m,
    "DO $abbruch$\nBEGIN\n  RAISE EXCEPTION 'nachpruefung abbruch';\nEND\n$abbruch$;\nCOMMIT;",
  )
  await assert.rejects(() => admin.query(abbruchVorDrop), /rollback abbruch/)
  await admin.query('ROLLBACK')
  await admin.query(datei('nachpruefung.sql'))

  await assert.rejects(() => admin.query(abbruchNachDrop), /rollback nach drop/)
  await admin.query('ROLLBACK')
  const wieder = await admin.query("SELECT 1 FROM pg_proc WHERE proname = 'unsplash_budget_sendung_schliessen'")
  assert.equal(wieder.rowCount, 1, 'ein Fehler nach dem ersten DROP stellt die Funktion wieder her')
  await admin.query(datei('nachpruefung.sql'))
  const markerVorher = await admin.query('SELECT id FROM public.bestand_marker')

  await admin.query(datei('rollback.sql'))
  assert.equal((await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")).rowCount, 0)

  await assert.rejects(() => admin.query(abbruchInstall), /install abbruch/)
  await admin.query('ROLLBACK')
  assert.equal((await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")).rowCount, 0)
  assert.deepEqual((await admin.query('SELECT id FROM public.bestand_marker')).rows, markerVorher.rows)

  await admin.query(datei('install.sql'))
  await assert.rejects(() => admin.query(abbruchNachpruefung), /nachpruefung abbruch/)
  await admin.query('ROLLBACK')
  assert.equal((await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")).rowCount, 0, 'eine gescheiterte Nachprüfung schreibt die Installation nicht fest')

  await admin.query(datei('install.sql'))
  await admin.query(`
    CREATE FUNCTION unsplash_budget_private.zusatz() RETURNS trigger
    LANGUAGE plpgsql AS $t$ BEGIN RETURN NEW; END $t$;
    CREATE TRIGGER unsplash_budget_zusatz
      BEFORE INSERT ON unsplash_budget_private.sendung
      FOR EACH ROW EXECUTE FUNCTION unsplash_budget_private.zusatz()
  `)
  await assert.rejects(() => admin.query(datei('nachpruefung.sql')), /zusätzlicher Trigger/)
  await admin.query('ROLLBACK')
  assert.equal((await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")).rowCount, 0, 'ein zusätzlicher Trigger schreibt die Installation nicht fest')

  await admin.query(datei('install.sql'))
  await admin.query('GRANT MAINTAIN ON TABLE unsplash_budget_private.sendung TO anon')
  await assert.rejects(() => admin.query(datei('nachpruefung.sql')), /hat Rechte an Tabelle/)
  await admin.query('ROLLBACK')

  await admin.query(datei('install.sql'))
  await admin.query('GRANT SELECT (id) ON unsplash_budget_private.sendung TO anon')
  await assert.rejects(() => admin.query(datei('nachpruefung.sql')), /Spaltenrechte/)
  await admin.query('ROLLBACK')

  await admin.query(datei('install.sql'))
  await admin.query(datei('nachpruefung.sql'))
})

fall('B23 eine fremde oder verspätete Kennung schliesst keine spätere Sendung', async () => {
  await leeren()
  const client = await dienst()
  try {
    const erste = (await client.query('SELECT public.unsplash_budget_freigeben() AS urteil')).rows[0].urteil as Urteil
    assert.equal(erste.ok, true)
    const fremd = await client.query(`SELECT public.unsplash_budget_sendung_schliessen('${FREMDE_KENNUNG}'::uuid) AS urteil`)
    assert.equal(fremd.rows[0].urteil.ok, false)
    assert.equal((await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.sendung')).rows[0].n, 1)
    await client.query(`SELECT public.unsplash_budget_sperren(60, '${FREMDE_KENNUNG}'::uuid)`)
    assert.equal((await admin.query('SELECT count(*)::int AS n FROM unsplash_budget_private.sendung')).rows[0].n, 1, 'die Limitsperre steht, die fremde Kennung löscht die Sendung nicht')
    assert.equal((await client.query('SELECT public.unsplash_budget_sendung_schliessen($1::uuid) AS urteil', [erste.kennung])).rows[0].urteil.ok, true)
    await admin.query('DELETE FROM unsplash_budget_private.sperre')
    const zweite = (await client.query('SELECT public.unsplash_budget_freigeben() AS urteil')).rows[0].urteil as Urteil
    assert.equal(zweite.ok, true)
    assert.notEqual(zweite.kennung, erste.kennung)
    assert.equal((await client.query('SELECT public.unsplash_budget_sendung_schliessen($1::uuid) AS urteil', [erste.kennung])).rows[0].urteil.ok, false)
    const noch = await admin.query('SELECT kennung::text AS kennung FROM unsplash_budget_private.sendung')
    assert.equal(noch.rows[0].kennung, zweite.kennung)
  } finally {
    await client.end()
  }
})

fall('B24 ein abgebrochener Antwortkörper im echten Adapter hält einen zweiten Prozess vom API-Aufruf ab', async () => {
  await leeren()
  const erster = await adapterLauf(true)
  assert.notEqual(erster.pid, process.pid)
  assert.deepEqual(erster.aufrufe, ['api.unsplash.com/search/photos'])
  assert.equal(erster.art, 'nicht-verfuegbar')
  assert.equal(erster.grund, 'fehler')
  const nachErstem = await admin.query(`
    SELECT
      (SELECT count(*)::int FROM unsplash_budget_private.sendung) AS sendung,
      (SELECT count(*)::int FROM unsplash_budget_private.aufrufe) AS aufrufe
  `)
  assert.equal(nachErstem.rows[0].sendung, 1, 'der abgebrochene Körper lässt die Sendung in PostgreSQL stehen')
  assert.equal(nachErstem.rows[0].aufrufe, 1)

  const zweiter = await adapterLauf(false)
  assert.notEqual(zweiter.pid, erster.pid)
  assert.notEqual(zweiter.pid, process.pid)
  assert.deepEqual(zweiter.aufrufe, [], 'Prozess B löst keinen zweiten API-Aufruf aus')
  assert.equal(zweiter.art, 'nicht-verfuegbar')
  assert.equal(zweiter.grund, 'limit')
  const nachZweitem = await admin.query(`
    SELECT
      (SELECT count(*)::int FROM unsplash_budget_private.sendung) AS sendung,
      (SELECT count(*)::int FROM unsplash_budget_private.aufrufe) AS aufrufe
  `)
  assert.equal(nachZweitem.rows[0].sendung, 1)
  assert.equal(nachZweitem.rows[0].aufrufe, 1, 'Prozess B hat weder gesendet noch neu gezählt')
})

type LocaleLauf = {
  client: Client
  stop: () => Promise<void>
}

async function localeLauf(art: 'c' | 'icu'): Promise<LocaleLauf> {
  const wurzel = mkdtempSync(join(tmpdir(), `unsplash-budget-${art}-`))
  const sock = join(wurzel, 'sock')
  const daten = join(wurzel, 'data')
  mkdirSync(sock, { mode: 0o700 })
  const argumente = art === 'c'
    ? ['-D', daten, '--username=postgres', '--auth=trust', '--locale=C', '--encoding=UTF8']
    : ['-D', daten, '--username=postgres', '--auth=trust', '--encoding=UTF8', '--locale-provider=icu', '--icu-locale=en-US', '--locale=en_US.UTF-8']
  await new Promise<void>((fertig, nein) => {
    const lauf = spawn(`${BIN}/initdb`, argumente, { stdio: ['ignore', 'ignore', 'pipe'] })
    let fehler = ''
    lauf.stderr?.on('data', (stueck: Buffer) => { fehler += stueck.toString() })
    lauf.on('exit', (code) => (code === 0 ? fertig() : nein(new Error(`initdb ${art} ${code}: ${fehler}`))))
  })
  const server = spawn(`${BIN}/postgres`, ['-D', daten, '-c', 'listen_addresses=', '-c', `unix_socket_directories=${sock}`, '-c', 'port=5432'], { stdio: 'ignore' })
  const stop = async () => {
    if (server.exitCode === null && !server.killed) server.kill('SIGTERM')
    rmSync(wurzel, { recursive: true, force: true })
  }
  const start = Date.now()
  let verbunden = false
  while (Date.now() - start < 10_000) {
    try {
      const probe = new Client({ host: sock, user: 'postgres', database: 'postgres' })
      await probe.connect()
      await probe.query('CREATE DATABASE unsplash_budget')
      await probe.end()
      verbunden = true
      break
    } catch {
      await new Promise((fertig) => setTimeout(fertig, 100))
    }
  }
  if (!verbunden) {
    await stop()
    throw new Error(`PostgreSQL ${art} nimmt keine Verbindung an`)
  }
  const client = new Client({ host: sock, user: 'postgres', database: 'unsplash_budget' })
  await client.connect()
  await client.query(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    ALTER ROLE postgres BYPASSRLS;
  `)
  return {
    client,
    stop: async () => {
      await client.end().catch(() => undefined)
      await stop()
    },
  }
}

async function bestandsweg(client: Client): Promise<void> {
  const weg = await client.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")
  assert.equal(weg.rowCount, 0)
}

async function abbruch(client: Client, eingriff: string, muster: RegExp): Promise<void> {
  await client.query(datei('install.sql'))
  await client.query(eingriff)
  await assert.rejects(() => client.query(datei('nachpruefung.sql')), muster)
  await client.query('ROLLBACK')
  await bestandsweg(client)
}

fall('B25 die Nachprüfung gilt unter Locale C und unter ICU en_US.UTF-8 und bricht bei einem veränderten Bestand ab', async () => {
  for (const art of ['c', 'icu'] as const) {
    const lauf = await localeLauf(art)
    try {
      const version = await lauf.client.query<{ server_version_num: string }>('SHOW server_version_num')
      const nummer = Number(version.rows[0]?.server_version_num)
      assert.ok(nummer >= 170000 && nummer < 180000, `PostgreSQL 17 erforderlich, gelesen ${nummer}`)
      const locale = await lauf.client.query<{ datlocprovider: string, datcollate: string, datlocale: string | null }>(`
        SELECT datlocprovider::text AS datlocprovider, datcollate, datlocale
        FROM pg_database WHERE datname = current_database()
      `)
      const zeile = locale.rows[0]
      assert.ok(zeile)
      if (art === 'c') {
        assert.equal(zeile.datlocprovider, 'c')
        assert.equal(zeile.datcollate, 'C')
      } else {
        assert.equal(zeile.datlocprovider, 'i', 'der zweite Cluster benutzt den ICU-Provider')
        assert.equal(zeile.datcollate, 'en_US.UTF-8')
        assert.equal(zeile.datlocale, 'en-US')
        const sortierung = await lauf.client.query<{ normal: string, fest: string }>(`
          SELECT
            string_agg(x, ',' ORDER BY x) AS normal,
            string_agg(x, ',' ORDER BY x COLLATE "C") AS fest
          FROM (VALUES ('S:aufrufe_aufruf_id_seq'), ('i:aufrufe_pkey'), ('r:aufrufe')) AS t(x)
        `)
        assert.equal(sortierung.rows[0]?.normal, 'i:aufrufe_pkey,r:aufrufe,S:aufrufe_aufruf_id_seq')
        assert.equal(sortierung.rows[0]?.fest, 'S:aufrufe_aufruf_id_seq,i:aufrufe_pkey,r:aufrufe')
      }

      await lauf.client.query(datei('vorpruefung.sql'))
      await lauf.client.query(datei('install.sql'))
      await lauf.client.query(datei('nachpruefung.sql'))
      const da = await lauf.client.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")
      assert.equal(da.rowCount, 1, `${art}: die Nachprüfung hat festgeschrieben`)
      await lauf.client.query(datei('rollback.sql'))
      await bestandsweg(lauf.client)

      await abbruch(lauf.client, 'DROP INDEX unsplash_budget_private.unsplash_budget_aufrufe_zeit', /Objektbestand/)
      await abbruch(lauf.client, 'CREATE TABLE unsplash_budget_private.fremd (id integer PRIMARY KEY)', /Objektbestand/)
      await abbruch(
        lauf.client,
        'ALTER TABLE unsplash_budget_private.aufrufe ALTER COLUMN aufruf_id SET GENERATED BY DEFAULT',
        /Identität/,
      )
      await abbruch(
        lauf.client,
        'ALTER TABLE unsplash_budget_private.sperre RENAME CONSTRAINT sperre_id_check TO sperre_id_manipuliert',
        /Constraints/,
      )
      await abbruch(
        lauf.client,
        `UPDATE pg_proc p
         SET proargnames = ARRAY['sekunden_manipuliert', 'sendungs_kennung']
         FROM pg_namespace n
         WHERE n.oid = p.pronamespace AND n.nspname = 'public' AND p.proname = 'unsplash_budget_sperren'`,
        /Signaturen/,
      )
    } finally {
      await lauf.stop()
    }
  }
})

fall('B18 der Rückbau bricht bei einer fremden Abhängigkeit ab und löscht sie nicht', async () => {
  await admin.query(`
    CREATE VIEW public.unsplash_budget_fremd AS
    SELECT aufruf_id FROM unsplash_budget_private.aufrufe
  `)
  await assert.rejects(() => admin.query(datei('rollback.sql')), /unerwartete Abhängigkeit/)
  await admin.query('ROLLBACK')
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

const PRODUKTION = join(PAKET, '../unsplash-budget-production-1')

function produktionspaket(name: string): string {
  return readFileSync(join(PRODUKTION, name), 'utf8')
}

function v6Funktionen(sql: string): string {
  return [...sql.matchAll(/CREATE OR REPLACE FUNCTION /g)].map((match) => {
    const marker = sql.indexOf('AS $function$', match.index ?? 0)
    const close = sql.indexOf('$function$', marker + 'AS $function$'.length)
    const end = sql.indexOf(';', close)
    return sql.slice(match.index ?? 0, end + 1)
  }).join('\n')
}

function anwendenText(mitAssert: boolean): string {
  return produktionspaket('anwenden.sql').split('\n').flatMap((zeile) => {
    if (zeile.startsWith('\\set')) return []
    const ir = /^\\ir (.+)$/.exec(zeile)
    if (!ir) return [zeile]
    if (!mitAssert && ir[1] === 'guard-assert.sql') return []
    return [readFileSync(join(PRODUKTION, ir[1]), 'utf8')]
  }).join('\n')
}

async function guardKomposition(): Promise<void> {
  const wurzel = join(PAKET, '../../..')
  const lesen = (pfad: string) => readFileSync(join(wurzel, pfad), 'utf8')
  const owner = lesen('scripts/db/official-truth-v3-private-owner-guards-1/install-candidate.sql')
  const ownerStart = owner.indexOf('create function jetnity_ot_auth.require_current_owner_session_v1()')
  const ownerEnde = owner.indexOf('end $$;', ownerStart)
  const stufe = lesen('scripts/db/official-truth-at-source-v3/production-stufe1.candidate.sql')
  const batchStart = stufe.indexOf('CREATE FUNCTION official_v3_at_production_private.batch_qualified_ch_v3(')
  const batchEnde = stufe.indexOf('END $verified$;', batchStart)
  await admin.query([
    lesen('scripts/db/official-truth-at-stage3/native-baseline.sql'),
    v6Funktionen(lesen('scripts/db/official-truth-at-source-v3/production-bg1-v6.suffix.sql')),
    owner.slice(ownerStart, ownerEnde + 'end $$;'.length),
    lesen('scripts/db/official-truth-at-source-v3/bmeia-theme-assets-v3.function.sql'),
    stufe.slice(batchStart, batchEnde + 'END $verified$;'.length),
  ].join('\n'))
  const bind = `UPDATE official_v3_guard_private.bg1_prod_ch_at_source_v6
    SET catalog = official_v3_guard_private.catalog_status_v1() WHERE singleton;
    SELECT set_config('jetnity.at_stage3_expected_v6_catalog_digest',
      (SELECT encode(sha256(convert_to(catalog::text, 'UTF8')), 'hex')
       FROM official_v3_guard_private.bg1_prod_ch_at_source_v6 WHERE singleton), false);`
  const assembler = `SET LOCAL search_path = pg_catalog;
    SET LOCAL statement_timeout = '25s';
    SET LOCAL lock_timeout = '3s';
    SET LOCAL idle_in_transaction_session_timeout = '25s';
    SET LOCAL jetnity.at_stage3_assembler = 'package';`
  await admin.query(`BEGIN;\n${bind}\n${assembler}\n${lesen('scripts/db/official-truth-at-stage3/native-isolated-guard.sql')}\nCOMMIT;`)
}

async function funktionsPin(signatur: string): Promise<string> {
  const zeile = await admin.query<{ pin: string }>(
    `SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') AS pin
     FROM pg_proc p WHERE p.oid = to_regprocedure($1)`,
    [signatur],
  )
  return zeile.rows[0]?.pin ?? ''
}

async function katalogGleich(): Promise<boolean> {
  const zeile = await admin.query<{ gleich: boolean }>(
    `SELECT NOT (v.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1()) AS gleich
     FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v`,
  )
  return zeile.rows[0]?.gleich === true
}

fall('B26 der Production-Nachfolger bindet Unsplash in die V8-Komposition', async () => {
  const namen = readdirSync(PRODUKTION).filter((name) => name !== 'checksums.sha256').sort()
  const summen = readFileSync(join(PRODUKTION, 'checksums.sha256'), 'utf8').trim().split('\n')
  assert.equal(summen.length, namen.length)
  for (const [index, name] of namen.entries()) {
    const hash = createHash('sha256').update(readFileSync(join(PRODUKTION, name))).digest('hex')
    assert.equal(summen[index], `${hash}  ${name}`, name)
  }
  assert.equal(datei('nachpruefung.sql'), `${produktionspaket('integritaet.sql')}COMMIT;\n`)
  for (const zeile of [
    'DROP FUNCTION IF EXISTS public.unsplash_budget_sendung_schliessen(uuid);',
    'DROP FUNCTION IF EXISTS public.unsplash_budget_freigeben();',
    'DROP FUNCTION IF EXISTS public.unsplash_budget_darf_senden();',
    'DROP FUNCTION IF EXISTS public.unsplash_budget_reservieren();',
    'DROP FUNCTION IF EXISTS public.unsplash_budget_sperren(integer, uuid);',
    'DROP FUNCTION IF EXISTS unsplash_budget_private.ist_dienst();',
    'DROP TABLE IF EXISTS unsplash_budget_private.sendung;',
    'DROP TABLE IF EXISTS unsplash_budget_private.aufrufe;',
    'DROP TABLE IF EXISTS unsplash_budget_private.sperre;',
    'DROP SCHEMA IF EXISTS unsplash_budget_private;',
  ]) {
    assert.equal(produktionspaket('rollback.sql').includes(zeile), true, zeile)
    assert.equal(datei('rollback.sql').includes(zeile), true, zeile)
  }
  assert.match(produktionspaket('guard-objekte.sql'), /9edecdaad322ca8beceabac8a7d09962167ad3c7beba655531583a8bc2fdf62e/)
  assert.match(produktionspaket('guard-objekte.sql'), /bg1_prod_unsplash_budget_v9/)
  assert.doesNotMatch(produktionspaket('anwenden.sql'), /^COMMIT\s*;/m)

  await admin.query('BEGIN')
  await admin.query("SELECT set_config('jetnity.unsplash_production_install', 'kandidat', true)")
  await assert.rejects(() => admin.query(produktionspaket('guard-anfang.sql')), /UNSPLASH_BG1_GUARD_FEHLT/)
  await admin.query('ROLLBACK')

  await guardKomposition()
  const vorher = {
    katalog: await funktionsPin('official_v3_guard_private.catalog_status_v1()'),
    assert: await funktionsPin('official_v3_guard_private.assert_catalog_v1()'),
    require: await funktionsPin('official_v3_guard_private.require_open_v1()'),
    alarm: await funktionsPin('public.official_v3_guard_alarm_status_v1()'),
  }
  assert.equal(vorher.katalog, 'aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086')
  assert.equal(await katalogGleich(), true)
  await assert.rejects(() => admin.query('SELECT official_v3_guard_private.assert_catalog_v1()'), /P7905|protected catalog/)

  await assert.rejects(() => admin.query(anwendenText(true)), /P7905|protected catalog/)
  await admin.query('ROLLBACK')
  assert.equal(await funktionsPin('official_v3_guard_private.assert_catalog_v1()'), vorher.assert)
  assert.equal((await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")).rowCount, 0)

  await admin.query(anwendenText(false))
  await admin.query('GRANT EXECUTE ON FUNCTION public.unsplash_budget_reservieren() TO authenticated')
  await assert.rejects(() => admin.query(`
    DO $fremd$
    DECLARE sicherung unsplash_bg1_sicherung%ROWTYPE; nachher jsonb;
    BEGIN
      SELECT * INTO STRICT sicherung FROM unsplash_bg1_sicherung;
      nachher := official_v3_guard_private.catalog_status_v1();
      IF NOT official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(sicherung.katalog, nachher) THEN
        RAISE EXCEPTION 'UNSPLASH_BG1_FREMDE_ABWEICHUNG' USING ERRCODE = 'P7996';
      END IF;
    END
    $fremd$;
  `), /UNSPLASH_BG1_FREMDE_ABWEICHUNG/)
  await admin.query('ROLLBACK')

  await admin.query(anwendenText(false))
  await admin.query('CREATE TABLE unsplash_budget_private.fremd (id integer PRIMARY KEY)')
  await assert.rejects(() => admin.query(produktionspaket('integritaet.sql')), /nachpruefung:/)
  await admin.query('ROLLBACK')

  await admin.query(anwendenText(false))
  await admin.query(`CREATE OR REPLACE FUNCTION public.unsplash_budget_darf_senden()
    RETURNS jsonb LANGUAGE sql AS $manipuliert$ SELECT 'false'::jsonb $manipuliert$`)
  await assert.rejects(() => admin.query(produktionspaket('integritaet.sql')), /nachpruefung:/)
  await admin.query('ROLLBACK')

  await admin.query(anwendenText(false))
  await assert.rejects(() => admin.query('SELECT 1/0'))
  await admin.query('ROLLBACK')
  assert.equal((await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")).rowCount, 0)
  assert.equal((await admin.query("SELECT to_regclass('official_v3_guard_private.bg1_prod_unsplash_budget_v9')")).rows[0].to_regclass, null)

  await admin.query(anwendenText(false))
  const zeile = await admin.query<{
    required_generation: string
    vorgaenger: string
    execute_rechte: number
  }>(`
    SELECT n.required_generation::text,
      n.predecessor_catalog_digest AS vorgaenger,
      (SELECT count(*)::int FROM pg_shdepend d
        JOIN pg_proc p ON p.oid = d.objid AND d.classid = 'pg_proc'::regclass
        JOIN pg_namespace ns ON ns.oid = p.pronamespace
        JOIN pg_roles r ON r.oid = d.refobjid AND d.refclassid = 'pg_authid'::regclass
        WHERE ns.nspname = 'public' AND r.rolname = 'service_role' AND d.deptype = 'a'
          AND p.proname IN (
            'unsplash_budget_reservieren', 'unsplash_budget_freigeben', 'unsplash_budget_sperren',
            'unsplash_budget_darf_senden', 'unsplash_budget_sendung_schliessen')) AS execute_rechte
    FROM official_v3_guard_private.bg1_prod_unsplash_budget_v9 n
  `)
  const v8 = await admin.query<{ generation: string, digest: string }>(`
    SELECT required_generation::text AS generation,
      encode(sha256(convert_to(catalog::text, 'UTF8')), 'hex') AS digest
    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8
  `)
  assert.equal(zeile.rows[0]?.execute_rechte, 5)
  assert.equal(zeile.rows[0]?.vorgaenger, v8.rows[0]?.digest)
  assert.equal(Number(zeile.rows[0]?.required_generation), Number(v8.rows[0]?.generation) + 1)
  assert.equal(await funktionsPin('official_v3_guard_private.catalog_status_v1()'), vorher.katalog)
  assert.notEqual(await funktionsPin('official_v3_guard_private.assert_catalog_v1()'), vorher.assert)
  assert.match(
    (await admin.query<{ koerper: string }>(
      `SELECT prosrc AS koerper FROM pg_proc WHERE oid = to_regprocedure('official_v3_guard_private.assert_catalog_v1()')`,
    )).rows[0]?.koerper ?? '',
    /9edecdaad322ca8beceabac8a7d09962167ad3c7beba655531583a8bc2fdf62e/,
  )
  await admin.query('COMMIT')

  await admin.query(produktionspaket('rollback.sql'))
  assert.equal(await funktionsPin('official_v3_guard_private.assert_catalog_v1()'), vorher.assert)
  assert.equal(await funktionsPin('official_v3_guard_private.require_open_v1()'), vorher.require)
  assert.equal(await funktionsPin('public.official_v3_guard_alarm_status_v1()'), vorher.alarm)
  assert.equal(await funktionsPin('official_v3_guard_private.catalog_status_v1()'), vorher.katalog)
  assert.equal(await katalogGleich(), true)
  assert.equal((await admin.query("SELECT to_regclass('official_v3_guard_private.bg1_prod_unsplash_budget_v9')")).rows[0].to_regclass, null)
  assert.equal((await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private'")).rowCount, 0)
  assert.deepEqual((await admin.query('SELECT id FROM public.bestand_marker')).rows, [{ id: 7 }])
  await assert.rejects(() => admin.query('SELECT official_v3_guard_private.assert_catalog_v1()'), /P7905|protected catalog/)
})
