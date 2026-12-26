// lib/trips/my-trips-premium-hub-ux-1.ts
//
// Darstellung für Meine Reisen. Die Gruppenmitgliedschaft bleibt in
// `reise-lage` / `reise-archiv`. Hier entsteht keine zweite Wahrheit.

import type { ReiseGruppen } from '@/lib/account/reise-lage'
import { reisephaseAbleiten } from '@/lib/trips/reisephase'
import type { TripSummary } from '@/types/trips'

export const MEINE_REISEN_HAUPT = 'px-4 py-8 sm:px-6 sm:py-10'
export const MEINE_REISEN_INNEN = 'mx-auto min-w-0 max-w-6xl'

export type KartenLage = 'aktiv' | 'kommend' | 'ohneDatum' | 'vergangen' | 'archiv'

/** Bis zu so vielen Reisen findet man alles auf einen Blick; erst danach helfen Suche und Auswahl. */
const REISEN_OHNE_SUCHE = 4

/** Reisen, die noch zählen, in der Reihenfolge, in der sie anstehen: unterwegs, als Nächstes, noch ohne Datum. */
export function anstehendeReisen(gruppen: ReiseGruppen): { reise: TripSummary; lage: KartenLage }[] {
  return [
    ...gruppen.aktiv.map((reise) => ({ reise, lage: 'aktiv' as const })),
    ...gruppen.kommend.map((reise) => ({ reise, lage: 'kommend' as const })),
    ...gruppen.ohneDatum.map((reise) => ({ reise, lage: 'ohneDatum' as const })),
  ]
}

/** «Noch 21 Tage bis zur Abreise» oder «Tag 3 von 7», derselbe Satz wie im Reisekopf. Sonst nichts. */
export function reiseStand(reise: Pick<TripSummary, 'startDate' | 'endDate'>, heute: string | null): string | null {
  const phase = reisephaseAbleiten({ startDate: reise.startDate, endDate: reise.endDate, stages: [], days: [] }, heute)
  return phase.art === 'vorher' || phase.art === 'laeuft' ? phase.kopfzeile : null
}

export function sucheHilft(eingabe: { reisen: number; hatWeiter: boolean; q: string; archiv: string; cursor: string | null }): boolean {
  return eingabe.reisen > REISEN_OHNE_SUCHE || eingabe.hatWeiter || eingabe.q !== '' || eingabe.archiv !== 'alle' || eingabe.cursor !== null
}

/** Bis vier Karten eine Reihe ohne Loch; eine einzelne Karte nimmt die ganze Breite. Danach ein gewöhnliches Raster. */
export function kartenRasterKlasse(anzahl: number) {
  if (anzahl === 1) return 'grid gap-4'
  if (anzahl === 2) return 'grid gap-4 sm:grid-cols-2 sm:gap-6'
  if (anzahl === 3) return 'grid gap-4 sm:grid-cols-3 sm:gap-6'
  if (anzahl === 4) return 'grid gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-4'
  return 'grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3'
}
