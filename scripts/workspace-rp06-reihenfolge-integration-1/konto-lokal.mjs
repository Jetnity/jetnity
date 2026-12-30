// Ausführung nur im abgeschotteten lokalen PostgreSQL-Testcluster (siehe Evidence).
// Die Transportgrenze ersetzt PostgREST und die Identitätsquelle. Konto-Prüfung,
// Projektionslogik, Schreibauftrag, RLS und SQL-Funktion bleiben im Original.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import pg from 'pg'
import { abbild, pruefeDelta, pruefeDirekt, pruefeKonkurrenz } from './positionsnachweis.mjs'

const lokal = createRequire(import.meta.url)
const { motorStarten } = lokal('../../lib/trips/organisieren/browser-werkbank.ts')
const { pruefeTag, testseite } = lokal('./werkbank.ts')

async function lokaleSitzung() {
  assert.equal(process.env.PGHOST, '/tmp/rp06')
  assert.equal(process.env.PGUSER, 'rp06_owner')
  const db = new pg.Client({ host: '/tmp/rp06', user: 'rp06_owner', database: 'postgres', port: 5432, ssl: false })
  await db.connect()
  try {
    assert.equal((await db.query('show data_directory')).rows[0].data_directory, '/tmp/rp06-db')
    assert.equal((await db.query('show listen_addresses')).rows[0].listen_addresses, '')
    return db
  } catch (error) {
    await db.end()
    throw error
  }
}

const db = await lokaleSitzung()
const uuid = i => '00000000-0000-4000-8000-00000000000' + i
const [owner, fremd, id, tag] = [1, 2, 3, 4].map(uuid)
let identitaet = null
let rpc = 0
let antwortVerlieren = false
let ausfall = false
let konkurrierend = false
let nichtInstalliert = false
let letztesPaket
async function anmelden(uid) {
  identitaet = uid
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid ?? ''])
}
const zustand = async () => (await db.query(`select jsonb_build_object(
  'items', (select jsonb_agg(to_jsonb(i)-'updated_at'-'position' order by id) from trip_items i),
  'tage', (select jsonb_agg(to_jsonb(d)-'updated_at' order by id) from trip_days d),
  'etappen', (select jsonb_agg(to_jsonb(s)-'updated_at' order by id) from trip_stages s),
  'reise', (select to_jsonb(t)-'updated_at'-'revision'-'last_mutation_id' from trips t)) as roh`)).rows[0].roh
const zeilen = async tripId => (await db.query(`select to_jsonb(t) || jsonb_build_object(
  'trip_days', (select jsonb_agg(d) from trip_days d where d.trip_id=t.id),
  'trip_stages', coalesce((select jsonb_agg(s) from trip_stages s where s.trip_id=t.id),'[]'::jsonb),
  'trip_items', (select jsonb_agg(i) from trip_items i where i.trip_id=t.id),
  'trip_readiness_items','[]'::jsonb, 'trip_travellers','[]'::jsonb) as daten from trips t where t.id=$1`, [tripId])).rows.map(r => r.daten)
const client = {
  auth: { async getUser() { return { data: { user: identitaet && { id: identitaet } }, error: null } } },
  from(tabelle) {
    assert.equal(tabelle, 'trips')
    return { select(spalten) {
      assert.match(spalten, /trip_items\(\*\)/)
      return { eq(feld, tripId) {
        assert.equal(feld, 'id')
        return { async limit(n) {
          assert.equal(n, 1)
          if (ausfall) { ausfall = false; throw new Error('Lesung unterbrochen') }
          return { data: await zeilen(tripId), error: null }
        } }
      } }
    } }
  },
  async rpc(name, { _auftrag }) {
    assert.equal(name, 'reise_tagespositionen_v1')
    rpc++
    if (nichtInstalliert) return { error: { code: 'PGRST202' } }
    letztesPaket = _auftrag
    if (konkurrierend) {
      konkurrierend = false
      await db.query("update trip_items set title='Änderung in anderem Tab' where id=$1", [uuid(8)])
    }
    const result = await db.query('select public.reise_tagespositionen_v1($1::jsonb)', [_auftrag])
      .catch(error => ({ error: { code: error.code, message: error.message } }))
    if (result.error) {
      assert.equal(result.error.code, 'P0001', result.error.message)
      return result
    }
    if (antwortVerlieren) {
      antwortVerlieren = false
      ausfall = true
      throw new Error('Antwort verloren')
    }
    return { error: null }
  },
}
globalThis.rp06lokal = client
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `export * from './lib/trips/rp06-reihenfolge-integration-1/konto'
    export { ordnungsauftrag } from './lib/trips/rp06-reihenfolge-integration-1/auftrag'` },
  bundle: true, packages: 'external', platform: 'node', format: 'cjs', write: false,
  plugins: [{ name: 'lokales-postgres', setup(b) {
    b.onResolve({ filter: /^(server-only|@\/lib\/supabase\/server)$/ }, a => ({ path: a.path, namespace: 'lokal' }))
    b.onLoad({ filter: /.*/, namespace: 'lokal' }, a => ({ contents: a.path === 'server-only' ? '' :
      'export const createServerActionClient = async () => globalThis.rp06lokal; export const createServerComponentClient = createServerActionClient' }))
  } }],
})
const datei = '/tmp/rp06/adapter.cjs'
writeFileSync(datei, outputFiles[0].contents, { flag: 'wx' })
const { kontoFolgeLesen: lesen, kontoFolgeSpeichern: schreiben, ordnungsauftrag } = createRequire(import.meta.url)(datei)
const zugriff = { konto: true, lesen, schreiben }
const alt = [5,6,7,8].map(uuid)
const neu = [5,8,6,7].map(uuid)
const ids = r => r.days[0].items.map(p => p.id)
try {
  await db.query('set role authenticated')
  assert.equal((await db.query("select current_user as rolle, current_setting('listen_addresses') as host")).rows[0].host, '')
  assert.equal((await db.query('select current_user as rolle')).rows[0].rolle, 'authenticated')
  await anmelden(owner)
  const original = await zustand()
  const basis = await lesen(id)
  assert.deepEqual(ids(basis), alt)
  assert.equal(basis.days[0].items[0].bookingStatus, 'booked')
  assert.equal(basis.days[0].items[0].startsAt, '09:05')
  assert.equal(basis.days[0].items[0].routeItinerary.legs[0].segments[0].origin.countryCode, 'CH')
  const davor = await abbild(db)
  assert.equal(original.items[0].starts_at, '09:05:41')
  assert.equal(Number(original.items[0].price_amount), 425)
  assert.equal(original.items[0].price_currency, 'CHF')
  assert.equal(original.etappen[0].name, 'Testetappe')
  assert.equal(original.tage[0].stage_id, null)
  const auftrag = ordnungsauftrag(basis, tag, neu)
  assert.ok(auftrag)
  let wunsch
  await auftrag.ausfuehren({ lesen, schreiben: async w => { wunsch = w; return { konflikt: true } } })
  assert.ok(wunsch)
  for (const user of [null, fremd]) {
    await anmelden(user)
    assert.equal(await lesen(id), null)
    assert.ok((await schreiben(wunsch)).konflikt)
  }
  await anmelden(owner)
  assert.ok((await schreiben({ ...wunsch, trip: basis })).konflikt)
  assert.ok((await schreiben({ ...wunsch, ids: [...neu].reverse() })).konflikt)
  assert.equal(rpc, 0)
  console.log('PASS keine Sitzung, fremde RLS-Sicht, fremde Felder und geschützter Platz')
  const save = ordnungsauftrag(basis, tag, neu)
  const [ok, doppelt] = await Promise.all([save.ausfuehren(zugriff), save.ausfuehren(zugriff)])
  assert.equal(ok, doppelt)
  assert.equal(rpc, 1)
  assert.ok(ok.ok && ok.ruecknahme, JSON.stringify(ok))
  assert.deepEqual(ids(await lesen(id)), neu)
  assert.equal(ok.reise.revision, basis.revision + 1)
  assert.deepEqual(await zustand(), original)
  const danach = await abbild(db)
  pruefeDelta(davor, danach, letztesPaket, 'gueltig-Tag1')
  assert.equal((await db.query('select public.reise_tagespositionen_v1($1::jsonb) as ergebnis', [letztesPaket])).rows[0].ergebnis.replay, true)
  assert.deepEqual(await abbild(db), danach)
  assert.equal((await lesen(id)).revision, ok.reise.revision)
  await anmelden(null)
  await assert.rejects(db.query('select public.reise_tagespositionen_v1($1::jsonb)', [letztesPaket]), { code: '42501' })
  await anmelden(fremd)
  await assert.rejects(db.query('select public.reise_tagespositionen_v1($1::jsonb)', [letztesPaket]), { code: '42501' })
  await anmelden(owner)
  console.log('PASS RPC, Fremdzugriff, Reload, idempotente Mutation, sekundengenaue Flugzeiten, Preis und Buchung')
  await pruefeDirekt(db, letztesPaket)
  const undo = await ok.ruecknahme.ausfuehren(zugriff)
  pruefeDelta(danach, await abbild(db), letztesPaket, 'gueltig-Tag1-Inverse')
  assert.ok(undo.ok)
  assert.deepEqual(ids(await lesen(id)), alt)
  assert.deepEqual(await zustand(), original)
  console.log('PASS bestätigte Inverse und unveränderte Leistungsdaten')
  antwortVerlieren = true
  const versuch = ordnungsauftrag(undo.reise, tag, neu)
  const unklar = await versuch.ausfuehren(zugriff)
  assert.ok(!unklar.ok && unklar.art === 'ungewiss')
  const spaet = await versuch.ausfuehren(zugriff)
  assert.ok(spaet.ok && spaet.ruecknahme)
  assert.equal(rpc, 3)
  assert.deepEqual(await zustand(), original)
  console.log('PASS nach verlorener Antwort ausschliesslich gelesen')
  konkurrierend = true
  const ergebnis = await spaet.ruecknahme.ausfuehren(zugriff)
  assert.ok(!ergebnis.ok && ergebnis.art === 'konflikt')
  assert.equal(rpc, 4)
  assert.deepEqual(ids(await lesen(id)), neu)
  assert.equal((await lesen(id)).days[0].items[1].title, 'Änderung in anderem Tab')
  console.log('PASS Revision wechselt zwischen Lesen und RPC, keine Überschreibung')

  // Echte Tagesansicht bis zur lokalen Transaktion. Die Brücke ersetzt nur
  // den Next-Transport der beiden Aktionen im isolierten Chromium-Prozess.
  const stand = await zustand()
  const historisch = n => uuid(n).replace(/^0/, '1')
  const seite = await testseite(true)
  const browser = await motorStarten('chromium')
  try {
    await pruefeTag(browser, seite, { id, lesen, schreiben }, 390, 'dark', async page => {
      const start = page.locator('[data-plan-folge]')
      const taste = name => page.getByRole('dialog').getByRole('button', { name, exact: true })
      const folge = () => page.locator('[data-plan-timeline] [data-plan-punkt]').evaluateAll(
        liste => liste.map(p => p.getAttribute('data-plan-punkt')))
      await start.waitFor()
      assert.deepEqual(await folge(), neu)
      await start.tap()
      await page.locator('[data-platz="1"] [data-griff]').press('End')
      antwortVerlieren = true
      await taste('Übernehmen').tap()
      await taste('Stand prüfen').waitFor()
      assert.equal(rpc, 5)
      assert.equal(await taste('Rückgängig').count(), 0)
      assert.deepEqual(ids(await lesen(id)), alt)
      if (process.env.RP06_I_BILDER) await page.screenshot({ path: process.env.RP06_I_BILDER + '/konto-ungewiss.png' })
      await taste('Schliessen').tap()
      await start.tap()
      await taste('Stand prüfen').tap()
      await taste('Rückgängig').waitFor()
      assert.equal(rpc, 5)
      assert.deepEqual(await zustand(), stand)
      await taste('Rückgängig').tap()
      await page.getByRole('dialog').getByRole('status').filter({ hasText: 'wiederhergestellt' }).waitFor()
      await page.reload()
      await start.waitFor()
      assert.deepEqual(await folge(), neu)
      assert.deepEqual(await zustand(), stand)
      assert.equal(rpc, 6)
      console.log('PASS Chromium ↔ Konto ↔ PostgreSQL, Antwortverlust, Schliessen, Nachlesen, Rückgängig, Reload')
    })
    await anmelden(fremd)
    const vorBrowser = await abbild(db)
    await pruefeTag(browser, seite, { id: historisch(3), lesen, schreiben }, 1100, 'light', async page => {
      const start = page.locator('[data-plan-folge]')
      const taste = name => page.getByRole('dialog').getByRole('button', { name, exact: true })
      await start.press('Enter')
      await page.locator('[data-platz="1"] [data-griff]').press('End')
      await taste('Übernehmen').press('Enter')
      await taste('Rückgängig').waitFor()
      const nachBrowser = await abbild(db)
      pruefeDelta(vorBrowser, nachBrowser, letztesPaket, 'historisch-Browser')
      if (process.env.RP06_I_BILDER) await page.screenshot({ path: process.env.RP06_I_BILDER + '/historisch-konto.png' })
      await taste('Rückgängig').press('Enter')
      await page.getByRole('dialog').getByRole('status').filter({ hasText: 'wiederhergestellt' }).waitFor()
      await page.reload()
      await start.waitFor()
      pruefeDelta(nachBrowser, await abbild(db), letztesPaket, 'historisch-Browser-Inverse')
      console.log('PASS historische Flugroute im Tagesplan, Tastatur, Rücknahme und Neuladen')
    })
  } finally {
    await browser.close()
  }

  // Auch eine historische, für die Anzeige nicht mehr lesbare Flugroute
  // ist Bestandteil der roh verglichenen Datenbankzeile.
  await anmelden(fremd)
  const altbestand = await lesen(historisch(3))
  const roh = await abbild(db)
  assert.deepEqual(roh.items[0].metadata, { routeItinerary: { v: 0 } })
  assert.equal(altbestand.days[0].items[0].routeItinerary, null)
  const sortierung = ordnungsauftrag(altbestand, historisch(4), [5,8,6,7].map(historisch))
  const verschoben = await sortierung.ausfuehren(zugriff)
  assert.ok(verschoben.ok && verschoben.ruecknahme)
  const getauscht = await abbild(db)
  pruefeDelta(roh, getauscht, letztesPaket, 'historisch-Tag1')
  assert.deepEqual(ids(await lesen(altbestand.id)), [5,8,6,7].map(historisch))
  assert.ok((await verschoben.ruecknahme.ausfuehren(zugriff)).ok)
  pruefeDelta(getauscht, await abbild(db), letztesPaket, 'historisch-Tag1-Inverse')

  for (const [user, trip, art] of [[fremd, altbestand.id, 'historisch'], [owner, id, 'gueltig']]) {
    await anmelden(user)
    const reise = await lesen(trip)
    const anderer = reise.days[1]
    const [fest, a, b, c] = anderer.items.map(p => p.id)
    const start = await abbild(db)
    const platz = ordnungsauftrag(reise, anderer.id, [fest, c, a, b])
    const erfolg = await platz.ausfuehren(zugriff)
    assert.ok(erfolg.ok && erfolg.ruecknahme)
    const ende = await abbild(db)
    pruefeDelta(start, ende, letztesPaket, art + '-Tag2')
    assert.deepEqual((await lesen(trip)).days[1].items.map(p => p.id), [fest, c, a, b])
    assert.ok((await erfolg.ruecknahme.ausfuehren(zugriff)).ok)
    pruefeDelta(ende, await abbild(db), letztesPaket, art + '-Tag2-Inverse')
  }
  const vorFehler = await abbild(db)
  const vorherigeAufrufe = rpc
  nichtInstalliert = true
  const fehlt = await ordnungsauftrag(await lesen(id), tag, alt).ausfuehren(zugriff)
  assert.ok(!fehlt.ok && fehlt.art === 'konflikt')
  assert.equal(rpc, vorherigeAufrufe + 1)
  assert.deepEqual(await abbild(db), vorFehler)
  console.log('PASS fehlende RPC (simuliertes PGRST202), kein zweiter Schreibweg')
  await pruefeKonkurrenz(db, owner, letztesPaket, lokaleSitzung)
} finally {
  await db.end()
}
