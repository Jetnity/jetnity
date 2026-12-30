import assert from 'node:assert/strict'
import { test } from 'node:test'

import { flughafenMitCode, hauptflughaefen, katalogFlughaefen } from '@/components/trips/organisieren/fluege/landesflughaefen'
import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import { eintragVorgabe, flugstrecken, flugVorauswahl, offenInReise, offenSatz, suchbareLuecken } from '@/lib/trips/organisieren/offen'
import type { Trip, TripItem, TripStage } from '@/types/trips'

const GEBUCHT = { bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: '2026-12-20T09:00:00.000Z' } as const
const ZIELE: TripStage[] = [
  ['e-pa', 'Panama City', 'PA', 'geonames:3703443', '2027-02-06', '2027-02-12'],
  ['e-co', 'Cartagena', 'CO', 'geonames:3687238', '2027-02-12', '2027-02-20'],
  ['e-pe', 'Cusco', 'PE', 'geonames:3941584', '2027-02-20', '2027-02-27'],
].map(([id, name, countryCode, placeId, arrivalDate, departureDate], index) => ({
  id: id!, name: name!, countryCode: countryCode!, placeId: placeId!, arrivalDate: arrivalDate!, departureDate: departureDate!,
  position: index + 1, latitude: null, longitude: null,
}))

/** Drei Ziele vom 6. bis 27. Februar. `punkte` liegen am Tag ihres Beginns. */
function dreiZiele(punkte: TripItem[] = [], teil: Partial<Trip> = {}): Trip {
  const days = Array.from({ length: 22 }, (_, index) => {
    const dayDate = new Date(Date.UTC(2027, 1, 6 + index)).toISOString().slice(0, 10)
    const etappe = ZIELE.find((ziel) => ziel.arrivalDate! <= dayDate && dayDate < ziel.departureDate!) ?? ZIELE[2]!
    const id = `tag-${index + 1}`
    return { id, dayIndex: index + 1, dayDate, stageId: etappe.id, title: null, items: punkte.filter((punkt) => punkt.startsOn === dayDate).map((punkt) => ({ ...punkt, dayId: id })) }
  })
  return {
    ...n12Reise(), id: 'drei-ziele', clientRef: 'drei-ziele', title: 'Panama, Kolumbien und Peru', origin: 'Zürich Airport', originPlaceId: 'airport:ZRH',
    startDate: '2027-02-06', endDate: '2027-02-27', dayStageAssignmentMode: 'explicit', stages: ZIELE, days, ohneTag: [], ...teil,
  }
}
const hinflug = n12Punkt({
  id: 'hin', kind: 'flight', title: 'Zürich → Panama-Stadt', stageId: 'e-pa', startsOn: '2027-02-06', startsAt: '10:20', endsOn: '2027-02-06', endsAt: '18:05',
  originName: 'Zürich', originPlaceId: 'airport:ZRH', destinationName: 'Panama-Stadt', destinationPlaceId: 'geonames:3703443', ...GEBUCHT,
})
const hotel = (id: string, stageId: string, startsOn: string, endsOn: string) => n12Punkt({ id, kind: 'stay', title: id, stageId, startsOn, endsOn })
const offen = (reise: Trip, heute: string | null = null) => offenInReise(reise, reise.ohneTag, heute)

test('eine leere Reise: alle Strecken und jede Nacht sind offen, in der Reihenfolge der Reise', () => {
  const reise = dreiZiele()
  const stand = offen(reise)
  assert.deepEqual(stand.strecken.map((kante) => kante.art), ['outbound', 'connection', 'connection', 'return'])
  assert.deepEqual(suchbareLuecken(reise, stand).map((luecke) => [luecke.etappe.id, luecke.anreise, luecke.abreise, luecke.naechte]), [
    ['e-pa', '2027-02-06', '2027-02-12', 6], ['e-co', '2027-02-12', '2027-02-20', 8], ['e-pe', '2027-02-20', '2027-02-27', 7],
  ])
  assert.equal(offenSatz(reise, 'fluege', stand, 0), 'Noch kein Flug in deiner Reise. Hin- und Rückreise sind noch offen.')
  assert.equal(offenSatz(reise, 'unterkunft', stand, 0), 'Noch keine Unterkunft in deiner Reise. 21 Nächte sind noch offen: Panama-Stadt, Cartagena und Cusco.')
  assert.equal(offenSatz(reise, 'verbindungen', stand, 0), 'Noch keine Verbindung in deiner Reise. 2 Strecken zwischen deinen Zielen sind noch offen.')
  assert.equal(offenSatz(reise, 'mietwagen', stand, 0), 'Noch kein Mietwagen in deiner Reise.')
})

test('die erste offene Nacht kommt zuerst, auch wenn sie mitten in einem Aufenthalt beginnt', () => {
  const reise = dreiZiele([hotel('Loft', 'e-pa', '2027-02-06', '2027-02-12'), hotel('Casa', 'e-co', '2027-02-12', '2027-02-17')])
  const luecken = suchbareLuecken(reise, offen(reise))
  assert.deepEqual(luecken.map((luecke) => [luecke.etappe.id, luecke.anreise, luecke.abreise]), [
    ['e-co', '2027-02-17', '2027-02-20'], ['e-pe', '2027-02-20', '2027-02-27'],
  ])
  assert.match(luecken[0]!.text, /^Cartagena · /)
  assert.equal(new Set(luecken.map((luecke) => luecke.id)).size, luecken.length)
})

test('vergangene Nächte und Strecken werden nicht mehr gesucht', () => {
  const reise = dreiZiele()
  const stand = offen(reise, '2027-02-15')
  assert.deepEqual(suchbareLuecken(reise, stand).map((luecke) => [luecke.etappe.id, luecke.anreise]), [['e-co', '2027-02-15'], ['e-pe', '2027-02-20']])
  assert.ok(stand.strecken.every((kante) => !kante.date || kante.date >= '2027-02-15'))
})

test('die Flugsuche beginnt mit dem, was fehlt: Hin und zurück, nur zurück, nur hin', () => {
  const leer = dreiZiele()
  assert.equal(flugVorauswahl(leer, offen(leer)), 'beide')
  const mitHinflug = dreiZiele([hinflug])
  assert.equal(flugVorauswahl(mitHinflug, offen(mitHinflug)), 'rueck')
  assert.equal(offenSatz(mitHinflug, 'fluege', offen(mitHinflug), 1), '1 Eintrag in deiner Reise. Die Rückreise ist noch offen.')
  const ohneEnde = dreiZiele([], { endDate: null })
  assert.equal(flugVorauswahl(ohneEnde, offen(ohneEnde)), 'hin')
})

test('Flugstrecken nennen Orte und Tage der Reise und erfinden nichts dazu', () => {
  const reise = dreiZiele()
  const [beide, hin, rueck, ...weitere] = flugstrecken(reise, offen(reise))
  assert.equal(beide!.art, 'gabel', 'Rückflug ab dem letzten Ziel')
  assert.deepEqual([beide!.von.placeId, beide!.nach.placeId, beide!.rueckflugAb.placeId], ['airport:ZRH', 'geonames:3703443', 'geonames:3941584'])
  assert.deepEqual([hin!.hin, rueck!.hin, rueck!.von.etappe?.id, rueck!.nach.placeId], ['2027-02-06', '2027-02-27', 'e-pe', 'airport:ZRH'])
  assert.deepEqual(weitere.map((strecke) => [strecke.von.etappe?.id, strecke.nach.etappe?.id, strecke.rueck]), [['e-pa', 'e-co', ''], ['e-co', 'e-pe', '']])

  const ohneStart = dreiZiele([], { origin: null, originPlaceId: null })
  const [offeneAnreise] = flugstrecken(ohneStart, offen(ohneStart))
  assert.deepEqual([offeneAnreise!.von.name, offeneAnreise!.von.placeId], [null, null])

  const einZiel = dreiZiele([], { stages: [ZIELE[0]!] })
  assert.equal(flugstrecken(einZiel, offen(einZiel))[0]!.art, 'retour', 'ein Ziel braucht keinen Gabelflug')
})

test('«Selbst eintragen» übernimmt den Tag der Suche und nur bekannte Strecken', () => {
  const reise = dreiZiele()
  assert.deepEqual(eintragVorgabe(reise, 'unterkunft', { datum: '2027-02-17', etappeId: 'e-co' }), { kind: 'stay', tagId: 'tag-12' })
  assert.deepEqual(eintragVorgabe(reise, 'unterkunft', { datum: '2027-02-17', etappeId: 'e-co', bis: '2027-02-20' }), { kind: 'stay', tagId: 'tag-12', bis: '2027-02-20' })
  assert.deepEqual(eintragVorgabe(reise, 'aktivitaeten', { etappeId: 'e-pe' }), { kind: 'activity', tagId: 'tag-15' })
  assert.deepEqual(eintragVorgabe(reise, 'mietwagen'), { kind: 'rental_car', tagId: 'tag-1' })
  const [, hin] = flugstrecken(reise, offen(reise))
  const flug = eintragVorgabe(reise, 'fluege', { datum: hin!.hin, von: hin!.von, nach: hin!.nach })
  assert.equal(flug?.tagId, 'tag-1')
  assert.match(flug?.titel ?? '', / → Panama-Stadt$/)
  assert.equal(eintragVorgabe(reise, 'fluege', { von: { name: null, anzeige: null, placeId: null }, nach: hin!.nach })?.titel, undefined)
  assert.equal(eintragVorgabe(dreiZiele([], { days: [] }), 'fluege'), null, 'ohne Reisetage kein Eintrag')
})

test('Flughäfen behalten Ort und Code, Ländervorschläge sind eindeutig und belegt', () => {
  for (const [land, codes] of Object.entries({ PA: ['PTY', 'DAV', 'BOC'], CO: ['BOG', 'MDE', 'CTG'], PE: ['LIM', 'CUZ', 'AQP'], CH: ['ZRH', 'GVA', 'BSL'] })) {
    assert.deepEqual(hauptflughaefen(land).map(o => o.iata), codes)
  }
  const treffer = [
    { label: 'Tokyo Haneda · HND', value: 'HND', description: 'Tokyo, Japan' },
    { label: 'Tokyo Haneda', value: 'hnd', description: 'Tokyo, Japan' },
    { label: 'Charles de Gaulle · CDG', value: 'CDG', description: 'Paris, Île-de-France, France' },
    { label: 'Orly · ORY', value: 'ORY', description: 'Paris, Frankreich' },
    { label: 'Paris', value: 'PAR', description: 'Stadt' },
  ]
  assert.deepEqual(katalogFlughaefen('JP', treffer), [{ iata: 'HND', name: 'Tokyo (HND)' }])
  assert.deepEqual(katalogFlughaefen('FR', treffer), [{ iata: 'CDG', name: 'Paris (CDG)' }, { iata: 'ORY', name: 'Paris (ORY)' }])
  assert.deepEqual(katalogFlughaefen('LI', treffer), [])
  assert.deepEqual(hauptflughaefen('LI'), [])
  assert.equal(flughafenMitCode('Genève Aéroport · GVA', 'GVA'), 'Genève Aéroport (GVA)')
  assert.equal(flughafenMitCode('Genf (GVA)', 'GVA'), 'Genf (GVA)')
})
