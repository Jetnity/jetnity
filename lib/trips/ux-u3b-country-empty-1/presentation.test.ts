// lib/trips/ux-u3b-country-empty-1/presentation.test.ts
//
// «Einreise & Reiseziele» mit der echten Ableitung: ein Satz für alles Unbestätigte, je Land
// eine Zeile, örtliche Hinweise mit ihrem Ort und jede Quelle genau einmal.

import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import EinreiseUndZiele from '@/components/trips/uebersicht/EinreiseUndZiele'
import { leereSafetyEvidence } from '@/lib/safety/evidence'
import type { SafetyEvaluation } from '@/lib/safety/domain'
import { destinationEssentialsAbleiten } from '@/lib/trips/destination-essentials'
import type { TripStage } from '@/types/trips'

const VERBOTENE_ALLCLEAR = /keine Hinweise erforderlich|alles erledigt|amtlich bestätigt/i
const EIN_SATZ = 'Hier liegt noch keine bestätigte Einreiseangabe vor.'

const etappe = (id: string, position: number, name: string, countryCode: string | null, arrivalDate: string | null = null, departureDate: string | null = null): TripStage =>
  ({ id, position, name, countryCode, arrivalDate, departureDate, latitude: null, longitude: null, placeId: null })

function warnung(factId: string, stufe: 'critical_warning' | 'important_notice', titel: string, quelle: string, ...stageIds: string[]): SafetyEvaluation {
  return {
    factId, factKey: factId, category: 'flood', eventStatus: 'active', evidenceStatus: 'current', freshness: 'current', relevance: 'affected',
    spatialPrecision: 'unknown', presentationClass: stufe, sourceSeverity: null, advisoryClass: null, authorityClass: 'unknown',
    affectedRefs: stageIds.map((id) => ({ kind: 'stage' as const, id, label: id })), impact: [], reason: '', nextAction: 'observe', conflict: false, seasonalRejected: false,
    evidence: { ...leereSafetyEvidence('test'), headline: titel, sourceUrl: quelle }, contextFingerprint: 'test', eventFingerprint: factId,
  }
}

function html(stages: TripStage[], safetyEvaluations: SafetyEvaluation[] = []): string {
  return renderToStaticMarkup(createElement(EinreiseUndZiele, {
    essentials: destinationEssentialsAbleiten({ reise: { stages }, safetyEvaluations }), zeilen: [], onEinreise: () => {}, onVorbereitung: () => {},
  }))
}
const zaehle = (text: string, suche: string) => text.split(suche).length - 1
const laender = (text: string) => [...text.matchAll(/<li data-destination-country="([^"]+)"/g)].map((treffer) => treffer[1])
const titel = (text: string) => [...text.matchAll(/<dt[^>]*>([^<]+)<\/dt>/g)].map((treffer) => treffer[1])

const thailand = [
  etappe('bkk', 1, 'Bangkok', 'TH', '2026-11-01', '2026-11-04'),
  etappe('koc', 2, 'Ko Chang', 'TH', '2026-11-04', '2026-11-08'),
  etappe('hkt', 3, 'Phuket', 'TH', '2026-11-08', '2026-11-12'),
]

describe('Einreise & Reiseziele in der Reise', () => {
  test('drei Orte in Thailand teilen sich Zeile und Satz; örtliche Warnungen behalten Ort und Quelle', () => {
    const text = html(thailand, [
      warnung('markt', 'important_notice', 'Demonstration am Markt', 'https://example.test/bkk', 'bkk'),
      warnung('sturm', 'critical_warning', 'Sturmwarnung', 'https://example.test/hkt', 'hkt'),
    ])
    assert.deepEqual(laender(text), ['TH'])
    assert.equal(zaehle(text, EIN_SATZ), 1)
    assert.deepEqual(titel(text), ['Sicherheit · Bangkok', 'Sicherheit · Phuket'])
    assert.match(text, /Sicherheit · Bangkok[\s\S]*Demonstration am Markt[\s\S]*Sicherheit · Phuket[\s\S]*Sturmwarnung/)
    for (const ort of ['bkk', 'hkt']) assert.equal(zaehle(text, `href="https://example.test/${ort}"`), 1)
    assert.doesNotMatch(text, VERBOTENE_ALLCLEAR)
  })

  test('eine Warnung für das ganze Land steht einmal, nicht je Ort', () => {
    const text = html(thailand, [warnung('land', 'important_notice', 'Reisehinweis Thailand', 'https://example.test/th', 'bkk', 'koc', 'hkt')])
    assert.deepEqual(titel(text), ['Sicherheit'])
    assert.equal(zaehle(text, 'Reisehinweis Thailand'), 1)
    assert.equal(zaehle(text, 'href="https://example.test/th"'), 1)
  })

  test('Thailand, Kambodscha, Thailand: jedes Land einmal, der Hinweis bleibt beim richtigen', () => {
    const text = html([thailand[0]!, etappe('kh', 2, 'Siem Reap', 'KH'), etappe('th-rueck', 3, 'Chiang Mai', 'TH')], [warnung('kh', 'important_notice', 'Hinweis Siem Reap', 'https://example.test/kh', 'kh')])
    assert.deepEqual(laender(text), ['TH', 'KH'])
    assert.equal(zaehle(text, '<details'), 1)
    assert.match(text, /Hinweise zu (<!-- -->)?Kambodscha[\s\S]*Hinweis Siem Reap/)
    assert.doesNotMatch(text, /Hinweise zu (<!-- -->)?Thailand/)
  })

  test('zweimal Bangkok: Die Warnung nennt den Aufenthalt, den sie betrifft', () => {
    const text = html([thailand[0]!, etappe('cnx', 2, 'Chiang Mai', 'TH'), etappe('bkk-2', 3, 'Bangkok', 'TH', '2026-11-18', '2026-11-20')], [warnung('w', 'critical_warning', 'Überschwemmung', 'https://example.test/w', 'bkk-2')])
    assert.deepEqual(titel(text), ['Sicherheit · Bangkok (18. Nov. – 20. Nov.)'])
    assert.equal(zaehle(text, 'Bangkok und Chiang Mai'), 1)
  })

  test('ein Ort Panama ohne Land wird weder zu Panama noch zu Panama-Stadt', () => {
    const text = html([etappe('unbekannt', 1, 'Panama', null), etappe('co', 2, 'Cartagena', 'CO')])
    assert.deepEqual(laender(text), ['CO'])
    assert.match(text, /Noch ohne Land und deshalb ohne Einreiseangabe: (<!-- -->)?Panama(<!-- -->)?\./)
    assert.doesNotMatch(text, /Panama-Stadt|🇵🇦/)
  })

  test('jede Zeile und jeder Knopf ist gross genug, die Aufklappzeile ein echtes summary', () => {
    const text = html(thailand, [warnung('w', 'important_notice', 'Hinweis', 'https://example.test/w', 'bkk')])
    for (const knopf of text.match(/<button[^>]*>/g) ?? []) assert.match(knopf, /min-h-(11|14)/)
    for (const zeile of text.match(/<summary[^>]*>/g) ?? []) assert.match(zeile, /min-h-11/)
    assert.equal(zaehle(text, '<summary'), 1)
  })

  test('Gast und Konto zeigen dieselbe Projektion', () => {
    const hinweise = [warnung('w', 'important_notice', 'Hinweis', 'https://example.test/w', 'bkk')]
    assert.equal(html(thailand, hinweise), html(structuredClone(thailand), structuredClone(hinweise)))
  })
})
