import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import TripWorkspaceKosten from '@/components/trips/TripWorkspaceKosten'
import { kostenbild } from '@/lib/trips/kostenbild'
import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import type { Trip, TripItem } from '@/types/trips'

function reiseMit(punkte: TripItem[], teil: Partial<Trip> = {}): Trip {
  const basis = n12Reise()
  const [erster, ...rest] = basis.days
  return {
    ...basis,
    currency: 'CHF',
    budgetAmount: null,
    ohneTag: [],
    days: [{ ...erster!, items: punkte }, ...rest.map((tag) => ({ ...tag, items: [] }))],
    ...teil,
  }
}

function html(reise: Trip) {
  return renderToStaticMarkup(createElement(TripWorkspaceKosten, { bild: kostenbild(reise) }))
}

test('unvollständige Preise stehen bei Summe und Budget, ohne unqualifiziertes freies Budget', () => {
  const text = html(reiseMit([
    n12Punkt({ id: 'f', kind: 'flight', title: 'Flug', priceAmount: 420.5, priceCurrency: 'CHF' }),
    n12Punkt({ id: 's', kind: 'stay', title: 'Hotel' }),
  ], { budgetAmount: 1500 }))
  assert.match(text, /Erfasste Kosten/)
  assert.match(text, /CHF 420\.50/)
  assert.match(text, /1 Punkt ohne Preis, nicht mitgerechnet/)
  assert.match(text, /Rechnerischer Unterschied zwischen Budget und erfassten Kosten/)
  assert.match(text, /CHF 1\u2019079\.50/)
  assert.match(text, /unter dem Budget/)
  assert.match(text, /nicht enthalten/)
  assert.doesNotMatch(text, /Noch .* frei/)
  assert.doesNotMatch(text, /Geplant ca\./)
})

test('gültige Null, fehlender Preis und ungültiger Preis bleiben verschieden', () => {
  const text = html(reiseMit([
    n12Punkt({ id: 'n', kind: 'activity', title: 'Nulltour', priceAmount: 0, priceCurrency: 'CHF' }),
    n12Punkt({ id: 's', kind: 'stay', title: 'Hotel ohne Preis' }),
    n12Punkt({ id: 'u', kind: 'activity', title: 'Kaputt', priceAmount: 10, priceCurrency: null }),
    n12Punkt({ id: 'm', kind: 'note', title: 'Notiz ohne Preis' }),
  ]))
  assert.match(text, /CHF 0\.00/)
  assert.match(text, /1 Punkt ohne Preis, nicht mitgerechnet/)
  assert.match(text, /1 Preis ist unvollständig oder widersprüchlich gespeichert/)
  assert.doesNotMatch(text, /Notiz ohne Preis/)
  const bild = kostenbild(reiseMit([
    n12Punkt({ id: 'n', kind: 'activity', title: 'Nulltour', priceAmount: 0, priceCurrency: 'CHF' }),
    n12Punkt({ id: 's', kind: 'stay', title: 'Hotel ohne Preis' }),
    n12Punkt({ id: 'u', kind: 'activity', title: 'Kaputt', priceAmount: 10, priceCurrency: null }),
  ]))
  assert.equal(bild.posten[0]?.betrag, 0)
  assert.equal(bild.ohnePreis.length, 1)
  assert.equal(bild.ungueltig, 1)
})

test('leere Reise, fehlende Preise und nur ungültige Angaben bleiben unterscheidbar', () => {
  const leer = html(reiseMit([]))
  const fehlend = html(reiseMit([n12Punkt({ id: 's', kind: 'stay', title: 'Hotel' })]))
  const ungueltig = html(reiseMit([n12Punkt({ id: 'u', kind: 'activity', title: 'Kaputt', priceAmount: 10, priceCurrency: null })]))
  assert.match(leer, /Noch keine erfassten Kosten/)
  assert.match(leer, /data-kosten-lage="leer"/)
  assert.match(fehlend, /Noch keine erfassten Kosten/)
  assert.match(fehlend, /1 Punkt ohne Preis, nicht mitgerechnet/)
  assert.match(fehlend, /data-kosten-lage="fehlend"/)
  assert.match(ungueltig, /Keine gültigen erfassten Kosten/)
  assert.match(ungueltig, /data-kosten-lage="ungueltig"/)
  assert.doesNotMatch(leer, /ohne Preis, nicht mitgerechnet/)
})

test('CHF und EUR bleiben getrennt und verhindern den Budgetvergleich', () => {
  const text = html(reiseMit([
    n12Punkt({ id: 'f', kind: 'flight', title: 'Flug', priceAmount: 188.4, priceCurrency: 'CHF' }),
    n12Punkt({ id: 'h', kind: 'stay', title: 'Hotel', priceAmount: 377.1, priceCurrency: 'EUR' }),
  ], { budgetAmount: 800 }))
  assert.match(text, /CHF 188\.40/)
  assert.match(text, /EUR 377\.10/)
  assert.match(text, /Nicht verglichen/)
  assert.doesNotMatch(text, /Rechnerischer Unterschied/)
  assert.doesNotMatch(text, /Noch .* frei/)
})

test('Aufschlüsselung nennt vorhandene Arten und trifft die Währungssumme', () => {
  const text = html(reiseMit([
    n12Punkt({ id: 'f', kind: 'flight', title: 'Flug', priceAmount: 10.1, priceCurrency: 'CHF' }),
    n12Punkt({ id: 'a', kind: 'activity', title: 'Tour', priceAmount: 0.2, priceCurrency: 'CHF' }),
    n12Punkt({ id: 'e', kind: 'activity', title: 'EUR-Tour', priceAmount: 4.09, priceCurrency: 'EUR' }),
  ]))
  assert.match(text, /Aufschlüsselung nach Art/)
  assert.match(text, /Flug · CHF/)
  assert.match(text, /Aktivität · CHF/)
  assert.match(text, /Aktivität · EUR/)
  assert.match(text, /CHF 10\.30/)
  assert.match(text, /CHF 10\.10/)
  assert.match(text, /CHF 0\.20/)
  assert.match(text, /EUR 4\.09/)
})

test('Kostenkarte schreibt keine Gastdaten und der normale Unterkunftspreisweg bleibt gesperrt', () => {
  const quelle = readFileSync('components/trips/TripWorkspaceKosten.tsx', 'utf8')
  assert.doesNotMatch(quelle, /localStorage|gastreiseSpeichern|gastPlanpunkt|userStayPrice|vorbereiteterPreisvertrag/)
  const editor = readFileSync('components/trips/PlanpunktEditor.tsx', 'utf8')
  assert.match(editor, /preisvertrag\?: Preisvertrag/)
  assert.match(readFileSync('lib/trips/unterkunft-nutzerpreis.test.ts', 'utf8'), /Produkteditor hat keinen Preis-Intake/)
})
