import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import ReiseTitelflaeche from '@/components/trips/ReiseTitelflaeche'
import { kuenftigeReise } from '@/lib/trips/organisieren/browser-werkbank'
import { halteAus, naechteText } from '@/lib/trips/reise-halte'
import { uebersichtAbleiten } from '@/lib/trips/uebersicht'
import type { Trip } from '@/types/trips'

const zeigen = (reise: Trip, props: Partial<Parameters<typeof ReiseTitelflaeche>[0]> = {}) =>
  renderToStaticMarkup(createElement(ReiseTitelflaeche, {
    reise, quelle: 'guest', uebersicht: uebersichtAbleiten(reise), ansicht: 'uebersicht', uebersichtAktiv: true, ...props,
  }))
const orte = (html: string) => [...html.matchAll(/reise-titel-ort">([^<]*)</g)].map((treffer) => treffer[1])
const zusaetze = (html: string) => [...html.matchAll(/reise-titel-zusatz">([^<]*)</g)].map((treffer) => treffer[1])

function reise(teil: Partial<Trip> = {}): Trip {
  const basis = kuenftigeReise()
  const [erste, zweite] = basis.stages
  return {
    ...basis, origin: 'Zürich', days: [],
    stages: [
      { ...erste!, name: 'Tokio', placeId: null, arrivalDate: '2027-04-12', departureDate: '2027-04-16' },
      { ...zweite!, name: 'Kyoto', placeId: null, arrivalDate: null, departureDate: null },
    ],
    ...teil,
  }
}

test('Route: Abreiseort und Ziele, Nächte nur mit gespeicherter An- und Abreise', () => {
  const html = zeigen(reise())
  assert.deepEqual(orte(html), ['Zürich', 'Tokio', 'Kyoto'])
  assert.deepEqual(zusaetze(html), ['Start', '4 Nächte'])
  assert.equal(naechteText({ arrivalDate: '2027-04-12', departureDate: '2027-04-13' }), '1 Nacht')
  assert.equal(naechteText({ arrivalDate: '2027-04-12', departureDate: null }), null)
})

test('Fehlende Angaben werden nicht erfunden', () => {
  const ohneZiel = zeigen(reise({ stages: [], startDate: null, endDate: null }))
  assert.doesNotMatch(ohneZiel, /aria-label="Route"/)
  assert.match(ohneZiel, /Zeitraum noch offen/)
  const einZiel = reise({ origin: null, originPlaceId: null })
  assert.deepEqual(orte(zeigen({ ...einZiel, stages: einZiel.stages.slice(0, 1) })), ['Tokio'])
})

test('Ein zweiter Besuch ist ein eigener Halt ohne doppelt gezählte Nächte', () => {
  const basis = kuenftigeReise()
  const [a, b] = basis.stages
  const tage = basis.days.slice(0, 3).map((tag, i) => ({ ...tag, items: [], stageId: [a!.id, b!.id, a!.id][i]! }))
  const rueckkehr = { ...basis, dayStageAssignmentMode: 'explicit' as const, stages: [a!, b!], days: tage }
  const halte = halteAus(rueckkehr)
  assert.deepEqual(halte.map((halt) => halt.etappe.id), [a!.id, b!.id, a!.id])
  assert.equal(new Set(halte.map((halt) => halt.schluessel)).size, 3)
  const html = zeigen({ ...rueckkehr, stages: [{ ...a!, arrivalDate: '2027-04-12', departureDate: '2027-04-16' }, { ...b!, arrivalDate: null, departureDate: null }] })
  assert.equal(zusaetze(html).some((text) => text!.includes('Nächte')), false)
})

test('Speicherstand und Speicherfehler bleiben in Übersicht und Reiseplan erhalten', () => {
  assert.match(zeigen(reise()), /data-save-truth="device"[\s\S]*Nur auf diesem Gerät gespeichert/)
  assert.match(zeigen(reise(), { quelle: 'account' }), /data-save-truth="account"[\s\S]*Im Konto gespeichert/)
  for (const ansicht of ['uebersicht', 'plan'] as const) {
    const html = zeigen(reise(), { ansicht, kopfzeile: createElement('p', { role: 'alert' }, 'Speichern fehlgeschlagen') })
    assert.match(html, /role="alert">Speichern fehlgeschlagen/)
    assert.doesNotMatch(html, /data-reisekopf-speicher/)
  }
})

test('Reiseoptionen stehen in Übersicht und Plan, Vorbereitung und Einreise zuerst, Fotos nirgends', () => {
  const reiseoptionen = createElement('button', null, 'Reise löschen')
  for (const ansicht of ['uebersicht', 'plan'] as const) {
    const html = zeigen(reise(), { reiseoptionen, ansicht, onAnsicht: () => {} })
    assert.equal(html.match(/data-reiseoptionen=/g)?.length, 1, ansicht)
    const lage = ['data-reiseoptionen-weg="vorbereitung"', 'data-reiseoptionen-weg="einreise"', 'Reise löschen'].map((teil) => html.indexOf(teil))
    assert.ok(lage.every((ort) => ort > 0) && lage[0]! < lage[1]! && lage[1]! < lage[2]!, `${ansicht} ${lage}`)
    assert.match(html, />Reiseoptionen</, 'das Menü hat auch als Symbol einen Namen')
  }
  // Ohne Inhalt kein leeres Menü.
  assert.doesNotMatch(zeigen(reise()), /data-reiseoptionen/)
  assert.doesNotMatch(zeigen(reise()), /<img/)
})
