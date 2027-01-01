// Strecken, Nächte, Widersprüche und Vorgaben unter «Noch zu erledigen». Die Reiseprüfung entscheidet,
// `reiseschritteAbleiten` bündelt: Offenes genau einmal, Unklares nie als offen und nie als erledigt.

import assert from 'node:assert/strict'
import test from 'node:test'

import { beispielreise } from '@/lib/reiseaenderung/fixtures/reise'
import { attentionAbleiten } from '@/lib/trips/attention'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { reiseschritteAbleiten, type EintragVorgabe, type Reiseschritt } from '@/lib/trips/reiseschritte'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { wiederholteEtappenReise, wiederholterNameReise } from '@/lib/trips/ux-u1c-route-design-alignment-1/fixture'
import type { Trip, TripItem, TripStage, TripTraveller } from '@/types/trips'
import { tripAuditV1 } from './audit'

const pruefen = (reise: Trip) => tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
function stand(reise: Trip, heute: string | null = null, bericht = pruefen(reise)) {
  return reiseschritteAbleiten({ reise, bericht, attention: attentionAbleiten({ reise }), reisendeBearbeitbar: true, heute })
}
const schritt = (reise: Trip, id: string, heute?: string): Reiseschritt | undefined => stand(reise, heute).schritte.find((eintrag) => eintrag.id === id)
function vorgabe(aktion: Reiseschritt['haupt']): EintragVorgabe {
  assert.ok(aktion?.ziel.art === 'eintragen', JSON.stringify(aktion))
  return aktion.ziel.vorgabe
}

function lueckeReise(): Trip {
  const reise = aufenthaltFixture()
  reise.days[4]!.items = []
  return reise
}

function zeitreise(items: TripItem[]): Trip {
  const result = beispielreise()
  result.days = [{ ...result.days[0]!, items }]
  return result
}
function termin(id: string, changes: Partial<TripItem> = {}): TripItem {
  return {
    ...beispielreise().days[0]!.items[0]!,
    id, title: `Transfer ${id}`, kind: 'transfer',
    startsOn: '2026-09-12', endsOn: '2026-09-12', startsAt: '10:00', endsAt: '11:00',
    provider: null, externalRef: null, bookingUrl: null, priceAmount: null, priceCurrency: null,
    mobilityEvidence: 'user', originPlaceId: 'airport:ZRH', destinationPlaceId: 'airport:ZRH',
    ...changes,
  }
}

/** Zürich → Rom (3 Nächte) → Neapel (2 Nächte) → Zürich. Jeder Tag gehört zu einem Aufenthalt. */
function rundreise(): Trip {
  const etappe = (id: string, name: string, position: number, arrivalDate: string, departureDate: string): TripStage =>
    ({ id, name, position, arrivalDate, departureDate, placeId: null, countryCode: 'IT', latitude: null, longitude: null })
  const tag = (index: number, stageId: string) => ({ id: `tag-${index}`, dayIndex: index, stageId, dayDate: `2027-05-0${index}`, title: null, items: [] })
  return {
    ...aufenthaltFixture(), origin: 'Zürich', originPlaceId: null, startDate: '2027-05-01', endDate: '2027-05-06',
    stages: [etappe('rom', 'Rome', 1, '2027-05-01', '2027-05-04'), etappe('neapel', 'Naples', 2, '2027-05-04', '2027-05-06')],
    days: [tag(1, 'rom'), tag(2, 'rom'), tag(3, 'rom'), tag(4, 'neapel'), tag(5, 'neapel'), tag(6, 'neapel')],
  }
}
const fahrt = (id: string, dayId: string, datum: string, von: string, nach: string, teil: Partial<TripItem> = {}) => n12Punkt({
  id, kind: 'transfer', title: `${von}–${nach}`, dayId, startsOn: datum, endsOn: datum, mobilityMode: 'rail', mobilityEvidence: 'user', originName: von, destinationName: nach, ...teil })
const unterkunft = (title: string, dayId: string, stageId: string, startsOn: string, endsOn: string | null) => n12Punkt({ id: `stay-${dayId}`, kind: 'stay', title, dayId, stageId, startsOn, endsOn })

test('A: eine offene Verbindung zwischen zwei Aufenthalten ist genau ein Schritt mit Strecke, Datum und Vorgabe', () => {
  const reise = lueckeReise()
  const fund = pruefen(reise).findings.find((eintrag) => eintrag.title === 'Verbindung offen: Split → Zagreb')!
  assert.equal(fund.state, 'known_gap')
  const weiter = schritt(reise, 'schritt:weiterreise')!
  assert.equal(weiter.titel, 'Weiterreise nach Zagreb planen')
  assert.deepEqual(weiter.zeilen, ['Split → Zagreb · 13. Dez.'])
  assert.deepEqual(vorgabe(weiter.haupt), {
    kind: 'transfer', tagId: 'day-5', titel: 'Split → Zagreb', bis: '2026-12-13',
    von: { name: 'Split', placeId: null }, nach: { name: 'Zagreb', placeId: null },
  })
  assert.equal(fund.aktion?.planZiel?.id, 'day-5', 'Bericht und Schritt führen zum selben Reisetag')
  assert.deepEqual(weiter.neben, { label: 'Verbindungen suchen', ziel: { art: 'suchen', kategorie: 'verbindungen', kanteId: 'connection:stage-b:stage-c' } })
  assert.equal(stand(reise).schritte.filter((eintrag) => /Zagreb/.test(eintrag.titel + eintrag.zeilen.join())).length, 2, 'Strecke einmal, dazu nur die Frage nach Erlebnissen')
})

test('A: ein lokaler Transfer im Plan lässt offene Weiterreisen stehen', () => {
  const reise = rundreise()
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')?.zeilen, ['Rom → Neapel · 4. Mai'])
  reise.days[1]!.items = [fahrt('tram', 'tag-2', '2027-05-02', 'Rome', 'Rome', { stageId: 'rom' })]
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')?.zeilen, ['Rom → Neapel · 4. Mai'])
  // An- und Rückreise nennt die Prüfung jetzt unklar: weder offen noch erledigt.
  assert.equal(schritt(reise, 'schritt:anreise'), undefined)
  assert.ok(!stand(reise).fertig.some((bereich) => bereich.id === 'anreise' || bereich.id === 'weiterreise'))
})

test('Tagesbezug: Der Bericht nennt beide gespeicherten Reisetage, ohne Abfahrt oder Ankunft abzuleiten', () => {
  const wege = (reise: Trip) => pruefen(reise).findings.filter((fund) => fund.title.startsWith('Verbindung offen'))
  const reise = lueckeReise()
  assert.equal(reise.stages[2]!.arrivalDate, '2026-12-13', 'Der Aufenthalt beginnt am Vortag des ersten Reisetags in Zagreb')
  const [fund] = wege(reise)
  assert.deepEqual(fund!.refs.dayIds, ['day-5', 'day-6'])
  assert.equal(fund!.detail, 'Dafür ist noch keine Verbindung eingetragen. Reisetage: 13. Dez. in Split, 14. Dez. in Zagreb.')

  for (const tag of reise.days) tag.dayDate = null
  assert.match(wege(reise)[0]!.detail, /Reisetage: Tag 5 in Split, Tag 6 in Zagreb\.$/)

  // Zweimal dieselbe Strecke: Die Reisetage unterscheiden die Hinweise.
  const doppelt = wege(wiederholteEtappenReise()).filter((eintrag) => eintrag.title === 'Verbindung offen: A → B')
  assert.equal(doppelt.length, 2)
  assert.equal(new Set(doppelt.map((eintrag) => eintrag.detail)).size, 2)
  for (const eintrag of doppelt) assert.equal(eintrag.aktion?.planZiel?.id, eintrag.refs.dayIds![0])
})

test('Tagesbezug: Der Schritt nennt das gespeicherte Datum und erfindet keines', () => {
  const reise = lueckeReise()
  reise.stages[2]!.arrivalDate = null
  reise.stages[2]!.departureDate = null
  // Ohne Datum am Aufenthalt zählt der erste Reisetag dort.
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')?.zeilen, ['Split → Zagreb · 14. Dez.'])
  assert.equal(vorgabe(schritt(reise, 'schritt:weiterreise')!.haupt).tagId, 'day-6')
  assert.equal(vorgabe(schritt(reise, 'schritt:weiterreise')!.haupt).bis, undefined)

  for (const tag of reise.days) tag.dayDate = null
  const undatiert = schritt(reise, 'schritt:weiterreise')!
  assert.deepEqual(undatiert.zeilen, ['Split → Zagreb'])
  assert.deepEqual(undatiert.haupt, { label: 'Verbindung planen', ziel: { art: 'suchen', kategorie: 'verbindungen', kanteId: 'connection:stage-b:stage-c' } })
  assert.equal(undatiert.neben, null, 'ohne eindeutigen Reisetag gibt es keinen Eintrag')
})

test('Tagesbezug: zwei Reisetage mit demselben Datum ergeben keinen geratenen Tag', () => {
  const reise = rundreise()
  reise.days.push({ ...reise.days[3]!, id: 'tag-7', dayIndex: 7 })
  assert.equal(schritt(reise, 'schritt:weiterreise')!.haupt?.label, 'Verbindung planen')
})

test('B: eine gespeicherte Verbindung erledigt ihre Strecke; als gebucht gilt sie nur durch die eigene Markierung', () => {
  const reise = aufenthaltFixture()
  const zug = reise.days[4]!.items[0]!
  assert.equal(schritt(reise, 'schritt:weiterreise'), undefined)
  zug.bookingStatus = 'booked'
  zug.bookingSource = 'user'
  assert.match(pruefen(reise).sections.find((section) => section.domain === 'mobility')!.detail, /davon 1 von dir als gebucht markiert/)
  assert.equal(schritt(reise, 'schritt:weiterreise'), undefined)
})

test('C: ein gespeicherter Hin- und Rückflug ist weder als Weiterreise noch als Rückreise offen', () => {
  const reise = aufenthaltFlugFixture()
  const { schritte } = stand(reise)
  assert.equal(new Set(schritte.map((eintrag) => eintrag.id)).size, schritte.length)
  assert.ok(!schritte.some((eintrag) => eintrag.id === 'schritt:anreise' || eintrag.id === 'schritt:weiterreise'))
})

test('C: wiederholte Orte bleiben getrennte Aufenthalte, auch der Weg zurück', () => {
  const reise = wiederholteEtappenReise()
  const weiter = schritt(reise, 'schritt:weiterreise')!
  assert.equal(weiter.titel, 'Weiterreise zwischen deinen Zielen planen')
  assert.deepEqual(weiter.zeilen, ['A → B · 3. Nov.', 'B → A · 5. Nov.', 'A → B · 7. Nov.'])
  assert.equal(vorgabe(weiter.haupt).tagId, 'day-3')

  // Ist nur noch die Rückkehr offen, kennt die Verbindungssuche diese Strecke nicht und beginnt ohne Vorauswahl.
  reise.days[1]!.items = [fahrt('ab-1', 'day-2', '2026-11-02', 'A', 'B', { endsOn: '2026-11-03' })]
  reise.days[5]!.items = [fahrt('ab-2', 'day-6', '2026-11-06', 'A', 'B', { endsOn: '2026-11-07' })]
  const zurueck = schritt(reise, 'schritt:weiterreise')!
  assert.deepEqual(zurueck.zeilen, ['B → A · 5. Nov.'])
  assert.equal(zurueck.titel, 'Weiterreise nach A planen')
  assert.deepEqual(zurueck.neben, { label: 'Verbindungen suchen', ziel: { art: 'suchen', kategorie: 'verbindungen' } })

  const namen = wiederholterNameReise()
  assert.deepEqual(schritt(namen, 'schritt:weiterreise')!.zeilen, ['Bangkok → Chiang Mai · 3. Nov.', 'Chiang Mai → Bangkok · 5. Nov.'])
  assert.deepEqual(schritt(namen, 'schritt:aktivitaeten')!.zeilen, ['Was möchtest du in Bangkok und Chiang Mai erleben?'])
})

test('C: Der zweite Besuch hat seinen eigenen ersten Tag, nicht das Datum am Ziel', () => {
  const reise = wiederholteEtappenReise()
  reise.stages.find((etappe) => etappe.name === 'A')!.arrivalDate = '2026-11-01'
  reise.stages.find((etappe) => etappe.name === 'A')!.departureDate = '2026-11-03'
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')!.zeilen, ['A → B · 3. Nov.', 'B → A · 5. Nov.', 'A → B · 7. Nov.'])
})

test('C: Der Tagesplan geht der Reihenfolge der Ziele vor. Eine Strecke, die er überspringt, ist weder offen noch geplant', () => {
  const reise = rundreise()
  reise.stages.push({ ...reise.stages[1]!, id: 'bari', name: 'Bari', position: 3, arrivalDate: '2027-05-06', departureDate: '2027-05-07' })
  reise.endDate = '2027-05-07'
  reise.days = ['rom', 'rom', 'neapel', 'neapel', 'rom', 'bari', 'bari'].map((stageId, index) => ({ ...reise.days[0]!, id: `tag-${index + 1}`, dayIndex: index + 1, stageId, dayDate: `2027-05-0${index + 1}`, items: [] }))
  assert.ok(pruefen(reise).findings.some((fund) => fund.refs.sectionId === 'connection:neapel:bari' && fund.state === 'known_gap'), 'Die Prüfung folgt hier der Reihenfolge der Ziele')
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')!.zeilen, ['Rom → Neapel · 4. Mai', 'Neapel → Rom · 5. Mai', 'Rom → Bari · 6. Mai'])
  // Sind alle Strecken des Tagesplans eingetragen, nennt der Bericht diese eine weiter als offen.
  const bericht = pruefen(reise)
  const eingetragen = stand(reise, null, { ...bericht, findings: bericht.findings.filter((fund) => fund.domain !== 'stays') })
  assert.ok(!eingetragen.schritte.some((eintrag) => eintrag.id === 'schritt:weiterreise'))
  assert.ok(!eingetragen.fertig.some((bereich) => bereich.id === 'weiterreise'))
  // Bricht die Prüfung ab, bleibt nur die Reihenfolge der Ziele, ohne die übersprungene Strecke.
  const abgebrochen = stand(reise, null, { ...bericht, findings: [], sections: bericht.sections.map((section) => ({ ...section, coverage: 'not_run' })) })
  assert.deepEqual(abgebrochen.schritte.find((eintrag) => eintrag.id === 'schritt:weiterreise')!.zeilen, ['Rom → Neapel · 4. Mai'])
})

test('C: Ein Ziel ohne Reisetage verdoppelt keine Strecke. Am Anfang oder Ende bleibt sein Weg offen', () => {
  const reise = rundreise()
  const [, neapel] = reise.stages as [TripStage, TripStage]
  const capri: TripStage = { ...neapel, id: 'capri', name: 'Capri', arrivalDate: null, departureDate: null }
  reise.stages.push(capri)
  neapel.position = 3
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')!.zeilen, ['Rom → Neapel · 4. Mai'])
  assert.equal(schritt(reise, 'schritt:aufenthalte'), undefined, 'Alle Tage sind verteilt, Capri hat bewusst keinen')

  neapel.position = 2
  capri.position = 3
  capri.arrivalDate = '2027-05-06'
  reise.days[5]!.stageId = null
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')!.zeilen, ['Rom → Neapel · 4. Mai', 'Neapel → Capri · 6. Mai'])
  assert.deepEqual(schritt(reise, 'schritt:aufenthalte')!.zeilen, ['Wie viele Tage bleibst du in Capri?'])

  const [rom] = reise.stages
  Object.assign(capri, { position: 1, arrivalDate: null })
  Object.assign(rom!, { position: 2 })
  neapel.position = 3
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')!.zeilen, ['Capri → Rom · 1. Mai', 'Rom → Neapel · 4. Mai'])
})

test('C: Liegt ein freier Tag dazwischen, bleibt der Weg über das Ziel ohne Reisetage stehen', () => {
  const reise = rundreise()
  const [, neapel] = reise.stages as [TripStage, TripStage]
  reise.stages.push({ ...neapel, id: 'capri', name: 'Capri', position: 2, arrivalDate: '2027-05-04', departureDate: '2027-05-05' })
  Object.assign(neapel, { position: 3, arrivalDate: '2027-05-05' })
  reise.days[3]!.stageId = null
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')!.zeilen, ['Rom → Capri · 4. Mai', 'Capri → Neapel · 5. Mai'])
})

test('C: Endet die Reise an einem anderen als dem letzten Ziel, gelten An- und Rückreise nicht als geplant', () => {
  const reise = rundreise()
  reise.days[5]!.stageId = 'rom'
  reise.days[0]!.items = [fahrt('hin', 'tag-1', '2027-05-01', 'Zürich', 'Rome')]
  const { fertig, vollstaendig } = stand(reise)
  assert.ok(!stand(reise).schritte.some((eintrag) => eintrag.id === 'schritt:anreise'))
  assert.ok(!fertig.some((bereich) => bereich.id === 'anreise'))
  assert.equal(vollstaendig, false)
})

test('D: nicht vergleichbare Zeiten sind kein Schritt; der Bericht nennt sie nicht prüfbar', () => {
  const reise = zeitreise([termin('a'), termin('b', { startsAt: null })])
  const bericht = pruefen(reise)
  const fund = bericht.findings.find((eintrag) => eintrag.domain === 'time')!
  assert.equal(fund.state, 'not_evaluable')
  assert.equal(fund.aktion, undefined)
  const { schritte, vollstaendig } = stand(reise, null, bericht)
  assert.ok(!schritte.some((eintrag) => eintrag.id === fund.id))
  assert.equal(vollstaendig, false)
})

test('E: mögliche und belegte Überschneidungen stehen einzeln, zuerst und ohne stärkere Aussage als der Befund', () => {
  const reise = zeitreise([termin('a', { title: 'Museum' }), termin('b', { title: 'Stadtführung', startsAt: '10:30', endsAt: '11:30' })])
  const bericht = pruefen(reise)
  const fund = bericht.findings.find((eintrag) => eintrag.domain === 'time')!
  assert.equal(fund.state, 'possible_conflict')
  const [erster] = stand(reise, null, bericht).schritte
  assert.equal(erster!.id, fund.id)
  assert.equal(erster!.dringend, true)
  assert.equal(erster!.titel, 'Zwei Termine könnten sich überschneiden')
  assert.deepEqual(new Set(erster!.zeilen[0]!.split(' und ')), new Set(['Museum', 'Stadtführung']))
  assert.deepEqual(erster!.haupt, { label: 'Eintrag ansehen', ziel: { art: 'oeffnen', aktion: fund.aktion } })
  assert.equal(erster!.neben, null)
})

test('E: mehrere Überschneidungen bleiben einzelne Schritte in der Reihenfolge des Berichts', () => {
  const reise = zeitreise([termin('a'), termin('b', { startsAt: '10:30', endsAt: '11:30' }), termin('c', { startsAt: '10:45', endsAt: '11:45' }), termin('d', { startsAt: '10:50', endsAt: '11:50' })])
  const bericht = pruefen(reise)
  const konflikte = bericht.findings.filter((fund) => fund.state === 'possible_conflict').map((fund) => fund.id)
  assert.ok(konflikte.length > 3)
  assert.deepEqual(stand(reise, null, bericht).schritte.slice(0, konflikte.length).map((eintrag) => eintrag.id), konflikte)
})

test('F: leerer Plan, Prüffehler, fehlende Prüfbereiche und Berichtsgrenze erzeugen kein «erledigt» und kein «vollständig»', () => {
  const leer = aufenthaltFixture()
  leer.stages = []
  leer.days = []
  leer.startDate = leer.endDate = null
  assert.deepEqual(stand(leer).schritte.map((eintrag) => eintrag.id), ['schritt:zeitraum', 'schritt:dokumente'])
  assert.deepEqual(stand(leer).fertig, [])
  assert.equal(stand(leer).vollstaendig, false)

  // Doppelte Kennung: Die Prüfung bricht ab. Offene Strecken und Nächte kommen dann aus dem Plan selbst.
  const abgebrochen = rundreise()
  abgebrochen.days[0]!.items = [unterkunft('Hotel Roma', 'tag-1', 'rom', '2027-05-01', '2027-05-03')]
  abgebrochen.ohneTag = [{ ...abgebrochen.days[0]!.items[0]!, dayId: null }]
  assert.ok(pruefen(abgebrochen).sections.every((section) => section.coverage === 'not_run'))
  assert.deepEqual(stand(abgebrochen).fertig, [])
  assert.equal(stand(abgebrochen).vollstaendig, false)
  assert.deepEqual(schritt(abgebrochen, 'schritt:anreise')?.zeilen, ['Zürich → Rom · 1. Mai', 'Neapel → Zürich · 6. Mai'])
  assert.deepEqual(schritt(abgebrochen, 'schritt:weiterreise')?.zeilen, ['Rom → Neapel · 4. Mai'])
  assert.deepEqual(schritt(abgebrochen, 'schritt:unterkunft')?.zeilen, ['3 Nächte sind noch offen: Rom und Neapel'])

  const viele = zeitreise(Array.from({ length: 150 }, (_, index) => termin(`item-${index}`)))
  const begrenzt = pruefen(viele)
  assert.ok(begrenzt.omittedFindings > 0)
  assert.deepEqual(stand(viele, null, begrenzt).fertig.filter((bereich) => bereich.id !== 'aktivitaeten'), [])
  assert.equal(stand(viele, null, begrenzt).vollstaendig, false)
})

test('Nächte: chronologisch gebündelt, mit dem frühesten offenen Aufenthalt als Ziel der Suche und der Vorgabe', () => {
  const reise = rundreise()
  const alle = schritt(reise, 'schritt:unterkunft')!
  assert.deepEqual(alle.zeilen, ['5 Nächte sind noch offen: Rom und Neapel'])
  assert.deepEqual(alle.haupt?.ziel, { art: 'suchen', kategorie: 'unterkunft', etappeId: 'rom' })
  assert.deepEqual(vorgabe(alle.neben), { kind: 'stay', tagId: 'tag-1', bis: '2027-05-04' })

  reise.days[0]!.items = [unterkunft('Hotel Roma', 'tag-1', 'rom', '2027-05-01', '2027-05-03')]
  const rest = schritt(reise, 'schritt:unterkunft')!
  assert.deepEqual(rest.zeilen, ['3 Nächte sind noch offen: Rom und Neapel'])
  assert.deepEqual(vorgabe(rest.neben), { kind: 'stay', tagId: 'tag-3', bis: '2027-05-04' })

  reise.days[2]!.items = [unterkunft('Hotel Termini', 'tag-3', 'rom', '2027-05-03', '2027-05-04')]
  reise.days[3]!.items = [unterkunft('Hotel Napoli', 'tag-4', 'neapel', '2027-05-04', '2027-05-06')]
  assert.equal(schritt(reise, 'schritt:unterkunft'), undefined)
  assert.ok(stand(reise).fertig.some((bereich) => bereich.text === 'Unterkunft für 5 Nächte'))
})

test('Nächte: Am Wechseltag beginnt der neue Eintrag beim richtigen Ziel, auch wenn der Tag zweimal im Plan steht', () => {
  const reise = rundreise()
  reise.days.splice(3, 0, { ...reise.days[2]!, id: 'abreise-rom', dayDate: '2027-05-04' })
  reise.days.forEach((tag, index) => { tag.dayIndex = index + 1 })
  reise.days[0]!.items = [unterkunft('Hotel Roma', 'tag-1', 'rom', '2027-05-01', '2027-05-04')]
  assert.deepEqual(vorgabe(schritt(reise, 'schritt:unterkunft')!.neben), { kind: 'stay', tagId: 'tag-4', bis: '2027-05-06' })
})

test('Nächte: eine belegte Nachtfähre braucht keine Unterkunft und zählt nicht als eine', () => {
  const reise = aufenthaltFixture()
  reise.stages[0]!.arrivalDate = reise.startDate = '2026-12-08'
  assert.deepEqual(schritt(reise, 'schritt:unterkunft')?.zeilen, ['2 Nächte sind noch offen: Ancona und Zagreb'])
  reise.days[0]!.items.push(unterkunft('Hotel Ancona', 'day-1', 'stage-a', '2026-12-08', '2026-12-09'))
  reise.days[4]!.items.push(unterkunft('Hotel Zagreb', 'day-5', 'stage-b', '2026-12-13', '2026-12-14'))
  assert.equal(schritt(reise, 'schritt:unterkunft'), undefined)
  assert.ok(stand(reise).fertig.some((bereich) => bereich.text === 'Unterkunft für 5 Nächte'), 'sechs Reisenächte, eine davon auf der Fähre')
})

test('Nächte: ohne Aufteilung stehen nur die Nächte der Reise fest, ohne Ort und ohne Vorgabe', () => {
  const reise = rundreise()
  for (const tag of reise.days) tag.stageId = null
  for (const etappe of reise.stages) etappe.arrivalDate = etappe.departureDate = null
  const { schritte } = stand(reise)
  assert.equal(schritte[0]!.id, 'schritt:aufenthalte')
  assert.deepEqual(schritte[0]!.zeilen, ['Wie viele Tage bleibst du in Rom und Neapel?'])
  assert.deepEqual(schritte[0]!.haupt?.ziel, { art: 'reise-aendern', bereich: 'etappen' })
  const naechte = schritte.find((eintrag) => eintrag.id === 'schritt:unterkunft')!
  assert.deepEqual(naechte.zeilen, ['5 Nächte sind noch offen'])
  assert.equal(naechte.neben, null)
})

test('Begonnene Einträge: Unterkunft ohne Check-out und Flug ohne Route werden ein Schritt statt still zu verschwinden', () => {
  const reise = rundreise()
  reise.days[0]!.items = [unterkunft('Hotel Roma', 'tag-1', 'rom', '2027-05-01', null)]
  const einer = schritt(reise, 'schritt:angaben')!
  assert.equal(einer.titel, '1 Eintrag vervollständigen')
  assert.deepEqual(einer.zeilen, ['Hotel Roma: Check-in oder Check-out fehlt'])
  assert.deepEqual(einer.haupt?.ziel, { art: 'oeffnen', aktion: { art: 'bereich', bereich: 'uebersicht', planZiel: { art: 'item', id: 'stay-tag-1' } } })
  // Welche Nächte offen sind, ist damit unklar: kein Schritt, aber auch nicht erledigt.
  assert.equal(schritt(reise, 'schritt:unterkunft'), undefined)
  assert.ok(!stand(reise).fertig.some((bereich) => bereich.id === 'unterkunft'))

  reise.days[0]!.items = [n12Punkt({ id: 'flug', kind: 'flight', title: 'Zürich → Rom', dayId: 'tag-1' })]
  assert.deepEqual(schritt(reise, 'schritt:angaben')?.zeilen, ['Zürich → Rom: Flugroute fehlt'])
  // Der Flug steht am Tag der Hinreise. Rückreise und Weiterreise bleiben offen.
  assert.equal(schritt(reise, 'schritt:anreise')?.titel, 'Rückreise planen')
  assert.deepEqual(schritt(reise, 'schritt:weiterreise')?.zeilen, ['Rom → Neapel · 4. Mai'])

  // Am Tag des Wechsels könnte er diese Strecke sein. Dann ist sie begonnen, die Hinreise wieder offen.
  reise.days[3]!.items = [{ ...reise.days[0]!.items[0]!, dayId: 'tag-4' }]
  reise.days[0]!.items = []
  assert.equal(schritt(reise, 'schritt:weiterreise'), undefined)
  assert.equal(schritt(reise, 'schritt:anreise')?.titel, 'Hin- und Rückreise planen')

  // Ein Flug vom Anbieter lässt sich hier nicht ergänzen. Er bleibt im Bericht.
  reise.days[3]!.items[0]!.provider = 'duffel'
  assert.equal(schritt(reise, 'schritt:angaben'), undefined)
})

test('Ein Widerspruch am selben Eintrag steht einmal, nicht zusätzlich als unvollständige Angabe', () => {
  const reise = rundreise()
  reise.days[0]!.items = [unterkunft('Hotel Roma', 'tag-1', 'rom', '2027-05-03', '2027-05-02')]
  assert.equal(stand(reise).schritte[0]!.titel, 'Check-in und Check-out passen nicht zusammen')
  assert.equal(schritt(reise, 'schritt:angaben'), undefined)
})

test('Widersprüchliche Preise stehen in «Kosten» und sind kein Reiseschritt', () => {
  const reise = rundreise()
  reise.days[1]!.items = [n12Punkt({ id: 'akt', kind: 'activity', title: 'Kolosseum', dayId: 'tag-2', stageId: 'rom', startsOn: '2027-05-02', priceAmount: 20, priceCurrency: null })]
  const fund = pruefen(reise).findings.find((eintrag) => eintrag.domain === 'costs' && eintrag.state === 'proven_conflict')
  assert.ok(fund)
  assert.ok(!stand(reise).schritte.some((eintrag) => eintrag.dringend))
})

test('Einträge ohne Reisetag werden gebündelt und führen zum ersten', () => {
  const reise = rundreise()
  reise.ohneTag = ['Kolosseum', 'Vatikan', 'Trastevere', 'Ostia'].map((title, index) => n12Punkt({ id: `idee-${index + 1}`, kind: 'activity', title }))
  const einplanen = schritt(reise, 'schritt:einplanen')!
  assert.equal(einplanen.titel, '4 Einträge einem Tag zuordnen')
  assert.deepEqual(einplanen.zeilen, ['Kolosseum', 'Vatikan', 'und 2 weitere'])
  assert.deepEqual(einplanen.haupt, { label: 'Einplanen', ziel: { art: 'oeffnen', aktion: { art: 'bereich', bereich: 'uebersicht', planZiel: { art: 'item', id: 'idee-1' } } } })
})

test('Laufende Reise: vergangene Strecken und Nächte sind kein Schritt mehr und werden nicht als geplant ausgegeben', () => {
  const reise = rundreise()
  const unterwegs = stand(reise, '2027-05-03')
  const finde = (id: string) => unterwegs.schritte.find((eintrag) => eintrag.id === id)
  assert.equal(finde('schritt:anreise')?.titel, 'Rückreise planen')
  assert.deepEqual(finde('schritt:unterkunft')?.zeilen, ['3 Nächte sind noch offen: Rom und Neapel'])
  assert.deepEqual(vorgabe(finde('schritt:unterkunft')!.neben), { kind: 'stay', tagId: 'tag-3', bis: '2027-05-04' })
  assert.deepEqual(unterwegs.fertig, [])

  const spaeter = stand(reise, '2027-05-05')
  assert.ok(!spaeter.schritte.some((eintrag) => eintrag.id === 'schritt:weiterreise'))
  assert.deepEqual(spaeter.schritte.find((eintrag) => eintrag.id === 'schritt:unterkunft')?.zeilen, ['1 Nacht ist noch offen: Neapel'])
  assert.deepEqual(spaeter.fertig, [], 'Rom → Neapel wurde nie eingetragen')

  reise.days[0]!.items = [unterkunft('Hotel Roma', 'tag-1', 'rom', '2027-05-01', '2027-05-04')]
  const letzterTag = stand(reise, '2027-05-06')
  assert.ok(!letzterTag.schritte.some((eintrag) => eintrag.id === 'schritt:unterkunft'))
  assert.deepEqual(letzterTag.fertig, [], 'Die zwei Nächte in Neapel blieben offen')
})

test('Laufende Reise: ein neues Erlebnis beginnt heute und dort, wo du gerade bist', () => {
  const reise = rundreise()
  const heute = schritt(reise, 'schritt:aktivitaeten', '2027-05-04')!
  assert.deepEqual(vorgabe(heute.neben), { kind: 'activity', tagId: 'tag-4' })
  assert.deepEqual(heute.haupt?.ziel, { art: 'suchen', kategorie: 'aktivitaeten', etappeId: 'neapel' })
  assert.deepEqual(vorgabe(schritt(reise, 'schritt:aktivitaeten', '2027-04-20')!.neben), { kind: 'activity', tagId: 'tag-1' })
})

test('Vergangene Reise: keine Schritte, auch keine Warnung', () => {
  const reise = rundreise()
  reise.days[0]!.items = [unterkunft('Hotel Roma', 'tag-1', 'neapel', '2027-05-01', '2027-05-04')]
  assert.ok(stand(reise, '2027-05-06').schritte.some((eintrag) => eintrag.dringend), 'am letzten Reisetag gilt der Plan noch')
  const vorbei = stand(reise, '2027-05-07')
  assert.equal(vorbei.vergangen, true)
  assert.deepEqual(vorbei.schritte, [])
})

test('Vorgaben: Strecken tragen gespeicherte Namen und Kennungen, der Titel die lesbaren', () => {
  const reise = rundreise()
  reise.origin = 'Zürich Airport'
  reise.originPlaceId = 'airport:ZRH'
  const anreise = schritt(reise, 'schritt:anreise')!
  assert.deepEqual(anreise.zeilen, ['Zürich → Rom · 1. Mai', 'Neapel → Zürich · 6. Mai'])
  assert.deepEqual(vorgabe(anreise.neben), {
    kind: 'flight', tagId: 'tag-1', titel: 'Zürich → Rom', von: { name: 'Zürich Airport', placeId: 'airport:ZRH' }, nach: { name: 'Rome', placeId: null },
  })
  assert.deepEqual(vorgabe(schritt(reise, 'schritt:weiterreise')!.haupt), {
    kind: 'transfer', tagId: 'tag-4', titel: 'Rom → Neapel', bis: '2027-05-04', von: { name: 'Rome', placeId: null }, nach: { name: 'Naples', placeId: null },
  })
})

test('I: nach einer Änderung stimmen Schritte und Prüfung überein; die Änderung selbst wird zum Widerspruch', () => {
  const reise = lueckeReise()
  assert.ok(schritt(reise, 'schritt:weiterreise'))
  reise.days[4]!.items = [aufenthaltFixture().days[4]!.items[0]!]
  assert.equal(schritt(reise, 'schritt:weiterreise'), undefined)
  const verschoben = punktAendern(reise, reise.days[1]!.items[0]!, { art: 'platzierung', dayId: 'day-6' })
  const [konflikt] = stand(verschoben).schritte
  assert.equal(konflikt!.titel, 'Ort und Reisetag passen nicht zusammen')
  assert.deepEqual(konflikt!.zeilen, ['Der Eintrag gehört zu Split, sein Reisetag zu Zagreb. TEST Unterkunft Split: 10. Dez. 2026 weicht vom geplanten Tag 14. Dez. 2026 ab.'])
})

test('Bündelung verändert den Bericht nicht und verliert keinen Widerspruch', () => {
  const reise = lueckeReise()
  reise.days[1]!.items[0]!.stageId = reise.stages[2]!.id
  const bericht = pruefen(reise), vorher = structuredClone(bericht), original = structuredClone(reise)
  const { schritte } = stand(reise, null, bericht)
  assert.deepEqual(bericht, vorher)
  assert.deepEqual(reise, original)
  const widersprueche = bericht.findings.filter((fund) => fund.state === 'proven_conflict' || fund.state === 'possible_conflict')
  for (const fund of widersprueche) {
    const eintrag = schritte.find((kandidat) => kandidat.id === fund.id)!
    assert.deepEqual(eintrag.haupt?.ziel, { art: 'oeffnen', aktion: fund.aktion })
  }
  assert.ok(widersprueche.length > 0)
})

test('Vollständig: erst wenn Strecken, Nächte und Aufenthalte ohne Rest geprüft sind und kein Schritt offen ist', () => {
  const reise = rundreise()
  const zeit = { createdAt: reise.createdAt, updatedAt: reise.updatedAt }
  reise.party = [1, 2].map((n): TripTraveller => ({
    ...zeit, id: `p${n}`, clientRef: `traveller:${n}`, label: null, residenceCountryCode: 'CH',
    citizenships: [{ ...zeit, id: `c${n}`, clientRef: `c${n}`, countryCode: 'CH' }],
    documents: [{ ...zeit, id: `d${n}`, clientRef: `d${n}`, documentType: 'passport', citizenshipClientRef: `c${n}`, issuingCountryCode: 'CH', expiresOn: '2035-01-01' }],
  }))
  reise.days[0]!.items = [fahrt('hin', 'tag-1', '2027-05-01', 'Zürich', 'Rome'), unterkunft('Hotel Roma', 'tag-1', 'rom', '2027-05-01', '2027-05-04')]
  reise.days[1]!.items = [n12Punkt({ id: 'akt', kind: 'activity', title: 'Kolosseum', dayId: 'tag-2', stageId: 'rom', startsOn: '2027-05-02' })]
  reise.days[3]!.items = [fahrt('weiter', 'tag-4', '2027-05-04', 'Rome', 'Naples'), unterkunft('Hotel Napoli', 'tag-4', 'neapel', '2027-05-04', '2027-05-06')]
  reise.days[5]!.items = [fahrt('rueck', 'tag-6', '2027-05-06', 'Naples', 'Zürich')]
  const fertig = stand(reise)
  assert.deepEqual(fertig.schritte, [])
  assert.deepEqual(fertig.fertig.map((bereich) => bereich.text), ['Hin- und Rückreise', 'Weiterreise', 'Unterkunft für 5 Nächte', 'Angaben der Reisenden', '1 Aktivität'])
  assert.equal(fertig.vollstaendig, true)

  // Endet der Tagesplan nicht am letzten Ziel, hat niemand die Rückreise von dort geprüft.
  const andersEnde = { ...reise, days: reise.days.map((tag) => tag.id === 'tag-6' ? { ...tag, stageId: 'rom' } : tag) }
  assert.equal(stand(andersEnde, null, pruefen(reise)).vollstaendig, false)

  // Dieselbe Reise, aber der Bericht hat etwas weggelassen: nichts davon gilt mehr als geprüft.
  const begrenzt = stand(reise, null, { ...pruefen(reise), omittedFindings: 1 })
  assert.deepEqual(begrenzt.fertig.map((bereich) => bereich.id), ['aktivitaeten'])
  assert.equal(begrenzt.vollstaendig, false)
  // Der kleine Bericht kennt weder Aufenthalte noch Dokumente.
  const klein = stand(reise, null, tripAuditV1(reise))
  assert.ok(!klein.fertig.some((bereich) => bereich.id === 'dokumente'))
  assert.equal(klein.vollstaendig, false)

  // Fehlt der Weiterreise ein Datum, gibt es keinen Schritt, aber auch keine Entwarnung.
  reise.days[3]!.items[0]!.endsOn = null
  const unklar = stand(reise)
  assert.deepEqual(unklar.schritte, [])
  assert.ok(!unklar.fertig.some((bereich) => bereich.id === 'weiterreise'))
  assert.equal(unklar.vollstaendig, false)
})
