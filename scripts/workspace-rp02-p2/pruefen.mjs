#!/usr/bin/env node
/**
 * RP-02-P2 Prüfskript.
 *
 * Zwei getrennte Läufe:
 * - Dauerhaft (Standard): UI-Integrationskandidat, erlaubte Verbraucher,
 *   keine zweite Tagesliste, RP-01 unverschmolzen. Spätere unabhängige
 *   Produktänderungen werden nicht pauschal abgelehnt.
 * - Historisch (`--historisch`): Exact-Head-Korridor gegen die Basis
 *   960802ba005a1e7b957bbd01e6f50e7bd6970540.
 *
 * Aufruf:
 *   node scripts/workspace-rp02-p2/pruefen.mjs
 *   node scripts/workspace-rp02-p2/pruefen.mjs --historisch
 *   node scripts/workspace-rp02-p2/pruefen.mjs --historisch --root <isolierter-checkout>
 */
import { execFileSync } from 'node:child_process'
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
const BASIS = '960802ba005a1e7b957bbd01e6f50e7bd6970540'
const HISTORISCH = process.argv.includes('--historisch')
const PR_DATEIEN = [
  'components/trips/TripWorkspacePlan.tsx',
  'components/trips/reiseplan/Tagesleiste.tsx',
  'components/trips/reiseplan/etappen.css',
  'lib/trips/rp02-tagesnavigation-1/zustand.ts',
  'lib/trips/rp02-tagesnavigation-1/modell.test.ts',
  'lib/trips/rp02-p2/browser.test.ts',
  'lib/trips/rp02-p2/harness.tsx',
  'lib/trips/rp02-p2/vertrag.test.ts',
  'lib/trips/ux-u1b-route-detail-1/browser.test.ts',
  'lib/trips/ux-u1c-route-design-alignment-1/browser.test.ts',
  'scripts/workspace-rp02-p2/abnahme.mjs',
  'scripts/workspace-rp02-p2/gegenprobe.mjs',
  'scripts/workspace-rp02-p2/geschuetzte-hashes.json',
  'scripts/workspace-rp02-p2/pruefen.mjs',
  'docs/WORKSPACE_RP02_P2_2026-12-27.md',
]
const ERLAUBT = PR_DATEIEN.map((pfad) => new RegExp(`^${pfad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`))
const ERLAUBTE_VERBRAUCHER = new Set([
  'components/trips/TripWorkspacePlan.tsx',
  'components/trips/reiseplan/Tagesleiste.tsx',
])
const PRODUKTIV = ['app', 'components', 'hooks', 'lib', 'types', 'config', 'utils']
const CODE = /\.(?:[cm]?[jt]sx?)$/

const hashes = JSON.parse(readFileSync(join(ROOT, 'scripts/workspace-rp02-p2/geschuetzte-hashes.json'), 'utf8'))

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

const zustand = readFileSync(join(ROOT, 'lib/trips/rp02-tagesnavigation-1/zustand.ts'), 'utf8')
if (!zustand.includes("RP02_TAGESNAVIGATION_ZUSTAND = 'UI_INTEGRATION_CANDIDATE'")) {
  fehler.push('Zustand ist nicht UI_INTEGRATION_CANDIDATE.')
}

const plan = readFileSync(join(ROOT, 'components/trips/TripWorkspacePlan.tsx'), 'utf8')
const leiste = readFileSync(join(ROOT, 'components/trips/reiseplan/Tagesleiste.tsx'), 'utf8')
const rp01 = readFileSync(join(ROOT, 'components/trips/reiseplan/InDeinerReise.tsx'), 'utf8')
if (!plan.includes('tagesvorschauLesen(reise)')) fehler.push('TripWorkspacePlan liest das Tagesmodell nicht.')
if (!plan.includes('<InDeinerReise reise={reise} ohneTag={ohneTag} onItem={onPunktOeffnen} />')) {
  fehler.push('RP-01 «In deiner Reise» fehlt oder wurde verändert eingebunden.')
}
if (!plan.includes('data-rp02-route-tage')) fehler.push('Die Route zeigt keine Tages-Schnellnavigation.')
if (!leiste.includes('tagesvorschauLesen(reise)')) fehler.push('Tagesleiste liest das Tagesmodell nicht.')
if (!leiste.includes("aria-current={aktiv ? 'date' : undefined}")) fehler.push('aria-current fehlt.')
if (!leiste.includes('tagStreifenZiel(')) fehler.push('tagStreifenZiel fehlt.')
if (leiste.includes('fetch(') || leiste.includes('verschiebeAenderung') || leiste.includes('punktAendern')) {
  fehler.push('Tagesleiste enthält eine Schreiboperation.')
}
if (rp01.includes('rp02-tagesnavigation-1') || rp01.includes('Tagesleiste')) {
  fehler.push('RP-01 wurde mit der Tagesvorschau verschmolzen.')
}
if (/\bKI\b/.test(leiste)) fehler.push('Kundennahe Leistentexte enthalten KI.')

const verbraucher = []
for (const start of PRODUKTIV) {
  for (const datei of alleCodedateien(join(ROOT, start))) {
    const rel = relative(ROOT, datei)
    if (rel.startsWith('lib/trips/rp02-tagesnavigation-1/') || rel.startsWith('lib/trips/rp02-p2/')) continue
    const text = readFileSync(datei, 'utf8')
    if (text.includes('rp02-tagesnavigation-1') || /\btagesvorschauLesen\b/.test(text)) verbraucher.push(rel)
  }
}
const unerwartet = verbraucher.filter((pfad) => !ERLAUBTE_VERBRAUCHER.has(pfad))
if (unerwartet.length > 0) fehler.push(`Unerwartete Verbraucher: ${unerwartet.join(', ')}`)
for (const pfad of ERLAUBTE_VERBRAUCHER) {
  if (!verbraucher.includes(pfad)) fehler.push(`Erlaubter Verbraucher fehlt: ${pfad}`)
}

if (HISTORISCH) {
  if (hashes.basis !== BASIS) fehler.push(`Hashbasis ${hashes.basis} weicht von ${BASIS} ab.`)
  for (const [pfad, erwartet] of Object.entries(hashes.dateien)) {
    const aktuell = git(['hash-object', pfad])
    if (aktuell !== erwartet) fehler.push(`Hash geändert: ${pfad} ${aktuell} != ${erwartet}`)
  }
  const geaendert = git(['diff', '--name-only', BASIS]).split('\n').filter(Boolean)
  const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)
  const gesehen = [...new Set([...geaendert, ...untracked])].sort()
  for (const pfad of gesehen) {
    if (!erlaubt(pfad)) fehler.push(`Unerlaubter Pfad gegenüber der Basis: ${pfad}`)
  }
  if (gesehen.length !== PR_DATEIEN.length || PR_DATEIEN.some((pfad) => !gesehen.includes(pfad))) {
    fehler.push(`Historischer Korridor erwartet genau 15 Dateien, gefunden: ${gesehen.join(', ') || 'keine'}`)
  }
}

console.log(`Modus: ${HISTORISCH ? 'historisch' : 'dauerhaft'}`)
console.log(`Basis: ${BASIS}`)
console.log(`HEAD:  ${git(['rev-parse', 'HEAD'])}`)
console.log(`Verbraucher: ${verbraucher.join(', ') || 'keine'}`)

if (fehler.length > 0) {
  for (const eintrag of fehler) console.error(`FEHLER  ${eintrag}`)
  process.exitCode = 1
} else if (HISTORISCH) {
  console.log('RP-02-P2 historische Prüfung bestanden: UI_INTEGRATION_CANDIDATE, Korridor und Hash-Pins.')
} else {
  console.log('RP-02-P2 Dauerprüfung bestanden: UI_INTEGRATION_CANDIDATE, erlaubte Verbraucher, RP-01 getrennt.')
}
