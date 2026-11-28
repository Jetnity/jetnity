import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import DatenquellenPage from '@/app/(public)/datenquellen/page'
import { useStadtbild } from '@/components/trips/organisieren/Stadtbild'
import { BildnachweisKnopf } from '@/components/ui/bildnachweis'
import { type UnsplashFoto } from '@/lib/travel-images/foto'
import { ILLUSTRATIONSHINWEIS, bildMitNachweis } from '@/lib/trips/organisieren/bildnachweise'
import { ortsillustration } from '@/lib/trips/organisieren/ortsillustration'
import { reisebildAusEtappe } from '@/lib/trips/organisieren/reisebilder'

const foto: UnsplashFoto = {
  quelle: 'unsplash',
  src: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1600',
  srcKlein: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=720',
  alt: 'Foto von Graz, Österreich',
  fotograf: 'Max Muster',
  fotografUrl: 'https://unsplash.com/@maxmuster?utm_source=jetnity&utm_medium=referral',
  fotoUrl: 'https://unsplash.com/photos/Dwu85P9SOIk?utm_source=jetnity&utm_medium=referral',
  plattformUrl: 'https://unsplash.com/?utm_source=jetnity&utm_medium=referral',
  lizenzUrl: 'https://unsplash.com/license',
}

describe('Nennung und Nachweis eines Unsplash-Fotos', () => {
  test('die Nennung steht nur hinter dem ⓘ: verborgen bis zum Antippen, mit Links zu Fotograf und Unsplash', () => {
    const html = renderToStaticMarkup(createElement(BildnachweisKnopf, { nachweis: bildMitNachweis(foto.src, foto).nachweis }))
    assert.match(html, /<button[^>]*aria-expanded="false"[^>]*>/, 'geschlossen, bis jemand tippt oder darüberfährt')
    assert.match(html, /<div[^>]*role="group"[^>]*hidden/, 'das Feld mit der Nennung ist verborgen')
    assert.match(html, /<a href="https:\/\/unsplash\.com\/@maxmuster\?utm_source=jetnity&amp;utm_medium=referral" target="_blank" rel="noopener noreferrer">Max Muster/)
    assert.match(html, /auf\s*<a href="https:\/\/unsplash\.com\/\?utm_source=jetnity&amp;utm_medium=referral" target="_blank" rel="noopener noreferrer">Unsplash/)
    assert.equal((html.match(/öffnet in neuem Tab/g) ?? []).length, 3, 'alle Links sagen, dass sie einen neuen Tab öffnen')
    const sichtbar = html.replace(/<div[^>]*role="group"[\s\S]*$/, '').replace(/<[^>]+>/g, '').trim()
    assert.equal(sichtbar, '', 'ausserhalb des Feldes steht kein Text zur Nennung')
  })

  test('der Nachweis hinter dem ⓘ nennt Fotograf (verlinkt), Plattform, Lizenz und Bearbeitung', () => {
    const bild = bildMitNachweis(foto.src, foto)
    assert.equal(bild.src, foto.src)
    assert.equal(bild.nachweis.medium, 'foto')
    assert.equal(bild.nachweis.urheber, 'Max Muster')
    assert.equal(bild.nachweis.urheberUrl, foto.fotografUrl)
    assert.equal(bild.nachweis.quelleUrl, foto.fotoUrl)
    assert.equal(bild.nachweis.plattform, 'Unsplash')
    assert.equal(bild.nachweis.lizenz, 'Unsplash-Lizenz')
    assert.equal(bild.nachweis.lizenzUrl, 'https://unsplash.com/license')
    const html = renderToStaticMarkup(createElement(BildnachweisKnopf, { nachweis: bild.nachweis }))
    assert.ok(html.includes('Max Muster'))
    assert.ok(html.includes(foto.fotografUrl.replace(/&/g, '&amp;')))
    assert.ok(html.includes('>Unsplash<'))
    assert.ok(html.includes('Unsplash-Lizenz'))
    assert.ok(html.includes('aria-label="Bildnachweis zum Foto"'))
  })

  test('ein Commons-Foto behält seinen Nachweis ohne Plattformverweis', () => {
    const bild = bildMitNachweis('https://upload.wikimedia.org/wikipedia/commons/a/ab/B.jpg', {
      title: 'B.jpg',
      author: 'Erika',
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:B.jpg',
    })
    assert.equal(bild.nachweis.urheberUrl, undefined)
    assert.equal(bild.nachweis.plattform, undefined)
    const html = renderToStaticMarkup(createElement(BildnachweisKnopf, { nachweis: bild.nachweis }))
    assert.ok(html.includes('commons.wikimedia.org'))
  })
})

describe('Seite «Datenquellen & Lizenzen»: Abschnitt «Fotos von Unsplash»', () => {
  const html = renderToStaticMarkup(createElement(DatenquellenPage))
  const abschnitt = /<section id="unsplash"[\s\S]*?<\/section>/.exec(html)?.[0] ?? ''

  test('der Abschnitt erklärt das ⓘ und verlinkt Unsplash und die Lizenz', () => {
    assert.ok(abschnitt, 'Abschnitt mit id="unsplash"')
    assert.match(abschnitt, />Fotos von Unsplash</)
    assert.match(abschnitt, /kleines Symbol ⓘ/)
    assert.match(abschnitt, /href="https:\/\/unsplash\.com\/\?utm_source=jetnity&amp;utm_medium=referral"/)
    assert.match(abschnitt, /href="https:\/\/unsplash\.com\/license"/)
    assert.match(abschnitt, /meldet der Server von Jetnity an Unsplash/)
    assert.match(abschnitt, /IP-Adresse/, 'der Weg des Bildes ist ehrlich benannt')
  })

  test('der Abschnitt hält die Schweizer Schreibweise ein und nennt weder Schlüssel noch Zugangsadresse', () => {
    assert.doesNotMatch(abschnitt, /ß/)
    assert.doesNotMatch(abschnitt, /UNSPLASH_ACCESS_KEY|api\.unsplash\.com|Client-ID/)
  })
})

describe('Illustration als Rückfall', () => {
  test('Bali hat eine freigegebene Illustration, gekennzeichnet und nie als Foto beschrieben', () => {
    const bild = ortsillustration({ placeId: 'geonames:1650535', countryCode: 'ID' })
    assert.ok(bild)
    assert.equal(bild.src, '/images/bali.png')
    assert.equal(bild.nachweis.medium, 'ki-illustration')
    assert.match(bild.alt, /^KI-Illustration:/)
    assert.ok(ILLUSTRATIONSHINWEIS.includes('Illustration'))
  })

  test('Zermatt bleibt neutral (Illustration zurückgehalten), unbekannte Orte und Länder ebenso', () => {
    assert.equal(ortsillustration({ placeId: 'geonames:2657928', countryCode: 'CH' }), null)
    assert.equal(ortsillustration({ placeId: 'geonames:2657915', countryCode: 'CH' }), null)
    assert.equal(ortsillustration({ placeId: 'geonames:2658000', countryCode: 'CH' }), null)
    assert.equal(ortsillustration({ placeId: 'geonames:1650535', countryCode: 'TH' }), null, 'Land widerspricht dem Ort')
    assert.equal(ortsillustration({ placeId: 'geonames:1650535', countryCode: null }), null)
    assert.equal(ortsillustration({ placeId: null, countryCode: 'ID' }), null)
    assert.equal(ortsillustration(undefined), null)
  })

  test('ein Ort mit Katalogbild bekommt nie eine Illustration, weil das Bild vor der Suche feststeht', () => {
    for (const etappe of [
      { name: 'Lissabon', countryCode: 'PT', placeId: 'geonames:2267057' },
      { name: 'Amsterdam', countryCode: 'NL', placeId: 'geonames:2759794' },
      { name: 'Zermatt', countryCode: 'CH', placeId: 'geonames:2657928' },
    ]) {
      assert.notEqual(reisebildAusEtappe(etappe), reisebildAusEtappe(), etappe.name)
    }
    assert.equal(reisebildAusEtappe({ name: 'Bali', countryCode: 'ID', placeId: 'geonames:1650535' }), reisebildAusEtappe())
  })
})

describe('Zugangsschlüssel', () => {
  const WURZEL = process.cwd()
  const AUSGENOMMEN = new Set(['node_modules', '.next', '.git', 'docs', 'supabase', 'playwright-report', 'test-results'])

  function dateien(ordner: string, treffer: string[] = []): string[] {
    for (const name of readdirSync(ordner)) {
      if (AUSGENOMMEN.has(name)) continue
      const pfad = join(ordner, name)
      const stat = statSync(pfad)
      if (stat.isDirectory()) dateien(pfad, treffer)
      else if (/\.(ts|tsx|js|jsx|mjs|css)$/.test(name) && !/\.test\.(ts|tsx|mjs)$/.test(name)) treffer.push(pfad)
    }
    return treffer
  }

  test('der Name der Variablen kommt in genau einer Programmdatei vor und nie mit NEXT_PUBLIC_', () => {
    const quellen = ['app', 'components', 'lib', 'scripts', 'hooks', 'types']
      .map((ordner) => join(WURZEL, ordner))
      .flatMap((ordner) => { try { return dateien(ordner) } catch { return [] } })
    const treffer = quellen.filter((pfad) => /UNSPLASH_ACCESS_KEY/.test(readFileSync(pfad, 'utf8'))).map((pfad) => relative(WURZEL, pfad))
    assert.deepEqual(treffer, ['lib/travel-images/unsplash.ts'])
    for (const pfad of quellen) {
      assert.doesNotMatch(readFileSync(pfad, 'utf8'), /NEXT_PUBLIC_UNSPLASH/i, relative(WURZEL, pfad))
    }
  })

  test('die Moduldatei ist server-only und der Client importiert nur die kleinen gemeinsamen Dateien', () => {
    assert.match(readFileSync(join(WURZEL, 'lib/travel-images/unsplash.ts'), 'utf8'), /^import 'server-only'/)
    assert.match(readFileSync(join(WURZEL, 'lib/travel-images/ort-lesen.ts'), 'utf8'), /^import 'server-only'/)
    const client = readFileSync(join(WURZEL, 'components/trips/organisieren/Stadtbild.tsx'), 'utf8')
    assert.doesNotMatch(client, /travel-images\/unsplash'/)
    assert.doesNotMatch(client, /travel-images\/ort-lesen/)
    assert.doesNotMatch(client, /process\.env/)
  })

  test('.env.example nennt den Namen ohne Wert und ohne NEXT_PUBLIC_', () => {
    const beispiel = readFileSync(join(WURZEL, '.env.example'), 'utf8')
    assert.match(beispiel, /^# UNSPLASH_ACCESS_KEY=$/m)
    assert.doesNotMatch(beispiel, /NEXT_PUBLIC_UNSPLASH/i)
    assert.doesNotMatch(beispiel, /^UNSPLASH_ACCESS_KEY=\S/m)
  })
})

describe('Reihenfolge der Bildquellen im Kopf einer Reise', () => {
  const wurzel = (ziel: Parameters<typeof useStadtbild>[0]) => {
    let ergebnis: ReturnType<typeof useStadtbild> | null = null
    const Probe = () => {
      ergebnis = useStadtbild(ziel, { illustration: true })
      return null
    }
    renderToStaticMarkup(createElement(Probe))
    assert.ok(ergebnis)
    return ergebnis as ReturnType<typeof useStadtbild>
  }

  test('ein Ziel mit Katalogbild zeigt das Katalogbild und nie die KI-Illustration', () => {
    const lissabon = wurzel({ name: 'Lissabon', countryCode: 'PT', placeId: 'geonames:2267057' })
    assert.equal(lissabon.src, '/images/organisieren/lisbon-commons.jpg')
    assert.equal(lissabon.illustration, null)
    assert.equal(lissabon.alt, '')
  })

  test('ein Ziel ohne Katalogbild zeigt nie vor Ende der Suche eine Illustration', () => {
    const bali = wurzel({ name: 'Bali', countryCode: 'ID', placeId: 'geonames:1650535' })
    assert.equal(bali.fertig, false)
    assert.equal(bali.illustration, null)
    assert.equal(bali.src, reisebildAusEtappe())
  })
})
