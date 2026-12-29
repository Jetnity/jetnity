import type { FlughafenAuswahl } from '@/lib/airports/auswahl'
import { ISO_3166_1_ALPHA2 } from '@/lib/country/katalog'
import { landName } from '@/lib/country/darstellung'
import type { Flugende } from '@/lib/trips/organisieren/offen'

// Bei einem Land ist der geographische Mittelpunkt kein Abflug- oder Ankunftsort.
// Die Auswahl bleibt beim Reisenden. Keine Vorbelegung mit einem Landescode.
export function landDesFlugendes(ende: Flugende) {
  if (ende.placeId?.startsWith('airport:') || !ende.name) return null
  const name = ende.name.trim().toLocaleLowerCase('de-CH')
  const codes = ende.etappe?.countryCode ? [ende.etappe.countryCode] : ISO_3166_1_ALPHA2
  return codes.find(code => [landName(code, 'de'), landName(code, 'en')].some(
    text => text?.toLocaleLowerCase('de-CH') === name,
  )) ?? null
}

const HAUPTFLUGHAEFEN: Record<string, [string, string][]> = {
  PA: [['PTY', 'Panama City'], ['DAV', 'David'], ['BOC', 'Bocas del Toro']],
  PE: [['LIM', 'Lima'], ['CUZ', 'Cusco'], ['AQP', 'Arequipa']],
  CO: [['BOG', 'Bogotá'], ['MDE', 'Medellín'], ['CTG', 'Cartagena']],
  CH: [['ZRH', 'Zürich'], ['GVA', 'Genf'], ['BSL', 'Basel']],
}

export function hauptflughaefen(land: string): FlughafenAuswahl[] {
  return (HAUPTFLUGHAEFEN[land] ?? []).map(([iata, ort]) => ({ iata, name: `${ort} (${iata})` }))
}
