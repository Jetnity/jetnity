import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import GlobalError from '@/app/global-error'
import { FEHLERSEITE_FARBEN, FEHLERSEITE_STIL } from '@/lib/ui/fehlerseite-stil'
import { hexNachRgb, kontrast, type Rgb } from '@/lib/ui/white-mint-home-workspace-1/palette'
import { WORKSPACE_THEME_BOOT } from '@/lib/ui/workspace-theme-boot'

const thema = readFileSync('styles/white-mint.css', 'utf8')
const global = readFileSync('styles/globals.css', 'utf8')

function block(kopf: string): string {
  const start = thema.indexOf(kopf)
  assert.ok(start >= 0, kopf)
  return thema.slice(start, thema.indexOf('}', start))
}

function wert(quelle: string, name: string): string {
  const treffer = new RegExp(`${name}:\\s*([^;]+);`).exec(quelle)
  assert.ok(treffer, name)
  const verweis = /^var\((--[a-z0-9-]+)\)$/.exec(treffer[1].trim())
  return verweis ? wert(global, verweis[1]) : treffer[1].trim()
}

const rgb = (farbe: string): Rgb => {
  if (farbe.startsWith('#')) return hexNachRgb(farbe)
  const [r, g, b] = farbe.match(/\d+/g)!.map(Number)
  return [r!, g!, b!]
}

for (const [name, kopf] of [['light', ':root,'], ['dark', 'html[data-workspace-theme="dark"],']] as const) {
  const farben = FEHLERSEITE_FARBEN[name]
  test(`${name}: die Root-Fehlerseite trägt dieselben Werte wie das übrige Jetnity`, () => {
    const quelle = block(kopf)
    for (const [hier, dort] of [['grund', 'canvas'], ['karte', 'card'], ['flaeche', 'nav'], ['tinte', 'ink'], ['leise', 'muted'], ['rand', 'edge'], ['kontur', 'control']] as const) {
      assert.equal(farben[hier], wert(quelle, `--white-mint-${dort}`), hier)
    }
    assert.equal(farben.haupt, `rgb(${wert(quelle, '--thema-primary')})`)
    assert.equal(farben.hauptTinte, `rgb(${wert(quelle, '--thema-primary-ink')})`)
  })

  test(`${name}: Text, Hauptknopf und Kontur sind lesbar`, () => {
    for (const grund of [farben.grund, farben.karte]) {
      assert.ok(kontrast(rgb(farben.tinte), rgb(grund)) >= 4.5)
      assert.ok(kontrast(rgb(farben.leise), rgb(grund)) >= 4.5)
    }
    assert.ok(kontrast(rgb(farben.hauptTinte), rgb(farben.haupt)) >= 4.5)
    assert.ok(kontrast(rgb(farben.kontur), rgb(farben.karte)) >= 3)
  })
}

test('sie steht ohne Layout auf eigenen Regeln, wählt die Darstellung vor dem ersten Bild und lädt nichts nach', () => {
  const html = renderToStaticMarkup(createElement(GlobalError, { error: Object.assign(new Error('geheim'), { digest: '77' }), reset() {} }))
  assert.ok(html.startsWith('<html lang="de">'))
  assert.ok(html.includes(`<style>${FEHLERSEITE_STIL}</style>`))
  assert.ok(html.includes(`<script>${WORKSPACE_THEME_BOOT}</script>`))
  assert.ok(html.indexOf('<script>') < html.indexOf('<body>'))
  assert.match(FEHLERSEITE_STIL, /html\[data-workspace-theme="dark"\]\{color-scheme:dark/)
  assert.doesNotMatch(FEHLERSEITE_STIL, /url\(|@import|!important/)
  assert.doesNotMatch(html, /<link|<img| src=/)
})
