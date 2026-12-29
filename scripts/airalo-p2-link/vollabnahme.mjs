#!/usr/bin/env node
// Lokale AIRALO-P2-Vollabnahme. Ohne Chromium oder WebKit schlägt der Lauf fehl.

import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, webkit } from 'playwright'

const out = process.argv[2] || '/opt/cursor/artifacts/airalo-p2-link'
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
  ['--import', './scripts/server-only-test-register.mjs', '--import', 'tsx', '--test', '--test-reporter=tap', 'lib/trips/airalo-p2-link/browser.test.ts'],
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

if (lauf.status !== 0) {
  console.error('Vollabnahme fehlgeschlagen')
  process.exit(1)
}

console.log(JSON.stringify({ ok: true, head, tree, browser }, null, 2))
