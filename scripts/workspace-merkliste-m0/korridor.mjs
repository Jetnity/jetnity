#!/usr/bin/env node
/**
 * MERKLISTE-M0: write-corridor check against origin/main.
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'nachweise')
const BASIS = 'e14cdfabc550455be0147c3cf0ac73938a8a38d3'

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

function erlaubt(pfad) {
  return pfad === 'docs/WORKSPACE_MERKLISTE_M0_2026-12-27.md' || pfad.startsWith('scripts/workspace-merkliste-m0/')
}

const gegenMain = git(['diff', '--name-only', BASIS]).split('\n').filter(Boolean)
const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)
const alle = [...new Set([...gegenMain, ...untracked])]
const fremd = alle.filter((p) => !erlaubt(p))
const nachweis = {
  basis: BASIS,
  head: git(['rev-parse', 'HEAD']),
  dateien: alle.sort(),
  fremd,
  ok: fremd.length === 0,
}
mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'korridor.json'), JSON.stringify(nachweis, null, 2) + '\n')
if (!nachweis.ok) {
  throw new Error(`Schreibkorridor verletzt: ${fremd.join(', ')}`)
}
console.log(`Korridor: ${alle.length} Pfade, alle im erlaubten Korridor.`)
