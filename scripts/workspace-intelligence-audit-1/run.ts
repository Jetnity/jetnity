import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { GRUPPEN, alleSzenarien, paketePruefen } from './pruefen'
import type { GruppenErgebnis, Laufbericht, Pruefstatus, SzenarioErgebnis } from './types'

const ROOT = process.cwd()
const EVIDENCE = join(ROOT, 'scripts/workspace-intelligence-audit-1/evidence')
const BASIS = 'c9016ecb13e7fce73e254a50da6b67cff2f63bb1'

const KANONISCH = [
  'lib/trips/trip-audit-v1/audit.ts',
  'lib/trips/trip-audit-v1/route-hinweise.ts',
  'lib/trips/trip-audit-v1/workspace-befunde.ts',
  'lib/trips/kostenbild.ts',
  'lib/trips/planpunkt-preis.ts',
  'lib/trips/reiseschritte.ts',
  'lib/trips/attention.ts',
  'lib/trips/aufenthalt.ts',
  'lib/trips/trip-timeline-temporal-review-1.ts',
  'lib/trips/gastspeicher.ts',
  'lib/trips/create-entry.ts',
  'lib/trips/buchung.ts',
  'lib/reiseaenderung/direct/speichern.ts',
  'lib/reiseaenderung/direct/rueckgaengig.ts',
  'lib/reiseaenderung/simulation/variante.ts',
  'lib/commercial-provenance/pruefen.ts',
  'types/trips.ts',
]

function sha256(pfad: string): string {
  return createHash('sha256').update(readFileSync(pfad)).digest('hex')
}

function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

function gruppenstatus(szenarien: SzenarioErgebnis[]): Pruefstatus {
  const intelligence = szenarien.filter((s) => s.umfang === 'intelligence')
  if (intelligence.some((s) => s.status === 'FAIL')) return 'FAIL'
  if (intelligence.some((s) => s.status === 'BLOCKED')) return 'BLOCKED'
  if (intelligence.length === 0) return 'BLOCKED'
  return 'PASS'
}

function dateienUnter(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir).sort()) {
    const pfad = join(dir, name)
    if (statSync(pfad).isDirectory()) dateienUnter(pfad, acc)
    else acc.push(pfad)
  }
  return acc
}

async function main() {
  mkdirSync(EVIDENCE, { recursive: true })
  let netzaufrufe = 0
  const originalFetch = globalThis.fetch
  globalThis.fetch = (async () => {
    netzaufrufe += 1
    throw new Error('TW9-I1 verbietet externe Aufrufe')
  }) as typeof fetch

  const gestartetAm = new Date().toISOString()
  const erster = await alleSzenarien()
  const zweiter = await alleSzenarien()
  globalThis.fetch = originalFetch

  const wiederholbar = JSON.stringify(erster.szenarien.map((s) => [s.id, s.status, s.beobachtung]))
    === JSON.stringify(zweiter.szenarien.map((s) => [s.id, s.status, s.beobachtung]))

  const pakete = paketePruefen()
  const gruppen: GruppenErgebnis[] = GRUPPEN.map((gruppe) => {
    const szenarien = erster.szenarien.filter((s) => s.gruppe === gruppe.id)
    const intelligence = gruppenstatus(szenarien)
    const ausserhalbBlocked = szenarien.some((s) => s.umfang === 'ausserhalb' && s.status === 'BLOCKED')
    return {
      id: gruppe.id,
      name: gruppe.name,
      status: intelligence,
      intelligence,
      szenarien: szenarien.map((s) => s.id),
      hinweis: ausserhalbBlocked
        ? 'Intelligence offline geprüft. UI-/Geräte-/Konto-Live-Nachweise bleiben BLOCKED.'
        : 'Intelligence offline geprüft.',
    }
  })

  const intelligence = erster.szenarien.filter((s) => s.umfang === 'intelligence' && s.gruppe !== 'TW8')
  const ausserhalbBlocked = erster.szenarien.filter((s) => s.umfang === 'ausserhalb' && s.status === 'BLOCKED')
  const unerwarteteBlocked = erster.szenarien.filter((s) => s.status === 'BLOCKED' && s.umfang !== 'ausserhalb' && s.gruppe !== 'TW8')
  const fachlicheFails = erster.szenarien.filter((s) => s.status === 'FAIL')
  const gesamtlauf: Pruefstatus = fachlicheFails.length > 0 || pakete.some((p) => p.status === 'FAIL') || !wiederholbar || netzaufrufe > 0
    ? 'FAIL'
    : unerwarteteBlocked.length > 0 || intelligence.some((s) => s.status === 'BLOCKED')
      ? 'BLOCKED'
      : ausserhalbBlocked.length === 5 && erster.szenarien.some((s) => s.id === 'S06-B1' && s.status === 'BLOCKED')
        ? 'PASS'
        : 'BLOCKED'
  const bericht: Laufbericht = {
    auftrag: 'TW9-I1',
    basisSha: BASIS,
    headSha: git(['rev-parse', 'HEAD']),
    treeSha: git(['rev-parse', 'HEAD^{tree}']),
    gestartetAm,
    beendetAm: new Date().toISOString(),
    netzaufrufe,
    wiederholbar,
    gruppen,
    szenarien: erster.szenarien,
    befunde: erster.befunde,
    pakete,
    tw8: 'BLOCKED',
    gesamtlauf,
    zusammenfassung: {
      pass: erster.szenarien.filter((s) => s.status === 'PASS').length,
      fail: erster.szenarien.filter((s) => s.status === 'FAIL').length,
      blocked: erster.szenarien.filter((s) => s.status === 'BLOCKED').length,
      intelligencePass: intelligence.filter((s) => s.status === 'PASS').length,
      intelligenceFail: intelligence.filter((s) => s.status === 'FAIL').length,
      intelligenceBlocked: intelligence.filter((s) => s.status === 'BLOCKED').length,
    },
  }

  const pins = {
    basisSha: BASIS,
    headSha: bericht.headSha,
    treeSha: bericht.treeSha,
    quellen: Object.fromEntries(KANONISCH.map((pfad) => [pfad, sha256(join(ROOT, pfad))])),
  }

  writeFileSync(join(EVIDENCE, 'lauf.json'), JSON.stringify(bericht, null, 2) + '\n')
  writeFileSync(join(EVIDENCE, 'gruppen.json'), JSON.stringify(gruppen, null, 2) + '\n')
  writeFileSync(join(EVIDENCE, 'szenarien.json'), JSON.stringify(erster.szenarien, null, 2) + '\n')
  writeFileSync(join(EVIDENCE, 'befunde.json'), JSON.stringify(erster.befunde, null, 2) + '\n')
  writeFileSync(join(EVIDENCE, 'pakete.json'), JSON.stringify(pakete, null, 2) + '\n')
  writeFileSync(join(EVIDENCE, 'pins.json'), JSON.stringify(pins, null, 2) + '\n')

  const log = [
    `TW9-I1 ${bericht.beendetAm}`,
    `Basis ${bericht.basisSha}`,
    `Head ${bericht.headSha}`,
    `Tree ${bericht.treeSha}`,
    `Netzaufrufe ${netzaufrufe}`,
    `Wiederholbar ${wiederholbar}`,
    `Gesamtlauf ${gesamtlauf}`,
    `PASS ${bericht.zusammenfassung.pass} FAIL ${bericht.zusammenfassung.fail} BLOCKED ${bericht.zusammenfassung.blocked}`,
    ...gruppen.map((g) => `${g.status} ${g.id} ${g.name}`),
    ...erster.szenarien.map((s) => `${s.status} ${s.id} ${s.titel}`),
    ...pakete.map((p) => `${p.status} ${p.id}`),
    'TW8 BLOCKED',
    '',
  ].join('\n')
  writeFileSync(join(EVIDENCE, 'lauf.log'), log)

  const sums = dateienUnter(EVIDENCE)
    .filter((pfad) => !pfad.endsWith('SHA256SUMS'))
    .map((pfad) => `${sha256(pfad)}  ${relative(EVIDENCE, pfad)}`)
    .join('\n') + '\n'
  writeFileSync(join(EVIDENCE, 'SHA256SUMS'), sums)

  process.stdout.write(log)
  if (gesamtlauf === 'FAIL') process.exitCode = 1
  else if (gesamtlauf === 'BLOCKED') process.exitCode = 2
}

main().catch((fehler) => {
  console.error(fehler)
  process.exitCode = 1
})
