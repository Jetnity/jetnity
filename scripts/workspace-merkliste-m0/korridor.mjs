#!/usr/bin/env node
/**
 * MERKLISTE-M0-SYNC-1: no tracked file from the new main may change.
 * Writes only to nachweise/sync-5fac559a/.
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'nachweise/sync-5fac559a')
const BASIS = '5fac559aa4b5518e31669dc6235618b06bfac33a'
const SYNC_KORRIDOR = [
  'docs/WORKSPACE_MERKLISTE_M0_2026-12-27.md',
  'scripts/workspace-merkliste-m0/hashes.mjs',
  'scripts/workspace-merkliste-m0/inventar.mjs',
  'scripts/workspace-merkliste-m0/korridor.mjs',
  'scripts/workspace-merkliste-m0/nachweise/sync-5fac559a/',
]

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

function diagnoseDatei(pfad) {
  return pfad === 'docs/WORKSPACE_MERKLISTE_M0_2026-12-27.md' || pfad.startsWith('scripts/workspace-merkliste-m0/')
}

function syncErlaubt(pfad) {
  return SYNC_KORRIDOR.some((eintrag) => pfad === eintrag || pfad.startsWith(eintrag))
}

const originMain = git(['rev-parse', 'origin/main'])
if (originMain !== BASIS) {
  throw new Error(`origin/main ist ${originMain}, erwartet ${BASIS}`)
}

const gegenMain = git(['diff', '--name-only', BASIS]).split('\n').filter(Boolean)
const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)
const gegenMainAlle = [...new Set([...gegenMain, ...untracked])]
const fremdGegenMain = gegenMainAlle.filter((p) => !diagnoseDatei(p))

const mergeHead = git(['rev-parse', 'HEAD'])
const seitMerge = git(['diff', '--name-only', mergeHead]).split('\n').filter(Boolean)
const seitMergeAlle = [...new Set([...seitMerge, ...untracked])]
const fremdSeitMerge = seitMergeAlle.filter((p) => !syncErlaubt(p))

const nachweis = {
  basis: BASIS,
  originMain,
  gegenMain: gegenMainAlle.sort(),
  fremdGegenMain,
  seitMerge: seitMergeAlle.sort(),
  fremdSeitMerge,
  ok: fremdGegenMain.length === 0 && fremdSeitMerge.length === 0,
}
mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'korridor.json'), JSON.stringify(nachweis, null, 2) + '\n')
if (!nachweis.ok) {
  throw new Error(`Schreibkorridor verletzt: ${[...fremdGegenMain, ...fremdSeitMerge].join(', ')}`)
}
console.log(`Korridor: ${gegenMainAlle.length} Diagnosepfade gegenüber main, Sync-Änderungen nur im Sync-Korridor.`)
