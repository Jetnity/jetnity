#!/usr/bin/env node
/**
 * MERKLISTE-M0-SYNC-2: repository inventory of the six Organisieren paths.
 * Reads files only. Writes only to nachweise/sync-1fd7803c/.
 * Historical evidence under nachweise/ and nachweise/sync-5fac559a/ stays unchanged.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'nachweise/sync-1fd7803c')
const BASIS = '1fd7803ca547f86f4025fe38d3e5808938a61878'
const ALTBASIS = '5fac559aa4b5518e31669dc6235618b06bfac33a'
const AUSGANGS_HEAD = '01f2469c80c3d469e5069d76563c1d5e12ecd1b2'
const MERGE_COMMIT = '306d4cda13cd50c55ff4d0a8d5a8de9bcaf6ca62'

function lesen(rel) {
  return readFileSync(join(ROOT, rel), 'utf8')
}

function zeile(rel, nadel) {
  const zeilen = lesen(rel).split('\n')
  const treffer = []
  for (let i = 0; i < zeilen.length; i++) {
    if (zeilen[i].includes(nadel)) treffer.push(i + 1)
  }
  return treffer
}

function muss(rel, nadel) {
  const treffer = zeile(rel, nadel)
  if (!treffer.length) throw new Error(`Inventar fehlt: ${rel} enthält nicht ${JSON.stringify(nadel)}`)
  return { datei: rel, nadel, zeilen: treffer }
}

const pruefungen = [
  muss('components/trips/organisieren/Organisieren.tsx', "key: 'fluege'"),
  muss('components/trips/organisieren/Organisieren.tsx', "key: 'unterkunft'"),
  muss('components/trips/organisieren/Organisieren.tsx', "key: 'aktivitaeten'"),
  muss('components/trips/organisieren/Organisieren.tsx', "key: 'mietwagen'"),
  muss('components/trips/organisieren/Organisieren.tsx', "key: 'verbindungen'"),
  muss('components/trips/organisieren/Organisieren.tsx', '<Flugsuche'),
  muss('components/trips/organisieren/Organisieren.tsx', '<Hotelsuche'),
  muss('components/trips/organisieren/Organisieren.tsx', '<Aktivitaeten'),
  muss('components/trips/organisieren/Organisieren.tsx', '<OmioImReiseplan'),
  muss('components/trips/organisieren/Organisieren.tsx', '<DiscoverCarsMietwagen'),
  muss('components/trips/rental/DiscoverCarsMietwagen.tsx', 'RentalHeart'),
  muss('components/saved-offers/RentalHeart.tsx', 'saveRentalOffer'),
  muss('lib/saved-offers/actions.ts', 'export async function saveRentalOffer'),
  muss('lib/saved-offers/actions.ts', 'createRentalSearch(key).detail'),
  muss('lib/providers/discovercars/search/contract.ts', 'offer_id:'),
  muss('components/trips/organisieren/Aktivitaeten.tsx', 'AktivitaetHerz'),
  muss('components/trips/AktivitaetKarte.tsx', 'AktivitaetHerz'),
  muss('components/trips/AktivitaetenBereich.tsx', 'ViatorWidgetAktivitaeten'),
  muss('components/trips/AktivitaetenBereich.tsx', 'GetYourGuideAktivitaeten'),
  muss('components/trips/ViatorWidgetAktivitaeten.tsx', 'Kein natives API-Angebot'),
  muss('lib/saved-offers/aktivitaet.ts', 'Das Herz merkt nur und entfernt nie'),
  muss('components/trips/organisieren/Stay22Ergebnisse.tsx', 'stay22Rahmen'),
  muss('lib/providers/stay22/suche.ts', 'https://www.stay22.com/embed/gm'),
  muss('components/trips/organisieren/fluege/Flugergebnisse.tsx', 'flugRahmen'),
  muss('lib/providers/travelpayouts/suche.ts', "url.searchParams.set('flightSearch'"),
  muss('components/trips/organisieren/fluege/BookingFlugsuche.tsx', 'BOOKING_FLUG_PARTNERLINK'),
  muss('components/trips/organisieren/omio/OmioVergleich.tsx', "const merkenKey = 'jetnity:verbindungen:v1:'"),
  muss('components/trips/organisieren/omio/OmioVergleich.tsx', 'localStorage.setItem'),
  muss('lib/providers/omio/katalog.ts', 'export function partnerlink'),
  muss('components/trips/organisieren/omio/Fahrplan.tsx', 'TimetableDetails'),
  muss('components/trips/TwelveGoTimetable.tsx', 'Bei 12Go prüfen'),
  muss('lib/providers/twelve-go/timetable/schema.ts', 'export function timetableLink'),
  muss('lib/saved-offers/contract.ts', 'export function safeOfferUrl'),
  muss('lib/saved-offers/contract.ts', 'searchresults'),
  muss('supabase/migrations/20261113173644_saved_offers.sql', 'create table public.saved_offers'),
  muss('supabase/migrations/20261113173644_saved_offers.sql', "source in ('manual', 'discovercars')"),
  muss('lib/saved-offers/evidence.ts', 'Aktueller Preis und Verfügbarkeit nicht geprüft'),
  muss('lib/trips/gastspeicher.ts', "const SCHLUESSEL_AKTIV = 'jetnity:reise:v3'"),
  muss('lib/trips/aktionen.ts', 'export async function gastreiseUebernehmen'),
  muss('components/saved-offers/ManualOffer.tsx', 'Der Link führt nicht nur zu einer allgemeinen Suche.'),
  muss('DECISIONS.md', 'ADR-0277'),
  muss('DECISIONS.md', 'Ein Herz neben den eingebetteten Flug-, Hotel- und Aktivitätslisten'),
  muss('DESIGN_SYSTEM.md', 'Aktivitäten und Mietwagen liegen im Konto, Verbindungen auf dem Gerät'),
]

const inventar = {
  auftrag: 'MERKLISTE-M0-SYNC-2',
  basis: BASIS,
  altbasis: ALTBASIS,
  ausgangsHead: AUSGANGS_HEAD,
  mergeCommit: MERGE_COMMIT,
  pruefungen,
  organisierenOberflaeche: {
    bestandInOrganisieren: false,
    suchpfadeUnveraendert: true,
    hinweis: 'Die sechs Suchpfade bleiben dieselben Komponenten. #1413 ändert nur den Stay22-Browsernachweis, nicht Stay22Ergebnisse.',
  },
  pfade: {
    mietwagen: {
      eigeneAngebotsobjekte: true,
      herz: 'Konto, umschaltbar, DiscoverCars offer_id',
      iframeNurBeiAusfall: true,
    },
    aktivitaeten: {
      eigeneAngebotsobjekte: 'Viator-Karten und Ideen mit Tour-Link; Widgets ohne Herz',
      herz: 'Konto, merkt nur, entfernt nicht',
    },
    unterkunft: {
      eigeneAngebotsobjekte: false,
      inhalt: 'Stay22-iFrame; Suchkontext liegt in Stay22Suche',
    },
    fluege: {
      eigeneAngebotsobjekte: false,
      inhalt: 'Travelpayouts-iFrame oder Booking.com-Linkout; Suchparameter in FlugSuchauftrag',
    },
    omio: {
      eigeneAngebotsobjekte: 'Katalog-Richtwerte je Modus, keine konkrete Abfahrt',
      herz: 'nur localStorage je Reise, ein Modus je Strecke',
    },
    zwoelfGo: {
      eigeneAngebotsobjekte: 'Fahrplan-Karten je Verkehrsmittel, allgemeiner Streckenfahrplan',
      herz: false,
    },
  },
}

mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'inventar.json'), JSON.stringify(inventar, null, 2) + '\n')
console.log(`Inventar: ${pruefungen.length} Pflichtnadeln gefunden.`)
