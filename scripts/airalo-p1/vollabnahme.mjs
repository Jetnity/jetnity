#!/usr/bin/env node
// Lokale AIRALO-P1-Vollabnahme. Ohne Chromium oder WebKit schlägt der Lauf fehl.

import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, webkit } from 'playwright'

const out = process.argv[2] || '/opt/cursor/artifacts/airalo-p1-r1'
mkdirSync(out, { recursive: true })

const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const tree = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim()

async function version(name, starten) {
  const browser = await starten()
  const wert = browser.version()
  await browser.close()
  return { name, version: wert }
}

const browser = [
  await version('chromium', () => chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })),
  await version('webkit', () => webkit.launch({ headless: true })),
]

const lauf = spawnSync(
  process.execPath,
  ['--import', './scripts/server-only-test-register.mjs', '--import', 'tsx', '--test', '--test-reporter=tap', 'lib/trips/airalo-p1/browser.test.ts'],
  { encoding: 'utf8', env: { ...process.env, CI: '', GITHUB_ACTIONS: '' } },
)

writeFileSync(join(out, 'browser-tap.log'), `${lauf.stdout ?? ''}${lauf.stderr ?? ''}`)
writeFileSync(join(out, 'laufidentitaet.json'), JSON.stringify({
  head,
  tree,
  ci: false,
  browser,
  exitCode: lauf.status,
}, null, 2))

const tap = `${lauf.stdout ?? ''}`
const matrix = [...tap.matchAll(/^\s*(ok|not ok) \d+ - (chromium|webkit) \d+px (light|dark):/gm)]
const skip = [...tap.matchAll(/# SKIP/g)]
if (lauf.status !== 0 || matrix.length !== 16 || matrix.some((eintrag) => eintrag[1] !== 'ok') || skip.length !== 0) {
  console.error('Vollmatrix nicht 16/16 PASS ohne SKIP')
  process.exit(1)
}

console.log(JSON.stringify({ ok: true, head, tree, matrix: matrix.length, skip: skip.length, browser }, null, 2))
