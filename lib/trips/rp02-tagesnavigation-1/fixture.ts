// Vollständig typisierte synthetische Reisen für RP-02-P1.
// Keine echten Konten, keine Provider, keine Koordinaten.

import type { Trip, TripDay, TripItem, TripStage } from '@/types/trips'

const JETZT = '2026-12-27T00:00:00.000Z'

function rp02Punkt(teil: Partial<TripItem> & Pick<TripItem, 'id' | 'kind' | 'title'>): TripItem {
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

function basisreise(teil: Partial<Trip> & Pick<Trip, 'id' | 'title' | 'days' | 'stages'>): Trip {
  return {
    clientRef: teil.id,
    origin: 'Zürich',
    originPlaceId: null,
    startDate: teil.days[0]?.dayDate ?? null,
    endDate: teil.days[teil.days.length - 1]?.dayDate ?? null,
    travellers: 2,
    currency: 'CHF',
    budgetAmount: 2400,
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
    ...teil,
  }
}

/**
 * Mehrtägige Rundreise mit leeren Tagen, mehrtägiger Unterkunft,
 * tagübergreifendem Transport, bestätigter Buchung und vielen Einträgen
 * an einem Tag.
 */
export function rp02Rundreise(): Trip {
  const tage: TripDay[] = [
    tag({
      id: 'rp02-day-1',
      dayIndex: 1,
      dayDate: '2027-04-10',
      stageId: 'rp02-stage-mxp',
      items: [
        rp02Punkt({
          id: 'rp02-flight-out',
          kind: 'flight',
          title: 'ZRH–MXP',
          dayId: 'rp02-day-1',
          stageId: 'rp02-stage-mxp',
          startsOn: '2027-04-10',
          startsAt: '07:40',
          endsOn: '2027-04-10',
          endsAt: '08:55',
          priceAmount: 180,
          priceCurrency: 'CHF',
          bookingStatus: 'booked',
          bookingSource: 'user',
          bookingConfirmedAt: JETZT,
        }),
      ],
    }),
    tag({
      id: 'rp02-day-2',
      dayIndex: 2,
      dayDate: '2027-04-11',
      stageId: 'rp02-stage-mxp',
    }),
    tag({
      id: 'rp02-day-3',
      dayIndex: 3,
      dayDate: '2027-04-12',
      stageId: 'rp02-stage-milano',
      items: [
        rp02Punkt({
          id: 'rp02-stay-milano',
          kind: 'stay',
          title: 'TEST Unterkunft Milano',
          dayId: 'rp02-day-3',
          stageId: 'rp02-stage-milano',
          startsOn: '2027-04-12',
          endsOn: '2027-04-15',
          priceAmount: 420,
          priceCurrency: 'CHF',
          bookingStatus: 'booked',
          bookingSource: 'user',
          bookingConfirmedAt: JETZT,
        }),
      ],
    }),
    tag({
      id: 'rp02-day-4',
      dayIndex: 4,
      dayDate: '2027-04-13',
      stageId: 'rp02-stage-milano',
    }),
    tag({
      id: 'rp02-day-5',
      dayIndex: 5,
      dayDate: '2027-04-14',
      stageId: 'rp02-stage-milano',
      items: [
        rp02Punkt({
          id: 'rp02-act-1',
          kind: 'activity',
          title: 'Frühstück',
          dayId: 'rp02-day-5',
          stageId: 'rp02-stage-milano',
          position: 1,
          startsOn: '2027-04-14',
          startsAt: '08:00',
        }),
        rp02Punkt({
          id: 'rp02-act-2',
          kind: 'activity',
          title: 'Dom',
          dayId: 'rp02-day-5',
          stageId: 'rp02-stage-milano',
          position: 2,
          startsOn: '2027-04-14',
          startsAt: '10:00',
        }),
        rp02Punkt({
          id: 'rp02-act-3',
          kind: 'activity',
          title: 'Mittag',
          dayId: 'rp02-day-5',
          stageId: 'rp02-stage-milano',
          position: 3,
          startsOn: '2027-04-14',
          startsAt: '12:30',
        }),
        rp02Punkt({
          id: 'rp02-act-4',
          kind: 'activity',
          title: 'Museum',
          dayId: 'rp02-day-5',
          stageId: 'rp02-stage-milano',
          position: 4,
          startsOn: '2027-04-14',
          startsAt: '15:00',
        }),
        rp02Punkt({
          id: 'rp02-act-5',
          kind: 'note',
          title: 'Abendnotiz',
          dayId: 'rp02-day-5',
          stageId: 'rp02-stage-milano',
          position: 5,
          startsOn: '2027-04-14',
        }),
      ],
    }),
    tag({
      id: 'rp02-day-6',
      dayIndex: 6,
      dayDate: '2027-04-15',
      stageId: 'rp02-stage-firenze',
      items: [
        rp02Punkt({
          id: 'rp02-train-night',
          kind: 'transfer',
          title: 'Nachtzug Milano–Firenze',
          dayId: 'rp02-day-6',
          stageId: 'rp02-stage-firenze',
          startsOn: '2027-04-15',
          startsAt: '22:40',
          endsOn: '2027-04-16',
          endsAt: '06:10',
          mobilityMode: 'rail',
          mobilityEvidence: 'user',
          originName: 'Milano',
          destinationName: 'Firenze',
          priceAmount: 64,
          priceCurrency: 'CHF',
        }),
      ],
    }),
    tag({
      id: 'rp02-day-7',
      dayIndex: 7,
      dayDate: '2027-04-16',
      stageId: 'rp02-stage-firenze',
    }),
    tag({
      id: 'rp02-day-8',
      dayIndex: 8,
      dayDate: '2027-04-17',
      stageId: 'rp02-stage-zrh',
      items: [
        rp02Punkt({
          id: 'rp02-flight-back',
          kind: 'flight',
          title: 'FLR–ZRH',
          dayId: 'rp02-day-8',
          stageId: 'rp02-stage-zrh',
          startsOn: '2027-04-17',
          startsAt: '18:20',
          endsOn: '2027-04-17',
          endsAt: '19:30',
          priceAmount: 210,
          priceCurrency: 'CHF',
          bookingStatus: 'booked',
          bookingSource: 'user',
          bookingConfirmedAt: JETZT,
        }),
      ],
    }),
  ]

  return basisreise({
    id: 'trip-rp02-rundreise',
    title: 'TEST Rundreise Milano Firenze',
    days: tage,
    stages: [
      etappe({ id: 'rp02-stage-mxp', name: 'Malpensa', countryCode: 'IT', position: 1, arrivalDate: '2027-04-10', departureDate: '2027-04-12' }),
      etappe({ id: 'rp02-stage-milano', name: 'Milano', countryCode: 'IT', position: 2, arrivalDate: '2027-04-12', departureDate: '2027-04-15' }),
      etappe({ id: 'rp02-stage-firenze', name: 'Firenze', countryCode: 'IT', position: 3, arrivalDate: '2027-04-15', departureDate: '2027-04-17' }),
      etappe({ id: 'rp02-stage-zrh', name: 'Zürich', countryCode: 'CH', position: 4, arrivalDate: '2027-04-17', departureDate: '2027-04-17' }),
    ],
    ohneTag: [
      rp02Punkt({
        id: 'rp02-ohne-tag',
        kind: 'note',
        title: 'Noch nicht eingeplant',
      }),
    ],
  })
}

export function rp02UngueltigeTageskennung(): Trip {
  const reise = rp02Rundreise()
  reise.days[4] = { ...reise.days[4]!, id: 'rp02-day-1' }
  return reise
}

export function rp02UngueltigerTagesindex(): Trip {
  const reise = rp02Rundreise()
  reise.days[7] = { ...reise.days[7]!, dayIndex: 1 }
  return reise
}
