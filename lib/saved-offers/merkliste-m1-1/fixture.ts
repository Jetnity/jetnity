// Synthetische Merklisten-Eingaben für MERKLISTE-M1A.
// Keine echten Konten, keine Provider-Aufrufe, keine Tokens.

export const konkretesHotel = {
  familie: 'konkretes_angebot',
  kategorie: 'stay',
  titel: 'Hotel Paris',
  url: 'https://www.booking.com/hotel/fr/example.html',
  startsOn: '2027-05-20',
  endsOn: '2027-05-25',
} as const

export const konkreterFlug = {
  familie: 'konkretes_angebot',
  kategorie: 'flight',
  titel: 'LX 1234 Zürich–Bangkok',
  url: 'https://www.swiss.com/offer/lx-example',
  startsOn: '2027-05-20',
  endsOn: '2027-05-21',
} as const

export const unterkunftssucheZuerich = {
  familie: 'suche',
  art: 'unterkunftssuche',
  ort: 'Zürich',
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
} as const

export const unterkunftssucheZuerichOhneKoordinaten = {
  ...unterkunftssucheZuerich,
  latitude: null,
  longitude: null,
} as const

export const flugsucheZrhBkk = {
  familie: 'suche',
  art: 'flugsuche',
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

export const flugsucheEinfach = {
  ...flugsucheZrhBkk,
  flugArt: 'einfach',
  rueck: null,
} as const

export const omioZug = {
  familie: 'verbindungshinweis',
  art: 'omio',
  von: 'Zürich',
  nach: 'Mailand',
  datum: '2027-05-20',
  modus: 'train',
} as const

export const omioBus = {
  ...omioZug,
  modus: 'bus',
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

export const staySuchseiteAlsAngebot = {
  ...konkretesHotel,
  url: 'https://www.stay22.com/embed/gm?address=Zuerich',
} as const

export const bookingSuchseiteAlsAngebot = {
  ...konkretesHotel,
  url: 'https://www.booking.com/searchresults.html?ss=Paris',
} as const
