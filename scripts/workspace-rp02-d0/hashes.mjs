#!/usr/bin/env node
// RP-02-D0-SYNC-2: Hash-Pins gegen die neue Zielbasis.
// Historische Evidence inklusive nachweise/sync-5fac559a bleibt unverändert.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const HISTORISCH = 'e14cdfabc550455be0147c3cf0ac73938a8a38d3'
const VORIGE_BASIS = '5fac559aa4b5518e31669dc6235618b06bfac33a'
const BASIS = '033f8d486eaf504e934c73394c66f58e3994295d'
const AUSGANGS_HEAD = 'd7e0f1d47401b3be40128e23b353f4bc46a39be4'
const AUSGABE = resolve(wurzel, 'scripts/workspace-rp02-d0/nachweise/sync-033f8d48')
const KORRIDOR = [
  /^docs\/WORKSPACE_RP02_D0_2026-12-27\.md$/,
  /^scripts\/workspace-rp02-d0\/hashes\.mjs$/,
  /^scripts\/workspace-rp02-d0\/inventar\.mjs$/,
  /^scripts\/workspace-rp02-d0\/nachweis\.mjs$/,
  /^scripts\/workspace-rp02-d0\/beispiel\.mjs$/,
  /^scripts\/workspace-rp02-d0\/nachweise\/sync-033f8d48\//,
]
const HISTORISCH_UNVERAENDERT = [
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
  'components/trips/reiseplan/InDeinerReise.tsx',
  'components/trips/organisieren/Organisieren.tsx',
  'components/workspace/WorkspaceShell.tsx',
  'components/workspace/workspace.css',
  'docs/ACTIVE_WORK_STATUS.md',
  'package.json',
  'AGENTS.md',
  'next-env.d.ts',
]

const git = (...args) => execFileSync('git', args, { cwd: wurzel, encoding: 'utf8' }).trim()
const blob = (rev, pfad) => {
  try {
    return execFileSync('git', ['rev-parse', `${rev}:${pfad}`], { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return null
  }
}
const arbeitsbaumBlob = (pfad) => {
  try {
    return execFileSync('git', ['hash-object', pfad], { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return null
  }
}

const kopf = git('rev-parse', 'HEAD')
if (git('rev-parse', BASIS) !== BASIS) throw new Error(`Zielbasis ${BASIS} ist nicht auflösbar.`)
if (git('rev-parse', VORIGE_BASIS) !== VORIGE_BASIS) throw new Error(`Vorige Basis ${VORIGE_BASIS} ist nicht auflösbar.`)
if (git('rev-parse', HISTORISCH) !== HISTORISCH) throw new Error(`Historische Basis ${HISTORISCH} ist nicht auflösbar.`)
try {
  execFileSync('git', ['merge-base', '--is-ancestor', BASIS, 'HEAD'], { cwd: wurzel })
} catch {
  throw new Error(`HEAD enthält die Zielbasis ${BASIS} nicht.`)
}

const hashes = Object.fromEntries(GESCHUETZT.map((pfad) => {
  const historisch = blob(HISTORISCH, pfad)
  const vorigeBasis = blob(VORIGE_BASIS, pfad)
  const basis = blob(BASIS, pfad)
  const arbeitsbaum = arbeitsbaumBlob(pfad)
  return [pfad, {
    historisch,
    vorigeBasis,
    basis,
    arbeitsbaum,
    gleichBasis: basis === arbeitsbaum,
    deltaGegenVorigeBasis: vorigeBasis === basis ? 'unveraendert' : vorigeBasis === null ? 'neu-auf-main' : 'geaendert-auf-main',
    deltaGegenHistorisch: historisch === basis ? 'unveraendert' : historisch === null ? 'neu-auf-main' : 'geaendert-auf-main',
  }]
}))

const historisch = Object.fromEntries(HISTORISCH_UNVERAENDERT.map((pfad) => {
  const erwartet = blob(AUSGANGS_HEAD, pfad)
  const aktuell = arbeitsbaumBlob(pfad)
  return [pfad, { ausgangsHead: erwartet, arbeitsbaum: aktuell, gleich: erwartet === aktuell }]
}))

const abweichend = Object.entries(hashes).filter(([, wert]) => !wert.gleichBasis).map(([pfad]) => pfad)
const historischeAbweichung = Object.entries(historisch).filter(([, wert]) => !wert.gleich).map(([pfad]) => pfad)
const untracked = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean)
const gegenAusgangsHead = git('diff', '--name-only', AUSGANGS_HEAD).split('\n').filter(Boolean)
const ausserhalb = [...gegenAusgangsHead, ...untracked].filter((pfad) => {
  if (KORRIDOR.some((regel) => regel.test(pfad))) return false
  // Main-Sync bringt Main-Dateien; dieser Auftrag darf sie nicht zusätzlich ändern.
  return blob(BASIS, pfad) !== arbeitsbaumBlob(pfad)
})

const bericht = {
  nachweis: 'workspace-rp02-d0-sync-2-hashes',
  historischeBasis: HISTORISCH,
  vorigeBasis: VORIGE_BASIS,
  zielbasis: BASIS,
  ausgangsHead: AUSGANGS_HEAD,
  kopf,
  geschuetzt: hashes,
  historischeEvidence: historisch,
  hashDeltas: Object.fromEntries(Object.entries(hashes).filter(([, wert]) => wert.deltaGegenVorigeBasis !== 'unveraendert').map(([pfad, wert]) => [pfad, wert])),
  abweichendeGeschuetzteHashes: abweichend,
  historischeEvidenceVeraendert: historischeAbweichung,
  ausserhalbKorridor: ausserhalb,
  nullBestandsdateienDurchDiesenAuftragGeaendert: ausserhalb.length === 0 && abweichend.length === 0 && historischeAbweichung.length === 0,
}

mkdirSync(AUSGABE, { recursive: true })
writeFileSync(resolve(AUSGABE, 'hashes.json'), `${JSON.stringify(bericht, null, 2)}\n`)
if (!bericht.nullBestandsdateienDurchDiesenAuftragGeaendert) {
  console.error(JSON.stringify(bericht, null, 2))
  process.exit(1)
}
console.log(JSON.stringify({
  nachweis: bericht.nachweis,
  zielbasis: BASIS,
  deltas: Object.keys(bericht.hashDeltas).length,
  historischeEvidenceUnveraendert: true,
}, null, 2))
