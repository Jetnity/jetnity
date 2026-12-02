import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { openLocalQuery } from './socket-query.mjs'

// No original body is written to a file, argv, or a log line.
// The command-line entry does not open a database. runBoundIntake is the
// later, explicitly targeted path and refuses any host that is not a local socket.

export const PINS = [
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

export const EXPECTED_TARGET_ID = 'jetnity-official-truth-v3-postgres'
export const PROBE_SQL = `SELECT official_v3_at_private.intake_batch_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`
const isolatedSockets = new Set()

// An environment label, a caller-chosen directory, or a local socket is not a
// Development server identity. Hosted intake stays stopped.
export function hostedTargetAllowed() {
  return false
}

export const DEV_SERVER_IDENTITY = 'STOP'

// Only a Node test process may bind a socket, and only under the temporary
// directory, as a real directory with a real Postgres socket. This is not a
// Development authorization.
export function bindIsolatedTestSocket(socketDir) {
  if (!process.env.NODE_TEST_CONTEXT) throw new Error('ISOLATED_TEST_CONTEXT_REQUIRED')
  if (typeof socketDir !== 'string' || !socketDir.startsWith('/') || socketDir.includes('..')) throw new Error('ISOLATED_SOCKET_REFUSED')
  const info = lstatSync(socketDir)
  if (info.isSymbolicLink() || !info.isDirectory()) throw new Error('ISOLATED_SOCKET_REFUSED')
  const root = resolve(tmpdir())
  const dir = resolve(socketDir)
  if (dir !== root && !dir.startsWith(`${root}/`)) throw new Error('ISOLATED_SOCKET_REFUSED')
  const socketInfo = lstatSync(join(socketDir, '.s.PGSQL.5432'))
  if (socketInfo.isSymbolicLink() || !socketInfo.isSocket()) throw new Error('ISOLATED_SOCKET_REFUSED')
  isolatedSockets.add(socketDir)
}

export function targetAllowed(target, env = process.env) {
  if (hostedTargetAllowed() || target?.purpose !== 'isolated-pg17-test') return false
  if (env.OFFICIAL_TRUTH_V3_TARGET_ID !== EXPECTED_TARGET_ID) return false
  if (!target || !isolatedSockets.has(target.socketDir)) return false
  if (target.user !== 'postgres' || target.database !== 'postgres' || target.port !== 5432) return false
  if (target.host || target.connectionString || target.password) return false
  return true
}

export async function runBoundIntake({ batchId, bodies, target, mode, env = process.env }) {
  if (mode !== 'rollback' && mode !== 'commit') throw new Error('INTAKE_MODE_REFUSED')
  if (mode === 'commit' && env.OFFICIAL_TRUTH_V3_IMPORT_COMMIT !== 'po-go') throw new Error('COMMIT_REFUSED')
  if (!targetAllowed(target, env)) throw new Error('TARGET_REFUSED')
  if (!Array.isArray(bodies) || bodies.length !== 10 || bodies.some(body => !Buffer.isBuffer(body))) throw new Error('INTAKE_BODIES_REFUSED')
  const client = openLocalQuery(target)
  try {
    await client.query('BEGIN', [], [], { status: 0x54, command: 'BEGIN' })
    await client.query("SET LOCAL lock_timeout = '2s'", [], [], { status: 0x54, command: 'SET' })
    await client.query("SET LOCAL statement_timeout = '15s'", [], [], { status: 0x54, command: 'SET' })
    await client.query(PROBE_SQL, [batchId, ...bodies], [25, 17, 17, 17, 17, 17, 17, 17, 17, 17, 17], { status: 0x54, command: 'SELECT' })
    await client.query('SET CONSTRAINTS ALL IMMEDIATE', [], [], { status: 0x54, command: 'SET' })
    await client.query('SELECT official_v3_at_private.assert_sealed_batch_v3($1)', [batchId], [25], { status: 0x54, command: 'SELECT' })
    await client.query(mode === 'commit' ? 'COMMIT' : 'ROLLBACK', [], [], { status: 0x49, command: mode === 'commit' ? 'COMMIT' : 'ROLLBACK' })
  } catch (error) {
    const code = String(error?.message ?? 'INTAKE_FAILED').split('\n')[0]
    if (code !== 'TX_STATUS_UNKNOWN' && code !== 'SESSION_CLOSED' && code !== 'QUERY_TIMEOUT' && code !== 'SOCKET_CLOSED' && code !== 'SOCKET_FAILED') {
      try { await client.query('ROLLBACK', [], [], { status: 0x49, command: 'ROLLBACK' }) } catch { /* already closed or unknown */ }
    }
    throw new Error(/^[A-Z][A-Z0-9_]{2,80}$/.test(code) ? code : 'INTAKE_FAILED')
  } finally {
    client.end()
  }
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

function main() {
  const archive = process.env.OFFICIAL_TRUTH_K4_K6_ARCHIVE
  if (!archive) {
    console.log('NOT_RUN private_archive_not_mounted')
    return 0
  }
  const byPin = new Map()
  for (const path of filesIn(archive)) {
    const body = readFileSync(path)
    byPin.set(`${body.length}:${createHash('sha256').update(body).digest('hex')}`, true)
  }
  const missing = PINS.filter(pin => !byPin.has(`${pin.bytes}:${pin.sha256}`)).length
  if (missing > 0) {
    console.log(`HASH_MISMATCH missing=${missing}`)
    return 2
  }
  if (process.argv.includes('--commit') && process.env.OFFICIAL_TRUTH_V3_IMPORT_COMMIT !== 'po-go') {
    console.log('COMMIT_REFUSED po_go_not_set')
    return 2
  }
  console.log('HASH_READY_NOT_EXECUTED')
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main()
}
