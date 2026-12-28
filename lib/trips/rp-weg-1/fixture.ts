// Vollständig typisierte synthetische Reisen für RP-WEG-P1.
// Keine echten Konten, keine Provider, keine erfundenen Item-Koordinaten.
// Die 17 D0/R1-Szenarien bleiben die fachliche Grundlage, ohne Import aus #1412.

import type { Trip, TripDay, TripItem, TripStage } from '@/types/trips'

const JETZT = '2026-12-27T00:00:00.000Z'

function wegPunkt(teil: Partial<TripItem> & Pick<TripItem, 'id' | 'kind' | 'title'>): TripItem {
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

/** D0-1: zwei Stopps mit bekannten Place-IDs plus zwei Aufenthalte. */
export function zweiStoppsBekannteOrte(): Trip {
  return basisreise({
    id: 'trip-p1-bekannt',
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
      }),
      etappe({
        id: 'stage-bern',
        name: 'Bern',
        position: 2,
        countryCode: 'CH',
        arrivalDate: '2027-05-02',
        departureDate: '2027-05-03',
        placeId: 'place-bern',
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

/** D0-2: Planpunkt ohne eigenen Ort. Titel ist keine Position. */
export function fehlenderOrt(): Trip {
  return basisreise({
    id: 'trip-p1-fehlender-ort',
    title: 'TEST fehlender Ort',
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
            startsAt: '15:00',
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

/** D0-3: leerer Reisetag zwischen zwei belegten Tagen. */
export function leererReisetag(): Trip {
  return basisreise({
    id: 'trip-p1-leer',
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
            startsAt: '09:00',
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
            startsAt: '17:00',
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

/** D0-4 / R1-8: zwei gleichnamige Orte ohne Place-ID. */
export function gleichnamigeOrte(): Trip {
  return basisreise({
    id: 'trip-p1-gleichnamig',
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
            startsAt: '11:00',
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
            startsAt: '10:00',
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

/** D0-5: Nachtzug über Mitternacht. Original bleibt ein Eintrag. */
export function nachtzug(): Trip {
  return basisreise({
    id: 'trip-p1-nachtzug',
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

/** D0-5: Nachtflug über Mitternacht. */
export function nachtflug(): Trip {
  const reise = nachtzug()
  reise.id = 'trip-p1-nachtflug'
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

/** D0-6 / R1-9: bestätigte Buchung mit Preis und Zeit. */
export function bestaetigteBuchung(): Trip {
  return basisreise({
    id: 'trip-p1-buchung',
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

/** D0-7: offene und unklare Strecken. */
export function offeneUndMehrdeutigeStrecke(): Trip {
  return basisreise({
    id: 'trip-p1-offen',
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

/** D0-8: Verbindung mit Uhrzeiten, ohne belegte Wegezeit. */
export function fehlendeWegezeit(): Trip {
  return zweiStoppsBekannteOrte()
}

function zweiTransfersAmTag(
  id: string,
  erster: Partial<TripItem> & Pick<TripItem, 'id' | 'title'>,
  zweiter: Partial<TripItem> & Pick<TripItem, 'id' | 'title'>,
): Trip {
  return basisreise({
    id,
    title: `TEST ${id}`,
    stages: [
      etappe({
        id: 'stage-r1',
        name: 'Basel',
        position: 1,
        arrivalDate: '2027-05-10',
        departureDate: '2027-05-11',
        placeId: 'place-basel',
      }),
    ],
    days: [
      tag({
        id: 'day-r1-1',
        dayIndex: 1,
        dayDate: '2027-05-10',
        stageId: 'stage-r1',
        items: [
          wegPunkt({
            kind: 'transfer',
            dayId: 'day-r1-1',
            stageId: 'stage-r1',
            position: 1,
            startsOn: '2027-05-10',
            startsAt: '09:00',
            mobilityMode: 'transfer',
            mobilityEvidence: 'user',
            ...erster,
          }),
          wegPunkt({
            kind: 'transfer',
            dayId: 'day-r1-1',
            stageId: 'stage-r1',
            position: 2,
            startsOn: '2027-05-10',
            startsAt: '11:00',
            mobilityMode: 'transfer',
            mobilityEvidence: 'user',
            ...zweiter,
          }),
        ],
      }),
      tag({
        id: 'day-r1-2',
        dayIndex: 2,
        dayDate: '2027-05-11',
        stageId: 'stage-r1',
      }),
    ],
  })
}

/** R1-1: Abfahrt bekannt, Ankunft fehlt. */
export function fehlenderAnkunftsort(): Trip {
  return zweiTransfersAmTag(
    'trip-p1-ohne-ankunft',
    {
      id: 'stop-ohne-ziel',
      title: 'Fahrt mit Start ohne Ziel',
      originName: 'Hotel Rhein',
      originPlaceId: 'place-hotel-rhein',
      destinationName: null,
      destinationPlaceId: null,
    },
    {
      id: 'stop-nach-luecke',
      title: 'Weiterfahrt Museum–Park',
      originName: 'Museumscafé',
      originPlaceId: 'place-museumscafe',
      destinationName: 'Park am Rhein',
      destinationPlaceId: 'place-park-rhein',
    },
  )
}

/** R1-2: Ankunft bekannt, Abfahrt fehlt. */
export function fehlenderAbfahrtsort(): Trip {
  return zweiTransfersAmTag(
    'trip-p1-ohne-abfahrt',
    {
      id: 'stop-mit-ziel',
      title: 'Fahrt Hotel–Museum',
      originName: 'Hotel Rhein',
      originPlaceId: 'place-hotel-rhein',
      destinationName: 'Kunstmuseum',
      destinationPlaceId: 'place-kunstmuseum',
    },
    {
      id: 'stop-ohne-start',
      title: 'Fahrt ohne Start mit Ziel',
      originName: null,
      originPlaceId: null,
      destinationName: 'Park am Rhein',
      destinationPlaceId: 'place-park-rhein',
    },
  )
}

/** R1-3: strukturierter Flug mit eigener Abflugzeit. */
export function strukturierterFlug(): Trip {
  return basisreise({
    id: 'trip-p1-strukturflug',
    title: 'TEST strukturierter Flug',
    stages: [
      etappe({
        id: 'stage-flug',
        name: 'Los Angeles',
        position: 1,
        arrivalDate: '2027-01-01',
        departureDate: '2027-01-02',
        placeId: 'place-lax',
      }),
    ],
    days: [
      tag({
        id: 'day-flug-1',
        dayIndex: 1,
        dayDate: '2027-01-01',
        stageId: 'stage-flug',
        items: [
          wegPunkt({
            id: 'stop-frueh',
            kind: 'activity',
            title: 'Früher Termin',
            dayId: 'day-flug-1',
            stageId: 'stage-flug',
            position: 1,
            startsOn: '2027-01-01',
            startsAt: '10:00',
          }),
          wegPunkt({
            id: 'stop-strukturflug',
            kind: 'flight',
            title: 'NRT–LAX',
            dayId: 'day-flug-1',
            stageId: 'stage-flug',
            position: 2,
            startsOn: '2027-01-01',
            startsAt: '12:34',
            originName: 'Tokio',
            destinationName: 'Los Angeles',
            originPlaceId: 'place-nrt',
            destinationPlaceId: 'place-lax',
            routeItinerary: {
              v: 1,
              type: 'flight_route_itinerary',
              legs: [{
                segments: [{
                  origin: { airportCode: 'NRT', city: 'Tokio', countryCode: 'JP', country: 'Japan' },
                  destination: { airportCode: 'LAX', city: 'Los Angeles', countryCode: 'US', country: 'USA' },
                  departureDate: '2027-01-02',
                  departureTime: '00:30',
                  arrivalDate: '2027-01-01',
                  arrivalTime: '18:30',
                }],
              }],
            },
          }),
        ],
      }),
      tag({
        id: 'day-flug-2',
        dayIndex: 2,
        dayDate: '2027-01-02',
        stageId: 'stage-flug',
      }),
    ],
  })
}

/** R1-4: Eintrag nur mit Endzeit. */
export function nurEndzeit(): Trip {
  return basisreise({
    id: 'trip-p1-endzeit',
    title: 'TEST nur Endzeit',
    stages: [
      etappe({
        id: 'stage-endzeit',
        name: 'Bern',
        position: 1,
        arrivalDate: '2027-01-01',
        departureDate: '2027-01-02',
        placeId: 'place-bern',
      }),
    ],
    days: [
      tag({
        id: 'day-endzeit-1',
        dayIndex: 1,
        dayDate: '2027-01-01',
        stageId: 'stage-endzeit',
        items: [
          wegPunkt({
            id: 'stop-nur-ende',
            kind: 'activity',
            title: 'Nur Ende',
            dayId: 'day-endzeit-1',
            stageId: 'stage-endzeit',
            position: 1,
            startsOn: '2027-01-01',
            endsAt: '17:00',
          }),
          wegPunkt({
            id: 'stop-mit-start',
            kind: 'activity',
            title: 'Mit Start',
            dayId: 'day-endzeit-1',
            stageId: 'stage-endzeit',
            position: 2,
            startsOn: '2027-01-01',
            startsAt: '10:00',
          }),
        ],
      }),
      tag({
        id: 'day-endzeit-2',
        dayIndex: 2,
        dayDate: '2027-01-02',
        stageId: 'stage-endzeit',
      }),
    ],
  })
}

/** R1-5: ungültige Uhrzeit und ungültiges Datum. */
export function ungueltigeZeitOderDatum(): Trip {
  return basisreise({
    id: 'trip-p1-ungueltig',
    title: 'TEST ungültige Angabe',
    stages: [
      etappe({
        id: 'stage-ungueltig',
        name: 'Genf',
        position: 1,
        arrivalDate: '2027-02-01',
        departureDate: '2027-02-02',
        placeId: 'place-genf',
      }),
    ],
    days: [
      tag({
        id: 'day-ungueltig-1',
        dayIndex: 1,
        dayDate: '2027-02-29',
        stageId: 'stage-ungueltig',
        items: [
          wegPunkt({
            id: 'stop-ungueltige-zeit',
            kind: 'activity',
            title: 'Ungültige Zeit',
            dayId: 'day-ungueltig-1',
            stageId: 'stage-ungueltig',
            startsOn: '2027-02-01',
            startsAt: '25:17',
          }),
          wegPunkt({
            id: 'stop-nach-ungueltig',
            kind: 'transfer',
            title: 'Weiterfahrt nach ungültiger Zeit',
            dayId: 'day-ungueltig-1',
            stageId: 'stage-ungueltig',
            position: 2,
            startsOn: '2027-02-01',
            startsAt: '16:00',
            originName: 'Genf',
            destinationName: 'Lausanne',
            originPlaceId: 'place-genf',
            destinationPlaceId: 'place-lausanne',
            mobilityMode: 'rail',
            mobilityEvidence: 'user',
          }),
        ],
      }),
      tag({
        id: 'day-ungueltig-2',
        dayIndex: 2,
        dayDate: '2027-02-02',
        stageId: 'stage-ungueltig',
      }),
    ],
  })
}

/** R1-6: mehr als drei Einträge an einem Tag. */
export function mehrAlsDreiEintraege(): Trip {
  return basisreise({
    id: 'trip-p1-vier',
    title: 'TEST vier Einträge',
    stages: [
      etappe({
        id: 'stage-vier',
        name: 'Luzern',
        position: 1,
        arrivalDate: '2027-03-01',
        departureDate: '2027-03-02',
        placeId: 'place-luzern',
      }),
    ],
    days: [
      tag({
        id: 'day-vier-1',
        dayIndex: 1,
        dayDate: '2027-03-01',
        stageId: 'stage-vier',
        items: [
          wegPunkt({ id: 'stop-vier-1', kind: 'activity', title: 'Eins', dayId: 'day-vier-1', stageId: 'stage-vier', position: 1, startsOn: '2027-03-01', startsAt: '08:00' }),
          wegPunkt({ id: 'stop-vier-2', kind: 'activity', title: 'Zwei', dayId: 'day-vier-1', stageId: 'stage-vier', position: 2, startsOn: '2027-03-01', startsAt: '10:00' }),
          wegPunkt({ id: 'stop-vier-3', kind: 'activity', title: 'Drei', dayId: 'day-vier-1', stageId: 'stage-vier', position: 3, startsOn: '2027-03-01', startsAt: '12:00' }),
          wegPunkt({ id: 'stop-vier-4', kind: 'activity', title: 'Vier', dayId: 'day-vier-1', stageId: 'stage-vier', position: 4, startsOn: '2027-03-01', startsAt: '15:00' }),
        ],
      }),
      tag({
        id: 'day-vier-2',
        dayIndex: 2,
        dayDate: '2027-03-02',
        stageId: 'stage-vier',
      }),
    ],
  })
}

/** R1-7: zwei Aufenthalte mit derselben Place-ID, verschiedenen Etappen-IDs. */
export function wiederholterAufenthalt(): Trip {
  return basisreise({
    id: 'trip-p1-wiederholt',
    title: 'TEST wiederholter Aufenthalt',
    origin: 'Zürich',
    originPlaceId: 'place-zrh',
    stages: [
      etappe({
        id: 'stage-basel-1',
        name: 'Basel',
        position: 1,
        arrivalDate: '2027-04-01',
        departureDate: '2027-04-02',
        placeId: 'place-basel',
      }),
      etappe({
        id: 'stage-bern',
        name: 'Bern',
        position: 2,
        arrivalDate: '2027-04-02',
        departureDate: '2027-04-03',
        placeId: 'place-bern',
      }),
      etappe({
        id: 'stage-basel-2',
        name: 'Basel',
        position: 3,
        arrivalDate: '2027-04-03',
        departureDate: '2027-04-04',
        placeId: 'place-basel',
      }),
    ],
    days: [
      tag({ id: 'day-wdh-1', dayIndex: 1, dayDate: '2027-04-01', stageId: 'stage-basel-1' }),
      tag({ id: 'day-wdh-2', dayIndex: 2, dayDate: '2027-04-02', stageId: 'stage-bern' }),
      tag({ id: 'day-wdh-3', dayIndex: 3, dayDate: '2027-04-03', stageId: 'stage-basel-2' }),
      tag({ id: 'day-wdh-4', dayIndex: 4, dayDate: '2027-04-04', stageId: 'stage-basel-2' }),
    ],
  })
}

/** P1: ungültige Chronologie durch doppelte Tageskennung. */
export function ungueltigeChronologie(): Trip {
  const reise = zweiStoppsBekannteOrte()
  reise.id = 'trip-p1-chronologie'
  reise.days[2] = { ...reise.days[2]!, id: 'day-bekannt-1' }
  return reise
}

/** P1: gebuchte Fahrt ohne Place-IDs. Buchung und Ortsdiagnose bleiben getrennt. */
export function gebuchtOhneOrtsidentitaet(): Trip {
  return basisreise({
    id: 'trip-p1-buchung-ohne-ort',
    title: 'TEST Buchung ohne Ortsidentität',
    stages: [
      etappe({
        id: 'stage-basel',
        name: 'Basel',
        position: 1,
        arrivalDate: '2027-05-01',
        departureDate: '2027-05-02',
        placeId: null,
      }),
      etappe({
        id: 'stage-bern',
        name: 'Bern',
        position: 2,
        arrivalDate: '2027-05-02',
        departureDate: '2027-05-03',
        placeId: null,
      }),
    ],
    days: [
      tag({
        id: 'day-buch-ort-1',
        dayIndex: 1,
        dayDate: '2027-05-01',
        stageId: 'stage-basel',
      }),
      tag({
        id: 'day-buch-ort-2',
        dayIndex: 2,
        dayDate: '2027-05-02',
        stageId: 'stage-bern',
        items: [
          wegPunkt({
            id: 'stop-bahn-ohne-ort',
            kind: 'transfer',
            title: 'Bahn ohne Place-ID',
            dayId: 'day-buch-ort-2',
            stageId: 'stage-bern',
            startsOn: '2027-05-02',
            startsAt: '08:10',
            originName: 'Basel',
            destinationName: 'Bern',
            originPlaceId: null,
            destinationPlaceId: null,
            mobilityMode: 'rail',
            mobilityEvidence: 'user',
            bookingStatus: 'booked',
            bookingSource: 'user',
            bookingConfirmedAt: JETZT,
            priceAmount: 42,
            priceCurrency: 'CHF',
          }),
        ],
      }),
      tag({
        id: 'day-buch-ort-3',
        dayIndex: 3,
        dayDate: '2027-05-03',
        stageId: 'stage-bern',
      }),
    ],
  })
}

function zweiMobilitaetenAmTag(
  id: string,
  dayDate: string | null,
  erster: Partial<TripItem> & Pick<TripItem, 'id' | 'title'>,
  zweiter: Partial<TripItem> & Pick<TripItem, 'id' | 'title'>,
): Trip {
  return basisreise({
    id,
    title: `TEST ${id}`,
    stages: [
      etappe({
        id: 'stage-zeit',
        name: 'Basel',
        position: 1,
        arrivalDate: dayDate,
        departureDate: dayDate,
        placeId: 'place-basel',
      }),
    ],
    days: [
      tag({
        id: 'day-zeit-1',
        dayIndex: 1,
        dayDate,
        stageId: 'stage-zeit',
        items: [
          wegPunkt({
            kind: 'transfer',
            dayId: 'day-zeit-1',
            stageId: 'stage-zeit',
            position: 1,
            mobilityMode: 'transfer',
            mobilityEvidence: 'user',
            originName: 'Hotel Rhein',
            destinationName: 'Kunstmuseum',
            originPlaceId: 'place-hotel-rhein',
            destinationPlaceId: 'place-kunstmuseum',
            ...erster,
          }),
          wegPunkt({
            kind: 'transfer',
            dayId: 'day-zeit-1',
            stageId: 'stage-zeit',
            position: 2,
            mobilityMode: 'transfer',
            mobilityEvidence: 'user',
            originName: 'Museumscafé',
            destinationName: 'Park am Rhein',
            originPlaceId: 'place-museumscafe',
            destinationPlaceId: 'place-park-rhein',
            ...zweiter,
          }),
        ],
      }),
    ],
  })
}

/** G01: nachfolgender Eintrag nur mit Endzeit. */
export function nurEndzeitBeimNachfolger(): Trip {
  return zweiMobilitaetenAmTag(
    'trip-p1-g01',
    '2027-05-20',
    {
      id: 'stop-g01-vor',
      title: 'Fahrt mit Start und Ende',
      startsOn: '2027-05-20',
      startsAt: '09:00',
      endsOn: '2027-05-20',
      endsAt: '09:20',
    },
    {
      id: 'stop-g01-nach',
      title: 'Nur Ende',
      startsOn: '2027-05-20',
      startsAt: null,
      endsOn: '2027-05-20',
      endsAt: '17:00',
    },
  )
}

/** G02: fehlendes Tagesdatum. */
export function fehlendesTagesdatum(): Trip {
  return zweiMobilitaetenAmTag(
    'trip-p1-g02',
    null,
    {
      id: 'stop-g02-vor',
      title: 'Fahrt ohne Tagesdatum',
      startsOn: '2027-05-21',
      startsAt: '09:00',
      endsOn: '2027-05-21',
      endsAt: '09:20',
    },
    {
      id: 'stop-g02-nach',
      title: 'Weiterfahrt ohne Tagesdatum',
      startsOn: '2027-05-21',
      startsAt: '12:00',
      endsOn: '2027-05-21',
      endsAt: '12:15',
    },
  )
}

/** G03: vorhergehender Eintrag ohne Endzeit. */
export function fehlendeEndzeitBeimVorgaenger(): Trip {
  return zweiMobilitaetenAmTag(
    'trip-p1-g03',
    '2027-05-22',
    {
      id: 'stop-g03-vor',
      title: 'Fahrt ohne Endzeit',
      startsOn: '2027-05-22',
      startsAt: '09:00',
      endsOn: '2027-05-22',
      endsAt: null,
    },
    {
      id: 'stop-g03-nach',
      title: 'Weiterfahrt mit Start',
      startsOn: '2027-05-22',
      startsAt: '12:00',
      endsOn: '2027-05-22',
      endsAt: '12:15',
    },
  )
}

/** G04: überlappende lokale Uhrzeiten. */
export function ueberlappendeZeiten(): Trip {
  return zweiMobilitaetenAmTag(
    'trip-p1-g04',
    '2027-05-23',
    {
      id: 'stop-g04-vor',
      title: 'Lange Fahrt',
      startsOn: '2027-05-23',
      startsAt: '09:00',
      endsOn: '2027-05-23',
      endsAt: '12:00',
    },
    {
      id: 'stop-g04-nach',
      title: 'Überlappende Weiterfahrt',
      startsOn: '2027-05-23',
      startsAt: '11:00',
      endsOn: '2027-05-23',
      endsAt: '11:20',
    },
  )
}

/** G05: Etappenkennungen mit Doppelpunkt machen `connection:a:b:c` mehrdeutig. */
export function mehrdeutigeKantenkennung(): Trip {
  return basisreise({
    id: 'trip-p1-g05-kennung',
    title: 'TEST mehrdeutige Kantenkennung',
    origin: 'Zürich',
    originPlaceId: 'place-zrh',
    stages: [
      etappe({
        id: 'a:b',
        name: 'Ort A',
        position: 1,
        arrivalDate: '2027-08-10',
        departureDate: '2027-08-11',
        placeId: 'place-a',
      }),
      etappe({
        id: 'c',
        name: 'Ort C',
        position: 2,
        arrivalDate: '2027-08-11',
        departureDate: '2027-08-12',
        placeId: 'place-c',
      }),
      etappe({
        id: 'a',
        name: 'Ort A2',
        position: 3,
        arrivalDate: '2027-08-12',
        departureDate: '2027-08-13',
        placeId: 'place-a2',
      }),
      etappe({
        id: 'b:c',
        name: 'Ort BC',
        position: 4,
        arrivalDate: '2027-08-13',
        departureDate: '2027-08-14',
        placeId: 'place-bc',
      }),
    ],
    days: [
      tag({ id: 'day-g05-1', dayIndex: 1, dayDate: '2027-08-10', stageId: 'a:b' }),
      tag({ id: 'day-g05-2', dayIndex: 2, dayDate: '2027-08-11', stageId: 'c' }),
      tag({ id: 'day-g05-3', dayIndex: 3, dayDate: '2027-08-12', stageId: 'a' }),
      tag({ id: 'day-g05-4', dayIndex: 4, dayDate: '2027-08-13', stageId: 'b:c' }),
      tag({ id: 'day-g05-5', dayIndex: 5, dayDate: '2027-08-14', stageId: 'b:c' }),
    ],
  })
}

/** G06: Flug ohne Routenbeleg, nur über das Datum zugeordnet. */
export function flugNurUeberDatum(): Trip {
  return basisreise({
    id: 'trip-p1-g06',
    title: 'TEST Flug nur Datum',
    origin: 'Zürich',
    originPlaceId: 'place-zrh',
    stages: [
      etappe({
        id: 'stage-genf',
        name: 'Genf',
        position: 1,
        arrivalDate: '2027-07-01',
        departureDate: '2027-07-02',
        placeId: 'place-genf',
      }),
    ],
    days: [
      tag({
        id: 'day-g06-1',
        dayIndex: 1,
        dayDate: '2027-07-01',
        stageId: 'stage-genf',
        items: [
          wegPunkt({
            id: 'stop-g06-flug',
            kind: 'flight',
            title: 'Flug ohne Route',
            dayId: 'day-g06-1',
            stageId: 'stage-genf',
            startsOn: '2027-07-01',
            startsAt: '08:00',
            bookingStatus: 'booked',
            bookingSource: 'user',
            bookingConfirmedAt: JETZT,
          }),
        ],
      }),
      tag({
        id: 'day-g06-2',
        dayIndex: 2,
        dayDate: '2027-07-02',
        stageId: 'stage-genf',
      }),
    ],
  })
}

/** G07: Tagesindex und Kalenderdatum laufen auseinander. */
export function abweichendeDatumsfolge(): Trip {
  return basisreise({
    id: 'trip-p1-g07',
    title: 'TEST abweichende Datumsfolge',
    stages: [
      etappe({
        id: 'stage-g07',
        name: 'Bern',
        position: 1,
        arrivalDate: '2027-05-01',
        departureDate: '2027-05-03',
        placeId: 'place-bern',
      }),
    ],
    days: [
      tag({
        id: 'day-g07-index-1',
        dayIndex: 1,
        dayDate: '2027-05-03',
        stageId: 'stage-g07',
      }),
      tag({
        id: 'day-g07-index-2',
        dayIndex: 2,
        dayDate: '2027-05-01',
        stageId: 'stage-g07',
      }),
    ],
  })
}

/** R2-2: Endpunktdaten fehlen und dürfen nicht durch das Tagesdatum ersetzt werden. */
export function fehlendesEndpunktdatum(): Trip {
  return zweiMobilitaetenAmTag(
    'trip-p1-r2-endpunktdatum',
    '2027-05-24',
    {
      id: 'stop-r2-vor',
      title: 'Fahrt ohne Enddatum',
      startsOn: '2027-05-24',
      startsAt: '09:00',
      endsOn: null,
      endsAt: '09:20',
    },
    {
      id: 'stop-r2-nach',
      title: 'Weiterfahrt ohne Startdatum',
      startsOn: null,
      startsAt: '12:00',
      endsOn: '2027-05-24',
      endsAt: '12:15',
    },
  )
}

/** R2-4: doppelte Etappenkennung macht die Kantenreferenz widersprüchlich. */
export function widerspruechlicheKantenidentitaet(): Trip {
  return basisreise({
    id: 'trip-p1-r2-kante',
    title: 'TEST widersprüchliche Kantenidentität',
    origin: 'Zürich',
    originPlaceId: 'place-zrh',
    stages: [
      etappe({
        id: 'stage-dup',
        name: 'Basel',
        position: 1,
        arrivalDate: '2027-09-01',
        departureDate: '2027-09-02',
        placeId: 'place-basel',
      }),
      etappe({
        id: 'stage-dup',
        name: 'Basel Kopie',
        position: 2,
        arrivalDate: '2027-09-02',
        departureDate: '2027-09-03',
        placeId: 'place-basel-kopie',
      }),
      etappe({
        id: 'stage-bern',
        name: 'Bern',
        position: 3,
        arrivalDate: '2027-09-03',
        departureDate: '2027-09-04',
        placeId: 'place-bern',
      }),
    ],
    days: [
      tag({ id: 'day-r2-1', dayIndex: 1, dayDate: '2027-09-01', stageId: 'stage-dup' }),
      tag({ id: 'day-r2-2', dayIndex: 2, dayDate: '2027-09-02', stageId: 'stage-dup' }),
      tag({
        id: 'day-r2-3',
        dayIndex: 3,
        dayDate: '2027-09-03',
        stageId: 'stage-bern',
        items: [
          wegPunkt({
            id: 'stop-r2-bahn',
            kind: 'transfer',
            title: 'Bahn mit Buchung',
            dayId: 'day-r2-3',
            stageId: 'stage-bern',
            startsOn: '2027-09-03',
            startsAt: '08:10',
            originName: 'Basel Kopie',
            destinationName: 'Bern',
            originPlaceId: 'place-basel-kopie',
            destinationPlaceId: 'place-bern',
            mobilityMode: 'rail',
            mobilityEvidence: 'user',
            bookingStatus: 'booked',
            bookingSource: 'user',
            bookingConfirmedAt: JETZT,
          }),
        ],
      }),
      tag({ id: 'day-r2-4', dayIndex: 4, dayDate: '2027-09-04', stageId: 'stage-bern' }),
    ],
  })
}

export function allePunkte(reise: Trip): TripItem[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
}
