import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import DatenquellenPage from '@/app/(public)/datenquellen/page'
import { HomeInspiration } from '@/components/home/HomeInspiration'
import InspirationExplorer from '@/components/inspiration/explorer-1/InspirationExplorer'
import { Ortsbild, OrtsbildNachweis, Ortsbildgruppe } from '@/components/inspiration/Ortsbild'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'
import { cmsReference } from '@/lib/admin/content/cms/contract'
import { ENTDECKEN_ZIELE } from '@/lib/inspiration/explorer-1/katalog'
import { INSPIRATION_ZIELE } from '@/lib/places/inspiration'
import { TEILENBILD } from '@/lib/seo/startseitenbild'
import { MARKEN_VORSCHAU, VORSCHAUBILD_DATEI } from '@/lib/seo/vorschaubild-herkunft'
import type { UnsplashFoto } from '@/lib/travel-images/foto'

// Unsplash ist die einzige Fotoquelle für Ortsbilder (PO-Zusatz zu #1326). Diese Datei hält fest, dass es keinen
// Mischbetrieb mehr gibt: keine Katalogbilder, keine Commons-Fotos, keine KI-Illustrationen als Ortsbild; der einzige
// Rückfall ist das neutrale Jetnity-Motiv.

const WURZEL = process.cwd()

const foto: UnsplashFoto = {
  quelle: 'unsplash',
  src: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1600',
  srcKlein: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=720',
  alt: 'Foto von Bali, Indonesien',
  fotograf: 'Max Muster',
  fotografUrl: 'https://unsplash.com/@maxmuster?utm_source=jetnity&utm_medium=referral',
  fotoUrl: 'https://unsplash.com/photos/abc?utm_source=jetnity&utm_medium=referral',
  plattformUrl: 'https://unsplash.com/?utm_source=jetnity&utm_medium=referral',
  lizenzUrl: 'https://unsplash.com/license',
}

function quelldateien(ordner: string): string[] {
  const treffer: string[] = []
  for (const eintrag of readdirSync(join(WURZEL, ordner))) {
    const pfad = join(ordner, eintrag)
    if (statSync(join(WURZEL, pfad)).isDirectory()) {
      if (eintrag !== 'node_modules' && eintrag !== '.next') treffer.push(...quelldateien(pfad))
    } else if (/\.(?:ts|tsx|css|mjs|json)$/.test(eintrag) && !/\.test\.[cm]?tsx?$/.test(eintrag)) {
      treffer.push(pfad)
    }
  }
  return treffer
}

function dateien(ordner: string): string[] {
  const treffer: string[] = []
  for (const eintrag of readdirSync(join(WURZEL, ordner))) {
    const pfad = join(ordner, eintrag)
    if (statSync(join(WURZEL, pfad)).isDirectory()) treffer.push(...dateien(pfad))
    else treffer.push(pfad)
  }
  return treffer
}

const zaehle = (html: string, muster: RegExp) => (html.match(muster) ?? []).length
const sha256 = (pfad: string) => createHash('sha256').update(readFileSync(join(WURZEL, 'public', pfad))).digest('hex')

/** Der Text, den man sieht: ohne Attribute und ohne die verborgenen Felder der ⓘ. */
const sichtbarerText = (html: string) =>
  html
    .replace(/<div[^>]*role="group"[^>]*>[\s\S]*?<\/div><\/div>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')

describe('Quelltext: kein zweiter Bildweg', () => {
  const AKTIV = ['app', 'components', 'lib', 'styles', 'next.config.js']
  const aktiveDateien = () =>
    AKTIV.flatMap((eintrag) => (eintrag.includes('.') ? [eintrag] : quelldateien(eintrag)))

  test('kein aktiver Quelltext nennt Wikimedia Commons, Wikidata oder die mitgelieferten Katalogbilder', () => {
    const verstoesse: string[] = []
    for (const datei of aktiveDateien()) {
      const text = readFileSync(join(WURZEL, datei), 'utf8')
      if (/wikimedia|wikidata|commons\.wikimedia|upload\.wikimedia|images\/organisieren|reiseatlas\.webp|Bildnachweise\.txt/i.test(text)) verstoesse.push(datei)
    }
    assert.deepEqual(verstoesse, [])
  })

  test('die Module der alten Reihenfolge sind entfernt', () => {
    for (const datei of [
      'lib/travel-images/city-photo.ts',
      'lib/trips/organisieren/reisebilder.ts',
      'lib/trips/organisieren/ortsillustration.ts',
      'lib/trips/organisieren/bildnachweise.ts',
      'lib/inspiration/bildfreigabe.ts',
      'public/images/organisieren',
    ]) {
      assert.equal(existsSync(join(WURZEL, datei)), false, datei)
    }
  })

  test('kein aktiver Quelltext nennt eine der entfernten Illustrationsdateien ausser der CMS-Identität der Reiseideen', () => {
    const muster = /\/images\/(?:bali|lisbon|zermatt|amsterdam)\.(?:jpg|png)/
    const verstoesse = aktiveDateien().filter((datei) => muster.test(readFileSync(join(WURZEL, datei), 'utf8')))
    assert.deepEqual(verstoesse, ['lib/places/inspiration.ts'])
  })

  test('in public/images liegen nur noch die Marken-Linkvorschau und der Weltatlas der Etappenkarte', () => {
    const erwartet = [
      'public/images/jetnity-og.jpg',
      'public/images/reiseatlas/asia.webp',
      'public/images/reiseatlas/laender.json',
      'public/images/reiseatlas/world.webp',
    ]
    assert.deepEqual(dateien('public/images').sort(), erwartet)
  })

  test('der Weg /api/travel-images kennt nur Unsplash', () => {
    const route = readFileSync(join(WURZEL, 'app/api/travel-images/route.ts'), 'utf8')
    assert.match(route, /unsplashOrtsfoto/)
    assert.doesNotMatch(route, /cityPhoto\(|from '@\/lib\/travel-images\/city-photo'|commons|katalog/i)
  })
})

describe('Neutrales Jetnity-Motiv: der einzige Rückfall', () => {
  test('das Motiv ist reines CSS aus Markenfarben: keine Datei, keine Karte, kein Foto, keine Illustration', () => {
    const css = readFileSync(join(WURZEL, 'styles/globals.css'), 'utf8')
    const regel = /\n\s*\.jet-motiv \{([\s\S]*?)\n\s*\}/.exec(css)?.[1] ?? ''
    assert.ok(regel, '.jet-motiv ist definiert')
    assert.doesNotMatch(regel, /url\(/)
    assert.match(regel, /--jet-brand-900/)
    assert.match(regel, /gradient/)
  })

  test('das Motiv ist dekorativ: ohne Alt-Text, ohne Bildadresse, ohne Nennung', () => {
    const html = renderToStaticMarkup(createElement(Ortsmotiv))
    assert.match(html, /aria-hidden="true"/)
    assert.match(html, /data-ortsmotiv/)
    assert.match(html, /class="jet-motiv jet-motiv-fuellen"/)
    assert.doesNotMatch(html, /<img|src=|alt=|role="img"/)
    assert.equal(sichtbarerText(html).trim(), '')
  })

  test('Ortsbild ohne Foto zeigt das Motiv und kein ⓘ; mit Foto das Foto direkt von Unsplash und ein ⓘ', () => {
    const ohne = renderToStaticMarkup(createElement(Ortsbildgruppe, null, createElement(Ortsbild, { foto: null }), createElement(OrtsbildNachweis, { foto: null })))
    assert.match(ohne, /data-ortsmotiv/)
    assert.doesNotMatch(ohne, /<img|data-bildnachweis|images\.unsplash/)
    const mit = renderToStaticMarkup(createElement(Ortsbildgruppe, null, createElement(Ortsbild, { foto }), createElement(OrtsbildNachweis, { foto })))
    assert.ok(mit.includes(`src="${foto.srcKlein}"`))
    assert.ok(mit.includes(`alt="${foto.alt}"`))
    assert.doesNotMatch(mit, /data-ortsmotiv|_next\/image/)
    assert.equal(zaehle(mit, /data-bildnachweis/g), 1)
  })
})

describe('Anzeige: Startseite und Entdecken', () => {
  const ziele = ENTDECKEN_ZIELE.map((ziel) => ({ name: ziel.name, country: ziel.country, href: ziel.href ?? '/planen' }))

  function ohneFotos(html: string, status: string) {
    assert.equal(zaehle(html, /data-ortsmotiv/g), ziele.length, `${status} je Karte das neutrale Motiv`)
    assert.doesNotMatch(html, /<img|_next\/image|\/images\//, `${status} kein Bild ausser dem Motiv`)
    assert.doesNotMatch(html, /data-bildnachweis|Illustration|Unsplash/, `${status} ohne Foto gibt es nichts zu nennen`)
  }

  test('Startseite ohne Fotos (Ausfall, Production, kein Treffer): überall das Motiv, nie ein Katalogbild oder eine Illustration', () => {
    for (const status of ['static', 'published', 'supplemented', 'fallback'] as const) {
      ohneFotos(renderToStaticMarkup(createElement(HomeInspiration, { ziele, status })), status)
    }
  })

  test('Entdecken ohne Fotos: überall das Motiv, auch beim CMS-Rückfall', () => {
    for (const status of ['static', 'published', 'supplemented', 'fallback'] as const) {
      ohneFotos(renderToStaticMarkup(createElement(InspirationExplorer, { initial: { q: '', thema: 'alle' }, ziele: ENTDECKEN_ZIELE, status })), status)
    }
  })

  test('mit Foto ist das Foto das Bild: direkt vom Bild-Netzwerk, Nennung nur im ⓘ; die übrigen Karten zeigen das Motiv', () => {
    const html = renderToStaticMarkup(createElement(HomeInspiration, { ziele: [{ ...ziele[0]!, foto }, ...ziele.slice(1)], status: 'static' }))
    assert.ok(html.includes(`src="${foto.srcKlein}"`), 'das Foto kommt direkt von images.unsplash.com')
    assert.ok(html.includes(`alt="${foto.alt}"`))
    assert.doesNotMatch(html, /_next\/image|\/images\//, 'weder Bildserver noch eigene Bilddatei')
    assert.equal(zaehle(html, /data-bildnachweis/g), 1, 'ein ⓘ nur am Foto')
    assert.equal(zaehle(html, /data-ortsmotiv/g), ziele.length - 1)
    assert.match(html, /aria-label="Bildnachweis zum Foto"/)
    assert.ok(html.includes('Max Muster'))
    assert.doesNotMatch(sichtbarerText(html), /Max Muster|Unsplash|Foto von/, 'sichtbar steht keine Nennung')
    const entdecken = renderToStaticMarkup(createElement(InspirationExplorer, { initial: { q: '', thema: 'alle' }, ziele: ENTDECKEN_ZIELE, status: 'static', fotos: { [ENTDECKEN_ZIELE[0]!.zielId]: foto } }))
    assert.ok(entdecken.includes(`src="${foto.srcKlein}"`))
    assert.equal(zaehle(entdecken, /data-ortsmotiv/g), ENTDECKEN_ZIELE.length - 1)
    assert.doesNotMatch(sichtbarerText(entdecken), /Max Muster|Unsplash/)
  })

  test('die Komponenten der Reiseideen und des Heroes kennen keine Bilddatei und keine zweite Quelle', () => {
    for (const datei of [
      'components/home/HomeHero.tsx',
      'components/home/HomeInspiration.tsx',
      'components/inspiration/explorer-1/Inspirationskarte.tsx',
      'components/inspiration/Ortsbild.tsx',
      'components/trips/Reisekopf.tsx',
      'components/trips/Reisekarte.tsx',
      'components/trips/organisieren/Reisefoto.tsx',
      'components/trips/organisieren/Stadtbild.tsx',
    ]) {
      const code = readFileSync(join(WURZEL, datei), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
      assert.doesNotMatch(code, /\.(?:png|jpe?g|webp)['"`]|next\/image|illustration/i, datei)
    }
    assert.match(readFileSync(join(WURZEL, 'components/home/HomeHero.tsx'), 'utf8'), /Ortsbild/)
  })
})

describe('CMS-Identität der Reiseideen bleibt unverändert', () => {
  test('persistierte Referenz mit der redaktionellen Kennung und dem alten Bildpfad; das Bild wird nicht mehr angezeigt', () => {
    assert.deepEqual(
      INSPIRATION_ZIELE.map((ziel) => [ziel.placeId, ziel.image]),
      [
        ['geonames:1650535', '/images/bali.jpg'],
        ['geonames:2267057', '/images/lisbon.jpg'],
        ['geonames:2657915', '/images/zermatt.jpg'],
        ['geonames:2759794', '/images/amsterdam.jpg'],
      ],
    )
    assert.deepEqual(cmsReference('geonames:2657915'), {
      entryId: 'geonames:2657915', locale: 'de', name: 'Zermatt', country: 'Schweiz', image: '/images/zermatt.jpg',
    })
    assert.deepEqual(cmsReference('geonames:1650535'), {
      entryId: 'geonames:1650535', locale: 'de', name: 'Bali', country: 'Indonesien', image: '/images/bali.jpg',
    })
    assert.equal(cmsReference('geonames:2657928'), null, 'die Zielkennung ist kein CMS-Eintrag')
    for (const ziel of INSPIRATION_ZIELE) assert.equal(existsSync(join(WURZEL, 'public', ziel.image)), false, `${ziel.image} wird nicht mehr ausgeliefert`)
  })

  test('redaktionelle Kennung und Planungsziel von Zermatt sind getrennt, die Kennungen werden nicht gleichgesetzt', () => {
    const reiseidee = INSPIRATION_ZIELE.find((ziel) => ziel.name === 'Zermatt')!
    assert.equal(reiseidee.placeId, 'geonames:2657915')
    assert.equal(reiseidee.zielId, 'geonames:2657928')
    for (const ziel of INSPIRATION_ZIELE.filter((eintrag) => eintrag.name !== 'Zermatt')) assert.equal(ziel.zielId, ziel.placeId, ziel.name)
  })
})

describe('Seite «Datenquellen & Lizenzen»: eine Bildquelle', () => {
  const html = renderToStaticMarkup(createElement(DatenquellenPage))

  test('Unsplash ist als einzige Fotoquelle genannt, der Rückfall ist das neutrale Motiv', () => {
    assert.match(html, /Unsplash ist die einzige Fotoquelle für Ortsbilder/)
    assert.match(html, /neutrales Motiv in Markengrün/)
    assert.match(html, /nur das neutrale Motiv/, 'Production zeigt bis zur Freigabe nur das Motiv')
  })

  test('keine Creative-Commons-Nennungszeilen, keine Commons-Fotos, keine Liste mitgelieferter Reisebilder', () => {
    // Die Ortsdaten von GeoNames stehen weiterhin unter CC BY 4.0; das sind keine Bilder.
    assert.doesNotMatch(html, /Wikimedia|Wikidata|CC BY-SA|CC BY 3\.0|Kája Kinová|Bildnachweise<|Textdatei|Reisefotografien|ki-illustrationen/)
  })

  test('das Vorschaubild beim Teilen ist die Wortmarke auf Markengrund, kein Foto und keine künstlich erzeugte Illustration', () => {
    const abschnitt = /<section id="linkvorschau"[\s\S]*?<\/section>/.exec(html)?.[0] ?? ''
    assert.ok(abschnitt, 'Abschnitt mit id="linkvorschau"')
    assert.ok(abschnitt.includes(MARKEN_VORSCHAU.satz))
    assert.ok(abschnitt.includes(MARKEN_VORSCHAU.sha256))
    assert.match(abschnitt, /kein Foto/)
    assert.match(abschnitt, /keine künstlich erzeugte Illustration/)
    assert.doesNotMatch(html, /\bKI\b/, 'das Kürzel steht nirgends in kundensichtbarem Text')
    assert.match(abschnitt, /kein Bild eines Ortes/)
    assert.match(abschnitt, /erscheint nirgends in der Oberfläche/)
    assert.doesNotMatch(abschnitt, /OpenAI|KI-generiert|hero-bali|C2PA|Creative-Commons/)
  })

  test('Schweizer Schreibweise, kein Schlüssel, keine Zugangsadresse', () => {
    const abschnitt = /<section id="unsplash"[\s\S]*?<\/section>/.exec(html)?.[0] ?? ''
    assert.doesNotMatch(abschnitt, /ß/)
    assert.doesNotMatch(abschnitt, /UNSPLASH_ACCESS_KEY|api\.unsplash\.com|Client-ID/)
  })
})

const PNG_SIGNATUR = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const JPEG_SIGNATUR = Buffer.from([0xff, 0xd8, 0xff])

function pngAbmessungen(bild: Buffer) {
  assert.ok(bild.subarray(0, 8).equals(PNG_SIGNATUR), 'keine PNG-Signatur')
  assert.equal(bild.subarray(12, 16).toString('latin1'), 'IHDR')
  return { breite: bild.readUInt32BE(16), hoehe: bild.readUInt32BE(20) }
}

function jpegAbmessungen(bild: Buffer) {
  assert.ok(bild.subarray(0, 3).equals(JPEG_SIGNATUR), 'keine JPEG-Signatur')
  let offset = 2
  while (offset + 9 < bild.length) {
    assert.equal(bild[offset], 0xff, `JPEG-Marker bei ${offset}`)
    const marker = bild[offset + 1]!
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { hoehe: bild.readUInt16BE(offset + 5), breite: bild.readUInt16BE(offset + 7), baseline: marker === 0xc0 }
    }
    offset += 2 + bild.readUInt16BE(offset + 2)
  }
  throw new Error('JPEG ohne Bildrahmen')
}

describe('Vorschaubild für die Linkvorschau: Wortmarke auf Markengrund, kein Ortsfoto', () => {
  test('Endung und Inhalt jeder ausgelieferten Rasterdatei stimmen überein', () => {
    const falsch: string[] = []
    for (const datei of dateien('public').filter((pfad) => /\.(?:png|jpe?g|webp)$/i.test(pfad))) {
      const bild = readFileSync(join(WURZEL, datei))
      const endung = datei.slice(datei.lastIndexOf('.') + 1).toLowerCase()
      const passt = endung === 'png' ? bild.subarray(0, 8).equals(PNG_SIGNATUR)
        : endung === 'webp' ? bild.subarray(0, 4).toString('latin1') === 'RIFF' && bild.subarray(8, 12).toString('latin1') === 'WEBP'
        : bild.subarray(0, 3).equals(JPEG_SIGNATUR)
      if (!passt) falsch.push(relative(WURZEL, join(WURZEL, datei)))
    }
    assert.deepEqual(falsch, [])
  })

  test('die Wortmarke, aus der das Vorschaubild entsteht, ist unverändert an ihren Nachweis gebunden', () => {
    assert.equal(sha256(MARKEN_VORSCHAU.wortmarke.datei.replace(/^\//, '')), MARKEN_VORSCHAU.wortmarke.sha256)
    assert.deepEqual(pngAbmessungen(readFileSync(join(WURZEL, 'public/brand/jetnity-logo.png'))), { breite: 384, hoehe: 128 })
  })

  test('das Vorschaubild ist ein echtes Baseline-JPEG, 1200 × 630 px, unter 300 KB, und an Prüfsumme und Wortmarke gebunden', () => {
    const bild = readFileSync(join(WURZEL, 'public', TEILENBILD.pfad))
    assert.equal(TEILENBILD.pfad.endsWith('.jpg'), true)
    assert.equal(TEILENBILD.mime, 'image/jpeg')
    assert.equal(VORSCHAUBILD_DATEI, TEILENBILD.pfad)
    assert.equal(MARKEN_VORSCHAU.datei, TEILENBILD.pfad)
    const echt = jpegAbmessungen(bild)
    assert.equal(echt.breite, 1200)
    assert.equal(echt.hoehe, 630)
    assert.equal(echt.breite, TEILENBILD.breite)
    assert.equal(echt.hoehe, TEILENBILD.hoehe)
    assert.equal(echt.baseline, true, 'Baseline-JPEG: von allen Vorschau-Abrufern lesbar')
    assert.ok(bild.length < 300_000, `${bild.length} Bytes`)
    assert.equal(MARKEN_VORSCHAU.bytes, bild.length)
    assert.equal(MARKEN_VORSCHAU.breite, echt.breite)
    assert.equal(MARKEN_VORSCHAU.hoehe, echt.hoehe)
    assert.equal(MARKEN_VORSCHAU.mime, TEILENBILD.mime)
    const summe = createHash('sha256').update(bild).digest('hex')
    assert.equal(MARKEN_VORSCHAU.sha256, summe)
    assert.notEqual(summe, sha256(MARKEN_VORSCHAU.wortmarke.datei.replace(/^\//, '')), 'das Vorschaubild ist nicht die Wortmarke selbst')
    assert.doesNotMatch(TEILENBILD.pfad, /bali|hero-/)
  })

  test('das Vorschaubild trägt keine Foto- oder KI-Metadaten und behauptet keinen Ort', () => {
    const text = readFileSync(join(WURZEL, 'public', TEILENBILD.pfad)).toString('latin1')
    assert.doesNotMatch(text, /c2pa|jumb|Exif|http:\/\/ns\.adobe\.com|Bali|Unsplash|KI-Illustration/i)
    assert.match(MARKEN_VORSCHAU.bildbeschreibung, /Kein Foto/)
    assert.match(MARKEN_VORSCHAU.bildbeschreibung, /keine künstlich erzeugte Illustration/)
    assert.equal(MARKEN_VORSCHAU.urheber, 'Jetnity')
    assert.match(TEILENBILD.alt, /kein Foto eines Ortes/)
    assert.doesNotMatch(TEILENBILD.alt, /KI-Illustration|Bali/)
  })

  test('Open Graph, Twitter und JSON-LD verwenden dasselbe Markenbild und keine Ortsdatei', () => {
    for (const datei of ['app/layout.tsx', 'app/(public)/layout.tsx', 'app/(public)/page.tsx', 'lib/seo/final-homepage.ts']) {
      const code = readFileSync(join(WURZEL, datei), 'utf8')
      assert.match(code, /TEILENBILD/, datei)
      assert.doesNotMatch(code, /hero-bali|jetnity-reiseplaner-share|KI_URHEBER|KI-Illustration/, datei)
    }
  })
})
