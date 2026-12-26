import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { REISEN_LISTE_GRENZE } from '@/lib/trips/liste-grenze'

const hier = dirname(fileURLToPath(import.meta.url))

const VERBOTENE_IMPORTS = [
  'TripWorkspace',
  'TripWorkspaceUebersicht',
  'TripWorkspaceDestinationEssentials',
  'destination-essentials',
  'Reisevorbereitung',
  'ReiseSicherheit',
  'FlugSuche',
  'lib/safety',
  'lib/seasonal',
  'lib/readiness',
  'lib/billing',
  'citizenship',
  'staatsangehoerigkeit',
]

describe('AP-3 Meine Reisen bleibt ableitend', () => {
  test('die Seite reicht das Ergebnis samt Fehler weiter und macht daraus nie eine leere Liste', () => {
    const seite = readFileSync(join(hier, '../../app/(public)/reisen/page.tsx'), 'utf8')
    assert.equal(seite.includes('KontoReisenAnsicht'), true)
    assert.equal(seite.includes('GastReisen'), true)
    assert.match(seite, /const ergebnis = await reisenSammlungAusParametern\(parameter\)/)
    assert.match(seite, /<KontoReisenAnsicht ergebnis=\{ergebnis\}>/)
    const ansicht = readFileSync(join(hier, '../../components/trips/KontoReisenAnsicht.tsx'), 'utf8')
    assert.match(ansicht, /!ergebnis\.ungueltig && !ergebnis\.problem && ergebnis\.zeilen\.length === 0/)
  })

  test('date-only-Lage schreibt keinen archived-Status', () => {
    const lage = readFileSync(join(hier, 'reise-lage.ts'), 'utf8')
    const seite = readFileSync(join(hier, '../../app/(public)/reisen/page.tsx'), 'utf8')
    assert.equal(lage.includes("status = 'archived'"), false)
    assert.equal(lage.includes('archived'), false)
    assert.equal(lage.includes('account_archive'), false)
    assert.equal(seite.includes("status = 'archived'"), false)
    assert.equal(seite.includes('reiseArchivLebenszyklus'), false)
  })

  test('AP-4 filtert archived in den Gruppen, schreibt den Status aber nicht lokal', () => {
    const gruppen = readFileSync(join(hier, '../../components/trips/MyTripsCollection.tsx'), 'utf8')
    assert.equal(gruppen.includes('kontoReisenSichten'), true)
    assert.equal(gruppen.includes('sammlung-archiv'), true)
    assert.equal(gruppen.includes("status = 'archived'"), false)
    assert.equal(gruppen.includes('.update('), false)
  })

  test('lädt keinen Workspace und setzt kein Citizenship-Default', () => {
    const gruppen = readFileSync(join(hier, '../../components/trips/MyTripsCollection.tsx'), 'utf8')
    const seite = readFileSync(join(hier, '../../app/(public)/reisen/page.tsx'), 'utf8')
    for (const verboten of VERBOTENE_IMPORTS) {
      assert.equal(gruppen.includes(verboten), false, `unerlaubter Bezug in Gruppen: ${verboten}`)
      assert.equal(seite.includes(verboten), false, `unerlaubter Bezug in Seite: ${verboten}`)
    }
  })

  test('die übrigen Kontoansichten laden höchstens 200 Reisen, die Liste blättert', () => {
    assert.equal(REISEN_LISTE_GRENZE, 200)
    const daten = readFileSync(join(hier, '../../lib/trips/daten.ts'), 'utf8')
    const sammlung = readFileSync(join(hier, '../../components/trips/MyTripsCollection.tsx'), 'utf8')
    assert.equal(daten.includes('REISEN_LISTE_GRENZE'), true)
    assert.match(sammlung, /data-sammlung-weiter/)
    assert.match(sammlung, /data-sammlung-anfang/)
  })

  test('klassifiziert erst am Geräte-Kalendertag', () => {
    const sammlung = readFileSync(join(hier, '../../components/trips/MyTripsCollection.tsx'), 'utf8')
    const kalender = readFileSync(join(hier, '../../components/account/account-home-export-1/useGeraetekalendertag.ts'), 'utf8')
    assert.match(sammlung, /const sicht = heute && gelesen \? kontoReisenSichten/)
    assert.equal(kalender.includes('heutigesDatum'), true)
    assert.equal(kalender.includes('useState<string | null>(null)'), true)
  })
})
