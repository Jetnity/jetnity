import assert from 'node:assert/strict'
import { test } from 'node:test'

import { nenntName, normalisieren, ortPlausibel } from './plausibel'

const zermatt = { namen: ['Zermatt'], land: 'CH' }

test('Normalisierung: Akzente, Gross- und Kleinschreibung, Satzzeichen', () => {
  assert.equal(normalisieren('  Zürich,  Schweiz! '), 'zurich schweiz')
  assert.equal(normalisieren('São Paulo'), 'sao paulo')
  assert.equal(normalisieren('Weiß-Rußland'), 'weiss russland')
  assert.equal(normalisieren('København'), 'kobenhavn')
  assert.equal(normalisieren('Łódź'), 'lodz')
})

test('ein Name zählt nur als ganzes Wort', () => {
  assert.equal(nenntName(normalisieren('Romantik am Meer'), 'rom'), false)
  assert.equal(nenntName(normalisieren('Rom, Italien'), 'rom'), true)
  assert.equal(nenntName(normalisieren('Skyline of New York City'), 'new york'), true)
  assert.equal(nenntName(normalisieren('Newyorker Skyline'), 'new york'), false)
  assert.equal(nenntName('', ''), false)
})

test('plausibel: der belegte Ort steht in den Angaben und es gibt keinen Widerspruch', () => {
  assert.deepEqual(
    ortPlausibel(zermatt, { felder: ['Matterhorn above Zermatt', null, undefined, 'mountain'], land: 'Switzerland' }),
    { plausibel: true },
  )
  assert.deepEqual(ortPlausibel(zermatt, { felder: ['zermatt', 'switzerland'] }), { plausibel: true })
})

test('nicht plausibel: der Ort wird nicht genannt', () => {
  assert.deepEqual(ortPlausibel(zermatt, { felder: ['snow covered mountain', 'alps', 'switzerland'] }), {
    plausibel: false,
    grund: 'ort-nicht-genannt',
  })
  assert.deepEqual(ortPlausibel(zermatt, { felder: [] }), { plausibel: false, grund: 'ort-nicht-genannt' })
})

test('nicht plausibel: ein anderes Land wird genannt (Paris, Texas)', () => {
  const paris = { namen: ['Paris'], land: 'FR' }
  assert.deepEqual(ortPlausibel(paris, { felder: ['Paris, Texas, United States'] }), { plausibel: false, grund: 'anderes-land' })
  assert.deepEqual(ortPlausibel(paris, { felder: ['Paris', 'USA'] }), { plausibel: false, grund: 'anderes-land' })
  assert.deepEqual(ortPlausibel(paris, { felder: ['Paris'], land: 'United States' }), { plausibel: false, grund: 'anderes-land' })
  assert.deepEqual(ortPlausibel(paris, { felder: ['Paris'], land: 'US' }), { plausibel: false, grund: 'anderes-land' })
  assert.deepEqual(ortPlausibel(paris, { felder: ['Eiffel Tower', 'Paris', 'France'], land: 'France' }), { plausibel: true })
})

test('das erwartete Land ist kein Widerspruch, auch nicht in der Landessprache', () => {
  assert.deepEqual(ortPlausibel(zermatt, { felder: ['Zermatt', 'Schweiz'] }), { plausibel: true })
  assert.deepEqual(ortPlausibel(zermatt, { felder: ['Zermatt', 'Suisse'], land: 'CH' }), { plausibel: true })
})

test('ein Ortsname, der zugleich ein Ländername ist, zählt nicht als Widerspruch', () => {
  assert.deepEqual(ortPlausibel({ namen: ['Singapore'], land: 'SG' }, { felder: ['Singapore skyline'] }), { plausibel: true })
  assert.deepEqual(ortPlausibel({ namen: ['Panama', 'Panama City'], land: 'PA' }, { felder: ['Panama City'] }), { plausibel: true })
  assert.deepEqual(ortPlausibel({ namen: ['Luxembourg'], land: 'LU' }, { felder: ['Luxembourg city'] }), { plausibel: true })
})

test('England und Schottland gelten als Vereinigtes Königreich', () => {
  const edinburgh = { namen: ['Edinburgh'], land: 'GB' }
  assert.deepEqual(ortPlausibel(edinburgh, { felder: ['Edinburgh castle', 'Scotland'] }), { plausibel: true })
  assert.deepEqual(ortPlausibel({ namen: ['Birmingham'], land: 'GB' }, { felder: ['Birmingham', 'Alabama', 'USA'] }), {
    plausibel: false,
    grund: 'anderes-land',
  })
})

test('Namen unter drei Zeichen genügen nie', () => {
  assert.deepEqual(ortPlausibel({ namen: ['Ur', 'Aa'], land: 'IQ' }, { felder: ['Ur Aa'] }), { plausibel: false, grund: 'name-zu-kurz' })
})

test('Aliasse und Schreibvarianten des Ortes zählen', () => {
  const lissabon = { namen: ['Lissabon', 'Lisbon', 'Lisboa'], land: 'PT' }
  assert.deepEqual(ortPlausibel(lissabon, { felder: ['Yellow tram in Lisboa'] }), { plausibel: true })
  assert.deepEqual(ortPlausibel(lissabon, { felder: ['Yellow tram'] }), { plausibel: false, grund: 'ort-nicht-genannt' })
})
