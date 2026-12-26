// Inhalt der Startseite und dieselbe Beschreibung für Suchmaschinen (Metadaten, JSON-LD).
//
// Hier steht nur, was Jetnity heute kann. Es gibt keine Überwachung von Flügen, keine
// Erinnerungen, keine automatische Umplanung und keinen Preisvergleich; diese Wörter
// dürfen nur dort vorkommen, wo der Text sie verneint. `final-homepage.test.ts` prüft das.
//
// Die Freigabe zum Indexieren liegt weiterhin am globalen Launch-Gate.
import { kanonischeUrl } from '@/lib/seo/oeffentlicher-origin'
import { TEILENBILD } from '@/lib/seo/startseitenbild'
import { MARKEN_VORSCHAU } from '@/lib/seo/vorschaubild-herkunft'

export const FINAL_HOMEPAGE_H1 = 'Deine ganze Reise. Intelligent an einem Ort.'

/** Steht im Hero und wortgleich in der Entity-Beschreibung. */
export const FINAL_HOMEPAGE_DEFINITION =
  'Jetnity ist deine intelligente Reiseplattform. Plane Routen, Reisetage, Unterkünfte und Kosten an einem Ort, bereite deine persönliche Einreise vor und sieh, was für deine Reise noch fehlt.'

export const FINAL_HOMEPAGE_DESCRIPTION =
  'Jetnity ist deine intelligente Reiseplattform: Route, Reisetage, Unterkünfte, Kosten und Einreise an einem Ort. Du siehst, was noch fehlt.'

export const HOMEPAGE_BEISPIEL = {
  titel: 'So sieht deine Reise in Jetnity aus',
  text: 'Was steht, was es kostet, was noch fehlt. Eine Beispielreise mit frei gewählten Beträgen.',
} as const

export type HomepageNutzen = {
  titel: string
  text: string
  link?: { label: string; href: '/einreise' | '/datenquellen' }
}

export const HOMEPAGE_NUTZEN: { titel: string; punkte: readonly HomepageNutzen[] } = {
  titel: 'Was Jetnity dir abnimmt',
  punkte: [
    {
      titel: 'Beginnen, wie es dir passt',
      text: 'Beschreibe deine Reise in eigenen Worten oder wähle Ziel und Daten Schritt für Schritt. Gespeichert wird erst, wenn du zustimmst.',
    },
    {
      titel: 'Suchen aus dem Plan heraus',
      text: 'Flüge, Unterkünfte, Verbindungen und Aktivitäten suchst du mit den Orten und Daten deiner Reise. Gebucht wird beim Anbieter.',
    },
    {
      titel: 'Ändern ohne Verlust',
      text: 'Zwei Tage länger oder ein Ziel weniger: Du siehst zuerst, was sich ändert. Dein Plan bleibt, bis du die Änderung übernimmst.',
    },
    {
      titel: 'Einreise mit Quelle und Stand',
      text: 'Du prüfst die Einreise je Reisendem und Pass, mit Staatsangehörigkeit und Ziel. Bestätigt ist nur, was eine amtliche Quelle trägt. Transit und andere offene Anforderungen bleiben sichtbar, solange sie nicht bestätigt sind.',
      link: { label: 'Einreise prüfen', href: '/einreise' },
    },
  ],
}

export const HOMEPAGE_INSPIRATION = {
  titel: 'Noch kein Ziel?',
  text: 'Nimm eine Idee und mach in der Planung deine eigene Reise daraus.',
} as const

export const HOMEPAGE_FAQ = [
  {
    frage: 'Was ist Jetnity?',
    antwort: 'Jetnity ist deine intelligente Reiseplattform. Route, Reisetage, Unterkünfte, Kosten und die Einreisevorbereitung gehören zu derselben Reise. Du siehst, was schon steht und was noch fehlt.',
  },
  {
    frage: 'Wie plane ich eine Reise mit Jetnity?',
    antwort: 'Du beginnst mit einem Ziel oder beschreibst die Reise in eigenen Worten. Danach ergänzt du Reisetage, Unterkünfte und weitere Einträge. Gespeichert wird erst, wenn du zustimmst.',
  },
  {
    frage: 'Was muss ich bei der Einreise beachten?',
    antwort: 'Massgeblich sind Staatsangehörigkeit, Reisepass und Ziel. Die Gültigkeit des Passes gehört zur Vorbereitung. Jetnity zeigt bestätigte Angaben aus amtlichen Quellen, mit Quelle und Stand, soweit sie vorliegen. Was nicht bestätigt ist, bleibt offen, auch bei Visum und Aufenthaltsbewilligung. Verbindlich ist die Auskunft der zuständigen Behörde.',
  },
  {
    frage: 'Welche Rolle spielen Reisepass und Zwischenstopps?',
    antwort: 'Die Auskunft gilt je Pass. Mehrere Reisende und mehrere Pässe stehen getrennt. Ein Zwischenstopp kann eigene Transitbestimmungen haben. Fehlt die bestätigte Angabe, bleibt der Punkt offen.',
  },
  {
    frage: 'Woher stammen die Einreiseinformationen?',
    antwort: 'Aus amtlichen Quellen, und nur soweit eine Angabe bestätigt ist. Jetnity nennt Quelle und Stand. Ohne Bestätigung gibt es keine Einreisezusage. Ortsdaten und Fotolizenzen stehen getrennt davon unter Datenquellen.',
    links: [
      { label: 'Einreise prüfen', href: '/einreise' },
      { label: 'Datenquellen', href: '/datenquellen' },
    ],
  },
  {
    frage: 'Was kostet Jetnity?',
    antwort: 'Planen und Organisieren ist zurzeit kostenlos. Flüge, Unterkünfte und Aktivitäten bezahlst du direkt beim Anbieter.',
  },
  {
    frage: 'Brauche ich ein Konto?',
    antwort: 'Nein. Ohne Konto liegt deine Reise nur auf diesem Gerät. Mit einem Konto hast du sie auf allen Geräten und kannst mehrere Reisen planen.',
  },
  {
    frage: 'Bucht Jetnity für mich?',
    antwort: 'Nein. Für eine Buchung wechselst du zum Anbieter. Danach markierst du den Eintrag in deinem Plan als gebucht. Das ersetzt keine Bestätigung des Anbieters.',
  },
  {
    frage: 'Was passiert bei Änderungen meiner Reise?',
    antwort: 'Du siehst zuerst, was sich ändert. Dein Plan bleibt, bis du die Änderung übernimmst. Eine selbsttätige Umplanung gibt es nicht.',
  },
  {
    frage: 'Was passiert, wenn sich mein Flug ändert?',
    antwort: 'Das erfährst du von deiner Fluggesellschaft, denn Jetnity überwacht keine Flüge. Trägst du die neue Zeit ein, siehst du, welche Termine sich überschneiden.',
  },
  {
    frage: 'Sind die Angaben zur Einreise verbindlich?',
    antwort: 'Nein. Jetnity zeigt nur bestätigte Angaben aus amtlichen Quellen, mit Quelle und Stand. Verbindlich ist die Auskunft der zuständigen Behörde. Prüfe sie vor der Abreise nochmals.',
  },
] as const

export const HOMEPAGE_ABSCHLUSS = {
  titel: 'Bereit für deine nächste Reise?',
  text: 'Beginne mit einem Ziel oder einer Idee. Ein Konto brauchst du dafür nicht.',
} as const

const VERBOTENE_JSON_LD_SCHLUESSEL = [
  'sameAs',
  'aggregateRating',
  'review',
  'reviewCount',
  'offers',
  'award',
  'price',
  'priceRange',
] as const

export function finalHomepageSeitenUrl(): string {
  return kanonischeUrl('/')
}

export function finalHomepageMetadaten(url: string) {
  if (url !== finalHomepageSeitenUrl()) {
    throw new Error('Homepage-Metadaten akzeptieren nur die kanonische Startseiten-URL.')
  }
  return {
    title: 'Reise planen mit Route, Tagen und Kosten',
    description: FINAL_HOMEPAGE_DESCRIPTION,
    canonical: url,
    openGraph: {
      type: 'website' as const,
      siteName: 'Jetnity',
      locale: 'de_CH',
      title: FINAL_HOMEPAGE_H1,
      description: FINAL_HOMEPAGE_DESCRIPTION,
      url,
    },
    twitter: {
      card: 'summary_large_image' as const,
      title: FINAL_HOMEPAGE_H1,
      description: FINAL_HOMEPAGE_DESCRIPTION,
    },
  }
}

export function finalHomepageJsonLd(eingabe: { url: string }) {
  if (eingabe.url !== finalHomepageSeitenUrl()) {
    throw new Error('Homepage-JSON-LD akzeptiert nur die kanonische Startseiten-URL.')
  }
  const url = eingabe.url
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${url}#organization`,
        name: 'Jetnity',
        url,
        description: FINAL_HOMEPAGE_DEFINITION,
        email: 'info@jetnity.ch',
        logo: new URL('/brand/jetnity-logo.png', url).href,
      },
      {
        '@type': 'WebSite',
        '@id': `${url}#website`,
        name: 'Jetnity',
        url,
        inLanguage: 'de',
        description: FINAL_HOMEPAGE_DEFINITION,
        publisher: { '@id': `${url}#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${url}#application`,
        name: 'Jetnity',
        url,
        applicationCategory: 'TravelApplication',
        operatingSystem: 'Web',
        image: {
          '@type': 'ImageObject',
          url: new URL(TEILENBILD.pfad, url).href,
          encodingFormat: TEILENBILD.mime,
          width: TEILENBILD.breite,
          height: TEILENBILD.hoehe,
          caption: TEILENBILD.alt,
          creditText: MARKEN_VORSCHAU.urheber,
        },
        description: FINAL_HOMEPAGE_DEFINITION,
        publisher: { '@id': `${url}#organization` },
      },
    ],
  }
  const roh = JSON.stringify(graph)
  for (const schluessel of VERBOTENE_JSON_LD_SCHLUESSEL) {
    if (roh.includes(`"${schluessel}"`)) {
      throw new Error(`Homepage-JSON-LD enthält den verbotenen Schlüssel ${schluessel}.`)
    }
  }
  return graph
}
