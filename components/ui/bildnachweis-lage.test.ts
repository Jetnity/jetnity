import assert from 'node:assert/strict'
import test from 'node:test'

import { feldRichtungWaehlen } from './bildnachweis-lage'

const FENSTER = 640
const FELD = 116

test('das Feld bleibt auf der gewünschten Seite, solange dort Platz ist', () => {
  assert.equal(feldRichtungWaehlen('unten', { huelleOben: 100, huelleUnten: 144, feldHoehe: FELD, fensterHoehe: FENSTER }), 'unten')
  assert.equal(feldRichtungWaehlen('oben', { huelleOben: 300, huelleUnten: 344, feldHoehe: FELD, fensterHoehe: FENSTER }), 'oben')
})

test('unten ohne Platz im Fenster (320 px, Etappe am unteren Rand) und oben mit Platz: das Feld wechselt nach oben', () => {
  assert.equal(feldRichtungWaehlen('unten', { huelleOben: 440, huelleUnten: 540, feldHoehe: FELD, fensterHoehe: FENSTER }), 'oben')
})

test('oben ohne Platz und unten mit Platz: das Feld wechselt nach unten', () => {
  assert.equal(feldRichtungWaehlen('oben', { huelleOben: 20, huelleUnten: 64, feldHoehe: FELD, fensterHoehe: FENSTER }), 'unten')
})

test('hat keine Seite genug Platz, bleibt es beim Wunsch', () => {
  assert.equal(feldRichtungWaehlen('unten', { huelleOben: 40, huelleUnten: 600, feldHoehe: 400, fensterHoehe: FENSTER }), 'unten')
  assert.equal(feldRichtungWaehlen('oben', { huelleOben: 40, huelleUnten: 600, feldHoehe: 400, fensterHoehe: FENSTER }), 'oben')
})

test('der Rand zum Fensterrand zählt: knapp passend gilt als passend, einen Pixel zu wenig nicht', () => {
  const unten = (huelleUnten: number) => feldRichtungWaehlen('unten', { huelleOben: 400, huelleUnten, feldHoehe: FELD, fensterHoehe: FENSTER })
  assert.equal(unten(FENSTER - 8 - (FELD + 2)), 'unten')
  assert.equal(unten(FENSTER - 8 - (FELD + 2) + 1), 'oben')
})
