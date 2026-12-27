#!/usr/bin/env node
// RP-02-D0 Gesamtnachweis. Keine Provider, keine Datenbank, CHF 0.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const hier = resolve(wurzel, 'scripts/workspace-rp02-d0')

function lauf(datei) {
  const ergebnis = spawnSync(process.execPath, [resolve(hier, datei)], { cwd: wurzel, encoding: 'utf8' })
  if (ergebnis.status !== 0) {
    process.stderr.write(ergebnis.stdout + ergebnis.stderr)
    throw new Error(`${datei} ist fehlgeschlagen.`)
  }
  return ergebnis.stdout
}

lauf('beispiel.mjs')
lauf('inventar.mjs')
lauf('hashes.mjs')

const inventar = JSON.parse(readFileSync(resolve(hier, 'inventar.json'), 'utf8'))
const hashes = JSON.parse(readFileSync(resolve(hier, 'hashes.json'), 'utf8'))
const beispiel = JSON.parse(readFileSync(resolve(hier, 'beispiel-rundreise.json'), 'utf8'))

if (!beispiel.kennzeichnung.startsWith('SYNTHETISCHES BEISPIEL')) throw new Error('Beispiel ohne Kennzeichnung.')
if (beispiel.reise.stages.some((etappe) => etappe.latitude !== null || etappe.longitude !== null)) {
  throw new Error('Beispiel trägt Koordinaten.')
}
if (!hashes.nullBestandsdateienGeaendert) throw new Error('Bestandsdateien wurden geändert.')

const bericht = {
  nachweis: 'workspace-rp02-d0',
  diagnose: true,
  produktimplementierung: false,
  providerAufrufe: false,
  datenmigration: false,
  chf: 0,
  hashes: hashes.nullBestandsdateienGeaendert,
  inventarLuecken: inventar.luecken,
  rp01Referenz: inventar.rp01,
  beispielTage: beispiel.reise.days.length,
}

writeFileSync(resolve(hier, 'bericht.json'), `${JSON.stringify(bericht, null, 2)}\n`)
console.log(JSON.stringify(bericht, null, 2))
