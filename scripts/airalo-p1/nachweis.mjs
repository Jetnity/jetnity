#!/usr/bin/env node
// Lokaler AIRALO-P1-Nachweis. Kein Netz zu Airalo oder Travelpayouts.

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const BASIS = 'b57665063c86276e96be688cab128971c78c5417'
const ERLAUBT = [
  /^components\/trips\/organisieren\/Organisieren\.tsx$/,
  /^components\/trips\/organisieren\/esim\//,
  /^lib\/providers\/airalo\//,
  /^lib\/trips\/airalo-p1\//,
  /^scripts\/airalo-p1\//,
  /^docs\/WORKSPACE_AIRALO_P1_2026-12-29\.md$/,
]

const diff = execFileSync('git', ['diff', '--name-only', BASIS, 'HEAD'], { encoding: 'utf8' })
  .split('\n')
  .map((zeile) => zeile.trim())
  .filter(Boolean)

const fremd = diff.filter((pfad) => !ERLAUBT.some((muster) => muster.test(pfad)))
if (fremd.length) {
  console.error('Schreibkorridor verletzt:', fremd.join(', '))
  process.exit(1)
}

const organisieren = readFileSync('components/trips/organisieren/Organisieren.tsx', 'utf8')
if (!organisieren.includes('<AiraloP1Einbindung />')) {
  console.error('Einbindungspunkt fehlt')
  process.exit(1)
}

const out = process.argv[2] || '/opt/cursor/artifacts/airalo-p1'
mkdirSync(out, { recursive: true })
const bericht = {
  basis: BASIS,
  dateien: diff,
  sha256: Object.fromEntries(diff.map((pfad) => [pfad, createHash('sha256').update(readFileSync(pfad)).digest('hex')])),
}
writeFileSync(join(out, 'korridor.json'), JSON.stringify(bericht, null, 2))
console.log(JSON.stringify({ ok: true, dateien: diff.length, out }, null, 2))
