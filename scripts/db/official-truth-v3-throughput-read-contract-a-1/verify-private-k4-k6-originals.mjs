import { createHash } from 'node:crypto'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Metadata only. File contents, private paths and the archive manifest stay out of git.
const PINS = [
  { id: 'K4-01', bytes: 34105, sha256: '1f17baee7aea7bb6b17325c3daba69fd80448f1c42a8888085115dea2b9d2330', role: 'original' },
  { id: 'K4-02', bytes: 47183, sha256: '11184e0881997d3666dba1127c8daf319451cf6122cdfe7f4a52654960f406ae', role: 'original' },
  { id: 'K4-03', bytes: 340857, sha256: '2805c5f9cd76b1515514e2927de0b010d952cc0f763c724c3b43737e359fefcd', role: 'original' },
  { id: 'K4-04', bytes: 73207, sha256: '4e1ad093026eb66c8082a201e44c182341abde73519221df451f91b1bc77b58f', role: 'original' },
  { id: 'K4-05', bytes: 17, sha256: '2938e9f1284180959e33ab1718d0793a72ff6e4cdb8108c34dcd14e69446de5c', role: 'error_body' },
  { id: 'K4-06', bytes: 335916, sha256: '9a2fcb699857cbe5af73d35c399c6054a1f27de3f2f8029bb87b6919baf73e7c', role: 'original' },
  { id: 'K5-01', bytes: 282028, sha256: 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855', role: 'original' },
  { id: 'K5-02', bytes: 366035, sha256: '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6', role: 'original' },
  { id: 'K5-03', bytes: 196844, sha256: '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e', role: 'original' },
  { id: 'K6-01', bytes: 277931, sha256: '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b', role: 'original' },
  { id: 'K6-02', bytes: 5801920, sha256: 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2', role: 'original' },
  { id: 'K4-07', bytes: 49908, sha256: 'b1da64d354d0e8bcc72d356f6b6579f5bd4d52cde6b6e9f8d78b060ea808c687', role: 'control' },
  { id: 'K4-08', bytes: 36743, sha256: 'e09816153fe2908c7afe06ed4654dc7e48e7582f04530a488d6bd85d9c437c09', role: 'control' },
  { id: 'K4-09', bytes: 34039, sha256: 'd2663ae3e384a2c6318817ffa1e40e0daaae30f581b3c0ddeaeb8bf00cdc810c', role: 'control' },
  { id: 'K4-10', bytes: 32035, sha256: 'cad22eb5c6b649b4419a2587e12e5ea51683078baad30981d00f0e164204307b', role: 'control' },
  { id: 'K4-11', bytes: 73513, sha256: '2235e9c9a419950f343b8ce514507600b98799fe896f86cef9d687b7ccbd4c8b', role: 'control' },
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

const digests = new Map()
for (const path of filesIn(archive)) {
  const body = readFileSync(path)
  const sha256 = createHash('sha256').update(body).digest('hex')
  digests.set(`${body.length}:${sha256}`, (digests.get(`${body.length}:${sha256}`) ?? 0) + 1)
}

let missing = 0
for (const pin of PINS) {
  const present = digests.get(`${pin.bytes}:${pin.sha256}`) ?? 0
  if (present === 0) {
    missing += 1
    console.log(`${pin.id} MISSING`)
  } else if (pin.role === 'error_body') {
    console.log(`${pin.id} ERROR_BODY_NOT_AN_ORIGINAL`)
  } else if (pin.role === 'control') {
    console.log(`${pin.id} CONTROL_MATCH`)
  } else {
    console.log(`${pin.id} HASH_MATCH_NOT_A_LEGAL_PASS`)
  }
}
console.log(`SUMMARY originals_missing=${missing} legal_pass=0`)
process.exit(0)
