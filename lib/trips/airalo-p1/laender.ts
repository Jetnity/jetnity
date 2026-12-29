// Kanonische Reiseländer aus gespeicherten Aufenthaltscodes.
// Unbekannte, mehrdeutige oder fehlende Codes werden nicht geraten.
// Wiederholte Aufenthalte im selben Land erscheinen einmal.

import { istKatalogLand, type Iso3166Alpha2 } from '@/lib/country/katalog'

export type AiraloP1Aufenthalt = {
  countryCode: string | null
}

export type AiraloP1Laenderlage = {
  laender: Iso3166Alpha2[]
  fehlend: number
  ungueltig: string[]
  mehrdeutig: string[]
}

function istMehrdeutig(code: string): boolean {
  return /[^A-Za-z]/.test(code) || code.trim().length !== 2
}

export function airaloP1ReiseLaender(aufenthalte: readonly AiraloP1Aufenthalt[]): AiraloP1Laenderlage {
  const gesehen = new Set<Iso3166Alpha2>()
  const laender: Iso3166Alpha2[] = []
  let fehlend = 0
  const ungueltig: string[] = []
  const mehrdeutig: string[] = []

  for (const aufenthalt of aufenthalte) {
    const roh = aufenthalt.countryCode
    if (roh == null || roh.trim() === '') {
      fehlend += 1
      continue
    }
    if (istMehrdeutig(roh) || roh !== roh.trim() || roh !== roh.toUpperCase()) {
      mehrdeutig.push(roh)
      continue
    }
    if (!istKatalogLand(roh)) {
      ungueltig.push(roh)
      continue
    }
    if (gesehen.has(roh)) continue
    gesehen.add(roh)
    laender.push(roh)
  }

  return { laender, fehlend, ungueltig, mehrdeutig }
}

export function airaloP1LandZulaessig(code: unknown): code is Iso3166Alpha2 {
  return typeof code === 'string' && istKatalogLand(code)
}
