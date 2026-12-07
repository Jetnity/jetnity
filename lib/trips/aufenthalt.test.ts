import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aufenthaltFixture, aufenthaltFlugFixture } from './aufenthalt-fixture'
import { abschnittsZeit, aufenthaltTeile, planungsstand, unterkunftNaechte, type AufenthaltEintrag } from './aufenthalt'
import { reisedatenFuer, reisedatenLesen, manuelleReisedatenSchema } from './manuelle-reisedaten'
import { punktAendern, manuellerInhaltSchema } from './trip-plan-integrated/manual'
import { inventar } from './trip-plan-integrated/day'
import { kostenbild } from './kostenbild'
import { reiseLesen } from './schema'
import { n12Punkt } from './n12-chronology-1/fixture'
import { chronologischeLaeufe } from './n12-chronology-1/laeufe'
import { mobilitaetsAbdeckung } from '@/lib/mobility/kanten'

test('Nachtfähre: beide Aufenthalte öffnen dasselbe Original, Ankunft am Folgetag; Unterkunft drei Nächte', () => {
  const reise = aufenthaltFixture()
  const a = aufenthaltTeile(reise, 'stage-a', 'day-1'); const b = aufenthaltTeile(reise, 'stage-b', 'day-2')
  assert.equal(a.teile.weiterreisen[0]?.item, reise.days[0]!.items[0])
  assert.equal(b.teile.ankommen[0]?.item, a.teile.weiterreisen[0]?.item)
  assert.equal(b.teile.ankommen[0]!.item.endsOn, '2026-12-10')
  assert.equal(unterkunftNaechte(b.teile.bleiben[0]!.item), 3)
  assert.equal(unterkunftNaechte(b.teile.ankommen[0]!.item), null)
  assert.equal(b.teile.weiterreisen[0]!.item.id, 'train')
  assert.equal(chronologischeLaeufe(reise).hinweise.some(h => h.itemId === 'ferry' && h.sichtbarAufTagId === 'day-2'), true)
  assert.deepEqual(kostenbild(reise).summen.map(s => [s.waehrung, s.gesamt]), [['CHF', 300], ['EUR', 75]])
  assert.equal(kostenbild(reise).posten.length, 3)
})

test('Änderung, Reload, Gemerkt → eingeplant: gleiche ID, beide Ansichten aktualisiert, einmalige Beträge', () => {
  const reise = aufenthaltFixture(); const ferry = reise.days[0]!.items[0]!
  const nach = punktAendern(reise, ferry, { art: 'inhalt', dayId: ferry.dayId, inhalt: {
    kind: ferry.kind, title: 'TEST geänderte Fähre', note: null, startsOn: ferry.startsOn, startsAt: '21:00', endsOn: ferry.endsOn, endsAt: ferry.endsAt,
    reisedaten: { ...reisedatenLesen(ferry), priceAmount: 80 },
  } })
  const gelesen = reiseLesen(JSON.parse(JSON.stringify(nach)))
  assert.ok(gelesen)
  const a = aufenthaltTeile(gelesen, 'stage-a', 'day-1').teile.weiterreisen[0]!.item
  const b = aufenthaltTeile(gelesen, 'stage-b', 'day-2').teile.ankommen[0]!.item
  assert.equal(a, b); assert.equal(a.id, ferry.id); assert.equal(a.priceAmount, 80)
  assert.equal(inventar(gelesen).items.filter(i => i.id === ferry.id).length, 1)
  const gemerkt = punktAendern(gelesen, a, { art: 'platzierung', dayId: null })
  assert.equal(planungsstand(gemerkt.ohneTag[0]!, gemerkt), 'Gemerkt · noch nicht eingeplant')
  const geplant = punktAendern(gemerkt, gemerkt.ohneTag[0]!, { art: 'platzierung', dayId: 'day-1' })
  assert.equal(planungsstand(geplant.days[0]!.items[0]!, geplant), 'Eingeplant · nicht gebucht')
  assert.equal(kostenbild(geplant).posten.filter(p => p.id === ferry.id).length, 1)
})

test('Wiederholte Orte brauchen eindeutigen Aufenthalt; unbekannte Daten, widersprüchliche IDs und Titel sind kein Nachweis', () => {
  const r = aufenthaltFixture(); const ferry = r.days[0]!.items[0]!
  r.stages[2] = { ...r.stages[2]!, name: 'Ancona' }
  assert.equal(aufenthaltTeile(r, 'stage-c', 'day-6').teile.weiterreisen.length, 0)
  ferry.startsOn = null
  assert.equal(aufenthaltTeile(r, 'stage-a', 'day-1').teile.weiterreisen.length, 0)
  ferry.startsOn = '2026-12-09'; ferry.originName = null; ferry.title = 'Ancona → Split'
  assert.equal(aufenthaltTeile(r, 'stage-a', 'day-1').teile.weiterreisen.length, 0)
  ferry.originName = 'Ancona'; ferry.originPlaceId = 'geonames:1'; r.stages[0]!.placeId = 'geonames:2'
  assert.equal(aufenthaltTeile(r, 'stage-a', 'day-1').teile.weiterreisen.length, 0)
})

test('Derselbe Etappenort an getrennten Tagen wird nicht zu einem Aufenthalt zusammengezogen', () => {
  const r = aufenthaltFixture(); r.days[5]!.stageId = 'stage-a'; r.stages.pop()
  assert.equal(aufenthaltTeile(r, 'stage-a', 'day-1').teile.weiterreisen[0]?.item.id, 'ferry')
  assert.equal(aufenthaltTeile(r, 'stage-a', 'day-6').teile.weiterreisen.length, 0)
  assert.equal(aufenthaltTeile(r, 'stage-a').mehrdeutig, true)
})

test('Identische Wiederholungen zählen einmal; widersprüchliche Kopien bleiben offen', () => {
  const r = aufenthaltFixture(); const ferry = r.days[0]!.items[0]!
  r.days[0]!.items.push(ferry)
  assert.equal(aufenthaltTeile(r, 'stage-a', 'day-1').teile.weiterreisen.length, 1)
  r.days[0]!.items.push({ ...ferry, priceAmount: 999 })
  const a = aufenthaltTeile(r, 'stage-a', 'day-1')
  assert.equal(a.teile.weiterreisen.length, 0); assert.equal(a.mehrdeutig, true)
})

test('Mietwagenstationen werden keine Reiseabschnitte; geschützte Buchungen und Anbieter bleiben erhalten', () => {
  const r = aufenthaltFixture(); const p = n12Punkt({ id: 'rental', kind: 'rental_car', title: 'TEST Mietwagen', stageId: 'stage-b', dayId: 'day-2', originName: 'Split', destinationName: 'Zagreb', rentalEvidence: 'user', startsOn: '2026-12-10', endsOn: '2026-12-13' })
  r.days[1]!.items.push(p)
  assert.equal(aufenthaltTeile(r, 'stage-b', 'day-2').teile.weiterreisen.some(i => i.item.id === p.id), false)
  assert.equal(aufenthaltTeile(r, 'stage-b', 'day-2').offen.some(i => i.item.id === p.id), true)
  const original = r.days[0]!.items[0]!
  for (const extra of [{ bookingStatus: 'booked' as const, bookingSource: 'user' as const }, { provider: 'example' }, { externalRef: 'example' }, { bookingUrl: 'https://example.test' }]) {
    const punkt = { ...original, ...extra }; r.days[0]!.items = [punkt]
    assert.throws(() => punktAendern(r, punkt, { art: 'inhalt', dayId: punkt.dayId, inhalt: { kind: punkt.kind, title: 'Änderung', note: null, startsAt: null } }))
  }
  assert.match(planungsstand({ ...p, bookingStatus: 'booked', bookingSource: 'user' }, r), /extern nicht bestätigt/)
})

test('Zeit-, Geld- und Feldgrenzen: unbekannt ist nicht Null, keine fremden Fakten oder heimlichen Speicherfelder', () => {
  const r = aufenthaltFixture()
  r.days[2]!.items = [n12Punkt({ id: 'missing', kind: 'activity', title: 'Preis offen', dayId: 'day-3' })]
  const kosten = kostenbild(r)
  assert.equal(kosten.ohnePreis.length, 1); assert.equal(kosten.posten.find(p => p.id === 'train')!.betrag, 0)
  for (const x of [{ priceAmount: 1, priceCurrency: null }, { priceAmount: -1 }, { priceAmount: 1.001 }, { connectionRef: 'x'.repeat(41) }, { originName: 'x'.repeat(121) }, { timezone: 'Europe/Zurich' }, { provider: 'fake' }]) {
    assert.equal(manuelleReisedatenSchema.safeParse({ ...reisedatenLesen(), ...x }).success, false)
  }
  assert.throws(() => reisedatenFuer('stay', { ...reisedatenLesen(), mobilityMode: 'rail' }))
  assert.equal(manuellerInhaltSchema.safeParse({ kind: 'stay', title: 'Hotel', note: null, startsOn: '2026-12-10', startsAt: null, endsOn: '2026-12-10' }).success, false)
  for (const date of ['2026-10-25', '2026-03-29']) {
    r.days[0]!.items[0] = { ...r.days[0]!.items[0]!, startsOn: date, endsOn: date, startsAt: '01:30', endsAt: '03:30' }
    assert.ok(mobilitaetsAbdeckung(r, r.ohneTag).kanten.every(k => k.durationMinutes === null))
  }
})


test('Datumsgrenze: Flugankunft bleibt aus der vollständigen Route sichtbar, auch ohne Legacy-Enddatum', () => {
  const punkt = n12Punkt({ id: 'date-line-flight', title: 'TEST Datumsgrenze', kind: 'flight', startsOn: '2026-12-10', startsAt: '08:00', endsOn: null, endsAt: null,
    routeItinerary: { v: 1, type: 'flight_route_itinerary', legs: [{ segments: [{
      origin: { airportCode: 'AKL', city: 'Auckland', country: null, countryCode: 'NZ' },
      destination: { airportCode: 'HNL', city: 'Honolulu', country: null, countryCode: 'US' },
      departureDate: '2026-12-10', departureTime: '08:00', arrivalDate: '2026-12-09', arrivalTime: '20:00',
    }] }] },
  })
  assert.deepEqual(abschnittsZeit(punkt, false), { datum: '2026-12-10', uhrzeit: '08:00' })
  assert.deepEqual(abschnittsZeit(punkt, true), { datum: '2026-12-09', uhrzeit: '20:00' })
  punkt.routeItinerary!.legs[0]!.segments[0]!.arrivalTime = null
  assert.equal(abschnittsZeit(punkt, true).uhrzeit, null)
})

test('Zulässige Tagesverschiebung über eine Aufenthaltsgrenze bleibt sichtbar, ohne den gespeicherten Ort umzuschreiben', () => {
  for (const kind of ['stay', 'activity', 'note'] as const) {
    const r = reiseLesen(JSON.parse(JSON.stringify(aufenthaltFixture())))!
    const original = { ...r.days[1]!.items[0]!, kind }
    r.days[1]!.items = [original]
    const vorher = JSON.stringify(r)
    const gespeichert = punktAendern(r, original, { art: 'platzierung', dayId: 'day-6' })
    const gelesen = reiseLesen(JSON.parse(JSON.stringify(gespeichert)))!
    assert.ok(gelesen)
    const punkt = gelesen.days[5]!.items.find(i => i.id === original.id)!
    assert.deepEqual(punkt, { ...original, dayId: 'day-6' })
    assert.equal(JSON.stringify(r), vorher, 'Die Anzeige und Änderung mutieren den Ausgang nicht')
    for (const [stage, day] of [['stage-b', 'day-2'], ['stage-c', 'day-6']]) {
      const sicht = aufenthaltTeile(gelesen, stage!, day)
      assert.equal(sicht.teile.bleiben.length, 0)
      assert.equal(sicht.teile.unternehmen.length, 0)
      const offen: AufenthaltEintrag | undefined = sicht.offen.find(e => e.item.id === punkt.id)
      assert.equal(offen?.item, punkt)
      assert.match(offen!.hinweis!, /Gespeicherter Ort: Split/)
      assert.match(offen!.hinweis!, /eingeplante Tag gehört zu Zagreb/)
    }
    assert.equal(inventar(gelesen).items.filter(i => i.id === punkt.id).length, 1)
    assert.deepEqual(kostenbild(gelesen).summen, kostenbild(r).summen)
    const zurueck = punktAendern(gelesen, punkt, { art: 'platzierung', dayId: 'day-2' })
    const teil = kind === 'stay' ? 'bleiben' : 'unternehmen'
    assert.equal(aufenthaltTeile(zurueck, 'stage-b', 'day-2').teile[teil][0]?.item.id, punkt.id)
  }
})

test('Angezeigte Ortszeit sortiert vor Position und ID; Ankommen nutzt Ankunft statt Abfahrt', () => {
  const r = aufenthaltFixture()
  r.days[1]!.items = ['stay', 'activity'].flatMap(kind => [
    n12Punkt({ id: `${kind}-a`, kind: kind as 'stay' | 'activity', title: '18 Uhr', stageId: 'stage-b', dayId: 'day-2', startsOn: '2026-12-10', startsAt: '18:00', position: 1 }),
    n12Punkt({ id: `${kind}-z`, kind: kind as 'stay' | 'activity', title: '09 Uhr', stageId: 'stage-b', dayId: 'day-2', startsOn: '2026-12-10', startsAt: '09:00', position: 99 }),
  ])
  r.days[0]!.items = [
    { ...r.days[0]!.items[0]!, id: 'a', startsAt: '09:00', endsAt: '18:00', position: 1 },
    { ...r.days[0]!.items[0]!, id: 'z', startsAt: '18:00', endsAt: '09:00', position: 99 },
  ]
  const b = aufenthaltTeile(r, 'stage-b', 'day-2')
  for (const teil of ['ankommen', 'bleiben', 'unternehmen'] as const) {
    assert.deepEqual(b.teile[teil].map(e => e.zeit.uhrzeit), ['09:00', '18:00'])
  }
  assert.deepEqual(b.teile.ankommen.map(e => e.item.id), ['z', 'a'])
  assert.deepEqual(aufenthaltTeile(r, 'stage-a', 'day-1').teile.weiterreisen.map(e => e.item.id), ['a', 'z'])
  // Exact date/time ties retain stable position and then ID order; unknown time stays unknown.
  r.days[0]!.items = []
  r.days[1]!.items = [
    n12Punkt({ id: 'c', kind: 'activity', title: 'offen', stageId: 'stage-b', dayId: 'day-2', startsOn: '2026-12-10', position: 0 }),
    ...['b', 'a', 'z'].map(id => n12Punkt({ id, kind: 'activity', title: id, stageId: 'stage-b', dayId: 'day-2', startsOn: '2026-12-10', startsAt: '09:00', position: id === 'z' ? 1 : 2 })),
  ]
  assert.deepEqual(aufenthaltTeile(r, 'stage-b', 'day-2').teile.unternehmen.map(e => e.item.id), ['z', 'a', 'b', 'c'])
})

for (const umgekehrt of [false, true]) test(`Hin- und Rückflug mit Umstieg (${umgekehrt ? 'umgekehrt gespeichert' : 'geordnet'}): belegte Endpunkte und Ortszeiten, ein Original, einmalige Kosten`, () => {
  const r = reiseLesen(JSON.parse(JSON.stringify(aufenthaltFlugFixture())))!
  assert.ok(r)
  if (umgekehrt) for (const leg of r.days[0]!.items[0]!.routeItinerary!.legs) leg.segments.reverse()
  const vorher = JSON.stringify(r)
  const original = r.days[0]!.items[0]!
  const b = aufenthaltTeile(r, 'stage-b', 'day-2')
  const ab = aufenthaltTeile(r, 'stage-a', 'day-1')
  const zurueck = aufenthaltTeile(r, 'stage-a', 'day-6')
  assert.equal(b.teile.ankommen.length, 1); assert.equal(b.teile.weiterreisen.length, 1)
  assert.equal(b.teile.ankommen[0]!.item, original); assert.equal(b.teile.weiterreisen[0]!.item, original)
  assert.equal(ab.teile.weiterreisen[0]!.item, original); assert.equal(zurueck.teile.ankommen[0]!.item, original)
  assert.equal(ab.teile.ankommen.length, 0); assert.equal(zurueck.teile.weiterreisen.length, 0)
  assert.equal(b.teile.ankommen[0]!.flugteil, 0); assert.equal(b.teile.weiterreisen[0]!.flugteil, 1)
  assert.deepEqual(b.teile.ankommen[0]!.zeit, { datum: '2026-12-10', uhrzeit: '13:30' })
  assert.deepEqual(b.teile.weiterreisen[0]!.zeit, { datum: '2026-12-13', uhrzeit: '19:00' })
  assert.match(b.teile.ankommen[0]!.verbindung!, /Zürich → Bangkok/)
  assert.match(b.teile.weiterreisen[0]!.verbindung!, /Bangkok → Zürich/)
  const transit = aufenthaltTeile(r, 'stage-c')
  assert.equal(transit.teile.ankommen.length, 0); assert.equal(transit.teile.weiterreisen.length, 0)
  assert.equal(kostenbild(r).posten.length, 1); assert.equal(kostenbild(r).summen[0]?.gesamt, 600)
  assert.equal(JSON.stringify(r), vorher)
  // Deliberately conflicting legacy summaries must not drive displayed time or order.
  original.endsOn = '2099-01-01'; original.endsAt = '23:59'
  r.days[1]!.items = [n12Punkt({ id: 'early-arrival', title: 'Früh ankommen', kind: 'transfer', stageId: 'stage-b', dayId: 'day-2',
    startsOn: '2026-12-09', startsAt: '23:00', endsOn: '2026-12-10', endsAt: '09:00', originName: 'Zürich', destinationName: 'Bangkok', mobilityEvidence: 'user' })]
  assert.deepEqual(aufenthaltTeile(r, 'stage-b', 'day-2').teile.ankommen.map(e => e.zeit), [
    { datum: '2026-12-10', uhrzeit: '09:00' }, { datum: '2026-12-10', uhrzeit: '13:30' },
  ])
})

test('Nicht eindeutig belegbare Segmentfolge bleibt mit Hinweis offen, ohne erfundene Endpunkte oder Ortszeiten', () => {
  const r = aufenthaltFlugFixture()
  const original = r.days[0]!.items[0]!
  const leg = original.routeItinerary!.legs[0]!
  // A disconnected leg cannot establish which segment is the first or last.
  leg.segments[1]!.origin = { ...leg.segments[0]!.origin }
  const vorher = JSON.stringify(r)
  const ab = aufenthaltTeile(r, 'stage-a', 'day-1')
  assert.equal(ab.teile.weiterreisen.length, 0)
  assert.equal(ab.offen.length, 1)
  assert.equal(ab.offen[0]!.item, original)
  assert.equal(ab.offen[0]!.flugteil, 0)
  assert.match(ab.offen[0]!.hinweis!, /Reihenfolge.*Flugteil 1.*nicht eindeutig/)
  assert.deepEqual(ab.offen[0]!.zeit, { datum: null, uhrzeit: null })
  for (const ankunft of [false, true]) assert.deepEqual(abschnittsZeit(original, ankunft, 0), { datum: null, uhrzeit: null })
  const b = aufenthaltTeile(r, 'stage-b', 'day-2')
  assert.equal(b.teile.ankommen.length, 0)
  assert.equal(b.teile.weiterreisen[0]?.flugteil, 1, 'The independently proven return leg remains usable')
  const transit = aufenthaltTeile(r, 'stage-c')
  assert.equal(transit.teile.ankommen.length, 0); assert.equal(transit.teile.weiterreisen.length, 0)
  assert.equal(kostenbild(r).posten.length, 1); assert.equal(kostenbild(r).summen[0]?.gesamt, 600)
  assert.equal(JSON.stringify(r), vorher)
})
