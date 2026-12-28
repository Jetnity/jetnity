#!/usr/bin/env node
// Token- und Kontrastprüfung für PO-CANVAS-R1.
// Liest nur die erlaubten Quellen und die unveränderten Palettenwerte.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const wurzel = process.cwd()
const css = readFileSync(join(wurzel, 'styles/white-mint.css'), 'utf8')
const palette = readFileSync(join(wurzel, 'lib/ui/white-mint-home-workspace-1/palette.ts'), 'utf8')
const design = readFileSync(join(wurzel, 'DESIGN_SYSTEM.md'), 'utf8')
const fehlerseite = readFileSync(join(wurzel, 'lib/ui/fehlerseite-stil.ts'), 'utf8')
const layout = readFileSync(join(wurzel, 'app/layout.tsx'), 'utf8')
const manifest = readFileSync(join(wurzel, 'app/manifest.ts'), 'utf8')
const browserleiste = readFileSync(join(wurzel, 'components/workspace/useWorkspaceTheme.ts'), 'utf8')
const pwaTest = readFileSync(join(wurzel, 'lib/pwa/installierbarkeit.test.ts'), 'utf8')

const HEX = '#f2f7f4'
const RGB = [242, 247, 244]
const KANAELE = '242 247 244'
const DUNKEL_HEX = '#111514'
const DUNKEL_KANAELE = '17 21 20'

function fail(meldung) {
  console.error(`FAIL ${meldung}`)
  process.exitCode = 1
}

function ok(meldung) {
  console.log(`PASS ${meldung}`)
}

function hexNachRgb(hex) {
  const wert = hex.replace('#', '')
  return [0, 2, 4].map((i) => Number.parseInt(wert.slice(i, i + 2), 16))
}

function kanal(wert) {
  const anteil = wert / 255
  return anteil <= 0.04045 ? anteil / 12.92 : ((anteil + 0.055) / 1.055) ** 2.4
}

function kontrast(vordergrund, hintergrund) {
  const helligkeit = (farbe) => 0.2126 * kanal(farbe[0]) + 0.7152 * kanal(farbe[1]) + 0.0722 * kanal(farbe[2])
  const erste = helligkeit(vordergrund)
  const zweite = helligkeit(hintergrund)
  const [hell, dunkel] = erste > zweite ? [erste, zweite] : [zweite, erste]
  return (hell + 0.05) / (dunkel + 0.05)
}

const hellBlock = css.slice(css.indexOf(':root,'), css.indexOf('html[data-workspace-theme="dark"]'))
const dunkelBlock = css.slice(css.indexOf('html[data-workspace-theme="dark"]'))

if (!hellBlock.includes(`--white-mint-canvas: ${HEX};`)) fail(`helles --white-mint-canvas ist nicht ${HEX}`)
else ok(`--white-mint-canvas ${HEX}`)

if (!hellBlock.includes(`--thema-canvas: ${KANAELE};`)) fail(`helles --thema-canvas ist nicht ${KANAELE}`)
else ok(`--thema-canvas ${KANAELE}`)

const ausHex = hexNachRgb(HEX)
if (ausHex.some((wert, i) => wert !== RGB[i])) fail('Hex und RGB sind nicht dieselbe Farbe')
else ok('Hex #F2F7F4 entspricht RGB 242, 247, 244')

if (!palette.includes("canvas: '#F2F7F4'")) fail('Palette trägt nicht canvas #F2F7F4')
else ok('Palette canvas #F2F7F4')

if (!dunkelBlock.includes(`--white-mint-canvas: ${DUNKEL_HEX};`)) fail('dunkles --white-mint-canvas verändert')
else ok(`Dunkelmodus --white-mint-canvas ${DUNKEL_HEX}`)

if (!dunkelBlock.includes(`--thema-canvas: ${DUNKEL_KANAELE};`)) fail('dunkles --thema-canvas verändert')
else ok(`Dunkelmodus --thema-canvas ${DUNKEL_KANAELE}`)

if (css.toLowerCase().includes('#f7f8f6') || css.includes('247 248 246')) fail('alter Canvas-Wert steht noch in white-mint.css')
else ok('alter Canvas-Wert ist nicht mehr in white-mint.css')

if (!design.includes('`#F2F7F4`') || !design.includes('242, 247, 244')) fail('DESIGN_SYSTEM.md dokumentiert den PO-Entscheid nicht')
else ok('DESIGN_SYSTEM.md dokumentiert #F2F7F4 / 242 247 244')

if (!fehlerseite.includes("grund: '#f2f7f4'")) fail('Fehlerseite trägt nicht grund #f2f7f4')
else ok('Fehlerseite grund #f2f7f4')
if (!fehlerseite.includes("grund: '#111514'")) fail('dunkle Fehlerseite verändert')
else ok('Fehlerseite dunkel #111514')

if (!layout.includes("themeColor: '#f2f7f4'")) fail('layout themeColor ist nicht #f2f7f4')
else ok('layout themeColor #f2f7f4')

if (!manifest.includes("background_color: '#f2f7f4'")) fail('Manifest background_color ist nicht #f2f7f4')
else ok('Manifest background_color #f2f7f4')
if (!manifest.includes("theme_color: '#153a33'")) fail('Manifest theme_color verändert')
else ok('Manifest theme_color #153a33 unverändert')

if (!browserleiste.includes("light: '#f2f7f4', dark: '#111514'")) fail('Browserleiste ist nicht auf #f2f7f4 / #111514')
else ok('Browserleiste #f2f7f4 / #111514')

if (!pwaTest.includes("daten.background_color, '#f2f7f4'")) fail('PWA-Test erwartet nicht #f2f7f4')
else ok('PWA-Test erwartet #f2f7f4')
if (!pwaTest.includes("daten.theme_color, '#153a33'")) fail('PWA-Test theme_color verändert')
else ok('PWA-Test theme_color #153a33')

const unveraendert = [
  ['--white-mint-card: #ffffff;', hellBlock],
  ['--white-mint-nav: #f0f2ef;', hellBlock],
  ['--white-mint-ink: #1a2421;', hellBlock],
  ['--white-mint-chrome: #ffffff;', hellBlock],
  ['--white-mint-card: #1a1f1d;', dunkelBlock],
  ['--white-mint-chrome: #161a19;', dunkelBlock],
]
for (const [nadel, block] of unveraendert) {
  if (!block.includes(nadel)) fail(`unveränderter Token fehlt: ${nadel}`)
  else ok(`unverändert ${nadel}`)
}

const canvas = RGB
const paare = [
  ['Tinte', hexNachRgb('#1a2421'), 4.5],
  ['Nebentext', hexNachRgb('#56625d'), 4.5],
  ['Steuerrahmen', hexNachRgb('#7c8883'), 3],
]
for (const [name, farbe, boden] of paare) {
  const wert = kontrast(farbe, canvas)
  if (wert < boden) fail(`${name} auf Canvas ${wert.toFixed(2)} < ${boden}`)
  else ok(`${name} auf Canvas ${wert.toFixed(2)} ≥ ${boden}`)
}

if (process.exitCode) {
  console.error('Tokenprüfung fehlgeschlagen')
  process.exit(1)
}
console.log('Tokenprüfung bestanden')
