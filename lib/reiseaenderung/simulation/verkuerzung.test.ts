import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fixture } from '@/scripts/direct-trip-editing-1/fixture'
import { auswirkungen } from '../direct/auswirkungen'
import { varianteAusprobieren } from './variante'

test('B04: normale und gebuchte Planpunkte entfallender Tage bleiben ohne Tageszuordnung sichtbar', async () => {
  const basis = fixture(), seed = '99999999-5555-4444-8888-222222222222'
  const v = await varianteAusprobieren(basis,{duration:2},seed,'guest')
  assert(v.ok)
  const betroffen = basis.days.slice(2).flatMap(t => t.items)
  assert(betroffen.some(p => p.bookingStatus === 'booked') && betroffen.some(p => p.bookingStatus !== 'booked'))
  const zeilen = auswirkungen(basis,v.vorschau.nachher).flatMap(g => g.zeilen)
  for (const p of betroffen) {
    assert(v.vorschau.nachher.ohneTag.some(x => x.id === p.id && x.dayId === null))
    assert(zeilen.some(row => row.id === p.id && row.text.includes(p.title)))
  }
  const text = readFileSync('components/trips/ReiseAenderungManuell.tsx','utf8')
  assert(text.includes('Ihre Planpunkte bleiben ohne Tageszuordnung erhalten.'))
})
