#!/usr/bin/env node
/**
 * MERKLISTE-M0-SYNC-2: prove that no tracked file from the new main changed.
 * Writes only to nachweise/sync-1fd7803c/. Historical hashes stay unchanged.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'nachweise/sync-1fd7803c')
const BASIS = '1fd7803ca547f86f4025fe38d3e5808938a61878'
const ALTBASIS = '5fac559aa4b5518e31669dc6235618b06bfac33a'
const HISTORISCH_M0 = '4845ac6350a53a06f2b33485d98d08ccbb605b7c'
const HISTORISCH_SYNC1 = '01f2469c80c3d469e5069d76563c1d5e12ecd1b2'
const MERGE_COMMIT = '306d4cda13cd50c55ff4d0a8d5a8de9bcaf6ca62'

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

function blobVon(rev, pfad) {
  try {
    return git(['rev-parse', `${rev}:${pfad}`])
  } catch {
    return null
  }
}

function arbeitsBlob(pfad) {
  const inhalt = readFileSync(join(ROOT, pfad))
  return createHash('sha1').update(`blob ${inhalt.length}\0`).update(inhalt).digest('hex')
}

const originMain = git(['rev-parse', 'origin/main'])
if (originMain !== BASIS) {
  throw new Error(`origin/main ist ${originMain}, erwartet ${BASIS}`)
}

const bestand = git(['ls-tree', '-r', '--name-only', BASIS]).split('\n').filter(Boolean)
const hashes = []
for (const pfad of bestand) {
  const blobMain = git(['rev-parse', `${BASIS}:${pfad}`])
  const abs = join(ROOT, pfad)
  if (!existsSync(abs)) throw new Error(`Bestandsdatei fehlt im Arbeitsbaum: ${pfad}`)
  if (arbeitsBlob(pfad) !== blobMain) throw new Error(`Bestandsdatei verändert: ${pfad}`)
  hashes.push({ pfad, blob: blobMain })
}

const geschuetzt = [
  'lib/saved-offers/actions.ts',
  'lib/saved-offers/contract.ts',
  'lib/saved-offers/reference.ts',
  'lib/saved-offers/aktivitaet.ts',
  'lib/saved-offers/evidence.ts',
  'lib/saved-offers/plan.ts',
  'lib/saved-offers/plan-actions.ts',
  'components/saved-offers/RentalHeart.tsx',
  'components/saved-offers/RentalHearts.tsx',
  'components/saved-offers/AktivitaetHerzen.tsx',
  'components/saved-offers/Merkherz.tsx',
  'components/saved-offers/MerklisteSeite.tsx',
  'components/saved-offers/SavedOffers.tsx',
  'components/saved-offers/ManualOffer.tsx',
  'components/trips/organisieren/Organisieren.tsx',
  'components/trips/organisieren/OrganisierenBestand.tsx',
  'components/trips/organisieren/Aktivitaeten.tsx',
  'components/trips/organisieren/Hotelsuche.tsx',
  'components/trips/organisieren/Stay22Ergebnisse.tsx',
  'components/trips/organisieren/Flugsuche.tsx',
  'components/trips/organisieren/fluege/Flugergebnisse.tsx',
  'components/trips/organisieren/omio/OmioVergleich.tsx',
  'components/trips/organisieren/omio/Fahrplan.tsx',
  'components/trips/rental/DiscoverCarsMietwagen.tsx',
  'components/trips/AktivitaetKarte.tsx',
  'components/trips/TwelveGoTimetable.tsx',
  'supabase/migrations/20261113173644_saved_offers.sql',
  'docs/ACTIVE_WORK_STATUS.md',
  'DECISIONS.md',
  'DESIGN_SYSTEM.md',
]

if (geschuetzt.length !== 30) throw new Error(`Erwartet 30 Hash-Pins, gefunden ${geschuetzt.length}`)

const deltas = geschuetzt.map((pfad) => {
  const alt = blobVon(ALTBASIS, pfad)
  const neu = blobVon(BASIS, pfad)
  if (!neu) throw new Error(`Geschützte Datei fehlt auf neuer Basis: ${pfad}`)
  return { pfad, alt, neu, unveraendert: alt === neu }
})

function pruefeHistorie(rev, pfade) {
  return pfade.map((pfad) => {
    const erwartet = blobVon(rev, pfad)
    if (!erwartet) throw new Error(`Historische Evidence fehlt auf ${rev}: ${pfad}`)
    if (arbeitsBlob(pfad) !== erwartet) throw new Error(`Historische Evidence verändert: ${pfad}`)
    return { pfad, blob: erwartet, quelle: rev }
  })
}

const historisch = [
  ...pruefeHistorie(HISTORISCH_M0, [
    'scripts/workspace-merkliste-m0/nachweise/inventar.json',
    'scripts/workspace-merkliste-m0/nachweise/hashes.json',
    'scripts/workspace-merkliste-m0/nachweise/hashes-geschuetzt.txt',
    'scripts/workspace-merkliste-m0/nachweise/korridor.json',
    'scripts/workspace-merkliste-m0/pruefen.mjs',
  ]),
  ...pruefeHistorie(HISTORISCH_SYNC1, [
    'scripts/workspace-merkliste-m0/nachweise/sync-5fac559a/inventar.json',
    'scripts/workspace-merkliste-m0/nachweise/sync-5fac559a/hashes.json',
    'scripts/workspace-merkliste-m0/nachweise/sync-5fac559a/hashes-geschuetzt.txt',
    'scripts/workspace-merkliste-m0/nachweise/sync-5fac559a/hash-deltas.txt',
    'scripts/workspace-merkliste-m0/nachweise/sync-5fac559a/korridor.json',
  ]),
]

const nachweis = {
  basis: BASIS,
  altbasis: ALTBASIS,
  originMain,
  mergeCommit: MERGE_COMMIT,
  ausgangsHead: HISTORISCH_SYNC1,
  bestehendeDateien: bestand.length,
  unveraendert: hashes.length,
  geschuetzt: deltas.map(({ pfad, neu }) => ({ pfad, blob: neu })),
  deltas,
  historischeEvidence: historisch,
}

mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'hashes.json'), JSON.stringify(nachweis, null, 2) + '\n')
writeFileSync(
  join(OUT, 'hashes-geschuetzt.txt'),
  nachweis.geschuetzt.map((h) => `${h.blob}  ${h.pfad}`).join('\n') + '\n',
)
writeFileSync(
  join(OUT, 'hash-deltas.txt'),
  deltas.map((d) => `${d.unveraendert ? 'UNCHANGED' : 'CHANGED'}  ${d.pfad}\n  alt ${d.alt}\n  neu ${d.neu}`).join('\n') + '\n',
)
console.log(`Hashes: ${hashes.length} Bestandsdateien unverändert gegenüber ${BASIS}.`)
