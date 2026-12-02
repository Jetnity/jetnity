import 'server-only'

import { kanonischeOrteLesen } from '@/lib/places/lesen'
import { ORT_MELDUNG } from '@/lib/places/pruefen'
import type { OrtLesung } from '@/lib/travel-images/unsplash'

/**
 * Der belegte Ort zu einer GeoNames-Kennung, aus derselben Referenz wie die Planung (`public.places`, nur lesend).
 * Nur dieser Ort liefert Namen und Land der Fotosuche; ein Name vom Client kommt nie in die Suche.
 * Eine Kennung mit abweichendem Land ist ein Widerspruch und ergibt keinen Ort.
 * Ein Lesefehler ist nicht dasselbe wie ein unbekannter Ort.
 */
export async function ortFuerFotoLesen(place: string, country: string): Promise<OrtLesung> {
  const lesung = await kanonischeOrteLesen({
    origin: { name: null, countryCode: null, rolle: 'abreise' },
    stages: [{ name: null, countryCode: country, rolle: 'ziel' }],
    behaupteteIds: { origin: null, stages: [place] },
  })
  if (!lesung.ok) return { art: lesung.meldung === ORT_MELDUNG.nichtErreichbar ? 'nicht-verfuegbar' : 'unbekannt' }
  const ort = lesung.orte.stages[0]
  return ort ? { art: 'ort', ort } : { art: 'unbekannt' }
}
