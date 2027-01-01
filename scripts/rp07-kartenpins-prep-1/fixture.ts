// Ausschliesslich synthetische Belege. Die Positionspaare sind bereits im
// Repository vorhanden. Keine Ortsauflösung über Titel, Notiz oder Beispiel-ID.
import { PARIS_ORTE, istPosition } from '@/lib/maps/reisekarte'
import { etappeMitOrt } from '@/lib/places/kanon'
import type { Ort } from '@/lib/places/domain'
import { kartenpins } from '@/lib/trips/rp07-kartenpins-prep-1/modell'
import type { Beleg, Bezug } from '@/lib/trips/rp07-kartenpins-prep-1/vertrag'
import { reiseSchema } from '@/lib/trips/schema'
import type { Trip } from '@/types/trips'

// Paris aus lib/trips/create-stages.test.ts
export const PARIS: Ort = {
  id: 'geonames:2988507', source: 'geonames', sourceId: '2988507', typ: 'city', name: 'Paris',
  country: 'France', countryCode: 'FR', lat: 48.85341, lon: 2.3488, region: null, iata: null, keywords: null,
}

export function beispielposition(id: 'normandy' | 'louvre' | 'orsay') {
  const p = PARIS_ORTE.find(o => o.id === id)?.position
  if (!istPosition(p)) throw new Error('Die Beispielposition fehlt.')
  return { ...p }
}

export function parisReise(): Trip {
  const etappe = etappeMitOrt({
    id: 's-paris', name: PARIS.name, position: 1, placeId: null, latitude: null, longitude: null,
    countryCode: null, arrivalDate: '2027-05-08', departureDate: '2027-05-09',
  }, PARIS)
  return reiseSchema.parse({
    id: 'trip-rp07', clientRef: 'trip-rp07', title: 'Wochenende in Paris', revision: 1, pace: 'calm',
    startDate: etappe.arrivalDate, endDate: etappe.departureDate, dayStageAssignmentMode: 'single_destination',
    createdAt: '2026-12-30T12:00:00.000Z', updatedAt: '2026-12-30T12:00:00.000Z',
    stages: [etappe],
    days: [
      { id: 'd1', dayIndex: 1, dayDate: etappe.arrivalDate, stageId: etappe.id, items: [
        { id: 'hotel', kind: 'stay', title: 'Normandy Hotel', dayId: 'd1', stageId: etappe.id,
          startsOn: etappe.arrivalDate, endsOn: etappe.departureDate },
        { id: 'museum', kind: 'activity', title: 'Pyramide du Louvre', dayId: 'd1', stageId: etappe.id, position: 2 },
      ] },
      { id: 'd2', dayIndex: 2, dayDate: etappe.departureDate, stageId: etappe.id, items: [
        { id: 'treffen', kind: 'note', title: 'Treffpunkt der Gruppe', dayId: 'd2', stageId: etappe.id },
      ] },
    ],
    ohneTag: [{ id: 'offen', title: 'Spaziergang an der Seine', kind: 'activity' }],
  })
}

export function bestaetigung(bezug: Bezug, ort: Parameters<typeof beispielposition>[0], folge = 1): Beleg {
  return { format: 1, aktion: 'bestaetigt', folge, bezug, position: beispielposition(ort) }
}

export function parisBelege(reise: Trip) {
  const ziele = kartenpins(reise, 'guest').eintraege
  function ziel(id: string) {
    const z = ziele.find(e => e.bezug.id === id)
    if (!z) throw new Error('Das Beispielziel fehlt.')
    return z.bezug
  }
  return [
    bestaetigung(ziel('hotel'), 'normandy'),
    bestaetigung(ziel('museum'), 'louvre'),
    bestaetigung(ziel('treffen'), 'orsay'),
  ]
}
