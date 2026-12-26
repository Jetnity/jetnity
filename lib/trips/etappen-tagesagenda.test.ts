import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import EtappenTage from '@/components/trips/reiseplan/EtappenTage'
import { beispielreise } from '@/lib/reiseaenderung/fixtures/reise'
import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import type { TripDay, TripItem } from '@/types/trips'

function tag(index: number, dayDate: string | null, items: TripItem[] = []): TripDay {
  return { id: 'tag-' + index, dayDate, dayIndex: index, stageId: 'etappe', title: null, items }
}

function punkt(id: string, felder: Partial<TripItem> = {}): TripItem {
  return {
    ...beispielreise().days[0].items[0], id, title: id, kind: 'activity', stageId: 'etappe',
    dayId: 'tag-1', startsOn: '2027-01-01', endsOn: null, startsAt: null, endsAt: null,
    routeItinerary: null, ...felder,
  }
}

test('Kalendertage bleiben bei Jahreswechsel, doppeltem Datum und Datumsgrenze stabil', () => {
  const original = [
    tag(5, null), tag(4, '2027-02-29'), tag(3, '2027-01-01'), tag(2, '2027-01-01'), tag(1, '2026-12-31'),
  ]
  const vorher = structuredClone(original)
  const tage = etappenAgenda(original)
  assert.deepEqual(tage.map((t) => t.index), [1, 2, 3, 4, 5])
  assert.equal(tage[0].kalendertag, 31)
  assert.equal(tage[0].wochentag, 'Donnerstag')
  assert.equal(tage[1].kalendertag, 1)
  assert.equal(tage[1].wochentag, 'Freitag')
  assert.ok(tage[3].datumUngueltig)
  assert.equal(tage[4].datumUngueltig, false)
  assert.deepEqual(original, vorher)
})

test('die Vorschau zeigt drei Einträge nach Uhrzeit, danach die ohne; der Rest bleibt gezählt', () => {
  const tage = etappenAgenda([tag(1, '2027-01-01', [
    punkt('Museumsbesuch', { startsAt: '10:30' }), punkt('Einkauf'), punkt('Frühstück', { startsAt: '07:00' }), punkt('Spaziergang', { position: 99 }),
  ])])
  assert.equal(tage[0].anzahl, 4)
  assert.deepEqual(tage[0].vorschau.map((e) => [e.punkt.title, e.label]), [
    ['Frühstück', '07:00'], ['Museumsbesuch', '10:30'], ['Einkauf', 'Ohne Uhrzeit'],
  ])
})

test('Abweichendes Datum, Übernachtfahrt, reine Endzeit und ungültige Werte lassen sich unterscheiden', () => {
  function label(felder: Partial<TripItem>) {
    return etappenAgenda([tag(1, '2027-01-01', [punkt('Punkt', felder)])])[0].vorschau[0].label
  }
  assert.match(label({ startsOn: '2026-12-31', startsAt: '16:00' }), /31.*2026.*16:00/)
  assert.match(label({ startsAt: '23:00', endsOn: '2027-01-02', endsAt: '06:00' }), /23:00.*2.*2027.*06:00/)
  assert.match(label({ startsOn: '2027-01-02', startsAt: '09:00', endsOn: '2027-01-01', endsAt: '17:00' }), /2.*2027.*09:00.*1.*2027.*17:00/)
  assert.equal(label({ startsAt: '23:00', endsAt: '06:00' }), '23:00 · Ende 06:00 (Datum offen)')
  assert.equal(label({ endsAt: '17:00' }), 'Bis 17:00')
  assert.equal(label({ startsAt: '25:17' }), 'Zeit prüfen')
  assert.equal(label({ startsOn: '2027-02-29' }), 'Zeit prüfen')
})

test('Flug über die Datumsgrenze zeigt den gespeicherten lokalen Abflug des ersten Segments', () => {
  const airport = (airportCode: string) => ({ airportCode, countryCode: null, city: null, country: null })
  const flug = punkt('Tokio – Los Angeles', {
    kind: 'flight', startsAt: '12:34', routeItinerary: {
      v: 1, type: 'flight_route_itinerary', legs: [{ segments: [{
        origin: airport('NRT'), destination: airport('LAX'),
        departureDate: '2027-01-02', departureTime: '00:30', arrivalDate: '2027-01-01', arrivalTime: '18:30',
      }] }],
    },
  })
  assert.match(etappenAgenda([tag(1, '2027-01-01', [flug])])[0].vorschau[0].label, /2.*2027.*00:30/)
})

test('die Agenda hat auch bei langen Aufenthalten für jeden Tag einen echten Button; ohne Tage führt sie zum Verteilen', () => {
  const render = (days: TripDay[], konflikte = new Map()) => renderToStaticMarkup(createElement(EtappenTage, { days, konflikte, onDay: () => {}, onVerteilen: () => {} }))
  const lang = render(Array.from({ length: 12 }, (_, i) => tag(i + 1, null)))
  assert.match(lang, /<details/)
  assert.match(lang, /5 weitere Tage/)
  assert.equal((lang.match(/data-aufenthalt-tag="/g) ?? []).length, 12)
  assert.match(render([]), /noch keine Reisetage zugeteilt/)
  assert.match(render([]), /<button[^>]*>Tage verteilen<\/button>/)
})

test('ein Tag mit einer Überschneidung ist schon in der Agenda erkennbar', () => {
  const tage = [tag(1, '2027-01-01', [punkt('Museum', { startsAt: '10:00', endsAt: '12:00' })]), tag(2, '2027-01-02', [punkt('Markt')])]
  const html = renderToStaticMarkup(createElement(EtappenTage, { days: tage, onDay: () => {},
    konflikte: new Map([['Museum', [{ andereId: 'x', titel: 'Führung', sicher: true, minuten: 30 }]]]) }))
  assert.equal(html.split('Zeiten überschneiden sich').length - 1, 1)
  assert.ok(html.indexOf('Zeiten überschneiden sich') < html.indexOf('data-aufenthalt-tag="tag-2"'))
})
