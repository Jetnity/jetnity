import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { TAGESFARBEN, tagesfarbeKarte, tagesfarbeNummer, tagesfarbeStil } from '@/lib/trips/tagesfarbe'

const css = readFileSync('styles/white-mint.css', 'utf8')
const [hellBlock, dunkelBlock] = [css.slice(0, css.indexOf('html[data-workspace-theme="dark"]')), css.slice(css.indexOf('html[data-workspace-theme="dark"]'))]
const kanaele = (hex: string) => [1, 3, 5].map((stelle) => parseInt(hex.slice(stelle, stelle + 2), 16))
function helligkeit(hex: string) {
  const [r, g, b] = kanaele(hex).map((wert) => wert / 255).map((wert) => wert <= 0.04045 ? wert / 12.92 : ((wert + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
function kontrast(a: string, b: string) {
  const [hoch, tief] = [helligkeit(a), helligkeit(b)].sort((x, y) => y - x)
  return (hoch! + 0.05) / (tief! + 0.05)
}
const token = (block: string, name: string) => block.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim()

test('Acht verschiedene Farben, ab Tag 9 von vorn', () => {
  assert.equal(TAGESFARBEN.length, 8)
  for (const thema of ['hell', 'dunkel'] as const) assert.equal(new Set(TAGESFARBEN.map((farbe) => farbe[thema])).size, 8)
  assert.deepEqual([1, 8, 9, 16, 17, 21].map(tagesfarbeNummer), [1, 8, 1, 8, 1, 5])
  assert.deepEqual([0, -1, 1.5, Number.NaN].map(tagesfarbeNummer), [1, 1, 1, 1])
  assert.equal(tagesfarbeKarte(10), TAGESFARBEN[1].hell)
  assert.deepEqual(tagesfarbeStil(10), { '--tagesfarbe': 'var(--jet-tag-2)' })
})

test('Die Tokens im Stylesheet sind dieselben Werte', () => {
  TAGESFARBEN.forEach((farbe, index) => {
    assert.equal(token(hellBlock, `--jet-tag-${index + 1}`), kanaele(farbe.hell).join(' '))
    assert.equal(token(dunkelBlock, `--jet-tag-${index + 1}`), kanaele(farbe.dunkel).join(' '))
  })
})

test('Schrift auf der Tagesfarbe erreicht 4.5:1, der Farbstrich auf jeder Fläche 3:1', () => {
  const auf = { hell: '#ffffff', dunkel: '#0f201b' }
  assert.equal(token(hellBlock, '--jet-tag-auf'), kanaele(auf.hell).join(' '))
  assert.equal(token(dunkelBlock, '--jet-tag-auf'), kanaele(auf.dunkel).join(' '))
  const flaechen = {
    hell: ['canvas', 'card', 'nav', 'selected'].map((name) => token(hellBlock, `--white-mint-${name}`)!),
    dunkel: ['canvas', 'card', 'nav', 'selected'].map((name) => token(dunkelBlock, `--white-mint-${name}`)!),
  }
  for (const thema of ['hell', 'dunkel'] as const) for (const farbe of TAGESFARBEN) {
    assert.ok(kontrast(farbe[thema], auf[thema]) >= 4.5, `${farbe[thema]} mit Schrift`)
    for (const flaeche of flaechen[thema]) assert.ok(kontrast(farbe[thema], flaeche) >= 3, `${farbe[thema]} auf ${flaeche}`)
  }
})
