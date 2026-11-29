import { createHash } from 'node:crypto'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { evaluateEvidence } from './passage-contract.mjs'

const ORIGINALS = [
  { id: 'K4-01', bytes: 34105, sha256: '1f17baee7aea7bb6b17325c3daba69fd80448f1c42a8888085115dea2b9d2330', contract: false },
  { id: 'K4-02', bytes: 47183, sha256: '11184e0881997d3666dba1127c8daf319451cf6122cdfe7f4a52654960f406ae', contract: false },
  { id: 'K4-03', bytes: 340857, sha256: '2805c5f9cd76b1515514e2927de0b010d952cc0f763c724c3b43737e359fefcd', contract: false },
  { id: 'K4-04', bytes: 73207, sha256: '4e1ad093026eb66c8082a201e44c182341abde73519221df451f91b1bc77b58f', contract: false },
  { id: 'K4-06', bytes: 335916, sha256: '9a2fcb699857cbe5af73d35c399c6054a1f27de3f2f8029bb87b6919baf73e7c', contract: false },
  { id: 'K5-01', bytes: 282028, sha256: 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855', contract: true },
  { id: 'K5-02', bytes: 366035, sha256: '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6', contract: true },
  { id: 'K5-03', bytes: 196844, sha256: '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e', contract: true },
  { id: 'K6-01', bytes: 277931, sha256: '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b', contract: true },
  { id: 'K6-02', bytes: 5801920, sha256: 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2', contract: true },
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

const bodies = new Map()
for (const path of filesIn(archive)) {
  const body = readFileSync(path)
  bodies.set(`${body.length}:${createHash('sha256').update(body).digest('hex')}`, body.toString('utf8'))
}
let failed = 0
for (const pin of ORIGINALS) {
  const html = bodies.get(`${pin.bytes}:${pin.sha256}`)
  if (html === undefined) {
    failed += 1
    console.log(`${pin.id} MISSING`)
    continue
  }
  if (!pin.contract) {
    console.log(`${pin.id} NOT_RUN no_passage_contract`)
    continue
  }
  const verdict = evaluateEvidence(pin.id, html)
  for (const item of verdict.rules) {
    if (item.status !== 'PASS') failed += 1
    const digest = item.status === 'PASS' && verdict.passageSha256 ? ` sha256=${verdict.passageSha256} bytes=${Buffer.byteLength(verdict.passage ?? '', 'utf8')}` : ''
    console.log(`${pin.id} ${item.id} ${item.status}${item.status === 'PASS' ? '' : ''}${digest && item.id === verdict.rules.find(rule => rule.status === 'PASS')?.id ? digest : ''}`)
  }
}
console.log(`SUMMARY passage_fail=${failed} legal_pass=0 real_original_extraction=NOT_RUN`)
process.exit(failed === 0 ? 0 : 2)
