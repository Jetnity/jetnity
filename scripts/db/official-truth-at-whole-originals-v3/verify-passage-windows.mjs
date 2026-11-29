import { createHash } from 'node:crypto'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Same anchors as passage_window_v3. A miss is fail-closed. No body text is printed.
const PINS = [
  { id: 'K5-01', bytes: 282028, sha256: 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855' },
  { id: 'K5-02', bytes: 366035, sha256: '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6' },
  { id: 'K5-03', bytes: 196844, sha256: '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e' },
  { id: 'K6-01', bytes: 277931, sha256: '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b' },
  { id: 'K6-02', bytes: 5801920, sha256: 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2' },
]
const WINDOWS = [
  { id: 'K5-01', starts: ['§ 2', '§2'], needles: ['drei Tage'], max: 900 },
  { id: 'K5-01', starts: ['§ 3', '§3'], needles: ['drei Tagen'], max: 900 },
  { id: 'K5-01', starts: ['§ 5', '§5'], needles: ['24 Stunden', 'zwei Monate', 'Gästeverzeichnis', 'Familienverbund', 'Reisegruppe'], max: 2500 },
  { id: 'K5-01', starts: ['§ 10', '§10'], needles: ['Gästeverzeichnis', 'sieben Jahre'], max: 1200 },
  { id: 'K5-02', starts: ['gebührenfrei'], needles: ['Meldezettel', 'Unterschrift'], max: 1500 },
  { id: 'K5-03', starts: ['Gästeverzeichnis'], needles: ['Ortstaxe', 'Fremdenverkehrsabgabe'], max: 1500 },
  { id: 'K6-01', starts: ['Reisedokument'], needles: ['empfohlen'], max: 1800 },
  { id: 'K6-02', starts: ['Anhang VII', 'Annex VII'], needles: ['6.1', '6.2', '6.3'], max: 4000 },
  { id: 'K6-02', starts: ['Artikel 32', 'Article 32'], needles: ['Binnengrenz'], max: 1500 },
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

function normalize(window) {
  return window
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replaceAll('&uuml;', 'ü')
    .replaceAll('&ouml;', 'ö')
    .replaceAll('&auml;', 'ä')
    .replaceAll('&Ouml;', 'Ö')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .trim()
}

const bodies = new Map()
for (const path of filesIn(archive)) {
  const body = readFileSync(path)
  bodies.set(`${body.length}:${createHash('sha256').update(body).digest('hex')}`, body.toString('utf8'))
}
let failed = 0
for (const pin of PINS) {
  const text = bodies.get(`${pin.bytes}:${pin.sha256}`)
  if (text === undefined) {
    failed += 1
    console.log(`${pin.id} MISSING`)
    continue
  }
  for (const [index, window] of WINDOWS.filter(item => item.id === pin.id).entries()) {
    const start = window.starts.map(token => text.indexOf(token)).find(at => at >= 0)
    const slice = start === undefined ? '' : normalize(text.slice(start, start + window.max))
    const missing = window.needles.filter(needle => !slice.includes(needle))
    if (start === undefined || missing.length > 0) {
      failed += 1
      console.log(`${pin.id} window=${index} MISSING_NEEDLE ${missing.join(',') || 'start'}`)
    } else {
      console.log(`${pin.id} window=${index} PASS`)
    }
  }
}
console.log(failed === 0 ? 'SUMMARY passage_windows_pass=1 legal_pass=0' : `SUMMARY passage_windows_fail=${failed} legal_pass=0`)
process.exit(failed === 0 ? 0 : 2)
