// Isolierte Prüfung der Travelpayouts-Offenlegung auf der Datenschutzseite.
// Liest nur bestehende Quellen. Keine Provider-Aufrufe, keine Widget-Änderung.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const wurzel = join(hier, '../../..')

function quelle(relativ: string): string {
  return readFileSync(join(wurzel, relativ), 'utf8')
}

function travelpayoutsAbschnitt(seite: string): string {
  const start = seite.indexOf('<Dienst id="travelpayouts">')
  const ende = seite.indexOf('<Dienst id="omio">')
  assert.notEqual(start, -1, 'Travelpayouts-Abschnitt fehlt')
  assert.notEqual(ende, -1, 'Omio-Abschnitt fehlt als Abschnittsende')
  assert.equal(start < ende, true)
  return seite.slice(start, ende)
}

describe('Travelpayouts-Datenschutz P1', () => {
  test('Inhaltsverzeichnis und Abschnitt nennen Travelpayouts', () => {
    const seite = quelle('app/(public)/privacy/page.tsx')
    assert.match(seite, /travelpayouts: 'Flugsuche mit Travelpayouts'/)
    assert.match(seite, /Object\.entries\(DIENSTE\)/)
    assert.match(seite, /<Dienst id="travelpayouts">/)
    const abschnitt = travelpayoutsAbschnitt(seite)
    assert.match(abschnitt, /Flughäfen/)
    assert.match(abschnitt, /Flugtermine/)
    assert.match(abschnitt, /Anzahl der Reisenden/)
    assert.match(abschnitt, /Reiseklasse/)
    assert.match(abschnitt, /«Suchen» oder «Aktualisieren»/)
    assert.match(abschnitt, /getrennten Rahmen/)
    assert.match(abschnitt, /Widget-Host/)
    assert.match(abschnitt, /IP-Adresse/)
    assert.match(abschnitt, /Partnerkennung/)
    assert.match(abschnitt, /Datenschutzhinweisen von Travelpayouts zu Widgets und Tools/)
    assert.match(abschnitt, /Cookies oder ähnliche Technologien/)
    assert.match(abschnitt, /Datenschutzeinstellungen/)
    assert.match(abschnitt, /Widerruf/)
    assert.match(
      abschnitt,
      /https:\/\/support\.travelpayouts\.com\/hc\/en-us\/articles\/42058019787794-Travelpayouts-Tools-Privacy-Policy/,
    )
    assert.equal(/\bKI\b/.test(abschnitt), false)
    assert.equal(/\bHongkong\b|\bDrittland|\b30 Tage\b|\bAufbewahrung\b/.test(abschnitt), false)
  })

  test('bestehende Anbieter bleiben genannt, ohne KI im Kundentext', () => {
    const seite = quelle('app/(public)/privacy/page.tsx')
    for (const name of [
      'Stay22',
      'Booking.com',
      'Omio',
      'DiscoverCars',
      'Viator',
      'GetYourGuide',
      'Unsplash',
    ]) {
      assert.equal(seite.includes(name), true, name)
    }
    assert.equal(seite.includes('PrivacyBeeEinbettung'), true)
    const sichtbar = seite.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    assert.equal(/\bKI\b/.test(sichtbar), false)
  })

  test('Offenlegung folgt dem tatsächlichen Lade- und Suchvertrag', () => {
    const suche = quelle('lib/providers/travelpayouts/suche.ts')
    const rahmen = quelle('lib/providers/travelpayouts/rahmen.ts')
    const vergleich = quelle('components/trips/organisieren/fluege/Flugvergleich.tsx')
    const ergebnisse = quelle('components/trips/organisieren/fluege/Flugergebnisse.tsx')
    const organisieren = quelle('components/trips/organisieren/Organisieren.tsx')
    const bootstrap = quelle('widgets/travelpayouts/bootstrap.js')
    const dokument = quelle('widgets/travelpayouts/index.html')

    assert.match(suche, /url\.searchParams\.set\('flightSearch', search\)/)
    assert.match(suche, /url\.searchParams\.set\('origin_airports'/)
    assert.match(suche, /url\.searchParams\.set\(\s*'destination_airports'/)
    assert.match(suche, /e\.erwachsene/)
    assert.match(suche, /e\.kinder/)
    assert.match(suche, /e\.babys/)
    assert.match(suche, /FLUG_KABINE_CODE\[e\.kabine\]/)
    assert.match(vergleich, /aktuelleUrl \? 'Aktualisieren' : 'Suchen'/)
    assert.match(ergebnisse, /flugRahmen\(host\.current, suche\.url, setPhase\)/)
    assert.match(ergebnisse, /Erneut laden/)
    assert.match(rahmen, /frame\.referrerPolicy = 'origin'/)
    assert.match(rahmen, /status\('datenschutz'\)/)
    assert.match(rahmen, /privacybee:consent-changed/)
    assert.match(rahmen, /frame\.remove\(\)/)
    assert.match(organisieren, /hidden=\{tab !== t\.key\}/)
    assert.match(organisieren, /t\.key === 'fluege' && <Flugsuche/)
    assert.match(bootstrap, /flightSearch/)
    assert.match(bootstrap, /origin_airports/)
    assert.match(bootstrap, /destination_airports/)
    assert.match(bootstrap, /https:\/\/tpwgts\.com\/wl_web\/main\.js\?wl_id=24468/)
    assert.match(dokument, /name="referrer" content="origin"/)
    assert.equal(bootstrap.includes('tripId'), false)
    assert.equal(bootstrap.includes('traveller'), false)
  })

  test('Schreibkorridor lässt Flugsuche, Statusdatei und fremde Slice-Dateien unberührt', () => {
    const status = readFileSync(join(wurzel, 'docs/ACTIVE_WORK_STATUS.md'))
    const blob = createHash('sha1')
      .update(`blob ${status.length}\0`)
      .update(status)
      .digest('hex')
    assert.equal(blob, '90bb112f8006faf5285d51b9fcfeb2183556beb8')
    const seite = quelle('app/(public)/privacy/page.tsx')
    assert.equal(seite.includes('NEXT_PUBLIC_TRAVELPAYOUTS_FRAME_ORIGIN'), false)
    assert.equal(seite.includes('wl_id=24468'), false)
  })
})
