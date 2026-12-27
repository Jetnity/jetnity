#!/usr/bin/env node
// RP-02-D0-SYNC-2 Gesamtnachweis. Historische Evidence inklusive sync-5fac559a bleibt unverändert.
import { spawnSync, execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const hier = resolve(wurzel, 'scripts/workspace-rp02-d0')
const ausgabe = resolve(hier, 'nachweise/sync-033f8d48')
const AUSGANGS_HEAD = 'd7e0f1d47401b3be40128e23b353f4bc46a39be4'
const HISTORISCH = [
  'scripts/workspace-rp02-d0/README.md',
  'scripts/workspace-rp02-d0/beispiel-rundreise.json',
  'scripts/workspace-rp02-d0/bericht.json',
  'scripts/workspace-rp02-d0/hashes.json',
  'scripts/workspace-rp02-d0/inventar.json',
  'scripts/workspace-rp02-d0/nachweise/sync-5fac559a/beispiel-rundreise.json',
  'scripts/workspace-rp02-d0/nachweise/sync-5fac559a/bericht.json',
  'scripts/workspace-rp02-d0/nachweise/sync-5fac559a/hashes.json',
  'scripts/workspace-rp02-d0/nachweise/sync-5fac559a/inventar.json',
]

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

const inventar = JSON.parse(readFileSync(resolve(ausgabe, 'inventar.json'), 'utf8'))
const hashes = JSON.parse(readFileSync(resolve(ausgabe, 'hashes.json'), 'utf8'))
const beispiel = JSON.parse(readFileSync(resolve(ausgabe, 'beispiel-rundreise.json'), 'utf8'))
const historischesBeispiel = readFileSync(resolve(hier, 'beispiel-rundreise.json'), 'utf8')
const syncBeispiel = readFileSync(resolve(ausgabe, 'beispiel-rundreise.json'), 'utf8')

if (!beispiel.kennzeichnung.startsWith('SYNTHETISCHES BEISPIEL')) throw new Error('Beispiel ohne Kennzeichnung.')
if (beispiel.reise.stages.some((etappe) => etappe.latitude !== null || etappe.longitude !== null)) {
  throw new Error('Beispiel trägt Koordinaten.')
}
if (historischesBeispiel !== syncBeispiel) throw new Error('Synthetisches Beispiel ist nicht mehr fachlich gleich.')
if (!hashes.nullBestandsdateienDurchDiesenAuftragGeaendert) throw new Error('Bestandsdateien oder historische Evidence wurden geändert.')
if (!inventar.rp01.mainBestand.inDeinerReiseAufMain) throw new Error('RP-01 «In deiner Reise» fehlt auf der Zielbasis.')
if (Object.keys(hashes.hashDeltas).length !== 0) throw new Error('Unerwartete Hash-Deltas gegen die vorige Basis.')

const historischeBlobs = Object.fromEntries(HISTORISCH.map((pfad) => {
  const erwartet = execFileSync('git', ['rev-parse', `${AUSGANGS_HEAD}:${pfad}`], { cwd: wurzel, encoding: 'utf8' }).trim()
  const aktuell = execFileSync('git', ['hash-object', pfad], { cwd: wurzel, encoding: 'utf8' }).trim()
  return [pfad, { erwartet, aktuell, gleich: erwartet === aktuell }]
}))
if (Object.values(historischeBlobs).some((eintrag) => !eintrag.gleich)) {
  throw new Error('Historische Evidence weicht vom Ausgangs-Head ab.')
}

const bericht = {
  nachweis: 'workspace-rp02-d0-sync-2',
  diagnose: true,
  produktimplementierung: false,
  rp02P2: false,
  providerAufrufe: false,
  datenmigration: false,
  chf: 0,
  zielbasis: '033f8d486eaf504e934c73394c66f58e3994295d',
  vorigeBasis: '5fac559aa4b5518e31669dc6235618b06bfac33a',
  hashes: hashes.nullBestandsdateienDurchDiesenAuftragGeaendert,
  inventarLuecken: inventar.luecken,
  rp01Main: inventar.rp01.mainBestand,
  hashDeltas: hashes.hashDeltas,
  geschuetzteBlobs: Object.keys(hashes.geschuetzt).length,
  historischeEvidence: historischeBlobs,
  beispielTage: beispiel.reise.days.length,
  beispielFachlichUnveraendert: true,
}

mkdirSync(ausgabe, { recursive: true })
writeFileSync(resolve(ausgabe, 'bericht.json'), `${JSON.stringify(bericht, null, 2)}\n`)
console.log(JSON.stringify(bericht, null, 2))
