import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : fallback
}
const http = arg('--http', 'http://127.0.0.1:3970')
const https = arg('--https', 'https://127.0.0.1:3971')
const cases = [
  ['Desktop Chromium', http],
  ['Mobile Chromium', http],
  ['iPhone WebKit', https],
  ['Small mobile Chromium', http],
]
mkdirSync('scripts/workspace-stay22-audit-r1/nachweise', { recursive: true })
const results = []
for (const [label, base] of cases) {
  const started = Date.now()
  const run = spawnSync(process.execPath, ['scripts/stay22-browser.mjs', base], {
    encoding: 'utf8',
    env: { ...process.env, STAY22_BROWSER_CASE: label },
  })
  const entry = {
    label,
    base,
    status: run.status === 0 ? 'PASS' : 'FAIL',
    ms: Date.now() - started,
    stdout: run.stdout,
    stderr: run.stderr,
  }
  results.push(entry)
  writeFileSync(`scripts/workspace-stay22-audit-r1/nachweise/${label.replaceAll(' ', '-').toLowerCase()}.log`, `${run.stdout}${run.stderr}`)
  console.log(`${label}: ${entry.status} (${entry.ms} ms)`)
  if (run.status !== 0) {
    writeFileSync('scripts/workspace-stay22-audit-r1/nachweise/matrix.json', JSON.stringify({ results }, null, 2) + '\n')
    process.exit(run.status ?? 1)
  }
}
writeFileSync('scripts/workspace-stay22-audit-r1/nachweise/matrix.json', JSON.stringify({ results }, null, 2) + '\n')
