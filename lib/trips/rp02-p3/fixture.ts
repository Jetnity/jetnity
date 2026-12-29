// Synthetische Reise für RP-02-P3. Keine echten Konten, keine Provider.

import type { Trip, TripDay, TripItem, TripStage } from '@/types/trips'

const JETZT = '2026-12-29T00:00:00.000Z'

function punkt(teil: Partial<TripItem> & Pick<TripItem, 'id' | 'kind' | 'title'>): TripItem {
  return {
    dayId: null,
    stageId: null,
    note: null,
    position: 1,
    startsOn: null,
    startsAt: null,
    endsOn: null,
    endsAt: null,
    priceAmount: null,
    priceCurrency: null,
    provider: null,
    externalRef: null,
    bookingUrl: null,
    bookingStatus: 'unconfirmed',
    bookingSource: null,
    bookingConfirmedAt: null,
    mobilityMode: null,
    originPlaceId: null,
    destinationPlaceId: null,
    originName: null,
    destinationName: null,
    connectionRef: null,
    mobilityChanges: null,
    mobilityEvidence: null,
    rentalSupplier: null,
    vehicleClass: null,
    transmission: null,
    rentalEvidence: null,
    routeItinerary: null,
    ...teil,
  }
}

function etappe(teil: Partial<TripStage> & Pick<TripStage, 'id' | 'name' | 'position'>): TripStage {
  return {
    countryCode: null,
    arrivalDate: null,
    departureDate: null,
    latitude: null,
    longitude: null,
    placeId: null,
    ...teil,
  }
}

function tag(teil: Partial<TripDay> & Pick<TripDay, 'id' | 'dayIndex'>): TripDay {
  return {
    stageId: null,
    dayDate: null,
    title: null,
    items: [],
    ...teil,
  }
}

/** Zwei Aufenthalte, ein belegter erster Tag und eine offene Weiterreise. */
export function rp02P3Reise(): Trip {
  const tage: TripDay[] = [
    tag({
      id: 'rp02-p3-day-1',
      dayIndex: 1,
      dayDate: '2027-05-03',
      stageId: 'rp02-p3-stage-zrh',
      items: [
        punkt({
          id: 'rp02-p3-act-1',
          kind: 'activity',
          title: 'Altstadt zu Fuss',
          dayId: 'rp02-p3-day-1',
          stageId: 'rp02-p3-stage-zrh',
          startsOn: '2027-05-03',
          startsAt: '10:00',
        }),
        punkt({
          id: 'rp02-p3-act-2',
          kind: 'activity',
          title: 'Seeufer am Morgen',
          dayId: 'rp02-p3-day-1',
          stageId: 'rp02-p3-stage-zrh',
          startsOn: '2027-05-03',
          startsAt: '11:30',
        }),
        punkt({
          id: 'rp02-p3-act-3',
          kind: 'activity',
          title: 'Mittag am Limmatquai',
          dayId: 'rp02-p3-day-1',
          stageId: 'rp02-p3-stage-zrh',
          startsOn: '2027-05-03',
          startsAt: '13:00',
        }),
        punkt({
          id: 'rp02-p3-act-4',
          kind: 'activity',
          title: 'Museum am Nachmittag',
          dayId: 'rp02-p3-day-1',
          stageId: 'rp02-p3-stage-zrh',
          startsOn: '2027-05-03',
          startsAt: '15:00',
        }),
        punkt({
          id: 'rp02-p3-act-5',
          kind: 'activity',
          title: 'Abendspaziergang',
          dayId: 'rp02-p3-day-1',
          stageId: 'rp02-p3-stage-zrh',
          startsOn: '2027-05-03',
          startsAt: '18:30',
        }),
        punkt({
          id: 'rp02-p3-note-1',
          kind: 'note',
          title: 'Tickets bereithalten',
          dayId: 'rp02-p3-day-1',
          stageId: 'rp02-p3-stage-zrh',
        }),
      ],
    }),
    tag({
      id: 'rp02-p3-day-2',
      dayIndex: 2,
      dayDate: '2027-05-04',
      stageId: 'rp02-p3-stage-zrh',
    }),
    tag({
      id: 'rp02-p3-day-3',
      dayIndex: 3,
      dayDate: '2027-05-05',
      stageId: 'rp02-p3-stage-gva',
    }),
  ]
  return {
    id: 'trip-rp02-p3',
    clientRef: 'trip-rp02-p3',
    title: 'TEST Schnelleinträge Zürich Genf',
    origin: 'Zürich',
    originPlaceId: null,
    startDate: '2027-05-03',
    endDate: '2027-05-05',
    travellers: 2,
    currency: 'CHF',
    budgetAmount: 1200,
    status: 'planned',
    pace: 'balanced',
    interests: ['culture'],
    travelWish: null,
    dayStageAssignmentMode: 'explicit',
    revision: 1,
    lastMutationId: null,
    ohneTag: [],
    createdAt: JETZT,
    updatedAt: JETZT,
    days: tage,
    stages: [
      etappe({ id: 'rp02-p3-stage-zrh', name: 'Zürich', countryCode: 'CH', position: 1, arrivalDate: '2027-05-03', departureDate: '2027-05-05' }),
      etappe({ id: 'rp02-p3-stage-gva', name: 'Genf', countryCode: 'CH', position: 2, arrivalDate: '2027-05-05', departureDate: '2027-05-05' }),
    ],
  }
}
