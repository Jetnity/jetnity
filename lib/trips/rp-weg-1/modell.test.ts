import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import test from 'node:test'

import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { planStrecken } from '@/lib/trips/reiseplan'
import {
  AGENDA_VORSCHAU_GRENZE,
  startOrt,
  wegKandidatenLesen,
  zielOrt,
} from '@/lib/trips/rp-weg-1/modell'
import {
  allePunkte,
  abweichendeDatumsfolge,
  bestaetigteBuchung,
  fehlendeEndzeitBeimVorgaenger,
  fehlendeWegezeit,
  fehlenderAbfahrtsort,
  fehlenderAnkunftsort,
  fehlenderOrt,
  fehlendesEndpunktdatum,
  fehlendesTagesdatum,
  flugNurUeberDatum,
  gebuchtOhneOrtsidentitaet,
  gleichnamigeOrte,
  leererReisetag,
  mehrAlsDreiEintraege,
  mehrdeutigeKantenkennung,
  nachtflug,
  nachtzug,
  nurEndzeit,
  nurEndzeitBeimNachfolger,
  offeneUndMehrdeutigeStrecke,
  strukturierterFlug,
  ueberlappendeZeiten,
  ungueltigeChronologie,
  ungueltigeZeitOderDatum,
  wiederholterAufenthalt,
  widerspruechlicheKantenidentitaet,
  zweiStoppsBekannteOrte,
} from '@/lib/trips/rp-weg-1/fixture'
import { RP_WEG_1_ZUSTAND } from '@/lib/trips/rp-weg-1/zustand'
import type { Trip } from '@/types/trips'

const PRODUKTIVE_WURZELN = ['app', 'components', 'hooks', 'lib', 'types', 'config', 'utils', 'styles', 'apps', 'widgets', 'supabase']
const EIGENES_MODUL = 'lib/trips/rp-weg-1/'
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

function originalAnzahl(reise: Trip, id: string): number {
  return allePunkte(reise).filter((punkt) => punkt.id === id).length
}

function graphUnveraendert(reise: Trip, vorher: Trip): void {
  assert.deepEqual(reise, vorher)
  assert.equal(JSON.stringify(reise), JSON.stringify(vorher))
}

test('D0-1 zwei Stopps mit bekannten Orten ergeben mögliche Kandidaten ohne Route', () => {
  const reise = zweiStoppsBekannteOrte()
  const vorher = structuredClone(reise)
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.zustand, RP_WEG_1_ZUSTAND)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-bekannt-1')
  const tageskandidat = tag?.kandidaten[0]
  const aufenthalt = modell.aufenthalte.find((kandidat) => kandidat.kanteId === 'connection:stage-basel:stage-bern')
  assert.equal(tag?.reihenfolgeVollstaendig, true)
  assert.equal(tag?.kandidaten.length, 1)
  assert.equal(tageskandidat?.id, 'tag:day-bekannt-1:stop-tram-museum->stop-tram-park')
  assert.equal(tageskandidat?.ortsstand, 'moeglich')
  assert.equal(tageskandidat?.vonEintragId, 'stop-tram-museum')
  assert.equal(tageskandidat?.nachEintragId, 'stop-tram-park')
  assert.equal(tageskandidat?.vonPlaceId, 'place-kunstmuseum')
  assert.equal(tageskandidat?.nachPlaceId, 'place-museumscafe')
  assert.equal(tageskandidat?.dauerMinuten, null)
  assert.equal(tageskandidat?.distanzMeter, null)
  assert.equal(tageskandidat?.zeitlichGesichert, false)
  assert.equal(tageskandidat?.zeitstand, 'zeit_ungeklaert')
  assert.equal(aufenthalt?.vonEtappeId, 'stage-basel')
  assert.equal(aufenthalt?.nachEtappeId, 'stage-bern')
  assert.equal(aufenthalt?.vonPlaceId, 'place-basel')
  assert.equal(aufenthalt?.nachPlaceId, 'place-bern')
  assert.equal(aufenthalt?.ortsstand, 'moeglich')
  assert.equal(aufenthalt?.zuordnungStand, 'eingetragen')
  assert.equal(aufenthalt?.originalEintragId, 'stop-bahn-bern')
  assert.equal(aufenthalt?.kantenreferenzGueltig, true)
  assert.equal(aufenthalt?.zuordnungBelegt, aufenthalt?.belegt)
  graphUnveraendert(reise, vorher)
})

test('D0-2 fehlender Ort eines Planpunkts erfindet keine Position', () => {
  const reise = fehlenderOrt()
  const vorher = structuredClone(reise)
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-fehlend-1')
  const kandidat = tag?.kandidaten[0]
  assert.equal(tag?.kandidaten.length, 1)
  assert.equal(kandidat?.ortsstand, 'ort_fehlt')
  assert.equal(kandidat?.von.quelle, 'fehlt')
  assert.equal(kandidat?.nach.quelle, 'fehlt')
  assert.equal(kandidat?.vonPlaceId, null)
  assert.equal(kandidat?.nachPlaceId, null)
  graphUnveraendert(reise, vorher)
})

test('D0-3 leerer Reisetag erzeugt keine künstliche Verbindung', () => {
  const modell = wegKandidatenLesen(leererReisetag())
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const leer = modell.tage.find((tag) => tag.tagId === 'day-leer-2')
  assert.equal(leer?.leer, true)
  assert.equal(leer?.agendaAnzahl, 0)
  assert.equal(leer?.vorschauEintragIds.length, 0)
  assert.equal(leer?.kandidaten.length, 0)
  assert.equal(leer?.reihenfolgeVollstaendig, true)
})

test('D0-4 zwei gleichnamige Orte ohne Place-ID bleiben mehrdeutig', () => {
  const reise = gleichnamigeOrte()
  const modell = wegKandidatenLesen(reise)
  const strecken = planStrecken(reise)
  const luecke = modell.aufenthalte.find((kandidat) => kandidat.id === 'aufenthalt:gleichnamig:stage-springfield-a:stage-springfield-b')
  assert.equal(reise.stages.every((stage) => stage.placeId === null), true)
  assert.equal(strecken.length, 0)
  assert.equal(luecke?.ortsstand, 'mehrdeutig')
  assert.equal(luecke?.vonEtappeId, 'stage-springfield-a')
  assert.equal(luecke?.nachEtappeId, 'stage-springfield-b')
  assert.equal(luecke?.kanteId, null)
  assert.equal(luecke?.originalEintragId, null)
})

test('D0-5 Nachtzug und Nachtflug bleiben ein Originaleintrag', () => {
  for (const [reise, itemId] of [[nachtzug(), 'stop-nachtzug'], [nachtflug(), 'stop-nachtflug']] as const) {
    const vorher = structuredClone(reise)
    const modell = wegKandidatenLesen(reise)
    const chronologie = chronologischeLaeufe(reise)
    assert.equal(modell.chronologieGueltig, true)
    if (!modell.chronologieGueltig) return
    const ankunft = modell.tage.find((tag) => tag.tagId === 'day-nacht-2')
    const hinweise = chronologie.gueltig
      ? chronologie.hinweise.filter((eintrag) => eintrag.itemId === itemId && eintrag.rolle === 'fortsetzung')
      : []
    assert.equal(originalAnzahl(reise, itemId), 1)
    assert.equal(ankunft?.vorschauEintragIds.includes(itemId), false)
    assert.equal(ankunft?.leer, true)
    assert.equal(hinweise.length, 1)
    assert.equal(modell.originalEintragIds.filter((id) => id === itemId).length, 1)
    graphUnveraendert(reise, vorher)
  }
})

test('D0-6 bestätigte Buchung bleibt vollständig unverändert', () => {
  const reise = bestaetigteBuchung()
  const vorher = structuredClone(reise)
  const modell = wegKandidatenLesen(reise)
  const punkt = allePunkte(reise).find((eintrag) => eintrag.id === 'stop-hotel-gebucht')
  assert.equal(modell.zustand, 'PREPARED_DISABLED')
  assert.equal(punkt?.bookingStatus, 'booked')
  assert.equal(punkt?.bookingSource, 'user')
  assert.equal(punkt?.priceAmount, 640)
  assert.equal(punkt?.priceCurrency, 'CHF')
  assert.equal(punkt?.startsAt, '15:00')
  assert.equal(punkt?.endsAt, '10:00')
  graphUnveraendert(reise, vorher)
})

test('D0-7 offene oder unklare Strecken bleiben ehrlich und von der Ortsdiagnose getrennt', () => {
  const reise = offeneUndMehrdeutigeStrecke()
  const strecken = planStrecken(reise)
  const modell = wegKandidatenLesen(reise)
  const planStand = strecken.map((strecke) => strecke.stand)
  const zuordnung = modell.aufenthalte.filter((kandidat) => kandidat.kanteId).map((kandidat) => kandidat.zuordnungStand)
  assert.equal(strecken.length, 3)
  assert.deepEqual(planStand, ['unklar', 'unklar', 'offen'])
  assert.deepEqual(zuordnung, ['unklar', 'unklar', 'offen'])
  assert.equal(modell.aufenthalte.filter((kandidat) => kandidat.kanteId).length, 3)
  assert.equal(modell.aufenthalte.every((kandidat) => kandidat.dauerMinuten === null), true)
})

test('D0-8 fehlende Wegezeit bleibt ohne geschätzte Dauer oder Distanz', () => {
  const reise = fehlendeWegezeit()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const kandidaten = [...modell.tage.flatMap((tag) => tag.kandidaten), ...modell.aufenthalte]
  assert.equal(kandidaten.length >= 4, true)
  assert.equal(kandidaten.every((kandidat) => kandidat.dauerMinuten === null && kandidat.distanzMeter === null), true)
})

test('R1-1 fehlender Ankunftsort wird nicht durch den Start ersetzt', () => {
  const reise = fehlenderAnkunftsort()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-r1-1')
  const kandidat = tag?.kandidaten[0]
  const erster = allePunkte(reise).find((punkt) => punkt.id === 'stop-ohne-ziel')
  assert.equal(startOrt(erster!).placeId, 'place-hotel-rhein')
  assert.equal(zielOrt(erster!).quelle, 'fehlt')
  assert.equal(kandidat?.ortsstand, 'ort_fehlt')
  assert.equal(kandidat?.von.quelle, 'fehlt')
  assert.equal(kandidat?.vonPlaceId, null)
  assert.equal(kandidat?.nachPlaceId, 'place-museumscafe')
})

test('R1-2 fehlender Abfahrtsort wird nicht durch das Ziel ersetzt', () => {
  const reise = fehlenderAbfahrtsort()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-r1-1')
  const kandidat = tag?.kandidaten[0]
  const zweiter = allePunkte(reise).find((punkt) => punkt.id === 'stop-ohne-start')
  assert.equal(startOrt(zweiter!).quelle, 'fehlt')
  assert.equal(zielOrt(zweiter!).placeId, 'place-park-rhein')
  assert.equal(kandidat?.ortsstand, 'ort_fehlt')
  assert.equal(kandidat?.vonPlaceId, 'place-kunstmuseum')
  assert.equal(kandidat?.nach.quelle, 'fehlt')
  assert.equal(kandidat?.nachPlaceId, null)
})

test('R1-3 strukturierter Flug folgt der Agenda-Abflugzeit', () => {
  const reise = strukturierterFlug()
  const agenda = etappenAgenda(reise.days).find((tag) => tag.id === 'day-flug-1')
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-flug-1')
  const flugLabel = agenda?.vorschau.find((eintrag) => eintrag.punkt.id === 'stop-strukturflug')?.label ?? ''
  assert.deepEqual(agenda?.vorschau.map((eintrag) => eintrag.punkt.id), ['stop-frueh', 'stop-strukturflug'])
  assert.deepEqual(tag?.vorschauEintragIds, ['stop-frueh', 'stop-strukturflug'])
  assert.match(flugLabel, /2.*2027.*00:30/)
  assert.equal(tag?.agendaLabels.some((label) => label.includes('12:34')), false)
  assert.equal(tag?.kandidaten[0]?.zeitlichGesichert, false)
  assert.equal(tag?.kandidaten[0]?.zeitstand, 'zeit_ungeklaert')
})

test('R1-4 Eintrag mit ausschliesslicher Endzeit folgt der Agenda-Folge', () => {
  const reise = nurEndzeit()
  const agenda = etappenAgenda(reise.days).find((tag) => tag.id === 'day-endzeit-1')
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-endzeit-1')
  assert.deepEqual(agenda?.vorschau.map((eintrag) => eintrag.punkt.id), ['stop-mit-start', 'stop-nur-ende'])
  assert.deepEqual(tag?.vorschauEintragIds, ['stop-mit-start', 'stop-nur-ende'])
  assert.equal(tag?.agendaLabels[0], '10:00')
  assert.equal(tag?.agendaLabels[1], 'Bis 17:00')
})

test('R1-5 ungültige Zeit- oder Datumsangabe täuscht keine zeitlich gesicherte Verbindung vor', () => {
  const reise = ungueltigeZeitOderDatum()
  const agenda = etappenAgenda(reise.days).find((tag) => tag.id === 'day-ungueltig-1')
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-ungueltig-1')
  assert.equal(agenda?.datumUngueltig, true)
  assert.equal(tag?.datumUngueltig, true)
  assert.equal(tag?.vorschauEintragIds.includes('stop-ungueltige-zeit'), true)
  assert.equal(tag?.agendaLabels.includes('Zeit prüfen'), true)
  assert.equal(tag?.kandidaten[0]?.zeitlichGesichert, false)
  assert.equal(tag?.kandidaten[0]?.zeitstand, 'zeit_ungeklaert')
})

test('R1-6 mehr als drei Einträge lassen den vollständigen Wegverlauf offen', () => {
  const reise = mehrAlsDreiEintraege()
  const agenda = etappenAgenda(reise.days).find((tag) => tag.id === 'day-vier-1')
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-vier-1')
  assert.equal(agenda?.anzahl, 4)
  assert.equal(agenda?.vorschau.length, 3)
  assert.deepEqual(tag?.vorschauEintragIds, ['stop-vier-1', 'stop-vier-2', 'stop-vier-3'])
  assert.equal(tag?.reihenfolgeVollstaendig, false)
  assert.equal(tag?.wegverlaufOffen, true)
  assert.equal(tag?.architekturgrenze, AGENDA_VORSCHAU_GRENZE)
  assert.equal(tag?.kandidaten.length, 0)
})

test('R1-7 wiederholter Aufenthalt mit derselben Place-ID bleibt über Etappen-IDs getrennt', () => {
  const reise = wiederholterAufenthalt()
  const modell = wegKandidatenLesen(reise)
  const baselEins = modell.aufenthalte.find((kandidat) => kandidat.kanteId === 'connection:stage-basel-1:stage-bern')
  const baselZwei = modell.aufenthalte.find((kandidat) => kandidat.kanteId === 'connection:stage-bern:stage-basel-2')
  const gleichePlaceIds = reise.stages.filter((stage) => stage.placeId === 'place-basel')
  assert.equal(gleichePlaceIds.length, 2)
  assert.equal(baselEins?.vonEtappeId, 'stage-basel-1')
  assert.equal(baselEins?.nachEtappeId, 'stage-bern')
  assert.equal(baselZwei?.vonEtappeId, 'stage-bern')
  assert.equal(baselZwei?.nachEtappeId, 'stage-basel-2')
  assert.equal(baselEins?.vonPlaceId, 'place-basel')
  assert.equal(baselZwei?.nachPlaceId, 'place-basel')
  assert.notEqual(baselEins?.vonEtappeId, baselZwei?.nachEtappeId)
  assert.notEqual(baselEins?.vonEtappeId, 'place-basel')
})

test('R1-8 Springfield bleibt ohne kanonische Kante und ohne unbelegte Zuordnung', () => {
  const reise = gleichnamigeOrte()
  const strecken = planStrecken(reise)
  const modell = wegKandidatenLesen(reise)
  const luecke = modell.aufenthalte.find((kandidat) => kandidat.vonEtappeId === 'stage-springfield-a' && kandidat.nachEtappeId === 'stage-springfield-b')
  assert.equal(strecken.length, 0)
  assert.equal(strecken.some((strecke) => strecke.kante.id === 'connection:stage-springfield-a:stage-springfield-b'), false)
  assert.equal(luecke?.ortsstand, 'mehrdeutig')
  assert.equal(luecke?.kanteId, null)
  assert.equal(luecke?.von.name, 'Springfield')
  assert.equal(luecke?.nach.name, 'Springfield')
  assert.equal(luecke?.vonPlaceId, null)
  assert.equal(luecke?.nachPlaceId, null)
})

test('R1-9 structuredClone belegt die vollständige Unverändertheit des Reisegraphen', () => {
  const reise = bestaetigteBuchung()
  const vorher = structuredClone(reise)
  const modell = wegKandidatenLesen(reise)
  graphUnveraendert(reise, vorher)
  assert.equal(modell.originalEintragIds.includes('stop-hotel-gebucht'), true)
  assert.equal(allePunkte(reise)[0]?.bookingStatus, 'booked')
  assert.equal(allePunkte(vorher)[0]?.bookingStatus, 'booked')
})

test('ungültige Chronologie erzeugt keine Tagesfolge und keine zeitlich gesicherte Verbindung', () => {
  const reise = ungueltigeChronologie()
  const vorher = structuredClone(reise)
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, false)
  if (modell.chronologieGueltig) return
  assert.equal(modell.grund, 'tageskennung')
  assert.deepEqual(modell.tage, [])
  assert.equal(modell.aufenthalte.every((kandidat) => kandidat.zeitlichGesichert === false), true)
  assert.equal(modell.aufenthalte.every((kandidat) => kandidat.zeitstand === 'chronologie_ungueltig'), true)
  graphUnveraendert(reise, vorher)
})

test('Buchungsstatus bleibt von der Ortsdiagnose getrennt', () => {
  const reise = gebuchtOhneOrtsidentitaet()
  const vorher = structuredClone(reise)
  const modell = wegKandidatenLesen(reise)
  const aufenthalt = modell.aufenthalte.find((kandidat) => kandidat.kanteId === 'connection:stage-basel:stage-bern')
  const punkt = allePunkte(reise).find((eintrag) => eintrag.id === 'stop-bahn-ohne-ort')
  assert.equal(punkt?.bookingStatus, 'booked')
  assert.equal(aufenthalt?.buchungStatus, 'booked')
  assert.equal(aufenthalt?.zuordnungStand, 'eingetragen')
  assert.equal(aufenthalt?.ortsstand, 'unklar')
  assert.equal(aufenthalt?.vonPlaceId, null)
  assert.equal(aufenthalt?.nachPlaceId, null)
  assert.equal(aufenthalt?.kantenreferenzGueltig, true)
  graphUnveraendert(reise, vorher)
})

test('Kantenkennungen werden gegen kanonische Etappen validiert und erfinden keine Ersatz-IDs', () => {
  const reise = zweiStoppsBekannteOrte()
  const modell = wegKandidatenLesen(reise)
  const stageIds = new Set(reise.stages.map((stage) => stage.id))
  for (const kandidat of modell.aufenthalte) {
    if (kandidat.vonEtappeId) assert.equal(stageIds.has(kandidat.vonEtappeId), true)
    if (kandidat.nachEtappeId) assert.equal(stageIds.has(kandidat.nachEtappeId), true)
    assert.notEqual(kandidat.vonEtappeId, 'trip-origin')
    assert.notEqual(kandidat.nachEtappeId, 'trip-origin')
    if (kandidat.kanteId) assert.equal(kandidat.kantenreferenzGueltig, true)
  }
})

test('kein produktiver Verbraucher importiert das vorbereitete Modul', () => {
  const wurzel = process.cwd()
  const treffer: string[] = []
  for (const start of PRODUKTIVE_WURZELN) {
    for (const datei of alleCodedateien(join(wurzel, start))) {
      const rel = relative(wurzel, datei)
      if (rel.startsWith(EIGENES_MODUL)) continue
      const text = readFileSync(datei, 'utf8')
      if (text.includes('rp-weg-1') || text.includes('wegKandidatenLesen')) treffer.push(rel)
    }
  }
  for (const eintrag of readdirSync(wurzel, { withFileTypes: true })) {
    if (!eintrag.isFile() || !CODE.test(eintrag.name)) continue
    const text = readFileSync(join(wurzel, eintrag.name), 'utf8')
    if (text.includes('rp-weg-1') || text.includes('wegKandidatenLesen')) treffer.push(eintrag.name)
  }
  assert.deepEqual(treffer, [])
  const plan = readFileSync('components/trips/TripWorkspacePlan.tsx', 'utf8')
  assert.equal(plan.includes('rp-weg-1'), false)
})

test('G01 nur Endzeit beim nachfolgenden Eintrag bleibt zeitlich ungesichert', () => {
  const reise = nurEndzeitBeimNachfolger()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-zeit-1')
  assert.equal(tag?.agendaLabels.some((label) => label.startsWith('Bis ')), true)
  assert.equal(tag?.kandidaten[0]?.zeitlichGesichert, false)
  assert.equal(tag?.kandidaten[0]?.zeitstand, 'zeit_ungeklaert')
})

test('G02 fehlendes Tagesdatum erzeugt keine unbelegte zeitliche Sicherheit', () => {
  const reise = fehlendesTagesdatum()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-zeit-1')
  assert.equal(reise.days[0]?.dayDate, null)
  assert.equal(tag?.kandidaten[0]?.zeitlichGesichert, false)
  assert.equal(tag?.kandidaten[0]?.zeitstand, 'zeit_ungeklaert')
})

test('G03 fehlende Endzeit des vorhergehenden Eintrags lässt die Zeit offen', () => {
  const reise = fehlendeEndzeitBeimVorgaenger()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-zeit-1')
  assert.equal(allePunkte(reise).find((punkt) => punkt.id === 'stop-g03-vor')?.endsAt, null)
  assert.equal(tag?.kandidaten[0]?.zeitlichGesichert, false)
  assert.equal(tag?.kandidaten[0]?.zeitstand, 'zeit_ungeklaert')
})

test('G04 überlappende Einträge erzeugen keine falsche zeitliche Sicherheit', () => {
  const reise = ueberlappendeZeiten()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-zeit-1')
  assert.equal(tag?.kandidaten[0]?.zeitlichGesichert, false)
  assert.equal(tag?.kandidaten[0]?.zeitstand, 'zeit_ungeklaert')
  assert.equal(tag?.kandidaten[0]?.dauerMinuten, null)
  assert.equal(tag?.kandidaten[0]?.distanzMeter, null)
})

test('G05 mehrdeutige Kantenidentität bleibt unklar', () => {
  const reise = mehrdeutigeKantenkennung()
  const strecken = planStrecken(reise)
  const modell = wegKandidatenLesen(reise)
  const doppelte = strecken.filter((strecke) => strecke.kante.id === 'connection:a:b:c')
  const kandidaten = modell.aufenthalte.filter((kandidat) => kandidat.kanteId === 'connection:a:b:c')
  assert.equal(doppelte.length >= 1, true)
  assert.equal(kandidaten.length >= 1, true)
  assert.equal(kandidaten.every((kandidat) => kandidat.ortsstand === 'unklar'), true)
  assert.equal(kandidaten.every((kandidat) => kandidat.kantenreferenzGueltig === false), true)
  assert.equal(kandidaten.every((kandidat) => kandidat.vonEtappeId === null && kandidat.nachEtappeId === null), true)
  assert.equal(kandidaten.every((kandidat) => kandidat.zuordnungBelegt !== true), true)
})

test('G06 nur datumsbezogen zugeordneter Flug bleibt unbelegt', () => {
  const reise = flugNurUeberDatum()
  const strecken = planStrecken(reise)
  const modell = wegKandidatenLesen(reise)
  const plan = strecken.find((strecke) => strecke.eintrag?.id === 'stop-g06-flug')
  const kandidat = modell.aufenthalte.find((eintrag) => eintrag.originalEintragId === 'stop-g06-flug')
  assert.equal(plan?.belegt, false)
  assert.equal(kandidat?.belegt, false)
  assert.equal(kandidat?.buchungStatus, 'booked')
  assert.notEqual(kandidat?.belegt, true)
  assert.equal(kandidat?.zuordnungBelegt, false)
})

test('G07 abweichende Datumsfolge behält die kanonische Chronologie', () => {
  const reise = abweichendeDatumsfolge()
  const chronologie = chronologischeLaeufe(reise)
  const agenda = etappenAgenda(reise.days)
  const modell = wegKandidatenLesen(reise)
  assert.equal(chronologie.gueltig, true)
  if (!chronologie.gueltig) return
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const kanonisch = chronologie.laeufe.flatMap((lauf) => lauf.tage).map((tag) => tag.id)
  assert.deepEqual(kanonisch, ['day-g07-index-1', 'day-g07-index-2'])
  assert.deepEqual(agenda.map((tag) => tag.id), ['day-g07-index-2', 'day-g07-index-1'])
  assert.deepEqual(modell.tage.map((tag) => tag.tagId), kanonisch)
})

test('G08 Schreibkorridor und Isolation bleiben auf genau acht Dateien begrenzt', () => {
  const ausgabe = execFileSync('node', ['scripts/workspace-rp-weg-p1/pruefen.mjs'], {
    encoding: 'utf8',
  })
  assert.match(ausgabe, /RP-WEG-P1 Dauerprüfung bestanden/)
  assert.match(ausgabe, /Modus: dauerhaft/)
  assert.match(ausgabe, /Produktive Verbraucher: 0/)
  const erlaubt = [
    'lib/trips/rp-weg-1/modell.ts',
    'lib/trips/rp-weg-1/modell.test.ts',
    'lib/trips/rp-weg-1/fixture.ts',
    'lib/trips/rp-weg-1/zustand.ts',
    'scripts/workspace-rp-weg-p1/pruefen.mjs',
    'scripts/workspace-rp-weg-p1/geschuetzte-hashes.json',
    'scripts/workspace-rp-weg-p1/nachweis.json',
    'docs/WORKSPACE_RP_WEG_P1_2026-12-27.md',
  ]
  const pruefung = readFileSync('scripts/workspace-rp-weg-p1/pruefen.mjs', 'utf8')
  for (const pfad of erlaubt) assert.equal(pruefung.includes(`'${pfad}'`), true)
  assert.equal(pruefung.includes('/^lib\\/trips\\/rp-weg-1\\//'), false)
  assert.equal(pruefung.includes("'apps'"), true)
  assert.equal(pruefung.includes("'widgets'"), true)
  assert.equal(pruefung.includes("'supabase'"), true)
  assert.equal(pruefung.includes('IMPORT_ERLAUBT'), true)
  assert.equal(pruefung.includes('--historisch'), true)
})

test('R2-1 vergleichbare lokale Uhrzeiten bleiben ohne Clock-Kontext ungesichert', () => {
  const reise = zweiStoppsBekannteOrte()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const kandidaten = [...modell.tage.flatMap((tag) => tag.kandidaten), ...modell.aufenthalte]
  assert.equal(kandidaten.length >= 1, true)
  assert.equal(kandidaten.every((kandidat) => kandidat.zeitlichGesichert === false), true)
  assert.equal(kandidaten.every((kandidat) => kandidat.zeitstand !== 'gesichert'), true)
  assert.equal(kandidaten.every((kandidat) => kandidat.dauerMinuten === null && kandidat.distanzMeter === null), true)
})

test('R2-2 fehlendes Endpunktdatum wird nicht durch das Tagesdatum ersetzt', () => {
  const reise = fehlendesEndpunktdatum()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-zeit-1')
  assert.equal(reise.days[0]?.dayDate, '2027-05-24')
  assert.equal(allePunkte(reise).find((punkt) => punkt.id === 'stop-r2-vor')?.endsOn, null)
  assert.equal(allePunkte(reise).find((punkt) => punkt.id === 'stop-r2-nach')?.startsOn, null)
  assert.equal(tag?.kandidaten[0]?.zeitlichGesichert, false)
  assert.equal(tag?.kandidaten[0]?.zeitstand, 'zeit_ungeklaert')
})

test('R2-3 strukturierter Flug ohne gemeinsamen Zeitbezug bleibt offen', () => {
  const reise = strukturierterFlug()
  const modell = wegKandidatenLesen(reise)
  assert.equal(modell.chronologieGueltig, true)
  if (!modell.chronologieGueltig) return
  const tag = modell.tage.find((eintrag) => eintrag.tagId === 'day-flug-1')
  assert.equal(tag?.kandidaten[0]?.zeitlichGesichert, false)
  assert.equal(tag?.kandidaten[0]?.zeitstand, 'zeit_ungeklaert')
  assert.equal(tag?.kandidaten[0]?.dauerMinuten, null)
})

test('R2-4 widersprüchliche Kantenreferenz gibt keine abgeleiteten Etappen-IDs aus', () => {
  const reise = widerspruechlicheKantenidentitaet()
  const strecken = planStrecken(reise)
  const modell = wegKandidatenLesen(reise)
  const ungueltig = modell.aufenthalte.filter((kandidat) => kandidat.kanteId && !kandidat.kantenreferenzGueltig)
  assert.equal(strecken.length >= 1, true)
  assert.equal(ungueltig.length >= 1, true)
  assert.equal(ungueltig.every((kandidat) => kandidat.vonEtappeId === null && kandidat.nachEtappeId === null), true)
  assert.equal(ungueltig.every((kandidat) => kandidat.zuordnungBelegt !== true), true)
  for (const kandidat of ungueltig) {
    const plan = strecken.find((strecke) => strecke.kante.id === kandidat.kanteId)
    assert.equal(kandidat.belegt, plan?.belegt ?? null)
    assert.equal(kandidat.buchungStatus, plan?.eintrag?.bookingStatus ?? null)
  }
})

const P1_DATEIEN = [
  'lib/trips/rp-weg-1/modell.ts',
  'lib/trips/rp-weg-1/modell.test.ts',
  'lib/trips/rp-weg-1/fixture.ts',
  'lib/trips/rp-weg-1/zustand.ts',
  'scripts/workspace-rp-weg-p1/pruefen.mjs',
  'scripts/workspace-rp-weg-p1/geschuetzte-hashes.json',
  'scripts/workspace-rp-weg-p1/nachweis.json',
  'docs/WORKSPACE_RP_WEG_P1_2026-12-27.md',
]

function isolierterCheckout(mitNodeModules = false): string {
  const ziel = mkdtempSync(join(tmpdir(), 'rp-weg-p1-'))
  execFileSync('git', ['clone', '--local', '--no-hardlinks', process.cwd(), ziel], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  for (const pfad of P1_DATEIEN) {
    cpSync(join(process.cwd(), pfad), join(ziel, pfad))
  }
  if (mitNodeModules) {
    symlinkSync(join(process.cwd(), 'node_modules'), join(ziel, 'node_modules'))
  }
  return ziel
}

function pruefenIn(wurzel: string, historisch = false): { status: number; ausgabe: string } {
  try {
    const ausgabe = execFileSync(
      'node',
      historisch
        ? ['scripts/workspace-rp-weg-p1/pruefen.mjs', '--historisch', '--root', wurzel]
        : ['scripts/workspace-rp-weg-p1/pruefen.mjs', '--root', wurzel],
      { encoding: 'utf8', cwd: wurzel },
    )
    return { status: 0, ausgabe }
  } catch (fehler) {
    const ausnahme = fehler as { status?: number; stdout?: string; stderr?: string }
    return {
      status: ausnahme.status ?? 1,
      ausgabe: `${ausnahme.stdout ?? ''}${ausnahme.stderr ?? ''}`,
    }
  }
}

test('MERGE-R1-1 reguläre Tests verlangen keine historische Exact-Head-Prüfung des Arbeitsbaums', () => {
  const pruefung = readFileSync('scripts/workspace-rp-weg-p1/pruefen.mjs', 'utf8')
  assert.equal(pruefung.includes('--historisch'), true)
  assert.equal(pruefung.includes('--root'), true)
  const dauerhaft = execFileSync('node', ['scripts/workspace-rp-weg-p1/pruefen.mjs'], {
    encoding: 'utf8',
  })
  assert.match(dauerhaft, /RP-WEG-P1 Dauerprüfung bestanden/)
  assert.match(dauerhaft, /Modus: dauerhaft/)
})

test('MERGE-R1-2 unabhängige spätere Änderung blockiert die dauerhafte Modellregression nicht', () => {
  const wurzel = isolierterCheckout()
  try {
    writeFileSync(join(wurzel, 'lib/trips/rp-weg-merge-r1-gegenprobe.ts'), 'export const MERGE_R1_GEGENPROBE = true\n')
    const dauerhaft = pruefenIn(wurzel)
    assert.equal(dauerhaft.status, 0)
    assert.match(dauerhaft.ausgabe, /RP-WEG-P1 Dauerprüfung bestanden/)
    const modell = wegKandidatenLesen(zweiStoppsBekannteOrte())
    assert.equal(modell.zustand, RP_WEG_1_ZUSTAND)
    assert.equal(modell.chronologieGueltig, true)
    if (!modell.chronologieGueltig) return
    const kandidaten = [...modell.tage.flatMap((tag) => tag.kandidaten), ...modell.aufenthalte]
    assert.equal(kandidaten.every((kandidat) => kandidat.zeitlichGesichert === false), true)
    assert.equal(kandidaten.every((kandidat) => kandidat.dauerMinuten === null && kandidat.distanzMeter === null), true)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
})

test('MERGE-R1-3 historische Prüfung erkennt unzulässige Änderungen weiterhin', () => {
  const wurzel = isolierterCheckout()
  const probe = 'lib/trips/rp-weg-merge-r1-gegenprobe.ts'
  try {
    writeFileSync(join(wurzel, probe), 'export const MERGE_R1_GEGENPROBE = true\n')
    const historisch = pruefenIn(wurzel, true)
    assert.notEqual(historisch.status, 0)
    assert.match(historisch.ausgabe, new RegExp(`Unerlaubter Pfad gegenüber der Basis: ${probe}`))
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
})

test('MERGE-R2-1 unabhängige Bestandsänderung blockiert die dauerhafte Modellregression nicht', () => {
  const wurzel = isolierterCheckout()
  try {
    const pfad = join(wurzel, 'docs/ACTIVE_WORK_STATUS.md')
    writeFileSync(pfad, `${readFileSync(pfad, 'utf8')}\n`)
    const dauerhaft = pruefenIn(wurzel)
    assert.equal(dauerhaft.status, 0)
    assert.match(dauerhaft.ausgabe, /RP-WEG-P1 Dauerprüfung bestanden/)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
})
