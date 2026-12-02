// Die Startseite zeigt als Hero ein Unsplash-Foto des Hero-Ortes (`HERO_ZIEL_ID`), sonst das neutrale
// Jetnity-Motiv. Es gibt kein eigenes Hero-Bild mehr in der Oberfläche.
//
// Die Linkvorschau (Open Graph, Twitter, JSON-LD) ist ein eigenes Markenbild und kein Ortsfoto:
// `TEILENBILD` (1200 × 630 JPEG, unter 300 KB). Es zeigt die vorhandene Wortmarke auf dem vorhandenen
// Markengrund des neutralen Motivs. Herkunft und Prüfsumme stehen in `lib/seo/vorschaubild-herkunft.ts`.
// Das Bild erscheint nirgends in der Oberfläche, nur in der Linkvorschau.

/** Ort des Hero-Fotos (GeoNames: Bali), nach dem die Startseite ein Unsplash-Foto sucht. */
export const HERO_ZIEL_ID = 'geonames:1650535'

export const TEILENBILD = {
  pfad: '/images/jetnity-og.jpg',
  breite: 1200,
  hoehe: 630,
  mime: 'image/jpeg',
  alt: 'Jetnity. Deine ganze Reise. Intelligent an einem Ort. Wortmarke auf tiefgrünem Grund, kein Foto eines Ortes.',
} as const
