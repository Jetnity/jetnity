import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : fallback
}
const httpPort = Number(arg('--http-port', '3970'))
const httpsPort = Number(arg('--https-port', '3971'))
const outDir = arg('--out', 'scripts/workspace-stay22-audit-r1/nachweise/r3')
const skipBuild = process.argv.includes('--skip-build')
const cases = [
  ['Desktop Chromium', `http://127.0.0.1:${httpPort}`],
  ['Mobile Chromium', `http://127.0.0.1:${httpPort}`],
  ['iPhone WebKit', `https://127.0.0.1:${httpsPort}`],
  ['Small mobile Chromium', `http://127.0.0.1:${httpPort}`],
]
const protectedFiles = [
  'components/trips/organisieren/Hotelsuche.tsx',
  'components/trips/organisieren/Stay22Ergebnisse.tsx',
  'components/trips/organisieren/auswahl/Suchkalender.tsx',
  'components/trips/organisieren/suchleiste/Suchpopover.tsx',
  'components/trips/reiseplan/Aufenthalt.tsx',
  'lib/providers/stay22/suche.ts',
  'docs/ACTIVE_WORK_STATUS.md',
  'ROADMAP.md',
  'DESIGN_SYSTEM.md',
  'DECISIONS.md',
]
const sha256 = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const git = cmd => spawnSync('git', cmd, { encoding: 'utf8' }).stdout.trim()
const isolatedEnv = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:9',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'local-stay22-audit-placeholder',
  NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${httpPort}`,
  NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${httpPort}`,
  NEXT_PUBLIC_ALLOW_INDEXING: 'false',
  NEXT_TELEMETRY_DISABLED: '1',
  NODE_OPTIONS: '--max-old-space-size=4096',
}
for (const key of ['SUPABASE_ACCESS_TOKEN', 'SUPABASE_PROJECT_REF', 'SUPABASE_SERVICE_ROLE_KEY', 'DATABASE_URL']) delete isolatedEnv[key]

function fetchText(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? httpsRequest : httpRequest
    const req = lib(url, { rejectUnauthorized: false }, res => {
      const chunks = []
      res.on('data', chunk => chunks.push(chunk))
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }))
    })
    req.on('error', reject)
    req.end()
  })
}

async function waitFor(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetchText(url)
      if (res.status && res.status < 500) return res
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  throw new Error(`server not ready: ${url}`)
}

mkdirSync(outDir, { recursive: true })
const startedAt = new Date().toISOString()
if (!skipBuild) {
  const build = spawnSync('npm', ['run', 'build'], { encoding: 'utf8', env: isolatedEnv })
  writeFileSync(`${outDir}/build.log`, `${build.stdout}${build.stderr}`)
  if (build.status !== 0) {
    console.error(build.stdout, build.stderr)
    process.exit(build.status ?? 1)
  }
}
const buildId = readFileSync('.next/BUILD_ID', 'utf8').trim()
const server = spawn('npx', ['next', 'start', '--hostname', '127.0.0.1', '--port', String(httpPort)], {
  env: isolatedEnv,
  detached: true,
  stdio: 'ignore',
})
let tls = null
const stop = child => {
  if (!child?.pid) return
  try { process.kill(-child.pid, 'SIGTERM') } catch { try { child.kill('SIGTERM') } catch {} }
}
try {
  await waitFor(`http://127.0.0.1:${httpPort}/reisen`)
  const served = await fetchText(`http://127.0.0.1:${httpPort}/_next/static/${buildId}/_buildManifest.js`)
  if (served.status !== 200) throw new Error(`served build ${buildId} not found`)
  const certDir = arg('--cert-dir', '/tmp/stay22-audit-r1/tls')
  tls = spawn(process.execPath, ['scripts/premium-redesign-a/tls-proxy.mjs', String(httpsPort), String(httpPort), certDir], {
    detached: true,
    stdio: 'ignore',
  })
  await waitFor(`https://127.0.0.1:${httpsPort}/reisen`)
  const bindung = {
    startedAt,
    head: git(['rev-parse', 'HEAD']),
    tree: git(['rev-parse', 'HEAD^{tree}']),
    buildId,
    servedBuildId: buildId,
    servedManifestStatus: served.status,
    scriptSha256: sha256('scripts/stay22-browser.mjs'),
    fixture: {
      id: 'trip-stay22-browser',
      storageKey: 'jetnity:reise:v3',
      endDateOffsetDays: 18,
      stages: ['bkk', 'near', 'far'],
    },
    http: `http://127.0.0.1:${httpPort}`,
    https: `https://127.0.0.1:${httpsPort}`,
    protectedHashes: Object.fromEntries(protectedFiles.map(file => [file, sha256(file)])),
  }
  const results = []
  for (const [label, base] of cases) {
    const started = Date.now()
    const run = spawnSync(process.execPath, ['scripts/stay22-browser.mjs', base], {
      encoding: 'utf8',
      env: { ...isolatedEnv, STAY22_BROWSER_CASE: label },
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
    const slug = label.replaceAll(' ', '-').toLowerCase()
    writeFileSync(`${outDir}/${slug}.log`, `${run.stdout}${run.stderr}`)
    writeFileSync(`${outDir}/${slug}.json`, JSON.stringify({ ...entry, bindung: { head: bindung.head, buildId, scriptSha256: bindung.scriptSha256 } }, null, 2) + '\n')
    console.log(`${label}: ${entry.status} (${entry.ms} ms)`)
    if (run.status !== 0) {
      writeFileSync(`${outDir}/matrix.json`, JSON.stringify({ bindung, results }, null, 2) + '\n')
      process.exit(run.status ?? 1)
    }
  }
  const gegenStarted = Date.now()
  const gegen = spawnSync(process.execPath, ['scripts/stay22-browser.mjs', `http://127.0.0.1:${httpPort}`], {
    encoding: 'utf8',
    env: { ...isolatedEnv, STAY22_BROWSER_CASE: 'gegenprobe', STAY22_GEGENPROBE: '1' },
  })
  const gegenprobe = {
    status: gegen.status === 0 ? 'PASS' : 'FAIL',
    ms: Date.now() - gegenStarted,
    stdout: gegen.stdout,
    stderr: gegen.stderr,
  }
  writeFileSync(`${outDir}/gegenprobe.log`, `${gegen.stdout}${gegen.stderr}`)
  writeFileSync(`${outDir}/gegenprobe.json`, JSON.stringify(gegenprobe, null, 2) + '\n')
  console.log(`Gegenprobe: ${gegenprobe.status} (${gegenprobe.ms} ms)`)
  if (gegen.status !== 0) process.exit(gegen.status ?? 1)
  writeFileSync(`${outDir}/matrix.json`, JSON.stringify({ bindung, results, gegenprobe }, null, 2) + '\n')
  writeFileSync(`${outDir}/hashes.json`, JSON.stringify({ protectedCount: protectedFiles.length, hashes: bindung.protectedHashes }, null, 2) + '\n')
} finally {
  stop(server)
  stop(tls)
}
