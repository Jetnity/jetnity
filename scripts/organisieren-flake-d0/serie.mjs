#!/usr/bin/env node
/**
 * Serie isolierter oder lastbehafteter Originalläufe.
 * --modus isoliert|last  --anzahl N  --ausgabe DATEI
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const wert = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const modus = wert('--modus', 'isoliert')
const anzahl = Number(wert('--anzahl', modus === 'last' ? '8' : '20'))
const ausgabe = resolve(wurzel, wert('--ausgabe', `scripts/organisieren-flake-d0/ergebnisse/${modus}-${anzahl}.json`))
if (!['isoliert', 'last'].includes(modus) || !Number.isInteger(anzahl) || anzahl < 1) {
  throw new Error('Erwartet --modus isoliert|last und --anzahl >= 1')
}

function lastStarten() {
  const kinder = []
  const kerne = 4
  for (let i = 0; i < kerne; i += 1) {
    kinder.push(spawn('bash', ['-lc', 'while true; do :; done'], { stdio: 'ignore' }))
  }
  // Paralleler Originallauf über die ganze Serie, nicht nur den ersten Messlauf.
  const parallel = spawn('bash', ['-lc', [
    'while true; do',
    'node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-name-pattern "chromium: Unterkunft trennt offen, null und Anzahl bis zur Stay22-Adresse" lib/trips/organisieren/bedienung.browser.test.ts >/dev/null 2>&1 || true;',
    'done',
  ].join(' ')], { cwd: wurzel, stdio: 'ignore' })
  kinder.push(parallel)
  return kinder
}

function nachkommen(pid) {
  const gefunden = []
  const lauf = spawnSync('ps', ['-o', 'pid=', '--ppid', String(pid)], { encoding: 'utf8' })
  for (const line of (lauf.stdout ?? '').split('\n')) {
    const kind = Number(line.trim())
    if (!kind) continue
    gefunden.push(...nachkommen(kind), kind)
  }
  return gefunden
}

function lastStoppen(kinder) {
  for (const kind of kinder) {
    if (!kind.pid) continue
    for (const pid of [...nachkommen(kind.pid), kind.pid]) {
      try { process.kill(pid, 'SIGTERM') } catch { /* already gone */ }
    }
  }
}

function einLauf() {
  const start = Date.now()
  const lauf = spawnSync(process.execPath, [resolve(wurzel, 'scripts/organisieren-flake-d0/original-lauf.mjs')], {
    cwd: wurzel,
    encoding: 'utf8',
    env: process.env,
  })
  let parsed = null
  try { parsed = JSON.parse((lauf.stdout ?? '').trim().split('\n').at(-1) ?? '') } catch { parsed = null }
  return {
    status: lauf.status,
    ms: Date.now() - start,
    fehlgeschlagen: lauf.status !== 0,
    original: parsed,
    stderr: (lauf.stderr ?? '').slice(-500),
  }
}

const last = modus === 'last' ? lastStarten() : []
const laeufe = []
try {
  for (let i = 1; i <= anzahl; i += 1) {
    const lauf = einLauf()
    laeufe.push({ n: i, ...lauf })
    process.stderr.write(`${modus} ${i}/${anzahl} status=${lauf.status} ms=${lauf.ms}\n`)
  }
} finally {
  lastStoppen(last)
}

const fehl = laeufe.filter(l => l.fehlgeschlagen).length
const bericht = {
  modus,
  anzahl,
  fehlgeschlagen: fehl,
  bestanden: anzahl - fehl,
  reproduktionsrate: `${fehl}/${anzahl}`,
  laeufe,
}
mkdirSync(dirname(ausgabe), { recursive: true })
writeFileSync(ausgabe, `${JSON.stringify(bericht, null, 2)}\n`)
process.stdout.write(`${JSON.stringify({ modus, anzahl, fehlgeschlagen: fehl, bestanden: anzahl - fehl, ausgabe })}\n`)
process.exitCode = 0
