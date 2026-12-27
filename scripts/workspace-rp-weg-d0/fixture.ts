// Vollständig typisierte synthetische Reisen für RP-WEG-D0.
// Keine echten Konten, keine Provider, keine erfundenen Item-Koordinaten.

import type { Trip, TripDay, TripItem, TripStage } from '@/types/trips'

const JETZT = '2026-12-27T00:00:00.000Z'

export function wegPunkt(teil: Partial<TripItem> & Pick<TripItem, 'id' | 'kind' | 'title'>): TripItem {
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
    originPlaceId: 'place-zrh',
    startDate: teil.days[0]?.dayDate ?? null,
    endDate: teil.days[teil.days.length - 1]?.dayDate ?? null,
    travellers: 2,
    currency: 'CHF',
    budgetAmount: 1800,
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

/** Zwei Stopps mit bekannten Place-IDs plus zwei Aufenthalte mit Place-IDs. */
export function zweiStoppsBekannteOrte(): Trip {
  return basisreise({
    id: 'trip-weg-bekannt',
    title: 'TEST bekannte Orte',
    stages: [
      etappe({
        id: 'stage-basel',
        name: 'Basel',
        position: 1,
        countryCode: 'CH',
        arrivalDate: '2027-05-01',
        departureDate: '2027-05-02',
        placeId: 'place-basel',
        latitude: 47.5596,
        longitude: 7.5886,
      }),
      etappe({
        id: 'stage-bern',
        name: 'Bern',
        position: 2,
        countryCode: 'CH',
        arrivalDate: '2027-05-02',
        departureDate: '2027-05-03',
        placeId: 'place-bern',
        latitude: 46.948,
        longitude: 7.4474,
      }),
    ],
    days: [
      tag({
        id: 'day-bekannt-1',
        dayIndex: 1,
        dayDate: '2027-05-01',
        stageId: 'stage-basel',
        items: [
          wegPunkt({
            id: 'stop-tram-museum',
            kind: 'transfer',
            title: 'Tram Hotel–Museum',
            dayId: 'day-bekannt-1',
            stageId: 'stage-basel',
            position: 1,
            startsOn: '2027-05-01',
            startsAt: '09:00',
            endsOn: '2027-05-01',
            endsAt: '09:20',
            mobilityMode: 'transfer',
            mobilityEvidence: 'user',
            originName: 'Hotel Rhein',
            destinationName: 'Kunstmuseum',
            originPlaceId: 'place-hotel-rhein',
            destinationPlaceId: 'place-kunstmuseum',
          }),
          wegPunkt({
            id: 'stop-tram-park',
            kind: 'transfer',
            title: 'Tram Museum–Park',
            dayId: 'day-bekannt-1',
            stageId: 'stage-basel',
            position: 2,
            startsOn: '2027-05-01',
            startsAt: '12:00',
            endsOn: '2027-05-01',
            endsAt: '12:15',
            mobilityMode: 'transfer',
            mobilityEvidence: 'user',
            originName: 'Museumscafé',
            destinationName: 'Park am Rhein',
            originPlaceId: 'place-museumscafe',
            destinationPlaceId: 'place-park-rhein',
          }),
        ],
      }),
      tag({
        id: 'day-bekannt-2',
        dayIndex: 2,
        dayDate: '2027-05-02',
        stageId: 'stage-bern',
        items: [
          wegPunkt({
            id: 'stop-bahn-bern',
            kind: 'transfer',
            title: 'Bahn Basel–Bern',
            dayId: 'day-bekannt-2',
            stageId: 'stage-bern',
            startsOn: '2027-05-02',
            startsAt: '08:10',
            endsOn: '2027-05-02',
            endsAt: '09:05',
            mobilityMode: 'rail',
            mobilityEvidence: 'user',
            originName: 'Basel',
            destinationName: 'Bern',
            originPlaceId: 'place-basel',
            destinationPlaceId: 'place-bern',
          }),
        ],
      }),
      tag({
        id: 'day-bekannt-3',
        dayIndex: 3,
        dayDate: '2027-05-03',
        stageId: 'stage-bern',
      }),
    ],
  })
}

/** Planpunkt ohne eigenen Ort. Titel ist keine Position. */
export function fehlenderOrt(): Trip {
  return basisreise({
    id: 'trip-weg-fehlender-ort',
    title: 'TEST fehlender Ort',
    originPlaceId: 'place-zrh',
    stages: [
      etappe({
        id: 'stage-luzern',
        name: 'Luzern',
        position: 1,
        countryCode: 'CH',
        arrivalDate: '2027-06-01',
        departureDate: '2027-06-02',
        placeId: 'place-luzern',
      }),
    ],
    days: [
      tag({
        id: 'day-fehlend-1',
        dayIndex: 1,
        dayDate: '2027-06-01',
        stageId: 'stage-luzern',
        items: [
          wegPunkt({
            id: 'stop-hotel',
            kind: 'stay',
            title: 'Hotel ohne Ortskennung',
            dayId: 'day-fehlend-1',
            stageId: 'stage-luzern',
            position: 1,
            startsOn: '2027-06-01',
            endsOn: '2027-06-02',
          }),
          wegPunkt({
            id: 'stop-besichtigung',
            kind: 'activity',
            title: 'Besichtigung ohne Ortskennung',
            dayId: 'day-fehlend-1',
            stageId: 'stage-luzern',
            position: 2,
            startsOn: '2027-06-01',
            startsAt: '14:00',
          }),
        ],
      }),
      tag({
        id: 'day-fehlend-2',
        dayIndex: 2,
        dayDate: '2027-06-02',
        stageId: 'stage-luzern',
      }),
    ],
  })
}

/** Leerer Reisetag zwischen zwei belegten Tagen. */
export function leererReisetag(): Trip {
  return basisreise({
    id: 'trip-weg-leer',
    title: 'TEST leerer Tag',
    stages: [
      etappe({
        id: 'stage-genf',
        name: 'Genf',
        position: 1,
        countryCode: 'CH',
        arrivalDate: '2027-07-01',
        departureDate: '2027-07-03',
        placeId: 'place-genf',
      }),
    ],
    days: [
      tag({
        id: 'day-leer-1',
        dayIndex: 1,
        dayDate: '2027-07-01',
        stageId: 'stage-genf',
        items: [
          wegPunkt({
            id: 'stop-anreise-genf',
            kind: 'transfer',
            title: 'Anreise Genf',
            dayId: 'day-leer-1',
            stageId: 'stage-genf',
            startsOn: '2027-07-01',
            originName: 'Zürich',
            destinationName: 'Genf',
            originPlaceId: 'place-zrh',
            destinationPlaceId: 'place-genf',
            mobilityMode: 'rail',
            mobilityEvidence: 'user',
          }),
        ],
      }),
      tag({
        id: 'day-leer-2',
        dayIndex: 2,
        dayDate: '2027-07-02',
        stageId: 'stage-genf',
      }),
      tag({
        id: 'day-leer-3',
        dayIndex: 3,
        dayDate: '2027-07-03',
        stageId: 'stage-genf',
        items: [
          wegPunkt({
            id: 'stop-rueck-genf',
            kind: 'transfer',
            title: 'Rückreise',
            dayId: 'day-leer-3',
            stageId: 'stage-genf',
            startsOn: '2027-07-03',
            originName: 'Genf',
            destinationName: 'Zürich',
            originPlaceId: 'place-genf',
            destinationPlaceId: 'place-zrh',
            mobilityMode: 'rail',
            mobilityEvidence: 'user',
          }),
        ],
      }),
    ],
  })
}

/** Zwei gleichnamige Orte ohne Place-ID. */
export function gleichnamigeOrte(): Trip {
  return basisreise({
    id: 'trip-weg-gleichnamig',
    title: 'TEST gleichnamige Orte',
    origin: 'Springfield',
    originPlaceId: null,
    stages: [
      etappe({
        id: 'stage-springfield-a',
        name: 'Springfield',
        position: 1,
        arrivalDate: '2027-08-01',
        departureDate: '2027-08-02',
        placeId: null,
      }),
      etappe({
        id: 'stage-springfield-b',
        name: 'Springfield',
        position: 2,
        arrivalDate: '2027-08-02',
        departureDate: '2027-08-03',
        placeId: null,
      }),
    ],
    days: [
      tag({
        id: 'day-gleich-1',
        dayIndex: 1,
        dayDate: '2027-08-01',
        stageId: 'stage-springfield-a',
        items: [
          wegPunkt({
            id: 'stop-springfield-a',
            kind: 'activity',
            title: 'Besuch Springfield',
            dayId: 'day-gleich-1',
            stageId: 'stage-springfield-a',
            startsOn: '2027-08-01',
          }),
        ],
      }),
      tag({
        id: 'day-gleich-2',
        dayIndex: 2,
        dayDate: '2027-08-02',
        stageId: 'stage-springfield-b',
        items: [
          wegPunkt({
            id: 'stop-fahrt-springfield',
            kind: 'transfer',
            title: 'Fahrt Springfield–Springfield',
            dayId: 'day-gleich-2',
            stageId: 'stage-springfield-b',
            startsOn: '2027-08-02',
            originName: 'Springfield',
            destinationName: 'Springfield',
            originPlaceId: null,
            destinationPlaceId: null,
            mobilityMode: 'bus',
            mobilityEvidence: 'user',
          }),
        ],
      }),
      tag({
        id: 'day-gleich-3',
        dayIndex: 3,
        dayDate: '2027-08-03',
        stageId: 'stage-springfield-b',
      }),
    ],
  })
}

/** Nachtzug, der über Mitternacht fährt. Original bleibt ein Eintrag. */
export function nachtzug(): Trip {
  return basisreise({
    id: 'trip-weg-nachtzug',
    title: 'TEST Nachtzug',
    stages: [
      etappe({
        id: 'stage-wien',
        name: 'Wien',
        position: 1,
        countryCode: 'AT',
        arrivalDate: '2027-09-01',
        departureDate: '2027-09-02',
        placeId: 'place-wien',
      }),
      etappe({
        id: 'stage-graz',
        name: 'Graz',
        position: 2,
        countryCode: 'AT',
        arrivalDate: '2027-09-02',
        departureDate: '2027-09-03',
        placeId: 'place-graz',
      }),
    ],
    days: [
      tag({
        id: 'day-nacht-1',
        dayIndex: 1,
        dayDate: '2027-09-01',
        stageId: 'stage-wien',
        items: [
          wegPunkt({
            id: 'stop-nachtzug',
            kind: 'transfer',
            title: 'Nachtzug Wien–Graz',
            dayId: 'day-nacht-1',
            stageId: 'stage-wien',
            startsOn: '2027-09-01',
            startsAt: '23:10',
            endsOn: '2027-09-02',
            endsAt: '06:05',
            mobilityMode: 'rail',
            mobilityEvidence: 'user',
            originName: 'Wien',
            destinationName: 'Graz',
            originPlaceId: 'place-wien',
            destinationPlaceId: 'place-graz',
          }),
        ],
      }),
      tag({
        id: 'day-nacht-2',
        dayIndex: 2,
        dayDate: '2027-09-02',
        stageId: 'stage-graz',
      }),
      tag({
        id: 'day-nacht-3',
        dayIndex: 3,
        dayDate: '2027-09-03',
        stageId: 'stage-graz',
      }),
    ],
  })
}

/** Nachtflug über Mitternacht. */
export function nachtflug(): Trip {
  const reise = nachtzug()
  reise.id = 'trip-weg-nachtflug'
  reise.title = 'TEST Nachtflug'
  reise.days[0]!.items = [
    wegPunkt({
      id: 'stop-nachtflug',
      kind: 'flight',
      title: 'Nachtflug VIE–GRZ',
      dayId: 'day-nacht-1',
      stageId: 'stage-wien',
      startsOn: '2027-09-01',
      startsAt: '22:40',
      endsOn: '2027-09-02',
      endsAt: '23:35',
      originName: 'Wien',
      destinationName: 'Graz',
      originPlaceId: 'place-wien',
      destinationPlaceId: 'place-graz',
    }),
  ]
  return reise
}

/** Bestätigte Buchung mit Preis und Zeit. */
export function bestaetigteBuchung(): Trip {
  return basisreise({
    id: 'trip-weg-buchung',
    title: 'TEST Buchung',
    stages: [
      etappe({
        id: 'stage-zermatt',
        name: 'Zermatt',
        position: 1,
        countryCode: 'CH',
        arrivalDate: '2027-10-01',
        departureDate: '2027-10-03',
        placeId: 'place-zermatt',
      }),
    ],
    days: [
      tag({
        id: 'day-buchung-1',
        dayIndex: 1,
        dayDate: '2027-10-01',
        stageId: 'stage-zermatt',
        items: [
          wegPunkt({
            id: 'stop-hotel-gebucht',
            kind: 'stay',
            title: 'Hotel Matterhorn',
            dayId: 'day-buchung-1',
            stageId: 'stage-zermatt',
            startsOn: '2027-10-01',
            startsAt: '15:00',
            endsOn: '2027-10-03',
            endsAt: '10:00',
            priceAmount: 640,
            priceCurrency: 'CHF',
            bookingStatus: 'booked',
            bookingSource: 'user',
            bookingConfirmedAt: JETZT,
            bookingUrl: 'https://example.invalid/hotel',
            provider: null,
            externalRef: 'TEST-HOTEL-1',
          }),
        ],
      }),
      tag({
        id: 'day-buchung-2',
        dayIndex: 2,
        dayDate: '2027-10-02',
        stageId: 'stage-zermatt',
      }),
      tag({
        id: 'day-buchung-3',
        dayIndex: 3,
        dayDate: '2027-10-03',
        stageId: 'stage-zermatt',
      }),
    ],
  })
}

/** Offene Strecke ohne Eintrag und mehrdeutige Strecke mit unvollständigem Transfer. */
export function offeneUndMehrdeutigeStrecke(): Trip {
  return basisreise({
    id: 'trip-weg-offen',
    title: 'TEST offene Strecke',
    origin: 'Rom',
    originPlaceId: null,
    stages: [
      etappe({
        id: 'stage-ancona',
        name: 'Ancona',
        position: 1,
        arrivalDate: '2027-11-01',
        departureDate: '2027-11-02',
        placeId: 'place-ancona',
      }),
      etappe({
        id: 'stage-split',
        name: 'Split',
        position: 2,
        arrivalDate: '2027-11-02',
        departureDate: '2027-11-04',
        placeId: 'place-split',
      }),
    ],
    days: [
      tag({
        id: 'day-offen-1',
        dayIndex: 1,
        dayDate: '2027-11-01',
        stageId: 'stage-ancona',
        items: [
          wegPunkt({
            id: 'stop-fahrt-unklar',
            kind: 'transfer',
            title: 'Fahrt ohne Start und Ziel',
            dayId: 'day-offen-1',
            stageId: 'stage-ancona',
            startsOn: '2027-11-01',
            mobilityMode: 'ferry',
            mobilityEvidence: 'user',
          }),
        ],
      }),
      tag({
        id: 'day-offen-2',
        dayIndex: 2,
        dayDate: '2027-11-02',
        stageId: 'stage-split',
      }),
      tag({
        id: 'day-offen-3',
        dayIndex: 3,
        dayDate: '2027-11-03',
        stageId: 'stage-split',
      }),
      tag({
        id: 'day-offen-4',
        dayIndex: 4,
        dayDate: '2027-11-04',
        stageId: 'stage-split',
      }),
    ],
  })
}

/** Verbindung mit Uhrzeiten, aber ohne belegte Wegezeit zwischen Stopps. */
export function fehlendeWegezeit(): Trip {
  return zweiStoppsBekannteOrte()
}
