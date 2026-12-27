#!/usr/bin/env node
/**
 * Pflichtnachweise ausserhalb der 40/8-Serie:
 * gesamte Datei, #1387-Schnellklicks, Grenzen Flug/Verbindung/Unterkunft.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const ausgabeDir = resolve(wurzel, 'scripts/organisieren-flake-f1/ergebnisse')

function testLauf(name, extraArgs) {
  const start = Date.now()
  const lauf = spawnSync(process.execPath, [
    '--experimental-test-module-mocks',
    '--import', './scripts/server-only-test-register.mjs',
    '--import', 'tsx',
    '--test',
    ...extraArgs,
    'lib/trips/organisieren/bedienung.browser.test.ts',
  ], {
    cwd: wurzel,
    encoding: 'utf8',
    env: process.env,
  })
  const ausgabe = `${lauf.stdout ?? ''}${lauf.stderr ?? ''}`
  const zusammenfassung = ausgabe.split('\n').filter(zeile =>
    /^ok |^not ok |# tests|# pass|# fail|# cancelled|# skipped|# todo|# duration_ms/.test(zeile),
  )
  return {
    name,
    status: lauf.status,
    ms: Date.now() - start,
    fehlgeschlagen: lauf.status !== 0,
    zusammenfassung,
    ausschnitt: ausgabe.split('\n').filter(zeile => /not ok |failing|AssertionError|actual:|expected:/.test(zeile)).slice(0, 40),
  }
}

const laeufe = [
  testLauf('datei', []),
  testLauf('1387', ['--test-name-pattern', 'chromium: Unterkunft zählt zwei rasche native Klicks ohne Zwischenstand']),
  testLauf('grenzen-unterkunft', ['--test-name-pattern', 'chromium: Unterkunft trennt offen, null und Anzahl bis zur Stay22-Adresse']),
  testLauf('grenzen-flug', ['--test-name-pattern', 'chromium: Flüge übergeben Erwachsene, Kinder, Babys und Klasse unverändert']),
  testLauf('grenzen-verbindung', ['--test-name-pattern', 'chromium: Verbindungen und Mietwagen übergeben Personenzahl und Alter unverändert']),
]

mkdirSync(ausgabeDir, { recursive: true })
const bericht = {
  fehlgeschlagen: laeufe.filter(l => l.fehlgeschlagen).length,
  laeufe,
}
writeFileSync(resolve(ausgabeDir, 'nachweis.json'), `${JSON.stringify(bericht, null, 2)}\n`)
process.stdout.write(`${JSON.stringify({ fehlgeschlagen: bericht.fehlgeschlagen, datei: 'scripts/organisieren-flake-f1/ergebnisse/nachweis.json' })}\n`)
process.exitCode = bericht.fehlgeschlagen === 0 ? 0 : 1
