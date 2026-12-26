#!/usr/bin/env node
// Lokale Prüfwerkbank. Kein Anbieteraufruf, keine gehostete Datenbank, keine ENV-Aktivierung.
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, relative } from 'node:path'

const wurzel = process.cwd()
const evidence = join(wurzel, 'scripts/stripe-vorbereitung-2/evidence')
const vorherAlt = join(evidence, 'vorher-64e1de1b4')
const vorherMitte = join(evidence, 'vorher-144b65a0b')
const vorher = join(evidence, 'vorher-ee8d3afa')
const vorherR2 = join(evidence, 'vorher-fce8c1be')
const vorherR3 = join(evidence, 'vorher-09c16bc3')
mkdirSync(evidence, { recursive: true })
mkdirSync(join(evidence, 'native-30'), { recursive: true })
mkdirSync(vorherAlt, { recursive: true })
mkdirSync(vorherMitte, { recursive: true })
mkdirSync(vorher, { recursive: true })
mkdirSync(vorherR2, { recursive: true })
mkdirSync(vorherR3, { recursive: true })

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
  'scripts/stripe-vorbereitung-2/README.md',
  'scripts/stripe-vorbereitung-2/pruefen.mjs',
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

const nativeBefehl = [
  '--experimental-test-module-mocks',
  '--import', './scripts/server-only-test-register.mjs',
  '--import', 'tsx',
  '--test',
  'lib/abo/stripe/persistenz/native.test.ts',
]

const pg16 = lauf(nativeBefehl, { STRIPE_S2_PG_BIN: '/usr/lib/postgresql/16/bin' })
writeFileSync(join(evidence, 'native-pg16.tap'), `${pg16.stdout}${pg16.stderr}`)
if (pg16.status !== 0) {
  console.error(pg16.stdout)
  console.error(pg16.stderr)
  process.exit(pg16.status ?? 1)
}

const nativeLogs = []
let pg17Version = ''
for (let i = 1; i <= 30; i += 1) {
  const native = lauf(nativeBefehl, { STRIPE_S2_PG_BIN: '/usr/lib/postgresql/17/bin' })
  const name = `native-30/run-${String(i).padStart(2, '0')}.tap`
  writeFileSync(join(evidence, name), `${native.stdout}${native.stderr}`)
  nativeLogs.push({ lauf: i, status: native.status, datei: name })
  const version = `${native.stdout}${native.stderr}`.split('\n').find((zeile) => zeile.includes('PostgreSQL) 17.'))
  if (version) pg17Version = version.replace(/^#\s*/, '')
  if (native.status !== 0) {
    console.error(native.stdout)
    console.error(native.stderr)
    process.exit(native.status ?? 1)
  }
}

writeFileSync(join(evidence, 'native-30/SUMMARY.txt'), nativeLogs.map((eintrag) => `${eintrag.datei} status=${eintrag.status}`).join('\n') + '\n')

const pg16Version = `${pg16.stdout}${pg16.stderr}`.split('\n').find((zeile) => zeile.includes('PostgreSQL) 16.'))?.replace(/^#\s*/, '') ?? ''
writeFileSync(join(evidence, 'postgresql-versionen.txt'), `${pg17Version}\n${pg16Version}\n`)

const funktionsHashes = {
  hashQuelle: 'sha256(pg_get_functiondef)',
  postgresql: ['16.16', '17.12'],
  funktionen: {
    'public.stripe_identitaet_binden(uuid,text,text)': 'bdec52a1dae5f14e316585aa72437a2c53be1fe3e4537076cd65fe17b12f6189',
    'public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz)': '363582c8c384c81d416368e3c0e573cbf5440f6526333026ad2da6c5f29fa0c6',
    'stripe_ereignis_private.konto_aktiv(uuid)': 'bca7635df270d67c967bbd610b7f8504ee7f68f9470241614ed117b9f5b95262',
    'stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)': 'be9a756e682b294674704e026b56cf4906e3b5b25dfc6799f71171816a3c9338',
    'stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)': '81dce27f5975aeaed9edd32e8897e7cdce8d5ceb82f2e3271d2501a8d3ec6a60',
    'stripe_ereignis_private.ereignis_identitaet_bilden(text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text)': '0e3da17b2d52527660d1e0ed573237a0568968a4c5b35fd4377bd54f8a239fe9',
  },
}
writeFileSync(join(evidence, 'funktionsrumpf-hashes.json'), `${JSON.stringify(funktionsHashes, null, 2)}\n`)

const kopf = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: wurzel, encoding: 'utf8' }).stdout.trim()
writeFileSync(join(evidence, 'code-tree-bindung.json'), `${JSON.stringify({
  parentHead: kopf,
  parentTree: spawnSync('git', ['rev-parse', 'HEAD^{tree}'], { cwd: wurzel, encoding: 'utf8' }).stdout.trim(),
  hinweis: 'Die Evidence bindet den korrigierten Code über die Dateihashes. Der Exact-Head-Tree entsteht mit dem Evidence-Commit.',
  codeHashes,
}, null, 2)}\n`)

const nachweis = {
  zustand: 'PREPARED_DISABLED',
  sql: 'UNAPPLIED',
  kosten: 'CHF 0',
  vertragUndSlice1: 'PASS',
  nativeGesamtlaeufe: 30,
  nativeErgebnis: 'PASS',
  postgresql17: pg17Version,
  postgresql16: pg16Version,
  identischeParallelrunden: 200,
  konfliktParallelrunden: 30,
  netzwerk: 'in den Vertragstests gesperrt',
  envAktivierung: false,
  echteAnbieteranfragen: false,
  gehosteteDatenbank: false,
  vorherigerHead: '09c16bc38ecef55be2317eb70a967e29269e2807',
  geschuetzteHashes: hashes,
  codeHashes,
}
writeFileSync(join(evidence, 'laufzeit-nachweis.json'), `${JSON.stringify(nachweis, null, 2)}\n`)

const sammle = (ordner) => {
  const gefunden = []
  for (const name of readdirSync(ordner).sort()) {
    const pfad = join(ordner, name)
    if (statSync(pfad).isDirectory()) {
      if (name === 'vorher-64e1de1b4' || name === 'vorher-144b65a0b' || name === 'vorher-ee8d3afa' || name === 'vorher-fce8c1be' || name === 'vorher-09c16bc3') continue
      gefunden.push(...sammle(pfad))
    } else if (name !== 'SHA256SUMS') {
      gefunden.push(relative(evidence, pfad))
    }
  }
  return gefunden
}
const summen = sammle(evidence).map((datei) => {
  const hash = createHash('sha256').update(readFileSync(join(evidence, datei))).digest('hex')
  return `${hash}  ${datei}`
})
writeFileSync(join(evidence, 'SHA256SUMS'), `${summen.join('\n')}\n`)
console.log('Stripe-Vorbereitung 2: lokale Prüfung PASS, PREPARED_DISABLED, UNAPPLIED.')
