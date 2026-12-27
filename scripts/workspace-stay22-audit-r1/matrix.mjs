import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : fallback
}
const http = arg('--http', 'http://127.0.0.1:3970')
const https = arg('--https', 'https://127.0.0.1:3971')
const outDir = arg('--out', 'scripts/workspace-stay22-audit-r1/nachweise/r2')
const cases = [
  ['Desktop Chromium', http],
  ['Mobile Chromium', http],
  ['iPhone WebKit', https],
  ['Small mobile Chromium', http],
]
const sha256 = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const git = cmd => spawnSync('git', cmd, { encoding: 'utf8' }).stdout.trim()
mkdirSync(outDir, { recursive: true })
const bindung = {
  head: git(['rev-parse', 'HEAD']),
  tree: git(['rev-parse', 'HEAD^{tree}']),
  buildId: readFileSync('.next/BUILD_ID', 'utf8').trim(),
  scriptSha256: sha256('scripts/stay22-browser.mjs'),
  fixture: {
    id: 'trip-stay22-browser',
    endDateOffsetDays: 18,
    stages: ['bkk', 'near', 'far'],
  },
  http,
  https,
}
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
  writeFileSync(`${outDir}/${label.replaceAll(' ', '-').toLowerCase()}.log`, `${run.stdout}${run.stderr}`)
  console.log(`${label}: ${entry.status} (${entry.ms} ms)`)
  if (run.status !== 0) {
    writeFileSync(`${outDir}/matrix.json`, JSON.stringify({ bindung, results }, null, 2) + '\n')
    process.exit(run.status ?? 1)
  }
}
writeFileSync(`${outDir}/matrix.json`, JSON.stringify({ bindung, results }, null, 2) + '\n')
