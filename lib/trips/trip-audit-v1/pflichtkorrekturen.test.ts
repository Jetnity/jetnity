import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import EinreiseUndZiele from '@/components/trips/uebersicht/EinreiseUndZiele'
import Reiseschritte from '@/components/trips/uebersicht/Reiseschritte'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { officialLeer } from '@/lib/readiness/official'
import { credentialOptionsAus } from '@/lib/readiness/traveller-kontext'
import { attentionAbleiten, type AttentionPunkt } from '@/lib/trips/attention'
import { destinationEssentialsAbleiten } from '@/lib/trips/destination-essentials'
import { reiseschritteAbleiten } from '@/lib/trips/reiseschritte'
import type { Trip, TripTraveller } from '@/types/trips'
import { tripAuditV1 } from './audit'

const audit = (r: Trip) => tripAuditV1(r, r.ohneTag, { reisendeBearbeitbar: true })
const schritteAus = (r: Trip, attention = attentionAbleiten({ reise: r }), bericht = audit(r)) =>
  reiseschritteAbleiten({ reise: r, bericht, attention, reisendeBearbeitbar: true, heute: '2026-12-08' })
const flugbericht = (r: Trip) => audit(r).sections.find(s => s.domain === 'flights')!
const mobilitaet = (r: Trip) => audit(r).sections.find(s => s.domain === 'mobility')!
function nachtOffen(r: Trip) {
  return audit(r).findings.some(f => f.domain === 'lodging' && 'start' in f.evidence &&
    f.evidence.start <= '2026-12-09' && f.evidence.end > '2026-12-09')
}
function direkteFlugteile() {
  const r = aufenthaltFlugFixture()
  const legs = r.days[0]!.items[0]!.routeItinerary!.legs
  for (const leg of legs) {
    const [first, last] = leg.segments
    leg.segments = [{ ...first!, destination: last!.destination, arrivalDate: last!.arrivalDate, arrivalTime: last!.arrivalTime }]
  }
  return { r, legs }
}

for (const variante of ['nur ein Endpunkt', 'Zeitbasis offen', 'Umstiegsnacht', 'nur Mitternacht'] as const) {
  test('F1 · Unterkunftslücke bleibt sichtbar · ' + variante, () => {
    const r = aufenthaltFixture()
    r.stages[0]!.arrivalDate = r.startDate = '2026-12-08'
    const faehre = r.days[0]!.items[0]!
    if (variante === 'nur ein Endpunkt') faehre.destinationName = 'Unbekannter Hafen'
    if (variante === 'Zeitbasis offen') faehre.title = 'Fährverbindung'
    if (variante === 'Umstiegsnacht') faehre.mobilityChanges = 1
    if (variante === 'nur Mitternacht') { faehre.startsAt = '23:59'; faehre.endsAt = '00:01' }
    assert.equal(nachtOffen(r), true)
  })
}
test('F1 · Direktflug über die Datumsgrenze ersetzt keine Unterkunftsnacht', () => {
  const r = aufenthaltFixture()
  r.stages[0]!.arrivalDate = r.startDate = '2026-12-08'
  const [von, nach] = r.stages
  von!.name = 'Honolulu'; nach!.name = 'Kiritimati'
  const item = r.days[0]!.items[0]!
  const punkt = (city: string, airportCode: string, countryCode: string) => ({ city, airportCode, countryCode, country: null })
  Object.assign(item, { kind: 'flight', mobilityMode: null, mobilityEvidence: null, routeItinerary: {
    v: 1, type: 'flight_route_itinerary', legs: [{ segments: [{
      origin: punkt('Honolulu', 'HNL', 'US'), destination: punkt('Kiritimati', 'CXI', 'KI'),
      departureDate: item.startsOn, arrivalDate: item.endsOn, departureTime: '10:00', arrivalTime: '13:00',
    }] }],
  } })
  assert.equal(nachtOffen(r), true)
})
test('F2 · Beide vollständigen direkten Flugteile werden ausgewertet', () => {
  const { r } = direkteFlugteile()
  assert.equal(flugbericht(r).coverage, 'complete')
})
for (const variante of ['Endpunkt fehlt', 'Rückflugzeit fehlt', 'Segmentfolge offen'] as const) {
  test('F2 · Bekannter Hinflug und unvollständiger Rückflug · ' + variante, () => {
    const { r, legs } = direkteFlugteile()
    const rueck = legs[1]!.segments[0]!
    if (variante === 'Endpunkt fehlt') rueck.destination = { city: null, airportCode: null, country: null, countryCode: null }
    if (variante === 'Rückflugzeit fehlt') rueck.arrivalTime = null
    if (variante === 'Segmentfolge offen') legs[1]!.segments.push(structuredClone(rueck))
    assert.equal(flugbericht(r).coverage, 'partial')
    const erwartet = variante === 'Segmentfolge offen' ? /Teil 2/ : /Flugteil 2/
    assert.ok(audit(r).findings.some(f => f.domain === 'flights' && f.refs.itemIds?.includes('roundtrip') && erwartet.test(f.title + f.detail)))
  })
}
test('F3 · Eine bestätigte Hin- und Rückroute zählt zwei ausgewählte Abschnitte', () => {
  assert.match(mobilitaet(direkteFlugteile().r).detail, /2 Strecken geplant, noch nichts als gebucht markiert/)
})
test('F3 · Nachtfähre ausgewählt und Zug als gebucht markiert zählen je einmal', () => {
  const r = aufenthaltFixture()
  Object.assign(r.days[4]!.items[0]!, { bookingStatus: 'booked', bookingSource: 'user' })
  assert.match(mobilitaet(r).detail, /2 Strecken geplant, davon 1 von dir als gebucht markiert/)
})
test('F3 · Zwei gleich passende Züge lassen den Übergang und beide Originale offen', () => {
  const r = aufenthaltFixture(), zug = r.days[4]!.items[0]!
  r.days[4]!.items.push({ ...zug, id: 'zug-alternativ', bookingStatus: 'booked', bookingSource: 'user' })
  const bericht = audit(r)
  assert.ok(bericht.findings.some(f => f.state === 'not_evaluable' && /Split → Zagreb/.test(f.title)))
  assert.match(mobilitaet(r).detail, /1 Strecke geplant, noch nicht als gebucht markiert/)
  assert.ok(bericht.findings.some(f => f.domain === 'mobility' && ['train', 'zug-alternativ'].every(id => f.refs.itemIds?.includes(id))))
})
// Separate controls for the persisted values 0 (direct) and null (unknown).
for (const changes of [0, null] as const) {
  test(`F1 Nachreview · Nachtfähre mit mobilityChanges=${changes}`, () => {
    const r = aufenthaltFixture()
    r.startDate = r.stages[0]!.arrivalDate = '2026-12-08'
    r.days[0]!.items[0]!.mobilityChanges = changes
    assert.equal(nachtOffen(r), changes === null)
  })
}

for (const [fall, daten] of [
  ['Abfahrt fehlt', { startsOn: null }],
  ['Ankunft fehlt', { endsOn: null }],
  ['Abfahrt mitten im Aufenthalt', { startsOn: '2026-12-11' }],
  ['Ankunft nach dem Wechsel', { endsOn: '2026-12-14' }],
] as const) {
  test('F3 Nachreview · Split → Zagreb bleibt offen · ' + fall, () => {
    const r = aufenthaltFixture()
    Object.assign(r.days[4]!.items[0]!, daten)
    assert.ok(audit(r).findings.some(f => f.domain === 'stays' && f.state === 'not_evaluable' && /Split → Zagreb/.test(f.title)))
    assert.match(mobilitaet(r).detail, /1 Strecke geplant, noch nicht als gebucht markiert/)
  })
}

test('F3 Nachreview · Gleicher Stadtname überstimmt am Aufenthaltswechsel keine Flughafen-ID', () => {
  const { r } = direkteFlugteile()
  r.stages[1]!.placeId = 'airport:DMK'
  assert.match(mobilitaet(r).detail, /noch offen/)
  assert.equal(audit(r).findings.filter(f => f.domain === 'stays' && f.state === 'not_evaluable').length, 2)
})

function flugAbHeimat() {
  const { r, legs } = direkteFlugteile()
  r.originPlaceId = 'airport:ZRH'
  r.stages = [r.stages[1]!]
  r.days[0]!.items[0]!.stageId = null
  for (const tag of r.days) if (tag.stageId !== r.stages[0]!.id) tag.stageId = null
  return { r, hin: legs[0]!.segments[0]!, zurueck: legs[1]!.segments[0]! }
}

test('F3 Nachreview · Ergänzende Hin- und Rückkante binden beide lokalen Grenzdaten', () => {
  const { r } = flugAbHeimat()
  assert.match(mobilitaet(r).detail, /2 Strecken geplant/)
  // Derselbe Nachweis erledigt die An- und Rückreise unter «Noch zu erledigen».
  assert.ok(!schritteAus(r).schritte.some(s => s.id === 'schritt:anreise'))
  assert.ok(schritteAus(r).fertig.some(f => f.id === 'anreise' && f.text === 'Hin- und Rückreise'))
})

for (const fall of ['Abfahrt fehlt', 'Ankunft fehlt', 'Ankunft nach Reiseende', 'falsches Land', 'falscher Flughafen'] as const) {
  test('F3 Nachreview · Rückflug offen trotz gleichem Stadtnamen · ' + fall, () => {
    const { r, zurueck } = flugAbHeimat()
    if (fall === 'Abfahrt fehlt') zurueck.departureDate = null
    if (fall === 'Ankunft fehlt') zurueck.arrivalDate = null
    if (fall === 'Ankunft nach Reiseende') zurueck.arrivalDate = '2026-12-15'
    if (fall === 'falsches Land') zurueck.origin = { ...zurueck.origin, countryCode: 'US' }
    if (fall === 'falscher Flughafen') r.stages[0]!.placeId = 'airport:DMK'
    const bericht = audit(r)
    assert.ok(bericht.findings.some(f => f.domain === 'mobility' && f.refs.sectionId === 'return:stage-b' && f.state === 'unknown'))
    assert.doesNotMatch(mobilitaet(r).detail, /2 Strecken geplant/)
    // Unklar ist weder ein Schritt noch erledigt.
    assert.ok(!schritteAus(r).schritte.some(s => s.id === 'schritt:anreise'))
    assert.ok(!schritteAus(r).fertig.some(f => f.id === 'anreise'))
  })
}
test('F3 Nachreview · Ergänzende Zugkante benötigt auch das Ankunftsdatum', () => {
  const { r } = flugAbHeimat()
  const zug = aufenthaltFixture().days[4]!.items[0]!
  r.days[0]!.items = []
  Object.assign(zug, { dayId: 'day-5', stageId: 'stage-b', originName: 'Bangkok',
    destinationName: 'Zürich', destinationPlaceId: r.originPlaceId, endsOn: r.endDate })
  r.days[4]!.items = [zug]
  assert.match(mobilitaet(r).detail, /1 Strecke geplant/)
  zug.endsOn = null
  assert.ok(audit(r).findings.some(f => f.refs.sectionId === 'return:stage-b' && f.domain === 'mobility' && f.state === 'unknown'))
  assert.match(mobilitaet(r).detail, /Wie viele Strecken geplant sind, ist noch offen/)
})
test('F4 · Unabhängige Reisedaten, Zielland und personenspezifische Dokumentlücken bleiben sichtbar', () => {
  const r = aufenthaltFixture()
  r.startDate = r.endDate = null
  const attention = attentionAbleiten({ reise: r })
  const kontext = attention.punkte.find(p => p.id === 'official:insufficient_context')
  assert.deepEqual(new Set(kontext?.fehlenderKontext), new Set(['nationality', 'destination_country', 'travel_dates']))
  const { schritte } = schritteAus(r, attention)
  assert.deepEqual(schritte.find(s => s.id === 'schritt:zeitraum')?.haupt?.ziel, { art: 'reise-aendern', bereich: 'zeitraum' },
    'Reisedaten sind im Dokumenteditor nicht änderbar')
  const dokumente = schritte.find(s => s.id === 'schritt:dokumente')!
  assert.deepEqual(dokumente.zeilen, ['Für 2 Reisende fehlt noch die Staatsangehörigkeit.'])
  assert.deepEqual(dokumente.haupt?.ziel, { art: 'oeffnen', aktion: { art: 'bereich', bereich: 'uebersicht', preparationZiel: { bereich: 'reisende-dokumente' } } })
  for (const person of ['traveller:1', 'traveller:2']) {
    assert.ok(audit(r).findings.some(f => f.domain === 'entry' && f.aktion?.preparationZiel?.travellerClientRef === person), person)
  }
  // Das fehlende Reiseland steht dort, wo die Länder stehen.
  const einreise = renderToStaticMarkup(createElement(EinreiseUndZiele, { essentials: destinationEssentialsAbleiten({ reise: r }), zeilen: [], onEinreise: () => {}, onVorbereitung: () => {} }))
  assert.match(einreise, /Sobald ein Ziel mit Land feststeht/)
})
test('F4 · Der ablaufende Pass von Person 1 ersetzt den fehlenden Prüfkontext von Person 2 nicht', () => {
  const r = aufenthaltFixture()
  r.stages[1]!.countryCode = 'HR'
  const zeit = { createdAt: r.createdAt, updatedAt: r.updatedAt }
  r.party = [1, 2].map((n): TripTraveller => ({
    ...zeit, id: `p${n}`, clientRef: `traveller:${n}`, label: null, residenceCountryCode: null,
    citizenships: [{ ...zeit, id: `c${n}`, clientRef: `c${n}`, countryCode: 'CH' }],
    documents: [{ ...zeit, id: `d${n}`, clientRef: `d${n}`, documentType: 'passport',
      citizenshipClientRef: `c${n}`, issuingCountryCode: 'CH', expiresOn: n === 1 ? '2026-12-10' : '2030-12-10' }],
  }))
  assert.ok(schritteAus(r).fertig.some(f => f.id === 'dokumente'), 'ohne verlangte Angabe sind die Dokumente vollständig')
  const person = r.party[1]!
  const hinweis = officialLeer({ travellerClientRef: person.clientRef, credentialOptionRef: credentialOptionsAus(person)[0]!.optionRef,
    destinationCountryCode: 'HR', requirementType: 'visa', contextFingerprint: 'test', status: 'insufficient_context',
    missingFacts: ['residence'], freshness: 'current' })
  const { schritte, fertig } = schritteAus(r, attentionAbleiten({ reise: r, officialEvaluations: [hinweis] }))
  const ablauf = schritte[0]!
  assert.match(ablauf.titel, /Dokument läuft vor Reiseende ab · Reisende 1/)
  assert.equal(ablauf.dringend, true)
  assert.ok(ablauf.haupt?.ziel.art === 'oeffnen')
  assert.equal(ablauf.haupt.ziel.aktion.preparationZiel?.travellerClientRef, 'traveller:1')
  const separat = schritte.find(s => s.id === 'schritt:dokumente')!
  assert.deepEqual(separat.zeilen, ['Für 1 reisende Person fehlen noch Angaben zur Einreise.'])
  assert.ok(separat.haupt?.ziel.art === 'oeffnen')
  assert.equal(separat.haupt.ziel.aktion.preparationZiel?.travellerClientRef, 'traveller:2')
  assert.ok(!fertig.some(f => f.id === 'dokumente'), 'verlangte Angaben sind nicht erledigt')
})
test('F4 · Nur die belegte Terminabweichung desselben Eintrags wird ersetzt', () => {
  const r = aufenthaltFixture()
  r.days[1]!.items[0]!.startsOn = '2026-12-11'
  const vorher = attentionAbleiten({ reise: r })
  const id = 'item.date_mismatch:stay'
  assert.ok(vorher.punkte.some(p => p.id === id))
  const bericht = audit(r)
  const mitBericht = schritteAus(r, vorher, bericht).schritte
  assert.ok(!mitBericht.some(s => s.id === id))
  assert.deepEqual(mitBericht.filter(s => s.dringend).map(s => s.titel), ['Gespeicherter Termin weicht vom Reisetag ab'])
  const begrenzt = { ...bericht, limitReasons: ['output_limit'], omittedFindings: 1,
    findings: bericht.findings.filter(f => !f.refs.itemIds?.includes('stay')) }
  const ohneBefund = schritteAus(r, vorher, begrenzt)
  assert.ok(ohneBefund.schritte.some(s => s.id === id && s.dringend))
  assert.ok(!ohneBefund.fertig.some(f => f.id === 'dokumente' || f.id === 'unterkunft' || f.id === 'anreise' || f.id === 'weiterreise'))
})
test('F4 · Bei abgebrochener Prüfung bleiben belegte Lücken und Hinweise erhalten, nichts gilt als erledigt', () => {
  const r = aufenthaltFixture()
  r.startDate = r.stages[0]!.arrivalDate = '2026-12-08'
  r.days[0]!.items = []
  r.days[4]!.items = []
  const stay = r.days[1]!.items[0]!
  stay.startsOn = '2026-12-11'
  const original = attentionAbleiten({ reise: r })
  const defekt = structuredClone(r)
  defekt.ohneTag.push({ ...stay, dayId: null })
  const bericht = audit(defekt)
  assert.equal(bericht.evaluation, 'incomplete')
  assert.deepEqual(bericht.findings, [])
  const { schritte, fertig, vollstaendig } = schritteAus(r, original, bericht)
  assert.equal(schritte[0]!.id, 'item.date_mismatch:stay')
  assert.deepEqual(schritte.find(s => s.id === 'schritt:anreise')?.zeilen, ['Zürich → Ancona · 8. Dez.', 'Zagreb → Zürich · 14. Dez.'])
  assert.deepEqual(schritte.find(s => s.id === 'schritt:weiterreise')?.zeilen, ['Ancona → Split · 10. Dez.', 'Split → Zagreb · 13. Dez.'])
  assert.deepEqual(schritte.find(s => s.id === 'schritt:unterkunft')?.zeilen, ['3 Nächte sind noch offen: Ancona, Split und Zagreb'])
  assert.deepEqual(fertig, [])
  assert.equal(vollstaendig, false)
})
test('F4 · Kritische Sicherheitswarnung steht zuerst und bleibt vor den eingeklappten Schritten sichtbar', () => {
  const r = aufenthaltFixture()
  r.days[1]!.items[0]!.stageId = r.stages[2]!.id
  r.days[4]!.items = []
  const attention = attentionAbleiten({ reise: r })
  const warnung: AttentionPunkt = { id:'kritisch', signal:'safety.critical_warning', schwere:'blockierend', lage:'warning',
    ebene:'reise', titel:'Kritische Testwarnung', aktion:null }
  attention.punkte = [warnung, ...attention.punkte]
  const stand = schritteAus(r, attention)
  assert.ok(stand.schritte.length > 4)
  const html = renderToStaticMarkup(createElement(Reiseschritte, { stand, onSchritt: () => {} }))
  assert.match(html, /1 weiteren Schritt anzeigen/)
  const [erster] = [...html.matchAll(/<li data-reiseschritt="([^"]+)"/g)]
  assert.equal(erster![1], 'kritisch')
  assert.match(html.slice(0, html.indexOf('als-naechstes-weitere')), /Kritische Testwarnung/)
})
