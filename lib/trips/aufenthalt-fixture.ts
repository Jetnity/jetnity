import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import type { Trip, TripStage } from '@/types/trips'
import type { RoutePunkt, RouteSegment } from '@/lib/route/domain'

/** Synthetic acceptance journey; no personal data or external requests. */
export function aufenthaltFixture(): Trip {
  const stage = (id: string, name: string, position: number, arrivalDate: string, departureDate: string): TripStage => ({
    id, name, position, arrivalDate, departureDate, placeId: null, countryCode: null, latitude: null, longitude: null,
  })
  return { ...n12Reise(), id: 'trip-white-mint', title: 'WORK TEST Nachtfähre', startDate: '2026-12-09', endDate: '2026-12-14',
    stages: [stage('stage-a', 'Ancona', 1, '2026-12-09', '2026-12-09'), stage('stage-b', 'Split', 2, '2026-12-10', '2026-12-13'), stage('stage-c', 'Zagreb', 3, '2026-12-13', '2026-12-14')],
    days: Array.from({ length: 6 }, (_, index) => ({ id: `day-${index + 1}`, dayIndex: index + 1, stageId: index === 0 ? 'stage-a' : index < 5 ? 'stage-b' : 'stage-c', dayDate: `2026-12-${String(index + 9).padStart(2, '0')}`, title: null, items:
      index === 0 ? [n12Punkt({ id: 'ferry', kind: 'transfer', title: 'Nachtfähre Ancona–Split', dayId: 'day-1', stageId: 'stage-a', startsOn: '2026-12-09', startsAt: '20:00', endsOn: '2026-12-10', endsAt: '07:00', mobilityMode: 'ferry', mobilityEvidence: 'user', mobilityChanges: 0, originName: 'Ancona', destinationName: 'Split', priceAmount: 75, priceCurrency: 'EUR', connectionRef: 'TEST-Fähre' })] :
      index === 1 ? [n12Punkt({ id: 'stay', kind: 'stay', title: 'TEST Unterkunft Split', dayId: 'day-2', stageId: 'stage-b', startsOn: '2026-12-10', endsOn: '2026-12-13', priceAmount: 300, priceCurrency: 'CHF' })] :
      index === 4 ? [n12Punkt({ id: 'train', kind: 'transfer', title: 'TEST Zug nach Zagreb', dayId: 'day-5', stageId: 'stage-b', startsOn: '2026-12-13', startsAt: '09:00', endsOn: '2026-12-13', endsAt: '15:00', mobilityMode: 'rail', mobilityEvidence: 'user', originName: 'Split', destinationName: 'Zagreb', priceAmount: 0, priceCurrency: 'EUR' })] : [],
    })), ohneTag: [],
  }
}

/** One original flight with outbound/return legs and a connection in each leg. */
export function aufenthaltFlugFixture(): Trip {
  const r = aufenthaltFixture()
  r.stages[0] = { ...r.stages[0]!, name: 'Zürich', countryCode: 'CH', departureDate: '2026-12-14' }
  r.stages[1] = { ...r.stages[1]!, name: 'Bangkok', countryCode: 'TH' }
  r.stages[2] = { ...r.stages[2]!, name: 'Doha', countryCode: 'QA', arrivalDate: '2026-12-09' }
  r.days[5]!.stageId = 'stage-a'
  for (const day of r.days) day.items = []
  const zrh: RoutePunkt = { airportCode: 'ZRH', city: 'Zürich', countryCode: 'CH', country: 'Schweiz' }
  const doh: RoutePunkt = { airportCode: 'DOH', city: 'Doha', countryCode: 'QA', country: 'Katar' }
  const bkk: RoutePunkt = { airportCode: 'BKK', city: 'Bangkok', countryCode: 'TH', country: 'Thailand' }
  const segment = (origin: RoutePunkt, destination: RoutePunkt, departureDate: string, departureTime: string, arrivalDate: string, arrivalTime: string): RouteSegment =>
    ({ origin, destination, departureDate, departureTime, arrivalDate, arrivalTime })
  r.days[0]!.items = [n12Punkt({ id: 'roundtrip', kind: 'flight', title: 'TEST Zürich–Bangkok und zurück', stageId: 'stage-a', dayId: 'day-1',
    startsOn: '2026-12-09', startsAt: '18:00', endsOn: '2026-12-14', endsAt: '07:00', priceAmount: 600, priceCurrency: 'CHF',
    routeItinerary: { v: 1, type: 'flight_route_itinerary', legs: [
      { segments: [segment(zrh, doh, '2026-12-09', '18:00', '2026-12-10', '02:00'), segment(doh, bkk, '2026-12-10', '03:00', '2026-12-10', '13:30')] },
      { segments: [segment(bkk, doh, '2026-12-13', '19:00', '2026-12-14', '00:30'), segment(doh, zrh, '2026-12-14', '02:00', '2026-12-14', '07:00')] },
    ] },
  })]
  return r
}
