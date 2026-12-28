#!/usr/bin/env node
/**
 * Gegenproben nur in isolierten temporären Klonen.
 * Der echte Arbeitsbaum wird nicht beschrieben.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const QUELLE = process.cwd()

function lauf(cwd, args) {
  return execFileSync(args[0], args.slice(1), { cwd, encoding: 'utf8' })
}

function klonen() {
  const ziel = mkdtempSync(join(tmpdir(), 'rp02-p2-klon-'))
  lauf(QUELLE, ['git', 'clone', '--local', '--no-hardlinks', QUELLE, ziel])
  lauf(ziel, ['git', 'checkout', '--detach', 'HEAD'])
  return ziel
}

function pruefen(root, historisch) {
  const args = ['scripts/workspace-rp02-p2/pruefen.mjs', '--root', root]
  if (historisch) args.push('--historisch')
  try {
    const ausgabe = lauf(root, ['node', ...args])
    return { ok: true, ausgabe }
  } catch (fehler) {
    return { ok: false, ausgabe: `${fehler.stdout ?? ''}${fehler.stderr ?? ''}` }
  }
}

const ergebnisse = []

{
  const klon = klonen()
  try {
    writeFileSync(join(klon, 'docs/RP02_P2_UNABHAENGIG.md'), 'unabhängige spätere Datei\n')
    const dauer = pruefen(klon, false)
    const historisch = pruefen(klon, true)
    ergebnisse.push({
      name: 'unabhängige Datei',
      dauerhaftPass: dauer.ok,
      historischFail: !historisch.ok,
    })
    if (!dauer.ok) console.error(dauer.ausgabe)
    if (historisch.ok) console.error('Historische Prüfung hätte die Extra-Datei ablehnen müssen.')
  } finally {
    rmSync(klon, { recursive: true, force: true })
  }
}

{
  const klon = klonen()
  try {
    const pfad = join(klon, 'components/trips/reiseplan/InDeinerReise.tsx')
    writeFileSync(pfad, `${readFileSync(pfad, 'utf8')}\n// unabhängige spätere Änderung\n`)
    const dauer = pruefen(klon, false)
    ergebnisse.push({
      name: 'unabhängige Bestandsänderung ausserhalb des Dauervertrags',
      dauerhaftPass: dauer.ok,
    })
    if (!dauer.ok) console.error(dauer.ausgabe)
  } finally {
    rmSync(klon, { recursive: true, force: true })
  }
}

{
  const klon = klonen()
  try {
    writeFileSync(join(klon, 'components/trips/FremdVerbraucher.tsx'), "import { tagesvorschauLesen } from '@/lib/trips/rp02-tagesnavigation-1/modell'\nexport const x = tagesvorschauLesen\n")
    const dauer = pruefen(klon, false)
    ergebnisse.push({
      name: 'unerlaubter Verbraucher',
      dauerhaftFail: !dauer.ok,
    })
    if (dauer.ok) console.error('Dauerprüfung hätte den fremden Verbraucher ablehnen müssen.')
  } finally {
    rmSync(klon, { recursive: true, force: true })
  }
}

let fehlgeschlagen = false
for (const eintrag of ergebnisse) {
  const werte = Object.entries(eintrag).filter(([name]) => name !== 'name')
  const ok = werte.every(([, wert]) => wert === true)
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${eintrag.name}  ${JSON.stringify(eintrag)}`)
  if (!ok) fehlgeschlagen = true
}
if (fehlgeschlagen) process.exitCode = 1
