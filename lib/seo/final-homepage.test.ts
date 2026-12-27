import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { fileURLToPath } from 'node:url'

import { HomeBegleitung } from '@/components/home/HomeBegleitung'
import { HomeProduktfenster } from '@/components/home/HomeProduktfenster'
import { HomeReiseBeispiel } from '@/components/home/HomeReiseBeispiel'
import { HomeUnterschied } from '@/components/home/HomeUnterschied'
import { HomeVertrauen } from '@/components/home/HomeVertrauen'
import { INSPIRATION_ZIELE } from '@/lib/places/inspiration'
import { zielHref } from '@/lib/places/auswahl'
import {
  FINAL_HOMEPAGE_DEFINITION,
  FINAL_HOMEPAGE_DESCRIPTION,
  FINAL_HOMEPAGE_H1,
  HOMEPAGE_HERO_BESCHREIBUNG,
  HOMEPAGE_HERO_EYEBROW,
  HOMEPAGE_HERO_HINWEIS,
  HOMEPAGE_HERO_ZUSAGEN,
  HOMEPAGE_FAQ,
  HOMEPAGE_PRODUKTFENSTER,
  HOMEPAGE_SCHRITTE,
  HOMEPAGE_UEBERSCHRIFTEN,
  HOMEPAGE_UNTERSCHIEDE,
  HOMEPAGE_VERTRAUEN,
  HOMEPAGE_WERKZEUGE,
  finalHomepageJsonLd,
  finalHomepageMetadaten,
  finalHomepageSeitenUrl,
} from '@/lib/seo/final-homepage'
import { KANONISCHE_PUBLIC_ORIGIN, kanonischeUrl } from '@/lib/seo/oeffentlicher-origin'
import { TEILENBILD } from '@/lib/seo/startseitenbild'
import { MARKEN_VORSCHAU } from '@/lib/seo/vorschaubild-herkunft'

const hier = dirname(fileURLToPath(import.meta.url))

/** Echte Abmessungen aus dem Dateikopf (PNG, JPEG oder WebP), unabhängig von der Dateiendung. */
function bildabmessungen(bild: Buffer): { format: 'png' | 'jpeg' | 'webp'; breite: number; hoehe: number } {
  if (bild.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    assert.equal(bild.subarray(12, 16).toString('latin1'), 'IHDR')
    return { format: 'png', breite: bild.readUInt32BE(16), hoehe: bild.readUInt32BE(20) }
  }
  if (bild.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    for (let offset = 2; offset + 9 < bild.length; offset += 2 + bild.readUInt16BE(offset + 2)) {
      const marker = bild[offset + 1]!
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { format: 'jpeg', breite: bild.readUInt16BE(offset + 7), hoehe: bild.readUInt16BE(offset + 5) }
      }
    }
    assert.fail('JPEG ohne Bildrahmen')
  }
  assert.equal(bild.subarray(0, 4).toString('latin1'), 'RIFF', 'Das Startseitenbild ist weder PNG noch WebP.')
  assert.equal(bild.subarray(8, 12).toString('latin1'), 'WEBP')
  const art = bild.subarray(12, 16).toString('latin1')
  if (art === 'VP8 ') return { format: 'webp', breite: bild.readUInt16LE(26) & 0x3fff, hoehe: bild.readUInt16LE(28) & 0x3fff }
  if (art === 'VP8X') return { format: 'webp', breite: bild.readUIntLE(24, 3) + 1, hoehe: bild.readUIntLE(27, 3) + 1 }
  assert.equal(art, 'VP8L', 'Unbekannte WebP-Kodierung.')
  const bits = bild.readUInt32LE(21)
  return { format: 'webp', breite: (bits & 0x3fff) + 1, hoehe: ((bits >> 14) & 0x3fff) + 1 }
}

function quelle(relativ: string) {
  return readFileSync(join(hier, relativ), 'utf8')
}

function texte(wert: unknown): string[] {
  if (typeof wert === 'string') return [wert]
  if (Array.isArray(wert)) return wert.flatMap(texte)
  if (wert && typeof wert === 'object') return Object.values(wert).flatMap(texte)
  return []
}

const VERBOTENE_SCHLUESSEL = [
  'sameAs',
  'aggregateRating',
  'review',
  'reviewCount',
  'offers',
  'award',
  'price',
  'priceRange',
]

const metadaten = finalHomepageMetadaten(kanonischeUrl('/'))
const jsonLd = finalHomepageJsonLd({ url: kanonischeUrl('/') })

const SEO_AUSSAGEN = [
  FINAL_HOMEPAGE_H1,
  FINAL_HOMEPAGE_DEFINITION,
  FINAL_HOMEPAGE_DESCRIPTION,
  metadaten.title,
  metadaten.description,
  metadaten.openGraph.title,
  metadaten.openGraph.description,
  metadaten.twitter.description,
  ...jsonLd['@graph'].map((knoten) => knoten.description),
]

const SICHTBARE_AUSSAGEN = [
  HOMEPAGE_HERO_EYEBROW,
  HOMEPAGE_HERO_BESCHREIBUNG,
  HOMEPAGE_HERO_HINWEIS,
  ...texte(HOMEPAGE_HERO_ZUSAGEN),
  ...texte(HOMEPAGE_UEBERSCHRIFTEN),
  ...texte(HOMEPAGE_PRODUKTFENSTER),
  ...texte(HOMEPAGE_WERKZEUGE),
  ...texte(HOMEPAGE_SCHRITTE),
  ...texte(HOMEPAGE_UNTERSCHIEDE),
  ...texte(HOMEPAGE_VERTRAUEN),
  ...texte(HOMEPAGE_FAQ),
]

describe('final homepage product 1 – Wahrheit und Entity', () => {
  test('kanonische URL bleibt die Produktdomain', () => {
    assert.equal(finalHomepageSeitenUrl(), `${KANONISCHE_PUBLIC_ORIGIN}/`)
    assert.equal(finalHomepageSeitenUrl(), kanonischeUrl('/'))
  })

  test('Metadaten und JSON-LD übernehmen keine fremde Origin', () => {
    assert.throws(() => finalHomepageMetadaten('https://jetnity-app.vercel.app/'))
    assert.throws(() => finalHomepageJsonLd({ url: 'https://example.com/' }))
  })

  test('JSON-LD beschreibt Organization, WebSite und SoftwareApplication ohne erfundene Signale', () => {
    const roh = JSON.stringify(jsonLd)
    assert.deepEqual(jsonLd['@graph'].map((knoten) => knoten['@type']), ['Organization', 'WebSite', 'SoftwareApplication'])
    for (const knoten of jsonLd['@graph']) {
      assert.equal(knoten.url, kanonischeUrl('/'))
      assert.equal(knoten.description, HOMEPAGE_HERO_BESCHREIBUNG)
      assert.equal(knoten.name, 'Jetnity')
    }
    assert.equal(jsonLd['@graph'][1].inLanguage, 'de')
    assert.equal(jsonLd['@graph'][2].operatingSystem, 'Web')
    assert.equal(jsonLd['@graph'][0].logo, 'https://jetnity.com/brand/jetnity-logo.png')
    assert.deepEqual(jsonLd['@graph'][2].image, {
      '@type': 'ImageObject',
      url: `https://jetnity.com${TEILENBILD.pfad}`,
      encodingFormat: 'image/jpeg',
      width: 1200,
      height: 630,
      caption: TEILENBILD.alt,
      creditText: MARKEN_VORSCHAU.urheber,
    })
    assert.match(TEILENBILD.alt, /kein Foto eines Ortes/)
    assert.doesNotMatch(TEILENBILD.alt, /KI-Illustration|Bali/)
    assert.equal(roh.includes('vercel.app'), false)
    for (const schluessel of VERBOTENE_SCHLUESSEL) {
      assert.equal(roh.includes(`"${schluessel}"`), false, schluessel)
    }
  })

  test('Metadaten und JSON-LD bleiben beim sachlichen SEO-Stand', () => {
    assert.equal(FINAL_HOMEPAGE_H1, 'Deine ganze Reise. Intelligent an einem Ort.')
    assert.equal(MARKEN_VORSCHAU.satz, FINAL_HOMEPAGE_H1, 'der Satz steht so im Vorschaubild')
    assert.equal(FINAL_HOMEPAGE_DEFINITION, HOMEPAGE_HERO_BESCHREIBUNG)
    assert.equal(
      FINAL_HOMEPAGE_DESCRIPTION,
      'Jetnity ist deine intelligente Reiseplattform. Sie prüft Verbindungen und persönliche Einreiseanforderungen und begleitet dich bei Veränderungen unterwegs.',
    )
    assert.equal(metadaten.description, FINAL_HOMEPAGE_DESCRIPTION)
    assert.equal(metadaten.openGraph.description, FINAL_HOMEPAGE_DESCRIPTION)
    assert.equal(metadaten.twitter.description, FINAL_HOMEPAGE_DESCRIPTION)
    assert.equal(FINAL_HOMEPAGE_DESCRIPTION.length, 155)
    assert.ok(FINAL_HOMEPAGE_DESCRIPTION.length <= 160)
    for (const wort of ['intelligente Reiseplattform', 'prüft Verbindungen', 'persönliche Einreiseanforderungen', 'begleitet dich bei Veränderungen unterwegs']) {
      assert.ok(FINAL_HOMEPAGE_DESCRIPTION.includes(wort), `Beschreibung: ${wort}`)
      assert.ok(FINAL_HOMEPAGE_DEFINITION.includes(wort), `SEO: ${wort}`)
    }
    assert.doesNotMatch(FINAL_HOMEPAGE_DEFINITION, /erkenne/)
    assert.doesNotMatch(quelle('../../components/home/HomeHero.tsx'), /FINAL_HOMEPAGE_DEFINITION/)
  })

  test('SEO und JSON-LD bleiben beim aktuellen fachlichen Stand', () => {
    const freigegebenerBegleitsatz = 'begleitet dich bei Veränderungen unterwegs'
    for (const satz of SEO_AUSSAGEN) {
      const ohneAusnahme = satz.replaceAll(freigegebenerBegleitsatz, '')
      assert.doesNotMatch(satz, /automatisch|erinner|benachrichtig|Echtzeit|live\b|rund um die Uhr/i, satz)
      assert.doesNotMatch(satz, /erkennt|Verspätung|Ausfall|passt (?:deinen|den) (?:Reise)?plan|plant .* um\b/i, satz)
      assert.doesNotMatch(satz, /vergleicht|Preisvergleich|günstigst|beste[nrs]? (?:Preis|Wahl|Verbindung)|Gesamtkosten|Schätzung/i, satz)
      assert.doesNotMatch(ohneAusnahme, /denkt (?:mit|voraus|weiter)|begleitet|Reisebegleiter|unterwegs/i, satz)
      assert.doesNotMatch(satz, /überwach/i, satz)
      assert.doesNotMatch(satz, /\bKI\b|künstliche Intelligenz/i, satz)
    }
  })
})

describe('PO-HOME-R4 – sichtbarer PO-Inhaltsvertrag', () => {
  test('der Hero zeigt den alten sichtbaren Inhalt aus cfab7861', () => {
    assert.equal(HOMEPAGE_HERO_EYEBROW, 'Eine Reise. Ein Zusammenhang.')
    assert.equal(
      HOMEPAGE_HERO_BESCHREIBUNG,
      'Jetnity ist deine intelligente Reiseplattform. Sie verbindet deine Wünsche mit einer durchdachten Reise, prüft Verbindungen und persönliche Einreiseanforderungen und begleitet dich bei Veränderungen unterwegs.',
    )
    assert.equal(HOMEPAGE_HERO_HINWEIS, 'Ohne Konto starten. Du siehst deinen Entwurf, bevor etwas gespeichert wird.')
    assert.deepEqual([...HOMEPAGE_HERO_ZUSAGEN], [
      'Flug, Unterkunft und Tage in einem Plan',
      'Einreise für jede reisende Person im Blick',
      'Buchungen bestätigst du selbst',
    ])
    assert.equal(HOMEPAGE_HERO_BESCHREIBUNG, FINAL_HOMEPAGE_DEFINITION)
    const hero = quelle('../../components/home/HomeHero.tsx')
    assert.match(hero, /HOMEPAGE_HERO_EYEBROW/)
    assert.match(hero, /HOMEPAGE_HERO_BESCHREIBUNG/)
    assert.match(hero, /HOMEPAGE_HERO_HINWEIS/)
    assert.match(hero, /HOMEPAGE_HERO_ZUSAGEN/)
    assert.match(hero, /hs-suchkarte/)
    assert.match(hero, /GastCreateLink/)
    assert.match(hero, /SEITENBREITE/)
    assert.match(quelle('../../styles/startseite.css'), /#DFF47A/)
    assert.match(quelle('../../styles/startseite.css'), /\.hs-suchkarte \{/)
  })

  test('die ursprünglichen vier FAQ und Überschriften sind wiederhergestellt', () => {
    assert.equal(HOMEPAGE_FAQ.length, 4)
    assert.deepEqual(HOMEPAGE_FAQ.map((eintrag) => eintrag.frage), [
      'Was ist Jetnity?',
      'Wie berücksichtigt Jetnity meine Einreiseanforderungen?',
      'Was passiert bei einer Flugänderung oder einem Ausfall?',
      'Welche Entscheidungen trifft Jetnity automatisch?',
    ])
    assert.equal(HOMEPAGE_UEBERSCHRIFTEN.produktfenster, 'Dein Flug ändert sich. Jetnity denkt die Reise weiter.')
    assert.equal(HOMEPAGE_UEBERSCHRIFTEN.begleitung, 'Du beschreibst deine Wünsche. Jetnity bringt alles zusammen.')
    assert.equal(HOMEPAGE_UEBERSCHRIFTEN.unterschied, 'Jetnity sieht, was zusammengehört.')
    assert.equal(HOMEPAGE_UEBERSCHRIFTEN.inspiration, 'Wohin es dich zieht, ist persönlich.')
    assert.equal(HOMEPAGE_UEBERSCHRIFTEN.abschluss, 'Freu dich auf deine Reise. Jetnity denkt mit.')
    assert.match(HOMEPAGE_FAQ[2]!.antwort, /aktualisiert deinen Reiseplan automatisch/)
    assert.match(HOMEPAGE_UNTERSCHIEDE.find((punkt) => punkt.thema.includes('Einreise'))?.text ?? '', /mehreren Pässen/)
  })

  test('sichtbare UI verwendet weiterhin nicht das Wort KI', () => {
    for (const satz of SICHTBARE_AUSSAGEN) {
      assert.doesNotMatch(satz, /\bKI\b|künstliche Intelligenz/i, satz)
    }
  })
})

describe('Interaktive Lissabon-Beispielreise', () => {
  const html = renderToStaticMarkup(createElement(HomeReiseBeispiel, { beispiel: HOMEPAGE_PRODUKTFENSTER }))

  test('ist eine isolierte Präsentation mit drei Zuständen', () => {
    assert.deepEqual(HOMEPAGE_PRODUKTFENSTER.schritte.map((schritt) => schritt.name), [
      'Dein Plan', 'Flugänderung', 'Jetnity passt an',
    ])
    assert.match(html, /Dein Ankunftstag in Lissabon/)
    assert.match(html, /Dein Plan/)
    assert.match(html, /Flugänderung/)
    assert.match(html, /Jetnity passt an/)
    assert.match(html, /aria-pressed="true"/)
    assert.match(html, /Alles beginnt mit deiner Vorfreude/)
    const beispiel = quelle('../../components/home/HomeReiseBeispiel.tsx')
    assert.match(beispiel, /'use client'/)
    assert.match(beispiel, /useState/)
    assert.doesNotMatch(beispiel, /fetch\(|supabase|gastreise|bookingUrl|provider/)
    assert.match(beispiel, /Never reads or writes a real trip/)
  })

  test('die alte Präsentation liest keine echte Reise', () => {
    assert.equal(existsSync(join(hier, '../../lib/home/beispielreise.ts')), false)
    assert.doesNotMatch(quelle('../../app/(public)/page.tsx'), /beispielreise/)
    assert.doesNotMatch(quelle('../../components/home/HomeReiseBeispiel.tsx'), /beispielreise|BEISPIELREISE/)
    assert.doesNotMatch(quelle('../../components/home/HomeProduktfenster.tsx'), /beispielreise|BEISPIELREISE/)
  })

  test('das Produktfenster bindet die alte Beispielreise ohne Foto-Prop', () => {
    const fenster = quelle('../../components/home/HomeProduktfenster.tsx')
    const produkt = renderToStaticMarkup(createElement(HomeProduktfenster))
    assert.match(fenster, /HomeReiseBeispiel beispiel=\{HOMEPAGE_PRODUKTFENSTER\}/)
    assert.doesNotMatch(fenster, /foto/)
    assert.match(produkt, /Dein Flug ändert sich. Jetnity denkt die Reise weiter./)
    assert.match(produkt, /id="reisebeispiel"/)
    assert.match(produkt, /hs-schalen/)
    assert.doesNotMatch(produkt, /So sieht deine Reise in Jetnity aus/)
    assert.doesNotMatch(produkt, /Amsterdam/)
  })
})

describe('final homepage product 1 – Seite bleibt am bestehenden Einstieg', () => {
  test('Startseite verdrahtet Formular, Handoff, Anker und JSON-LD ohne Index-Freigabe', () => {
    const seite = quelle('../../app/(public)/page.tsx')
    assert.match(seite, /GastCreateLink/)
    assert.match(seite, /zielHref/)
    assert.match(seite, /url: kanonischeUrl\('\/'\)/)
    assert.match(seite, /createLabel="Meine Reise planen"/)
    assert.match(seite, /homepageMeta\.title/)
    assert.match(quelle('../../components/home/HomeHero.tsx'), /FINAL_HOMEPAGE_H1/)
    assert.match(quelle('../../components/home/HomeHero.tsx'), /<StartzielForm \/>/)
    assert.match(quelle('../../components/home/HomeHero.tsx'), /HOMEPAGE_HERO_BESCHREIBUNG/)
    assert.equal(seite.includes('index: true'), false)
    assert.equal(seite.includes('genericCreateHrefFuerGast'), false)
    assert.equal(seite.includes('genericCreateCtaFuerSitzung'), false)
    assert.equal(seite.includes('gastreiseAnlegen'), false)
    assert.equal(seite.includes('sameAs'), false)
  })

  test('wiederhergestellte Abschnitte und der unveränderte Hero stehen auf der Startseite', () => {
    const seite = quelle('../../app/(public)/page.tsx')
    assert.match(seite, /HomeHero/)
    assert.match(seite, /HomeProduktfenster \/>/)
    assert.match(seite, /HomeUnterschied/)
    assert.match(seite, /HomeBegleitung/)
    assert.match(seite, /HomeInspiration/)
    assert.match(seite, /HomeVertrauen/)
    assert.match(seite, /hs-schalen-dunkel/)
    assert.match(seite, /bg-citrus-400/)
    assert.match(seite, /HOMEPAGE_UEBERSCHRIFTEN\.abschluss/)
    assert.match(quelle('../../components/home/HomeUnterschied.tsx'), /HomeMiniUi|MiniRoute/)
    assert.match(quelle('../../components/home/HomeHero.tsx'), /hs-hero/)
    assert.match(quelle('../../components/home/HomeHero.tsx'), /SEITENBREITE/)
    assert.match(quelle('../../styles/startseite.css'), /--hs-hero-streifen/)
    assert.match(quelle('../../styles/startseite.css'), /@container hs-hero-form \(max-width: 12rem\)/)
    assert.match(quelle('../../styles/startseite.css'), /\.hs-karte \{/)
    assert.match(quelle('../../styles/startseite.css'), /\.hs-schalen \{/)
  })

  test('Inspirationsziele behalten Place-ID, Reihenfolge und Handoff', () => {
    assert.deepEqual(
      INSPIRATION_ZIELE.map((ziel) => ziel.placeId),
      ['geonames:1650535', 'geonames:2267057', 'geonames:2657915', 'geonames:2759794'],
    )
    assert.deepEqual(
      INSPIRATION_ZIELE.map((ziel) => ziel.zielId),
      ['geonames:1650535', 'geonames:2267057', 'geonames:2657928', 'geonames:2759794'],
    )
    const hrefs = INSPIRATION_ZIELE.map((ziel) => zielHref({ id: ziel.zielId, name: ziel.name }, ziel.idea))
    assert.equal(hrefs.every((href) => href?.startsWith('/planen?')), true)
    assert.match(hrefs[0] ?? '', /zielId=geonames%3A1650535/)
    assert.match(hrefs[2] ?? '', /zielId=geonames%3A2657928/)
    assert.doesNotMatch(hrefs[2] ?? '', /2657915/)
  })

  test('FAQ ist ohne JavaScript lesbar, alte Links behalten ihr Ziel', () => {
    const fragen = renderToStaticMarkup(createElement(HomeVertrauen))
    assert.equal((fragen.match(/<details/g) ?? []).length, HOMEPAGE_FAQ.length)
    assert.equal((fragen.match(/<summary/g) ?? []).length, HOMEPAGE_FAQ.length)
    for (const eintrag of HOMEPAGE_FAQ) {
      assert.ok(fragen.includes(eintrag.frage), eintrag.frage)
      assert.ok(fragen.includes(eintrag.antwort), eintrag.frage)
    }
    assert.match(fragen, /id="fragen"/)
    assert.match(fragen, /id="pro"/, 'ältere Links zu Jetnity Pro führen zum Fragenblock')
    assert.match(fragen, /Gut zu wissen, bevor es losgeht/)
    const code = quelle('../../components/home/HomeVertrauen.tsx')
    assert.equal(code.includes("'use client'"), false)
    assert.equal(code.includes('dangerouslySetInnerHTML'), false)
    assert.match(renderToStaticMarkup(createElement(HomeBegleitung)), /id="so-funktionierts"/)
    assert.match(quelle('../../components/home/HomeInspiration.tsx'), /id="entdecken"/)
    assert.match(renderToStaticMarkup(createElement(HomeUnterschied)), /id="warum-jetnity"/)
    assert.equal(existsSync(join(hier, '../../components/home/HomeFragen.tsx')), false)
  })

  test('Datenschutz bleibt von der Startseite aus erreichbar', () => {
    assert.match(renderToStaticMarkup(createElement(HomeVertrauen)), /<a[^>]*href="\/privacy"/)
  })

  test('Der Hero zeigt kein eigenes Bild mehr; die Marken-Linkvorschau existiert mit echten Abmessungen; Sitemap erfindet kein Aktualisierungsdatum', () => {
    const seite = quelle('../../app/(public)/page.tsx')
    const hero = quelle('../../components/home/HomeHero.tsx')
    assert.doesNotMatch(hero, /hero-bali|jetnity-og|\.png|\.jpg/, 'der Hero hat keine eigene Bilddatei: Unsplash-Foto oder neutrales Motiv')
    assert.match(hero, /Ortsbild/)
    assert.match(seite, /TEILENBILD\.pfad/)
    assert.equal(MARKEN_VORSCHAU.datei, TEILENBILD.pfad, 'Das Vorschaubild braucht einen Herkunftsnachweis.')
    assert.doesNotMatch(TEILENBILD.pfad, /hero-bali|bali/)
    const teilen = readFileSync(join(hier, '../../public', TEILENBILD.pfad))
    const teilenEcht = bildabmessungen(teilen)
    assert.equal(teilenEcht.format, 'jpeg')
    assert.equal(teilenEcht.breite, TEILENBILD.breite, `Breite von ${TEILENBILD.pfad}`)
    assert.equal(teilenEcht.hoehe, TEILENBILD.hoehe, `Höhe von ${TEILENBILD.pfad}`)
    assert.ok(teilen.length < 300_000, `${TEILENBILD.pfad}: ${teilen.length} Bytes`)
    const sitemap = quelle('../../app/sitemap.ts')
    assert.equal(sitemap.includes('lastModified: new Date()'), false)
  })
})
