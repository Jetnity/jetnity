#!/usr/bin/env node
/**
 * RP-WEG-D0 Prüfskript.
 *
 * Weist nach:
 * - geschützte Bestandsdateien behalten ihre Blob-Hashes
 * - gegenüber der Basis sind nur die erlaubten neuen Pfade hinzugekommen
 * - 0 bestehende Dateien geändert
 *
 * Aufruf: node scripts/workspace-rp-weg-d0/pruefen.mjs
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const BASIS = '53d85c310e9aa9962a3f952c152534ecbf196100'
const ERLAUBT = [
  /^scripts\/workspace-rp-weg-d0\//,
  /^docs\/WORKSPACE_RP_WEG_D0_2026-12-27\.md$/,
]

const hashes = JSON.parse(readFileSync(join(ROOT, 'scripts/workspace-rp-weg-d0/geschuetzte-hashes.json'), 'utf8'))

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

function erlaubt(pfad) {
  return ERLAUBT.some((muster) => muster.test(pfad))
}

const fehler = []

if (hashes.basis !== BASIS) fehler.push(`Hashbasis ${hashes.basis} weicht von ${BASIS} ab.`)

for (const [pfad, erwartet] of Object.entries(hashes.dateien)) {
  const aktuell = git(['hash-object', pfad])
  if (aktuell !== erwartet) fehler.push(`Hash geändert: ${pfad} ${aktuell} != ${erwartet}`)
}

const geaendert = git(['diff', '--name-only', BASIS]).split('\n').filter(Boolean)
const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)
for (const pfad of [...geaendert, ...untracked]) {
  if (!erlaubt(pfad)) fehler.push(`Unerlaubter Pfad gegenüber der Basis: ${pfad}`)
}

const bestehende = geaendert.filter((pfad) => {
  try {
    execFileSync('git', ['cat-file', '-e', `${BASIS}:${pfad}`], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return true
  } catch {
    return false
  }
})
if (bestehende.length > 0) {
  fehler.push(`Bestehende Dateien geändert: ${bestehende.join(', ')}`)
}

console.log(`Basis: ${BASIS}`)
console.log(`HEAD:  ${git(['rev-parse', 'HEAD'])}`)
console.log(`Geschützte Hashes: ${Object.keys(hashes.dateien).length}`)
console.log(`Geänderte Bestandsdateien: ${bestehende.length}`)
console.log(`Neue Pfade: ${[...new Set([...geaendert, ...untracked])].filter(erlaubt).join(', ') || 'keine'}`)

if (fehler.length > 0) {
  for (const eintrag of fehler) console.error(`FEHLER  ${eintrag}`)
  process.exitCode = 1
} else {
  console.log('RP-WEG-D0 Prüfung bestanden: 0 Bestandsdateien geändert, Schreibkorridor eingehalten.')
}
