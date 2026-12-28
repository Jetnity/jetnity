import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { tagesvorschauLesen } from '@/lib/trips/rp02-tagesnavigation-1/modell'
import { rp02Rundreise, rp02UngueltigeTageskennung } from '@/lib/trips/rp02-tagesnavigation-1/fixture'
import { RP02_TAGESNAVIGATION_ZUSTAND } from '@/lib/trips/rp02-tagesnavigation-1/zustand'
import { planTageFolgen } from '@/lib/trips/trip-plan-premium-experience-4'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'

const lesen = (pfad: string) => readFileSync(pfad, 'utf8')

test('P2 bleibt UI-Integrationskandidat und keine Production-Freigabe', () => {
  assert.equal(RP02_TAGESNAVIGATION_ZUSTAND, 'UI_INTEGRATION_CANDIDATE')
  assert.match(lesen('lib/trips/rp02-tagesnavigation-1/zustand.ts'), /UI_INTEGRATION_CANDIDATE/)
  assert.equal(lesen('lib/trips/rp02-tagesnavigation-1/zustand.ts').includes('PREPARED_DISABLED'), true)
})

test('die Route liest dieselbe Chronologiefolge und keine zweite Tagesliste', () => {
  const reise = rp02Rundreise()
  const sicht = tagesvorschauLesen(reise)
  assert.equal(sicht.chronologieGueltig, true)
  if (!sicht.chronologieGueltig) return
  const chronologie = chronologischeLaeufe(reise)
  assert.equal(chronologie.gueltig, true)
  if (!chronologie.gueltig) return
  assert.deepEqual(sicht.tage.map((tag) => tag.id), planTageFolgen(chronologie.laeufe).map((tag) => tag.id))
  for (const tag of sicht.tage) {
    assert.equal(tag.kanonisch, reise.days.find((eintrag) => eintrag.id === tag.id))
  }
})

test('Vorschau, Restanzahl und leere Tage bleiben ehrlich', () => {
  const sicht = tagesvorschauLesen(rp02Rundreise())
  assert.equal(sicht.chronologieGueltig, true)
  if (!sicht.chronologieGueltig) return
  const leer = sicht.tage.filter((tag) => tag.leer).map((tag) => tag.id)
  assert.deepEqual(leer, ['rp02-day-2', 'rp02-day-4', 'rp02-day-7'])
  const voll = sicht.tage.find((tag) => tag.id === 'rp02-day-5')
  assert.equal(voll?.vorschau.length, 3)
  assert.equal(voll?.restAnzahl, 2)
  assert.equal(voll?.anzahl, 5)
})

test('Tagesnavigation schreibt nichts und lässt Buchungen unverändert', () => {
  const reise = rp02Rundreise()
  const vorher = JSON.stringify(reise)
  tagesvorschauLesen(reise)
  assert.equal(JSON.stringify(reise), vorher)
  const leiste = lesen('components/trips/reiseplan/Tagesleiste.tsx')
  const plan = lesen('components/trips/TripWorkspacePlan.tsx')
  for (const text of [leiste, plan]) {
    assert.equal(text.includes('fetch('), false)
    assert.equal(text.includes('onPunktAnlegen('), text === plan)
  }
  assert.equal(leiste.includes('verschiebeAenderung'), false)
  assert.equal(leiste.includes('punktAendern'), false)
  assert.match(leiste, /onClick=\{\(\) => onTag\(tag\.id\)\}/)
  assert.match(plan, /onTagWechseln\(id\)/)
})

test('RP-01 bleibt ein eigener Bestandsblock neben der Tagesnavigation', () => {
  const plan = lesen('components/trips/TripWorkspacePlan.tsx')
  assert.match(plan, /<InDeinerReise reise=\{reise\} ohneTag=\{ohneTag\} onItem=\{onPunktOeffnen\} \/>/)
  assert.equal(lesen('components/trips/reiseplan/InDeinerReise.tsx').includes('rp02-tagesnavigation-1'), false)
  assert.equal(lesen('components/trips/reiseplan/InDeinerReise.tsx').includes('Tagesleiste'), false)
})

test('Aufenthalt behält die Tage des Laufs, die Route zeigt die ganze Folge', () => {
  const plan = lesen('components/trips/TripWorkspacePlan.tsx')
  assert.match(plan, /<Tagesleiste reise=\{reise\} tage=\{tage\}/)
  assert.match(plan, /data-rp02-route-tage/)
  assert.match(plan, /tage=\{routeTage\}/)
  assert.match(plan, /tagesvorschauLesen\(reise\)/)
  assert.equal(plan.includes('.sort('), false)
})

test('ungültige Chronologie erfindet keine Vorschaufolge', () => {
  const sicht = tagesvorschauLesen(rp02UngueltigeTageskennung())
  assert.equal(sicht.chronologieGueltig, false)
  assert.deepEqual(sicht.tage, [])
  const leiste = lesen('components/trips/reiseplan/Tagesleiste.tsx')
  assert.match(leiste, /data-rp02-vorschau=\{sicht\.chronologieGueltig \? 'an' : 'fallback'\}/)
})

test('kundennahe Texte der Leiste verwenden nie die Bezeichnung KI', () => {
  const leiste = lesen('components/trips/reiseplan/Tagesleiste.tsx')
  assert.equal(/\bKI\b/.test(leiste), false)
  assert.match(leiste, /Noch frei/)
})

test('Streifen behält Fokusvertrag, aria-current und den bestehenden Scrollhelfer', () => {
  const leiste = lesen('components/trips/reiseplan/Tagesleiste.tsx')
  assert.match(leiste, /aria-current=\{aktiv \? 'date' : undefined\}/)
  assert.match(leiste, /tagStreifenZiel\(/)
  assert.equal(leiste.includes('window.scroll'), false)
  assert.match(lesen('components/trips/reiseplan/etappen.css'), /@container reiseplan \(max-width: 30rem\)/)
})

test('mobile Restanzahl folgt der sichtbaren Ein-Stopp-Vorschau', () => {
  const leiste = lesen('components/trips/reiseplan/Tagesleiste.tsx')
  const css = lesen('components/trips/reiseplan/etappen.css')
  assert.match(leiste, /restSchmal = Math\.max\(0, anzahl - sichtbarSchmal\)/)
  assert.match(leiste, /data-plan-tag-weitere-schmal/)
  assert.match(css, /font-size: \.75rem/)
  assert.match(css, /\.et-day-vorschau-extra \{ display: none; \}/)
  assert.match(css, /\.et-day-rest-schmal \{ display: block; \}/)
})

test('P2-WebKit läuft in der Pflicht-CI nur mit ausdrücklichem Schalter', () => {
  const test = lesen('lib/trips/rp02-p2/browser.test.ts')
  assert.match(test, /RP02_P2_WEBKIT !== '1'/)
  assert.match(test, /NOT_RUN_IN_CI/)
  assert.match(test, /webkit\.launch\(\{ headless: true \}\)/)
  assert.equal(test.includes('WebKit ist auf diesem Runner nicht installiert'), false)
})
