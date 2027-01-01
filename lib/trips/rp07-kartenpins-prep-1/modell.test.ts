import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { tripMapStops } from '@/lib/maps/trip-map'
import { reiseKarteninhalt, type Position } from '@/lib/maps/reisekarte'
import { FLUGHAFEN_FIXTURES } from '@/lib/places/fixtures/airports'
import { ortAusFlughafen } from '@/lib/places/importieren'
import { alsNutzlast, etappeAus } from '@/lib/trips/abbildung'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import type { Trip } from '@/types/trips'
import { beispielposition, bestaetigung, PARIS, parisBelege, parisReise } from '@/scripts/rp07-kartenpins-prep-1/fixture'
import { kartenpins } from './modell'
import { schluessel, type Beleg } from './vertrag'

function zeile(reise: Trip, id: string, belege: unknown = []) {
  const e = kartenpins(reise, 'guest', belege).eintraege.find(z => z.bezug.id === id)
  assert.ok(e)
  return e
}

test('Nur gespeicherte Etappenpaare. Auch ein gleichnamiger Aufenthalt liefert keinen Hotelpin', () => {
  const r = parisReise()
  const hotel = r.days[0].items[0]
  hotel.title = r.stages[0].name
  hotel.note = '48.85341, 2.3488'
  Object.assign(hotel, { latitude: PARIS.lat, longitude: PARIS.lon, positionPin: beispielposition('normandy') })
  const sicht = kartenpins(r, 'guest', [], [PARIS])
  assert.equal(sicht.zustand, 'PREPARED_DISABLED')
  assert.equal(sicht.fehler, null)
  assert.deepEqual(sicht.pins.map(p => p.position), tripMapStops(r).map(s => s.position))
  assert.deepEqual(sicht.eintraege.slice(1).map(e => e.status), ['fehlt', 'fehlt', 'fehlt', 'fehlt'])
  assert.doesNotMatch(JSON.stringify(sicht), /positionPin|48.85341, 2.3488/)
})

test('Keine Sonderbehandlung der Demo-Reisekennung. Auch der Katalog füllt keine gelöschte Etappe', () => {
  const r = parisReise()
  r.id = 'paris-beispiel'
  Object.assign(r.stages[0], { latitude: null, longitude: null })
  assert.deepEqual(kartenpins(r, 'guest', [], [PARIS]).pins, [])
  assert.equal(zeile(r, 's-paris').status, 'fehlt')
})

test('Manuelle Etappen ohne Place-ID und Konto-Mapper bewahren Nullmeridian, Äquator und Grenzwerte', () => {
  for (const [lat, lng] of [[0, 0], [-90, 180], [90, -180]]) {
    const r = parisReise()
    r.stages[0] = etappeAus({ id: 's-paris', name: 'Prüfpunkt', place_id: null,
      country_code: null, latitude: String(lat), longitude: String(lng), arrival_date: null,
      departure_date: null, position: 1, created_at: r.createdAt })
    assert.deepEqual(kartenpins(r, 'account').pins[0].position, { lat, lng })
  }
})

test('Halbe oder ungültige Paare, NaN, unendliche Werte und ungeprüfte IDs erzeugen keinen Pin', () => {
  for (const patch of [
    { latitude: null }, { longitude: null }, { latitude: NaN }, { longitude: Infinity },
    { latitude: -91 }, { longitude: 181 }, { latitude: '48' }, { placeId: 'Paris' },
  ]) {
    const r = parisReise()
    Object.assign(r.stages[0], patch)
    assert.deepEqual(kartenpins(r, 'guest').pins, [])
  }
})

test('Wiederholte Ziele behalten getrennte Identitäten und Tage. Unterschiedliche Paare derselben Place-ID sperren beide', () => {
  const r = parisReise()
  r.stages.push({ ...r.stages[0], id: 's-zurueck', position: 2 })
  r.dayStageAssignmentMode = 'explicit'
  r.days[1].stageId = 's-zurueck'
  r.days[1].items[0].stageId = 's-zurueck'
  r.stages.reverse()
  assert.deepEqual(kartenpins(r, 'guest').pins.map(e => [e.bezug.id, e.tage]),
    [['s-paris', ['d1']], ['s-zurueck', ['d2']]])
  r.stages[0].latitude = 0
  assert.deepEqual(kartenpins(r, 'guest').pins, [])
})

test('Ein verschobener oder mehrfach gelesener Katalogort verdrängt nie das gespeicherte Paar', () => {
  const r = parisReise()
  for (const [orte, status] of [
    [[{ ...PARIS, lat: 0 }], 'veraltet'], [[PARIS, PARIS], 'widerspruch'],
    [[{ ...PARIS, countryCode: 'IT' }], 'widerspruch'], [[{ ...PARIS, typ: 'airport' }], 'widerspruch'],
    [[{ ...PARIS, sourceId: '1' }], 'widerspruch'], [[{ ...PARIS, name: 'Rom' }], 'widerspruch'],
  ] as const) {
    const sicht = kartenpins(r, 'guest', [], orte)
    assert.equal(sicht.eintraege[0].status, status)
    assert.equal(sicht.pins.length, 0)
  }
})

test('Hotel über zwei Tage, Aktivität und manueller Treffpunkt tragen nur ihre eigenen Bestätigungen', () => {
  const r = parisReise()
  const belege = parisBelege(r)
  const sicht = kartenpins(r, 'guest', JSON.parse(JSON.stringify(belege)))
  assert.deepEqual(sicht.pins.slice(1).map(e => [e.bezug.id, e.position, e.tage]), [
    ['hotel', beispielposition('normandy'), ['d1', 'd2']],
    ['museum', beispielposition('louvre'), ['d1']],
    ['treffen', beispielposition('orsay'), ['d2']],
  ])
  const ohneTag = zeile(r, 'offen')
  assert.deepEqual(ohneTag.tage, [])
  assert.deepEqual(zeile(r, 'offen', [bestaetigung(ohneTag.bezug, 'louvre')]).tage, [])
})

test('Gleiche Titel, gleiche Positionen und vertauschte Reihenfolge verbinden keine Einträge', () => {
  const r = parisReise()
  const [hotel] = parisBelege(r)
  r.days[0].items[1].title = r.days[0].items[0].title
  r.days[0].items.reverse()
  assert.equal(zeile(r, 'museum', [hotel]).position, null)
  assert.deepEqual(zeile(r, 'hotel', [hotel]).position, beispielposition('normandy'))
  const auch = bestaetigung(zeile(r, 'museum').bezug, 'normandy')
  const pins = kartenpins(r, 'guest', [hotel, auch]).pins
  assert.equal(new Set(pins.map(p => schluessel(p.bezug))).size, 3)
})

test('Gast, Konto, fremde Reise und entfernte Originale bleiben getrennt', () => {
  const r = parisReise()
  const belege = parisBelege(r)
  assert.equal(kartenpins(r, 'account', belege).pins.length, 1)
  assert.equal(kartenpins({ ...r, id: 'kopie' }, 'guest', belege).pins.length, 1)
  r.days[0].items.shift()
  assert.equal(kartenpins(r, 'guest', belege).eintraege.some(e => e.bezug.id === 'hotel'), false)
  r.days[0].items.push(n12Punkt({ id: 'hotel', kind: 'stay', title: 'Neu', stageId: 's-paris', dayId: 'd1' }))
  r.revision++
  assert.equal(zeile(r, 'hotel', belege).status, 'veraltet')
})

test('Versions-, Typ-, Etappen- oder Tageswechsel verlangen eine neue Bestätigung', () => {
  for (const aendern of [
    (r: Trip) => { r.revision++ },
    (r: Trip) => { r.updatedAt = '2026-12-31T08:00:00.000Z' },
    (r: Trip) => { r.stages[0].placeId = null },
    (r: Trip) => { r.days[0].items[0].rowVersion = r.createdAt },
    (r: Trip) => { r.days[0].items[0].kind = 'activity' },
    (r: Trip) => { r.ohneTag.push({ ...r.days[0].items.shift()!, dayId: null }) },
  ]) {
    const r = parisReise()
    const [alt] = parisBelege(r)
    aendern(r)
    assert.equal(zeile(r, 'hotel', [alt]).status, 'veraltet')
    assert.equal(zeile(r, 'hotel', [alt]).position, null)
    const neu = bestaetigung(zeile(r, 'hotel').bezug, 'normandy', 2)
    assert.equal(zeile(r, 'hotel', [neu, alt]).status, 'bestaetigt')
  }
})

test('Ein unpassender Tag oder eine abweichende Tagesetappe sperrt den Eintrag auch mit Beleg', () => {
  for (const patch of [{ dayId: 'd2' }, { dayId: null }, { dayId: 'fremd' }]) {
    const r = parisReise()
    Object.assign(r.days[0].items[0], patch)
    const e = zeile(r, 'hotel', parisBelege(r))
    assert.equal(e.status, 'widerspruch')
    assert.equal(e.position, null)
  }
  const r = parisReise()
  r.days[0].stageId = null
  assert.equal(zeile(r, 'hotel', parisBelege(r)).status, 'widerspruch')
})

test('Doppelte Kennungen blockieren die Projektion. Getrennte Namensräume bleiben erhalten', () => {
  for (const liste of ['stages', 'days', 'ohneTag'] as const) {
    const r = parisReise()
    if (liste === 'stages') r.stages.push({ ...r.stages[0], position: 2 })
    if (liste === 'days') r.days[1].id = 'd1'
    if (liste === 'ohneTag') r.ohneTag[0].id = 'hotel'
    assert.equal(kartenpins(r, 'guest').fehler, 'reise')
  }
  const r = parisReise()
  r.ohneTag[0].id = r.stages[0].id
  assert.equal(kartenpins(r, 'guest').pins.length, 1)
  assert.equal(new Set(kartenpins(r, 'guest').eintraege.map(e => schluessel(e.bezug))).size, 5)
})

test('Ändern, Löschen, verspätete Zustellung und erneute Bestätigung sind reihenfolgeunabhängig', () => {
  const r = parisReise()
  const [, , alt] = parisBelege(r)
  const neu = bestaetigung(alt.bezug, 'louvre', 2)
  const weg: Beleg = { format: 1, aktion: 'entfernt', bezug: alt.bezug, folge: 3 }
  for (const meldungen of [[neu, alt, neu], [alt, neu], [neu, alt, alt]]) {
    assert.deepEqual(zeile(r, 'treffen', meldungen).position, beispielposition('louvre'))
    assert.equal(zeile(r, 'treffen', [weg, ...meldungen, weg]).status, 'fehlt')
  }
  assert.equal(zeile(r, 'treffen', [weg, { ...alt, folge: 4 }]).status, 'bestaetigt')
})

test('Gleichrangiger Widerspruch bleibt offen bis zu einer neueren eindeutigen Festlegung', () => {
  const r = parisReise()
  const [a] = parisBelege(r)
  const neu = bestaetigung(a.bezug, 'normandy', 2)
  for (const b of [bestaetigung(a.bezug, 'louvre'), { format: 1, aktion: 'entfernt', bezug: a.bezug, folge: 1 }]) {
    for (const folge of [[a, b, a], [b, a]]) {
      assert.equal(zeile(r, 'hotel', folge).status, 'widerspruch')
      assert.equal(zeile(r, 'hotel', folge).position, null)
      assert.equal(zeile(r, 'hotel', [neu, ...folge]).status, 'bestaetigt')
    }
  }
})

test('Eine alte Etappenbestätigung ersetzt weder ein geändertes noch ein gelöschtes Original', () => {
  const r = parisReise()
  const s = zeile(r, 's-paris')
  const alt = { aktion: 'bestaetigt', format: 1, folge: 1, bezug: s.bezug, position: s.position }
  assert.equal(zeile(r, 's-paris', [alt]).status, 'bestaetigt')
  for (const latitude of [null, 0]) {
    r.stages[0].latitude = latitude
    assert.equal(zeile(r, 's-paris', [alt]).position, null)
  }
})

test('Manipulierte oder unvollständige Belege lösen keinen Rückfall auf eine ältere Version aus', () => {
  const r = parisReise()
  const [gut] = parisBelege(r)
  const bezug = gut.bezug
  for (const defekt of [
    null, [], { format: 2 }, { aktion: 'offen' }, { folge: 0 }, { folge: 1.2 }, { freigegeben: true },
    { aktion: 'entfernt' }, { bezug: { ...bezug, rolle: 'ziel' } }, { bezug: { ...bezug, placeId: PARIS.id } },
    { bezug: { ...bezug, id: '' } }, { bezug: { ...bezug, quelle: 'provider' } },
    ...[undefined, null, { lat: 0 }, { lat: -91, lng: 10 }, { lat: 0, lng: -181 },
      { lat: '1', lng: 2 }, { lat: 45, lng: Infinity }, { lat: NaN, lng: 0 },
      { lat: 45, lng: 8, url: 'https://ungueltig.invalid' }].map(position => ({ position })),
  ]) {
    const sicht = kartenpins(r, 'guest', [gut, defekt === null || Array.isArray(defekt) ? defekt : { ...gut, ...defekt }])
    assert.equal(sicht.fehler, 'belege')
    assert.deepEqual(sicht.pins, [])
  }
  assert.equal(zeile(r, 'hotel', [{ ...gut, bezug: { ...bezug, revision: 2 } }]).status, 'widerspruch')
})

test('Manuelle Verbindung und Mietwagen haben unabhängige Enden. Keine Ableitung aus Text oder Flügen', () => {
  for (const kind of ['transfer', 'rental_car'] as const) {
    const r = parisReise()
    r.ohneTag = [
      n12Punkt({ id: 'weg', title: 'Verbindung', kind, originPlaceId: PARIS.id, originName: 'Paris', destinationName: 'Paris' }),
      n12Punkt({ id: 'flug', title: 'Paris', kind: 'flight' }),
      n12Punkt({ id: 'anbieter', title: 'Paris', kind, provider: 'test', originPlaceId: PARIS.id }),
    ]
    const enden = kartenpins(r, 'guest', [], [PARIS]).eintraege.filter(e => e.bezug.id === 'weg')
    assert.deepEqual(enden.map(e => [e.bezug.rolle, e.status]), [['start', 'bestaetigt'], ['ziel', 'fehlt']])
    assert.deepEqual(enden[0].position, { lat: PARIS.lat, lng: PARIS.lon })
    assert.equal(kartenpins(r, 'guest', [], [PARIS]).eintraege.length, 6)
    assert.equal(zeile(r, 'weg').position, null)
    const ziel = bestaetigung(enden[1].bezug, 'orsay')
    const sicht = kartenpins(r, 'guest', [ziel])
    assert.deepEqual(sicht.pins.at(-1)?.position, beispielposition('orsay'))
    r.ohneTag[0].originName = 'Rom'
    assert.equal(kartenpins(r, 'guest', [], [PARIS]).eintraege.at(-2)?.status, 'widerspruch')
  }
})

test('Kanonische Start- und Zielorte bleiben getrennt. Ein Flughafen ist kein Etappenort', () => {
  const r = parisReise()
  const zrh = ortAusFlughafen(FLUGHAFEN_FIXTURES[0])!
  r.ohneTag = [n12Punkt({
    id: 'fahrt', kind: 'transfer', title: 'Eigene Fahrt', originName: 'ZRH', originPlaceId: zrh.id,
    destinationName: PARIS.name, destinationPlaceId: PARIS.id,
  })]
  const enden = (ort: typeof zrh) => kartenpins(r, 'account', [], [PARIS, ort]).eintraege.slice(-2)
  const [start, ziel] = enden(zrh)
  assert.deepEqual(start.position, { lat: zrh.lat, lng: zrh.lon })
  assert.deepEqual(ziel.position, { lat: PARIS.lat, lng: PARIS.lon })
  assert.equal(enden({ ...zrh, lon: null, lat: null })[0].status, 'fehlt')
  for (const defekt of [{ iata: 'ABC' }, { lon: null }, { lat: NaN }, { lat: 92 }]) {
    const [gesperrt, unveraendert] = enden({ ...zrh, ...defekt })
    assert.equal(gesperrt.status, 'widerspruch')
    assert.deepEqual(unveraendert, ziel)
  }
  r.stages[0].placeId = zrh.id
  assert.equal(zeile(r, 's-paris').status, 'widerspruch')
  assert.equal(zeile(r, 'hotel', parisBelege(r)).status, 'widerspruch')
})

test('Keine Änderung am Graphen, Gast-Import, produktiven Karteninhalt oder privaten Zusatzdaten', () => {
  const r = parisReise()
  r.days[0].items[0].note = 'vertrauliche Hotelnotiz'
  const belege = parisBelege(r)
  const vorher = structuredClone({ r, belege, import: alsNutzlast(r), karte: reiseKarteninhalt(r) })
  const sicht = kartenpins(r, 'guest', belege)
  assert.doesNotMatch(JSON.stringify(sicht), /vertrauliche Hotelnotiz|bookingUrl|externalRef|travellers|party|priceAmount/)
  const p: Position = sicht.pins[1].position
  p.lat = 0
  assert.deepEqual({ r, belege, import: alsNutzlast(r), karte: reiseKarteninhalt(r) }, vorher)
  assert.deepEqual(kartenpins(r, 'guest', belege).pins[1].position, beispielposition('normandy'))
  assert.ok(vorher.karte.orte.filter(e => e.art !== 'Etappe').every(e => e.position === null))
})

test('Native Bearbeitung entwertet den Beleg. Kein automatisches Umbinden bei gleichbleibender Kennung', () => {
  const r = parisReise()
  const vorher = parisBelege(r)
  const museum = r.days[0].items[1]
  const neu = punktAendern(r, museum, {
    art: 'inhalt', dayId: 'd1',
    inhalt: { kind: 'activity', title: 'Musée d’Orsay', note: null, startsAt: null },
  })
  assert.equal(zeile(neu, museum.id, vorher).status, 'veraltet')
  const danach = bestaetigung(zeile(neu, museum.id).bezug, 'orsay', 2)
  assert.deepEqual(zeile(neu, museum.id, [danach, ...vorher]).position, beispielposition('orsay'))
  assert.deepEqual(zeile(r, museum.id, vorher).position, beispielposition('louvre'))
})

test('Ortsbelege unterlaufen keine fehlende Kataloglesung. Widerspruch und Löschung haben keinen Pin', () => {
  const r = parisReise()
  r.ohneTag = [n12Punkt({ kind: 'transfer', id: 'fahrt', title: 'Fahrt', destinationPlaceId: PARIS.id })]
  const ziel = kartenpins(r, 'guest').eintraege.at(-1)!.bezug
  const falsch = bestaetigung(ziel, 'louvre')
  const lesen = (belege: Beleg[]) => kartenpins(r, 'guest', belege, [PARIS]).eintraege.at(-1)!
  assert.equal(lesen([falsch]).status, 'veraltet')
  const korrekt: Beleg = { format: 1, folge: 2, bezug: ziel, aktion: 'bestaetigt', position: lesen([]).position! }
  assert.equal(lesen([korrekt, falsch]).status, 'bestaetigt')
  assert.equal(kartenpins(r, 'guest', [korrekt]).eintraege.at(-1)?.status, 'veraltet')
  const weg: Beleg = { format: 1, folge: 3, bezug: ziel, aktion: 'entfernt' }
  assert.equal(lesen([weg, korrekt]).position, null)
})

test('Gelöschte Reiseziele und leere Reisen erzeugen keine Ersatzmarkierungen', () => {
  const alt = parisReise()
  const belege = parisBelege(alt)
  const leer = { ...alt, revision: 2, stages: [], days: [], ohneTag: [] }
  assert.deepEqual(kartenpins(leer, 'guest', belege), {
    zustand: 'PREPARED_DISABLED', fehler: null, eintraege: [], pins: [],
  })
  assert.equal(kartenpins({ ...alt, stages: [] }, 'guest', belege).fehler, 'reise')
})

test('Keine produktiven Verbraucher und kein Persistenz-, Kartenanbieter- oder Cookie-Zugriff im Modell', () => {
  const ordner = 'lib/trips/rp07-kartenpins-prep-1/'
  const pfade = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--',
    'app', 'components', 'hooks', 'lib', 'types', 'proxy.ts'], { encoding: 'utf8' }).split('\n')
  for (const pfad of pfade) {
    if (!/\.[cm]?[jt]sx?$/.test(pfad) || pfad.includes('.test.') || pfad.startsWith(ordner)) continue
    assert.doesNotMatch(readFileSync(pfad, 'utf8'), /rp07-kartenpins-prep-1/, pfad)
  }
  for (const modul of ['modell.ts', 'vertrag.ts']) {
    assert.doesNotMatch(readFileSync(ordner + modul, 'utf8'),
      /fetch\s*\(|https?:|localStorage|sessionStorage|indexedDB|document\.|supabase|privacybee|PARIS_ORTE|process\.env/i)
  }
})
