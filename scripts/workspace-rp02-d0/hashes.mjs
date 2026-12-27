#!/usr/bin/env node
// Nachweis: 0 Bestandsdateien gegenüber dem Exact-Head geändert.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const BASIS = 'e14cdfabc550455be0147c3cf0ac73938a8a38d3'
const KORRIDOR = [/^docs\/WORKSPACE_RP02_D0_2026-12-27\.md$/, /^scripts\/workspace-rp02-d0\//]
const GESCHUETZT = [
  'types/trips.ts',
  'lib/trips/reiseplan.ts',
  'lib/trips/aufenthalt.ts',
  'lib/trips/etappen-tagesagenda.ts',
  'lib/trips/trip-plan-premium-experience-4.ts',
  'lib/trips/trip-timeline-core-1.ts',
  'lib/trips/n12-chronology-1/laeufe.ts',
  'lib/trips/manuelle-reisedaten.ts',
  'lib/trips/buchung.ts',
  'lib/trips/trip-plan-integrated/manual.ts',
  'lib/maps/trip-map.ts',
  'lib/mobility/kanten.ts',
  'components/trips/TripWorkspacePlan.tsx',
  'components/trips/TripWorkspace.tsx',
  'components/trips/reiseplan/Tagesleiste.tsx',
  'components/trips/reiseplan/Tagesansicht.tsx',
  'components/trips/reiseplan/Aufenthalt.tsx',
  'components/trips/reiseplan/EtappenTage.tsx',
  'components/trips/reiseplan/Route.tsx',
  'components/trips/reiseplan/Strecke.tsx',
  'components/trips/reiseplan/PlanEintrag.tsx',
  'components/trips/reiseplan/PlanRahmen.tsx',
  'components/trips/reiseplan/etappen.css',
  'components/workspace/WorkspaceShell.tsx',
  'components/workspace/workspace.css',
  'docs/ACTIVE_WORK_STATUS.md',
  'package.json',
  'AGENTS.md',
  'next-env.d.ts',
]

const git = (...args) => execFileSync('git', args, { cwd: wurzel, encoding: 'utf8' }).trim()

const kopf = git('rev-parse', 'HEAD')
const basis = git('rev-parse', BASIS)
if (basis !== BASIS) throw new Error(`Basis ${BASIS} ist nicht auflösbar.`)

const geaendert = git('diff', '--name-only', BASIS).split('\n').filter(Boolean)
const untracked = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean)
const ausserhalb = [...geaendert, ...untracked].filter((pfad) => !KORRIDOR.some((regel) => regel.test(pfad)))

const hashes = Object.fromEntries(GESCHUETZT.map((pfad) => {
  const erwartet = git('rev-parse', `${BASIS}:${pfad}`)
  const aktuell = git('hash-object', pfad)
  return [pfad, { basis: erwartet, arbeitsbaum: aktuell, gleich: erwartet === aktuell }]
}))

const abweichend = Object.entries(hashes).filter(([, wert]) => !wert.gleich).map(([pfad]) => pfad)
const bericht = {
  nachweis: 'workspace-rp02-d0-hashes',
  basis: BASIS,
  kopf,
  geschuetzt: hashes,
  geaenderteBestandsdateien: geaendert.filter((pfad) => !KORRIDOR.some((regel) => regel.test(pfad))),
  ausserhalbKorridor: ausserhalb,
  abweichendeGeschuetzteHashes: abweichend,
  nullBestandsdateienGeaendert: ausserhalb.length === 0 && abweichend.length === 0,
}

writeFileSync(resolve(wurzel, 'scripts/workspace-rp02-d0/hashes.json'), `${JSON.stringify(bericht, null, 2)}\n`)
if (!bericht.nullBestandsdateienGeaendert) {
  console.error(JSON.stringify(bericht, null, 2))
  process.exit(1)
}
console.log(JSON.stringify({ nachweis: bericht.nachweis, nullBestandsdateienGeaendert: true, geschuetzt: GESCHUETZT.length }, null, 2))
