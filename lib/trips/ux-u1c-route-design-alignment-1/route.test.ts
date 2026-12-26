import assert from 'node:assert/strict'
import test from 'node:test'

import { reiseLesen } from '@/lib/trips/schema'
import {
  artenReise,
  referenzReise,
  transferPunkt,
  wiederholteEtappenReise,
  wiederholterNameReise,
} from '@/lib/trips/ux-u1c-route-design-alignment-1/fixture'
import { planStrecken, streckenTitel } from '@/lib/trips/reiseplan'
import {
  backToTopEntscheidung,
  backToTopInlineAbstand,
  kanteAufloesen,
  routeModell,
  type RouteKanteZeile,
  type RouteLaufZeile,
} from '@/lib/trips/ux-u1c-route-design-alignment-1/route'

function laeufe(reise = referenzReise()) {
  return routeModell(reise).zeilen.filter((zeile): zeile is RouteLaufZeile => zeile.art === 'lauf')
}

function kanten(reise = referenzReise()) {
  return routeModell(reise).zeilen.filter((zeile): zeile is RouteKanteZeile => zeile.art === 'kante')
}

test('die Referenzroute zeigt fünf Läufe und zwei interne Nachbarn', () => {
  const modell = routeModell(referenzReise())
  assert.equal(modell.gueltig, true)
  const namen = laeufe().map((zeile) => zeile.name)
  assert.deepEqual(namen, [
    'Noch keinem Ziel zugeordnet',
    'Bangkok',
    'Ko Chang',
    'Phuket',
    'Noch keinem Ziel zugeordnet',
  ])
  assert.deepEqual(kanten().map((zeile) => zeile.titel), ['Bangkok → Ko Chang', 'Ko Chang → Phuket'])
  assert.equal(kanten().every((zeile) => zeile.waehlbar && !zeile.mehrdeutig), true)
  assert.equal(JSON.stringify(modell).includes('Hinreise'), false)
  assert.equal(JSON.stringify(modell).includes('Rückreise'), false)
  assert.equal(JSON.stringify(modell).includes('outbound:'), false)
  assert.deepEqual(laeufe().map((zeile) => zeile.lesart), ['zuordnung-offen', 'ziel', 'ziel', 'ziel', 'zuordnung-offen'])
  assert.deepEqual(laeufe().flatMap((zeile) => zeile.tagIds), referenzReise().days.map((tag) => tag.id))
})

test('dieselbe Verbindungskennung an zwei Grenzen ist nicht wählbar', () => {
  const modell = routeModell(wiederholteEtappenReise())
  const verbindungen = modell.zeilen.filter((zeile): zeile is RouteKanteZeile => zeile.art === 'kante')
  assert.equal(verbindungen.length, 2)
  assert.equal(verbindungen.every((zeile) => zeile.kanteId === 'connection:stage-a:stage-b' && !zeile.waehlbar && zeile.mehrdeutig), true)
  assert.equal(kanteAufloesen(modell.zeilen, 'connection:stage-a:stage-b').art, 'mehrdeutig')
  const besuche = modell.zeilen.filter((zeile): zeile is RouteLaufZeile => zeile.art === 'lauf' && zeile.name === 'A')
  assert.equal(besuche.length, 2)
  assert.notEqual(besuche[0]?.schluessel, besuche[1]?.schluessel)
  assert.notEqual(besuche[0]?.tagIds[0], besuche[1]?.tagIds[0])
})

test('gleicher Ortsname mit eigener Etappenkennung bleibt einzeln wählbar', () => {
  const modell = routeModell(wiederholterNameReise())
  const bangkok = modell.zeilen.filter((zeile): zeile is RouteLaufZeile => zeile.art === 'lauf' && zeile.name === 'Bangkok')
  assert.equal(bangkok.length, 2)
  assert.notEqual(bangkok[0]?.stageId, bangkok[1]?.stageId)
  const verbindungen = modell.zeilen.filter((zeile): zeile is RouteKanteZeile => zeile.art === 'kante')
  assert.deepEqual(verbindungen.map((zeile) => zeile.kanteId), [
    'connection:stage-bkk-1:stage-cnx',
    'connection:stage-cnx:stage-bkk-2',
  ])
  assert.equal(verbindungen.every((zeile) => zeile.waehlbar), true)
  const erste = kanteAufloesen(modell.zeilen, verbindungen[0]?.kanteId)
  assert.equal(erste.art, 'eindeutig')
  if (erste.art !== 'eindeutig') return
  assert.equal(erste.zeile.tagIds.includes(bangkok[1]?.tagIds[0] ?? ''), false)
})

test('ein unzugeordneter Tag zwischen zwei Zielen verhindert die Abkürzung', () => {
  const reise = referenzReise()
  const mitte = reise.days.find((eintrag) => eintrag.id === 'day-8')
  assert.ok(mitte)
  mitte.stageId = null
  const titel = kanten(reise).map((zeile) => zeile.titel)
  assert.equal(titel.includes('Bangkok → Ko Chang'), false)
  assert.equal(titel.includes('Ko Chang → Phuket'), true)
})

test('eine unbekannte oder entfernte Kante ersetzt keinen Aufenthalt', () => {
  const zeilen = routeModell(referenzReise()).zeilen
  assert.equal(kanteAufloesen(zeilen, null).art, 'keine')
  assert.equal(kanteAufloesen(zeilen, 'outbound:stage-bkk').art, 'nicht-verfuegbar')
  assert.equal(kanteAufloesen(zeilen, 'return:stage-hkt').art, 'nicht-verfuegbar')
  assert.equal(kanteAufloesen(zeilen, 'connection:weg:weg').art, 'nicht-verfuegbar')
})

/** Dieselben Strecken, wie sie der Reiseplan beschriftet. */
function strecke(reise = referenzReise(), kanteId = 'connection:stage-bkk:stage-kc') {
  return planStrecken(reise).find((eintrag) => eintrag.kante.id === kanteId)!
}

test('eine eigene Buchung belegt die Strecke, aber keine Dauer', () => {
  const reise = referenzReise()
  const koChang = reise.stages[1]
  const tag = reise.days.find((eintrag) => eintrag.id === 'day-9')
  assert.ok(koChang && tag)
  koChang.arrivalDate = '2026-11-23'
  tag.items = [transferPunkt({ id: 'ferry-1', dayId: tag.id, stageId: 'stage-kc' })]
  assert.equal(strecke(reise).stand, 'eingetragen')
  assert.equal(strecke(reise).eintrag?.id, 'ferry-1')
  // Local departure/arrival clocks have no endpoint zones. They never become a minute count.
  assert.equal(strecke(reise).kante.durationMinutes, null)
})

test('ohne Datum und bei mehreren Kandidaten bleibt die Strecke unklar statt geraten', () => {
  const reise = referenzReise()
  const koChang = reise.stages[1]
  const tag = reise.days.find((eintrag) => eintrag.id === 'day-9')
  assert.ok(koChang && tag)
  const flug = transferPunkt({ id: 'flight-unklar', dayId: tag.id, stageId: 'stage-kc', kind: 'flight', title: 'Gleicher Tag', originName: null, destinationName: null, startsAt: '08:00', endsAt: '09:00' })
  tag.items = [flug]
  assert.equal(strecke(reise).datum, null)
  assert.equal(strecke(reise).stand, 'unklar')
  koChang.arrivalDate = '2026-11-23'
  tag.items = [flug, { ...flug, id: 'flight-zwei' }]
  assert.equal(strecke(reise).stand, 'unklar')
  assert.equal(strecke(reise).eintrag, null)
  assert.equal(streckenTitel(strecke(reise)), 'Weiterreise nach Ko Chang', 'kein geratenes Verkehrsmittel')
})

test('die Prüfentwürfe bleiben gültige Reisen', () => {
  assert.ok(reiseLesen(referenzReise()))
  assert.ok(reiseLesen(artenReise()))
})

test('Back-to-top nutzt nur eine positive feste Navigationshöhe', () => {
  assert.equal(backToTopEntscheidung(false, null), 'standard')
  assert.equal(backToTopEntscheidung(false, 53), 'standard')
  assert.equal(backToTopEntscheidung(true, null), 'verborgen')
  assert.equal(backToTopEntscheidung(true, 0), 'verborgen')
  assert.equal(backToTopEntscheidung(true, 53), 'frei')
  assert.equal(backToTopInlineAbstand(false, 'frei', 53), 'calc(53px + 0.75rem)')
  assert.equal(backToTopInlineAbstand(true, 'frei', 53), undefined)
  assert.equal(backToTopInlineAbstand(false, 'standard', 53), undefined)
  assert.equal(backToTopInlineAbstand(false, 'verborgen', null), undefined)
})
