import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import test from 'node:test'

import {
  ausdruecklich,
  bookingFlugsucheZrhBkk,
  bookingSuchseiteAlsAngebot,
  discovercarsAlsFlug,
  flugsucheEinfach,
  flugsucheZrhBkk,
  konkreteAktivitaet,
  konkreterFlug,
  konkreterMietwagen,
  konkretesHotel,
  omioBus,
  omioKatalogOrte,
  omioRegister,
  omioStreckeAlsAngebot,
  omioZug,
  omioZuerichUs,
  staySuchseiteAlsAngebot,
  twelveGoBus,
  twelveGoKohChang,
  twelveGoStreckeAlsAngebot,
  twelveGoZug,
  unterkunftssucheZuerich,
  unterkunftssucheZuerichAndereAdresse,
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
  type MerkKontext,
} from '@/lib/saved-offers/merkliste-m1-1/vertrag'
import { MERKLISTE_M1A_ZUSTAND } from '@/lib/saved-offers/merkliste-m1-1/zustand'
import { offerReference } from '@/lib/saved-offers/reference'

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

const omioKontext: MerkKontext = { omioRegister }

function kontextFuer(roh: unknown): MerkKontext | undefined {
  if (!roh || typeof roh !== 'object') return undefined
  const obj = roh as { art?: unknown; eintrag?: { art?: unknown } }
  if (obj.art === 'omio' || obj.eintrag?.art === 'omio') return omioKontext
  return undefined
}

function geprueft(roh: unknown) {
  const ergebnis = merkEintragPruefen(roh, kontextFuer(roh))
  if (!ergebnis.ok) {
    assert.fail(ergebnis.grund)
  }
  return ergebnis
}

function merken(liste: readonly ReturnType<typeof geprueft>['eintrag'][], eintrag: unknown) {
  return listeAufnehmen(liste, ausdruecklich(eintrag), kontextFuer(eintrag))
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
  const b = geprueft({ ...unterkunftssucheZuerich, ort: '  Zürich  ', adresse: '  Zürich, Schweiz  ' })
  const c = geprueft({ ...omioZug, von: 'zürich', nach: 'mailand' })
  const d = geprueft(omioZug)
  assert.equal(a.identitaet, b.identitaet)
  assert.equal(a.identitaet, merkIdentitaet(a.eintrag))
  assert.equal(c.identitaet, d.identitaet)
  assert.equal(geprueft(flugsucheZrhBkk).identitaet, geprueft({ ...flugsucheZrhBkk, von: 'zrh', nach: 'bkk' }).identitaet)
})

test('M1A-5 Duplikate derselben Merkart erzeugen keinen zweiten Eintrag', () => {
  const erste = merken([], unterkunftssucheZuerich)
  assert.equal(erste.ok, true)
  if (!erste.ok) return
  assert.equal(erste.aufgenommen, true)
  const zweite = merken(erste.liste, { ...unterkunftssucheZuerich, ort: 'Zürich' })
  assert.equal(zweite.ok, true)
  if (!zweite.ok) return
  assert.equal(zweite.aufgenommen, false)
  assert.equal(zweite.liste.length, 1)
  const andereSuche = merken(zweite.liste, unterkunftssucheZuerichOhneKoordinaten)
  assert.equal(andereSuche.ok, true)
  if (!andereSuche.ok) return
  assert.equal(andereSuche.aufgenommen, true)
  assert.equal(andereSuche.liste.length, 2)
})

test('M1A-6 Omio-Modi derselben Strecke bleiben getrennte Hinweise', () => {
  const zug = merken([], omioZug)
  assert.equal(zug.ok, true)
  if (!zug.ok) return
  const bus = merken(zug.liste, omioBus)
  assert.equal(bus.ok, true)
  if (!bus.ok) return
  assert.equal(bus.aufgenommen, true)
  assert.equal(bus.liste.length, 2)
  const nochmal = merken(bus.liste, omioZug)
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
  assert.equal(merkEintragPruefen({ ...omioZug, nachId: omioZug.vonId }, omioKontext).ok, false)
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

test('R01 keine Listenaufnahme ohne ausdrücklichen Merkentscheid', () => {
  assert.equal(merkEintragPruefen(unterkunftssucheZuerich).ok, true)
  assert.equal(listeAufnehmen([], unterkunftssucheZuerich).ok, false)
  assert.equal(listeAufnehmen([], { ausdruecklich: false, eintrag: omioZug }, omioKontext).ok, false)
  assert.equal(listeAufnehmen([], { eintrag: twelveGoZug }).ok, false)
  const aufgenommen = merken([], unterkunftssucheZuerich)
  assert.equal(aufgenommen.ok, true)
  if (!aufgenommen.ok) return
  assert.equal(aufgenommen.aufgenommen, true)
})

test('R02 Widget-Ansicht erzeugt keinen Merkeintrag', () => {
  assert.equal(merkenVorbereiten({ ausdruecklich: true, quelle: 'widget_ansicht', eintrag: unterkunftssucheZuerich }).ok, false)
  assert.equal(listeAufnehmen([], { ausdruecklich: true, quelle: 'widget_ansicht', eintrag: unterkunftssucheZuerich }).ok, false)
  assert.equal(listeAufnehmen([], { ausdruecklich: true, quelle: 'iframe', eintrag: flugsucheZrhBkk }).ok, false)
})

test('R03 dieselbe Unterkunftssuche behält Zielidentität und Suchparameter', () => {
  const suche = geprueft(unterkunftssucheZuerich)
  assert.equal(suche.eintrag.familie, 'suche')
  if (suche.eintrag.familie !== 'suche' || suche.eintrag.art !== 'unterkunftssuche') return
  assert.equal(suche.eintrag.adresse, 'Zürich, Schweiz')
  assert.equal(suche.eintrag.latitude, 47.3769)
  assert.equal(suche.eintrag.longitude, 8.5417)
  assert.equal(suche.eintrag.anreise, '2027-05-20')
  assert.equal(suche.eintrag.abreise, '2027-05-25')
  assert.equal(merkEintragPruefen({ ...unterkunftssucheZuerich, adresse: undefined }).ok, false)
  const ohneName = geprueft({ ...unterkunftssucheZuerich, ort: 'Zuerich' })
  assert.equal(ohneName.identitaet, suche.identitaet)
  const andereAdresse = geprueft(unterkunftssucheZuerichAndereAdresse)
  assert.equal(istDuplikat(suche.eintrag, andereAdresse.eintrag), false)
})

test('R04 gleichnamige unterschiedliche Omio-Orte bleiben unterscheidbar', () => {
  const ch = geprueft(omioZug)
  const us = geprueft(omioZuerichUs)
  assert.equal(ch.eintrag.familie, 'verbindungshinweis')
  assert.equal(us.eintrag.familie, 'verbindungshinweis')
  if (ch.eintrag.familie !== 'verbindungshinweis' || ch.eintrag.art !== 'omio') return
  if (us.eintrag.familie !== 'verbindungshinweis' || us.eintrag.art !== 'omio') return
  assert.equal(ch.eintrag.von, us.eintrag.von)
  assert.notEqual(ch.eintrag.vonId, us.eintrag.vonId)
  assert.equal(istDuplikat(ch.eintrag, us.eintrag), false)
  assert.equal(merkEintragPruefen({ ...omioZug, vonId: undefined }).ok, false)
})

test('R05 12Go-Hinweise entsprechen dem bestehenden geprüften Ortszuordnungsvertrag', () => {
  const hinweis = geprueft(twelveGoZug)
  assert.equal(hinweis.eintrag.familie, 'verbindungshinweis')
  if (hinweis.eintrag.familie !== 'verbindungshinweis' || hinweis.eintrag.art !== 'twelve_go') return
  assert.equal(hinweis.eintrag.vonPlaceId, 'geonames:1609350')
  assert.equal(hinweis.eintrag.nachPlaceId, 'geonames:1151254')
  assert.equal(geprueft(twelveGoKohChang).eintrag.familie, 'verbindungshinweis')
  assert.equal(merkEintragPruefen({ ...twelveGoZug, vonPlaceId: null, nachPlaceId: null }).ok, false)
  assert.equal(merkEintragPruefen({ ...twelveGoZug, von: 'Phuket', vonPlaceId: 'geonames:1609350' }).ok, false)
  assert.equal(merkEintragPruefen({ ...twelveGoZug, nachPlaceId: 'geonames:9999999' }).ok, false)
})

test('R06 bestehende Angebotsreferenzen behalten ihre kanonische Identität und Duplikatregel', () => {
  const hotel = geprueft(konkretesHotel)
  const aktivitaet = geprueft(konkreteAktivitaet)
  const mietwagen = geprueft(konkreterMietwagen)
  assert.equal(
    hotel.identitaet,
    offerReference('manual', hotel.eintrag.familie === 'konkretes_angebot' ? hotel.eintrag.url : '', {
      starts_on: konkretesHotel.startsOn,
      ends_on: konkretesHotel.endsOn,
      starts_at: null,
      ends_at: null,
    }),
  )
  assert.equal(
    aktivitaet.identitaet,
    offerReference('manual', konkreteAktivitaet.url, {
      starts_on: null,
      ends_on: null,
      starts_at: null,
      ends_at: null,
    }),
  )
  assert.equal(
    mietwagen.identitaet,
    offerReference('discovercars', konkreterMietwagen.offerId, {
      starts_on: konkreterMietwagen.startsOn,
      ends_on: konkreterMietwagen.endsOn,
      starts_at: konkreterMietwagen.startsAt,
      ends_at: konkreterMietwagen.endsAt,
    }),
  )
  const erste = merken([], konkretesHotel)
  assert.equal(erste.ok, true)
  if (!erste.ok) return
  const zweite = merken(erste.liste, { ...konkretesHotel, titel: 'Anderer Titel' })
  assert.equal(zweite.ok, true)
  if (!zweite.ok) return
  assert.equal(zweite.aufgenommen, false)
  const suche = geprueft(unterkunftssucheZuerich)
  assert.notEqual(hotel.identitaet, suche.identitaet)
})

test('R07 alle 15 bisherigen M1A-Prüfziele bleiben erhalten', () => {
  const namen = [
    'M1A-1',
    'M1A-2',
    'M1A-3',
    'M1A-4',
    'M1A-5',
    'M1A-6',
    'M1A-7',
    'M1A-8',
    'M1A-9',
    'M1A-10',
    'M1A-11',
    'M1A-12',
    'M1A-13',
    'M1A-14',
    'M1A-15',
  ]
  const quelle = readFileSync('lib/saved-offers/merkliste-m1-1/vertrag.test.ts', 'utf8')
  for (const name of namen) assert.equal(quelle.includes(`test('${name} `), true)
})

test('R08 Isolation und getrennte Prüfmodi bleiben PASS', () => {
  const pruefung = readFileSync('scripts/workspace-merkliste-m1a/pruefen.mjs', 'utf8')
  assert.equal(pruefung.includes('--historisch'), true)
  assert.equal(pruefung.includes('--root'), true)
  const dauerhaft = execFileSync('node', ['scripts/workspace-merkliste-m1a/pruefen.mjs'], { encoding: 'utf8' })
  assert.match(dauerhaft, /MERKLISTE-M1A Dauerprüfung bestanden/)
  assert.match(dauerhaft, /Modus: dauerhaft/)
  assert.match(dauerhaft, /Geschützte Hashes: nur historisch/)
})

test('R201 Dauerprüfung und reguläre Vertragstests bleiben ausführbar', () => {
  const dauerhaft = execFileSync('node', ['scripts/workspace-merkliste-m1a/pruefen.mjs'], { encoding: 'utf8' })
  assert.match(dauerhaft, /MERKLISTE-M1A Dauerprüfung bestanden/)
  assert.equal(geprueft(flugsucheZrhBkk).eintrag.familie, 'suche')
})

test('R202 Dauerprüfung trotz unabhängiger Änderung einer historisch gepinnten Datei', () => {
  const wurzel = isolierterCheckout()
  try {
    const pfad = join(wurzel, 'lib/saved-offers/contract.ts')
    writeFileSync(pfad, `${readFileSync(pfad, 'utf8')}\n`)
    const dauerhaft = pruefenIn(wurzel)
    assert.equal(dauerhaft.status, 0)
    assert.match(dauerhaft.ausgabe, /MERKLISTE-M1A Dauerprüfung bestanden/)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
})

test('R203 historische Prüfung erkennt die Pin-Änderung im isolierten Checkout', () => {
  const wurzel = isolierterCheckout()
  try {
    const pfad = join(wurzel, 'lib/saved-offers/contract.ts')
    writeFileSync(pfad, `${readFileSync(pfad, 'utf8')}\n`)
    const historisch = pruefenIn(wurzel, true)
    assert.notEqual(historisch.status, 0)
    assert.match(historisch.ausgabe, /Blob geändert: lib\/saved-offers\/contract.ts/)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
})

test('R204 Booking.com-Suchparameter bleiben vollständig und identitätswirksam', () => {
  const basis = geprueft(bookingFlugsucheZrhBkk)
  assert.equal(basis.eintrag.familie, 'suche')
  if (basis.eintrag.familie !== 'suche' || basis.eintrag.art !== 'flugsuche' || basis.eintrag.suchweg !== 'booking') return
  assert.equal(basis.eintrag.direkt, false)
  assert.equal(basis.eintrag.waehrung, 'CHF')
  assert.equal(basis.eintrag.kabine, 'economy')
  const direkt = geprueft({ ...bookingFlugsucheZrhBkk, direkt: true })
  const first = geprueft({ ...bookingFlugsucheZrhBkk, kabine: 'first' })
  const premium = geprueft({ ...bookingFlugsucheZrhBkk, kabine: 'premium_economy' })
  assert.equal(istDuplikat(basis.eintrag, direkt.eintrag), false)
  assert.equal(istDuplikat(basis.eintrag, first.eintrag), false)
  assert.equal(istDuplikat(first.eintrag, premium.eintrag), false)
  assert.equal(merkEintragPruefen({ ...bookingFlugsucheZrhBkk, direkt: undefined }).ok, false)
  assert.equal(merkEintragPruefen({ ...bookingFlugsucheZrhBkk, kabine: 'economy', kinder: 1 }).ok, false)
  const abgelaufen = geprueft({ ...bookingFlugsucheZrhBkk, hin: '2020-01-01', rueck: '2020-01-10' })
  if (abgelaufen.eintrag.familie !== 'suche' || abgelaufen.eintrag.art !== 'flugsuche') return
  assert.equal(abgelaufen.eintrag.hin, '2020-01-01')
})

test('R205 Travelpayouts-Suchvertrag bleibt getrennt von Booking.com', () => {
  const tp = geprueft(flugsucheZrhBkk)
  const booking = geprueft(bookingFlugsucheZrhBkk)
  assert.equal(tp.eintrag.familie, 'suche')
  if (tp.eintrag.familie !== 'suche' || tp.eintrag.art !== 'flugsuche' || tp.eintrag.suchweg !== 'travelpayouts') return
  assert.equal(tp.eintrag.kabine, 'economy')
  assert.equal(istDuplikat(tp.eintrag, booking.eintrag), false)
  const first = geprueft({ ...flugsucheZrhBkk, kabine: 'first' })
  assert.equal(first.eintrag.familie, 'suche')
  if (first.eintrag.familie !== 'suche' || first.eintrag.art !== 'flugsuche' || first.eintrag.suchweg !== 'travelpayouts') return
  assert.equal(first.eintrag.kabine, 'first')
  assert.equal(istDuplikat(tp.eintrag, first.eintrag), false)
  assert.equal(merkEintragPruefen({ ...flugsucheZrhBkk, direkt: true }).ok, false)
  assert.equal(merkEintragPruefen({ ...flugsucheZrhBkk, suchweg: undefined }).ok, false)
})

test('R206 Stay22-Suchumgebung bleibt erhalten', () => {
  const etappe = geprueft(unterkunftssucheZuerich)
  const umgebung = geprueft({ ...unterkunftssucheZuerich, umgebung: true })
  assert.equal(etappe.eintrag.familie, 'suche')
  if (etappe.eintrag.familie !== 'suche' || etappe.eintrag.art !== 'unterkunftssuche') return
  assert.equal(etappe.eintrag.umgebung, false)
  assert.equal(istDuplikat(etappe.eintrag, umgebung.eintrag), false)
  assert.equal(merkEintragPruefen({ ...unterkunftssucheZuerich, kartenorte: [{ name: 'Altstadt' }] }).ok, false)
})

test('R207 eindeutige Omio-Zuordnungen gelten; fehlende oder widersprüchliche werden abgelehnt', () => {
  const hinweis = geprueft(omioZug)
  assert.equal(hinweis.eintrag.familie, 'verbindungshinweis')
  if (hinweis.eintrag.familie !== 'verbindungshinweis' || hinweis.eintrag.art !== 'omio') return
  assert.equal(hinweis.eintrag.vonId, '373297')
  assert.equal(hinweis.eintrag.von, 'Zürich')
  assert.equal(omioKatalogOrte.length, 3)
  assert.equal(merkEintragPruefen(omioZug).ok, false)
  assert.equal(merkEintragPruefen({ ...omioZug, von: 'Mailand' }, omioKontext).ok, false)
  assert.equal(merkEintragPruefen(omioZug, {
    omioRegister: { places: [...omioKatalogOrte, { id: '373297', name: 'Zürich', country: 'CH', lat: 47.38, lng: 8.54 }] },
  }).ok, false)
})

test('R208 DiscoverCars bleibt Mietwagenreferenz; Such- und Streckenseiten sind keine Einzelangebote', () => {
  const mietwagen = geprueft(konkreterMietwagen)
  assert.equal(
    mietwagen.identitaet,
    offerReference('discovercars', konkreterMietwagen.offerId, {
      starts_on: konkreterMietwagen.startsOn,
      ends_on: konkreterMietwagen.endsOn,
      starts_at: konkreterMietwagen.startsAt,
      ends_at: konkreterMietwagen.endsAt,
    }),
  )
  assert.equal(merkEintragPruefen(discovercarsAlsFlug).ok, false)
  assert.equal(merkEintragPruefen(omioStreckeAlsAngebot).ok, false)
  assert.equal(merkEintragPruefen(twelveGoStreckeAlsAngebot).ok, false)
  assert.equal(geprueft(omioZug).eintrag.familie, 'verbindungshinweis')
  assert.equal(geprueft(twelveGoZug).eintrag.familie, 'verbindungshinweis')
})

test('R301 Omio-Eintrag und Katalog-Referenzkontext sind getrennte Parameter', () => {
  assert.equal('katalogOrte' in omioZug, false)
  assert.equal(merkEintragPruefen(omioZug, omioKontext).ok, true)
  assert.equal(merkEintragPruefen({ ...omioZug, katalogOrte: omioKatalogOrte }, omioKontext).ok, false)
  const vorbereitet = merkenVorbereiten(ausdruecklich(omioZug), omioKontext)
  assert.equal(vorbereitet.ok, true)
  const aufgenommen = listeAufnehmen([], ausdruecklich(omioZug), omioKontext)
  assert.equal(aufgenommen.ok, true)
})

test('R302 fehlender oder uneindeutiger Omio-Referenzkontext bleibt abgelehnt', () => {
  assert.equal(merkEintragPruefen(omioZug).ok, false)
  assert.equal(merkenVorbereiten(ausdruecklich(omioZug)).ok, false)
  assert.equal(listeAufnehmen([], ausdruecklich(omioZug)).ok, false)
  assert.equal(merkEintragPruefen(omioZug, { omioRegister: { places: [] } }).ok, false)
})

test('R303 normalisierter OmioHinweis bleibt mit demselben Referenzkontext erneut gültig', () => {
  const erste = merkEintragPruefen(omioZug, omioKontext)
  assert.equal(erste.ok, true)
  if (!erste.ok) return
  assert.equal('katalogOrte' in erste.eintrag, false)
  const zweite = merkEintragPruefen(erste.eintrag, omioKontext)
  assert.equal(zweite.ok, true)
  if (!zweite.ok) return
  assert.equal(zweite.identitaet, erste.identitaet)
  assert.equal(merkIdentitaet(zweite.eintrag), erste.identitaet)
})

test('R304 alle bisherigen 32 Vertragstests und saved-offers-Ziele bleiben benannt', () => {
  const namen = [
    'M1A-1', 'M1A-2', 'M1A-3', 'M1A-4', 'M1A-5', 'M1A-6', 'M1A-7', 'M1A-8', 'M1A-9', 'M1A-10',
    'M1A-11', 'M1A-12', 'M1A-13', 'M1A-14', 'M1A-15',
    'R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08',
    'R201', 'R202', 'R203', 'R204', 'R205', 'R206', 'R207', 'R208', 'R209',
  ]
  const quelle = readFileSync('lib/saved-offers/merkliste-m1-1/vertrag.test.ts', 'utf8')
  for (const name of namen) assert.equal(quelle.includes(`test('${name} `), true)
})

test('R209 alle bisherigen 23 Prüfziele bleiben erhalten', () => {
  const namen = [
    'M1A-1', 'M1A-2', 'M1A-3', 'M1A-4', 'M1A-5', 'M1A-6', 'M1A-7', 'M1A-8', 'M1A-9', 'M1A-10',
    'M1A-11', 'M1A-12', 'M1A-13', 'M1A-14', 'M1A-15',
    'R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08',
  ]
  const quelle = readFileSync('lib/saved-offers/merkliste-m1-1/vertrag.test.ts', 'utf8')
  for (const name of namen) assert.equal(quelle.includes(`test('${name} `), true)
})

const TRAVELPAYOUTS_KABINEN = ['economy', 'premium_economy', 'business', 'first'] as const
const ECONOMY_IDENTITAET = '2dd52165adfc790f747bdbf8aca6b0c5dd4ec669528ec7763afe9c18a8b6390c'
const BUSINESS_IDENTITAET = '668369f33866563f800b6a3843cbc99bf89b5152636c9dfdd739bba2688e6b58'
const BOOKING_IDENTITAET = 'a40054bf7cdc96e6e6c007b406f8b7d6c3d9396b4ad911b4d09ac221b1f08d75'

function travelpayoutsKabine(eintrag: ReturnType<typeof geprueft>['eintrag']) {
  assert.equal(eintrag.familie, 'suche')
  if (eintrag.familie !== 'suche' || eintrag.art !== 'flugsuche' || eintrag.suchweg !== 'travelpayouts') {
    assert.fail('Travelpayouts-Flugsuche erwartet')
  }
  return eintrag
}

test('K401 alle vier kanonischen Travelpayouts-Kabinen bleiben unverändert erhalten', () => {
  for (const kabine of TRAVELPAYOUTS_KABINEN) {
    const gepruefteSuche = travelpayoutsKabine(geprueft({ ...flugsucheZrhBkk, kabine }).eintrag)
    assert.equal(gepruefteSuche.kabine, kabine)
  }
})

test('K402 unbekannte, leere, fehlende und rohe Provider-Kabinen werden abgelehnt', () => {
  const ohneKabine: Record<string, unknown> = { ...flugsucheZrhBkk }
  delete ohneKabine.kabine
  for (const kabine of ['', 'w', 'c', 'f', 'W', 'C', 'F', 'ECONOMY', 'Economy', 'premium', 'first_class', 'business ', ' economy', null, undefined, 1]) {
    const ergebnis = merkEintragPruefen({ ...flugsucheZrhBkk, kabine })
    assert.equal(ergebnis.ok, false)
    if (ergebnis.ok) return
    assert.notEqual(ergebnis.grund.includes('Economy oder Business'), true)
  }
  const fehlend = merkEintragPruefen(ohneKabine)
  assert.equal(fehlend.ok, false)
  if (!fehlend.ok) assert.notEqual(fehlend.grund, '')
})

test('K403 identische Kabinen bleiben Duplikate; unterschiedliche Kabinen bleiben getrennt', () => {
  const economy = geprueft(flugsucheZrhBkk)
  const economyNochmal = geprueft({ ...flugsucheZrhBkk, kabine: 'economy' })
  const premium = geprueft({ ...flugsucheZrhBkk, kabine: 'premium_economy' })
  const business = geprueft({ ...flugsucheZrhBkk, kabine: 'business' })
  const first = geprueft({ ...flugsucheZrhBkk, kabine: 'first' })
  assert.equal(istDuplikat(economy.eintrag, economyNochmal.eintrag), true)
  assert.equal(economy.identitaet, economyNochmal.identitaet)
  const identitaeten = [economy.identitaet, premium.identitaet, business.identitaet, first.identitaet]
  assert.equal(new Set(identitaeten).size, 4)
  const erste = merken([], flugsucheZrhBkk)
  assert.equal(erste.ok, true)
  if (!erste.ok) return
  const zweite = merken(erste.liste, { ...flugsucheZrhBkk, kabine: 'economy' })
  assert.equal(zweite.ok, true)
  if (!zweite.ok) return
  assert.equal(zweite.aufgenommen, false)
  const andere = merken(zweite.liste, { ...flugsucheZrhBkk, kabine: 'premium_economy' })
  assert.equal(andere.ok, true)
  if (!andere.ok) return
  assert.equal(andere.aufgenommen, true)
  assert.equal(andere.liste.length, 2)
})

test('K404 bestehende Economy- und Business-Identitäten bleiben unverändert und erneut prüfbar', () => {
  const economy = geprueft(flugsucheZrhBkk)
  const business = geprueft({ ...flugsucheZrhBkk, kabine: 'business' })
  assert.equal(economy.identitaet, ECONOMY_IDENTITAET)
  assert.equal(business.identitaet, BUSINESS_IDENTITAET)
  const economyNochmal = merkEintragPruefen(economy.eintrag)
  const businessNochmal = merkEintragPruefen(business.eintrag)
  assert.equal(economyNochmal.ok, true)
  assert.equal(businessNochmal.ok, true)
  if (!economyNochmal.ok || !businessNochmal.ok) return
  assert.equal(economyNochmal.identitaet, ECONOMY_IDENTITAET)
  assert.equal(businessNochmal.identitaet, BUSINESS_IDENTITAET)
  const premium = geprueft({ ...flugsucheZrhBkk, kabine: 'premium_economy' })
  const first = geprueft({ ...flugsucheZrhBkk, kabine: 'first' })
  const premiumNochmal = merkEintragPruefen(premium.eintrag)
  const firstNochmal = merkEintragPruefen(first.eintrag)
  assert.equal(premiumNochmal.ok, true)
  assert.equal(firstNochmal.ok, true)
  if (!premiumNochmal.ok || !firstNochmal.ok) return
  assert.equal(premiumNochmal.identitaet, premium.identitaet)
  assert.equal(firstNochmal.identitaet, first.identitaet)
})

test('K405 Booking.com bleibt unverändert und vom Travelpayouts-Suchvertrag getrennt', () => {
  const booking = geprueft(bookingFlugsucheZrhBkk)
  assert.equal(booking.identitaet, BOOKING_IDENTITAET)
  assert.equal(booking.eintrag.familie, 'suche')
  if (booking.eintrag.familie !== 'suche' || booking.eintrag.art !== 'flugsuche' || booking.eintrag.suchweg !== 'booking') return
  assert.equal(booking.eintrag.kabine, 'economy')
  assert.equal(booking.eintrag.gaeste, 2)
  assert.equal(booking.eintrag.direkt, false)
  assert.equal(booking.eintrag.waehrung, 'CHF')
  const bookingFirst = geprueft({ ...bookingFlugsucheZrhBkk, kabine: 'first' })
  const travelFirst = geprueft({ ...flugsucheZrhBkk, kabine: 'first' })
  assert.equal(istDuplikat(bookingFirst.eintrag, travelFirst.eintrag), false)
  assert.equal(merkEintragPruefen({ ...bookingFlugsucheZrhBkk, kabine: 'w' }).ok, false)
  assert.equal(merkEintragPruefen({ ...flugsucheZrhBkk, kabine: 'first', gaeste: 2 }).ok, false)
})

test('K406 Flugart, Flughäfen, Termine und Reisende bleiben mit jeder Kabine erhalten', () => {
  const gabel = geprueft({
    ...flugsucheZrhBkk,
    flugArt: 'gabel',
    rueckflugAb: 'HKT',
    kabine: 'premium_economy',
    kinder: 1,
    babys: 1,
  })
  const gabelEintrag = travelpayoutsKabine(gabel.eintrag)
  assert.equal(gabelEintrag.flugArt, 'gabel')
  assert.equal(gabelEintrag.von, 'ZRH')
  assert.equal(gabelEintrag.nach, 'BKK')
  assert.equal(gabelEintrag.rueckflugAb, 'HKT')
  assert.equal(gabelEintrag.hin, '2027-05-20')
  assert.equal(gabelEintrag.rueck, '2027-06-03')
  assert.equal(gabelEintrag.erwachsene, 2)
  assert.equal(gabelEintrag.kinder, 1)
  assert.equal(gabelEintrag.babys, 1)
  assert.equal(gabelEintrag.kabine, 'premium_economy')
  const einfach = travelpayoutsKabine(geprueft({ ...flugsucheEinfach, kabine: 'first' }).eintrag)
  assert.equal(einfach.flugArt, 'einfach')
  assert.equal(einfach.rueck, null)
  assert.equal(einfach.kabine, 'first')
  const retour = travelpayoutsKabine(geprueft({ ...flugsucheZrhBkk, kabine: 'business' }).eintrag)
  assert.equal(retour.flugArt, 'retour')
  assert.equal(retour.rueck, '2027-06-03')
})

test('K407 Widget-Anzeige merkt auch Premium Economy und First Class nicht', () => {
  assert.equal(merkenVorbereiten({ eintrag: { ...flugsucheZrhBkk, kabine: 'premium_economy' } }).ok, false)
  assert.equal(merkenVorbereiten({ ausdruecklich: true, quelle: 'widget_ansicht', eintrag: { ...flugsucheZrhBkk, kabine: 'first' } }).ok, false)
  assert.equal(listeAufnehmen([], { ausdruecklich: true, quelle: 'iframe', eintrag: { ...flugsucheZrhBkk, kabine: 'first' } }).ok, false)
  const gespeichert = merkenVorbereiten({ ausdruecklich: true, eintrag: { ...flugsucheZrhBkk, kabine: 'first' } })
  assert.equal(gespeichert.ok, true)
})

test('K408 Datenschutz, Buchungswahrheit und bestehende Merkarten bleiben erhalten', () => {
  assert.equal(merkEintragPruefen({ ...flugsucheZrhBkk, kabine: 'first', access_token: 'secret' }).ok, false)
  assert.equal(merkEintragPruefen({ ...flugsucheZrhBkk, kabine: 'premium_economy', preis: 199 }).ok, false)
  const first = geprueft({ ...flugsucheZrhBkk, kabine: 'first' })
  assert.equal(first.wahrheit.preisGeprueft, false)
  assert.equal(first.wahrheit.buchungBestaetigt, false)
  assert.equal(geprueft(unterkunftssucheZuerich).eintrag.familie, 'suche')
  assert.equal(geprueft(omioZug).eintrag.familie, 'verbindungshinweis')
  assert.equal(geprueft(twelveGoZug).eintrag.familie, 'verbindungshinweis')
  assert.equal(geprueft(konkretesHotel).eintrag.familie, 'konkretes_angebot')
})

test('K409 PREPARED_DISABLED und keine Kontoschreibung bleiben bestehen', () => {
  assert.equal(merklisteM1aZustand(), 'PREPARED_DISABLED')
  const persistenz = kontoPersistenz()
  assert.equal(persistenz.geschrieben, false)
  assert.equal(persistenz.zustand, 'PREPARED_DISABLED')
})

test('K410 bisherige 36 Vertragstests bleiben benannt', () => {
  const namen = [
    'M1A-1', 'M1A-2', 'M1A-3', 'M1A-4', 'M1A-5', 'M1A-6', 'M1A-7', 'M1A-8', 'M1A-9', 'M1A-10',
    'M1A-11', 'M1A-12', 'M1A-13', 'M1A-14', 'M1A-15',
    'R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08',
    'R201', 'R202', 'R203', 'R204', 'R205', 'R206', 'R207', 'R208',
    'R301', 'R302', 'R303', 'R304', 'R209',
  ]
  const quelle = readFileSync('lib/saved-offers/merkliste-m1-1/vertrag.test.ts', 'utf8')
  for (const name of namen) assert.equal(quelle.includes(`test('${name} `), true)
})
