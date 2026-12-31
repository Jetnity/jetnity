import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FLUG_SUCHMUSTER } from './suche'
import test from 'node:test'

const quelle = readFileSync('widgets/travelpayouts/bootstrap.js', 'utf8')
const muster = quelle.match(/\/\^\[A-Z\]\{3\}\\d\{4\}[\s\S]*?\$\//)?.[0]
assert.ok(muster, 'Kabinenmuster fehlt in bootstrap.js')
const kabine = new Function(`return ${muster}`)() as RegExp

test('widget host accepts only verified Economy and Business searches', () => {
  for (const suche of [
    'ZRH1501BKK2',
    'ZRH1501BKKc2',
    'ZRH1501BKK06122',
    'ZRH1501BKK-HKT0612c211',
  ])
    assert.equal(kabine.test(suche), true, suche)
})

test('widget host still rejects unknown cabin codes and malformed searches', () => {
  for (const suche of [
    'ZRH1501BKKw2',
    'ZRH1501BKKf2',
    'ZRH1501BKK0612w2',
    'ZRH1501BKKf101',
    'ZRH1501BKK-HKT0612f211',
    'ZRH1501BKKx2',
    'ZRH1501BKKb2',
    'ZRH1501BKKW2',
    'ZRH1501BKK',
    'zrh1501BKK2',
    'ZRH1501BKK0',
    '',
  ])
    assert.equal(kabine.test(suche), false, suche)
})

test('widget host reports only height, readiness or error and cleans observers', () => {
  assert.match(quelle, /status: 'hoehe'/)
  assert.match(quelle, /pagehide/)
  assert.match(quelle, /disconnect\(\)/)
  assert.match(quelle, /shadowRoot/)
  assert.equal(kabine.source, FLUG_SUCHMUSTER.source)
})

test('widget host does not clamp a taller document down to the height cap', () => {
  assert.doesNotMatch(quelle, /if \(hoehe > HOEHE_MAX\) return HOEHE_MAX/)
  assert.match(quelle, /if \(hoehe > HOEHE_MAX\)/)
  assert.match(quelle, /report\('fehler'\)/)
})
