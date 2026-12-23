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
  })

  test('besteht aus Himmel, Sonne und Höhenzügen, ganz aus Marken-Tokens und ohne Datei', () => {
    const block = css.slice(css.indexOf('  .jet-motiv {'), css.indexOf('  .jet-motiv-fuellen {'))
    assert.match(block, /\.jet-motiv::before/)
    assert.match(block, /\.jet-motiv::after/)
    assert.doesNotMatch(block, /url\(|#[0-9a-f]{3,8}\b|rgb\(\d/)
  })

  test('der Leerzustand kann das Motiv tragen; mit Bild entfällt das Symbol', () => {
    const symbol = () => createElement('svg', { 'data-symbol': '' })
    const html = renderToStaticMarkup(createElement(Leerzustand, { titel: 'Noch keine Reise', symbol, bild: createElement(Ortsmotiv) }))
    assert.match(html, /data-ortsmotiv/)
    assert.doesNotMatch(html, /data-symbol/)
  })
})
