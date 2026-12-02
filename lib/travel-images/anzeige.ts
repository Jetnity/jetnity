// Anzeigetexte zu Ortsfotos. Schweizer Schreibweise (ss, nie ß), Anführungen «…».

import { landName } from '@/lib/country/darstellung'

function schweizerSchreibweise(text: string): string {
  return text.replace(/ß/g, 'ss')
}

/**
 * Alt-Text eines Ortsfotos: «Foto von Zermatt, Schweiz». Er nennt den Ort, den Jetnity belegt hat,
 * und behauptet nichts über den Bildinhalt. Die englische Beschreibung des Anbieters wird nie übernommen.
 */
export function fotoAlt(ort: string, landCode?: string | null): string {
  const name = schweizerSchreibweise(ort.replace(/\s+/g, ' ').trim())
  if (!name) return 'Foto'
  const land = landCode ? schweizerSchreibweise(landName(landCode, 'de-CH').trim()) : ''
  const nurCode = land.toUpperCase() === landCode?.trim().toUpperCase()
  return land && !nurCode && land !== name ? `Foto von ${name}, ${land}` : `Foto von ${name}`
}
