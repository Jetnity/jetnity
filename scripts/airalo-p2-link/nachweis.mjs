#!/usr/bin/env node
// Lokaler AIRALO-P2-Nachweis. Kein echter Feedabruf.

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const BASIS = '547e5bcccf0eeef9b2f36496e43e1ac8d03a73ce'
const ERLAUBT = [
  /^components\/trips\/organisieren\/Organisieren\.tsx$/,
  /^components\/trips\/organisieren\/esim-link\//,
  /^lib\/trips\/airalo-p2-link\//,
  /^lib\/providers\/airalo-link\//,
  /^scripts\/airalo-p2-link\//,
  /^app\/airalo-feed-preview\//,
  /^docs\/WORKSPACE_AIRALO_P2_LINK_2026-12-29\.md$/,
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
if (!organisieren.includes('<AiraloP2Einbindung />') || !organisieren.includes('<AiraloP1Einbindung />')) {
  console.error('Einbindungspunkt fehlt')
  process.exit(1)
}

const out = process.argv[2] || '/opt/cursor/artifacts/airalo-p2-link'
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'korridor.json'), JSON.stringify({
  basis: BASIS,
  dateien: diff,
  sha256: Object.fromEntries(diff.map((pfad) => [pfad, createHash('sha256').update(readFileSync(pfad)).digest('hex')])),
}, null, 2))
console.log(JSON.stringify({ ok: true, dateien: diff.length, out }, null, 2))
