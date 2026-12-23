import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { ROUTES_WEG_KOSTENVERTRAG_FREIGEGEBEN } from './routes-kostenvertrag'

describe('Routen-Kostenvertrag', () => {
  test('bleibt bis zur gesonderten TL-/PO-Freigabe geschlossen', () => {
    assert.equal(ROUTES_WEG_KOSTENVERTRAG_FREIGEGEBEN, false)
  })
})
