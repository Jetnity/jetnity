import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Hotelsuche from '@/components/trips/organisieren/Hotelsuche'
import { beispielreise } from '@/lib/reiseaenderung/fixtures/reise'
import { offenInReise } from '@/lib/trips/organisieren/offen'
import type { Trip, TripStage } from '@/types/trips'

function etappe(teil: Partial<TripStage> & Pick<TripStage, 'id' | 'position'>): TripStage {
  return {
    name: 'Bangkok',
    countryCode: 'TH',
    placeId: 'geonames:1609350',
    latitude: 13.75,
    longitude: 100.52,
    arrivalDate: null,
    departureDate: null,
    ...teil,
  }
}

function suche(reise: Trip, startId?: string): string {
  return renderToStaticMarkup(createElement(Hotelsuche, { reise, offen: offenInReise(reise, reise.ohneTag, '2027-02-01'), startId }))
}

test('die Hotelsuche schlägt die Reisegrösse vor und trennt zwei Bangkok-Etappen', () => {
  const basis = beispielreise()
  const erste = etappe({ id: 'bkk-1', position: 1, arrivalDate: '2027-03-01', departureDate: '2027-03-06' })
  const zweite = etappe({ id: 'bkk-2', position: 2 })
  const html = suche({
    ...basis,
    title: 'Thailand',
    travellers: 4,
    startDate: '2027-03-01',
    endDate: '2027-03-20',
    stages: [erste, zweite],
    days: [],
    ohneTag: [],
    party: undefined,
  }, 'bkk-1')
  assert.match(html, /4 Erwachsene, 1 Zimmer/)
  assert.match(html, /<option value="bkk-1" selected="">1\. Bangkok · /)
  assert.match(html, /<option value="bkk-2">2\. Bangkok<\/option>/, 'ohne belegte Daten kein erfundener Zeitraum')
  assert.doesNotMatch(html, /Erwachsene verringern/, 'das Gästefenster ist zu Beginn geschlossen')
  assert.doesNotMatch(html, /Alter der Kinder/, 'ohne gewählte Kinder keine Aussage zu ihrem Alter')
})

test('Editierbarer Suchvorschlag bis neun Personen, darüber offen. Die Reise bleibt unverändert.', () => {
  const basis = beispielreise()
  const nur = etappe({ id: 'solo', position: 1, name: 'Phuket', placeId: 'geonames:1151254' })
  for (const travellers of [0, 1, 1.5, 2, 4, 9, 10, 14]) {
    const reise = { ...basis, travellers, stages: [nur], days: [], ohneTag: [], party: undefined }
    const vorher = structuredClone(reise)
    const html = suche(reise)
    assert.deepEqual(reise, vorher)
    assert.doesNotMatch(html, /Bitte ergänze An- und Abreise|Alter der Kinder/)
    if (Number.isInteger(travellers) && travellers >= 1 && travellers <= 9) {
      assert.match(html, /Gäste und Zimmer · Vorschlag/)
      assert.ok(html.includes(travellers === 1 ? '1 Erwachsener, 1 Zimmer' : travellers + ' Erwachsene, 1 Zimmer'))
    } else {
      assert.match(html, /Belegung offen/)
      assert.doesNotMatch(html, /Gäste und Zimmer · Vorschlag/)
    }
  }
})
