// Repository-Inventar für RP-WEG-D0. Liest nur bestehende Module.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { mobilitaetsAbdeckung } from '@/lib/mobility/kanten'
import { reiseKarteninhalt } from '@/lib/maps/reisekarte'
import { ROUTES_WEG_KOSTENVERTRAG_FREIGEGEBEN } from '@/lib/maps/routes-kostenvertrag'
import { tripMapStops } from '@/lib/maps/trip-map'
import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import { planStrecken } from '@/lib/trips/reiseplan'
import { routeModell } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import type { TripItem } from '@/types/trips'

import { zweiStoppsBekannteOrte } from './fixture'

const ROOT = process.cwd()

function quelle(pfad: string): string {
  return readFileSync(join(ROOT, pfad), 'utf8')
}

function enthaelt(pfad: string, muster: string): boolean {
  return quelle(pfad).includes(muster)
}

export type InventarBefund = {
  feld: string
  datei: string
  beobachtung: string
}

export function inventarLesen(): InventarBefund[] {
  const reise = zweiStoppsBekannteOrte()
  const itemBeispiel = reise.days[0]!.items[0]!
  const itemSchluessel = Object.keys(itemBeispiel)
  const karten = reiseKarteninhalt(reise)
  const hotelOderBesuch = karten.orte.filter((ort) => ort.art === 'Hotel' || ort.art === 'Besuch')

  return [
    {
      feld: '1 Streckenmodell',
      datei: 'lib/trips/reiseplan.ts',
      beobachtung: `planStrecken liefert ${planStrecken(reise).length} Aufenthaltsstrecken. Standwerte: eingetragen | offen | unklar. Keine Tagesstopp-Wege.`,
    },
    {
      feld: '2 Mobilitätskanten',
      datei: 'lib/mobility/kanten.ts',
      beobachtung: `mobilitaetsAbdeckung bildet Origin→Etappe→Rückkehr. durationMinutes bleibt ${mobilitaetsAbdeckung(reise).kanten.every((kante) => kante.durationMinutes === null) ? 'immer null' : 'teilweise gesetzt'}. Namensgleichheit ohne Place-ID gilt als selber Ort.`,
    },
    {
      feld: '3 Routendarstellung',
      datei: 'lib/trips/ux-u1c-route-design-alignment-1/route.ts',
      beobachtung: `routeModell gültig=${routeModell(reise).gueltig}, Zeilen=${routeModell(reise).zeilen.length}. Darstellung folgt Läufen und connection-Kanten, nicht Tagesstopps.`,
    },
    {
      feld: '4 Tagesagenda',
      datei: 'lib/trips/etappen-tagesagenda.ts',
      beobachtung: `etappenAgenda sortiert nach Uhrzeit, Datum, position, id. Vorschau höchstens 3. Tag 1 Einträge=${etappenAgenda(reise.days)[0]?.anzahl ?? 0}.`,
    },
    {
      feld: '5 Kartenverträge',
      datei: 'lib/maps/reisekarte.ts',
      beobachtung: `Hotel/Besuch-Positionen fehlen: ${hotelOderBesuch.every((ort) => ort.position === null)}. Stage-Pins: ${tripMapStops(reise).filter((stop) => stop.position).length}. ROUTES_WEG_KOSTENVERTRAG_FREIGEGEBEN=${ROUTES_WEG_KOSTENVERTRAG_FREIGEGEBEN}.`,
    },
    {
      feld: '5 externer Kartenlink',
      datei: 'components/trips/organisieren/omio/Streckenkarte.tsx',
      beobachtung: enthaelt('components/trips/organisieren/omio/Streckenkarte.tsx', 'https://www.google.com/maps/dir/')
        ? 'Omio-Streckenkarte baut einen Google-Maps-dir-Link. Die Diagnose öffnet ihn nicht.'
        : 'Kein Google-Maps-dir-Link in der Omio-Streckenkarte gefunden.',
    },
    {
      feld: 'TripItem ohne Koordinaten',
      datei: 'types/trips.ts',
      beobachtung: itemSchluessel.includes('latitude') || itemSchluessel.includes('longitude')
        ? 'TripItem trägt Koordinatenfelder.'
        : `TripItem-Schlüssel ohne latitude/longitude. Beispiel-kind=${(itemBeispiel as TripItem).kind}. Stage trägt latitude/longitude.`,
    },
    {
      feld: '6 RP-02 Abgrenzung',
      datei: 'lib/trips/trip-plan-premium-experience-4.ts',
      beobachtung: 'Tagesnavigation bleibt planTageFolgen/planTagNavigator. RP-02-P1 liegt nicht auf dieser Basis. RP-WEG-D0 erzeugt keine zweite Tagesliste.',
    },
  ]
}
