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
    assert.match(abschnitt, /Widerruf/)
    assert.match(
      abschnitt,
      /https:\/\/support\.travelpayouts\.com\/hc\/en-us\/articles\/42058019787794-Travelpayouts-Tools-Privacy-Policy/,
    )
    assert.equal(/\bKI\b/.test(abschnitt), false)
  })

  test('bestehende Anbieter bleiben genannt, ohne KI im Kundentext', () => {
    const seite = quelle('app/(public)/privacy/page.tsx')
    for (const name of [
      'Stay22',
      'Google Maps',
      'OpenWeather',
      'OpenStreetMap',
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
    assert.match(suche, /economy: '', business: 'c'/)
    assert.doesNotMatch(suche, /premium_economy: 'w'|first: 'f'/)
    assert.match(suche, /e\.kabine !== 'economy' && e\.kabine !== 'business'/)
    assert.match(vergleich, /aktuelleUrl \? 'Aktualisieren' : 'Suchen'/)
    assert.match(ergebnisse, /flugRahmen\(host\.current, suche\.url, setPhase, versuch\.revision\)/)
    assert.match(ergebnisse, /Erneut laden/)
    assert.match(rahmen, /frame\.referrerPolicy = 'origin'/)
    assert.match(rahmen, /status\('datenschutz'\)/)
    const cmp = quelle('lib/privacy/privacybee-cmp/bootstrap.ts')
    assert.match(rahmen, /subscribeBannerSignals\(pruefen\)/)
    assert.match(rahmen, /flugDatenschutzErlaubt\(flightCmpApi\(\)\)/)
    assert.doesNotMatch(rahmen, /window\.PrivacyBee/)
    assert.match(cmp, /'privacybee:ready', 'privacybee:consent-changed', 'jetnity:cmp-script'/)
    assert.match(cmp, /document\.addEventListener\(signal, check\)/)
    assert.match(rahmen, /frame\.remove\(\)/)
    assert.match(organisieren, /hidden=\{tab !== t\.key\}/)
    assert.match(organisieren, /t\.key === 'fluege' && <Flugsuche/)
    assert.match(bootstrap, /flightSearch/)
    assert.match(bootstrap, /origin_airports/)
    assert.match(bootstrap, /destination_airports/)
    assert.match(bootstrap, /c\?\[1-9\]/)
    assert.doesNotMatch(bootstrap, /\[wcf\]\?/)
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

  test('Anbieteridentität, Speicherangaben und Einwilligung bleiben belegt und qualifiziert', () => {
    const seite = quelle('app/(public)/privacy/page.tsx')
    const abschnitt = travelpayoutsAbschnitt(seite)
    const bericht = quelle('docs/WORKSPACE_TRAVELPAYOUTS_DATENSCHUTZ_P1_2026-12-29.md')
    const rahmen = quelle('lib/providers/travelpayouts/rahmen.ts')
    const vertrag = quelle('lib/privacy/privacybee-cmp/vertrag.ts')
    const prefs = quelle('components/privacy/PrivacyBeeCmpPreferences.tsx')

    assert.match(abschnitt, /Go Travel Un Limited/)
    assert.match(abschnitt, /Gesellschaft nach dem Recht von Hongkong/)
    assert.match(abschnitt, /Sitz in Causeway Bay, Hongkong/)
    assert.match(abschnitt, /unter dem Namen Travelpayouts/)
    assert.equal(/Verarbeitungsort[^\n]{0,40}Hongkong|Hongkong[^\n]{0,40}Verarbeitungsort/.test(abschnitt), false)

    assert.match(abschnitt, /Anbieteraussagen/)
    assert.match(abschnitt, /nicht unabhängig gemessen/)
    assert.match(abschnitt, /mögliche Speicherorte in der Europäischen Union und in anderen Ländern/)
    assert.match(abschnitt, /tatsächliche Aufbewahrungsdauer/)
    assert.equal(/\b30 Tage\b/.test(abschnitt), false)
    if (/\bDrittland/.test(abschnitt) || /ausserhalb des Europäischen Wirtschaftsraums/.test(abschnitt)) {
      assert.match(abschnitt, /Anbieteraussagen/)
      assert.match(abschnitt, /nicht unabhängig gemessen/)
    }
    if (/\bAufbewahrung/.test(abschnitt)) {
      assert.match(abschnitt, /Anbieteraussagen|Anbieterhinweise/)
      assert.match(abschnitt, /nicht unabhängig gemessen/)
    }

    assert.match(abschnitt, /gilt nicht als Datenschutzeinwilligung/)
    assert.match(abschnitt, /bedeutet nicht, dass eine Einwilligung bereits erteilt wurde/)
    assert.match(abschnitt, /Ohne eine aktuell gültige Einwilligung/)
    assert.match(abschnitt, /keine Anfrage an den Anbieter/)
    assert.match(abschnitt, /Ein Widerruf entfernt einen bereits geladenen Rahmen/)
    assert.match(abschnitt, /bewussten Suchaktion/)
    assert.match(abschnitt, /nur, wenn diese Funktion tatsächlich verfügbar ist/)
    assert.match(abschnitt, /Cookie-Banner von PrivacyBee/)
    assert.match(abschnitt, /ausdrückliche Zustimmung zu allen fünf optionalen Kategorien/)
    assert.match(abschnitt, /Datenschutzeinstellungen öffnen/)
    assert.doesNotMatch(quelle('app/(public)/privacy/page.tsx'), /Booking\.com|\bCJ\b/i)
    assert.equal(/Einwilligung (wurde|ist) erteilt/.test(abschnitt), false)
    assert.equal(/kannst du .*widerrufen/.test(abschnitt), false)

    assert.match(rahmen, /read\.status === 'explicit' && read\.optionalSatisfied === true/)
    assert.equal(rahmen.includes('missing_api'), false)
    assert.equal(rahmen.includes('sessionStorage'), false)
    assert.equal(rahmen.includes('cmpGesehen'), false)
    assert.match(vertrag, /CMP_RELEASE_AUTHORIZED = true/)
    assert.match(prefs, /Datenschutz-Einstellungen/)
    assert.match(prefs, /bannerReady/)
    assert.doesNotMatch(prefs, /bakedProductionGateAllows/)
    assert.match(abschnitt, /bei der Flugsuche oder «Datenschutz-Einstellungen» in der Fusszeile lässt sich die Einwilligung ändern oder widerrufen/)
    for (const category of ['ANALYTICS_STORAGE', 'AD_STORAGE', 'AD_USER_DATA', 'AD_PERSONALIZATION', 'PERSONALIZATION_STORAGE']) {
      assert.ok(abschnitt.includes(category), category)
    }
    assert.doesNotMatch(abschnitt, /auch mit Einwilligung gesperrt/)
    assert.match(abschnitt, /Bereits erfolgte Übertragungen werden durch das Entfernen des Rahmens nicht rückgängig gemacht/)

    assert.match(bericht, /\[wcf\]\?/)
    assert.match(bericht, /Premium Economy/)
    assert.match(bericht, /First Class/)
    assert.match(bericht, /fehlender CMP-API/)
    assert.match(bericht, /Release-Blocker/)
    assert.match(bericht, /83c2d7157b86b20e92d4821286c991a5f0f45b82/)
    assert.match(bericht, /Go Travel Un Limited/)
  })
})
