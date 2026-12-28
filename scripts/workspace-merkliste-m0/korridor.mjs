#!/usr/bin/env node
/**
 * MERKLISTE-M0-SYNC-2: no tracked file from the new main may change.
 * Writes only to nachweise/sync-1fd7803c/. Delta is bound to fixed SHAs.
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'nachweise/sync-1fd7803c')
const BASIS = '1fd7803ca547f86f4025fe38d3e5808938a61878'
const MERGE_COMMIT = '306d4cda13cd50c55ff4d0a8d5a8de9bcaf6ca62'
const AUSGANGS_HEAD = '01f2469c80c3d469e5069d76563c1d5e12ecd1b2'
const SYNC_KORRIDOR = [
  'docs/WORKSPACE_MERKLISTE_M0_2026-12-27.md',
  'scripts/workspace-merkliste-m0/hashes.mjs',
  'scripts/workspace-merkliste-m0/inventar.mjs',
  'scripts/workspace-merkliste-m0/korridor.mjs',
  'scripts/workspace-merkliste-m0/nachweise/sync-1fd7803c/',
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

const seitMerge = git(['diff', '--name-only', MERGE_COMMIT]).split('\n').filter(Boolean)
const seitMergeAlle = [...new Set([...seitMerge, ...untracked])]
const fremdSeitMerge = seitMergeAlle.filter((p) => !syncErlaubt(p))

const nachweis = {
  basis: BASIS,
  originMain,
  ausgangsHead: AUSGANGS_HEAD,
  mergeCommit: MERGE_COMMIT,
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
