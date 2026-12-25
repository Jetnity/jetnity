#!/usr/bin/env node
// Lokale Prüfwerkbank. Kein Anbieteraufruf, keine gehostete Datenbank, keine ENV-Aktivierung.
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const wurzel = process.cwd()
const evidence = join(wurzel, 'scripts/stripe-vorbereitung-2/evidence')
mkdirSync(evidence, { recursive: true })
mkdirSync(join(evidence, 'native-30'), { recursive: true })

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
  'lib/modell/kontingent.ts',
  'scripts/db/abo-ki-kontingent-1/install.sql',
  'scripts/db/abo-ki-kontingent-1/nachpruefung.sql',
  'scripts/db/abo-ki-kontingent-1/rollback.sql',
  'scripts/db/abo-ki-kontingent-1/freigabe.sql',
  'package.json',
  'package-lock.json',
  '.env.example',
  'docs/STRIPE_VORBEREITUNG_SLICE_1_2026-12-25.md',
]

const hashes = Object.fromEntries(geschuetzt.map((datei) => [
  datei,
  createHash('sha256').update(readFileSync(join(wurzel, datei))).digest('hex'),
]))
writeFileSync(join(evidence, 'geschuetzte-hashes.json'), `${JSON.stringify(hashes, null, 2)}\n`)

const neueDateien = [
  ...readdirSync(join(wurzel, 'lib/abo/stripe/persistenz')).sort().map((name) => `lib/abo/stripe/persistenz/${name}`),
  ...readdirSync(join(wurzel, 'scripts/db/stripe-ereignisvertrag-1')).sort().map((name) => `scripts/db/stripe-ereignisvertrag-1/${name}`),
  'docs/STRIPE_VORBEREITUNG_SLICE_2_2026-12-25.md',
]
const codeHashes = Object.fromEntries(neueDateien.map((datei) => [
  datei,
  createHash('sha256').update(readFileSync(join(wurzel, datei))).digest('hex'),
]))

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
  'lib/abo/stripe/persistenz/vertrag.test.ts',
  'lib/abo/stripe/adapter.test.ts',
  'lib/abo/stripe/checkout.test.ts',
  'lib/abo/stripe/uebersetzung.test.ts',
  'lib/abo/stripe/webhook.test.ts',
  'lib/abo/ki-anbindung.test.ts',
], { STRIPE_SECRET_KEY: 'sk_test_darf_nicht_aktivieren' })
writeFileSync(join(evidence, 'vertrag-und-slice-1.tap'), `${vertrag.stdout}${vertrag.stderr}`)
if (vertrag.status !== 0) {
  console.error(vertrag.stdout)
  console.error(vertrag.stderr)
  process.exit(vertrag.status ?? 1)
}

const nativeLogs = []
for (let i = 1; i <= 30; i += 1) {
  const native = lauf([
    '--experimental-test-module-mocks',
    '--import', './scripts/server-only-test-register.mjs',
    '--import', 'tsx',
    '--test',
    'lib/abo/stripe/persistenz/native.test.ts',
  ])
  const name = `native-30/run-${String(i).padStart(2, '0')}.tap`
  writeFileSync(join(evidence, name), `${native.stdout}${native.stderr}`)
  nativeLogs.push({ lauf: i, status: native.status, datei: name })
  if (native.status !== 0) {
    console.error(native.stdout)
    console.error(native.stderr)
    process.exit(native.status ?? 1)
  }
}

writeFileSync(join(evidence, 'native-30/SUMMARY.txt'), nativeLogs.map((eintrag) => `${eintrag.datei} status=${eintrag.status}`).join('\n') + '\n')

const nachweis = {
  zustand: 'PREPARED_DISABLED',
  sql: 'UNAPPLIED',
  kosten: 'CHF 0',
  vertragUndSlice1: 'PASS',
  nativeGesamtlaeufe: 30,
  nativeErgebnis: 'PASS',
  identischeParallelrunden: 200,
  konfliktParallelrunden: 30,
  netzwerk: 'in den Vertragstests gesperrt',
  envAktivierung: false,
  echteAnbieteranfragen: false,
  gehosteteDatenbank: false,
  geschuetzteHashes: hashes,
  codeHashes,
}
writeFileSync(join(evidence, 'laufzeit-nachweis.json'), `${JSON.stringify(nachweis, null, 2)}\n`)

const summenDateien = [
  'geschuetzte-hashes.json',
  'laufzeit-nachweis.json',
  'vertrag-und-slice-1.tap',
  'native-30/SUMMARY.txt',
  ...nativeLogs.map((eintrag) => eintrag.datei),
]
const summen = summenDateien.map((datei) => {
  const hash = createHash('sha256').update(readFileSync(join(evidence, datei))).digest('hex')
  return `${hash}  ${datei}`
})
writeFileSync(join(evidence, 'SHA256SUMS'), `${summen.join('\n')}\n`)
console.log('Stripe-Vorbereitung 2: lokale Prüfung PASS, PREPARED_DISABLED, UNAPPLIED.')
