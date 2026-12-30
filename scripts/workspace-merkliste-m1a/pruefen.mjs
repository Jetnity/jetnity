#!/usr/bin/env node
/**
 * MERKLISTE-M1A Prüfskript.
 *
 * Zwei getrennte Läufe:
 * - Dauerhaft (Standard): Isolation, erlaubte Importe, Vertragsregeln, PREPARED_DISABLED.
 *   Spätere unabhängige Produktänderungen werden nicht pauschal abgelehnt.
 * - Historisch (`--historisch`): Exact-Head-Korridor gegen die festgehaltene Basis.
 *
 * Aufruf:
 *   node scripts/workspace-merkliste-m1a/pruefen.mjs
 *   node scripts/workspace-merkliste-m1a/pruefen.mjs --historisch
 *   node scripts/workspace-merkliste-m1a/pruefen.mjs --root <isolierter-checkout>
 *   node scripts/workspace-merkliste-m1a/pruefen.mjs --historisch --root <isolierter-checkout>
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
const BASIS = '5fcda9250def68e5a564f7a0d7e50504d60576ec'
const HISTORISCH = process.argv.includes('--historisch')
const ERLAUBT = [
  'lib/saved-offers/merkliste-m1-1/vertrag.ts',
  'lib/saved-offers/merkliste-m1-1/vertrag.test.ts',
  'lib/saved-offers/merkliste-m1-1/fixture.ts',
  'lib/saved-offers/merkliste-m1-1/zustand.ts',
  'scripts/workspace-merkliste-m1a/pruefen.mjs',
  'scripts/workspace-merkliste-m1a/geschuetzte-hashes.json',
  'scripts/workspace-merkliste-m1a/nachweis.json',
  'docs/WORKSPACE_MERKLISTE_M1A_2026-12-27.md',
]
const M1A_CODE = [
  'lib/saved-offers/merkliste-m1-1/vertrag.ts',
  'lib/saved-offers/merkliste-m1-1/vertrag.test.ts',
  'lib/saved-offers/merkliste-m1-1/fixture.ts',
  'lib/saved-offers/merkliste-m1-1/zustand.ts',
  'scripts/workspace-merkliste-m1a/pruefen.mjs',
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
  'lib/saved-offers/merkliste-m1-1/vertrag.ts': [
    'node:crypto',
    '@/lib/saved-offers/contract',
    '@/lib/saved-offers/merkliste-m1-1/zustand',
    '@/lib/saved-offers/reference',
    '@/lib/providers/twelve-go/timetable/schema',
    '@/lib/providers/omio/katalog',
    '@/lib/flights/domain',
  ],
  'lib/saved-offers/merkliste-m1-1/vertrag.test.ts': [
    'node:assert/strict',
    'node:child_process',
    'node:fs',
    'node:os',
    'node:path',
    'node:test',
    '@/lib/saved-offers/merkliste-m1-1/fixture',
    '@/lib/saved-offers/merkliste-m1-1/vertrag',
    '@/lib/saved-offers/merkliste-m1-1/zustand',
    '@/lib/saved-offers/reference',
  ],
  'lib/saved-offers/merkliste-m1-1/fixture.ts': [],
  'lib/saved-offers/merkliste-m1-1/zustand.ts': [],
  'scripts/workspace-merkliste-m1a/pruefen.mjs': [
    'node:child_process',
    'node:crypto',
    'node:fs',
    'node:path',
    'node:url',
  ],
}

const hashes = JSON.parse(readFileSync(join(ROOT, 'scripts/workspace-merkliste-m1a/geschuetzte-hashes.json'), 'utf8'))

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
if (fehlend.length > 0) fehler.push(`M1A-Dateien fehlen: ${fehlend.join(', ')}`)

const scanDateien = [
  ...rootCodedateien(),
  ...PRODUKTIV.flatMap((start) => alleCodedateien(join(ROOT, start))),
]
for (const datei of scanDateien) {
  const rel = relative(ROOT, datei)
  if (rel.startsWith('lib/saved-offers/merkliste-m1-1/') || rel.startsWith('scripts/workspace-merkliste-m1a/')) continue
  const text = readFileSync(datei, 'utf8')
  if (text.includes('merkliste-m1-1') || /\bmerkEintragPruefen\b/.test(text) || /\bmerkenVorbereiten\b/.test(text)) {
    verbraucher.push(rel)
  }
}
if (verbraucher.length > 0) fehler.push(`Produktive Verbraucher: ${verbraucher.join(', ')}`)

const unerlaubteImporte = []
for (const rel of M1A_CODE) {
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

const zustand = readFileSync(join(ROOT, 'lib/saved-offers/merkliste-m1-1/zustand.ts'), 'utf8')
if (!zustand.includes("MERKLISTE_M1A_ZUSTAND = 'PREPARED_DISABLED'")) {
  fehler.push('Zustand ist nicht PREPARED_DISABLED.')
}

const vertrag = readFileSync(join(ROOT, 'lib/saved-offers/merkliste-m1-1/vertrag.ts'), 'utf8')
for (const name of ['konkretes_angebot', 'unterkunftssuche', 'flugsuche', 'verbindungshinweis', 'twelve_go']) {
  if (!vertrag.includes(name)) fehler.push(`Vertrag nennt ${name} nicht.`)
}
if (vertrag.includes('@/lib/saved-offers/actions')) {
  fehler.push('Vertrag koppelt den bestehenden saved_offers-Schreibweg.')
}
if (!vertrag.includes('@/lib/saved-offers/reference')) {
  fehler.push('Vertrag verwendet die kanonische Angebotsreferenz nicht.')
}
if (!vertrag.includes('offerReference(')) {
  fehler.push('Vertrag ruft offerReference nicht auf.')
}
if (!vertrag.includes('timetableAnfrageSchema')) {
  fehler.push('Vertrag verwendet den geprüften 12Go-Ortszuordnungsvertrag nicht.')
}
if (!vertrag.includes('merkenVorbereiten(eingabe, kontext)')) {
  fehler.push('Listenaufnahme ist nicht an den ausdrücklichen Merkentscheid gebunden.')
}
if (!vertrag.includes("roh.suchweg !== 'travelpayouts'") || /BookingFlugsuche|suchweg: 'booking'/.test(vertrag)) {
  fehler.push('Der Flugsuchvertrag muss auf Travelpayouts beschränkt bleiben.')
}
if (!vertrag.includes('omioRegister')) {
  fehler.push('Vertrag bindet Omio-Orte nicht an den getrennten Katalog-Referenzkontext.')
}
if (vertrag.includes('omioKatalogOrt(roh.katalogOrte')) {
  fehler.push('Vertrag liest den Omio-Katalog aus dem Merkeintrag.')
}
if (/supabase|saved_offers/.test(vertrag) && /insert|upsert|from\('saved_offers'\)/.test(vertrag)) {
  fehler.push('Vertrag enthält eine Kontoschreibfunktion.')
}
if (/booking_status:\s*'confirmed'|buchungBestaetigt:\s*true|reservierung:\s*true/.test(vertrag)) {
  fehler.push('Vertrag bestätigt eine Buchung oder Reservierung.')
}

console.log(`Modus: ${HISTORISCH ? 'historisch' : 'dauerhaft'}`)
console.log(`Basis: ${BASIS}`)
console.log(`HEAD:  ${git(['rev-parse', 'HEAD'])}`)
console.log(`Geschützte Hashes: ${HISTORISCH ? Object.keys(hashes.dateien).length : 'nur historisch'}`)
console.log(`Erlaubte M1A-Dateien: ${ERLAUBT.length}`)
console.log(`Gescannte Produktivwurzeln: ${PRODUKTIV.join(', ')}`)
console.log(`Produktive Verbraucher: ${verbraucher.length}`)
console.log(`Geänderte Bestandsdateien: ${HISTORISCH ? bestehende.length : 'nur historisch'}`)
console.log(`Positive Import-Erlaubnis: ${M1A_CODE.length} Dateien`)
if (HISTORISCH) {
  console.log(`Neue Pfade: ${neuePfade.filter(erlaubt).join(', ') || 'keine'}`)
}

if (fehler.length > 0) {
  for (const eintrag of fehler) console.error(`FEHLER  ${eintrag}`)
  process.exitCode = 1
} else if (HISTORISCH) {
  console.log('MERKLISTE-M1A historische Prüfung bestanden: PREPARED_DISABLED, keine Bestandsänderung, keine produktiven Verbraucher.')
} else {
  console.log('MERKLISTE-M1A Dauerprüfung bestanden: PREPARED_DISABLED, erlaubte Importe, keine produktiven Verbraucher.')
}
