import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { fileURLToPath } from 'node:url'

import { HomeBegleitung } from '@/components/home/HomeBegleitung'
import { HomeFragen } from '@/components/home/HomeFragen'
import { HomeProduktfenster } from '@/components/home/HomeProduktfenster'
import { HomeReiseBeispiel } from '@/components/home/HomeReiseBeispiel'
import { HomeUnterschied } from '@/components/home/HomeUnterschied'
import { HomeVertrauen } from '@/components/home/HomeVertrauen'
import { BEISPIELREISE, beispielansicht } from '@/lib/home/beispielreise'
import { INSPIRATION_ZIELE } from '@/lib/places/inspiration'
import { zielHref } from '@/lib/places/auswahl'
import {
  FINAL_HOMEPAGE_DEFINITION,
  FINAL_HOMEPAGE_DESCRIPTION,
  FINAL_HOMEPAGE_H1,
  HOMEPAGE_ABSCHLUSS,
  HOMEPAGE_BEISPIEL,
  HOMEPAGE_FAQ,
  HOMEPAGE_INSPIRATION,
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
import { kostenbild } from '@/lib/trips/kostenbild'
import { unterkunftAbdeckung } from '@/lib/trips/naechte-abdeckung'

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

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')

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

/** Alles, was die Startseite sagt: sichtbare Texte, Metadaten und strukturierte Daten. */
const ALLE_AUSSAGEN = [
  FINAL_HOMEPAGE_H1,
  FINAL_HOMEPAGE_DEFINITION,
  ...Object.values(HOMEPAGE_BEISPIEL),
  ...Object.values(HOMEPAGE_UEBERSCHRIFTEN),
  ...Object.values(HOMEPAGE_PRODUKTFENSTER),
  ...HOMEPAGE_WERKZEUGE.flatMap((punkt) => [punkt.titel, punkt.text]),
  ...HOMEPAGE_SCHRITTE.flatMap((punkt) => [punkt.titel, punkt.text]),
  ...HOMEPAGE_UNTERSCHIEDE.flatMap((punkt) => [punkt.thema, punkt.titel, punkt.text, punkt.beispiel, punkt.ergebnis, punkt.link?.label ?? '']),
  ...HOMEPAGE_VERTRAUEN.flatMap((punkt) => [punkt.titel, punkt.text]),
  ...Object.values(HOMEPAGE_INSPIRATION),
  ...HOMEPAGE_FAQ.flatMap((eintrag) => [eintrag.frage, eintrag.antwort]),
  ...Object.values(HOMEPAGE_ABSCHLUSS),
  metadaten.title,
  metadaten.description,
  metadaten.openGraph.title,
  metadaten.openGraph.description,
  metadaten.twitter.description,
  ...jsonLd['@graph'].map((knoten) => knoten.description),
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
      assert.equal(knoten.description, FINAL_HOMEPAGE_DEFINITION)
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

  test('Hero, Metadaten und JSON-LD sagen dasselbe', () => {
    assert.equal(FINAL_HOMEPAGE_H1, 'Deine ganze Reise. Intelligent an einem Ort.')
    assert.equal(MARKEN_VORSCHAU.satz, FINAL_HOMEPAGE_H1, 'der Satz steht so im Vorschaubild')
    assert.match(quelle('../../components/home/HomeHero.tsx'), /\{FINAL_HOMEPAGE_DEFINITION\}/)
    assert.equal(metadaten.description, FINAL_HOMEPAGE_DESCRIPTION)
    assert.equal(metadaten.openGraph.description, FINAL_HOMEPAGE_DESCRIPTION)
    assert.equal(metadaten.twitter.description, FINAL_HOMEPAGE_DESCRIPTION)
    assert.ok(FINAL_HOMEPAGE_DESCRIPTION.length <= 160)
    for (const wort of ['intelligente Reiseplattform', 'Route', 'Reisetage', 'Unterkünfte', 'Kosten', 'Einreise', 'noch fehlt']) {
      assert.ok(FINAL_HOMEPAGE_DESCRIPTION.includes(wort), `Beschreibung: ${wort}`)
      assert.ok(FINAL_HOMEPAGE_DEFINITION.includes(wort), `Hero: ${wort}`)
    }
    assert.match(FINAL_HOMEPAGE_DEFINITION, /sieh, was für deine Reise noch fehlt/)
    assert.doesNotMatch(FINAL_HOMEPAGE_DEFINITION, /erkenne/)
  })
})

describe('Startseite verspricht nur, was Jetnity kann', () => {
  test('keine Überwachung, keine Erinnerung, keine Automatik und kein Preisvergleich, auch nicht in Metadaten oder JSON-LD', () => {
    for (const satz of ALLE_AUSSAGEN) {
      assert.doesNotMatch(satz, /automatisch|erinner|benachrichtig|Echtzeit|live\b|rund um die Uhr/i, satz)
      assert.doesNotMatch(satz, /erkennt|Verspätung|Ausfall|passt (?:deinen|den) (?:Reise)?plan|plant .* um\b/i, satz)
      assert.doesNotMatch(satz, /vergleicht|Preisvergleich|günstigst|beste[nrs]? (?:Preis|Wahl|Verbindung)|Gesamtkosten|Schätzung/i, satz)
      assert.doesNotMatch(satz, /denkt (?:mit|voraus|weiter)|begleitet|Reisebegleiter|unterwegs/i, satz)
      assert.doesNotMatch(satz.replace('überwacht keine Flüge', ''), /überwach/i, `nur verneint: ${satz}`)
    }
  })

  test('die Frage nach der Flugänderung nennt die Grenze und den eigenen Weg', () => {
    const antwort = HOMEPAGE_FAQ.find((eintrag) => eintrag.frage.includes('Flug ändert'))?.antwort ?? ''
    assert.match(antwort, /Jetnity überwacht keine Flüge/)
    assert.match(antwort, /Fluggesellschaft/)
    assert.match(antwort, /Trägst du die neue Zeit ein/)
  })

  test('Buchung, Kosten, Konto und Einreise sind ohne Umschweife beantwortet', () => {
    const antwort = (stelle: string) => HOMEPAGE_FAQ.find((eintrag) => eintrag.frage.includes(stelle))?.antwort ?? ''
    assert.match(antwort('Bucht Jetnity'), /^Nein\./)
    assert.match(antwort('Bucht Jetnity'), /ersetzt keine Bestätigung des Anbieters/)
    assert.match(antwort('kostet'), /zurzeit kostenlos/)
    assert.match(antwort('kostet'), /beim Anbieter/)
    assert.match(antwort('Konto'), /nur auf diesem Gerät/)
    assert.match(antwort('verbindlich'), /^Nein\./)
    assert.match(antwort('verbindlich'), /zuständigen Behörde/)
  })

  test('die geforderten Fragen nennen Planung, Einreise, Pass, Zwischenstopp, Quelle und Änderung', () => {
    assert.equal(HOMEPAGE_FAQ.length, 11)
    const fragen: readonly string[] = HOMEPAGE_FAQ.map((eintrag) => eintrag.frage)
    for (const frage of [
      'Was ist Jetnity?',
      'Wie plane ich eine Reise mit Jetnity?',
      'Was muss ich bei der Einreise beachten?',
      'Welche Rolle spielen Reisepass und Zwischenstopps?',
      'Woher stammen die Einreiseinformationen?',
      'Bucht Jetnity für mich?',
      'Was kostet Jetnity?',
      'Brauche ich ein Konto?',
      'Was passiert bei Änderungen meiner Reise?',
    ]) assert.ok(fragen.includes(frage), frage)
    const antwort = (stelle: string) => HOMEPAGE_FAQ.find((eintrag) => eintrag.frage.includes(stelle))?.antwort ?? ''
    assert.match(antwort('Einreise beachten'), /Staatsangehörigkeit/)
    assert.match(antwort('Einreise beachten'), /bleibt offen/)
    assert.match(antwort('Einreise beachten'), /Aufenthaltsbewilligung/)
    assert.match(antwort('Zwischenstopps'), /je Pass/)
    assert.match(antwort('Zwischenstopps'), /Transitbestimmungen/)
    assert.match(antwort('Einreiseinformationen'), /amtlichen Quellen/)
    assert.match(antwort('Einreiseinformationen'), /keine Einreisezusage/)
    assert.match(antwort('Änderungen meiner Reise'), /bis du die Änderung übernimmst/)
    assert.match(HOMEPAGE_UNTERSCHIEDE.find((punkt) => punkt.thema.includes('Einreise'))?.text ?? '', /Reisendem und Pass/)
  })

  test('kein internes Vokabular, keine KI-Werbung und Schweizer Schreibweise', () => {
    for (const satz of ALLE_AUSSAGEN) {
      assert.doesNotMatch(satz, /\bKI\b|künstliche Intelligenz|Provision|Affiliate|Wie finanziert/i, satz)
      assert.doesNotMatch(satz, /In Vorbereitung|Kommt später|Heute nutzbar|synthetisch|Etappe|Planpunkt/, satz)
      assert.doesNotMatch(satz, /ß|!| – |„|“/, satz)
    }
  })
})

describe('Beispielreise auf der Startseite', () => {
  const html = renderToStaticMarkup(createElement(HomeReiseBeispiel))
  const ansicht = beispielansicht()

  test('ist als Beispiel mit frei gewählten Beträgen gekennzeichnet und trägt keine Bedienelemente', () => {
    assert.match(HOMEPAGE_BEISPIEL.text, /Beispielreise mit frei gewählten Beträgen/)
    assert.ok(html.includes(HOMEPAGE_BEISPIEL.text))
    assert.doesNotMatch(html, /<button|<a\b|<input/)
  })

  test('zeigt genau, was die Übersicht aus dieser Reise ableitet', () => {
    const offen = unterkunftAbdeckung(BEISPIELREISE, BEISPIELREISE.ohneTag)
    assert.equal(offen.naechteAbgedeckt, 4)
    assert.deepEqual(ansicht.schritte.map((schritt) => schritt.titel), [
      'Weiterreise nach Amsterdam planen', 'Unterkunft planen', 'Reisedokumente ergänzen',
    ])
    assert.deepEqual(ansicht.schritte[1]!.zeilen, ['4 Nächte sind noch offen: Amsterdam'])
    for (const schritt of ansicht.schritte) {
      assert.ok(html.includes(schritt.titel), schritt.titel)
      for (const zeile of schritt.zeilen) assert.ok(text(html).includes(zeile), zeile)
    }
    assert.deepEqual(ansicht.halte.map((halt) => halt.unterkunft), ['Pension in der Alfama', null])
  })

  test('die Kosten sind die Summe der Einträge, verglichen mit dem Budget', () => {
    const bild = kostenbild(BEISPIELREISE)
    assert.equal(ansicht.kosten.gesamt, bild.summen[0]!.gesamt)
    assert.equal(ansicht.kosten.arten.reduce((summe, zeile) => summe + zeile.betrag, 0), ansicht.kosten.gesamt)
    assert.equal(ansicht.kosten.gesamt + ansicht.kosten.rest, ansicht.kosten.budget)
    assert.match(text(html), /unter dem Budget/)
  })

  test('nennt weder Anbieter noch Buchung und hängt nicht am heutigen Datum', () => {
    for (const punkt of BEISPIELREISE.days.flatMap((tag) => tag.items)) {
      assert.equal(punkt.provider, null, punkt.id)
      assert.equal(punkt.bookingUrl, null, punkt.id)
      assert.equal(punkt.bookingStatus, 'unconfirmed', punkt.id)
    }
    assert.doesNotMatch(text(html), /gebucht|bestätigt|verfügbar|ab CHF|20\d\d/i)
  })

  test('Kostenbeträge bleiben unumbrochen und das Raster folgt der Behälterbreite', () => {
    const beispiel = quelle('../../components/home/HomeReiseBeispiel.tsx')
    const fenster = quelle('../../components/home/HomeProduktfenster.tsx')
    const css = quelle('../../styles/startseite.css')
    assert.equal(beispiel.includes('whitespace-normal'), false)
    assert.match(html, /data-preis/)
    assert.match(html, /hs-beispiel/)
    assert.match(fenster, /hs-produktfenster/)
    assert.doesNotMatch(fenster, /lg:grid-cols-\[minmax\(0,0\.8fr\)_minmax\(0,1\.2fr\)\]/)
    assert.doesNotMatch(beispiel, /sm:grid-cols-2/)
    assert.match(css, /container:\s*hs-beispiel\s*\/\s*inline-size/)
    assert.match(css, /container:\s*hs-beispiel-kosten\s*\/\s*inline-size/)
    assert.match(css, /container:\s*hs-produktfenster\s*\/\s*inline-size/)
    assert.match(css, /\.hs-beispiel \[data-preis\][\s\S]*white-space:\s*nowrap/)
    assert.match(css, /@container hs-hero-form \(max-width: 12rem\)/)
    assert.match(css, /font-size:\s*min\(1rem,\s*8\.6cqi\)/)
    assert.match(css, /@container hs-hero \(max-width: 17\.5rem\)/)
    assert.match(css, /@container hs-abschluss \(max-width: 28rem\)[\s\S]*flex-wrap:\s*nowrap/)
    assert.match(css, /@container hs-start \(max-width: 16rem\)/)
    assert.match(css, /container:\s*hs-karte\s*\/\s*inline-size/)
    assert.match(css, /@container hs-karte \(max-width: 17\.5rem\)/)
    assert.match(css, /@container hs-beispiel-schritte \(max-width: 14rem\)[\s\S]*align-items:\s*stretch/)
    assert.match(css, /@container hs-unterschied \(max-width: 44rem\)[\s\S]*werkzeuge-titel/)
    assert.match(css, /#entdecken a\[href="\/entdecken"\][\s\S]*max-width:\s*100%/)
    assert.match(css, /hyphens:\s*manual/)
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
    assert.equal(seite.includes('index: true'), false)
    assert.equal(seite.includes('genericCreateHrefFuerGast'), false)
    assert.equal(seite.includes('genericCreateCtaFuerSitzung'), false)
    assert.equal(seite.includes('gastreiseAnlegen'), false)
    assert.equal(seite.includes('sameAs'), false)
  })

  test('ein Raster für alle Abschnitte: jede Fläche der Startseite steht auf derselben Seitenbreite', () => {
    const dateien = ['HomeHero', 'HomeProduktfenster', 'HomeUnterschied', 'HomeBegleitung', 'HomeInspiration', 'HomeVertrauen'].map((name) => quelle(`../../components/home/${name}.tsx`))
    for (const datei of [...dateien, quelle('../../app/(public)/page.tsx')]) {
      assert.match(datei, /className=\{(?:SEITENBREITE|`\$\{SEITENBREITE\})/)
    }
    assert.match(quelle('../../app/(public)/page.tsx'), /HomeProduktfenster/)
    assert.match(quelle('../../app/(public)/page.tsx'), /HomeUnterschied/)
    assert.match(quelle('../../app/(public)/page.tsx'), /HomeBegleitung/)
    assert.match(quelle('../../app/(public)/page.tsx'), /HomeVertrauen/)
    assert.match(quelle('../../components/home/HomeUnterschied.tsx'), /HomeMiniUi|MiniRoute/)
    assert.match(quelle('../../components/home/HomeHero.tsx'), /hs-hero/)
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
    const fragen = renderToStaticMarkup(createElement(HomeFragen))
    assert.equal((fragen.match(/<details/g) ?? []).length, HOMEPAGE_FAQ.length)
    assert.equal((fragen.match(/<summary/g) ?? []).length, HOMEPAGE_FAQ.length)
    for (const eintrag of HOMEPAGE_FAQ) {
      assert.ok(fragen.includes(eintrag.frage), eintrag.frage)
      assert.ok(fragen.includes(eintrag.antwort), eintrag.frage)
    }
    assert.match(fragen, /id="fragen"/)
    assert.match(fragen, /id="pro"/, 'ältere Links zu Jetnity Pro führen zur Frage nach den Kosten')
    const code = quelle('../../components/home/HomeFragen.tsx')
    assert.equal(code.includes("'use client'"), false)
    assert.equal(code.includes('dangerouslySetInnerHTML'), false)
    assert.match(renderToStaticMarkup(createElement(HomeBegleitung)), /id="so-funktionierts"/)
    assert.match(quelle('../../components/home/HomeInspiration.tsx'), /id="entdecken"/)
    const produkt = renderToStaticMarkup(createElement(HomeProduktfenster))
    assert.match(produkt, /So sieht deine Reise in Jetnity aus/)
    assert.match(produkt, /article[^>]*bg-card/)
    assert.match(renderToStaticMarkup(createElement(HomeUnterschied)), /id="warum-jetnity"/)
    assert.match(renderToStaticMarkup(createElement(HomeVertrauen)), /id="fragen"/)
  })

  test('der Einreise-Check und die Datenquellen sind von der Startseite aus erreichbar', () => {
    assert.match(renderToStaticMarkup(createElement(HomeUnterschied)), /<a[^>]*href="\/einreise"/)
    const fragen = renderToStaticMarkup(createElement(HomeFragen))
    assert.match(fragen, /<a[^>]*href="\/einreise"/)
    assert.match(fragen, /<a[^>]*href="\/datenquellen"/)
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
