import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const files = [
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

const out = process.argv[2] || 'scripts/workspace-stay22-audit-r1/nachweise/r2/hashes.json'
const hashes = Object.fromEntries(files.map(file => {
  const bytes = readFileSync(file)
  return [file, { sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length }]
}))
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), protectedCount: files.length, hashes }, null, 2) + '\n')
console.log(JSON.stringify(hashes, null, 2))
