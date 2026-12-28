#!/usr/bin/env node
/**
 * Offline-Prüfung Abschnittsunterlagen Storage A0.
 * Keine Datenbank, kein Bucket, kein Provider, CHF 0.
 */
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, relative } from 'node:path'
import { kostenmodell } from './kostenmodell.mjs'
import {
  A0_AUSGANGSBASIS_SHA,
  BASIS_SHA,
  ERLAUBTE_NEUE_PFADE,
  GESCHUETZTE_DATEIEN,
  PR_1370_MERGE,
  SYNC_AUSGANGS_HEAD,
  sha256Datei,
  vertragKonsistenzPruefen,
} from './vertrag.mjs'

const wurzel = process.cwd()
const paket = join(wurzel, 'scripts/abschnittsunterlagen-storage-a0')
const evidence = join(paket, 'evidence')
const artefakt = '/opt/cursor/artifacts/abschnittsunterlagen-storage-a0'

function git(args) {
  return spawnSync('git', args, { cwd: wurzel, encoding: 'utf8' })
}

function corridorPruefen() {
  const diff = git(['diff', '--name-only', BASIS_SHA])
  const untracked = git(['ls-files', '--others', '--exclude-standard'])
  if (diff.status !== 0 || untracked.status !== 0) {
    throw new Error('Git-Korridor konnte nicht gelesen werden.')
  }
  const dateien = [...diff.stdout.split('\n'), ...untracked.stdout.split('\n')].map((zeile) => zeile.trim()).filter(Boolean)
  const fremd = dateien.filter((datei) => !ERLAUBTE_NEUE_PFADE.some((erlaubt) => datei === erlaubt || datei.startsWith(erlaubt)))
  if (fremd.length) {
    throw new Error(`Schreibkorridor verletzt: ${fremd.join(', ')}`)
  }
  return dateien.sort()
}

function hashesSchreiben() {
  const geschuetzt = Object.fromEntries(GESCHUETZTE_DATEIEN.map((datei) => [datei, sha256Datei(wurzel, datei)]))
  writeFileSync(join(evidence, 'geschuetzte-hashes.json'), `${JSON.stringify(geschuetzt, null, 2)}\n`)
  return geschuetzt
}

function paketDateien() {
  const sammeln = (dir, acc = []) => {
    for (const eintrag of readdirSync(dir, { withFileTypes: true })) {
      const voll = join(dir, eintrag.name)
      if (eintrag.isDirectory()) sammeln(voll, acc)
      else acc.push(relative(wurzel, voll))
    }
    return acc
  }
  return [
    'docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_STORAGE_A0_2026-12-26.md',
    ...sammeln(paket),
  ].filter((datei) => datei !== 'scripts/abschnittsunterlagen-storage-a0/evidence/SHA256SUMS').sort()
}

function sha256sumsSchreiben() {
  const zeilen = paketDateien().map((datei) => `${sha256Datei(wurzel, datei)}  ${datei}`)
  writeFileSync(join(evidence, 'SHA256SUMS'), `# SHA-256 der A0-Unterlagen, ohne diese Summendatei selbst.\n${zeilen.join('\n')}\n`)
}

mkdirSync(evidence, { recursive: true })

const kopf = git(['rev-parse', 'HEAD'])
const basis = git(['rev-parse', BASIS_SHA])
if (kopf.status !== 0 || basis.status !== 0) {
  throw new Error('Basis-SHA konnte nicht gelesen werden.')
}

corridorPruefen()
const vertrag = vertragKonsistenzPruefen(wurzel)
const geschuetzt = hashesSchreiben()
writeFileSync(join(evidence, 'vertrag-konsistenz.json'), `${JSON.stringify({
  basisSha: BASIS_SHA,
  a0AusgangsbasisSha: A0_AUSGANGSBASIS_SHA,
  syncAusgangsHead: SYNC_AUSGANGS_HEAD,
  pr1370Merge: PR_1370_MERGE,
  vertrag,
}, null, 2)}\n`)
writeFileSync(join(evidence, 'main-deltas.json'), `${JSON.stringify({
  a0AusgangsbasisSha: A0_AUSGANGSBASIS_SHA,
  syncZielbasisSha: BASIS_SHA,
  syncAusgangsHead: SYNC_AUSGANGS_HEAD,
  sync1BasisSha: 'd26f40edd14abfd99707fed3926c7b1e76eb94be',
  officialTruthDateienUnveraendert: [
    'docs/official-truth-product-v3/HOSTED_DEV_PACKAGE_MANIFEST_V1.json',
    'docs/official-truth-product-v3/HOSTED_DURABLE_JOBS_MANIFEST_V1.json',
    'docs/official-truth-product-v3/HOSTED_RESULT_STORE_MANIFEST_V1.json',
    'scripts/db/official-truth-v3-durable-jobs-1/native.ts',
  ],
  geschuetzteDateienUnveraendert: true,
  geschuetzteHashes: geschuetzt,
  hinweis: 'Vorgelagerte Main-Deltas aendern keine der A0-geschuetzten Vertragsdateien. Storage bleibt leer, Abschnittsunterlagen-Pin unveraendert.',
}, null, 2)}\n`)
writeFileSync(join(evidence, 'kostenmodell.json'), `${JSON.stringify(kostenmodell(), null, 2)}\n`)

const lauf = spawnSync(process.execPath, ['--test', 'scripts/abschnittsunterlagen-storage-a0/modell.test.mjs'], {
  cwd: wurzel,
  encoding: 'utf8',
})
const tapStabil = `${lauf.stdout}${lauf.stderr}`
  .replace(/duration_ms: [0-9.]+/g, 'duration_ms: 0')
  .replace(/# duration_ms [0-9.]+/g, '# duration_ms 0')
writeFileSync(join(evidence, 'modell.tap'), tapStabil)
if (lauf.status !== 0) {
  process.stderr.write(lauf.stdout)
  process.stderr.write(lauf.stderr)
  process.exit(lauf.status ?? 1)
}

const nachweis = {
  zustand: 'ARCHITECTURE_PREPARATION_ONLY',
  installation: false,
  aktivierung: false,
  externeAufrufe: false,
  echteBenutzerdokumente: false,
  kostenChf: 0,
  basisSha: BASIS_SHA,
  a0AusgangsbasisSha: A0_AUSGANGSBASIS_SHA,
  syncAusgangsHead: SYNC_AUSGANGS_HEAD,
  corridorGeprueft: true,
  tests: 'PASS',
  a0r1: 'PASS',
  a0r2: 'PASS',
  vertragskonsistenz: 'PASS',
  liveStorage: 'NOT_RUN',
  liveKontingent: 'BLOCKED',
  geschuetzteHashes: geschuetzt,
}
writeFileSync(join(evidence, 'laufzeit-nachweis.json'), `${JSON.stringify(nachweis, null, 2)}\n`)
writeFileSync(join(evidence, 'lokale-pruefung.txt'), [
  'Abschnittsunterlagen Storage A0',
  `A0-Ausgangsbasis ${A0_AUSGANGSBASIS_SHA}`,
  `Sync-Zielbasis ${BASIS_SHA}`,
  'Head wird nach dem Commit im Draft-PR berichtet',
  'Vertragskonsistenz PASS',
  'Synthetische Modelle A01-A30 PASS',
  'A0-R1.1 und A0-R1.2 PASS',
  'A0-R2.1 und A0-R2.2 PASS',
  'STORAGE-A0-SYNC-2 PASS',
  'Installation NEIN',
  'Aktivierung NEIN',
  'CHF 0',
  '',
].join('\n'))

sha256sumsSchreiben()

rmSync(artefakt, { recursive: true, force: true })
mkdirSync(artefakt, { recursive: true })
cpSync(paket, join(artefakt, 'scripts'), { recursive: true })
cpSync(
  join(wurzel, 'docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_STORAGE_A0_2026-12-26.md'),
  join(artefakt, 'WORKSPACE_ABSCHNITTSUNTERLAGEN_STORAGE_A0_2026-12-26.md'),
)
writeFileSync(join(artefakt, 'SHA256SUMS'), readFileSync(join(evidence, 'SHA256SUMS')))

const summen = readFileSync(join(evidence, 'SHA256SUMS'), 'utf8')
for (const zeile of summen.split('\n')) {
  if (!zeile || zeile.startsWith('#')) continue
  const [hash, datei] = zeile.split('  ')
  const aktuell = createHash('sha256').update(readFileSync(join(wurzel, datei))).digest('hex')
  if (aktuell !== hash) throw new Error(`SHA256SUMS abweichend: ${datei}`)
}

console.log('Abschnittsunterlagen Storage A0: lokale Prüfung PASS, ARCHITECTURE_PREPARATION_ONLY.')
