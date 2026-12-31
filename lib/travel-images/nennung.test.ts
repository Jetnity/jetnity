import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import DatenquellenPage from '@/app/(public)/datenquellen/page'
import { useStadtbild } from '@/components/trips/organisieren/Stadtbild'
import { BildnachweisKnopf } from '@/components/ui/bildnachweis'
import { UNSPLASH_LIZENZ_URL, type UnsplashFoto } from '@/lib/travel-images/foto'
import { fotoSuche, nenntNurLand } from '@/lib/travel-images/ziel'

const foto: UnsplashFoto = {
  quelle: 'unsplash',
  src: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1600',
  srcKlein: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=720',
  alt: 'Foto von Graz, Österreich',
  fotograf: 'Max Muster',
  fotografUrl: 'https://unsplash.com/@maxmuster?utm_source=jetnity&utm_medium=referral',
  fotoUrl: 'https://unsplash.com/photos/Dwu85P9SOIk?utm_source=jetnity&utm_medium=referral',
  plattformUrl: 'https://unsplash.com/?utm_source=jetnity&utm_medium=referral',
  lizenzUrl: UNSPLASH_LIZENZ_URL,
}

function linkPruefen(html: string, name: string, pfad: string) {
  const links = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
    .filter(([, , inhalt]) => inhalt!.replace(/<[^>]+>/g, '').replace(/ \(öffnet in neuem Tab\)/, '') === name)
  assert.equal(links.length, 1, `${name}: genau ein Link`)
  const url = new URL(links[0]![1]!.replace(/&amp;/g, '&'))
  assert.equal(url.origin, 'https://unsplash.com', name)
  assert.equal(url.pathname, pfad, name)
  assert.deepEqual(url.searchParams.getAll('utm_source'), ['jetnity'], name)
  assert.deepEqual(url.searchParams.getAll('utm_medium'), ['referral'], name)
}

describe('Nennung und Nachweis eines Unsplash-Fotos', () => {
  test('die Nennung steht nur hinter dem ⓘ: verborgen bis zum Antippen, mit Links zu Fotograf und Unsplash', () => {
    const html = renderToStaticMarkup(createElement(BildnachweisKnopf, { foto }))
    assert.match(html, /<button[^>]*aria-expanded="false"[^>]*>/, 'geschlossen, bis jemand tippt oder darüberfährt')
    assert.match(html, /<div[^>]*role="group"[^>]*hidden/, 'das Feld mit der Nennung ist verborgen')
    assert.match(html, /<a href="https:\/\/unsplash\.com\/@maxmuster\?utm_source=jetnity&amp;utm_medium=referral" target="_blank" rel="noopener noreferrer">Max Muster/)
    assert.match(html, /auf\s*<a href="https:\/\/unsplash\.com\/\?utm_source=jetnity&amp;utm_medium=referral" target="_blank" rel="noopener noreferrer">Unsplash/)
    assert.equal((html.match(/öffnet in neuem Tab/g) ?? []).length, 3, 'alle Links sagen, dass sie einen neuen Tab öffnen')
    const sichtbar = html.replace(/<div[^>]*role="group"[\s\S]*$/, '').replace(/<[^>]+>/g, '').trim()
    assert.equal(sichtbar, '', 'ausserhalb des Feldes steht kein Text zur Nennung')
  })

  test('der Nachweis hinter dem ⓘ nennt Fotograf (verlinkt), Plattform und Lizenz', () => {
    const html = renderToStaticMarkup(createElement(BildnachweisKnopf, { foto }))
    assert.ok(html.includes('Max Muster'))
    assert.ok(html.includes(foto.fotografUrl.replace(/&/g, '&amp;')))
    assert.ok(html.includes('>Unsplash<'))
    linkPruefen(html, foto.fotograf, new URL(foto.fotografUrl).pathname)
    linkPruefen(html, 'Unsplash', '/')
    linkPruefen(html, 'Unsplash-Lizenz', '/license')
    assert.ok(html.includes('Unsplash-Lizenz'))
    assert.ok(html.includes('Bildausschnitt je nach Darstellung'))
    assert.ok(html.includes('aria-label="Bildnachweis zum Foto"'))
  })

  test('der Nachweis kennt nur Unsplash: weder Creative-Commons-Zeilen noch eine Illustrationskennzeichnung', () => {
    const html = renderToStaticMarkup(createElement(BildnachweisKnopf, { foto }))
    assert.doesNotMatch(html, /CC BY|Creative Commons|Wikimedia|Commons|Illustration|OpenAI|KI-/)
  })
})

describe('Seite «Datenquellen & Lizenzen»: Abschnitt «Fotos von Unsplash»', () => {
  const html = renderToStaticMarkup(createElement(DatenquellenPage))
  const abschnitt = /<section id="unsplash"[\s\S]*?<\/section>/.exec(html)?.[0] ?? ''

  test('der Abschnitt erklärt das ⓘ und verlinkt Unsplash und die Lizenz', () => {
    assert.ok(abschnitt, 'Abschnitt mit id="unsplash"')
    assert.match(abschnitt, />Fotos von Unsplash</)
    assert.match(abschnitt, /Die Ortsfotos sind derzeit gesperrt/)
    assert.doesNotMatch(abschnitt, /in Vorschau- und Entwicklungsumgebungen aktiv/)
    assert.match(abschnitt, /kleines Symbol ⓘ/)
    linkPruefen(abschnitt, 'Unsplash', '/')
    linkPruefen(abschnitt, 'Unsplash-Lizenz', '/license')
    assert.match(abschnitt, /meldet dein Browser das an Jetnity und der Server von Jetnity meldet es an Unsplash/)
    assert.match(abschnitt, /nicht die Adresse der Jetnity-Seite/)
    assert.match(abschnitt, /IP-Adresse/, 'der Weg des Bildes ist ehrlich benannt')
  })

  test('der Abschnitt hält die Schweizer Schreibweise ein und nennt weder Schlüssel noch Zugangsadresse', () => {
    assert.doesNotMatch(abschnitt, /ß/)
    assert.doesNotMatch(abschnitt, /UNSPLASH_ACCESS_KEY|api\.unsplash\.com|Client-ID/)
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

describe('Eine Bildquelle im Kopf einer Reise: Unsplash, sonst das neutrale Motiv', () => {
  const wurzel = (ziel: Parameters<typeof useStadtbild>[0]) => {
    let ergebnis: ReturnType<typeof useStadtbild> | null = null
    const Probe = () => {
      ergebnis = useStadtbild(ziel)
      return null
    }
    renderToStaticMarkup(createElement(Probe))
    assert.ok(ergebnis)
    return ergebnis as ReturnType<typeof useStadtbild>
  }

  test('Orte, die früher ein Katalogbild hatten, zeigen ohne Freigabe das neutrale Motiv, nie ein Katalogbild', () => {
    for (const ziel of [
      { name: 'Lissabon', countryCode: 'PT', placeId: 'geonames:2267057' },
      { name: 'Amsterdam', countryCode: 'NL', placeId: 'geonames:2759794' },
      { name: 'Zermatt', countryCode: 'CH', placeId: 'geonames:2657928' },
      { name: 'Paris', countryCode: 'FR', placeId: 'geonames:2988507' },
      { name: 'Bangkok', countryCode: 'TH', placeId: 'geonames:1609350' },
    ]) {
      const bild = wurzel(ziel)
      assert.equal(bild.src, null, ziel.name)
      assert.equal(bild.photo, null, ziel.name)
      assert.equal(bild.alt, '', ziel.name)
      assert.equal(bild.fertig, true, ziel.name + ': keine offene Suche ohne Freigabe')
    }
  })

  test('ohne belegten Ort, mit Ländernamen oder ohne Etappe wird nichts gesucht und das neutrale Motiv bleibt', () => {
    for (const ziel of [
      undefined,
      { name: 'Thailand', countryCode: 'TH', placeId: null },
      { name: 'Thailand', countryCode: 'TH', placeId: 'geonames:1605651' },
      { name: 'Meine Städtereise', countryCode: 'FR', placeId: null },
    ]) {
      const bild = wurzel(ziel)
      assert.equal(bild.src, null)
      assert.equal(bild.photo, null)
      assert.equal(bild.fertig, true)
    }
  })

  test('die Suche geht nur mit belegter GeoNames-Kennung und Land, nie mit einem Namen', () => {
    assert.equal(fotoSuche({ name: 'Zermatt', countryCode: 'CH', placeId: 'geonames:2657928' }), 'place=geonames%3A2657928&country=CH')
    assert.equal(fotoSuche({ name: 'Zermatt', countryCode: 'CH', placeId: null }), '')
    assert.equal(fotoSuche({ name: 'Zermatt', countryCode: null, placeId: 'geonames:2657928' }), '')
    assert.equal(fotoSuche({ name: 'Zermatt', countryCode: 'CH', placeId: 'airport:ZRH' }), '')
    assert.equal(fotoSuche({ name: 'Schweiz', countryCode: 'CH', placeId: 'geonames:2658434' }), '')
    assert.equal(fotoSuche(undefined), '')
  })

  test('nenntNurLand erkennt ein Land, auch in Deutsch und Englisch, und nie einen Ort', () => {
    assert.equal(nenntNurLand({ name: 'Thailand', countryCode: 'TH', placeId: null }), true)
    assert.equal(nenntNurLand({ name: 'Switzerland', countryCode: 'CH', placeId: null }), true)
    assert.equal(nenntNurLand({ name: 'Schweiz', countryCode: 'CH', placeId: null }), true)
    assert.equal(nenntNurLand({ name: ' THAILAND ', countryCode: 'TH', placeId: null }), true)
    assert.equal(nenntNurLand({ name: 'Thailand', countryCode: 'FR', placeId: null }), false)
    assert.equal(nenntNurLand({ name: 'Thailand', countryCode: null, placeId: null }), false)
    assert.equal(nenntNurLand({ name: 'Bangkok', countryCode: 'TH', placeId: null }), false)
    assert.equal(nenntNurLand({ name: '  ', countryCode: 'TH', placeId: null }), false)
    assert.equal(nenntNurLand(undefined), false)
  })
})
