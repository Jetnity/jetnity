#!/usr/bin/env node
/**
 * Ein Lauf eines benannten Falls aus lib/trips/organisieren/bedienung.browser.test.ts.
 * --muster TEXT  optional, Standard: Unterkunft-Stay22-Fall
 */
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const i = args.indexOf('--muster')
const muster = i >= 0 && args[i + 1] ? args[i + 1] : 'chromium: Unterkunft trennt offen, null und Anzahl bis zur Stay22-Adresse'
const start = Date.now()
const lauf = spawnSync(process.execPath, [
  '--experimental-test-module-mocks',
  '--import', './scripts/server-only-test-register.mjs',
  '--import', 'tsx',
  '--test',
  '--test-name-pattern', muster,
  'lib/trips/organisieren/bedienung.browser.test.ts',
], {
  cwd: wurzel,
  encoding: 'utf8',
  env: process.env,
})
const ausgabe = `${lauf.stdout ?? ''}${lauf.stderr ?? ''}`
const ergebnis = {
  muster,
  status: lauf.status,
  signal: lauf.signal,
  ms: Date.now() - start,
  fehlgeschlagen: lauf.status !== 0,
  ausschnitt: ausgabe.split('\n').filter(zeile =>
    /Unterkunft |Flüge übergeben|Verbindungen und Mietwagen|Zurück auf null|actual:|expected:|deepStrictEqual|bedienung\.browser\.test\.ts:|not ok|^ok |# fail|# pass|# tests/.test(zeile),
  ).slice(0, 80),
}
process.stdout.write(`${JSON.stringify(ergebnis)}\n`)
process.exitCode = lauf.status === 0 ? 0 : 1
