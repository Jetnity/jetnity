import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { flughafenAusReiseort, type FlughafenAuswahl } from '@/lib/airports/auswahl'
import { hotelZeitraumAusEtappe } from '@/lib/hotels/reisegraph'
import type { Trip, TripStage, TripSummaryStage } from '@/types/trips'

export type Ausflug = {
  name: string
  thema: 'Kultur' | 'Natur' | 'Wasser'
  text: string
  tour?: string
}
type Ziel = {
  flughafen: string | null
  aktivitaeten: Ausflug[]
}

const bangkok: Ziel = {
  flughafen: 'BKK',
  aktivitaeten: [
    {
      name: 'Wat Pho entdecken',
      thema: 'Kultur',
      text: 'Die Tempelanlage und der liegende Buddha in der Altstadt.',
    },
    {
      name: 'Bangkok vom Wasser aus',
      thema: 'Wasser',
      text: 'Die Kanäle von Thonburi und die Ufer des Chao Phraya.',
      tour: 'https://www.getyourguide.com/bangkok-l169/bangkok-before-after-sunset-tour-with-street-food-tasting-t612353/',
    },
    {
      name: 'Abend am Wat Arun',
      thema: 'Kultur',
      text: 'Blick vom östlichen Flussufer auf die Türme des Wat Arun.',
    },
  ],
}
const koChang: Ziel = {
  flughafen: null,
  aktivitaeten: [
    {
      name: 'Klong-Plu-Wasserfall',
      thema: 'Natur',
      text: 'Ein Ausflug in die bewaldete Inselmitte.',
    },
    {
      name: 'White Sand Beach',
      thema: 'Wasser',
      text: 'Der lange Sandstrand im Nordwesten von Ko Chang.',
    },
  ],
}
const phuket: Ziel = {
  flughafen: 'HKT',
  aktivitaeten: [
    {
      name: 'Phukets Altstadt',
      thema: 'Kultur',
      text: 'Historische Häuserzeilen rund um die Thalang Road.',
      tour: 'https://www.getyourguide.com/phuket-city-l187/phuket-full-day-city-tour-with-night-market-t411423/',
    },
    {
      name: 'Die Phang-Nga-Bucht',
      thema: 'Natur',
      text: 'Ein Ausflug ab Phuket zu den Kalksteininseln der Bucht.',
    },
  ],
}

const ziele = new Map<string, Ziel>([
  ['geonames:1609350', bangkok],
  ['geonames:1609348', bangkok],
  ['airport:BKK', bangkok],
  ['airport:DMK', bangkok],
  ['geonames:1611309', koChang],
  ['geonames:1151254', phuket],
  ['airport:HKT', phuket],
])

export function etappenZiel(etappe: Pick<TripSummaryStage, 'name' | 'countryCode' | 'placeId'> | undefined): Ziel | null {
  if (!etappe || (etappe.countryCode && etappe.countryCode !== 'TH')) return null
  const bekannt = ziele.get(etappe.placeId ?? '')
  if (bekannt) return bekannt
  // Legacy trips can have a country and a public destination name without an ID.
  if (etappe.placeId || etappe.countryCode !== 'TH') return null
  switch (etappe.name.trim().toLowerCase()) {
    case 'bangkok':
      return bangkok
    case 'ko chang':
    case 'koh chang':
      return koChang
    case 'phuket':
      return phuket
    default:
      return null
  }
}

export function vorgeschlagenerFlughafen(
  placeId: string | null,
  name: string | null,
  etappe?: TripStage,
): FlughafenAuswahl | null {
  const direkt = flughafenAusReiseort({ placeId, name })
  const iata = direkt?.iata ?? (placeId === 'geonames:2657896' ? 'ZRH' : etappenZiel(etappe)?.flughafen)
  const sichtbar = etappe ? gespeicherteEtappeAnzeigen(etappe) : name
  return iata ? { iata, name: sichtbar && sichtbar !== iata ? sichtbar + ' (' + iata + ')' : iata } : null
}

export function hotelDaten(reise: Trip, etappe?: TripStage) {
  const termine = etappe && hotelZeitraumAusEtappe(reise, etappe)
  return {
    anreise: termine?.checkIn ?? etappe?.arrivalDate ?? '',
    abreise: termine?.checkOut ?? etappe?.departureDate ?? '',
  }
}
