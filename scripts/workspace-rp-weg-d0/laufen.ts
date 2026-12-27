// Reproduzierbarer Diagnoselauf für RP-WEG-D0.
// Aufruf: node --import tsx scripts/workspace-rp-weg-d0/laufen.ts

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { wegDiagnoseLesen } from './diagnose'
import {
  bestaetigteBuchung,
  fehlendeWegezeit,
  fehlenderOrt,
  gleichnamigeOrte,
  leererReisetag,
  nachtflug,
  nachtzug,
  offeneUndMehrdeutigeStrecke,
  zweiStoppsBekannteOrte,
} from './fixture'
import { alleGegenproben } from './gegenproben'
import { inventarLesen } from './inventar'

const szenarien = {
  bekannt: zweiStoppsBekannteOrte(),
  fehlenderOrt: fehlenderOrt(),
  leer: leererReisetag(),
  gleichnamig: gleichnamigeOrte(),
  nachtzug: nachtzug(),
  nachtflug: nachtflug(),
  buchung: bestaetigteBuchung(),
  offen: offeneUndMehrdeutigeStrecke(),
  wegezeit: fehlendeWegezeit(),
}

const inventar = inventarLesen()
const gegenproben = alleGegenproben()
const diagnosen = Object.fromEntries(
  Object.entries(szenarien).map(([name, reise]) => [name, wegDiagnoseLesen(reise)]),
)

const bericht = {
  zustand: 'DIAGNOSE_ONLY',
  inventar,
  gegenproben,
  diagnosen,
}

const ziel = join(process.cwd(), 'scripts/workspace-rp-weg-d0/nachweis-lauf.json')
mkdirSync(join(process.cwd(), 'scripts/workspace-rp-weg-d0'), { recursive: true })
writeFileSync(ziel, `${JSON.stringify(bericht, null, 2)}\n`)

for (const probe of gegenproben) {
  console.log(`${probe.bestanden ? 'PASS' : 'FAIL'}  ${probe.nummer} ${probe.name} – ${probe.beobachtung}`)
}

const fehlgeschlagen = gegenproben.filter((probe) => !probe.bestanden)
if (fehlgeschlagen.length > 0) {
  console.error(`RP-WEG-D0 Gegenproben fehlgeschlagen: ${fehlgeschlagen.map((probe) => probe.nummer).join(', ')}`)
  process.exitCode = 1
} else {
  console.log('RP-WEG-D0: 8/8 Gegenproben bestanden.')
}
