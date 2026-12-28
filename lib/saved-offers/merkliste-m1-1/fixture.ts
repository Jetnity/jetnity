// Synthetische Merklisten-Eingaben für MERKLISTE-M1A.
// Keine echten Konten, keine Provider-Aufrufe, keine Tokens.

export const konkretesHotel = {
  familie: 'konkretes_angebot',
  kategorie: 'stay',
  titel: 'Hotel Paris',
  url: 'https://www.booking.com/hotel/fr/example.html',
  source: 'manual',
  startsOn: '2027-05-20',
  endsOn: '2027-05-25',
  startsAt: null,
  endsAt: null,
} as const

export const konkreterFlug = {
  familie: 'konkretes_angebot',
  kategorie: 'flight',
  titel: 'LX 1234 Zürich–Bangkok',
  url: 'https://www.swiss.com/offer/lx-example',
  source: 'manual',
  startsOn: '2027-05-20',
  endsOn: '2027-05-21',
  startsAt: null,
  endsAt: null,
} as const

export const konkreteAktivitaet = {
  familie: 'konkretes_angebot',
  kategorie: 'activity',
  titel: 'Altstadtführung',
  url: 'https://www.viator.com/tours/zurich/example',
  source: 'manual',
  startsOn: null,
  endsOn: null,
  startsAt: null,
  endsAt: null,
} as const

export const konkreterMietwagen = {
  familie: 'konkretes_angebot',
  kategorie: 'rental_car',
  titel: 'Kompaktwagen',
  url: 'https://www.discovercars.com/offer/example-car',
  source: 'discovercars',
  offerId: 'car-one',
  startsOn: '2027-05-20',
  endsOn: '2027-05-25',
  startsAt: '10:00',
  endsAt: '10:00',
} as const

export const unterkunftssucheZuerich = {
  familie: 'suche',
  art: 'unterkunftssuche',
  ort: 'Zürich',
  adresse: 'Zürich, Schweiz',
  anreise: '2027-05-20',
  abreise: '2027-05-25',
  erwachsene: 2,
  kinder: 0,
  zimmer: 1,
  waehrung: 'CHF',
  sterne: 0,
  bewertung: 0,
  preisdarstellung: 'total',
  latitude: 47.3769,
  longitude: 8.5417,
  umgebung: false,
} as const

export const unterkunftssucheZuerichOhneKoordinaten = {
  ...unterkunftssucheZuerich,
  latitude: null,
  longitude: null,
} as const

export const unterkunftssucheZuerichAndereAdresse = {
  ...unterkunftssucheZuerich,
  adresse: 'Zürich Flughafen, Schweiz',
} as const

export const omioKatalogOrte = [
  { id: '373297', name: 'Zürich', country: 'CH', lat: 47.38, lng: 8.54 },
  { id: '388252', name: 'Mailand', country: 'IT', lat: 45.46, lng: 9.19 },
  { id: '999001', name: 'Zürich', country: 'US', lat: 41.0, lng: -81.0 },
] as const

export const flugsucheZrhBkk = {
  familie: 'suche',
  art: 'flugsuche',
  suchweg: 'travelpayouts',
  flugArt: 'retour',
  von: 'ZRH',
  nach: 'BKK',
  rueckflugAb: null,
  hin: '2027-05-20',
  rueck: '2027-06-03',
  erwachsene: 2,
  kinder: 0,
  babys: 0,
  kabine: 'economy',
} as const

export const bookingFlugsucheZrhBkk = {
  familie: 'suche',
  art: 'flugsuche',
  suchweg: 'booking',
  flugArt: 'retour',
  von: 'ZRH',
  nach: 'BKK',
  rueckflugAb: null,
  hin: '2027-05-20',
  rueck: '2027-06-03',
  gaeste: 2,
  kabine: 'economy',
  direkt: false,
  waehrung: 'CHF',
} as const

export const flugsucheEinfach = {
  ...flugsucheZrhBkk,
  flugArt: 'einfach',
  rueck: null,
} as const

export const omioZug = {
  familie: 'verbindungshinweis',
  art: 'omio',
  vonId: '373297',
  nachId: '388252',
  von: 'Zürich',
  nach: 'Mailand',
  datum: '2027-05-20',
  modus: 'train',
} as const

export const omioRegister = {
  date: '2026-11-09',
  publisher: '8110171',
  places: omioKatalogOrte,
} as const

export const omioBus = {
  ...omioZug,
  modus: 'bus',
} as const

export const omioZuerichUs = {
  ...omioZug,
  vonId: '999001',
  von: 'Zürich',
} as const

export const twelveGoZug = {
  familie: 'verbindungshinweis',
  art: 'twelve_go',
  land: 'TH',
  von: 'Bangkok',
  nach: 'Phuket',
  modus: 'train',
  vonPlaceId: 'geonames:1609350',
  nachPlaceId: 'geonames:1151254',
} as const

export const twelveGoBus = {
  ...twelveGoZug,
  modus: 'bus',
} as const

export const twelveGoKohChang = {
  familie: 'verbindungshinweis',
  art: 'twelve_go',
  land: 'TH',
  von: 'Bangkok',
  nach: 'Ko Chang',
  modus: 'ferry',
  vonPlaceId: 'geonames:1609350',
  nachPlaceId: 'geonames:1611309',
} as const

export const staySuchseiteAlsAngebot = {
  ...konkretesHotel,
  url: 'https://www.stay22.com/embed/gm?address=Zuerich',
} as const

export const bookingSuchseiteAlsAngebot = {
  ...konkretesHotel,
  url: 'https://www.booking.com/searchresults.html?ss=Paris',
} as const

export const omioStreckeAlsAngebot = {
  ...konkretesHotel,
  kategorie: 'transfer',
  titel: 'Omio Zürich–Mailand',
  url: 'https://www.omio.com/links/626fa8a9-f982-43d0-ace9-9a13f6b14612',
} as const

export const twelveGoStreckeAlsAngebot = {
  ...konkretesHotel,
  kategorie: 'transfer',
  titel: '12Go Bangkok–Phuket',
  url: 'https://12go.asia/de/train/bangkok/phuket?z=17323861&curr=CHF',
} as const

export const discovercarsAlsFlug = {
  ...konkreterMietwagen,
  kategorie: 'flight',
} as const

export function ausdruecklich(eintrag: unknown) {
  return { ausdruecklich: true as const, eintrag }
}
