import assert from 'node:assert/strict'
import test from 'node:test'

import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { tagText, verschiebeAenderung } from '@/lib/trips/reiseplan'
import { allePlanpunkte, punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import type { TripItem } from '@/types/trips'
import { verschiebeVorschau } from './vorschau'

test('Ohne gültige Auswahl gibt es keine Vorschau', () => {
  const reise = aufenthaltFixture()
  const punkt = reise.days[1]!.items[0]!
  for (const ziel of ['', 'day-2', 'entfernt']) assert.equal(verschiebeVorschau(reise, punkt, ziel), null)
})

test('Drei Nächte über den Jahreswechsel stimmen mit dem unveränderten Schreibvertrag überein', () => {
  const reise = aufenthaltFixture()
  const von = reise.days[1]!
  const nach = reise.days[2]!
  nach.dayDate = '2026-12-30'
  const punkt = von.items[0]!
  const vorher = structuredClone(reise)
  const vorschau = verschiebeVorschau(reise, punkt, nach.id)!
  assert.deepEqual(reise, vorher)
  assert.match(vorschau.bisher, /^Tag 2 · 10\. – 13\. Dez\. 2026$/)
  assert.match(vorschau.neu, /^Tag 3 · 30\. Dez\. 2026 – 2\. Jan\. 2027$/)
  const plan = punktAendern(reise, punkt, verschiebeAenderung(punkt, von, nach))
  assert.deepEqual(allePlanpunkte(plan).find(p => p.id === punkt.id),
    { ...punkt, dayId: nach.id, startsOn: '2026-12-30', endsOn: '2027-01-02' })
})

test('Nachtfahrt rückwärts, beide Endpunkte bleiben sichtbar', () => {
  const reise = aufenthaltFixture()
  reise.days[2]!.items.push({ ...reise.days[0]!.items.pop()!, dayId: 'day-3', startsOn: '2026-12-11', endsOn: '2026-12-12' })
  const v = verschiebeVorschau(reise, reise.days[2]!.items[0]!, 'day-2')!
  assert.equal(v.bisher, 'Tag 3 · 11. – 12. Dez. 2026')
  assert.equal(v.neu, 'Tag 2 · 10. – 11. Dez. 2026')
  assert.match(v.hinweis!, /Uhrzeiten bleiben gleich/)
})

test('Buchung, Herkunft, abweichendes Datum und alte unvollständige Zeiten bleiben geschützt', () => {
  for (const felder of [
    { bookingStatus: 'booked', bookingSource: 'user' }, { provider: 'test' }, { externalRef: 'synthetisch' },
    { bookingUrl: 'https://example.invalid/' }, { startsOn: '2026-12-12' }, { startsOn: null }, { startsAt: null },
  ] satisfies Partial<TripItem>[]) {
    const reise = aufenthaltFixture()
    const von = reise.days[4]!
    const nach = reise.days[2]!
    const punkt = von.items[0]!
    Object.assign(punkt, felder)
    const v = verschiebeVorschau(reise, punkt, nach.id)!
    assert.deepEqual([v.bisher, v.neu], [tagText(von), tagText(nach)])
    assert.match(v.hinweis!, /Nur der Platz im Plan ändert sich/)
    assert.equal(v.hinweis!.includes('Buchung'), punkt.bookingStatus === 'booked')
    const plan = punktAendern(reise, punkt, verschiebeAenderung(punkt, von, nach))
    assert.deepEqual(allePlanpunkte(plan).find(p => p.id === punkt.id), { ...punkt, dayId: nach.id })
  }
})

test('Flug mit mehreren Abschnitten behält alle Flugdaten', () => {
  const reise = aufenthaltFlugFixture()
  const vorher = structuredClone(reise)
  const v = verschiebeVorschau(reise, reise.days[0]!.items[0]!, 'day-4')!
  assert.match(v.hinweis!, /Flugdaten bleiben unverändert/)
  assert.deepEqual(reise, vorher)
})

test('Einplanen ohne Ausgangstag oder Zieldatum setzt kein Datum', () => {
  const reise = aufenthaltFixture()
  const punkt = reise.days[1]!.items[0]!
  reise.days[2]!.dayDate = null
  const v = verschiebeVorschau(reise, punkt, 'day-3')!
  assert.equal(v.neu, 'Tag 3')
  assert.match(v.hinweis!, /Nur der Platz/)
  reise.ohneTag.push({ ...reise.days[1]!.items.pop()!, dayId: null })
  const frei = verschiebeVorschau(reise, reise.ohneTag[0]!, 'day-4')!
  assert.equal(frei.bisher, 'Noch ohne Tag')
  assert.match(frei.hinweis!, /Nur der Platz/)
  assert.deepEqual(frei.konflikte, [])
})

test('Nur Konflikte des verschobenen Eintrags im Zielplan, keine alten oder fremden Paare', () => {
  const reise = aufenthaltFixture()
  const punkt = n12Punkt({ id: 'a', kind: 'activity', title: 'Rundgang', dayId: 'day-2', stageId: 'stage-b',
    startsOn: '2026-12-10', startsAt: '10:00', endsAt: '12:00' })
  reise.days[1]!.items.push(punkt, { ...punkt, id: 'alt' })
  const b = { ...punkt, id: 'b', title: 'Museum', dayId: 'day-3', startsOn: '2026-12-11', startsAt: '11:15', endsAt: '13:00' }
  reise.days[2]!.items.push(b, { ...b, id: 'anschluss', startsAt: '12:00' },
    { ...b, id: 'anderer-ort', stageId: 'stage-a' }, { ...b, id: 'offen', endsAt: null },
    { ...b, id: 'falsches-datum', startsOn: '2026-12-10' })
  const vorher = structuredClone(reise)
  assert.deepEqual(verschiebeVorschau(reise, punkt, 'day-3')!.konflikte,
    [{ andereId: 'b', titel: 'Museum', sicher: true, minuten: 45 }])
  assert.deepEqual(verschiebeVorschau(reise, punkt, 'day-4')!.konflikte, [])
  assert.deepEqual(reise, vorher)
  punkt.provider = 'test'
  assert.deepEqual(verschiebeVorschau(reise, punkt, 'day-3')!.konflikte, [], 'festes Datum weicht vom Zieltag ab')
})

test('Ortszeit allein ergibt höchstens einen möglichen Konflikt für Verbindungen', () => {
  const reise = aufenthaltFixture()
  const punkt = reise.days[4]!.items[0]!
  punkt.originPlaceId = punkt.destinationPlaceId = 'airport:ZRH'
  reise.days[2]!.items.push({ ...punkt, id: 'fahrt', title: 'Anschluss', dayId: 'day-3', startsOn: '2026-12-11', endsOn: '2026-12-11' })
  assert.deepEqual(verschiebeVorschau(reise, punkt, 'day-3')!.konflikte,
    [{ andereId: 'fahrt', titel: 'Anschluss', sicher: false, minuten: null }])
})

test('Ein veraltetes Original produziert keinen erfundenen Zeitbefund', () => {
  const reise = aufenthaltFixture()
  const alt = { ...reise.days[4]!.items[0]!, title: 'Alter Stand' }
  assert.equal(verschiebeVorschau(reise, alt, 'day-2')!.konflikte, null)
})
