import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import type { TripStage } from '@/types/trips'
import {
  etappenZiel,
  vorgeschlagenerFlughafen,
} from './katalog'

const etappe: TripStage = {
  id: 'bkk',
  position: 1,
  name: 'Bangkok',
  placeId: 'geonames:1609350',
  countryCode: 'TH',
  latitude: 13.75,
  longitude: 100.52,
  arrivalDate: null,
  departureDate: null,
}
describe('Etappenziele, Flughafenwahl und Hotelübergabe', () => {
  it('findet das Ziel mit seinen redaktionellen Ideen für die echte Reiseetappe, ohne Bilder', () => {
    assert.equal(etappenZiel(etappe), etappenZiel({ ...etappe, placeId: null }))
    assert.ok(etappenZiel(etappe)!.aktivitaeten.length > 0)
    for (const ziel of [etappenZiel(etappe)!, etappenZiel({ ...etappe, placeId: 'geonames:1151254', name: 'Phuket' })!]) {
      for (const idee of ziel.aktivitaeten) assert.equal('bild' in idee, false, idee.name)
    }
    assert.equal(etappenZiel({ ...etappe, countryCode: 'US' }), null)
    assert.equal(etappenZiel({ ...etappe, placeId: 'unbekannt' }), null)
    assert.equal(etappenZiel({ ...etappe, countryCode: null, placeId: null }), null)
  })
  it('ermittelt Hin- und Rückflughafen separat und lässt unbekannte Orte offen', () => {
    const letzte = { ...etappe, placeId: 'geonames:1151254', name: 'Phuket' }
    assert.equal(vorgeschlagenerFlughafen(etappe.placeId, etappe.name, etappe)?.iata, 'BKK')
    assert.equal(vorgeschlagenerFlughafen(letzte.placeId, letzte.name, letzte)?.iata, 'HKT')
    assert.equal(vorgeschlagenerFlughafen(null, 'Unbekannt'), null)
  })
  it('enthält keinen Unterkunfts-Deep-Link oder Partnerparameter mehr', () => {
    const quelle = readFileSync('lib/trips/organisieren/katalog.ts', 'utf8')
    assert.doesNotMatch(quelle, /booking|anrdoezrs|dpbolvw|101919996|14082404|searchresults|group_adults/i)
  })
})
