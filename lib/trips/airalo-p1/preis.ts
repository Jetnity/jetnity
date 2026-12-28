// Preis und Originalwährung. Keine CHF-Umrechnung und keine Darstellung fremder Beträge als CHF.

import { BETRAG_NICHT_LESBAR, betragLesbar } from '@/lib/trips/bezeichnungen'
import type { AiraloP1Angebot } from '@/lib/trips/airalo-p1/vertrag'

export function airaloP1PreisText(angebot: Pick<AiraloP1Angebot, 'betrag' | 'waehrung'>): string | null {
  if (typeof angebot.waehrung !== 'string' || !/^[A-Z]{3}$/.test(angebot.waehrung)) return null
  const text = betragLesbar(angebot.betrag, angebot.waehrung)
  if (text.includes(BETRAG_NICHT_LESBAR)) return null
  if (angebot.waehrung !== 'CHF' && text.startsWith('CHF ')) return null
  return text
}

export function airaloP1DatenText(daten: AiraloP1Angebot['daten']): string {
  if (daten.art === 'unlimited') return 'Unbegrenzt'
  return `${daten.wert} ${daten.einheit}`
}

export function airaloP1GueltigkeitText(tage: number): string {
  return tage === 1 ? '1 Tag' : `${tage} Tage`
}
