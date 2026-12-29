import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

import { rp02P3Reise } from '@/lib/trips/rp02-p3/fixture'

const lesen = (pfad: string) => readFileSync(pfad, 'utf8')
const ARTEN = ['activity', 'stay', 'flight', 'transfer', 'rental_car', 'note'] as const
const NAMEN = ['Aktivität', 'Unterkunft', 'Flug', 'Verbindung', 'Mietwagen', 'Notiz'] as const

test('P3 bleibt UI-Kandidat ohne neues Datenmodell', () => {
  const reise = rp02P3Reise()
  assert.equal(reise.days.length, 3)
  assert.equal(reise.days[1]?.items.length, 0)
  assert.equal(lesen('types/trips.ts').includes('rp02-p3'), false)
})

test('die Schnellwahl nennt alle sechs bestehenden Eintragstypen', () => {
  const wahl = lesen('components/trips/reiseplan/EintragSchnellwahl.tsx')
  for (const kind of ARTEN) assert.match(wahl, new RegExp(`kind: '${kind}'`))
  for (const name of NAMEN) assert.match(wahl, new RegExp(name))
  assert.equal(wahl.includes('fetch('), false)
  assert.equal(wahl.includes('onPunktAnlegen'), false)
  assert.equal(/\bKI\b/.test(wahl), false)
})

test('die Plus-Aktion öffnet die Schnellwahl und nicht mehr still die Aktivität', () => {
  const plan = lesen('components/trips/TripWorkspacePlan.tsx')
  const tag = lesen('components/trips/reiseplan/Tagesansicht.tsx')
  assert.match(plan, /EintragSchnellwahl/)
  assert.match(plan, /setSchnellwahl\(\{ tagId: ziel\.id, ort: schnellwahlOrt \}\)/)
  assert.equal(plan.includes("eintragen({ kind: 'activity', tagId: ziel.id }"), false)
  assert.match(plan, /eintragen\(\{ kind, tagId: zielTag \}/)
  assert.match(tag, /aria-expanded=\{schnellwahlOffen\}/)
  assert.match(tag, /aria-controls=\{schnellwahlOffen \? 'rp02-p3-schnellwahl' : undefined\}/)
  assert.equal(tag.includes('aria-haspopup="dialog"'), false)
  assert.equal(tag.split('data-plan-hinzufuegen').length - 1, 1)
  const wahl = lesen('components/trips/reiseplan/EintragSchnellwahl.tsx')
  assert.equal(wahl.includes('role="dialog"'), false)
  assert.equal(wahl.includes('aria-modal'), false)
  assert.match(wahl, /role="region"/)
  assert.match(wahl, /id=\{SCHNELLWAHL_ID\}/)
  const route = lesen('components/trips/reiseplan/Route.tsx')
  assert.match(route, /aria-expanded=\{schnellwahlOffen\}/)
  assert.match(route, /onEintrag\(ereignis.currentTarget\)/)
})

test('Auswahl und Abbruch speichern nichts und lassen den Editorvertrag', () => {
  const plan = lesen('components/trips/TripWorkspacePlan.tsx')
  const editor = lesen('components/trips/PlanpunktEditor.tsx')
  assert.match(plan, /initialKind=\{auftrag\.art === 'neu' \? auftrag\.vorgabe\.kind : undefined\}/)
  assert.match(plan, /tagId=\{auftrag\.art === 'neu' \? auftrag\.vorgabe\.tagId : auftrag\.punkt\.dayId \?\? ''\}/)
  assert.match(editor, /aria-label=\{original \? `Eintrag bearbeiten: \$\{original\.title\}` : 'Neuer Eintrag'\}/)
  assert.equal(lesen('components/trips/reiseplan/EintragSchnellwahl.tsx').includes('Speichern'), false)
})

test('bestehende Verbindungs- und Unterkunftsaktionen bleiben eigene Wege', () => {
  const plan = lesen('components/trips/TripWorkspacePlan.tsx')
  const aufenthalt = lesen('components/trips/reiseplan/Aufenthalt.tsx')
  assert.match(plan, /streckeVorgabe\(reise, ziel/)
  assert.match(plan, /onStrecke=\{streckeOeffnen\} onUnterkunft=\{eintragen\}/)
  assert.match(aufenthalt, /data-aufenthalt-ergaenzen="ankommen"/)
  assert.match(aufenthalt, /data-aufenthalt-ergaenzen="bleiben"/)
  assert.match(aufenthalt, /data-aufenthalt-ergaenzen="weiterreisen"/)
  assert.match(aufenthalt, /onUnterkunft\(\{ kind: 'stay', tagId: ersterTag\.id \}/)
})

test('Tagesnavigation und Planbestand bleiben verdrahtet', () => {
  const plan = lesen('components/trips/TripWorkspacePlan.tsx')
  assert.match(plan, new RegExp(`${['tagesvorschau', 'Lesen'].join('')}\\(reise\\)`))
  assert.match(plan, /data-rp02-route-tage/)
  assert.match(plan, /<Tagesleiste reise=\{reise\} tage=\{tage\}/)
  assert.match(plan, /planTagNavigator\(planTageFolgen\(chronologie\.laeufe\), tag\.id\)/)
  assert.equal(plan.includes('fetch('), false)
  assert.equal(plan.includes('.sort('), false)
})

test('kundennahe Texte verwenden nie die Bezeichnung KI', () => {
  for (const datei of [
    'components/trips/reiseplan/EintragSchnellwahl.tsx',
    'components/trips/reiseplan/Tagesansicht.tsx',
    'components/trips/reiseplan/Route.tsx',
    'components/trips/TripWorkspacePlan.tsx',
  ]) {
    assert.equal(/\bKI\b/.test(lesen(datei)), false, datei)
  }
})

test('ACTIVE_WORK_STATUS bleibt auf dem Official-Truth-Pin', () => {
  const blob = execFileSync('git', ['hash-object', 'docs/ACTIVE_WORK_STATUS.md'], { encoding: 'utf8' }).trim()
  assert.equal(blob, '90bb112f8006faf5285d51b9fcfeb2183556beb8')
})

test('P3-Dateien importieren das P1-Tagesmodell nicht', () => {
  const modul = ['rp02', 'tagesnavigation', '1'].join('-')
  const leseName = ['tagesvorschau', 'Lesen'].join('')
  const dateien = readdirSync('lib/trips/rp02-p3')
  for (const name of dateien) {
    const text = lesen(join('lib/trips/rp02-p3', name))
    assert.equal(text.includes(modul), false, name)
    assert.equal(text.includes(leseName), false, name)
  }
})

test('P3-WebKit läuft in der Pflicht-CI nur mit ausdrücklichem Schalter', () => {
  const testDatei = lesen('lib/trips/rp02-p3/browser.test.ts')
  assert.match(testDatei, /RP02_P3_WEBKIT !== '1'/)
  assert.match(testDatei, /NOT_RUN_IN_CI/)
  assert.match(testDatei, /webkit\.launch\(\{ headless: true \}\)/)
})
