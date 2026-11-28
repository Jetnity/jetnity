import { landName } from '@/lib/country/darstellung'
import { inspirationsbild } from '@/lib/inspiration/bildfreigabe'
import type { IllustrationsNachweis } from '@/lib/trips/organisieren/bildnachweise'
import { INSPIRATION_ZIELE } from '@/lib/places/inspiration'
import type { TripSummaryStage } from '@/types/trips'

export type Ortsillustration = {
  src: string
  /** Bildbeschreibung der Illustration; beginnt mit «KI-Illustration:» und nennt nie ein Foto. */
  alt: string
  nachweis: IllustrationsNachweis
}

type Ziel = Pick<TripSummaryStage, 'countryCode' | 'placeId'>

/**
 * Die gekennzeichnete KI-Illustration eines Ortes als Rückfall, wenn es kein Foto gibt.
 * Zugeordnet wird über die belegte Orts-Kennung und das Land (nie über den Anzeigenamen), und nur eine
 * einzeln freigegebene Illustration zählt: Das Gate in `lib/inspiration/bildfreigabe.ts` entscheidet.
 * Eine zurückgehaltene (Zermatt), unbekannte oder neutrale Datei ergibt `null`.
 */
export function ortsillustration(ziel?: Ziel): Ortsillustration | null {
  const placeId = ziel?.placeId
  const code = ziel?.countryCode
  if (!placeId || !code) return null
  const eintrag = INSPIRATION_ZIELE.find((kandidat) => kandidat.zielId === placeId)
  if (!eintrag || landName(code, 'de') !== eintrag.country) return null
  const bild = inspirationsbild(eintrag.image)
  if (bild.medium !== 'ki-illustration' || bild.nachweis.medium !== 'ki-illustration' || !bild.beschreibung) return null
  return { src: bild.src, alt: bild.beschreibung, nachweis: bild.nachweis }
}
