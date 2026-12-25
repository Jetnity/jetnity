// Aufbau des Berichts «Reise prüfen»: je Bereich eine Zeile, die Grenzen einmal am Ende.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import TripAuditV1Panel from '@/components/trips/TripAuditV1Panel'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { auditAbdeckung, auditBereiche } from '@/lib/trips/pruefung-anzeige'
import type { Trip } from '@/types/trips'
import { tripAuditV1, type AuditDomain, type AuditFinding, type TripAuditReport } from './audit'

const pruefen = (reise: Trip) => tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })

/** Mit einem Befund der Rückkehr steht der Bericht schon beim ersten Bild offen. */
function html(reise: Trip, fund: AuditFinding, bericht: TripAuditReport = pruefen(reise)) {
  return renderToStaticMarkup(createElement(TripAuditV1Panel, { reise, ungeplantePunkte: reise.ohneTag, bericht, rueckkehrFund: fund.id, onAktion: () => assert.fail('Rendering öffnet nichts') }))
}

function bereich(text: string, domain: AuditDomain) {
  const treffer = new RegExp(`<details( open="")? data-audit-bereich="${domain}"[\\s\\S]*?</details>`).exec(text)
  assert.ok(treffer, domain)
  const [kopf, inhalt] = treffer[0].split('</summary>') as [string, string]
  return { offen: Boolean(treffer[1]), kopf, inhalt, haken: kopf.includes('data-audit-haken'), befunde: (inhalt.match(/data-audit-fund=""/g) ?? []).length }
}
const sichtbar = (text: string) => text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

function konfliktReise() {
  const reise = aufenthaltFixture()
  reise.days[1]!.items[0]!.stageId = reise.stages[2]!.id
  return reise
}

test('je Bereich eine Zeile mit Name, Stand und Anzahl, in der Reihenfolge des Berichts', () => {
  const reise = konfliktReise(), bericht = pruefen(reise)
  const text = html(reise, bericht.findings[0]!)
  assert.deepEqual([...text.matchAll(/data-audit-bereich="(\w+)"/g)].map(t => t[1]), bericht.sections.map(s => s.domain))
  for (const section of bericht.sections) {
    const anzahl = bericht.findings.filter(f => f.domain === section.domain).length
    const zeile = bereich(text, section.domain)
    assert.equal(sichtbar(zeile.kopf.slice(zeile.kopf.indexOf('<summary'))),
      `${auditBereiche[section.domain]} ${auditAbdeckung[section.coverage]}${anzahl ? ` · ${anzahl} ${anzahl === 1 ? 'Hinweis' : 'Hinweise'}` : ''}`)
    assert.equal(zeile.befunde, anzahl)
  }
})

test('offen sind nur Bereiche mit Widerspruch und der Bereich, zu dem jemand zurückkehrt', () => {
  const reise = konfliktReise(), bericht = pruefen(reise)
  const dokument = bericht.findings.find(f => f.domain === 'entry')!
  const offen = (text: string) => bericht.sections.map(s => s.domain).filter(d => bereich(text, d).offen)
  assert.deepEqual(offen(html(reise, dokument)), ['stays', 'entry'])
  assert.deepEqual(offen(html(reise, bericht.findings.find(f => f.domain === 'stays')!)), ['stays'])
  assert.match(html(reise, dokument), /data-audit-rueckkehr="true"/)
})

test('ein Häkchen gibt es nur ohne Befund und voll geprüft; nicht Prüfbares ist nie erledigt', () => {
  const reise = aufenthaltFixture()
  reise.stages[0]!.arrivalDate = reise.startDate = '2026-12-08'
  const bericht = pruefen(reise)
  const text = html(reise, bericht.findings[0]!)
  for (const section of bericht.sections) {
    const erwartet = section.coverage === 'complete' && !bericht.findings.some(f => f.domain === section.domain)
    assert.equal(bereich(text, section.domain).haken, erwartet, section.domain)
  }
  assert.equal(bereich(text, 'costs').haken, true)
  assert.equal(bereich(text, 'flights').haken, false)
  assert.doesNotMatch(text, /Alles in Ordnung|Alles bereit|Nichts Auffälliges|problemlos/)
})

test('mehr als sechs Befunde: je Bereich sechs, der Rest per Knopf, der Befund der Rückkehr immer dabei', () => {
  const reise = aufenthaltFixture()
  reise.days = Array.from({ length: 20 }, (_, index) => ({ ...reise.days[0]!, id: `tag-${String(20 - index).padStart(2, '0')}`, dayIndex: index + 1,
    dayDate: new Date(Date.UTC(2026, 11, 9 + index)).toISOString().slice(0, 10), stageId: null, items: [] }))
  reise.endDate = reise.days.at(-1)!.dayDate
  const bericht = pruefen(reise)
  const tage = bericht.findings.filter(f => f.domain === 'stays')
  assert.equal(tage.length, 20)
  const erste = bereich(html(reise, tage.find(f => f.refs.dayIds?.[0] === 'tag-20')!, bericht), 'stays')
  assert.equal(erste.befunde, 6)
  assert.match(erste.kopf, /20 Hinweise/)
  assert.match(erste.inhalt, />Weitere anzeigen<\/button>[\s\S]*6 von 20 angezeigt\./)
  // Gelesen wird in der Folge der Reisetage, auch wenn die Kennungen anders sortieren.
  assert.deepEqual([...erste.inhalt.matchAll(/Tag (\d+) ·/g)].map(t => Number(t[1])), [1, 2, 3, 4, 5, 6])
  const spaete = bereich(html(reise, tage.find(f => f.refs.dayIds?.[0] === 'tag-02')!, bericht), 'stays')
  assert.equal(spaete.befunde, 19)
  assert.match(spaete.inhalt, /19 von 20 angezeigt\./)
})

test('gleichlautende Befunde ohne eigene Handlung teilen sich Titel und Text, jeder bleibt eine Zeile', () => {
  const reise = aufenthaltFixture()
  reise.days[2]!.items = ['Markt', 'Museum', 'Hafen'].map((title, index) => n12Punkt({ id: `akt-${index}`, kind: 'activity', title, dayId: 'day-3', stageId: 'stage-b', position: index + 1, startsOn: '2026-12-11', startsAt: '10:00' }))
  const bericht = pruefen(reise)
  const zeiten = bericht.findings.filter(f => f.domain === 'time')
  assert.ok(zeiten.length > 3 && zeiten.every(f => f.state === 'not_evaluable' && !f.aktion))
  const zeile = bereich(html(reise, zeiten[0]!, bericht), 'time')
  assert.equal(zeile.befunde, Math.min(6, zeiten.length))
  assert.equal((zeile.inhalt.match(/Zeiten lassen sich nicht vergleichen/g) ?? []).length, 1)
  assert.match(zeile.inhalt, /Markt[\s\S]*Museum/)
  // Ein Befund mit eigener Handlung behält seine Karte und seinen Knopf.
  const dokumente = bereich(html(reise, zeiten[0]!, bericht), 'entry')
  assert.equal((dokumente.inhalt.match(/Reisedokumente ergänzen/g) ?? []).length, 2)
  assert.equal((dokumente.inhalt.match(/<button/g) ?? []).length, 2)
})

test('sagt der einzige Befund dasselbe wie der Bereich, steht es einmal da', () => {
  const reise = aufenthaltFixture(), bericht = pruefen(reise)
  const fluege = bereich(html(reise, bericht.findings[0]!), 'flights')
  assert.match(bericht.sections.find(s => s.domain === 'flights')!.detail, /Kein Flug eingetragen\. Womit du reist/)
  assert.equal((fluege.inhalt.match(/Kein Flug eingetragen/g) ?? []).length, 1)
  assert.equal((fluege.inhalt.match(/Womit du reist/g) ?? []).length, 1)
})

test('die Grenzen stehen einmal nach allen Bereichen, auch bei begrenztem Bericht', () => {
  const reise = aufenthaltFixture()
  reise.days[2]!.items = Array.from({ length: 60 }, (_, index) => n12Punkt({ id: `p-${index}`, kind: 'activity', title: `Punkt ${index}`, dayId: 'day-3', stageId: 'stage-b', position: index + 1, startsOn: '2026-12-11', startsAt: '10:00' }))
  const bericht = pruefen(reise)
  assert.ok(bericht.omittedFindings > 0)
  const text = html(reise, bericht.findings[0]!, bericht)
  const ende = text.lastIndexOf('</details>')
  assert.ok(text.indexOf('Das prüft Jetnity nicht') > ende)
  assert.equal((text.match(/Das prüft Jetnity nicht/g) ?? []).length, 1)
  for (const grenze of bericht.notChecked) assert.equal(text.split(grenze.slice(0, 20)).length, 2, grenze)
  assert.match(text, new RegExp(`${bericht.omittedFindings} weitere Hinweise sind nicht enthalten\\.`))
  assert.match(text, /Nicht geprüfte Angaben bleiben offen\. Höchstens 200 Hinweise/)
  // Mit weggelassenen Befunden gilt kein Bereich als unauffällig.
  assert.doesNotMatch(text, /data-audit-haken/)
})
