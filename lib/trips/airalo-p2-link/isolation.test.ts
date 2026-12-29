import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const P1_HASHES: Record<string, string> = {
  'components/trips/organisieren/esim/AiraloP1Einbindung.tsx': '175d9b42eeb5e536c3d06ad5c13cebcca731ee0976bf2d780b2d91df5b15b9f7',
  'components/trips/organisieren/esim/InternetUnterwegs.tsx': 'af5c5e42c44b82b92e41f4af11954a2e31875093350d602b2bb7cc487a26ca23',
  'components/trips/organisieren/esim/esim.css': '250b5ac0d77d10f720d40af97f6ea49669558dcfd2865a903a08066e8ecba342',
  'lib/providers/airalo/affiliate.ts': '577f863bf4c36b126f13aa143c21f1bc73c0b4eaf39e4b4094450bdb1e47a4b2',
  'lib/providers/airalo/port.test.ts': '07cb4685e0827bd61f0876fcbe9a9bb3ed08abd690427ac3f1d0a7d45499c29a',
  'lib/providers/airalo/port.ts': 'e5cb410ccabc76f84bf0d1ce6e8a549782570e09425ce65dd96b300e23e128e6',
  'lib/trips/airalo-p1/browser.test.ts': '3ad53e30e02d605e6d232a48cf4843fd68a08340c7d754195115e959e86b8bcf',
  'lib/trips/airalo-p1/einwilligung.ts': '95150b4475df4e764c724155a43613bf46317b350f0d7205241fabe1e134f347',
  'lib/trips/airalo-p1/fixture.ts': '5526c09ba0c7d0aae351af1053cf5250c0cc0bef7f584f717e35456dc92240cf',
  'lib/trips/airalo-p1/harness.tsx': '710524d4b9f19c29765a8861239a4bbf1324abe5a6025e1550b0bf91440df526',
  'lib/trips/airalo-p1/isolation.test.ts': 'b2f42d5ce58769ada51b8cd73f89fc72bf19cc85e7ee691dae9913a1af882eb0',
  'lib/trips/airalo-p1/laender.ts': '2678cbbfc0efcb467331640469cdb16eb248e6e4cbce7cf36b5a51f47c18bd10',
  'lib/trips/airalo-p1/organisieren-harness.tsx': '6d6acbd970815b8a972e2cf97277f3f2333a02dc6d7a7cddc1b7ec6a42a892f1',
  'lib/trips/airalo-p1/preis.ts': '5e0dcf9b5aee815d8b4c8362ade0a3a5fda3334d15b2d940cf32275240a5eeb7',
  'lib/trips/airalo-p1/vertrag.test.ts': '8cdadfa742b233709f1ddf6c26e43c6070b1ab07ffc779a07337a02ea6fbf6de',
  'lib/trips/airalo-p1/vertrag.ts': 'f477640b658cb95d78dccc814da336fee58b92472f07922a7ab245d159f946a7',
  'lib/trips/airalo-p1/weiterleitung.ts': '03ca5fa4e60e07c988031fa1328fedb210e2008c2c51c4893430ca679cfcf7c8',
  'lib/trips/airalo-p1/zustand.ts': 'c64728e914cef77658b11c6429afe092c657ecc76124ea59adefd6990e0742e7',
  'scripts/airalo-p1/nachweis.mjs': '083652fae811405ed3f2e45ea0224974df466e1b34eb9629bc51eaaa0708deaf',
  'scripts/airalo-p1/vollabnahme.mjs': '3b8e03ada18355b12ac1c7c31640be2b688b9f1227b94757caa76d4b2d1141cc',
  'docs/WORKSPACE_AIRALO_P1_2026-12-29.md': '84340b18b7a176696c9ac15f36bb9ca2f89c52fbac8cc364331a0a02d1067d05',
}

function dateien(ordner: string): string[] {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const pfad = join(ordner, eintrag.name)
    return eintrag.isDirectory() ? dateien(pfad) : [pfad]
  })
}

test('AIRALO-P1-Dateien bleiben bytegleich', () => {
  for (const [pfad, erwartet] of Object.entries(P1_HASHES)) {
    const ist = createHash('sha256').update(readFileSync(pfad)).digest('hex')
    assert.equal(ist, erwartet, pfad)
  }
})

test('Organisieren behält fünf Tabs und beide geschlossenen Einbindungspunkte', () => {
  const quelle = readFileSync('components/trips/organisieren/Organisieren.tsx', 'utf8')
  for (const tab of ["key: 'fluege'", "key: 'unterkunft'", "key: 'aktivitaeten'", "key: 'mietwagen'", "key: 'verbindungen'"]) {
    assert.equal(quelle.includes(tab), true, tab)
  }
  assert.equal(quelle.includes('<AiraloP1Einbindung />'), true)
  assert.equal(quelle.includes('<AiraloP2Einbindung />'), true)
  assert.equal(quelle.includes('Internet unterwegs'), false)
  assert.equal(quelle.includes('eSIM-Angebote ansehen'), false)
})

test('P2-Produktpfad und Kundentexte bleiben ohne KI, Preise und Prefetch', () => {
  const einbindung = readFileSync('components/trips/organisieren/esim-link/AiraloP2Einbindung.tsx', 'utf8')
  assert.equal(einbindung.includes('return null'), true)
  assert.equal(einbindung.includes('InternetUnterwegsLink'), false)
  const flaechen = [
    'components/trips/organisieren/esim-link/InternetUnterwegsLink.tsx',
    'components/trips/organisieren/esim-link/FeedPreview.tsx',
    'components/trips/organisieren/esim-link/AiraloP2Einbindung.tsx',
  ]
  for (const pfad of flaechen) {
    const text = readFileSync(pfad, 'utf8')
    assert.equal(/\bKI\b/.test(text), false, pfad)
    assert.equal(text.includes('next/link'), false, pfad)
    assert.equal(/rel=["']prefetch["']/.test(text), false, pfad)
  }
  const link = readFileSync('components/trips/organisieren/esim-link/InternetUnterwegsLink.tsx', 'utf8')
  assert.equal(link.includes('Internet unterwegs'), true)
  assert.equal(link.includes('eSIM-Angebote ansehen'), true)
  assert.equal(link.includes('USD'), false)
  assert.equal(link.includes('11.50'), false)
})

test('P2-Quellen öffnen keinen Browser-Feedabruf und keine Personendaten', () => {
  const wurzeln = [
    'components/trips/organisieren/esim-link',
    'lib/trips/airalo-p2-link',
    'app/airalo-feed-preview',
  ]
  const dateiliste = wurzeln.flatMap(dateien).filter((pfad) => !pfad.endsWith('.test.ts') && !pfad.endsWith('.test.tsx'))
  for (const pfad of dateiliste) {
    const text = readFileSync(pfad, 'utf8')
    assert.equal(/\bfetch\s*\(/.test(text), false, pfad)
    for (const feld of ['email', 'tripId', 'userId', 'sub_id', 'subId']) {
      assert.equal(text.includes(feld), false, `${pfad} ${feld}`)
    }
  }
  const abruf = readFileSync('lib/providers/airalo-link/abruf.ts', 'utf8')
  assert.equal(abruf.includes("import 'server-only'"), true)
  assert.equal(abruf.includes('tripId'), false)
})

test('geschützte Dateien ausserhalb des Korridors bleiben unberührt in diesem Testbestand', () => {
  const privacy = readFileSync('app/(public)/privacy/page.tsx', 'utf8')
  assert.equal(privacy.includes('Airalo'), false)
  const status = readFileSync('docs/ACTIVE_WORK_STATUS.md', 'utf8')
  assert.equal(status.includes('AIRALO-P2-PREVIEW'), false)
})
