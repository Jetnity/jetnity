import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import WorkspaceRouteOverview from '@/components/workspace/WorkspaceRouteOverview'
import { beispielreise } from '@/lib/reiseaenderung/fixtures/reise'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { wiederholteEtappenReise } from '@/lib/trips/ux-u1c-route-design-alignment-1/fixture'
import type { Trip, TripItem } from '@/types/trips'
import { tripAuditV1 } from './audit'
import { AUDIT_LIMITS } from './limits'
import {
  ROUTE_HINWEIS_DOMAINS,
  routeHinweisAktionText,
  routeHinweisEinordnung,
  routeHinweisTagesbezug,
  routeHinweiseAusBericht,
} from './route-hinweise'

const pruefen = (reise: Trip) => tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })

function html(reise: Trip, bericht = pruefen(reise)) {
  return renderToStaticMarkup(createElement(WorkspaceRouteOverview, {
    reise,
    ungeplantePunkte: reise.ohneTag,
    onRoute: () => undefined,
    bericht,
    onHinweis: () => undefined,
  }))
}

function ohnePositiveGarantie(text: string) {
  assert.doesNotMatch(text, /Alles in Ordnung|Alles bereit|Reise machbar|Anschluss sicher|Route problemlos|problemlos durchführbar/)
}

function fundHtml(text: string, titel: string) {
  const start = text.indexOf(titel)
  assert.ok(start >= 0, titel)
  const ende = text.indexOf('</li>', start)
  assert.ok(ende > start, titel)
  return text.slice(start, ende)
}

function item(id: string, changes: Partial<TripItem> = {}): TripItem {
  return {
    ...beispielreise().days[0]!.items[0]!,
    id, title: id, kind: 'transfer',
    startsOn: '2026-09-12', endsOn: '2026-09-12', startsAt: '10:00', endsAt: '11:00',
    provider: null, externalRef: null, bookingUrl: null, priceAmount: null, priceCurrency: null,
    mobilityEvidence: 'user', originPlaceId: 'airport:ZRH', destinationPlaceId: 'airport:ZRH',
    ...changes,
  }
}

function zeitreise(items: TripItem[]): Trip {
  const result = beispielreise()
  result.days = [{ ...result.days[0]!, items }]
  return result
}

test('A: fehlende Verbindung zwischen gespeicherten Aufenthalten bleibt als offener Befund sichtbar', () => {
  const reise = aufenthaltFixture()
  reise.days[4]!.items = []
  const bericht = pruefen(reise)
  const fund = bericht.findings.find((finding) => finding.title === 'Verbindung offen: Split → Zagreb')
  assert.ok(fund)
  assert.equal(fund.domain, 'stays')
  assert.equal(fund.state, 'known_gap')
  const sicht = routeHinweiseAusBericht(bericht)
  assert.ok(sicht.findings.some((finding) => finding.id === fund.id && finding === bericht.findings.find((item) => item.id === fund.id)))
  const text = html(reise, bericht)
  assert.match(text, /Verbindungen und Zeitangaben/)
  assert.match(text, /Verbindung offen: Split → Zagreb/)
  assert.match(text, /Planungslücke/)
  assert.match(text, /Reisetag 13\. Dez\. in Split öffnen|Planpunkt ansehen/)
  ohnePositiveGarantie(text)
})

test('Tagesbezug: Verbindung Split → Zagreb zeigt beide gespeicherten Reisetage und das kanonische Aktionsziel', () => {
  const reise = aufenthaltFixture()
  reise.days[4]!.items = []
  const bericht = pruefen(reise)
  const fund = bericht.findings.find((finding) => finding.title === 'Verbindung offen: Split → Zagreb')
  assert.ok(fund)
  assert.equal(fund.aktion?.planZiel?.art, 'tag')
  assert.equal(fund.aktion?.planZiel?.id, reise.days[4]!.id)
  assert.deepEqual(fund.refs.dayIds, [reise.days[4]!.id, reise.days[5]!.id])
  assert.equal(reise.days[4]!.dayDate, '2026-12-13')
  assert.equal(reise.days[5]!.dayDate, '2026-12-14')
  assert.equal(reise.stages[2]!.arrivalDate, '2026-12-13')
  assert.notEqual(reise.stages[2]!.arrivalDate, reise.days[5]!.dayDate)
  assert.match(fund.detail, /14\. Dez\./)
  const sichtbar = fundHtml(html(reise, bericht), 'Verbindung offen: Split → Zagreb')
  assert.match(sichtbar, /Reisetage: 13\. Dez\. · Split und 14\. Dez\. · Zagreb/)
  assert.match(sichtbar, /Reisetag 13\. Dez\. in Split öffnen/)
  assert.doesNotMatch(sichtbar, /Reisetag 14\. Dez\./)
  assert.doesNotMatch(sichtbar, /Abfahrt|Ankunft/)
  assert.doesNotMatch(sichtbar, /13\. Dez\. · Zagreb/)
  assert.equal(routeHinweisTagesbezug(fund, reise), 'Reisetage: 13. Dez. · Split und 14. Dez. · Zagreb')
  assert.equal(routeHinweisAktionText(fund, reise), 'Reisetag 13. Dez. in Split öffnen')
  const anderesZiel = { ...fund, aktion: { ...fund.aktion!, planZiel: { art: 'tag' as const, id: reise.days[5]!.id } } }
  assert.equal(routeHinweisAktionText(anderesZiel, reise), 'Reisetag 14. Dez. in Zagreb öffnen')
  assert.equal(fund.aktion?.planZiel?.id, 'day-5')
})

test('Tagesbezug: abweichende Etappendaten und fehlende oder unauflösbare Tage erfinden kein Datum', () => {
  const reise = aufenthaltFixture()
  reise.days[4]!.items = []
  const bericht = pruefen(reise)
  const fund = bericht.findings.find((finding) => finding.title === 'Verbindung offen: Split → Zagreb')!
  assert.equal(reise.stages[2]!.arrivalDate, '2026-12-13')
  assert.equal(reise.days[5]!.dayDate, '2026-12-14')
  const sichtbar = fundHtml(html(reise, bericht), 'Verbindung offen: Split → Zagreb')
  assert.match(sichtbar, /14\. Dez\. · Zagreb/)
  assert.doesNotMatch(sichtbar, /Abfahrt|Ankunft|Abreisetag|Ankunftstag/)
  assert.doesNotMatch(sichtbar, /13\. Dez\. · Zagreb/)

  const ohneDatum = structuredClone(reise)
  ohneDatum.days[4]!.dayDate = null
  ohneDatum.days[5]!.dayDate = null
  assert.equal(routeHinweisTagesbezug(fund, ohneDatum), 'Reisetage: Tag 5 · Datum offen · Split und Tag 6 · Datum offen · Zagreb')
  assert.equal(routeHinweisAktionText(fund, ohneDatum), 'Tag 5 in Split ohne Datum öffnen')
  const ohneDatumHtml = fundHtml(html(ohneDatum, bericht), 'Verbindung offen: Split → Zagreb')
  assert.match(ohneDatumHtml, /Tag 5 · Datum offen · Split/)
  assert.match(ohneDatumHtml, /Tag 6 · Datum offen · Zagreb/)
  assert.match(ohneDatumHtml, /Tag 5 in Split ohne Datum öffnen/)
  assert.doesNotMatch(ohneDatumHtml.slice(ohneDatumHtml.indexOf('Reisetage:')), /13\. Dez\.|14\. Dez\./)

  const ohneTage = structuredClone(reise)
  ohneTage.days = ohneTage.days.filter((tag) => tag.id !== 'day-5' && tag.id !== 'day-6')
  assert.equal(routeHinweisTagesbezug(fund, ohneTage), 'Reisetage: Reisetag nicht gefunden und Reisetag nicht gefunden')
  assert.equal(routeHinweisAktionText(fund, ohneTage), 'Reisetag öffnen')
  assert.equal(fund.aktion?.planZiel?.id, 'day-5')
  const ohneTageHtml = fundHtml(html(ohneTage, bericht), 'Verbindung offen: Split → Zagreb')
  assert.match(ohneTageHtml, /Reisetag nicht gefunden/)
  assert.doesNotMatch(ohneTageHtml, /Reisetag 13\. Dez\.|Reisetag 14\. Dez\./)
})

test('Tagesbezug: wiederholte Orte bleiben über die gespeicherte Tages-ID unterscheidbar', () => {
  const reise = wiederholteEtappenReise()
  const bericht = pruefen(reise)
  const sicht = routeHinweiseAusBericht(bericht)
  const fund = sicht.findings.find((finding) => finding.aktion?.planZiel?.art === 'tag' && (finding.refs.dayIds?.length ?? 0) > 0)
  assert.ok(fund, 'erwartete einen Tageshinweis mit gespeicherten Tagesreferenzen')
  const ziel = reise.days.find((tag) => tag.id === fund.aktion!.planZiel!.id)
  assert.ok(ziel)
  const text = routeHinweisTagesbezug(fund, reise)
  assert.ok(text)
  for (const id of fund.refs.dayIds ?? []) {
    const tag = reise.days.find((eintrag) => eintrag.id === id)
    assert.ok(tag)
    assert.match(text, new RegExp(`Tag ${tag.dayIndex}`))
  }
  const aktion = routeHinweisAktionText(fund, reise)
  assert.ok(aktion)
  assert.match(aktion, new RegExp(`Tag ${ziel.dayIndex}`))
  assert.equal(fund.aktion?.planZiel?.id, ziel.id)
  const sichtbar = fundHtml(html(reise, bericht), fund.title)
  assert.match(sichtbar, new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.match(sichtbar, new RegExp(aktion.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
})

test('B: gespeicherte manuelle Verbindung zeigt Planstatus und Nutzermarkierung, keine Anbieterbestätigung', () => {
  const reise = aufenthaltFixture()
  const zug = reise.days[4]!.items[0]!
  zug.bookingStatus = 'booked'
  zug.bookingSource = 'user'
  const bericht = pruefen(reise)
  assert.ok(!bericht.findings.some((finding) => finding.title === 'Verbindung offen: Split → Zagreb'))
  const mobilitaet = bericht.sections.find((section) => section.domain === 'mobility')!
  assert.match(mobilitaet.detail, /von dir als gebucht markiert/)
  assert.match(mobilitaet.detail, /Keine externe Bestätigung geprüft/)
  const text = html(reise, bericht)
  assert.match(text, /von dir als gebucht markiert/)
  assert.match(text, /Keine externe Bestätigung geprüft/)
  assert.doesNotMatch(text, /vom Anbieter bestätigt|Anbieterbestätigung geprüft/)
  ohnePositiveGarantie(text)
})

test('C: wiederholte Orte und Rückreise vermischen keine Originale, Tage oder Übergänge', () => {
  const flug = aufenthaltFlugFixture()
  const bericht = pruefen(flug)
  const sicht = routeHinweiseAusBericht(bericht)
  const ids = sicht.findings.map((finding) => finding.id)
  assert.equal(new Set(ids).size, ids.length)
  const text = html(flug, bericht)
  assert.match(text, /Zürich|Bangkok/)
  ohnePositiveGarantie(text)

  const wiederholt = wiederholteEtappenReise()
  const wiederholtBericht = pruefen(wiederholt)
  const wiederholtSicht = routeHinweiseAusBericht(wiederholtBericht)
  const tage = wiederholtSicht.findings.flatMap((finding) => finding.refs.dayIds ?? [])
  assert.equal(new Set(wiederholtSicht.findings.map((finding) => finding.id)).size, wiederholtSicht.findings.length)
  for (const finding of wiederholtSicht.findings) {
    if (finding.aktion?.planZiel?.art === 'tag') {
      assert.ok(wiederholt.days.some((tag) => tag.id === finding.aktion!.planZiel!.id))
    }
    if (finding.aktion?.planZiel?.art === 'item') {
      const id = finding.aktion.planZiel.id
      assert.ok([...wiederholt.days.flatMap((tag) => tag.items), ...wiederholt.ohneTag].some((punkt) => punkt.id === id))
    }
  }
  assert.ok(tage.every((id) => wiederholt.days.some((tag) => tag.id === id)))
})

test('D: fehlende oder mehrdeutige Zeiten bleiben unbekannt beziehungsweise nicht bewertbar', () => {
  const reise = zeitreise([item('a'), item('b', { startsAt: null })])
  const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
  const fund = bericht.findings.find((finding) => finding.domain === 'time' && finding.state === 'not_evaluable')
  assert.ok(fund)
  const text = html(reise, bericht)
  const sicht = routeHinweiseAusBericht(bericht)
  assert.equal(sicht.findings.find((finding) => finding.id === fund.id)?.state, 'not_evaluable')
  assert.match(text, /nicht bewertbar/)
  if (sicht.findings.findIndex((finding) => finding.id === fund.id) < 3) {
    assert.match(text, /Zeitlicher Vergleich nicht bewertbar/)
    assert.match(text, /Vergleichsgrundlage:/)
  } else {
    assert.match(text, /weitere Hinweise anzeigen|weiteren Hinweis anzeigen/)
  }
  assert.doesNotMatch(text, /Anschluss sicher/)
  ohnePositiveGarantie(text)
})

test('E: vorhandener möglicher oder belegter Zeitkonflikt zeigt den kanonischen Status und die Grundlage', () => {
  const reise = zeitreise([item('a'), item('b', { startsAt: '10:30', endsAt: '11:30' })])
  const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
  const fund = bericht.findings.find((finding) => finding.domain === 'time')!
  assert.ok(fund.state === 'possible_conflict' || fund.state === 'proven_conflict')
  const sicht = routeHinweiseAusBericht(bericht)
  assert.equal(sicht.findings.find((finding) => finding.id === fund.id)?.state, fund.state)
  assert.deepEqual(sicht.findings.find((finding) => finding.id === fund.id)?.evidence, fund.evidence)
  const text = html(reise, bericht)
  assert.match(text, fund.state === 'proven_conflict' ? /belegter Konflikt/ : /Möglicher Konflikt/)
  assert.match(text, /Vergleichsgrundlage:/)
  assert.match(text, new RegExp(fund.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  ohnePositiveGarantie(text)
})

test('F: leerer Plan, fehlender Bereich, Auswertungsfehler und Berichtslimit erzeugen kein positives Gesamturteil', () => {
  const leer = aufenthaltFixture()
  leer.stages = []
  leer.days = []
  leer.startDate = leer.endDate = null
  const leerBericht = pruefen(leer)
  assert.notEqual(leerBericht.evaluation, 'complete')
  const leerText = html(leer, leerBericht)
  assert.match(leerText, /unvollständig|teilweise bewertbar|nicht/)
  ohnePositiveGarantie(leerText)

  const v1 = tripAuditV1(aufenthaltFixture())
  assert.equal(v1.contractVersion, 'trip-audit/v1')
  const fehlend = routeHinweiseAusBericht(v1)
  assert.ok(fehlend.fehlendeBereiche.includes('stays'))
  const fehlendText = html(aufenthaltFixture(), v1)
  assert.match(fehlendText, /In diesem Bericht nicht enthalten/)
  ohnePositiveGarantie(fehlendText)

  const ungueltig = aufenthaltFixture()
  ungueltig.ohneTag = [{ ...ungueltig.days[1]!.items[0]!, id: ungueltig.days[1]!.items[0]!.id, dayId: null }]
  const fehlerBericht = pruefen(ungueltig)
  assert.equal(fehlerBericht.evaluation, 'incomplete')
  const fehlerText = html(ungueltig, fehlerBericht)
  assert.match(fehlerText, /unvollständig|Nicht ausgewertet|nicht vollständig ausgewertet|konnte nicht/)
  ohnePositiveGarantie(fehlerText)

  const viele = zeitreise(Array.from({ length: 150 }, (_, index) => item(`item-${index}`)))
  const limitBericht = tripAuditV1(viele, viele.ohneTag, { reisendeBearbeitbar: true })
  assert.ok(limitBericht.omittedFindings > 0)
  assert.ok(limitBericht.limitReasons.includes('output_limit'))
  const limitText = html(viele, limitBericht)
  assert.match(limitText, /Begrenzte Auswertung/)
  assert.match(limitText, new RegExp(`${limitBericht.omittedFindings} weitere Befunde`))
  assert.match(limitText, new RegExp(`Höchstens ${AUDIT_LIMITS.findings} Befunde`))
  ohnePositiveGarantie(limitText)
})

test('G: mehr als drei relevante Hinweise bleiben erreichbar, ohne erfundene Vollständigkeitszahl', () => {
  const reise = zeitreise([
    item('a'),
    item('b', { startsAt: '10:30', endsAt: '11:30' }),
    item('c', { startsAt: '10:45', endsAt: '11:45' }),
    item('d', { startsAt: '10:50', endsAt: '11:50' }),
  ])
  const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
  const sicht = routeHinweiseAusBericht(bericht)
  assert.ok(sicht.findings.length > 3, `erwartete mehr als drei Hinweise, erhalten ${sicht.findings.length}`)
  const text = html(reise, bericht)
  const sichtbar = sicht.findings.slice(0, 3)
  const verborgen = sicht.findings.slice(3)
  for (const finding of sichtbar) assert.match(text, new RegExp(finding.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.match(text, /weitere Hinweise anzeigen/)
  assert.doesNotMatch(text, /alle Befunde|vollständig geprüft/)
  if (bericht.omittedFindings === 0) {
    assert.doesNotMatch(text, /weitere Befunde sind wegen der Berichtsgrenze nicht enthalten/)
  }
  assert.ok(verborgen.length > 0)
  assert.equal(sicht.findings.map((finding) => finding.id).join('|'), bericht.findings.filter((finding) => ROUTE_HINWEIS_DOMAINS.includes(finding.domain as typeof ROUTE_HINWEIS_DOMAINS[number])).map((finding) => finding.id).join('|'))
})

test('I: nach einer manuellen Änderung stimmt die Anzeige mit dem aktuellen Audit überein', () => {
  const reise = aufenthaltFixture()
  reise.days[4]!.items = []
  const vorher = pruefen(reise)
  assert.ok(vorher.findings.some((finding) => finding.title === 'Verbindung offen: Split → Zagreb'))
  const zug = aufenthaltFixture().days[4]!.items[0]!
  reise.days[4]!.items = [zug]
  const nachher = pruefen(reise)
  assert.ok(!nachher.findings.some((finding) => finding.title === 'Verbindung offen: Split → Zagreb'))
  const text = html(reise, nachher)
  assert.doesNotMatch(text, /Verbindung offen: Split → Zagreb/)
  const stay = reise.days[1]!.items[0]!
  const verschoben = punktAendern(reise, stay, { art: 'platzierung', dayId: 'day-6' })
  const konflikt = pruefen(verschoben)
  const fund = konflikt.findings.find((finding) => finding.title === 'Ort und Tageszuordnung passen nicht zusammen')
  assert.ok(fund)
  assert.match(html(verschoben, konflikt), /Ort und Tageszuordnung passen nicht zusammen/)
})

test('Projektion behält Befund-ID, Quelle, Status, Referenzen, Aktion und Berichtslimits', () => {
  const reise = aufenthaltFixture()
  reise.days[1]!.items[0]!.stageId = reise.stages[2]!.id
  const bericht = pruefen(reise)
  const sicht = routeHinweiseAusBericht(bericht)
  assert.equal(sicht.bericht, bericht)
  assert.equal(sicht.bericht.omittedFindings, bericht.omittedFindings)
  assert.deepEqual(sicht.bericht.limitReasons, bericht.limitReasons)
  for (const finding of sicht.findings) {
    const original = bericht.findings.find((item) => item.id === finding.id)!
    assert.equal(finding, original)
    assert.equal(finding.source, original.source)
    assert.equal(finding.state, original.state)
    assert.deepEqual(finding.refs, original.refs)
    assert.deepEqual(finding.aktion, original.aktion)
    assert.deepEqual(finding.evidence, original.evidence)
  }
  for (const section of sicht.sections) {
    const original = bericht.sections.find((item) => item.domain === section.domain)!
    assert.equal(section, original)
    assert.deepEqual(section.reasons, original.reasons)
  }
  assert.match(routeHinweisEinordnung(sicht), /keine Bestätigung/)
})

test('Hinweis ohne belastbares Handlungsziel bleibt reine Information', () => {
  const reise = zeitreise([item('a'), item('b', { startsAt: null })])
  const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
  const sicht = routeHinweiseAusBericht(bericht)
  const ohneAktion = sicht.findings.find((finding) => finding.state === 'not_evaluable')
  assert.ok(ohneAktion)
  assert.equal(ohneAktion.aktion, undefined)
  const text = html(reise, bericht)
  if (sicht.findings.findIndex((finding) => finding.id === ohneAktion.id) < 3) {
    assert.match(text, /Zeitlicher Vergleich nicht bewertbar/)
    const fundHtml = text.slice(text.indexOf('Zeitlicher Vergleich nicht bewertbar'))
    assert.doesNotMatch(fundHtml.slice(0, fundHtml.indexOf('</li>')), /Planpunkt ansehen|öffnen/)
  } else {
    assert.match(text, /weitere Hinweise anzeigen|weiteren Hinweis anzeigen/)
  }
})
