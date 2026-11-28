// Herkunft des Vorschaubilds für Open Graph, Twitter und JSON-LD (siehe `lib/seo/startseitenbild.ts`).
//
// Das ist die einzige Bilddatei, die von der Bildquelle für Ortsbilder getrennt bleibt: Ortsbilder in der Oberfläche
// sind ausschliesslich Unsplash-Fotos oder das neutrale Jetnity-Motiv. Das Vorschaubild erscheint nirgends im Produkt,
// sondern nur in der Linkvorschau beim Teilen. Es ist eine KI-Illustration, nie ein Foto, und wird nirgends als echte
// Aufnahme eines Ortes beschrieben. Nichts hier ist erfunden: Die Erklärung des Product Owners ist die Quelle, das Datum
// ist der Ersteintrag im Git-Repository (kein verifiziertes Erstellungsdatum), und der Hash bindet den Nachweis an
// genau diese Datei.

export type KiHerkunft = {
  erstellung: string
  eigentum: string
  erklaerung: string
  /** Ersteintrag der Originaldatei im Repository; bei einer Ableitung der Ersteintrag ihres Originals. */
  ersteintrag: { datum: string; commit: string }
  sha256: string
  bedingungen: { archiv: string; aktuell: string }
  binaerhinweis: string
}

export type KiIllustrationsnachweis = {
  datei: string
  bildtitel: string
  bildbeschreibung: string
  urheber: string
  lizenz: string
  lizenzUrl: string
  bearbeitung: string
  herkunft: KiHerkunft
}

export type KiVorschaubildnachweis = KiIllustrationsnachweis & {
  /** Quelle und Bearbeitung der Ableitung. Sie ist kein neues Original. */
  ableitung: {
    quelle: string
    quelleSha256: string
    mime: 'image/jpeg'
    breite: number
    hoehe: number
    bytes: number
  }
}

const OPENAI_BEDINGUNGEN = {
  archiv: 'https://openai.com/policies/dec-2024-eu-terms/',
  aktuell: 'https://openai.com/policies/eu-terms-of-use/',
} as const

/** Wortlaut des Herkunftsvermerks. Er steht identisch hier, auf der Datenquellen-Seite und im JSON-LD. */
export const KI_URHEBER = 'KI-generiert (ChatGPT/OpenAI), Eigentum Jetnity/Sasa Feirov (PO-Erklärung 26.11.2026)'

const KI_LIZENZ = 'Keine CC-Lizenz; Nutzung nach PO-Erklärung und OpenAI-Bedingungen'

/** `2025-07-19` wird zu `19.07.2025`. */
export function datumDeutsch(iso: string): string {
  const [jahr, monat, tag] = iso.split('-')
  return `${tag}.${monat}.${jahr}`
}

const ERSTEINTRAG = { datum: '2025-07-19', commit: '6f59d83eec1453892139eb2eab3e238223487a25' } as const

/** Pfad des Vorschaubilds (siehe `TEILENBILD`). */
export const VORSCHAUBILD_DATEI = '/images/hero-bali-og.jpg'

/** Das Original, aus dem das Vorschaubild abgeleitet ist. Es wird nirgends im Produkt angezeigt. */
export const KI_QUELLBILD: KiIllustrationsnachweis = {
  datei: '/images/hero-bali.png',
  bildtitel: 'Palmen und Reisterrassen im Sonnenuntergang (Motiv Bali)',
  bildbeschreibung: 'KI-Illustration: Palmen und Reisterrassen im warmen Licht des Sonnenuntergangs, Motiv Bali',
  urheber: KI_URHEBER,
  lizenz: KI_LIZENZ,
  lizenzUrl: OPENAI_BEDINGUNGEN.aktuell,
  bearbeitung: 'Datei seit dem Ersteintrag unverändert.',
  herkunft: {
    erstellung: 'KI-generiert (ChatGPT/OpenAI)',
    eigentum: 'Jetnity/Sasa Feirov',
    erklaerung: 'PO-Erklärung 26.11.2026',
    ersteintrag: ERSTEINTRAG,
    sha256: '0d8aa8603c674211691e491ed39820b94a0a358c03f852f8bfa2f27bf165ee45',
    bedingungen: OPENAI_BEDINGUNGEN,
    binaerhinweis:
      'Die Originaldatei enthält ein eingebettetes C2PA-Manifest (Claim-Generator ChatGPT, signiert «Truepic Lens CLI in ChatGPT», Aussteller OpenAI; ' +
      'die Dateiprüfsumme im Manifest stimmt). Die Prüfung mit c2pa-python 0.39.0 ergibt insgesamt «ungültig»: Zertifikat nicht vertrauenswürdig und abgelaufen, ' +
      'Aktionsangabe von der Bibliothek als fehlerhaft gewertet. Binär- und EXIF-Angaben sind damit nicht unabhängig verifiziert und ersetzen weder die PO-Erklärung noch einen Rechtsnachweis.',
  },
}

/**
 * Abgeleitetes Vorschaubild des Hero-Motivs. Das Original `hero-bali.png` bleibt unverändert. Die Ableitung entsteht mit
 * `scripts/premium-redesign-a/og-bild.mjs`; massgeblich sind die Abmessungen, die Bytes und der SHA-256 der eingecheckten Datei.
 */
export const KI_VORSCHAUBILD: KiVorschaubildnachweis = {
  datei: VORSCHAUBILD_DATEI,
  bildtitel: 'Vorschaubild: Palmen und Reisterrassen im Sonnenuntergang (Motiv Bali, abgeleitet)',
  bildbeschreibung: 'KI-Illustration: Palmen und Reisterrassen im warmen Licht des Sonnenuntergangs, Motiv Bali (Vorschaubild)',
  urheber: KI_URHEBER,
  lizenz: KI_LIZENZ,
  lizenzUrl: OPENAI_BEDINGUNGEN.aktuell,
  bearbeitung:
    'Abgeleitet aus hero-bali.png: Zuschnitt 1536 × 806 px ab Zeile 100, auf 1200 × 630 px skaliert, Hinweis «KI-Illustration» im Bild, ' +
    'JPEG (Qualität 95). Das Original ist unverändert; keine neue Bildgenerierung.',
  herkunft: {
    erstellung: 'KI-generiert (ChatGPT/OpenAI), abgeleitet durch Jetnity',
    eigentum: 'Jetnity/Sasa Feirov',
    erklaerung: 'PO-Erklärung 26.11.2026',
    ersteintrag: ERSTEINTRAG,
    sha256: '589ad9def90ed8830f0e9d4b05bef9c09739071c9a023925a6249b1a71b65ac7',
    bedingungen: OPENAI_BEDINGUNGEN,
    binaerhinweis:
      'Das Vorschaubild ist eine von Jetnity abgeleitete Datei (Zuschnitt, Skalierung und eingebrannter Hinweis «KI-Illustration»), kein neues Original. ' +
      'Es enthält kein C2PA-Manifest und keine Metadaten und ist nicht unabhängig C2PA-verifiziert. Für die Herkunft massgeblich ist das Original hero-bali.png ' +
      '(Prüfsumme dort); die Angaben ersetzen weder die PO-Erklärung noch einen Rechtsnachweis.',
  },
  ableitung: {
    quelle: '/images/hero-bali.png',
    quelleSha256: '0d8aa8603c674211691e491ed39820b94a0a358c03f852f8bfa2f27bf165ee45',
    mime: 'image/jpeg',
    breite: 1200,
    hoehe: 630,
    bytes: 258726,
  },
}
