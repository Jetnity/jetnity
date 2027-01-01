#!/usr/bin/env node
/**
 * Ein unveränderter Originallauf des fehlgeschlagenen Unterkunft-Falls.
 * Produktcode und Originaltest werden nicht angefasst.
 */
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const muster = 'chromium: Unterkunft trennt offen, null und Anzahl bis zur Stay22-Adresse'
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
const fehlgeschlagen = /not ok .*Unterkunft trennt offen/.test(ausgabe)
  || /Zurück auf null bleibt eine ausdrückliche Null/.test(ausgabe)
  || /expected:/.test(ausgabe) && lauf.status !== 0
const ergebnis = {
  status: lauf.status,
  signal: lauf.signal,
  ms: Date.now() - start,
  fehlgeschlagen: lauf.status !== 0 || fehlgeschlagen,
  ausschnitt: ausgabe.split('\n').filter(zeile =>
    /Unterkunft trennt|Zurück auf null|actual:|expected:|deepStrictEqual|bedienung\.browser\.test\.ts:|not ok|ok 1 - chromium|[+-]\s+'[0-9]'|^\s+[0-9]: '/.test(zeile),
  ).slice(0, 60),
}
process.stdout.write(`${JSON.stringify(ergebnis)}\n`)
process.exitCode = lauf.status === 0 ? 0 : 1
