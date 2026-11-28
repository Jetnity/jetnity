// Die Startseite zeigt als Hero-Bild ein Unsplash-Foto des Hero-Ortes (`HERO_ZIEL_ID`), sonst das neutrale
// Jetnity-Motiv; es gibt kein eigenes Hero-Bild mehr in der Oberfläche.
//
// Zwei Dateien bleiben nur für die Linkvorschau (Open Graph, Twitter, JSON-LD):
//   - `STARTSEITENBILD` ist das Original (1536 x 1024 PNG, KI-Illustration), aus dem
//   - `TEILENBILD` abgeleitet ist (1200 x 630 JPEG, unter 300 KB).
// Beide haben ihren Herkunftsnachweis in `lib/seo/vorschaubild-herkunft.ts`. Das Vorschaubild ist kein neues Original und
// wird nirgends im Produkt angezeigt. Ein Test liest die echten Abmessungen, das Format und die Bytes beider Dateien und
// hält sie mit diesen Angaben deckungsgleich. Jede Angabe über das Bild (Alt-Text, Open Graph, Twitter, JSON-LD) nennt es
// eine KI-Illustration und behauptet keine echte Ortsaufnahme.

/** Ort des Hero-Fotos (GeoNames: Bali), nach dem die Startseite ein Unsplash-Foto sucht. */
export const HERO_ZIEL_ID = 'geonames:1650535'

export const STARTSEITENBILD = {
  pfad: '/images/hero-bali.png',
  breite: 1536,
  hoehe: 1024,
  alt: 'KI-Illustration: Palmen und Reisterrassen im warmen Licht des Sonnenuntergangs, Motiv Bali',
} as const

export const TEILENBILD = {
  pfad: '/images/hero-bali-og.jpg',
  breite: 1200,
  hoehe: 630,
  mime: 'image/jpeg',
  /** Original, aus dem das Vorschaubild abgeleitet ist. */
  quelle: STARTSEITENBILD.pfad,
  alt: 'Jetnity: Deine ganze Reise. KI-Illustration von Palmen und Reisterrassen im Sonnenuntergang, Motiv Bali',
} as const
