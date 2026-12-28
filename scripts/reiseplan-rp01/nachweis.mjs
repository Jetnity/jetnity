#!/usr/bin/env node
// Isolierter RP-01-Quellnachweis. Keine Provider, keine Zahlung, CHF 0.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const lesen = (pfad) => readFileSync(pfad, 'utf8')

const css = lesen('components/trips/reiseplan/etappen.css')
const rahmen = lesen('components/trips/reiseplan/PlanRahmen.tsx')
const organisieren = lesen('components/trips/organisieren/Organisieren.tsx')
const plan = lesen('components/trips/TripWorkspacePlan.tsx')
const bestand = lesen('components/trips/reiseplan/InDeinerReise.tsx')
const liste = lesen('components/trips/organisieren/OrganisierenBestand.tsx')

assert.match(css, /\.et-panel \{[^}]*border: 1px solid rgb\(var\(--border\)\)/)
assert.match(css, /\.et-panel \{[^}]*border-radius: 1\.25rem/)
assert.match(css, /\.et-panel \{[^}]*padding: 0/)
assert.match(css, /@container reiseplan \(min-width: 40\.01rem\) \{ \.et-panel \{ padding: \.75rem; \} \}/)
assert.match(css, /\.et-map \{[^}]*border-radius: 1\.25rem/)
assert.match(rahmen, /data-plan-rahmen/)
assert.doesNotMatch(organisieren, /Das hast du schon|OrganisierenBestand|org-bestand-sprung/)
assert.match(organisieren, /data-organisieren-suche=/)
assert.match(plan, /<InDeinerReise /)
assert.match(bestand, /In deiner Reise/)
assert.match(bestand, /organisierenBestand/)
assert.match(bestand, /aria-expanded=\{offen\}/)
assert.match(bestand, /hidden=\{!offen\}/)
assert.doesNotMatch(bestand, /hidden=\{!offen\}[^>]*\bgrid\b/)
assert.match(liste, /LeistungsStatus/)
assert.match(liste, /PreisText/)
assert.doesNotMatch(bestand + organisieren + liste, /\bKI\b/)

console.log(JSON.stringify({
  nachweis: 'reiseplan-rp01',
  rahmen: true,
  organisierenOhneBestand: true,
  planBestand: true,
  wiederverwendung: ['organisierenBestand', 'LeistungsStatus', 'Preis'],
}, null, 2))
