import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import test from 'node:test'

import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { tagesvorschauLesen } from '@/lib/trips/rp02-tagesnavigation-1/modell'
import {
  rp02Rundreise,
  rp02UngueltigeTageskennung,
  rp02UngueltigerTagesindex,
} from '@/lib/trips/rp02-tagesnavigation-1/fixture'
import { RP02_TAGESNAVIGATION_ZUSTAND } from '@/lib/trips/rp02-tagesnavigation-1/zustand'
import { planTageFolgen } from '@/lib/trips/trip-plan-premium-experience-4'

const PRODUKTIVE_WURZELN = ['app', 'components', 'hooks', 'lib', 'types']
const EIGENES_MODUL = 'lib/trips/rp02-tagesnavigation-1/'
const CODE = /\.(?:[cm]?[jt]sx?)$/

function alleCodedateien(dir: string, acc: string[] = []): string[] {
  let eintraege
  try {
    eintraege = readdirSync(dir, { withFileTypes: true })
  } catch {
    return acc
  }
  for (const eintrag of eintraege) {
    if (eintrag.name === 'node_modules' || eintrag.name.startsWith('.')) continue
    const pfad = join(dir, eintrag.name)
    if (eintrag.isDirectory()) alleCodedateien(pfad, acc)
    else if (CODE.test(eintrag.name) && statSync(pfad).isFile()) acc.push(pfad)
  }
  return acc
}

test('bleibt UI_INTEGRATION_CANDIDATE und liest die Rundreise über planTageFolgen-IDs', () => {
  const reise = rp02Rundreise()
  const vorher = structuredClone(reise)
  const sicht = tagesvorschauLesen(reise)
  assert.equal(sicht.zustand, RP02_TAGESNAVIGATION_ZUSTAND)
  assert.equal(sicht.chronologieGueltig, true)
  if (!sicht.chronologieGueltig) return

  const chronologie = chronologischeLaeufe(reise)
  assert.equal(chronologie.gueltig, true)
  if (!chronologie.gueltig) return
  const folge = planTageFolgen(chronologie.laeufe)
  assert.deepEqual(sicht.tage.map((tag) => tag.id), folge.map((tag) => tag.id))
  assert.deepEqual(sicht.tage.map((tag) => tag.dayIndex), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(sicht.tage.length, reise.days.length)

  for (const tag of sicht.tage) {
    const kanonisch = reise.days.find((eintrag) => eintrag.id === tag.id)
    assert.equal(tag.kanonisch, kanonisch)
    assert.equal(tag.dayDate, kanonisch?.dayDate ?? null)
    for (const eintrag of tag.vorschau) {
      assert.equal(kanonisch?.items.includes(eintrag.punkt), true)
    }
  }
  assert.deepEqual(reise, vorher)
})

test('leere Tage bleiben sichtbar, auch während eine Unterkunft sie abdeckt', () => {
  const sicht = tagesvorschauLesen(rp02Rundreise())
  assert.equal(sicht.chronologieGueltig, true)
  if (!sicht.chronologieGueltig) return
  const leer = sicht.tage.filter((tag) => tag.leer).map((tag) => tag.id)
  assert.deepEqual(leer, ['rp02-day-2', 'rp02-day-4', 'rp02-day-7'])
  assert.equal(sicht.tage.find((tag) => tag.id === 'rp02-day-4')?.anzahl, 0)
  assert.equal(sicht.tage.find((tag) => tag.id === 'rp02-day-4')?.restAnzahl, 0)
})

test('mehrtägige Unterkunft und tagübergreifender Transport erscheinen nur einmal', () => {
  const reise = rp02Rundreise()
  const sicht = tagesvorschauLesen(reise)
  assert.equal(sicht.chronologieGueltig, true)
  if (!sicht.chronologieGueltig) return

  const stayTage = sicht.tage.filter((tag) => tag.vorschau.some((eintrag) => eintrag.punkt.id === 'rp02-stay-milano')
    || tag.kanonisch.items.some((punkt) => punkt.id === 'rp02-stay-milano'))
  assert.deepEqual(stayTage.map((tag) => tag.id), ['rp02-day-3'])
  assert.equal(sicht.tage.flatMap((tag) => tag.kanonisch.items).filter((punkt) => punkt.id === 'rp02-stay-milano').length, 1)

  const zugTage = sicht.tage.filter((tag) => tag.kanonisch.items.some((punkt) => punkt.id === 'rp02-train-night'))
  assert.deepEqual(zugTage.map((tag) => tag.id), ['rp02-day-6'])
  const ankunft = sicht.tage.find((tag) => tag.id === 'rp02-day-7')
  assert.equal(ankunft?.leer, true)
  assert.equal(ankunft?.hinweise.some((hinweis) => hinweis.itemId === 'rp02-train-night' && hinweis.rolle === 'fortsetzung'), true)
  assert.equal(ankunft?.vorschau.some((eintrag) => eintrag.punkt.id === 'rp02-train-night'), false)
})

test('viele Einträge zeigen die Agenda-Vorschau und zählen den Rest', () => {
  const reise = rp02Rundreise()
  const sicht = tagesvorschauLesen(reise)
  assert.equal(sicht.chronologieGueltig, true)
  if (!sicht.chronologieGueltig) return
  const tag = sicht.tage.find((eintrag) => eintrag.id === 'rp02-day-5')
  const agenda = etappenAgenda(reise.days).find((eintrag) => eintrag.id === 'rp02-day-5')
  assert.equal(tag?.anzahl, 5)
  assert.equal(tag?.vorschau.length, 3)
  assert.equal(tag?.restAnzahl, 2)
  assert.deepEqual(tag?.vorschau.map((eintrag) => eintrag.punkt.id), agenda?.vorschau.map((eintrag) => eintrag.punkt.id))
})

test('bestätigte Buchungen, Preise, Zeiten und manuelle Eingaben bleiben unverändert', () => {
  const reise = rp02Rundreise()
  const vorher = JSON.stringify(reise)
  const sicht = tagesvorschauLesen(reise)
  assert.equal(sicht.chronologieGueltig, true)
  if (!sicht.chronologieGueltig) return
  const flug = sicht.tage[0]?.kanonisch.items[0]
  assert.equal(flug?.bookingStatus, 'booked')
  assert.equal(flug?.priceAmount, 180)
  assert.equal(flug?.startsAt, '07:40')
  assert.equal(flug?.bookingConfirmedAt, '2026-12-27T00:00:00.000Z')
  const stay = sicht.tage.find((tag) => tag.id === 'rp02-day-3')?.kanonisch.items[0]
  assert.equal(stay?.priceAmount, 420)
  assert.equal(stay?.endsOn, '2027-04-15')
  assert.equal(JSON.stringify(reise), vorher)
  assert.equal(reise.ohneTag[0]?.id, 'rp02-ohne-tag')
  assert.equal(sicht.tage.some((tag) => tag.kanonisch.items.some((punkt) => punkt.id === 'rp02-ohne-tag')), false)
})

test('ungültige Chronologie bleibt gemeldet und erzeugt keine Reihenfolge', () => {
  const kennung = tagesvorschauLesen(rp02UngueltigeTageskennung())
  assert.deepEqual(kennung, {
    zustand: 'UI_INTEGRATION_CANDIDATE',
    chronologieGueltig: false,
    grund: 'tageskennung',
    tage: [],
  })

  const index = tagesvorschauLesen(rp02UngueltigerTagesindex())
  assert.deepEqual(index, {
    zustand: 'UI_INTEGRATION_CANDIDATE',
    chronologieGueltig: false,
    grund: 'tagesindex',
    tage: [],
  })
})

test('eine umgekehrte Quellliste ändert weder Identität noch Chronologiefolge', () => {
  const reise = rp02Rundreise()
  reise.days.reverse()
  const sicht = tagesvorschauLesen(reise)
  assert.equal(sicht.chronologieGueltig, true)
  if (!sicht.chronologieGueltig) return
  assert.deepEqual(sicht.tage.map((tag) => tag.id), [
    'rp02-day-1', 'rp02-day-2', 'rp02-day-3', 'rp02-day-4',
    'rp02-day-5', 'rp02-day-6', 'rp02-day-7', 'rp02-day-8',
  ])
  assert.equal(sicht.tage[0]?.kanonisch, reise.days.find((tag) => tag.id === 'rp02-day-1'))
})

const ERLAUBTE_VERBRAUCHER = new Set([
  'components/trips/TripWorkspacePlan.tsx',
  'components/trips/reiseplan/Tagesleiste.tsx',
])

test('nur der ausdrücklich erlaubte UI-Verbraucher liest das Tagesmodell', () => {
  const wurzel = process.cwd()
  const treffer: string[] = []
  for (const start of PRODUKTIVE_WURZELN) {
    for (const datei of alleCodedateien(join(wurzel, start))) {
      const rel = relative(wurzel, datei)
      if (rel.startsWith(EIGENES_MODUL) || rel.startsWith('lib/trips/rp02-p2/')) continue
      const text = readFileSync(datei, 'utf8')
      if (text.includes('rp02-tagesnavigation-1') || text.includes('tagesvorschauLesen')) treffer.push(rel)
    }
  }
  assert.deepEqual(treffer.sort(), [...ERLAUBTE_VERBRAUCHER].sort())
  const plan = readFileSync('components/trips/TripWorkspacePlan.tsx', 'utf8')
  const leiste = readFileSync('components/trips/reiseplan/Tagesleiste.tsx', 'utf8')
  assert.equal(plan.includes('tagesvorschauLesen'), true)
  assert.equal(leiste.includes('tagesvorschauLesen'), true)
  assert.equal(RP02_TAGESNAVIGATION_ZUSTAND, 'UI_INTEGRATION_CANDIDATE')
})
