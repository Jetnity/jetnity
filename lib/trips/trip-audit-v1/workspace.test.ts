import assert from 'node:assert/strict'
import test from 'node:test'
import type { Trip } from '@/types/trips'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { attentionAbleiten } from '@/lib/trips/attention'
import { reiseschritteAbleiten } from '@/lib/trips/reiseschritte'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { tripAuditV1 } from './audit'
import { auditBereichUnauffaellig } from '@/components/trips/TripAuditV1Panel'
import { aufenthaltsBelege } from './workspace-befunde'

const reise = (): Trip => {
  const r = aufenthaltFixture()
  r.stages = [r.stages[1]!]
  r.startDate = r.stages[0]!.arrivalDate
  r.endDate = r.stages[0]!.departureDate
  r.origin = 'Split'
  r.originPlaceId = null
  r.days = r.days.slice(1,5).map((d, i) => ({ ...d, dayIndex: i + 1, items: d.items.filter(p => p.kind === 'stay') }))
  return r
}
const pruefen = (r: Trip) => tripAuditV1(r, r.ohneTag, { reisendeBearbeitbar: true })
function schritte(r: Trip) {
  return reiseschritteAbleiten({ reise: r, bericht: pruefen(r), attention: attentionAbleiten({ reise: r }), reisendeBearbeitbar: true, heute: '2026-12-08' })
}
const schritt = (r: Trip, id: string) => schritte(r).schritte.find(s => s.id === id)
test('A01/A17: freie Tage brauchen keine Aktivität; ein leerer Plan erhält keine Garantie', () => {
  const r = reise()
  const bericht = pruefen(r)
  assert.ok(bericht.tripId)
  assert.deepEqual(bericht.findings.filter(f => f.state === 'known_gap' || f.state === 'proven_conflict'), [])
  r.stages = []; r.days = []; r.startDate = r.endDate = null
  const leer = pruefen(r)
  assert.notEqual(leer.evaluation, 'complete')
  assert.doesNotMatch(JSON.stringify(leer), /Alles bereit|Reise ist sicher|Aktivität fehlt/)
  assert.equal(schritte(r).vollstaendig, false)
  assert.deepEqual(schritte(r).fertig, [])
})
test('A02/A16: genau eine fehlende Nacht führt zum richtigen Tag und verschwindet nach der Korrektur', () => {
  const r = reise()
  const stay = r.days[0]!.items[0]!
  stay.endsOn = '2026-12-12'
  const offen = pruefen(r).findings.find(f => f.domain === 'lodging' && f.state === 'known_gap')!
  assert.equal(offen.aktion?.planZiel?.id, 'day-4')
  const unterkunft = schritt(r, 'schritt:unterkunft')!
  assert.deepEqual(unterkunft.zeilen, ['1 Nacht ist noch offen: Split'])
  assert.deepEqual(unterkunft.neben?.ziel, { art: 'eintragen', vorgabe: { kind: 'stay', tagId: 'day-4', bis: '2026-12-13' } })
  stay.endsOn = '2026-12-13'
  assert.equal(schritt(r, 'schritt:unterkunft'), undefined)
  assert.ok(schritte(r).fertig.some(f => f.id === 'unterkunft' && f.text === 'Unterkunft für 3 Nächte'))
})
test('A03: eine belegte Nachtfähre wird aus der Lücke ausgeschnitten; Nachbarn bleiben offen', () => {
  const r = aufenthaltFixture()
  r.stages[0]!.arrivalDate = '2026-12-08'
  r.startDate = '2026-12-08'
  const f = pruefen(r).findings.filter(f => f.domain === 'lodging' && 'start' in f.evidence)
  assert.ok(f.some(f => 'start' in f.evidence && f.evidence.start === '2026-12-08' && f.evidence.end === '2026-12-09'))
  assert.ok(!f.some(f => 'start' in f.evidence && f.evidence.start <= '2026-12-09' && f.evidence.end > '2026-12-09'))
  r.days[0]!.items[0]!.mobilityEvidence = null
  assert.ok(pruefen(r).findings.some(f => f.domain === 'lodging' && 'start' in f.evidence && f.evidence.end === '2026-12-10'))
})
test('A03: Ein Umstieg mit einer Nacht am Boden zählt nicht als Fahrt über Nacht', () => {
  const r = aufenthaltFlugFixture()
  const flug = r.days[0]!.items[0]!
  const segmente = flug.routeItinerary!.legs[0]!.segments
  segmente[0]!.arrivalDate = segmente[0]!.departureDate
  segmente[0]!.arrivalTime = '23:15'
  const belege = aufenthaltsBelege(r, [flug])
  assert.deepEqual(belege.fahrnaechte, [])
  assert.match(pruefen(r).sections.find(s => s.domain === 'flights')!.detail, /1 Teilflug kommt an einem späteren Datum an\. Ob du dabei an Bord übernachtest, ist offen\./)
})
test('A04: zwei überlappende Aufenthalte behalten beide Originale und ihre Unsicherheit', () => {
  const r = reise(), erster = r.days[0]!.items[0]!
  r.days[0]!.items.push({ ...erster, id:'zweites-haus', title:'Zweites Haus' })
  const konflikt = pruefen(r).findings.find(f => f.title === 'Zwei Unterkünfte überschneiden sich')!
  assert.deepEqual(new Set(konflikt.refs.itemIds), new Set([erster.id, 'zweites-haus']))
  assert.equal(konflikt.state, 'possible_conflict')
  assert.deepEqual(konflikt.items?.map(i => i.title), [erster.title, 'Zweites Haus'])
})
test('A05/A06: fehlende Verbindung führt zum Abreisetag; gespeicherter Zug löst dieselbe Lücke', () => {
  const r = aufenthaltFixture(), tag = r.days[4]!
  const zug = tag.items.pop()!
  const fund = pruefen(r).findings.find(f => f.title === 'Verbindung offen: Split → Zagreb')!
  assert.equal(fund.aktion?.planZiel?.id, tag.id)
  assert.match(fund.detail, /13\. Dez\. in Split, 14\. Dez\. in Zagreb\.$/)
  assert.doesNotMatch(fund.detail, /\.\./)
  const offen = schritt(r, 'schritt:weiterreise')!
  assert.deepEqual(offen.zeilen, ['Split → Zagreb · 13. Dez.'])
  assert.ok(offen.haupt?.ziel.art === 'eintragen')
  assert.equal(offen.haupt.ziel.vorgabe.tagId, tag.id)
  tag.items.push(zug)
  assert.ok(!pruefen(r).findings.some(f => f.id === fund.id || /steht kein Flug im Plan/.test(f.title)))
  assert.equal(schritt(r, 'schritt:weiterreise'), undefined)
  assert.equal(schritt(r, 'schritt:anreise'), undefined)
})
for (const [anzahl, ersterSatz] of [
  [0, 'Kein Flug eingetragen.'],
  [1, '1 Flug im Plan.'],
  [2, '2 Flüge im Plan.'],
] as const) {
  test(`Flugplanung zählt gespeicherte Einträge mit Hin- und Rückflug: ${anzahl}`, () => {
    const r = aufenthaltFlugFixture()
    const tag = r.days[0]!
    const rundflug = tag.items[0]!
    tag.items = Array.from({ length: anzahl }, (_, i) => ({ ...rundflug, id: `roundtrip-${i}` }))

    const flugplanung = pruefen(r).sections.find(section => section.domain === 'flights')!
    assert.ok(flugplanung.detail.startsWith(ersterSatz), flugplanung.detail)
  })
}
test('A07/A08/A09: Hin-/Rückflug, Umstieg und wiederholter Ort; keine erfundene Dauer', () => {
  const r = aufenthaltFlugFixture(), flug = r.days[0]!.items[0]!
  for (const teil of flug.routeItinerary!.legs) teil.segments.reverse()
  const b = aufenthaltsBelege(r, [flug])
  assert.deepEqual(b.wege.map(w => [w.ab?.stage.name,w.an?.stage.name]), [['Zürich','Bangkok'],['Bangkok','Zürich']])
  assert.notEqual(b.wege[0]!.ab, b.wege[1]!.an)
  assert.deepEqual(b.fahrnaechte, [])
  const bericht = pruefen(r)
  assert.match(bericht.sections.find(s => s.domain === 'flights')!.detail, /2 Teilflüge kommen an einem späteren Datum an/)
  assert.match(bericht.sections.find(s => s.domain === 'flights')!.detail, /Umsteigezeit.*nicht sicher/)
  assert.ok(!bericht.findings.some(f => f.domain === 'mobility' && f.state === 'known_gap'))
})
test('A10/A11/A12/A15: Preise, Währungen, eigene Buchung und einmalige Kosten', () => {
  const r = aufenthaltFixture(), stay = r.days[1]!.items[0]!
  const kosten = pruefen(r).sections.find(s => s.domain === 'costs')!
  assert.match(kosten.detail,/CHF.*300/); assert.match(kosten.detail,/EUR.*75/)
  assert.ok(!pruefen(r).findings.some(f => f.domain === 'costs'))
  stay.bookingStatus = 'booked'; stay.bookingSource = 'user'
  stay.priceAmount = null; stay.priceCurrency = null
  const fund = pruefen(r).findings.find(f => f.domain === 'costs')!
  assert.deepEqual(fund.refs.itemIds, ['stay']); assert.equal(fund.state,'missing_data')
  assert.ok(pruefen(r).notChecked.some(grenze => /beim Anbieter.*«Gebucht» ist deine eigene Markierung/.test(grenze)))
  const flug = aufenthaltFlugFixture()
  assert.match(pruefen(flug).sections.find(s => s.domain === 'costs')!.detail,/CHF\s*600/)
  flug.days[0]!.items[0]!.priceAmount = null; flug.days[0]!.items[0]!.priceCurrency = null
  assert.deepEqual(pruefen(flug).findings.filter(f => f.domain === 'costs').map(f=>f.refs.itemIds), [['roundtrip']])
})
test('A13/A14: gefilterter Einreisestand und Dokumentaktion nur bei verfügbarem Personen-Editor', () => {
  const r = reise()
  for (const bearbeitbar of [false,true]) {
    const result = tripAuditV1(r, [], { reisendeBearbeitbar: bearbeitbar, einreise: [
      { countryCode:'AT', land:'Österreich', ampel:'neutral', ampelText:'Derzeit nicht verfügbar' }] })
    const section = result.sections.find(s => s.domain === 'entry')!
    assert.equal(section.coverage,'unavailable')
    assert.equal(section.detail,'Für deine Ziele liegt noch keine bestätigte Einreiseangabe vor.')
    const docs = result.findings.filter(f => f.domain === 'entry')
    assert.equal(docs.length,r.travellers)
    assert.equal(docs[0]!.aktion?.preparationZiel?.travellerClientRef,bearbeitbar ? 'traveller:1' : undefined)
  }
})
test('A18/A19/A20: Gast/Konto deterministisch, gezielte Priorität und keine Mutation', () => {
  const r = aufenthaltFixture()
  const stay = r.days[1]!.items[0]!
  const moved = punktAendern(r, stay, { art:'platzierung', dayId:'day-6' })
  const vorher = JSON.stringify(moved)
  const fund = pruefen(moved).findings.find(f => f.title === 'Ort und Reisetag passen nicht zusammen')!
  assert.match(fund.detail, /^Der Eintrag gehört zu Split, sein Reisetag zu Zagreb\. .*weicht vom geplanten Tag 14\. Dez\. 2026 ab\.$/)
  const a = schritte(moved)
  const b = schritte(JSON.parse(vorher))
  assert.deepEqual(a,b); assert.deepEqual(pruefen(moved),pruefen(JSON.parse(vorher)))
  assert.equal(a.schritte[0]!.id,fund.id)
  assert.equal(a.schritte[0]!.dringend,true)
  assert.ok(a.schritte[0]!.haupt?.ziel.art === 'oeffnen')
  assert.equal(a.schritte[0]!.haupt.ziel.aktion.planZiel?.id,'stay')
  assert.equal(new Set(a.schritte.map(p => p.id)).size,a.schritte.length)
  assert.equal(a.schritte.filter(p => p.dringend).length,1,'Ort und Termin desselben Eintrags sind ein Schritt')
  assert.equal(JSON.stringify(moved),vorher)
})
test('A21: unvollständiger Betrag, Doppelidentität und nicht zuordenbare Flugteile bleiben sichtbar offen', () => {
  const r = reise()
  r.days[0]!.items[0]!.priceCurrency = null
  assert.ok(pruefen(r).findings.some(f => f.evidence && 'status' in f.evidence && f.evidence.status === 'ungueltig'))
  r.ohneTag = [n12Punkt({ id:r.days[0]!.items[0]!.id, kind:'note', title:'Andere Identität' })]
  assert.equal(pruefen(r).evaluation,'incomplete')
  const flug = aufenthaltFlugFixture(), segmente = flug.days[0]!.items[0]!.routeItinerary!.legs[0]!.segments
  segmente[1]!.origin = segmente[0]!.origin
  assert.ok(pruefen(flug).findings.some(f => f.state === 'not_evaluable' && f.title === 'Flugteil nicht eindeutig zuordenbar'))
})

test('A10/A16: Ein fehlender Transferpreis verweist im Bericht auf den Eintrag; Null ist ein gespeicherter Preis', () => {
  const r = aufenthaltFixture()
  const zug = r.days[4]!.items[0]!
  zug.priceAmount = null
  zug.priceCurrency = null
  const kosten = pruefen(r).findings.find(f => f.domain === 'costs')!
  assert.deepEqual(kosten.aktion?.planZiel, { art:'item', id:zug.id })
  // Preise haben ihren Platz unter «Kosten» und werden unter «Noch zu erledigen» nicht wiederholt.
  assert.equal(schritt(r, kosten.id), undefined)
  zug.priceAmount = 0
  zug.priceCurrency = 'EUR'
  assert.ok(!pruefen(r).findings.some(f => f.domain === 'costs'))
})

test('A13: Der Einreisebereich erhält auch bei belegtem Visumbedarf kein Häkchen', () => {
  const r = reise()
  const zeitstempel = { createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' }
  r.travellers = 1
  r.party = [{ ...zeitstempel, id:'person', clientRef:'traveller:1', label:null, residenceCountryCode:'CH',
    citizenships:[{...zeitstempel, id:'ch', clientRef:'ch', countryCode:'CH'}],
    documents:[{...zeitstempel, id:'pass', clientRef:'pass', documentType:'passport', issuingCountryCode:'CH',
      citizenshipClientRef:'ch', expiresOn:'2030-12-31'}] }]
  const bericht = tripAuditV1(r, [], { einreise: [
    { countryCode:'ID', land:'Indonesien', ampel:'orange', ampelText:'Visum/ETA nötig – jetzt beantragen' }] })
  const bereich = bericht.sections.find(s => s.domain === 'entry')!
  assert.equal(bereich.coverage, 'complete')
  assert.match(bereich.detail, /Visum\/ETA nötig/)
  assert.ok(!bericht.findings.some(f => f.domain === 'entry'))
  assert.equal(auditBereichUnauffaellig(bereich, bericht), false)
  // Derselbe Stand in einem Bereich des Plans heisst: geprüft und nichts gefunden.
  const aufenthalte = bericht.sections.find(s => s.domain === 'stays')!
  assert.equal(auditBereichUnauffaellig(aufenthalte, bericht), true)
  assert.equal(auditBereichUnauffaellig(aufenthalte, { ...bericht, omittedFindings: 1 }), false)
  assert.equal(auditBereichUnauffaellig({ ...aufenthalte, coverage: 'partial' }, bericht), false)
})
