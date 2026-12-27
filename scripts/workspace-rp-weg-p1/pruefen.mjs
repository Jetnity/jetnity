#!/usr/bin/env node
/**
 * RP-WEG-P1 Prüfskript.
 *
 * Zwei getrennte Läufe:
 * - Dauerhaft (Standard): Isolation, erlaubte Importe, Modellvertrag, PREPARED_DISABLED.
 *   Spätere unabhängige Produktänderungen werden nicht pauschal abgelehnt.
 * - Historisch (`--historisch`): Exact-Head-Korridor mit genau acht P1-Dateien
 *   und Hash-Pins gegen die festgehaltene Basis.
 *
 * Aufruf:
 *   node scripts/workspace-rp-weg-p1/pruefen.mjs
 *   node scripts/workspace-rp-weg-p1/pruefen.mjs --historisch
 *   node scripts/workspace-rp-weg-p1/pruefen.mjs --root <isolierter-checkout>
 *   node scripts/workspace-rp-weg-p1/pruefen.mjs --historisch --root <isolierter-checkout>
 *
 * `--root` ändert nur den geprüften Checkout. Die historische Strenge bleibt gleich.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

function argWert(name) {
  const stelle = process.argv.indexOf(name)
  if (stelle < 0) return null
  const wert = process.argv[stelle + 1]
  return wert && !wert.startsWith('--') ? wert : null
}

const ROOT = resolve(argWert('--root') ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'))
const BASIS = '03a3e2041fad0e10acfab0e9f4fcb818c382394d'
const HISTORISCH = process.argv.includes('--historisch')
const ERLAUBT = [
  'lib/trips/rp-weg-1/modell.ts',
  'lib/trips/rp-weg-1/modell.test.ts',
  'lib/trips/rp-weg-1/fixture.ts',
  'lib/trips/rp-weg-1/zustand.ts',
  'scripts/workspace-rp-weg-p1/pruefen.mjs',
  'scripts/workspace-rp-weg-p1/geschuetzte-hashes.json',
  'scripts/workspace-rp-weg-p1/nachweis.json',
  'docs/WORKSPACE_RP_WEG_P1_2026-12-27.md',
]
const P1_CODE = [
  'lib/trips/rp-weg-1/modell.ts',
  'lib/trips/rp-weg-1/modell.test.ts',
  'lib/trips/rp-weg-1/fixture.ts',
  'lib/trips/rp-weg-1/zustand.ts',
  'scripts/workspace-rp-weg-p1/pruefen.mjs',
]
const PRODUKTIV = [
  'app',
  'components',
  'hooks',
  'lib',
  'types',
  'config',
  'utils',
  'styles',
  'apps',
  'widgets',
  'supabase',
]
const CODE = /\.(?:[cm]?[jt]sx?)$/
const IMPORT_ERLAUBT = {
  'lib/trips/rp-weg-1/modell.ts': [
    '@/lib/route/ableitung',
    '@/lib/trips/etappen-tagesagenda',
    '@/lib/trips/n12-chronology-1/laeufe',
    '@/lib/trips/reiseplan',
    '@/lib/trips/trip-timeline-core-1',
    '@/types/trips',
    '@/lib/trips/rp-weg-1/zustand',
  ],
  'lib/trips/rp-weg-1/modell.test.ts': [
    'node:assert/strict',
    'node:child_process',
    'node:fs',
    'node:os',
    'node:path',
    'node:test',
    '@/lib/trips/etappen-tagesagenda',
    '@/lib/trips/n12-chronology-1/laeufe',
    '@/lib/trips/reiseplan',
    '@/lib/trips/rp-weg-1/modell',
    '@/lib/trips/rp-weg-1/fixture',
    '@/lib/trips/rp-weg-1/zustand',
    '@/types/trips',
  ],
  'lib/trips/rp-weg-1/fixture.ts': ['@/types/trips'],
  'lib/trips/rp-weg-1/zustand.ts': [],
  'scripts/workspace-rp-weg-p1/pruefen.mjs': [
    'node:child_process',
    'node:crypto',
    'node:fs',
    'node:path',
    'node:url',
  ],
}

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

function rootCodedateien() {
  return readdirSync(ROOT, { withFileTypes: true })
    .filter((eintrag) => eintrag.isFile() && CODE.test(eintrag.name))
    .map((eintrag) => join(ROOT, eintrag.name))
}

function erlaubt(pfad) {
  return ERLAUBT.includes(pfad)
}

function importeAus(text) {
  return [...text.matchAll(/\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((treffer) => treffer[1])
}

const fehler = []
let bestehende = []
let neuePfade = []
let verbraucher = []

if (HISTORISCH) {
  if (hashes.basis !== BASIS) fehler.push(`Hashbasis ${hashes.basis} weicht von ${BASIS} ab.`)

  for (const [pfad, erwartet] of Object.entries(hashes.dateien)) {
    const blob = git(['hash-object', pfad])
    const digest = sha256(pfad)
    if (blob !== erwartet.blob) fehler.push(`Blob geändert: ${pfad} ${blob} != ${erwartet.blob}`)
    if (digest !== erwartet.sha256) fehler.push(`SHA-256 geändert: ${pfad} ${digest} != ${erwartet.sha256}`)
  }

  const geaendert = git(['diff', '--name-only', BASIS]).split('\n').filter(Boolean)
  const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)
  neuePfade = [...new Set([...geaendert, ...untracked])]
  for (const pfad of neuePfade) {
    if (!erlaubt(pfad)) fehler.push(`Unerlaubter Pfad gegenüber der Basis: ${pfad}`)
  }
  bestehende = geaendert.filter((pfad) => {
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
}

const fehlend = ERLAUBT.filter((pfad) => {
  try {
    return !statSync(join(ROOT, pfad)).isFile()
  } catch {
    return true
  }
})
if (fehlend.length > 0) fehler.push(`P1-Dateien fehlen: ${fehlend.join(', ')}`)

const scanDateien = [
  ...rootCodedateien(),
  ...PRODUKTIV.flatMap((start) => alleCodedateien(join(ROOT, start))),
]
for (const datei of scanDateien) {
  const rel = relative(ROOT, datei)
  if (ERLAUBT.includes(rel)) continue
  const text = readFileSync(datei, 'utf8')
  if (text.includes('rp-weg-1') || /\bwegKandidatenLesen\b/.test(text)) {
    verbraucher.push(rel)
  }
}
if (verbraucher.length > 0) fehler.push(`Produktive Verbraucher: ${verbraucher.join(', ')}`)

const unerlaubteImporte = []
for (const rel of P1_CODE) {
  const erlaubtFuerDatei = IMPORT_ERLAUBT[rel]
  if (!erlaubtFuerDatei) {
    unerlaubteImporte.push(`${rel} hat keine Import-Erlaubnisliste`)
    continue
  }
  const text = readFileSync(join(ROOT, rel), 'utf8')
  for (const ziel of importeAus(text)) {
    if (!erlaubtFuerDatei.includes(ziel)) {
      unerlaubteImporte.push(`${rel} importiert ${ziel}`)
    }
  }
}
if (unerlaubteImporte.length > 0) fehler.push(`Importe ausserhalb der Erlaubnisliste: ${unerlaubteImporte.join(', ')}`)

const zustand = readFileSync(join(ROOT, 'lib/trips/rp-weg-1/zustand.ts'), 'utf8')
if (!zustand.includes("RP_WEG_1_ZUSTAND = 'PREPARED_DISABLED'")) {
  fehler.push('Zustand ist nicht PREPARED_DISABLED.')
}

const modell = readFileSync(join(ROOT, 'lib/trips/rp-weg-1/modell.ts'), 'utf8')
for (const name of ['etappenAgenda', 'chronologischeLaeufe', 'planStrecken', 'routeFactsFuerPunkt']) {
  if (!modell.includes(name)) fehler.push(`Modell liest ${name} nicht.`)
}
if (/google\.com\/maps|geocod|routes\.googleapis|ROUTES_WEG/i.test(modell)) {
  fehler.push('Modell enthält Routing- oder Geocoding-Bezug.')
}
if (/zeitstand === 'gesichert'|return 'gesichert'/.test(modell)) {
  fehler.push('Modell vergibt eine positive zeitliche Freigabe.')
}

console.log(`Modus: ${HISTORISCH ? 'historisch' : 'dauerhaft'}`)
console.log(`Basis: ${BASIS}`)
console.log(`HEAD:  ${git(['rev-parse', 'HEAD'])}`)
console.log(`Geschützte Hashes: ${HISTORISCH ? Object.keys(hashes.dateien).length : 'nur historisch'}`)
console.log(`Erlaubte P1-Dateien: ${ERLAUBT.length}`)
console.log(`Gescannte Produktivwurzeln: ${PRODUKTIV.join(', ')}`)
console.log(`Produktive Verbraucher: ${verbraucher.length}`)
console.log(`Geänderte Bestandsdateien: ${HISTORISCH ? bestehende.length : 'nur historisch'}`)
console.log(`Positive Import-Erlaubnis: ${P1_CODE.length} Dateien`)
if (HISTORISCH) {
  console.log(`Neue Pfade: ${neuePfade.filter(erlaubt).join(', ') || 'keine'}`)
}

if (fehler.length > 0) {
  for (const eintrag of fehler) console.error(`FEHLER  ${eintrag}`)
  process.exitCode = 1
} else if (HISTORISCH) {
  console.log('RP-WEG-P1 historische Prüfung bestanden: PREPARED_DISABLED, keine Bestandsänderung, keine produktiven Verbraucher.')
} else {
  console.log('RP-WEG-P1 Dauerprüfung bestanden: PREPARED_DISABLED, erlaubte Importe, keine produktiven Verbraucher.')
}
