import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Ortsbild, OrtsbildNachweis } from '@/components/inspiration/Ortsbild'
import { MiniaturBild } from '@/components/trips/organisieren/Stadtbild'
import type { UnsplashFoto } from '@/lib/travel-images/foto'

// Alle Flächen, auf denen ein Ortsfoto stehen kann: Reisekopf, Etappen (Karte, Liste, Detail, Miniatur), Reisekarten,
// Hero, Reiseideen, Entdecken. Jedes echte Foto trägt sein ⓘ und meldet seine Darstellung, jedes fehlende oder
// fehlerhafte Foto wird zum neutralen Motiv ohne ⓘ. Die Probe im echten Browser steht in `scripts/unsplash-ortsbilder/`.

const WURZEL = process.cwd()
const lesen = (pfad: string) => readFileSync(join(WURZEL, pfad), 'utf8')

const foto: UnsplashFoto = {
  quelle: 'unsplash',
  src: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1600&q=75&fit=max&auto=format',
  srcKlein: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=720&q=75&fit=max&auto=format',
  alt: 'Foto von Zermatt, Schweiz',
  fotograf: 'Max Muster',
  fotografUrl: 'https://unsplash.com/@maxmuster?utm_source=jetnity&utm_medium=referral',
  fotoUrl: 'https://unsplash.com/photos/Dwu85P9SOIk?utm_source=jetnity&utm_medium=referral',
  plattformUrl: 'https://unsplash.com/?utm_source=jetnity&utm_medium=referral',
  lizenzUrl: 'https://unsplash.com/license',
  meldung: 'nutzlast.signatur',
}

describe('Etappen-Miniatur (Liste, Detail): Foto mit eigenem ⓘ oder neutrales Motiv', () => {
  test('mit Foto: dekoratives Bild direkt vom Bild-Netzwerk, ohne Referrer, ohne Text, ohne Link und ohne Knopf in der Miniatur', () => {
    const html = renderToStaticMarkup(createElement(MiniaturBild, { src: foto.srcKlein, className: 'et-thumb' }))
    assert.match(html, /^<span class="et-thumb" data-miniatur-foto="true"><img /)
    assert.match(html, / alt=""/, 'dekorativ: die Kachel nennt den Ort im Text')
    assert.match(html, /referrerPolicy="no-referrer"|referrerpolicy="no-referrer"/i)
    assert.match(html, /src="https:\/\/images\.unsplash\.com\/photo-1531366936337-7c912a4589a7\?/)
    assert.match(html, /loading="lazy"/)
    assert.doesNotMatch(html, /<a |<button|bildnachweis|data-ortsmotiv/, 'das ⓘ steht neben der Miniatur, nie darin (Knopf im Knopf)')
    assert.equal(html.replace(/<[^>]+>/g, '').trim(), '', 'kein sichtbarer Text')
  })

  test('ohne Adresse (kein Foto, Foto fehlerhaft geladen): nur das neutrale Motiv, ohne Bild, ohne Alt-Text, ohne ⓘ', () => {
    const html = renderToStaticMarkup(createElement(MiniaturBild, { src: null, className: 'et-thumb' }))
    assert.match(html, /aria-hidden="true"/)
    assert.match(html, /data-ortsmotiv=""/)
    assert.match(html, /class="jet-motiv et-thumb"/, 'das Motiv füllt die Miniatur nicht über den Container hinaus (fuellen=false)')
    assert.doesNotMatch(html, /<img|<a |<button|bildnachweis|unsplash/i)
  })

  test('das ⓘ der Miniatur steht als Geschwister ausserhalb des Knopfes der Kachel und nur bei einer Etappe', () => {
    const quelle = lesen('components/trips/reiseplan/Etappenplan.tsx')
    const zeile = /<div className="et-stage-zeile"[\s\S]*?\n {6}<\/div>/.exec(quelle)?.[0] ?? ''
    assert.ok(zeile, 'Zeile der Etappe gefunden')
    const knopf = /<button\s+type="button"\s+className="et-stage"[\s\S]*?<\/button>/.exec(zeile)?.[0] ?? ''
    assert.ok(knopf.includes('<StadtbildMiniatur className="et-thumb" ziel={stage} />'), 'die Miniatur ist Teil des Knopfes')
    assert.doesNotMatch(knopf, /StadtbildNachweis|BildnachweisKnopf|<a\s|<button[\s\S]*<button/, 'im Knopf kein weiteres bedienbares Element')
    const nachKnopf = zeile.slice(zeile.indexOf(knopf) + knopf.length)
    assert.match(nachKnopf, /\{stage \? <StadtbildNachweis ziel=\{stage\} ecke="miniatur" richtung="unten" \/> : null\}/, 'das ⓘ folgt als Geschwister und nur mit Etappe')
  })

  test('Detailansicht der Etappe: Miniatur und ⓘ stehen nebeneinander, nicht ineinander', () => {
    const quelle = lesen('components/trips/reiseplan/Etappenplan.tsx')
    const titel = /<div className="et-detail-title">[\s\S]*?<\/div>\s*<\/div>/.exec(quelle)?.[0] ?? ''
    assert.match(titel, /<StadtbildMiniatur className="et-thumb detail" ziel=\{activeStage\} \/>/)
    assert.match(titel, /\{activeStage && <StadtbildNachweis ziel=\{activeStage\} \/>\}/)
  })

  test('die Stile der Miniatur: Bild füllt die Fläche, das ⓘ fängt nur auf seinem Knopf Eingaben ab', () => {
    const css = lesen('components/trips/reiseplan/etappen.css')
    assert.match(css, /\.et-thumb\[data-miniatur-foto\][\s\S]*?\{[^}]*overflow:\s*hidden/)
    assert.match(css, /\.et-thumb\[data-miniatur-foto\] img[\s\S]*?\{[^}]*object-fit:\s*cover/)
    assert.match(css, /\.et-stage-zeile > \.bildnachweis\[data-ecke='miniatur'\] \{[^}]*pointer-events:\s*none/, 'die Hülle fängt keine Eingaben der Kachel ab')
    assert.match(css, /\.et-stage-zeile > \.bildnachweis\[data-ecke='miniatur'\] > \.bildnachweis-knopf \{[^}]*pointer-events:\s*auto/, 'nur der Knopf nimmt Eingaben an')
  })
})

describe('Ortsbild (Hero, Reiseideen, Entdecken): Foto oder Motiv, ⓘ nur zum echten Foto', () => {
  test('mit Foto: Alt-Text auf Schweizerdeutsch, kein Referrer, Bild-Netzwerk direkt, und das ⓘ mit Fotograf, Unsplash, UTM und Lizenz', () => {
    const bild = renderToStaticMarkup(createElement(Ortsbild, { foto, groesse: 'gross', prioritaet: true }))
    assert.match(bild, /alt="Foto von Zermatt, Schweiz"/)
    assert.match(bild, /src="https:\/\/images\.unsplash\.com\/photo-1531366936337-7c912a4589a7\?w=1600/)
    assert.match(bild, /referrerPolicy="no-referrer"|referrerpolicy="no-referrer"/i)
    assert.doesNotMatch(bild, /data-ortsmotiv/)
    const nachweis = renderToStaticMarkup(createElement(OrtsbildNachweis, { foto }))
    assert.match(nachweis, /<button[^>]*aria-expanded="false"/)
    // Auch vorhandene Fotodaten mit alter Lizenzadresse müssen den aktuellen Link zeigen.
    const lizenzLinks = [...nachweis.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>Unsplash-Lizenz</g)]
    assert.equal(lizenzLinks.length, 1, 'genau ein gerenderter Link «Unsplash-Lizenz»')
    const adresse = lizenzLinks[0]?.[1]
    assert.ok(adresse)
    const lizenz = new URL(adresse.replace(/&amp;/g, '&'))
    assert.equal(lizenz.origin, 'https://unsplash.com')
    assert.equal(lizenz.pathname, '/license')
    assert.deepEqual(lizenz.searchParams.getAll('utm_source'), ['jetnity'])
    assert.deepEqual(lizenz.searchParams.getAll('utm_medium'), ['referral'])
  })

  test('ohne Foto: nur das Motiv und nirgends ein ⓘ', () => {
    for (const leer of [null, undefined]) {
      const bild = renderToStaticMarkup(createElement(Ortsbild, { foto: leer }))
      assert.match(bild, /data-ortsmotiv=""/)
      assert.doesNotMatch(bild, /<img|bildnachweis/)
      assert.equal(renderToStaticMarkup(createElement(OrtsbildNachweis, { foto: leer ?? null })), '')
    }
  })
})

describe('Quelltext aller Flächen mit Ortsfoto', () => {
  function quellen(ordner: string, treffer: string[] = []): string[] {
    for (const name of readdirSync(join(WURZEL, ordner))) {
      const pfad = join(ordner, name)
      if (statSync(join(WURZEL, pfad)).isDirectory()) quellen(pfad, treffer)
      else if (/\.tsx$/.test(name) && !/\.test\./.test(name)) treffer.push(pfad)
    }
    return treffer
  }
  const mitFoto = ['components', 'app'].flatMap((o) => quellen(o)).filter((p) => /fotoVerwendet|useFotoBild/.test(lesen(p)))

  test('die Flächen sind genau diese: Reisekopf, Reisefoto (Karten), Miniatur/Stadtbild, Ortsbild (Hero, Reiseideen, Entdecken)', () => {
    assert.deepEqual(
      mitFoto.map((p) => relative('', p)).sort(),
      [
        'components/inspiration/Ortsbild.tsx',
        'components/trips/Reisekopf.tsx',
        'components/trips/organisieren/Reisefoto.tsx',
        'components/trips/organisieren/Stadtbild.tsx',
      ],
    )
  })

  test('jedes Foto-Bild meldet die Darstellung (onLoad), fällt bei Fehlern aufs Motiv zurück (onError) und sendet keinen Referrer', () => {
    for (const pfad of mitFoto) {
      const quelle = lesen(pfad)
      const bilder = quelle.match(/<img\b[\s\S]*?\/>/g) ?? []
      assert.ok(bilder.length >= 1, pfad)
      for (const bild of bilder) {
        assert.match(bild, /referrerPolicy="no-referrer"/, `${pfad}: kein Referrer`)
        assert.match(bild, /onLoad=/, `${pfad}: meldet die tatsächliche Darstellung`)
        assert.match(bild, /onError=/, `${pfad}: Fehler führen zum Motiv`)
      }
      assert.match(quelle, /Ortsmotiv/, `${pfad}: das neutrale Motiv ist der Rückfall`)
    }
  })

  test('keine Fläche lädt ein Ortsfoto über eigene Bild-Optimierung, eine feste Datei oder eine zweite Quelle', () => {
    for (const pfad of mitFoto) {
      const quelle = lesen(pfad).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
      assert.doesNotMatch(quelle, /next\/image|_next\/image|\/images\/|wikimedia|wikipedia|commons|openai/i, pfad)
    }
  })

  test('der Fehlerzustand ist einer für Bild und ⓘ: Stadtbild und Ortsbild lassen das ⓘ mit dem Bild verschwinden', () => {
    const stadtbild = lesen('components/trips/organisieren/Stadtbild.tsx')
    assert.match(stadtbild, /const fehlt = useBildFehlt\(geladenSrc\)\s+const photo = fehlt \? null : geladen/, 'ein fehlerhaftes Bild macht das Foto zu null: kein Bild, kein ⓘ')
    assert.match(stadtbild, /return photo \? <BildnachweisKnopf/, 'das ⓘ gibt es nur zu einem Foto')
    const ortsbild = lesen('components/inspiration/Ortsbild.tsx')
    assert.match(ortsbild, /if \(!foto \|\| gruppe\?\.fehlt\) return null/)
  })
})
