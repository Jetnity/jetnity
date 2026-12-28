import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import test from 'node:test'

import {
  bookingSuchseiteAlsAngebot,
  flugsucheEinfach,
  flugsucheZrhBkk,
  konkreterFlug,
  konkretesHotel,
  omioBus,
  omioZug,
  staySuchseiteAlsAngebot,
  twelveGoBus,
  twelveGoZug,
  unterkunftssucheZuerich,
  unterkunftssucheZuerichOhneKoordinaten,
} from '@/lib/saved-offers/merkliste-m1-1/fixture'
import {
  istDuplikat,
  kontoPersistenz,
  listeAufnehmen,
  merkBeschriftung,
  merkEintragPruefen,
  merkIdentitaet,
  merkenVorbereiten,
  merklisteM1aZustand,
  merkWahrheit,
} from '@/lib/saved-offers/merkliste-m1-1/vertrag'
import { MERKLISTE_M1A_ZUSTAND } from '@/lib/saved-offers/merkliste-m1-1/zustand'

const PRODUKTIVE_WURZELN = ['app', 'components', 'hooks', 'lib', 'types', 'config', 'utils', 'styles', 'apps', 'widgets', 'supabase']
const EIGENES_MODUL = 'lib/saved-offers/merkliste-m1-1/'
const CODE = /\.(?:[cm]?[jt]sx?)$/
const M1A_DATEIEN = [
  'lib/saved-offers/merkliste-m1-1/vertrag.ts',
  'lib/saved-offers/merkliste-m1-1/vertrag.test.ts',
  'lib/saved-offers/merkliste-m1-1/fixture.ts',
  'lib/saved-offers/merkliste-m1-1/zustand.ts',
  'scripts/workspace-merkliste-m1a/pruefen.mjs',
  'scripts/workspace-merkliste-m1a/geschuetzte-hashes.json',
  'scripts/workspace-merkliste-m1a/nachweis.json',
  'docs/WORKSPACE_MERKLISTE_M1A_2026-12-27.md',
]

function alleCodedateien(dir: string, acc: string[] = []): string[] {
  let eintraege
  try {
    eintraege = readdirSync(dir, { withFileTypes: true })
  } catch {
    return acc
  }
  for (const eintrag of eintraege) {
    if (eintrag.name === 'node_modules' || eintrag.name.startsWith('.')) continue
    const pfad = join(dir, eintrag.name)
    if (eintrag.isDirectory()) alleCodedateien(pfad, acc)
    else if (CODE.test(eintrag.name) && statSync(pfad).isFile()) acc.push(pfad)
  }
  return acc
}

function geprueft(roh: unknown) {
  const ergebnis = merkEintragPruefen(roh)
  if (!ergebnis.ok) {
    assert.fail(ergebnis.grund)
  }
  return ergebnis
}

function isolierterCheckout(mitNodeModules = false): string {
  const ziel = mkdtempSync(join(tmpdir(), 'merkliste-m1a-'))
  execFileSync('git', ['clone', '--local', '--no-hardlinks', process.cwd(), ziel], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  for (const pfad of M1A_DATEIEN) {
    cpSync(join(process.cwd(), pfad), join(ziel, pfad))
  }
  if (mitNodeModules) {
    symlinkSync(join(process.cwd(), 'node_modules'), join(ziel, 'node_modules'))
  }
  return ziel
}

function pruefenIn(wurzel: string, historisch = false): { status: number; ausgabe: string } {
  try {
    const ausgabe = execFileSync(
      'node',
      historisch
        ? ['scripts/workspace-merkliste-m1a/pruefen.mjs', '--historisch', '--root', wurzel]
        : ['scripts/workspace-merkliste-m1a/pruefen.mjs', '--root', wurzel],
      { encoding: 'utf8', cwd: wurzel },
    )
    return { status: 0, ausgabe }
  } catch (fehler) {
    const ausnahme = fehler as { status?: number; stdout?: string; stderr?: string }
    return {
      status: ausnahme.status ?? 1,
      ausgabe: `${ausnahme.stdout ?? ''}${ausnahme.stderr ?? ''}`,
    }
  }
}

test('M1A-1 Zustand bleibt PREPARED_DISABLED und schreibt kein Konto', () => {
  assert.equal(MERKLISTE_M1A_ZUSTAND, 'PREPARED_DISABLED')
  assert.equal(merklisteM1aZustand(), 'PREPARED_DISABLED')
  const persistenz = kontoPersistenz()
  assert.equal(persistenz.zustand, 'PREPARED_DISABLED')
  assert.equal(persistenz.geschrieben, false)
  assert.match(persistenz.grund, /nicht Teil von MERKLISTE-M1A/)
})

test('M1A-2 Angebot, Suche und Verbindungshinweis bleiben typgetrennt', () => {
  const hotel = geprueft(konkretesHotel)
  const suche = geprueft(unterkunftssucheZuerich)
  const flug = geprueft(flugsucheZrhBkk)
  const omio = geprueft(omioZug)
  const twelve = geprueft(twelveGoZug)
  assert.equal(hotel.eintrag.familie, 'konkretes_angebot')
  assert.equal(suche.eintrag.familie, 'suche')
  assert.equal(flug.eintrag.familie, 'suche')
  assert.equal(omio.eintrag.familie, 'verbindungshinweis')
  assert.equal(twelve.eintrag.familie, 'verbindungshinweis')
  assert.equal(suche.beschriftung, 'Unterkunftssuche in Zürich')
  assert.equal(flug.beschriftung, 'Flugsuche ZRH–BKK')
  assert.equal(omio.beschriftung, 'Omio-Verbindungshinweis Zürich → Mailand')
  assert.equal(twelve.beschriftung, '12Go-Fahrplanhinweis Bangkok → Phuket')
  assert.equal(new Set([hotel.identitaet, suche.identitaet, flug.identitaet, omio.identitaet, twelve.identitaet]).size, 5)
})

test('M1A-3 gespeicherte Suchen sind von einzelnen Angeboten unterscheidbar', () => {
  const hotel = geprueft(konkretesHotel)
  const suche = geprueft(unterkunftssucheZuerich)
  const flugAngebot = geprueft(konkreterFlug)
  const flugSuche = geprueft(flugsucheZrhBkk)
  assert.equal(istDuplikat(hotel.eintrag, suche.eintrag), false)
  assert.equal(istDuplikat(flugAngebot.eintrag, flugSuche.eintrag), false)
  assert.match(suche.wahrheit.hinweis, /kein einzelnes Hotel/)
  assert.match(flugSuche.wahrheit.hinweis, /keine einzelne Verbindung/)
  assert.equal(merkEintragPruefen(staySuchseiteAlsAngebot).ok, false)
  assert.equal(merkEintragPruefen(bookingSuchseiteAlsAngebot).ok, false)
})

test('M1A-4 Identität ist reproduzierbar und unabhängig von der Schreibweise des Orts', () => {
  const a = geprueft(unterkunftssucheZuerich)
  const b = geprueft({ ...unterkunftssucheZuerich, ort: '  Zürich  ' })
  const c = geprueft({ ...omioZug, von: 'zürich', nach: 'mailand' })
  const d = geprueft(omioZug)
  assert.equal(a.identitaet, b.identitaet)
  assert.equal(a.identitaet, merkIdentitaet(a.eintrag))
  assert.equal(c.identitaet, d.identitaet)
  assert.equal(geprueft(flugsucheZrhBkk).identitaet, geprueft({ ...flugsucheZrhBkk, von: 'zrh', nach: 'bkk' }).identitaet)
})

test('M1A-5 Duplikate derselben Merkart erzeugen keinen zweiten Eintrag', () => {
  const erste = listeAufnehmen([], unterkunftssucheZuerich)
  assert.equal(erste.ok, true)
  if (!erste.ok) return
  assert.equal(erste.aufgenommen, true)
  const zweite = listeAufnehmen(erste.liste, { ...unterkunftssucheZuerich, ort: 'Zürich' })
  assert.equal(zweite.ok, true)
  if (!zweite.ok) return
  assert.equal(zweite.aufgenommen, false)
  assert.equal(zweite.liste.length, 1)
  const andereSuche = listeAufnehmen(zweite.liste, unterkunftssucheZuerichOhneKoordinaten)
  assert.equal(andereSuche.ok, true)
  if (!andereSuche.ok) return
  assert.equal(andereSuche.aufgenommen, true)
  assert.equal(andereSuche.liste.length, 2)
})

test('M1A-6 Omio-Modi derselben Strecke bleiben getrennte Hinweise', () => {
  const zug = listeAufnehmen([], omioZug)
  assert.equal(zug.ok, true)
  if (!zug.ok) return
  const bus = listeAufnehmen(zug.liste, omioBus)
  assert.equal(bus.ok, true)
  if (!bus.ok) return
  assert.equal(bus.aufgenommen, true)
  assert.equal(bus.liste.length, 2)
  const nochmal = listeAufnehmen(bus.liste, omioZug)
  assert.equal(nochmal.ok, true)
  if (!nochmal.ok) return
  assert.equal(nochmal.aufgenommen, false)
})

test('M1A-7 12Go-Hinweise sind keine Reservierung und nicht datumgebunden', () => {
  const hinweis = geprueft(twelveGoZug)
  assert.equal(hinweis.wahrheit.reservierung, false)
  assert.equal(hinweis.wahrheit.buchungBestaetigt, false)
  assert.equal(hinweis.wahrheit.abfahrtBestaetigt, false)
  assert.match(hinweis.wahrheit.hinweis, /nicht für einen bestimmten Reisetag/)
  assert.equal(merkEintragPruefen({ ...twelveGoZug, datum: '2027-05-20' }).ok, false)
  const bus = geprueft(twelveGoBus)
  assert.equal(istDuplikat(hinweis.eintrag, bus.eintrag), false)
})

test('M1A-8 keine erfundene Abfahrt, Verfügbarkeit oder Buchungsbestätigung', () => {
  for (const extra of [
    { ...flugsucheZrhBkk, abfahrt: '08:15' },
    { ...unterkunftssucheZuerich, verfuegbar: true },
    { ...omioZug, buchungsbestaetigung: 'ABC' },
    { ...twelveGoZug, departures: [{ times: '08:00' }] },
    { ...konkretesHotel, bookingStatus: 'confirmed' },
    { ...flugsucheEinfach, preis: 199 },
  ]) {
    const ergebnis = merkEintragPruefen(extra)
    assert.equal(ergebnis.ok, false)
  }
  for (const roh of [konkretesHotel, unterkunftssucheZuerich, flugsucheZrhBkk, omioZug, twelveGoZug]) {
    const wahrheit = merkWahrheit(geprueft(roh).eintrag)
    assert.equal(wahrheit.preisGeprueft, false)
    assert.equal(wahrheit.verfuegbarkeitGeprueft, false)
    assert.equal(wahrheit.buchungBestaetigt, false)
    assert.equal(wahrheit.abfahrtBestaetigt, false)
    assert.equal(wahrheit.reservierung, false)
  }
})

test('M1A-9 keine Provider-Tokens und keine unnötigen personenbezogenen Daten', () => {
  for (const extra of [
    { ...unterkunftssucheZuerich, token: 'secret' },
    { ...flugsucheZrhBkk, access_token: 'secret' },
    { ...omioZug, email: 'person@example.com' },
    { ...twelveGoZug, passnummer: 'X123' },
    { ...konkretesHotel, url: 'https://www.booking.com/hotel/fr/example.html?access_token=secret' },
  ]) {
    assert.equal(merkEintragPruefen(extra).ok, false)
  }
})

test('M1A-10 nur ausdrücklich gespeicherte Suchen; Widget-Ansicht merkt nichts', () => {
  assert.equal(merkenVorbereiten({ eintrag: unterkunftssucheZuerich }).ok, false)
  assert.equal(merkenVorbereiten({ ausdruecklich: false, eintrag: flugsucheZrhBkk }).ok, false)
  assert.equal(merkenVorbereiten({ ausdruecklich: true, quelle: 'widget_ansicht', eintrag: unterkunftssucheZuerich }).ok, false)
  const gespeichert = merkenVorbereiten({ ausdruecklich: true, eintrag: unterkunftssucheZuerich })
  assert.equal(gespeichert.ok, true)
  if (!gespeichert.ok) return
  assert.equal(gespeichert.beschriftung, merkBeschriftung(gespeichert.eintrag))
})

test('M1A-11 ungültige Suchen und Hinweise bleiben abgelehnt', () => {
  assert.equal(merkEintragPruefen({ ...unterkunftssucheZuerich, abreise: unterkunftssucheZuerich.anreise }).ok, false)
  assert.equal(merkEintragPruefen({ ...flugsucheZrhBkk, nach: 'ZRH' }).ok, false)
  assert.equal(merkEintragPruefen({ ...flugsucheEinfach, rueck: '2027-06-03' }).ok, false)
  assert.equal(merkEintragPruefen({ ...omioZug, nach: 'Zürich' }).ok, false)
  assert.equal(merkEintragPruefen({ ...twelveGoZug, land: 'DE' }).ok, false)
  assert.equal(merkEintragPruefen({ familie: 'suche', art: 'mietwagensuche' }).ok, false)
})

test('M1A-12 kein produktiver Verbraucher importiert merkliste-m1-1', () => {
  const wurzel = process.cwd()
  const dateien = [
    ...readdirSync(wurzel, { withFileTypes: true })
      .filter((eintrag) => eintrag.isFile() && CODE.test(eintrag.name))
      .map((eintrag) => join(wurzel, eintrag.name)),
    ...PRODUKTIVE_WURZELN.flatMap((start) => alleCodedateien(join(wurzel, start))),
  ]
  const verbraucher = dateien
    .map((datei) => relative(wurzel, datei))
    .filter((rel) => !rel.startsWith(EIGENES_MODUL) && !rel.startsWith('scripts/workspace-merkliste-m1a/'))
    .filter((rel) => {
      const text = readFileSync(join(wurzel, rel), 'utf8')
      return text.includes('merkliste-m1-1') || /\bmerkEintragPruefen\b/.test(text) || /\bmerkenVorbereiten\b/.test(text)
    })
  assert.deepEqual(verbraucher, [])
})

test('M1A-13 Dauerprüfung läuft ohne historische Exact-Head-Pflicht', () => {
  const pruefung = readFileSync('scripts/workspace-merkliste-m1a/pruefen.mjs', 'utf8')
  assert.equal(pruefung.includes('--historisch'), true)
  assert.equal(pruefung.includes('--root'), true)
  const dauerhaft = execFileSync('node', ['scripts/workspace-merkliste-m1a/pruefen.mjs'], { encoding: 'utf8' })
  assert.match(dauerhaft, /MERKLISTE-M1A Dauerprüfung bestanden/)
  assert.match(dauerhaft, /Modus: dauerhaft/)
  assert.match(dauerhaft, /Produktive Verbraucher: 0/)
})

test('M1A-14 unabhängige spätere Änderung blockiert die dauerhafte Regression nicht', () => {
  const wurzel = isolierterCheckout()
  try {
    writeFileSync(join(wurzel, 'lib/saved-offers/merkliste-m1a-gegenprobe.ts'), 'export const MERKLISTE_M1A_GEGENPROBE = true\n')
    const dauerhaft = pruefenIn(wurzel)
    assert.equal(dauerhaft.status, 0)
    assert.match(dauerhaft.ausgabe, /MERKLISTE-M1A Dauerprüfung bestanden/)
    const historisch = pruefenIn(wurzel, true)
    assert.notEqual(historisch.status, 0)
    assert.match(historisch.ausgabe, /Unerlaubter Pfad gegenüber der Basis: lib\/saved-offers\/merkliste-m1a-gegenprobe.ts/)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
})

test('M1A-15 unabhängige Bestandsänderung blockiert die dauerhafte Regression nicht', () => {
  const wurzel = isolierterCheckout()
  try {
    const pfad = join(wurzel, 'docs/ACTIVE_WORK_STATUS.md')
    writeFileSync(pfad, `${readFileSync(pfad, 'utf8')}\n`)
    const dauerhaft = pruefenIn(wurzel)
    assert.equal(dauerhaft.status, 0)
    assert.match(dauerhaft.ausgabe, /MERKLISTE-M1A Dauerprüfung bestanden/)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
})
