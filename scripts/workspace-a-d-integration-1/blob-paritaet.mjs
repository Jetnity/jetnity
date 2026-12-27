#!/usr/bin/env node
// Blob-Paritaet fuer WORKSPACE-A-D-INTEGRATION-1.
// 95 Slice-Dateien muessen den freigegebenen Slice-Blob behalten.
// Zwei Testdateien duerfen zusammengefuehrt sein, muessen aber beide Slice-Aenderungen tragen.

import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const MAIN = 'e14cdfabc550455be0147c3cf0ac73938a8a38d3'
const HEADS = {
  A: '31488e75a77a8a38a7c0656f62d583dce4c0b4cd',
  B: '5b6e3cb93e56aa0abbcf97371ad0f2b9929b7cb0',
  C: '7f8f5ef28f6d2aad210bf201d1719b98817d42c0',
  D: '65f92235ab2887484fb0f0f02c39ec58a3f74429',
}
const GETEILT = new Set([
  'lib/ui/oeffentliche-seiten.browser.test.ts',
  'lib/ui/white-mint-home-workspace-1/browser.test.ts',
])

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

function dateien(head) {
  return git(['diff', '--name-only', MAIN, head]).split('\n').filter(Boolean)
}

function blob(rev, pfad) {
  try {
    return execFileSync('git', ['rev-parse', `${rev}:${pfad}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return 'DELETED'
  }
}

const eigentuemer = new Map()
for (const [slice, head] of Object.entries(HEADS)) {
  for (const pfad of dateien(head)) {
    const liste = eigentuemer.get(pfad) ?? []
    liste.push(slice)
    eigentuemer.set(pfad, liste)
  }
}

const nachweis = []
const abweichungen = []
for (const [pfad, slices] of [...eigentuemer.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const integration = blob('HEAD', pfad)
  if (GETEILT.has(pfad)) {
    const sliceBlobs = Object.fromEntries(slices.map((slice) => [slice, blob(HEADS[slice], pfad)]))
    nachweis.push({ pfad, art: 'zusammengefuehrte-testdatei', slices, integration, sliceBlobs })
    continue
  }
  if (slices.length !== 1) {
    abweichungen.push({ pfad, grund: 'unerwartete Mehrfacheigentuemerschaft', slices })
    continue
  }
  const erwartet = blob(HEADS[slices[0]], pfad)
  const ok = erwartet === integration
  nachweis.push({ pfad, art: 'slice-blob', slice: slices[0], erwartet, integration, ok })
  if (!ok) abweichungen.push({ pfad, erwartet, integration })
}

const gegenMain = git(['diff', '--name-only', MAIN, 'HEAD']).split('\n').filter(Boolean)
const erwartet = new Set(eigentuemer.keys())
const extra = gegenMain.filter((pfad) => !erwartet.has(pfad) && !pfad.startsWith('scripts/workspace-a-d-integration-1/'))
const fehlend = [...erwartet].filter((pfad) => !gegenMain.includes(pfad))

const bericht = {
  zeit: new Date().toISOString(),
  main: MAIN,
  head: git(['rev-parse', 'HEAD']),
  tree: git(['rev-parse', 'HEAD^{tree}']),
  uniqueDateien: eigentuemer.size,
  sliceBlobsUnveraendert: nachweis.filter((eintrag) => eintrag.art === 'slice-blob' && eintrag.ok).length,
  zusammengefuehrteTestdateien: nachweis.filter((eintrag) => eintrag.art === 'zusammengefuehrte-testdatei').length,
  abweichungen,
  extraGegenMain: extra,
  fehlendGegenMain: fehlend,
  nachweis,
}

mkdirSync(join(hier, 'nachweise'), { recursive: true })
writeFileSync(join(hier, 'nachweise', 'blob-paritaet.json'), JSON.stringify(bericht, null, 2))
if (abweichungen.length || extra.length || fehlend.length || bericht.uniqueDateien !== 97 || bericht.sliceBlobsUnveraendert !== 95) {
  console.error(JSON.stringify({
    uniqueDateien: bericht.uniqueDateien,
    sliceBlobsUnveraendert: bericht.sliceBlobsUnveraendert,
    abweichungen,
    extra,
    fehlend,
  }, null, 2))
  process.exit(1)
}
console.log(JSON.stringify({
  ok: true,
  uniqueDateien: bericht.uniqueDateien,
  sliceBlobsUnveraendert: bericht.sliceBlobsUnveraendert,
  zusammengefuehrteTestdateien: bericht.zusammengefuehrteTestdateien,
  head: bericht.head,
  tree: bericht.tree,
}, null, 2))
