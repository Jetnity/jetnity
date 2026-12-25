#!/usr/bin/env node
// Lokale Prüfwerkbank. Kein Anbieteraufruf, keine gehostete Datenbank, keine ENV-Aktivierung.
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, relative } from 'node:path'

const wurzel = process.cwd()
const evidence = join(wurzel, 'scripts/stripe-vorbereitung-3/evidence')
mkdirSync(evidence, { recursive: true })
mkdirSync(join(evidence, 'vorher-10072a34'), { recursive: true })
mkdirSync(join(evidence, 'vorher-fce8c1be'), { recursive: true })
mkdirSync(join(evidence, 'vorher-09c16bc3'), { recursive: true })
mkdirSync(join(evidence, 'vorher-4cfe38e9'), { recursive: true })
mkdirSync(join(evidence, 'vorher-8e45f1b4'), { recursive: true })

const geschuetzt = [
  'lib/abo/abo-stand.ts',
  'lib/abo/ki-anfrage.ts',
  'lib/abo/ki-anbindung.test.ts',
  'lib/abo/ki-kontingent-native.test.ts',
  'lib/abo/stripe/adapter.ts',
  'lib/abo/stripe/adapter.test.ts',
  'lib/abo/stripe/checkout.ts',
  'lib/abo/stripe/checkout.test.ts',
  'lib/abo/stripe/fixtures.ts',
  'lib/abo/stripe/speicher.ts',
  'lib/abo/stripe/uebersetzung.ts',
  'lib/abo/stripe/uebersetzung.test.ts',
  'lib/abo/stripe/webhook.ts',
  'lib/abo/stripe/webhook.test.ts',
  'lib/abo/stripe/zustand.ts',
  'lib/abo/stripe/persistenz/native.test.ts',
  'lib/abo/stripe/persistenz/vertrag.test.ts',
  'lib/abo/stripe/persistenz/vertrag.ts',
  'lib/abo/stripe/persistenz/zustand.ts',
  'lib/modell/kontingent.ts',
  'scripts/db/abo-ki-kontingent-1/install.sql',
  'scripts/db/abo-ki-kontingent-1/nachpruefung.sql',
  'scripts/db/abo-ki-kontingent-1/rollback.sql',
  'scripts/db/abo-ki-kontingent-1/freigabe.sql',
  'scripts/db/stripe-ereignisvertrag-1/install.sql',
  'scripts/db/stripe-ereignisvertrag-1/katalog.sql',
  'scripts/db/stripe-ereignisvertrag-1/nachpruefung.sql',
  'scripts/db/stripe-ereignisvertrag-1/rollback.sql',
  'package.json',
  'package-lock.json',
  '.env.example',
  'docs/STRIPE_VORBEREITUNG_SLICE_1_2026-12-25.md',
  'docs/STRIPE_VORBEREITUNG_SLICE_2_2026-12-25.md',
]

const hashes = Object.fromEntries(geschuetzt.map((datei) => [
  datei,
  createHash('sha256').update(readFileSync(join(wurzel, datei))).digest('hex'),
]))
writeFileSync(join(evidence, 'geschuetzte-hashes.json'), `${JSON.stringify(hashes, null, 2)}\n`)

const neueDateien = [
  ...readdirSync(join(wurzel, 'lib/abo/stripe/integration')).sort().map((name) => `lib/abo/stripe/integration/${name}`),
  'docs/STRIPE_VORBEREITUNG_SLICE_3_2026-12-25.md',
  'scripts/stripe-vorbereitung-3/README.md',
  'scripts/stripe-vorbereitung-3/pruefen.mjs',
]
const codeHashes = Object.fromEntries(neueDateien.map((datei) => [
  datei,
  createHash('sha256').update(readFileSync(join(wurzel, datei))).digest('hex'),
]))
writeFileSync(join(evidence, 'datei-hashes.json'), `${JSON.stringify(codeHashes, null, 2)}\n`)

const lauf = (args, extraEnv = {}) => spawnSync(process.execPath, args, {
  cwd: wurzel,
  encoding: 'utf8',
  env: { ...process.env, ...extraEnv },
})

const vertrag = lauf([
  '--experimental-test-module-mocks',
  '--import', './scripts/server-only-test-register.mjs',
  '--import', 'tsx',
  '--test',
  'lib/abo/stripe/integration/vertrag.test.ts',
  'lib/abo/stripe/integration/verarbeitung.test.ts',
  'lib/abo/stripe/persistenz/vertrag.test.ts',
  'lib/abo/stripe/adapter.test.ts',
  'lib/abo/stripe/checkout.test.ts',
  'lib/abo/stripe/uebersetzung.test.ts',
  'lib/abo/stripe/webhook.test.ts',
  'lib/abo/ki-anbindung.test.ts',
], { STRIPE_SECRET_KEY: 'sk_test_darf_nicht_aktivieren' })
writeFileSync(join(evidence, 'vertrag-und-slices.tap'), `${vertrag.stdout}${vertrag.stderr}`)
if (vertrag.status !== 0) {
  console.error(vertrag.stdout)
  console.error(vertrag.stderr)
  process.exit(vertrag.status ?? 1)
}

const nativeBefehl = [
  '--experimental-test-module-mocks',
  '--import', './scripts/server-only-test-register.mjs',
  '--import', 'tsx',
  '--test',
  'lib/abo/stripe/integration/native.test.ts',
]
const native16 = lauf(nativeBefehl, { STRIPE_S3_PG_BIN: '/usr/lib/postgresql/16/bin' })
writeFileSync(join(evidence, 'native-pg16.tap'), `${native16.stdout}${native16.stderr}`)
if (native16.status !== 0) {
  console.error(native16.stdout)
  console.error(native16.stderr)
  process.exit(native16.status ?? 1)
}
const native17 = lauf(nativeBefehl, { STRIPE_S3_PG_BIN: '/usr/lib/postgresql/17/bin' })
writeFileSync(join(evidence, 'native-pg17.tap'), `${native17.stdout}${native17.stderr}`)
if (native17.status !== 0) {
  console.error(native17.stdout)
  console.error(native17.stderr)
  process.exit(native17.status ?? 1)
}

const pg16Version = `${native16.stdout}${native16.stderr}`.split('\n').find((zeile) => zeile.includes('PostgreSQL) 16.'))?.replace(/^#\s*/, '') ?? ''
const pg17Version = `${native17.stdout}${native17.stderr}`.split('\n').find((zeile) => zeile.includes('PostgreSQL) 17.'))?.replace(/^#\s*/, '') ?? ''
writeFileSync(join(evidence, 'postgresql-version.txt'), `${pg16Version}\n${pg17Version}\n`)

const kopf = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: wurzel, encoding: 'utf8' }).stdout.trim()
writeFileSync(join(evidence, 'code-tree-bindung.json'), `${JSON.stringify({
  parentHead: kopf,
  parentTree: spawnSync('git', ['rev-parse', 'HEAD^{tree}'], { cwd: wurzel, encoding: 'utf8' }).stdout.trim(),
  hinweis: 'Die Evidence bindet den Code über die Dateihashes. Der Exact-Head-Tree entsteht mit dem Evidence-Commit.',
  codeHashes,
}, null, 2)}\n`)

const nachweis = {
  zustand: 'PREPARED_DISABLED',
  sql: 'UNAPPLIED',
  kosten: 'CHF 0',
  vertragUndSlices: 'PASS',
  native: 'PASS',
  postgresql16: pg16Version,
  postgresql17: pg17Version,
  netzwerk: 'in den Vertragstests gesperrt',
  envAktivierung: false,
  echteAnbieteranfragen: false,
  gehosteteDatenbank: false,
  basisMain: 'f7a7fdff8898c8856a791647a940e0ff7efb09ab',
  geschuetzteHashes: hashes,
  codeHashes,
}
writeFileSync(join(evidence, 'laufzeit-nachweis.json'), `${JSON.stringify(nachweis, null, 2)}\n`)

const sammle = (ordner) => {
  const gefunden = []
  for (const name of readdirSync(ordner).sort()) {
    const pfad = join(ordner, name)
    if (statSync(pfad).isDirectory()) {
      if (name === 'vorher-10072a34' || name === 'vorher-fce8c1be' || name === 'vorher-09c16bc3' || name === 'vorher-4cfe38e9' || name === 'vorher-8e45f1b4') continue
      gefunden.push(...sammle(pfad))
    }
    else if (name !== 'SHA256SUMS') gefunden.push(relative(evidence, pfad))
  }
  return gefunden
}
const summen = sammle(evidence).map((datei) => {
  const hash = createHash('sha256').update(readFileSync(join(evidence, datei))).digest('hex')
  return `${hash}  ${datei}`
})
writeFileSync(join(evidence, 'SHA256SUMS'), `${summen.join('\n')}\n`)
writeFileSync(join(evidence, 'lokale-pruefung.txt'), 'Stripe-Vorbereitung 3: lokale Prüfung PASS, PREPARED_DISABLED, UNAPPLIED.\n')
console.log('Stripe-Vorbereitung 3: lokale Prüfung PASS, PREPARED_DISABLED, UNAPPLIED.')
