import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import type { Trip, TripStage } from '@/types/trips'

/** Synthetic acceptance journey; no personal data or external requests. */
export function aufenthaltFixture(): Trip {
  const stage = (id: string, name: string, position: number, arrivalDate: string, departureDate: string): TripStage => ({
    id, name, position, arrivalDate, departureDate, placeId: null, countryCode: null, latitude: null, longitude: null,
  })
  return { ...n12Reise(), id: 'trip-white-mint', title: 'WORK TEST Nachtfähre', startDate: '2026-12-09', endDate: '2026-12-14',
    stages: [stage('stage-a', 'Ancona', 1, '2026-12-09', '2026-12-09'), stage('stage-b', 'Split', 2, '2026-12-10', '2026-12-13'), stage('stage-c', 'Zagreb', 3, '2026-12-13', '2026-12-14')],
    days: Array.from({ length: 6 }, (_, index) => ({ id: `day-${index + 1}`, dayIndex: index + 1, stageId: index === 0 ? 'stage-a' : index < 5 ? 'stage-b' : 'stage-c', dayDate: `2026-12-${String(index + 9).padStart(2, '0')}`, title: null, items:
      index === 0 ? [n12Punkt({ id: 'ferry', kind: 'transfer', title: 'Nachtfähre Ancona–Split', dayId: 'day-1', stageId: 'stage-a', startsOn: '2026-12-09', startsAt: '20:00', endsOn: '2026-12-10', endsAt: '07:00', mobilityMode: 'ferry', mobilityEvidence: 'user', originName: 'Ancona', destinationName: 'Split', priceAmount: 75, priceCurrency: 'EUR', connectionRef: 'TEST-Fähre' })] :
      index === 1 ? [n12Punkt({ id: 'stay', kind: 'stay', title: 'TEST Unterkunft Split', dayId: 'day-2', stageId: 'stage-b', startsOn: '2026-12-10', endsOn: '2026-12-13', priceAmount: 300, priceCurrency: 'CHF' })] :
      index === 4 ? [n12Punkt({ id: 'train', kind: 'transfer', title: 'TEST Zug nach Zagreb', dayId: 'day-5', stageId: 'stage-b', startsOn: '2026-12-13', startsAt: '09:00', endsOn: '2026-12-13', endsAt: '15:00', mobilityMode: 'rail', mobilityEvidence: 'user', originName: 'Split', destinationName: 'Zagreb', priceAmount: 0, priceCurrency: 'EUR' })] : [],
    })), ohneTag: [],
  }
}
