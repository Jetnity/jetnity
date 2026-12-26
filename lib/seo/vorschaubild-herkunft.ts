// Herkunft des Vorschaubilds für Open Graph, Twitter und JSON-LD (siehe `lib/seo/startseitenbild.ts`).
//
// Das ist die einzige Bilddatei, die von der Bildquelle für Ortsbilder getrennt bleibt: Ortsbilder in der Oberfläche
// sind ausschliesslich Unsplash-Fotos oder das neutrale Jetnity-Motiv. Das Vorschaubild erscheint nirgends im Produkt,
// sondern nur in der Linkvorschau beim Teilen. Es ist die vorhandene Wortmarke auf dem vorhandenen Markengrund,
// kein Foto, keine künstlich erzeugte Illustration und kein Bild eines Ortes.
//
// Ersetzt am 29.11.2026 (PO-Entscheid) das abgeleitete Vorschaubild `hero-bali-og.jpg` und sein Original
// `hero-bali.png`. Beide bleiben über die Git-Historie wiederherstellbar. Nichts hier ist erfunden: die Wortmarke ist
// die Datei im Repository, die Farben sind die Marken-Tokens, der Satz ist die Überschrift der Startseite, und der
// Hash bindet den Nachweis an genau diese Datei.

/** Pfad des Vorschaubilds (siehe `TEILENBILD`). */
export const VORSCHAUBILD_DATEI = '/images/jetnity-og.jpg'

export const MARKEN_VORSCHAU = {
  datei: VORSCHAUBILD_DATEI,
  bildtitel: 'Jetnity. Deine ganze Reise.',
  bildbeschreibung:
    'Wortmarke von Jetnity auf tiefgrünem Grund, mit dem Satz der Startseite. Kein Foto, keine künstlich erzeugte Illustration und kein Bild eines Ortes.',
  urheber: 'Jetnity',
  sha256: '89f75b9aef3eef1f1f499319e2e808521baae204aa24b4f568ae8f75b08793ac',
  bytes: 53919,
  breite: 1200,
  hoehe: 630,
  mime: 'image/jpeg' as const,
  wortmarke: {
    datei: '/brand/jetnity-logo.png',
    sha256: 'c92a1bee921e00f33b93d6a86603076a8c74837532ad1871b81eefa29ab68dd7',
  },
  grund: 'Markenfarben des neutralen Motivs: Verlauf brand-800 nach brand-900, Lichtschein brand-700, vier Ringe in citrus-300.',
  satz: 'Deine ganze Reise. Intelligent an einem Ort.',
  script: 'scripts/premium-redesign-a/og-bild.mjs',
} as const
