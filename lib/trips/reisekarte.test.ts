import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import PersoenlicherReiseeinstieg from '@/components/account/PersoenlicherReiseeinstieg'
import Reisekarte from '@/components/trips/Reisekarte'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'
import { Leerzustand } from '@/components/ui/leerzustand'
import { motivVariante } from '@/lib/ui/motiv-variante'
import type { TripSummary } from '@/types/trips'

const reise = {
  id: 'reise-1', title: 'Frühling in Lissabon', status: 'planned', origin: 'Zürich',
  startDate: '2027-03-18', endDate: '2027-03-22', travellers: 2, dayCount: 5, itemCount: 3,
  stages: [{ name: 'Lissabon', position: 1, countryCode: 'PT', placeId: 'geonames:2267057' }],
} as unknown as TripSummary

const karte = (wert: Partial<TripSummary> = {}, quelle: 'guest' | 'account' = 'account') =>
  renderToStaticMarkup(createElement(Reisekarte, { reise: { ...reise, ...wert }, href: '/reisen/reise-1', quelle }))

describe('Reisekarte auf /reisen', () => {
  test('trägt Titel, Orte, Status, Zeitraum, Personen und Umfang; genau ein Link, und der steht im Titel', () => {
    const html = karte()
    for (const text of ['Frühling in Lissabon', 'Lissabon · ab Zürich', '2 Personen', '5 Tage · 3 Planpunkte', '2027']) assert.ok(html.includes(text), text)
    assert.equal(html.match(/<a /g)?.length, 1)
    assert.match(html, /<h2[^>]*><a [^>]*data-reisekarte-link/)
    assert.doesNotMatch(html, /Nur auf diesem Gerät/)
    assert.match(karte({}, 'guest'), /Nur auf diesem Gerät/)
    assert.match(karte({ startDate: null, endDate: null }), /Zeitraum noch offen/)
  })

  test('kürzt weder den Titel noch die Orte: beides steht nur hier und wäre sonst nicht zu lesen', () => {
    const titel = 'Grosse Familienrundreise durch Südostasien mit Zwischenhalten in Bangkok, Chiang Mai und Luang Prabang im Frühling 2027'
    const stages = ['Wien', 'Graz', 'Klagenfurt', 'Triest', 'Venedig', 'Verona', 'Bozen', 'Innsbruck'].map((name, i) => ({ name, position: i + 1 }))
    const html = karte({ title: titel, stages } as Partial<TripSummary>)
    assert.ok(html.includes(titel))
    assert.ok(html.includes('Wien · Graz · Klagenfurt · Triest · Venedig · Verona · Bozen · Innsbruck · ab Zürich'))
    assert.doesNotMatch(html, /line-clamp|truncate|text-ellipsis/)
  })

  test('das Bildfeld wächst mit dem Text und hat eine feste Breite; WebKit macht es sonst breiter als die Karte', () => {
    assert.match(karte(), /class="relative flex aspect-\[16\/10\] w-full grow /)
  })

  test('ohne Foto steht das neutrale Motiv ohne ⓘ im Bildfeld, nie eine einfarbige Fläche', () => {
    for (const html of [karte(), karte({ stages: [] })]) {
      assert.match(html, /data-ortsmotiv/)
      assert.doesNotMatch(html, /<img|data-bildnachweis|bg-brand-[89]00/)
    }
  })

  test('der Einstieg zeigt ohne Foto ebenfalls das Motiv und führt zur zuletzt bearbeiteten Reise', () => {
    const html = renderToStaticMarkup(createElement(PersoenlicherReiseeinstieg, { reisen: [reise] }))
    assert.match(html, /data-ortsmotiv/)
    assert.match(html, /href="\/reisen\/reise-1"/)
    assert.doesNotMatch(html, /<img|data-bildnachweis/)
    assert.match(renderToStaticMarkup(createElement(PersoenlicherReiseeinstieg, { reisen: [] })), /data-ortsmotiv/)
  })

  test('im Einstieg gehören Foto und ⓘ zur selben Bilddatei: fehlt die grosse, verschwindet beides', () => {
    const einstieg = readFileSync(join(process.cwd(), 'components/account/PersoenlicherReiseeinstieg.tsx'), 'utf8')
    assert.match(einstieg, /<Reisefoto ziel=\{ziel\} groesse="gross"/)
    assert.match(einstieg, /<StadtbildNachweis ziel=\{ziel\} groesse="gross"/)
    const nachweis = readFileSync(join(process.cwd(), 'components/trips/organisieren/Stadtbild.tsx'), 'utf8').split('export function StadtbildNachweis')[1]!.split('export function')[0]!
    assert.match(nachweis, /groesse = 'klein'/)
    assert.match(nachweis, /useStadtbild\(ziel, \{ groesse \}\)/)
  })

  test('das Foto kommt nur über die bestehende Bildkomponente, das ⓘ liegt ausserhalb des Links', () => {
    const quelle = readFileSync(join(process.cwd(), 'components/trips/Reisekarte.tsx'), 'utf8')
    assert.match(quelle, /<Reisefoto ziel=\{ziel\}/)
    assert.ok(quelle.indexOf('<StadtbildNachweis ziel={ziel}') > quelle.indexOf('</Link>'))
  })
})

describe('Neutrales Motiv: Landschaft in Spielarten', () => {
  const css = readFileSync(join(process.cwd(), 'styles/globals.css'), 'utf8')

  test('die Spielart hängt fest am Schlüssel, und jede mögliche ist im Stylesheet bekannt', () => {
    assert.equal(motivVariante('reise-1'), motivVariante('reise-1'))
    const arten = new Set(Array.from({ length: 80 }, (_, i) => motivVariante(`reise-${i}`)))
    assert.deepEqual([...arten].sort(), ['0', '1', '2', '3'])
    for (const art of ['1', '2', '3']) assert.ok(css.includes(`[data-motiv="${art}"] .jet-motiv {`), art)
    assert.match(css, /\.workspace-shell\[data-workspace-theme="dark"\] \.jet-motiv \{/)
    assert.match(css, /html\[data-workspace-theme="dark"\] :is\(\.workspace-shell, \[data-white-mint="home"\]\) \.jet-motiv,/, 'auch öffentliche Seiten zeigen dunkel die Dämmerung')
  })

  test('besteht aus Himmel, Sonne und Höhenzügen, ganz aus Marken-Tokens und ohne Datei', () => {
    const block = css.slice(css.indexOf('  .jet-motiv {'), css.indexOf('  .jet-motiv-fuellen {'))
    assert.match(block, /\.jet-motiv::before/)
    assert.match(block, /\.jet-motiv::after/)
    assert.doesNotMatch(block, /url\(|#[0-9a-f]{3,8}\b|rgb\(\d/)
  })

  test('der Verlauf im Hero reicht am Desktop bis hinter den Text und gibt danach das Bild frei', () => {
    const hero = readFileSync(join(process.cwd(), 'styles/startseite.css'), 'utf8')
    const breit = hero.slice(hero.lastIndexOf('.hs-hero-verlauf {'))
    const stufen = [...breit.matchAll(/brand-900\) \/ ([\d.]+)\) ([\d.]+)(?:rem)?/g)].map(([, deckung, rem]) => [Number(deckung), Number(rem)] as const)
    // Der Text endet bei 4 rem Rand + 42 rem Feld. Bis dahin deckt der Verlauf mindestens zwei Drittel.
    assert.ok(stufen.filter(([, rem]) => rem <= 47).every(([deckung]) => deckung >= 0.66), JSON.stringify(stufen))
    assert.deepEqual(stufen.at(-1), [0, 63], 'danach ist das Bild frei')
    assert.match(readFileSync(join(process.cwd(), 'components/places/StartzielForm.tsx'), 'utf8'), /max-w-2xl/)
  })

  test('der Leerzustand kann das Motiv tragen; mit Bild entfällt das Symbol', () => {
    const symbol = () => createElement('svg', { 'data-symbol': '' })
    const html = renderToStaticMarkup(createElement(Leerzustand, { titel: 'Noch keine Reise', symbol, bild: createElement(Ortsmotiv) }))
    assert.match(html, /data-ortsmotiv/)
    assert.doesNotMatch(html, /data-symbol/)
  })
})
