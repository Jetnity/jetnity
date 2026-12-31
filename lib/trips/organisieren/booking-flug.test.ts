import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import { kategorieFuerBereich, modusAusQuery, modusUrl } from '../workspace-mode'

test('Flugsuche ohne Partnerformular, Redirect, Werbekennung oder verwaisten Aufrufer', () => {
  const folder = 'components/trips/organisieren/'
  assert.equal(existsSync(folder + 'fluege/BookingFlugsuche.tsx'), false)
  assert.equal(existsSync('lib/trips/organisieren/booking-flug.ts'), false)
  for (const file of ['Flugsuche', 'fluege/Flugergebnisse', 'fluege/Flugvergleich']) {
    const source = readFileSync(folder + file + '.tsx', 'utf8')
    assert.doesNotMatch(source, /booking|dpbolvw|anrdoezrs|101919996|14082404|formAction|target="_blank"/i)
  }
  const source = readFileSync(folder + 'Flugsuche.tsx', 'utf8')
  assert.match(source, /<Flugvergleich /)
  assert.match(source, /<SelbstEintragen kategorie="fluege"/)
})

test('Neue Kategorien und bestehende Bereichslinks öffnen denselben Organisationsreiter', () => {
  for (const bereich of ['fluege', 'unterkunft', 'aktivitaeten', 'mobilitaet'] as const) {
    const vorher = modusAusQuery(new URLSearchParams({ ansicht: 'organisieren', bereich }))
    assert.equal(kategorieFuerBereich(vorher.bereich), bereich === 'mobilitaet' ? 'verbindungen' : bereich)
  }
  const modus = modusAusQuery(new URLSearchParams('ansicht=organisieren&kategorie=mietwagen'))
  assert.equal(modus.kategorie, 'mietwagen')
  assert.equal(modusUrl('/reisen/test', modus), '/reisen/test?ansicht=organisieren&kategorie=mietwagen')
  assert.equal(
    modusUrl('/reisen/test?ansicht=organisieren&kategorie=mietwagen', {
      ansicht: 'uebersicht',
      bereich: null,
    }),
    '/reisen/test',
  )
})
