import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, lstatSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Bytes stay in the private archive. This process prints no path, no body and no digest.
const PINS = [
  { id: 'K4-01', bytes: 34105, sha256: '1f17baee7aea7bb6b17325c3daba69fd80448f1c42a8888085115dea2b9d2330' },
  { id: 'K4-02', bytes: 47183, sha256: '11184e0881997d3666dba1127c8daf319451cf6122cdfe7f4a52654960f406ae' },
  { id: 'K4-03', bytes: 340857, sha256: '2805c5f9cd76b1515514e2927de0b010d952cc0f763c724c3b43737e359fefcd' },
  { id: 'K4-04', bytes: 73207, sha256: '4e1ad093026eb66c8082a201e44c182341abde73519221df451f91b1bc77b58f' },
  { id: 'K4-06', bytes: 335916, sha256: '9a2fcb699857cbe5af73d35c399c6054a1f27de3f2f8029bb87b6919baf73e7c' },
  { id: 'K5-01', bytes: 282028, sha256: 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855' },
  { id: 'K5-02', bytes: 366035, sha256: '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6' },
  { id: 'K5-03', bytes: 196844, sha256: '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e' },
  { id: 'K6-01', bytes: 277931, sha256: '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b' },
  { id: 'K6-02', bytes: 5801920, sha256: 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2' },
]

const archive = process.env.OFFICIAL_TRUTH_K4_K6_ARCHIVE
if (!archive) {
  console.log('NOT_RUN private_archive_not_mounted')
  process.exit(0)
}

function filesIn(directory) {
  const found = []
  for (const name of readdirSync(directory)) {
    const path = join(directory, name)
    const info = lstatSync(path)
    if (info.isSymbolicLink()) continue
    if (info.isDirectory()) found.push(...filesIn(path))
    else if (info.isFile()) found.push(path)
  }
  return found
}

const byPin = new Map()
for (const path of filesIn(archive)) {
  const body = readFileSync(path)
  byPin.set(`${body.length}:${createHash('sha256').update(body).digest('hex')}`, body)
}
const missing = PINS.filter(pin => !byPin.has(`${pin.bytes}:${pin.sha256}`))
if (missing.length > 0) {
  console.log(`HASH_MISMATCH missing=${missing.length}`)
  process.exit(2)
}
const commit = process.argv.includes('--commit')
if (commit && process.env.OFFICIAL_TRUTH_V3_IMPORT_COMMIT !== 'po-go') {
  console.log('COMMIT_REFUSED po_go_not_set')
  process.exit(2)
}
const socket = process.env.OFFICIAL_TRUTH_V3_SOCKET
if (!socket) {
  console.log('HASH_READY_NOT_EXECUTED')
  process.exit(0)
}
const psql = process.env.OFFICIAL_TRUTH_V3_PSQL ?? 'psql'
const argumentsSql = PINS.map(pin => `decode('${byPin.get(`${pin.bytes}:${pin.sha256}`).toString('hex')}', 'hex')`).join(', ')
const directory = mkdtempSync(join(tmpdir(), 'ot-v3-intake-'))
const script = join(directory, 'intake.sql')
try {
  writeFileSync(script, `BEGIN;\nSET LOCAL lock_timeout = '2s';\nSET LOCAL statement_timeout = '15s';\nSELECT official_v3_at_private.intake_batch_v3('work-batch-awaiting-go', ${argumentsSql});\n${commit ? 'COMMIT' : 'ROLLBACK'};\n`)
  const result = spawnSync(psql, ['-h', socket, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-f', script], { encoding: 'utf8' })
  if (result.status !== 0) {
    console.log(commit ? 'IMPORT_COMMIT_FAILED' : 'IMPORT_ROLLBACK_FAILED')
    process.exit(result.status ?? 1)
  }
  console.log(commit ? 'IMPORT_COMMIT_EXECUTED' : 'IMPORT_ROLLBACK_EXECUTED')
} finally {
  rmSync(directory, { recursive: true, force: true })
}
