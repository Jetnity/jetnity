import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aufenthaltFixture } from './aufenthalt-fixture'
import { abschnittsZeit, aufenthaltTeile, planungsstand, unterkunftNaechte } from './aufenthalt'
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
  assert.equal(a.teile.weiterreisen[0], reise.days[0]!.items[0])
  assert.equal(b.teile.ankommen[0], a.teile.weiterreisen[0])
  assert.equal(b.teile.ankommen[0]!.endsOn, '2026-12-10')
  assert.equal(unterkunftNaechte(b.teile.bleiben[0]!), 3)
  assert.equal(unterkunftNaechte(b.teile.ankommen[0]!), null)
  assert.equal(b.teile.weiterreisen[0]!.id, 'train')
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
  const a = aufenthaltTeile(gelesen, 'stage-a', 'day-1').teile.weiterreisen[0]!
  const b = aufenthaltTeile(gelesen, 'stage-b', 'day-2').teile.ankommen[0]!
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
  assert.equal(aufenthaltTeile(r, 'stage-a', 'day-1').teile.weiterreisen[0]?.id, 'ferry')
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
  assert.equal(aufenthaltTeile(r, 'stage-b', 'day-2').teile.weiterreisen.some(i => i.id === p.id), false)
  assert.equal(aufenthaltTeile(r, 'stage-b', 'day-2').offen.some(i => i.id === p.id), true)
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
