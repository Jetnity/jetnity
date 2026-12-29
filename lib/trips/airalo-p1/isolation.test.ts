import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const WURZELN = [
  'components/trips/organisieren/esim',
  'lib/providers/airalo',
  'lib/trips/airalo-p1',
]

const NETZ = [
  /\bfetch\s*\(/,
  /XMLHttpRequest/,
  /navigator\.sendBeacon/,
  /rel=["']preconnect["']/,
  /rel=["']prefetch["']/,
  /https:\/\/(www\.)?travelpayouts\.com/i,
  /https:\/\/(www\.)?airalo\.com/i,
  /https:\/\/tp\.media\/r\?/i,
]

function dateien(ordner: string): string[] {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const pfad = join(ordner, eintrag.name)
    return eintrag.isDirectory() ? dateien(pfad) : [pfad]
  })
}

test('Organisieren behält die fünf Tabs und ergänzt nur den deaktivierten Einbindungspunkt', () => {
  const quelle = readFileSync('components/trips/organisieren/Organisieren.tsx', 'utf8')
  for (const tab of ["key: 'fluege'", "key: 'unterkunft'", "key: 'aktivitaeten'", "key: 'mietwagen'", "key: 'verbindungen'"]) {
    assert.equal(quelle.includes(tab), true, tab)
  }
  assert.equal(quelle.includes('<Flugsuche'), true)
  assert.equal(quelle.includes('<Hotelsuche'), true)
  assert.equal(quelle.includes('<Aktivitaeten'), true)
  assert.equal(quelle.includes('<OmioImReiseplan'), true)
  assert.equal(quelle.includes('<DiscoverCarsMietwagen'), true)
  assert.equal(quelle.includes('<AiraloP1Einbindung />'), true)
  assert.equal(quelle.includes('Internet unterwegs'), false)
  assert.equal(quelle.includes('Bei Airalo kaufen'), false)
})

test('P1-Dateien öffnen keinen Netz-, Secret- oder Personenbezug', () => {
  const alle = WURZELN.flatMap(dateien).filter((pfad) => !pfad.endsWith('.test.ts'))
  for (const pfad of alle) {
    const text = readFileSync(pfad, 'utf8')
    for (const muster of NETZ) {
      assert.equal(muster.test(text), false, `${pfad} ${muster}`)
    }
    for (const feld of ['email', 'tripId', 'userId', 'passnummer', 'sub_id', 'subId']) {
      assert.equal(text.includes(feld), false, `${pfad} ${feld}`)
    }
  }
})

test('Produkteinbindung bleibt ohne sichtbare eSIM-Fläche', () => {
  const quelle = readFileSync('components/trips/organisieren/esim/AiraloP1Einbindung.tsx', 'utf8')
  assert.equal(quelle.includes('return null'), true)
  assert.equal(quelle.includes('InternetUnterwegs'), false)
  assert.equal(quelle.includes('Bei Airalo kaufen'), false)
})

test('PREPARED_DISABLED und spätere Affiliate-Vorlage bleiben ohne echte Kennungen', () => {
  const affiliate = readFileSync('lib/providers/airalo/affiliate.ts', 'utf8')
  const zustand = readFileSync('lib/trips/airalo-p1/zustand.ts', 'utf8')
  assert.match(zustand, /PREPARED_DISABLED/)
  assert.equal(affiliate.includes('marker: null'), true)
  assert.equal(affiliate.includes('projectId: null'), true)
  assert.equal(affiliate.includes('href: null'), true)
})
