import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import InDeinerReise from '@/components/trips/reiseplan/InDeinerReise'
import { organisierenBestand } from '@/lib/trips/organisieren/bestand'
import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import type { Trip, TripItem } from '@/types/trips'

const GEBUCHT = { bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: '2026-06-01T00:00:00.000Z' } as const

function reiseMit(punkte: TripItem[]): Trip {
  const basis = n12Reise()
  return {
    ...basis,
    ohneTag: [],
    days: basis.days.map((tag, index) => ({ ...tag, items: index === 0 ? punkte : [] })),
  }
}

test('RP-01: Planfläche und Karte teilen Kante und Radius', () => {
  const css = readFileSync('components/trips/reiseplan/etappen.css', 'utf8')
  const rahmen = readFileSync('components/trips/reiseplan/PlanRahmen.tsx', 'utf8')
  assert.match(css, /\.et-panel \{[^}]*border: 1px solid rgb\(var\(--border\)\)/)
  assert.match(css, /\.et-panel \{[^}]*border-radius: 1\.25rem/)
  assert.match(css, /\.et-panel \{[^}]*padding: 0/)
  assert.match(css, /@container reiseplan \(min-width: 40\.01rem\) \{ \.et-panel \{ padding: \.75rem; \} \}/)
  assert.match(css, /\.et-map \{[^}]*border: 1px solid rgb\(var\(--border\)\)/)
  assert.match(css, /\.et-map \{[^}]*border-radius: 1\.25rem/)
  assert.match(rahmen, /className="et-panel"/)
  assert.match(rahmen, /data-plan-rahmen/)
})

test('RP-01: Organisieren zeigt den alten Bestand nicht mehr', () => {
  const organisieren = readFileSync('components/trips/organisieren/Organisieren.tsx', 'utf8')
  assert.doesNotMatch(organisieren, /Das hast du schon|OrganisierenBestand|org-bestand-sprung|Einträge in deiner Reise/)
  assert.match(organisieren, /data-organisieren-suche=/)
})

test('RP-01: In deiner Reise gruppiert Bestand und unterscheidet geplant von gebucht', () => {
  const reise = reiseMit([
    n12Punkt({ id: 'flug', kind: 'flight', title: 'ZRH–BKK', priceAmount: 640, priceCurrency: 'CHF', ...GEBUCHT }),
    n12Punkt({ id: 'hotel', kind: 'stay', title: 'Hotel', priceAmount: 200, priceCurrency: 'CHF' }),
    n12Punkt({ id: 'tour', kind: 'activity', title: 'Tour' }),
    n12Punkt({ id: 'auto', kind: 'rental_car', title: 'Mietwagen' }),
    n12Punkt({ id: 'zug', kind: 'transfer', title: 'Zug' }),
  ])
  const before = structuredClone(reise)
  const html = renderToStaticMarkup(createElement(InDeinerReise, { reise, ohneTag: reise.ohneTag, onItem: () => {} }))
  assert.match(html, /In deiner Reise/)
  assert.match(html, /aria-expanded="false"/)
  assert.match(html, /id="[^"]+-inhalt" hidden/)
  assert.doesNotMatch(readFileSync('components/trips/reiseplan/InDeinerReise.tsx', 'utf8'), /hidden=\{!offen\}[^>]*\bgrid\b/)
  for (const kategorie of ['fluege', 'unterkunft', 'aktivitaeten', 'mietwagen', 'verbindungen'] as const) {
    assert.equal(organisierenBestand(reise, reise.ohneTag, kategorie).length, 1)
    assert.match(html, new RegExp('data-organisieren-bestand="' + kategorie + '"'))
  }
  assert.match(html, /Von dir als gebucht markiert/)
  assert.match(html, /Noch nicht gebucht/)
  assert.match(html, /Geplant/)
  assert.match(html, /data-preis/)
  assert.doesNotMatch(html, /Das hast du schon|KI/)
  assert.deepEqual(reise, before)
})
