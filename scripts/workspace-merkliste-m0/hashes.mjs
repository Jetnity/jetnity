#!/usr/bin/env node
/**
 * MERKLISTE-M0: prove that no existing tracked file changed versus origin/main.
 * New files may exist only in the write corridor.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'nachweise')
const BASIS = 'e14cdfabc550455be0147c3cf0ac73938a8a38d3'
const KORRIDOR = [
  'docs/WORKSPACE_MERKLISTE_M0_2026-12-27.md',
  'scripts/workspace-merkliste-m0/',
]

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

function erlaubt(pfad) {
  return pfad === KORRIDOR[0] || pfad.startsWith(KORRIDOR[1])
}

const kopf = git(['rev-parse', 'HEAD'])
const originMain = git(['rev-parse', 'origin/main'])
if (originMain !== BASIS) {
  throw new Error(`origin/main ist ${originMain}, erwartet ${BASIS}`)
}

const geaendert = git(['diff', '--name-only', BASIS]).split('\n').filter(Boolean)
const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)
const fremdGeaendert = geaendert.filter((p) => !erlaubt(p))
const fremdNeu = untracked.filter((p) => !erlaubt(p))
if (fremdGeaendert.length || fremdNeu.length) {
  throw new Error(`Schreibkorridor verletzt: ${[...fremdGeaendert, ...fremdNeu].join(', ')}`)
}

const bestand = git(['ls-tree', '-r', '--name-only', BASIS]).split('\n').filter(Boolean)
const hashes = []
for (const pfad of bestand) {
  const blobMain = git(['rev-parse', `${BASIS}:${pfad}`])
  const abs = join(ROOT, pfad)
  if (!existsSync(abs)) throw new Error(`Bestandsdatei fehlt im Arbeitsbaum: ${pfad}`)
  const inhalt = readFileSync(abs)
  const blobArbeit = createHash('sha1').update(`blob ${inhalt.length}\0`).update(inhalt).digest('hex')
  if (blobArbeit !== blobMain) throw new Error(`Bestandsdatei verändert: ${pfad}`)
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
]

const nachweis = {
  basis: BASIS,
  originMain,
  head: kopf,
  bestehendeDateien: bestand.length,
  unveraendert: hashes.length,
  geschuetzt: geschuetzt.map((pfad) => {
    const eintrag = hashes.find((h) => h.pfad === pfad)
    if (!eintrag) throw new Error(`Geschützte Datei nicht im Bestand: ${pfad}`)
    return eintrag
  }),
}

mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'hashes.json'), JSON.stringify(nachweis, null, 2) + '\n')
writeFileSync(
  join(OUT, 'hashes-geschuetzt.txt'),
  nachweis.geschuetzt.map((h) => `${h.blob}  ${h.pfad}`).join('\n') + '\n',
)
console.log(`Hashes: ${hashes.length} Bestandsdateien unverändert gegenüber ${BASIS}.`)
