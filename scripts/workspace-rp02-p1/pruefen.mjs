#!/usr/bin/env node
/**
 * RP-02-P1 Prüfskript.
 *
 * Weist nach:
 * - kein produktiver Verbraucher importiert lib/trips/rp02-tagesnavigation-1
 * - geschützte Bestandsdateien behalten ihre Blob-Hashes
 * - gegenüber der Basis sind nur die drei erlaubten neuen Pfade hinzugekommen
 *
 * Aufruf: node scripts/workspace-rp02-p1/pruefen.mjs
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const BASIS = '5b212d7024a0ef0bb5f33de6af9d23daa61d62ca'
const EIGENES_MODUL = 'lib/trips/rp02-tagesnavigation-1/'
const ERLAUBT = [
  /^lib\/trips\/rp02-tagesnavigation-1\//,
  /^scripts\/workspace-rp02-p1\//,
  /^docs\/WORKSPACE_RP02_P1_2026-12-27\.md$/,
]
const PRODUKTIV = ['app', 'components', 'hooks', 'lib', 'types', 'config', 'utils']
const CODE = /\.(?:[cm]?[jt]sx?)$/

const hashes = JSON.parse(readFileSync(join(ROOT, 'scripts/workspace-rp02-p1/geschuetzte-hashes.json'), 'utf8'))

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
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

const verbraucher = []
for (const start of PRODUKTIV) {
  for (const datei of alleCodedateien(join(ROOT, start))) {
    const rel = relative(ROOT, datei)
    if (rel.startsWith(EIGENES_MODUL)) continue
    const text = readFileSync(datei, 'utf8')
    if (text.includes('rp02-tagesnavigation-1') || /\btagesvorschauLesen\b/.test(text)) {
      verbraucher.push(rel)
    }
  }
}
if (verbraucher.length > 0) {
  fehler.push(`Produktive Verbraucher: ${verbraucher.join(', ')}`)
}

const zustand = readFileSync(join(ROOT, 'lib/trips/rp02-tagesnavigation-1/zustand.ts'), 'utf8')
if (!zustand.includes("RP02_TAGESNAVIGATION_ZUSTAND = 'PREPARED_DISABLED'")) {
  fehler.push('Zustand ist nicht PREPARED_DISABLED.')
}

console.log(`Basis: ${BASIS}`)
console.log(`HEAD:  ${git(['rev-parse', 'HEAD'])}`)
console.log(`Geschützte Hashes: ${Object.keys(hashes.dateien).length}`)
console.log(`Produktive Verbraucher: ${verbraucher.length}`)
console.log(`Geänderte Bestandsdateien: ${bestehende.length}`)

if (fehler.length > 0) {
  for (const eintrag of fehler) console.error(`FEHLER  ${eintrag}`)
  process.exitCode = 1
} else {
  console.log('RP-02-P1 Prüfung bestanden: PREPARED_DISABLED, keine Bestandsänderung, keine produktiven Verbraucher.')
}
