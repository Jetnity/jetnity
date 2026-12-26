import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { beispielreise } from '@/lib/reiseaenderung/fixtures/reise'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import {
  alleEintragIds,
  aufenthaltText,
  eintragArt,
  eintragFakten,
  eintragZeile,
  neuerEintrag,
  planStrecken,
  streckeVorgabe,
  streckenTitel,
  streckenUmAufenthalt,
  tageNachAufenthalt,
  tagText,
  ueberschneidungText,
  ueberschneidungenJeEintrag,
  verschiebeAenderung,
} from '@/lib/trips/reiseplan'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { tripZeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import { routeModell } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import type { Trip, TripItem } from '@/types/trips'

const mitStart = (reise: Trip): Trip => ({ ...reise, origin: 'Rom', originPlaceId: null })
const punkte = (reise: Trip) => [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
const punkt = (reise: Trip, id: string): TripItem => punkte(reise).find((eintrag) => eintrag.id === id)!

describe('Strecken zwischen den Aufenthalten', () => {
  test('eine eigene Verbindung nennt ihr Verkehrsmittel, eine Lücke bleibt offen', () => {
    const strecken = planStrecken(mitStart(aufenthaltFixture()))
    assert.deepEqual(strecken.map((strecke) => [strecke.art, streckenTitel(strecke), strecke.stand, strecke.eintrag?.id ?? null]), [
      ['outbound', 'Hinreise nach Ancona', 'offen', null],
      ['connection', 'Fähre nach Split', 'eingetragen', 'ferry'],
      ['connection', 'Bahn nach Zagreb', 'eingetragen', 'train'],
      ['return', 'Rückreise nach Rom', 'offen', null],
    ])
  })

  test('ein Flug ohne Route steht an seinem Datum, ohne eine belegte Strecke zu behaupten', () => {
    const reise = mitStart(aufenthaltFixture())
    reise.days[0]!.items = [n12Punkt({ id: 'hinflug', kind: 'flight', title: 'Hinflug', dayId: 'day-1', stageId: 'stage-a', startsOn: '2026-12-09' })]
    reise.days[4]!.items = []
    const [hin, weiter] = planStrecken(reise)
    assert.equal(hin!.eintrag?.id, 'hinflug')
    assert.equal(hin!.belegt, false)
    assert.equal(streckenTitel(hin!), 'Hinreise nach Ancona', 'kein geratenes Verkehrsmittel')
    assert.equal(weiter!.stand, 'offen')
  })

  test('eine Verbindung ohne Start und Ziel macht nur Strecken um ihr Datum unklar', () => {
    const reise = mitStart(aufenthaltFixture())
    reise.days[0]!.items = [n12Punkt({ id: 'fahrt', kind: 'transfer', title: 'Fahrt', dayId: 'day-1', stageId: 'stage-a', startsOn: '2026-12-09' })]
    reise.days[4]!.items = []
    const strecken = planStrecken(reise)
    assert.deepEqual(strecken.map((strecke) => [strecke.stand, strecke.kandidaten.map((eintrag) => eintrag.id)]), [
      ['unklar', ['fahrt']], ['unklar', ['fahrt']], ['offen', []], ['offen', []],
    ])
    reise.days[0]!.items[0]!.startsOn = null
    assert.deepEqual(planStrecken(reise).map((strecke) => strecke.stand), ['unklar', 'unklar', 'unklar', 'unklar'], 'ohne Datum bleibt jede Strecke offen für diesen Eintrag')
  })

  test('zwei Flüge am selben Tag werden keiner Strecke zugeschrieben', () => {
    const reise = mitStart(aufenthaltFixture())
    reise.days[4]!.items = []
    reise.days[0]!.items = ['a', 'b'].map((id) => n12Punkt({ id, kind: 'flight', title: `Flug ${id}`, dayId: 'day-1', stageId: 'stage-a', startsOn: '2026-12-09' }))
    const [hin] = planStrecken(reise)
    assert.equal(hin!.stand, 'unklar')
    assert.equal(hin!.eintrag, null)
    assert.deepEqual(hin!.kandidaten.map((eintrag) => eintrag.id), ['a', 'b'])
  })

  test('die Vorbelegung nennt nur Bekanntes: Tag, Start und Ziel', () => {
    const reise = mitStart(aufenthaltFixture())
    reise.days[4]!.items = []
    const strecken = planStrecken(reise)
    assert.deepEqual(streckeVorgabe(reise, strecken[2]!), {
      kind: 'transfer', tagId: 'day-5', titel: 'Split → Zagreb',
      von: { name: 'Split', placeId: null }, nach: { name: 'Zagreb', placeId: null },
    })
    assert.equal(streckeVorgabe(reise, strecken[0]!)?.kind, 'flight')
    assert.equal(streckeVorgabe({ ...reise, days: [] }, strecken[2]!), null, 'ohne Reisetag kein Eintrag')
    assert.equal(streckeVorgabe(reise, { ...strecken[2]!, datum: null }, 'day-2')?.tagId, 'day-2')
  })

  test('der Aufenthalt kennt seine Anreise und seine Weiterreise, auch beim zweiten Besuch', () => {
    const reise = mitStart(aufenthaltFixture())
    const strecken = planStrecken(reise)
    const route = routeModell(reise).zeilen
    const split = streckenUmAufenthalt(route, strecken, 'stage-b', 'day-3')
    assert.equal(split.hin?.eintrag?.id, 'ferry')
    assert.equal(split.weiter?.eintrag?.id, 'train')
    assert.equal(streckenUmAufenthalt(route, strecken, 'stage-a', 'day-1').hin?.art, 'outbound')
    assert.equal(streckenUmAufenthalt(route, strecken, 'stage-c', 'day-6').weiter?.art, 'return')
    assert.deepEqual(streckenUmAufenthalt(route, strecken, 'stage-c', 'day-1'), { hin: null, weiter: null }, 'der Tag gehört nicht zu diesem Aufenthalt')
  })
})

describe('Zeilen und Angaben eines Eintrags', () => {
  test('Zeitraum und Nächte eines Aufenthalts, ohne Datum keine erfundene Dauer', () => {
    const reise = aufenthaltFixture()
    assert.equal(aufenthaltText(reise.stages[1], reise.days.slice(1, 5)), '10. – 13. Dez. · 3 Nächte')
    assert.equal(aufenthaltText(reise.stages[1], reise.days.slice(1, 3), true), '10. – 11. Dez. · 2 Tage', 'beim zweiten Besuch zählen nur dessen Tage')
    assert.equal(aufenthaltText({ ...reise.stages[1]!, arrivalDate: null, departureDate: null }, []), 'Dauer noch offen')
  })

  test('die Zeile nennt Verkehrsmittel, Strecke und Ankunft am nächsten Tag', () => {
    const reise = aufenthaltFixture()
    assert.equal(eintragZeile(punkt(reise, 'ferry'), '2026-12-09'), 'Fähre · Ancona → Split · Ankunft 10. Dez., 07:00')
    assert.equal(eintragZeile(punkt(reise, 'stay'), '2026-12-10'), 'Unterkunft · 10. – 13. Dez. · 3 Nächte')
    assert.equal(eintragZeile(punkt(reise, 'stay'), '2026-12-10', false), '10. – 13. Dez. · 3 Nächte')
    assert.equal(eintragArt({ kind: 'transfer', mobilityMode: null }), 'Verbindung')
  })

  test('ein Termin ausserhalb des angezeigten Tages steht mit seinem Datum da', () => {
    const eintrag = n12Punkt({ id: 'x', kind: 'activity', title: 'Museum', startsOn: '2026-12-12', startsAt: '10:00', endsAt: '11:30' })
    assert.equal(eintragZeile(eintrag, '2026-12-10'), 'Aktivität · bis 11:30 · gespeichert für 12. Dez.')
    assert.equal(eintragZeile(eintrag, '2026-12-12'), 'Aktivität · bis 11:30')
  })

  test('das Detail zeigt nur gespeicherte Angaben und den Tag nur, wenn er sonst fehlt', () => {
    const reise = aufenthaltFixture()
    assert.deepEqual(eintragFakten(punkt(reise, 'stay'), reise.days[1]!), [
      { name: 'Check-in', wert: 'Do, 10. Dez. 2026' }, { name: 'Check-out', wert: 'So, 13. Dez. 2026' }, { name: 'Dauer', wert: '3 Nächte' },
    ])
    assert.deepEqual(eintragFakten(punkt(reise, 'ferry'), null).map((fakt) => fakt.name), ['Strecke', 'Abfahrt', 'Ankunft', 'Verbindung', 'Umstiege', 'Tag im Plan'])
    assert.deepEqual(eintragFakten(punkt(reise, 'stay'), reise.days[3]!).at(-1), { name: 'Tag im Plan', wert: 'Tag 4 · Sa, 12. Dez.' })
    const flug = eintragFakten(punkte(aufenthaltFlugFixture())[0]!, aufenthaltFlugFixture().days[0]!)
    assert.deepEqual(flug, [{ name: 'Abflug', wert: 'Mi, 9. Dez. 2026, 18:00' }, { name: 'Ankunft', wert: 'Mo, 14. Dez. 2026, 07:00' }])
  })

  test('Reisetage für die Auswahl sind nach Aufenthalt gebündelt', () => {
    const reise = aufenthaltFixture()
    assert.deepEqual(tageNachAufenthalt(reise).map((gruppe) => [gruppe.name, gruppe.tage.map((tag) => tag.id)]), [
      ['Ancona', ['day-1']], ['Split', ['day-2', 'day-3', 'day-4', 'day-5']], ['Zagreb', ['day-6']],
    ])
    assert.equal(tagText({ dayIndex: 3, dayDate: null }), 'Tag 3')
    const doppelt = { ...reise, days: reise.days.map((tag) => ({ ...tag, dayIndex: 1 })) }
    assert.equal(tageNachAufenthalt(doppelt)[0]!.tage.length, 6, 'eine unklare Reihenfolge verschluckt keinen Tag')
  })
})

describe('Überschneidungen am Eintrag', () => {
  const aktivitaet = (id: string, startsAt: string | null, endsAt: string | null, felder: Partial<TripItem> = {}) =>
    n12Punkt({ id, kind: 'activity', title: `Aktivität ${id}`, dayId: 'day-2', stageId: 'stage-b', startsOn: '2026-12-10', startsAt, endsAt, ...felder })
  const pruefen = (items: TripItem[]) => {
    const reise = aufenthaltFixture()
    reise.days[1]!.items = items
    return ueberschneidungenJeEintrag(tripZeitpruefung(reise), punkte(reise), reise.days)
  }

  test('zwei Aktivitäten am selben Ort und Tag: beide nennen die andere und die Minuten', () => {
    const konflikte = pruefen([aktivitaet('a', '10:00', '12:00'), aktivitaet('b', '11:15', '13:00')])
    assert.deepEqual(konflikte.get('a'), [{ andereId: 'b', titel: 'Aktivität b', sicher: true, minuten: 45 }])
    assert.deepEqual(konflikte.get('b')?.map((eintrag) => eintrag.andereId), ['a'])
    assert.equal(ueberschneidungText(konflikte.get('a')![0]!), 'Überschneidet sich um 45 Min. mit «Aktivität b»')
  })

  test('kein Hinweis ohne Ende, bei Anschluss, an einem anderen Ort oder an einem anderen Datum', () => {
    assert.equal(pruefen([aktivitaet('a', '10:00', null), aktivitaet('b', '10:30', '11:00')]).size, 0)
    assert.equal(pruefen([aktivitaet('a', '10:00', '11:00'), aktivitaet('b', '11:00', '12:00')]).size, 0)
    assert.equal(pruefen([aktivitaet('a', '10:00', '12:00'), aktivitaet('b', '11:00', '12:00', { stageId: 'stage-c' })]).size, 0)
    assert.equal(pruefen([aktivitaet('a', '10:00', '12:00'), aktivitaet('b', '11:00', '12:00', { startsOn: '2026-12-11' })]).size, 0)
  })

  test('Verbindungen folgen weiter der Zeitprüfung: nur derselbe belegte Zeitbezug zählt', () => {
    const fahrt = (id: string, flughafen: string) => aktivitaet(id, '10:00', '11:00', { kind: 'transfer', mobilityEvidence: 'user', originPlaceId: flughafen, destinationPlaceId: flughafen, endsOn: '2026-12-10' })
    assert.equal(pruefen([fahrt('a', 'airport:ZRH'), fahrt('b', 'airport:NRT')]).size, 0)
    const konflikte = pruefen([fahrt('a', 'airport:ZRH'), fahrt('b', 'airport:ZRH')])
    assert.deepEqual(konflikte.get('a'), [{ andereId: 'b', titel: 'Aktivität b', sicher: false, minuten: null }])
    assert.equal(ueberschneidungText(konflikte.get('a')![0]!), 'Könnte sich mit «Aktivität b» überschneiden')
    assert.equal(pruefen([fahrt('a', 'airport:ZRH'), { ...fahrt('b', 'airport:ZRH'), kind: 'stay' }]).size, 0, 'eine Unterkunft belegt keinen Tagesablauf')
  })
})

describe('Verschieben auf einen anderen Tag', () => {
  test('ein eigener Eintrag nimmt Datum und Dauer mit, der Rest bleibt unverändert', () => {
    const reise = aufenthaltFixture()
    const bahn = punkt(reise, 'train')
    const nachher = punktAendern(reise, bahn, verschiebeAenderung(bahn, reise.days[4]!, reise.days[2]!))
    const verschoben = punkt(nachher, 'train')
    assert.equal(verschoben.dayId, 'day-3')
    assert.deepEqual([verschoben.startsOn, verschoben.startsAt, verschoben.endsOn, verschoben.endsAt], ['2026-12-11', '09:00', '2026-12-11', '15:00'])
    assert.deepEqual({ ...verschoben, dayId: bahn.dayId, startsOn: bahn.startsOn, endsOn: bahn.endsOn }, bahn)
    const hotel = punkt(reise, 'stay')
    const spaeter = punkt(punktAendern(reise, hotel, verschiebeAenderung(hotel, reise.days[1]!, reise.days[2]!)), 'stay')
    assert.deepEqual([spaeter.startsOn, spaeter.endsOn], ['2026-12-11', '2026-12-14'], 'drei Nächte bleiben drei Nächte')
  })

  test('gebuchte Einträge, Flüge, Anbieterangaben und abweichende Termine wechseln nur den Platz im Plan', () => {
    const reise = aufenthaltFixture()
    const [von, nach] = [reise.days[4]!, reise.days[2]!]
    const bahn = punkt(reise, 'train')
    for (const felder of [{ bookingStatus: 'booked' as const, bookingSource: 'user' as const }, { provider: 'test' }, { bookingUrl: 'https://example.test' }, { kind: 'flight' as const }, { startsOn: '2026-12-12' }, { startsOn: null }]) {
      assert.deepEqual(verschiebeAenderung({ ...bahn, ...felder }, von, nach), { art: 'platzierung', dayId: 'day-3' }, JSON.stringify(felder))
    }
    assert.deepEqual(verschiebeAenderung(bahn, null, nach), { art: 'platzierung', dayId: 'day-3' }, 'aus «Noch nicht eingeplant»')
    assert.deepEqual(verschiebeAenderung({ ...bahn, startsAt: null, endsAt: '15:00' }, von, nach), { art: 'platzierung', dayId: 'day-3' }, 'alte unvollständige Zeiten bleiben unangetastet')
  })
})

test('der neue Eintrag ist nur dann eindeutig, wenn genau einer dazugekommen ist', () => {
  const reise = beispielreise()
  const bekannt = alleEintragIds(reise)
  const mit = (...ids: string[]): Trip => ({ ...reise, ohneTag: [...reise.ohneTag, ...ids.map((id) => ({ ...punkte(reise)[0]!, id }))] })
  assert.equal(neuerEintrag(reise, bekannt), null)
  assert.equal(neuerEintrag(mit('neu'), bekannt)?.id, 'neu')
  assert.equal(neuerEintrag(mit('neu', 'fremd'), bekannt), null)
})
