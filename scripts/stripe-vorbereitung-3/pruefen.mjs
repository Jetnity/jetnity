#!/usr/bin/env node
// Lokale Prüfwerkbank. Kein Anbieteraufruf, keine gehostete Datenbank, keine ENV-Aktivierung.
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'

const wurzel = process.cwd()
const evidence = join(wurzel, 'scripts/stripe-vorbereitung-3/evidence')
mkdirSync(evidence, { recursive: true })
mkdirSync(join(evidence, 'vorher-10072a34'), { recursive: true })
mkdirSync(join(evidence, 'vorher-fce8c1be'), { recursive: true })
mkdirSync(join(evidence, 'vorher-09c16bc3'), { recursive: true })
mkdirSync(join(evidence, 'vorher-4cfe38e9'), { recursive: true })
mkdirSync(join(evidence, 'vorher-8e45f1b4'), { recursive: true })
mkdirSync(join(evidence, 'vorher-72771b42'), { recursive: true })
mkdirSync(join(evidence, 'vorher-2d47fe7e'), { recursive: true })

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

const persistenzQuelle = readFileSync(join(wurzel, 'lib/abo/stripe/integration/persistenzfehler.ts'), 'utf8')
const speicherQuelle = readFileSync(join(wurzel, 'lib/abo/stripe/integration/speicher.ts'), 'utf8')
const nativeQuelle = readFileSync(join(wurzel, 'lib/abo/stripe/integration/native.test.ts'), 'utf8')
const verarbeitungQuelle = readFileSync(join(wurzel, 'lib/abo/stripe/integration/verarbeitung.ts'), 'utf8')
const exportNamen = (quelle) => [...quelle.matchAll(/^export\s+(?:async\s+)?(?:function|const|type|class)\s+([A-Za-z0-9_]+)/gm)].map((treffer) => treffer[1])
const persistenzExporte = exportNamen(persistenzQuelle)
const speicherExporte = exportNamen(speicherQuelle)
const verbotenePersistenz = [
  'adapterLaufBinden',
  'adapterAufrufErlaubt',
  'rollbackNachweisBestaetigen',
  'persistenzFehlerNachRollback',
  'persistenzFehlerNachAdapterRollback',
  'schreibvorgangBeginnen',
  'schreibvorgangRollbackBereitstellen',
  'nachweisAusstellen',
]
const modulgrenze = {
  persistenzExporte,
  speicherExporte,
  persistenzOhneNachweiserzeugung: verbotenePersistenz.every((name) => !persistenzExporte.includes(name) && !persistenzQuelle.includes(`export function ${name}`) && !persistenzQuelle.includes(`export const ${name}`)),
  keineStacktracePruefung: ![persistenzQuelle, speicherQuelle, nativeQuelle, verarbeitungQuelle].some((quelle) => quelle.includes('Error().stack')),
  keineDateinamenAdapterentscheidung: ![persistenzQuelle, speicherQuelle, verarbeitungQuelle].some((quelle) => /speicher\.ts|native\.test\.ts/.test(quelle)),
  speicherOhneAdapterLaufBinden: !speicherQuelle.includes('adapterLaufBinden(') && !speicherQuelle.includes('adapterAufrufErlaubt'),
  nativOhneAdapterLaufBinden: !nativeQuelle.includes('adapterLaufBinden(') && !nativeQuelle.includes('adapterAufrufErlaubt('),
  zusammengehoerigerSchreibadapter: verarbeitungQuelle.includes('export type Schreibadapter')
    && verarbeitungQuelle.includes('schreibadapter: Schreibadapter')
    && speicherQuelle.includes('schreibadapter:')
    && nativeQuelle.includes('schreibadapter:'),
  integrationsPortsOhneGetrennteSchreibfunktionen: (() => {
    const ports = verarbeitungQuelle.split('export type IntegrationsPorts')[1]?.split('export type IntegrationsAusgang')[0] ?? ''
    return ports.includes('schreibadapter: Schreibadapter')
      && !ports.includes('dauerhaftVerarbeiten:')
      && !ports.includes('schreibfehlerPruefen')
  })(),
}
writeFileSync(join(evidence, 'modulgrenze.json'), `${JSON.stringify(modulgrenze, null, 2)}\n`)
if (
  !modulgrenze.persistenzOhneNachweiserzeugung
  || !modulgrenze.keineStacktracePruefung
  || !modulgrenze.keineDateinamenAdapterentscheidung
  || !modulgrenze.speicherOhneAdapterLaufBinden
  || !modulgrenze.nativOhneAdapterLaufBinden
  || !modulgrenze.zusammengehoerigerSchreibadapter
  || !modulgrenze.integrationsPortsOhneGetrennteSchreibfunktionen
) {
  console.error(modulgrenze)
  process.exit(1)
}

const jsOrdner = mkdtempSync(join(tmpdir(), 'stripe-s3-r7-js-'))
const jsBau = spawnSync(join(wurzel, 'node_modules/.bin/esbuild'), [
  'lib/abo/stripe/integration/speicher.ts',
  'lib/abo/stripe/integration/persistenzfehler.ts',
  'lib/abo/stripe/integration/verarbeitung.ts',
  '--bundle',
  '--platform=node',
  '--format=esm',
  `--outdir=${jsOrdner}`,
  '--out-extension:.js=.js',
], { cwd: wurzel, encoding: 'utf8' })
if (jsBau.status !== 0) {
  console.error(jsBau.stdout)
  console.error(jsBau.stderr)
  process.exit(jsBau.status ?? 1)
}
const jsSpeicher = readFileSync(join(jsOrdner, 'speicher.js'), 'utf8')
const jsPersistenz = readFileSync(join(jsOrdner, 'persistenzfehler.js'), 'utf8')
const jsVerarbeitung = readFileSync(join(jsOrdner, 'verarbeitung.js'), 'utf8')
if (jsSpeicher.includes('Error().stack') || jsPersistenz.includes('Error().stack') || jsVerarbeitung.includes('Error().stack') || jsPersistenz.includes('adapterLaufBinden') || jsPersistenz.includes('adapterAufrufErlaubt') || /speicher\.ts|native\.test\.ts/.test(jsPersistenz)) {
  console.error('kompilierter Build enthält noch Stacktrace- oder Dateinamenabhängigkeit')
  process.exit(1)
}
if (!jsVerarbeitung.includes('schreibadapter') || jsVerarbeitung.includes('schreibfehlerPruefen?:')) {
  console.error('kompilierter Integrationsvertrag bindet Schreiben und Bewertung nicht zusammen')
  process.exit(1)
}
writeFileSync(join(jsOrdner, 'lauf.mjs'), `
import { transaktionalenSpeicherAnlegen } from './speicher.js'
import { persistenzFehlerErzeugen, schreibvorgangKontextAnlegen } from './persistenzfehler.js'
import { fingerabdruckLokalBilden } from './fingerabdruck.js'
`)
const jsLauf = spawnSync(process.execPath, ['--input-type=module', '-e', `
import { pathToFileURL } from 'node:url'
const wurzel = ${JSON.stringify(jsOrdner)}
const speicherModul = await import(pathToFileURL(wurzel + '/speicher.js').href)
const persistenz = await import(pathToFileURL(wurzel + '/persistenzfehler.js').href)
if ('adapterLaufBinden' in persistenz || 'adapterAufrufErlaubt' in persistenz) {
  throw new Error('mint_export_im_js_build')
}
const speicher = speicherModul.transaktionalenSpeicherAnlegen({ fehlerVorher: true })
speicher.kontoAktivieren('11111111-1111-4111-8111-111111111111')
speicher.identitaetBinden({ konto: '11111111-1111-4111-8111-111111111111', kunde: 'cus_synthetisch_1', abo: 'sub_synthetisch_1' })
const kontext = persistenz.schreibvorgangKontextAnlegen()
let gefangen
try {
  await speicher.dauerhaftVerarbeiten({
    ereignisId: 'evt_r6_js',
    ereignisTyp: 'customer.subscription.updated',
    kunde: 'cus_synthetisch_1',
    abo: 'sub_synthetisch_1',
    status: 'aktiv',
    gueltigAb: '2026-12-01T00:00:00.000Z',
    gueltigBis: '2027-01-01T00:00:00.000Z',
    anbieterStand: '2026-12-15T12:00:00.000Z',
    fingerabdruck: 'x',
    jetztMs: Date.parse('2026-12-15T12:00:00.000Z'),
    ereignisIdentitaet: 'x',
    identitaet: { format: 'stripe-ereignis-identitaet-1' },
  }, kontext)
} catch (fehler) {
  gefangen = fehler
}
const nachweis = speicher.schreibfehlerPruefen(gefangen, kontext)
if (nachweis.speicher !== 'UNVERAENDERT' || nachweis.geschrieben !== false) {
  throw new Error('js_rollback_nicht_bestaetigt:' + JSON.stringify(nachweis))
}
const ohne = persistenz.persistenzFehlerNachSchreibport(gefangen, kontext)
if (ohne.code !== 'UNBEKANNT' || ohne.geschrieben !== null) {
  throw new Error('persistenz_modul_darf_nicht_verbrauchen')
}
const verarbeitung = await import(pathToFileURL(wurzel + '/verarbeitung.js').href)
const { createHmac } = await import('node:crypto')
if (typeof speicher.schreibadapter?.dauerhaftVerarbeiten !== 'function' || typeof speicher.schreibadapter?.schreibfehlerPruefen !== 'function') {
  throw new Error('js_schreibadapter_unvollstaendig')
}
const jetztMs = Date.parse('2026-12-15T12:00:00.000Z')
const geheimnis = 'whsec_synthetisch_nur_fuer_lokale_pruefung'
const ereignis = {
  id: 'evt_r7_js',
  object: 'event',
  type: 'customer.subscription.updated',
  created: Math.floor(jetztMs / 1000),
  data: { object: { id: 'sub_synthetisch_1', object: 'subscription', customer: 'cus_synthetisch_1', status: 'active', cancel_at_period_end: false, pause_collection: null, current_period_start: 1796083200, current_period_end: 1798761600 } },
}
const rohkoerper = JSON.stringify(ereignis)
const zeitstempel = Math.floor(jetztMs / 1000)
const signaturKopf = 't=' + zeitstempel + ',v1=' + createHmac('sha256', geheimnis).update(zeitstempel + '.' + rohkoerper).digest('hex')
const rollbackSpeicher = speicherModul.transaktionalenSpeicherAnlegen({ fehlerVorher: true })
rollbackSpeicher.kontoAktivieren('11111111-1111-4111-8111-111111111111')
rollbackSpeicher.identitaetBinden({ konto: '11111111-1111-4111-8111-111111111111', kunde: 'cus_synthetisch_1', abo: 'sub_synthetisch_1' })
const rollbackAusgang = await verarbeitung.integrationLokalVerarbeiten({
  rohkoerper,
  signaturKopf,
  geheimnis,
  jetztMs,
  ports: {
    identitaetLesen: rollbackSpeicher.identitaetLesen,
    ereignisLesen: rollbackSpeicher.ereignisLesen,
    anbieterStandLesen: async () => ({ id: 'sub_synthetisch_1', customer: 'cus_synthetisch_1', status: 'active', cancelAtPeriodEnd: false, pauseCollection: false, currentPeriodStart: 1796083200, currentPeriodEnd: 1798761600, anbieterStand: '2026-12-15T12:00:00.000Z' }),
    fingerabdruckBilden: rollbackSpeicher.fingerabdruckBilden,
    schreibadapter: rollbackSpeicher.schreibadapter,
  },
})
if (rollbackAusgang.ok !== false || rollbackAusgang.speicher !== 'UNVERAENDERT' || rollbackAusgang.geschrieben !== false) {
  throw new Error('js_zusammengehoeriger_adapter_rollback:' + JSON.stringify(rollbackAusgang))
}
const ohneAdapter = await verarbeitung.integrationLokalVerarbeiten({
  rohkoerper,
  signaturKopf,
  geheimnis,
  jetztMs,
  ports: {
    identitaetLesen: rollbackSpeicher.identitaetLesen,
    ereignisLesen: rollbackSpeicher.ereignisLesen,
    anbieterStandLesen: async () => ({ id: 'sub_synthetisch_1', customer: 'cus_synthetisch_1', status: 'active', cancelAtPeriodEnd: false, pauseCollection: false, currentPeriodStart: 1796083200, currentPeriodEnd: 1798761600, anbieterStand: '2026-12-15T12:00:00.000Z' }),
    fingerabdruckBilden: rollbackSpeicher.fingerabdruckBilden,
  },
})
if (ohneAdapter.ok !== false || ohneAdapter.speicher !== 'UNBEKANNT' || ohneAdapter.geschrieben !== null || ohneAdapter.wiederaufnahme !== true) {
  throw new Error('js_ohne_adapter_nicht_geschlossen:' + JSON.stringify(ohneAdapter))
}
console.log('JS_ADAPTER_PASS')
`], { cwd: wurzel, encoding: 'utf8' })
writeFileSync(join(evidence, 'js-build-nachweis.txt'), `${jsBau.stdout}${jsBau.stderr}${jsLauf.stdout}${jsLauf.stderr}`)
rmSync(jsOrdner, { recursive: true, force: true })
if (jsLauf.status !== 0 || !`${jsLauf.stdout}`.includes('JS_ADAPTER_PASS')) {
  console.error(jsLauf.stdout)
  console.error(jsLauf.stderr)
  process.exit(jsLauf.status ?? 1)
}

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
  modulgrenze: 'PASS',
  jsBuild: 'PASS',
  postgresql16: pg16Version,
  postgresql17: pg17Version,
  netzwerk: 'in den Vertragstests gesperrt',
  envAktivierung: false,
  echteAnbieteranfragen: false,
  gehosteteDatenbank: false,
  basisMain: 'c9016ecb13e7fce73e254a50da6b67cff2f63bb1',
  geschuetzteHashes: hashes,
  codeHashes,
}
writeFileSync(join(evidence, 'laufzeit-nachweis.json'), `${JSON.stringify(nachweis, null, 2)}\n`)

const sammle = (ordner) => {
  const gefunden = []
  for (const name of readdirSync(ordner).sort()) {
    const pfad = join(ordner, name)
    if (statSync(pfad).isDirectory()) {
      if (name === 'vorher-10072a34' || name === 'vorher-fce8c1be' || name === 'vorher-09c16bc3' || name === 'vorher-4cfe38e9' || name === 'vorher-8e45f1b4' || name === 'vorher-72771b42' || name === 'vorher-2d47fe7e') continue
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
