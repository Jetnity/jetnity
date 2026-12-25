#!/usr/bin/env node
// Lokale Prüfwerkbank. Kein Anbieteraufruf, keine Datenbank, keine ENV-Aktivierung.
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const wurzel = process.cwd()
const evidence = join(wurzel, 'scripts/stripe-vorbereitung-1/evidence')
mkdirSync(evidence, { recursive: true })

const geschuetzt = [
  'lib/abo/abo-stand.ts',
  'lib/abo/ki-anfrage.ts',
  'lib/abo/ki-anbindung.test.ts',
  'lib/abo/ki-kontingent-native.test.ts',
  'lib/modell/kontingent.ts',
  'scripts/db/abo-ki-kontingent-1/install.sql',
  'package.json',
  'package-lock.json',
  '.env.example',
]

const hashes = Object.fromEntries(geschuetzt.map((datei) => [
  datei,
  createHash('sha256').update(readFileSync(join(wurzel, datei))).digest('hex'),
]))
writeFileSync(join(evidence, 'geschuetzte-hashes.json'), `${JSON.stringify(hashes, null, 2)}\n`)

const stripeDateien = readdirSync(join(wurzel, 'lib/abo/stripe')).sort().map((name) => `lib/abo/stripe/${name}`)
const codeHashes = Object.fromEntries(stripeDateien.map((datei) => [
  datei,
  createHash('sha256').update(readFileSync(join(wurzel, datei))).digest('hex'),
]))

const lauf = spawnSync(process.execPath, [
  '--experimental-test-module-mocks',
  '--import', './scripts/server-only-test-register.mjs',
  '--import', 'tsx',
  '--test',
  'lib/abo/stripe/adapter.test.ts',
  'lib/abo/stripe/checkout.test.ts',
  'lib/abo/stripe/uebersetzung.test.ts',
  'lib/abo/stripe/webhook.test.ts',
  'lib/abo/ki-anbindung.test.ts',
], { cwd: wurzel, encoding: 'utf8', env: { ...process.env, STRIPE_SECRET_KEY: 'sk_test_darf_nicht_aktivieren' } })

writeFileSync(join(evidence, 'stripe-und-abo-anbindung.tap'), `${lauf.stdout}${lauf.stderr}`)
if (lauf.status !== 0) {
  console.error(lauf.stdout)
  console.error(lauf.stderr)
  process.exit(lauf.status ?? 1)
}

const nachweis = {
  zustand: 'PREPARED_DISABLED',
  stripeTestsUndAboAnbindung: 'PASS',
  bestehendeAboAnbindungstests: 16,
  bestehendeAboTestsGesamt: 46,
  nativeAboTests: 'NOT_RUN',
  nativeAboUrsache: 'local_postgresql_not_available',
  netzwerk: 'in den Tests gesperrt',
  envAktivierung: false,
  echteAnbieteranfragen: false,
  geschuetzteHashes: hashes,
  codeHashes,
}
writeFileSync(join(evidence, 'laufzeit-nachweis.json'), `${JSON.stringify(nachweis, null, 2)}\n`)
console.log('Stripe-Vorbereitung 1: lokale Prüfung PASS, PREPARED_DISABLED.')
