import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import {
  planTagNavigator,
  planTageFolgen,
  tagStreifenZiel,
  type PlanTagRef,
} from '@/lib/trips/trip-plan-premium-experience-4'

function tage(anzahl: number): PlanTagRef[] {
  return Array.from({ length: anzahl }, (_, index) => ({
    id: `day-${index + 1}`,
    dayIndex: index + 1,
  }))
}

test('Tag X von Y folgt der Timeline und erfindet keinen Sprung', () => {
  for (const anzahl of [1, 7, 14, 21, 30, 32]) {
    const liste = tage(anzahl)
    const mitte = Math.floor((anzahl - 1) / 2)
    const navigator = planTagNavigator(liste, liste[mitte].id)
    assert.equal(navigator?.gesamt, anzahl)
    assert.equal(navigator?.index, mitte + 1)
    assert.equal(navigator?.text, `Tag ${mitte + 1} von ${anzahl}`)
  }

  const reise = tage(21)
  assert.equal(planTagNavigator(reise, 'day-1')?.vorherId, null)
  assert.equal(planTagNavigator(reise, 'day-1')?.naechsterId, 'day-2')
  assert.equal(planTagNavigator(reise, 'day-11')?.vorherId, 'day-10')
  assert.equal(planTagNavigator(reise, 'day-11')?.naechsterId, 'day-12')
  assert.equal(planTagNavigator(reise, 'day-21')?.vorherId, 'day-20')
  assert.equal(planTagNavigator(reise, 'day-21')?.naechsterId, null)
  assert.equal(planTagNavigator(reise, 'fehlt'), null)
  assert.equal(planTagNavigator([], 'day-1'), null)
})

test('mehrere Etappen behalten die abgeleitete Reihenfolge', () => {
  const folge = planTageFolgen([
    { tage: tage(14).slice(0, 7) },
    {
      tage: [
        { id: 'day-8', dayIndex: 8 },
        { id: 'day-21', dayIndex: 21 },
      ],
    },
  ])
  assert.deepEqual(
    folge.map((tag) => tag.id),
    ['day-1', 'day-2', 'day-3', 'day-4', 'day-5', 'day-6', 'day-7', 'day-8', 'day-21'],
  )
  assert.equal(planTagNavigator(folge, 'day-8')?.text, 'Tag 8 von 9')
  assert.equal(planTagNavigator(folge, 'day-8')?.naechsterId, 'day-21')
})

test('der gewählte Tag bleibt im Streifen, ohne die Seite zu schieben', () => {
  assert.equal(
    tagStreifenZiel({
      scrollLeft: 0,
      clientWidth: 320,
      scrollWidth: 480,
      buttonOffset: 20,
      buttonWidth: 72,
    }),
    null,
  )

  const ziel = tagStreifenZiel({
    scrollLeft: 0,
    clientWidth: 280,
    scrollWidth: 1400,
    buttonOffset: 1100,
    buttonWidth: 72,
  })
  assert.equal(ziel, 996)
  assert.ok((ziel ?? 0) + 72 <= 1400)

  assert.equal(
    tagStreifenZiel({
      scrollLeft: 40,
      clientWidth: 200,
      scrollWidth: 200,
      buttonOffset: 0,
      buttonWidth: 72,
    }),
    0,
  )
})

test('der Reiseplan bleibt Darstellung: keine eigene Sortierung, kein Abruf, eine Aktion zum Hinzufügen', () => {
  const lesen = (datei: string) => readFileSync(`components/trips/${datei}`, 'utf8')
  const plan = lesen('TripWorkspacePlan.tsx')
  assert.match(plan, /data-tagesplan-modul="ein" data-plan-premium="4"/)
  assert.match(plan, /planTagNavigator\(planTageFolgen\(chronologie\.laeufe\), tag\.id\)/)
  assert.match(plan, /tagesTimelineAbleiten\(tag\.items\)/)
  assert.match(plan, /<PlanpunktEditor/)
  assert.equal(plan.includes('.sort('), false)
  assert.equal(plan.includes('fetch('), false)
  assert.match(lesen('PlanpunktEditor.tsx'), /planpunktFormularSchema/)
  const tag = lesen('reiseplan/Tagesansicht.tsx')
  assert.match(tag, /navigator\.vorherId && onTag\(navigator\.vorherId\)/)
  assert.match(tag, /navigator\.naechsterId && onTag\(navigator\.naechsterId\)/)
  assert.equal(tag.split('data-plan-hinzufuegen').length - 1, 1)
  // Der Streifen hält den gewählten Tag sichtbar, ohne die Seite zu bewegen.
  const leiste = lesen('reiseplan/Tagesleiste.tsx')
  assert.match(leiste, /tagStreifenZiel\(/)
  assert.match(leiste, /aria-current=\{aktiv \? 'date' : undefined\}/)
  assert.equal(leiste.includes('window.scroll'), false)
})

test('ohne Preis steht kein Preis; ein Preisstand wird nie behauptet', () => {
  const eintrag = readFileSync('components/trips/reiseplan/PlanEintrag.tsx', 'utf8')
  assert.match(eintrag, /preis\.art === 'preis' \? <Preis betrag=\{preis\.betrag\} waehrung=\{preis\.waehrung\}/)
  for (const datei of ['components/trips/reiseplan/PlanEintrag.tsx', 'components/trips/TripWorkspaceDetail.tsx', 'components/trips/LeistungsStatus.tsx']) {
    assert.equal(readFileSync(datei, 'utf8').includes('zum Auswahlzeitpunkt'), false, datei)
  }
})
