import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  aeussererSchattenZusatz,
  fokusKollisionAktiv,
  fokusZusatzAusStil,
  knopfRechteckLesen,
  pixelWert,
  rechteckAusdehnen,
  rechteckMessbar,
  rechteckeSchneiden,
} from './nach-oben-fokus'

describe('Nach-oben-Fokus: Konturgeometrie', () => {
  test('Pixelwerte und unlesbare Angaben', () => {
    assert.equal(pixelWert('3px'), 3)
    assert.equal(pixelWert('-3px'), -3)
    assert.equal(pixelWert('thin'), 0)
    assert.equal(pixelWert(''), 0)
  })

  test('äusserer Outline-Offset vergrössert die Kontur, negativer Offset nicht', () => {
    assert.equal(fokusZusatzAusStil({
      outlineStyle: 'solid', outlineWidth: '3px', outlineOffset: '3px', boxShadow: 'none',
    }), 6)
    assert.equal(fokusZusatzAusStil({
      outlineStyle: 'solid', outlineWidth: '3px', outlineOffset: '-3px', boxShadow: 'none',
    }), 0)
    assert.equal(fokusZusatzAusStil({
      outlineStyle: 'none', outlineWidth: '3px', outlineOffset: '3px', boxShadow: 'none',
    }), 0)
  })

  test('äusserer Ring zählt, Inset-Ring nicht', () => {
    assert.equal(aeussererSchattenZusatz('rgba(20, 40, 30, 0.3) 0px 0px 0px 4px'), 4)
    assert.equal(aeussererSchattenZusatz('rgb(255, 255, 255) 0px 0px 0px 0px, rgba(29, 113, 94, 0.15) 0px 0px 0px 4px'), 4)
    assert.equal(aeussererSchattenZusatz('rgba(172, 231, 205, 0.3) 0px 0px 0px 4px inset'), 0)
    assert.equal(fokusZusatzAusStil({
      outlineStyle: 'none', outlineWidth: '0px', outlineOffset: '0px',
      boxShadow: 'rgba(20, 40, 30, 0.3) 0px 0px 0px 4px',
    }), 4)
  })

  test('nur der äussere Ring kann schneiden, die Elementbox bleibt frei', () => {
    const feld = { left: 100, top: 100, right: 200, bottom: 140 }
    const ring = rechteckAusdehnen(feld, 6)
    const pfeil = { left: 204, top: 110, right: 248, bottom: 154 }
    assert.equal(rechteckeSchneiden(feld, pfeil), false)
    assert.equal(rechteckeSchneiden(ring, pfeil), true)
  })

  test('fehlende Messgrundlage ist nicht messbar', () => {
    assert.equal(rechteckMessbar(null), false)
    assert.equal(rechteckMessbar({ left: 0, top: 0, right: 0, bottom: 0 }), false)
    assert.equal(rechteckMessbar({ left: 10, top: 10, right: 20, bottom: 24 }), true)
  })
})

describe('Nach-oben-Fokus: Kollisionsentscheid', () => {
  const basis = {
    imWorkspace: true,
    knopfSelbstFokussiert: false,
    fokusVorhanden: true,
    messbar: true,
    schneidet: true,
  }

  test('nur Workspace, fremder Fokus und tatsächliche Überdeckung treten zurück', () => {
    assert.equal(fokusKollisionAktiv(basis), true)
    assert.equal(fokusKollisionAktiv({ ...basis, imWorkspace: false }), false)
    assert.equal(fokusKollisionAktiv({ ...basis, knopfSelbstFokussiert: true }), false)
    assert.equal(fokusKollisionAktiv({ ...basis, fokusVorhanden: false }), false)
    assert.equal(fokusKollisionAktiv({ ...basis, messbar: false }), false)
    assert.equal(fokusKollisionAktiv({ ...basis, schneidet: false }), false)
  })

  test('ausgeblendeter Knopf behält die letzte messbare Lage gegen Flattern', () => {
    const letzte = { left: 1144, top: 572, right: 1232, bottom: 660 }
    assert.deepEqual(knopfRechteckLesen(null, letzte), letzte)
    assert.equal(knopfRechteckLesen(null, { left: 0, top: 0, right: 0, bottom: 0 }), null)
  })
})
