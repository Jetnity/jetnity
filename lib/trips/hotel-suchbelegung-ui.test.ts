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

test('die Hotelsuche zeigt eine Familie nicht als vier Erwachsene und trennt zwei Bangkok-Etappen', () => {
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
  assert.match(html, /Deine Reise ist für 4 Personen\./)
  assert.match(html, /Belegung offen/)
  assert.doesNotMatch(html, /4 Erwachsene/)
  assert.match(html, /<option value="bkk-1" selected="">1\. Bangkok · /)
  assert.match(html, /<option value="bkk-2">2\. Bangkok<\/option>/, 'ohne belegte Daten kein erfundener Zeitraum')
  assert.doesNotMatch(html, /Erwachsene verringern/, 'das Gästefenster ist zu Beginn geschlossen')
  assert.doesNotMatch(html, /Alter der Kinder/, 'ohne gewählte Kinder keine Aussage zu ihrem Alter')
})

test('eine Person wird ebenfalls nicht als nachgewiesener Erwachsener angezeigt', () => {
  const basis = beispielreise()
  const nur = etappe({ id: 'solo', position: 1, name: 'Phuket', placeId: 'geonames:1151254' })
  const html = suche({ ...basis, travellers: 1, stages: [nur], days: [], ohneTag: [], party: undefined })
  assert.match(html, /Deine Reise ist für 1 Person\./)
  assert.match(html, /Belegung offen/)
  assert.doesNotMatch(html, /1 Erwachsener/)
})
