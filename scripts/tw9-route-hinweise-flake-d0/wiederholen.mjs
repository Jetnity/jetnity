#!/usr/bin/env node
/**
 * TW9-FLAKE-D0: wiederholte isolierte Läufe des unveränderten Originaltests.
 * Ändert weder Test- noch Produktcode.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const wurzel = process.cwd()
const outDir = process.env.TW9_FLAKE_OUT || join(wurzel, 'scripts/tw9-route-hinweise-flake-d0/evidence')
const laeufe = Number(process.env.TW9_FLAKE_LAEUFE || '20')
const parallel = Number(process.env.TW9_FLAKE_PARALLEL || '1')
const label = process.env.TW9_FLAKE_LABEL || 'isoliert'
const testDatei = process.env.TW9_FLAKE_TEST || 'lib/trips/trip-audit-v1/route-hinweise-browser.test.ts'
const muster = process.env.TW9_FLAKE_MUSTER || 'Rückkehrkorrektur endet bei zu kleinem Sichtband ohne 1-px-Oszillation'
const cwd = process.env.TW9_FLAKE_CWD || wurzel

mkdirSync(outDir, { recursive: true })

function laufEinmal(nr) {
  return new Promise((resolve) => {
    const begonnen = Date.now()
    const child = spawn(
      process.execPath,
      [
        '--import', './scripts/server-only-test-register.mjs',
        '--import', 'tsx',
        '--test',
        '--test-name-pattern', muster,
        testDatei,
      ],
      { cwd, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('close', (code) => {
      const dauerMs = Date.now() - begonnen
      const pass = code === 0 && /# fail 0/.test(stdout)
      const hold = stdout.match(/actual:\s*(\d+)[\s\S]*expected:\s*(\d+)/)
      const assertion = stdout.match(/(\d+)\s*!==\s*(\d+)/)
      resolve({
        nr,
        pass,
        code,
        dauerMs,
        actual: assertion ? Number(assertion[1]) : hold ? Number(hold[1]) : null,
        expected: assertion ? Number(assertion[2]) : hold ? Number(hold[2]) : null,
        stdout,
        stderr,
      })
    })
  })
}

async function pool(gesamt, breite) {
  const ergebnisse = []
  let next = 1
  async function worker() {
    while (next <= gesamt) {
      const nr = next
      next += 1
      const ergebnis = await laufEinmal(nr)
      ergebnisse.push(ergebnis)
      const kurz = `${label} lauf ${ergebnis.nr}/${gesamt} ${ergebnis.pass ? 'PASS' : 'FAIL'} ${ergebnis.dauerMs}ms`
        + (ergebnis.actual != null ? ` actual=${ergebnis.actual} expected=${ergebnis.expected}` : '')
      console.log(kurz)
      writeFileSync(join(outDir, `${label}-lauf-${String(ergebnis.nr).padStart(2, '0')}.tap.txt`), ergebnis.stdout + '\n--- stderr ---\n' + ergebnis.stderr)
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, breite) }, () => worker()))
  ergebnisse.sort((a, b) => a.nr - b.nr)
  return ergebnisse
}

const begonnen = new Date().toISOString()
const ergebnisse = await pool(laeufe, parallel)
const pass = ergebnisse.filter((e) => e.pass).length
const fail = ergebnisse.length - pass
const zusammenfassung = {
  label,
  begonnen,
  beendet: new Date().toISOString(),
  cwd,
  testDatei,
  muster,
  laeufe,
  parallel,
  pass,
  fail,
  fehlerrate: `${fail}/${ergebnisse.length}`,
  dauerMs: ergebnisse.map((e) => e.dauerMs),
  fails: ergebnisse.filter((e) => !e.pass).map((e) => ({
    nr: e.nr,
    code: e.code,
    dauerMs: e.dauerMs,
    actual: e.actual,
    expected: e.expected,
  })),
}
writeFileSync(join(outDir, `${label}-zusammenfassung.json`), JSON.stringify(zusammenfassung, null, 2) + '\n')
console.log(JSON.stringify(zusammenfassung, null, 2))
process.exit(fail === 0 ? 0 : 1)
