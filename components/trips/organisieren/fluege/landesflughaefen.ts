import type { FlughafenOption } from '@/lib/airports/suche'
import { iataLesen } from '@/lib/route/referenz'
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

/** Die API nennt bei einem Umkreis-Treffer den Flughafen, nicht zwingend den gesuchten Ort. */
export function flughafenMitCode(name: string, iata: string): string {
  const ort = name.trim().replace(/ · [A-Z]{3}$/, '').trim()
  return !ort || ort === iata || ort.endsWith('(' + iata + ')') ? ort || iata : ort + ' (' + iata + ')'
}

export function katalogFlughaefen(land: string, treffer: readonly FlughafenOption[]): FlughafenAuswahl[] {
  const namen = [landName(land, 'en'), landName(land, 'de')]
  const auswahl = new Map<string, FlughafenAuswahl>()
  for (const option of treffer) {
    const teile = option.description?.split(',').map(teil => teil.trim())
    const iata = iataLesen(option.value)
    const staat = teile?.pop()
    if (!iata || !staat || !namen.includes(staat) || auswahl.has(iata)) continue
    const name = flughafenMitCode(teile?.[0] || option.label, iata)
    auswahl.set(iata, { iata, name })
    if (auswahl.size === 3) break
  }
  return [...auswahl.values()]
}
