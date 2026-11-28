import assert from 'node:assert/strict'
import { test } from 'node:test'

import { fotoAlt } from './anzeige'
import { fotoAusAntwort, fotoSrc, istUnsplashFoto, type UnsplashFoto } from './foto'

const gueltig: UnsplashFoto = {
  quelle: 'unsplash',
  src: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1600',
  srcKlein: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=720',
  alt: 'Foto von Zermatt, Schweiz',
  fotograf: 'Max Muster',
  fotografUrl: 'https://unsplash.com/@maxmuster?utm_source=jetnity&utm_medium=referral',
  fotoUrl: 'https://unsplash.com/photos/Dwu85P9SOIk?utm_source=jetnity&utm_medium=referral',
  plattformUrl: 'https://unsplash.com/?utm_source=jetnity&utm_medium=referral',
  lizenzUrl: 'https://unsplash.com/license',
}

const commons = {
  src: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Beispiel.jpg',
  title: 'Beispiel.jpg',
  author: 'Erika',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Beispiel.jpg',
}

test('Alt-Text: Schweizer Schreibweise, Ort und Land, nie ß', () => {
  assert.equal(fotoAlt('Zermatt', 'CH'), 'Foto von Zermatt, Schweiz')
  assert.equal(fotoAlt('Lissabon', 'PT'), 'Foto von Lissabon, Portugal')
  assert.equal(fotoAlt('Zürich', 'CH'), 'Foto von Zürich, Schweiz')
  assert.equal(fotoAlt('Straßburg', 'FR'), 'Foto von Strassburg, Frankreich')
  assert.equal(fotoAlt('Bali', null), 'Foto von Bali')
  assert.equal(fotoAlt('Bali'), 'Foto von Bali')
  assert.equal(fotoAlt('  ', 'CH'), 'Foto')
  assert.equal(fotoAlt('Singapur', 'SG'), 'Foto von Singapur')
  for (const code of ['AT', 'DE', 'GB', 'BY', 'SZ', 'US', 'TR', 'PA', 'TH', 'ID', 'NL', 'FR']) {
    assert.ok(!/ß/.test(fotoAlt('Beispielstrasse Weißenburg', code)), code)
  }
})

test('Antwort des eigenen Wegs: ein gültiges Unsplash-Foto bleibt unverändert', () => {
  assert.deepEqual(fotoAusAntwort(gueltig), gueltig)
  assert.equal(istUnsplashFoto(fotoAusAntwort(gueltig)), true)
})

test('Antwort des eigenen Wegs: fremde Hosts, Zugangsdaten und fehlende Felder ergeben kein Foto', () => {
  for (const kaputt of [
    { ...gueltig, src: 'https://evil.example/photo-1.jpg' },
    { ...gueltig, srcKlein: 'http://images.unsplash.com/photo-1.jpg' },
    { ...gueltig, fotografUrl: 'https://unsplash.com.evil.example/@x' },
    { ...gueltig, fotoUrl: 'https://user:pw@unsplash.com/photos/x' },
    { ...gueltig, plattformUrl: 'javascript:alert(1)' },
    { ...gueltig, lizenzUrl: 'https://example.org/license' },
    { ...gueltig, alt: '' },
    { ...gueltig, fotograf: undefined },
  ]) {
    assert.equal(fotoAusAntwort(kaputt), null)
  }
  assert.equal(fotoAusAntwort(null), null)
  assert.equal(fotoAusAntwort('x'), null)
  assert.equal(fotoAusAntwort({}), null)
})

test('Antwort des eigenen Wegs: ein Commons-Foto behält seine bisherige Form', () => {
  const foto = fotoAusAntwort(commons)
  assert.deepEqual(foto, commons)
  assert.equal(istUnsplashFoto(foto), false)
  assert.equal(fotoAusAntwort({ ...commons, author: '' }), null)
  assert.equal(fotoAusAntwort({ ...commons, src: 12 }), null)
})

test('Grösse: Karten und Miniaturen nehmen die kleine Fassung, Commons hat nur eine', () => {
  assert.equal(fotoSrc(gueltig, 'gross'), gueltig.src)
  assert.equal(fotoSrc(gueltig, 'klein'), gueltig.srcKlein)
  assert.equal(fotoSrc(commons, 'klein'), commons.src)
})
