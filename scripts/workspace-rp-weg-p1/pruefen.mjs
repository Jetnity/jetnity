#!/usr/bin/env node
/**
 * RP-WEG-P1 Prüfskript.
 *
 * Weist nach:
 * - Zustand PREPARED_DISABLED
 * - kein produktiver Verbraucher importiert lib/trips/rp-weg-1
 * - geschützte Bestandsdateien behalten Blob- und SHA-256-Hashes
 * - gegenüber der Basis sind nur die erlaubten neuen Pfade hinzugekommen
 * - 0 bestehende Dateien geändert
 * - keine Imports aus #1412, #1407 oder #1411
 *
 * Aufruf: node scripts/workspace-rp-weg-p1/pruefen.mjs
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const BASIS = '53d85c310e9aa9962a3f952c152534ecbf196100'
const EIGENES_MODUL = 'lib/trips/rp-weg-1/'
const ERLAUBT = [
  /^lib\/trips\/rp-weg-1\//,
  /^scripts\/workspace-rp-weg-p1\//,
  /^docs\/WORKSPACE_RP_WEG_P1_2026-12-27\.md$/,
]
const PRODUKTIV = ['app', 'components', 'hooks', 'lib', 'types', 'config', 'utils']
const CODE = /\.(?:[cm]?[jt]sx?)$/
const VERBOTENE_IMPORTE = [
  'workspace-rp-weg-d0',
  'rp02-tagesnavigation-1',
  'workspace-rp02-p1',
  'workspace-a-d-integration-1',
]

const hashes = JSON.parse(readFileSync(join(ROOT, 'scripts/workspace-rp-weg-p1/geschuetzte-hashes.json'), 'utf8'))

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

function sha256(pfad) {
  return createHash('sha256').update(readFileSync(join(ROOT, pfad))).digest('hex')
}

function alleCodedateien(dir, acc = []) {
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

function erlaubt(pfad) {
  return ERLAUBT.some((muster) => muster.test(pfad))
}

const fehler = []

if (hashes.basis !== BASIS) fehler.push(`Hashbasis ${hashes.basis} weicht von ${BASIS} ab.`)

for (const [pfad, erwartet] of Object.entries(hashes.dateien)) {
  const blob = git(['hash-object', pfad])
  const digest = sha256(pfad)
  if (blob !== erwartet.blob) fehler.push(`Blob geändert: ${pfad} ${blob} != ${erwartet.blob}`)
  if (digest !== erwartet.sha256) fehler.push(`SHA-256 geändert: ${pfad} ${digest} != ${erwartet.sha256}`)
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

const verbraucher = []
const verbotene = []
for (const start of PRODUKTIV) {
  for (const datei of alleCodedateien(join(ROOT, start))) {
    const rel = relative(ROOT, datei)
    const text = readFileSync(datei, 'utf8')
    if (!rel.startsWith(EIGENES_MODUL) && (text.includes('rp-weg-1') || /\bwegKandidatenLesen\b/.test(text))) {
      verbraucher.push(rel)
    }
    if (rel.startsWith(EIGENES_MODUL) || rel.startsWith('scripts/workspace-rp-weg-p1/')) {
      for (const verboten of VERBOTENE_IMPORTE) {
        if (text.includes(verboten)) verbotene.push(`${rel} -> ${verboten}`)
      }
    }
  }
}
if (verbraucher.length > 0) fehler.push(`Produktive Verbraucher: ${verbraucher.join(', ')}`)
if (verbotene.length > 0) fehler.push(`Verbotene Imports: ${verbotene.join(', ')}`)

const zustand = readFileSync(join(ROOT, 'lib/trips/rp-weg-1/zustand.ts'), 'utf8')
if (!zustand.includes("RP_WEG_1_ZUSTAND = 'PREPARED_DISABLED'")) {
  fehler.push('Zustand ist nicht PREPARED_DISABLED.')
}

const modell = readFileSync(join(ROOT, 'lib/trips/rp-weg-1/modell.ts'), 'utf8')
for (const name of ['etappenAgenda', 'chronologischeLaeufe', 'planStrecken']) {
  if (!modell.includes(name)) fehler.push(`Modell liest ${name} nicht.`)
}
if (/google\.com\/maps|geocod|routes\.googleapis|ROUTES_WEG/i.test(modell)) {
  fehler.push('Modell enthält Routing- oder Geocoding-Bezug.')
}

console.log(`Basis: ${BASIS}`)
console.log(`HEAD:  ${git(['rev-parse', 'HEAD'])}`)
console.log(`Geschützte Hashes: ${Object.keys(hashes.dateien).length}`)
console.log(`Produktive Verbraucher: ${verbraucher.length}`)
console.log(`Geänderte Bestandsdateien: ${bestehende.length}`)
console.log(`Neue Pfade: ${[...new Set([...geaendert, ...untracked])].filter(erlaubt).join(', ') || 'keine'}`)

if (fehler.length > 0) {
  for (const eintrag of fehler) console.error(`FEHLER  ${eintrag}`)
  process.exitCode = 1
} else {
  console.log('RP-WEG-P1 Prüfung bestanden: PREPARED_DISABLED, keine Bestandsänderung, keine produktiven Verbraucher.')
}
