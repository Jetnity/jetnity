import { ortSchluessel } from '@/lib/providers/twelve-go/timetable/schema'
import type { Ort } from './katalog'

// Geprüfte GeoNames-Orte aus TWELVE_GO_TIMETABLE_1_EVIDENCE_2026-11-01.
// Auch ohne Katalogtreffer explizit wählbar. Keine Zuordnung von Freitext.
const regionen = [
  { name: 'Bangkok', country: 'TH', id: 'geonames:1609350', lat: 13.75398, lng: 100.50144 },
  { name: 'Koh Chang', country: 'TH', id: 'geonames:1611309', lat: 12.0488846, lng: 102.2994733 },
  { name: 'Phuket', country: 'TH', id: 'geonames:1151254', lat: 7.89059, lng: 98.39810 },
]

export function manuelleOrte(katalog: Ort[], reise: Ort[]) {
  const orte = new Map([...katalog, ...reise].map(ort => [ort.id, ort]))
  for (const region of regionen) {
    const passt = (ort: Ort) => ort.country === region.country &&
      ortSchluessel(ort.name, ort.country) === ortSchluessel(region.name, region.country)
    if (reise.some(ort => ort.placeId === region.id && passt(ort))) continue
    // Nur genau ein gleichnamiger Katalogort am belegten Standort. Die
    // Toleranz für gerundete Koordinaten gilt nie für eine andere Orts-ID.
    const treffer = katalog.filter(ort => passt(ort) && ort.lat !== null && ort.lng !== null &&
      Math.abs(ort.lat - region.lat) < 0.02 && Math.abs(ort.lng - region.lng) < 0.02)
    const kandidat = treffer.length === 1 ? orte.get(treffer[0]!.id) : null
    if (kandidat && !kandidat.placeId) {
      orte.set(kandidat.id, { ...kandidat, placeId: region.id })
    } else {
      orte.set(region.id, { ...region, placeId: region.id })
    }
  }
  return [...orte.values()]
}
