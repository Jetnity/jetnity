// lib/trips/ux-u3b-country-empty-1/leere-einreise.test.ts
//
// `zielLaender`: jedes Land genau einmal, Aufenthalte und ihre Hinweise bleiben
// unterscheidbar. Kein Netz, keine Veränderung, kein geratenes Land.

import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

import { EINREISE_AMPEL_TEXT, type EinreiseAmpel, type EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import {
  DESTINATION_ESSENTIALS_LEERTEXT,
  destinationEssentialsAbleiten,
  type DestinationEssentialBereich,
  type DestinationEssentialDetail,
  type DestinationEssentialLink,
  type DestinationEssentialZiel,
  type DestinationOfficialLage,
  type DestinationSafetyLage,
  type DestinationSeasonalLage,
} from '@/lib/trips/destination-essentials'
import { zielLaender, zieleOhneLand } from '@/lib/trips/ziel-laender'
import type { TripStage } from '@/types/trips'

function bereich<Lage extends string>(
  lage: Lage,
  extra: Partial<DestinationEssentialBereich<Lage>> = {},
): DestinationEssentialBereich<Lage> {
  return { lage, text: DESTINATION_ESSENTIALS_LEERTEXT, unvollstaendig: false, details: [], links: [], ...extra }
}

function ziel(teil: Partial<DestinationEssentialZiel> & Pick<DestinationEssentialZiel, 'stageId'>): DestinationEssentialZiel {
  return {
    position: 1,
    name: 'Bangkok',
    countryCode: 'TH',
    countryLabel: 'Thailand',
    placeId: null,
    latitude: null,
    longitude: null,
    arrivalDate: '2026-11-01',
    departureDate: '2026-11-04',
    zeitraumText: '1. Nov. – 4. Nov.',
    einreise: bereich<DestinationOfficialLage>('keine_evidence'),
    sicherheit: bereich<DestinationSafetyLage>('keine_evidence'),
    saison: bereich<DestinationSeasonalLage>('keine_evidence'),
    hatHinweise: false,
    ...teil,
  }
}

function etappe(teil: Partial<TripStage> & Pick<TripStage, 'id' | 'name' | 'position'>): TripStage {
  return { countryCode: null, arrivalDate: null, departureDate: null, latitude: null, longitude: null, placeId: null, ...teil }
}

const zeile = (countryCode: string, ampel: EinreiseAmpel): EinreiseUebersichtZeile => ({ countryCode, land: countryCode, ampel, ampelText: EINREISE_AMPEL_TEXT[ampel] })
const kurz = (ziele: DestinationEssentialZiel[]) => zielLaender(ziele, []).map(({ code, name, orte }) => [code, name, orte])

const detail: DestinationEssentialDetail = { id: 'detail-1', titel: 'Visum', text: 'Visum erforderlich', kontextText: 'Alex', dokumentLabel: 'Reisepass Schweiz' }
const quelle: DestinationEssentialLink = { href: 'https://example.test/official', label: 'Offizielle Quelle öffnen', art: 'source' }

describe('Länder: jedes genau einmal', () => {
  test('drei Aufenthalte in Thailand sind ein Land mit seinen Orten; die Eingabe bleibt unverändert', () => {
    const ziele = [ziel({ stageId: 'bkk' }), ziel({ stageId: 'koc', position: 2, name: 'Ko Chang' }), ziel({ stageId: 'hkt', position: 3, name: 'Phuket' })]
    const vorher = structuredClone(ziele)
    assert.deepEqual(kurz(ziele), [['TH', 'Thailand', 'Bangkok, Ko Chang und Phuket']])
    assert.deepEqual(ziele, vorher)
  })

  test('Thailand, Kambodscha, Thailand: zwei Länder in der Reihenfolge der ersten Ankunft', () => {
    assert.deepEqual(kurz([
      ziel({ stageId: 'th-aus' }),
      ziel({ stageId: 'kh', position: 2, name: 'Siem Reap', countryCode: 'KH', countryLabel: 'Kambodscha' }),
      ziel({ stageId: 'th-rueck', position: 3, name: 'Chiang Mai' }),
    ]), [['TH', 'Thailand', 'Bangkok und Chiang Mai'], ['KH', 'Kambodscha', 'Siem Reap']])
  })

  test('ein wiederholter Ort steht einmal, viele Orte werden gezählt', () => {
    assert.deepEqual(kurz([ziel({ stageId: 'a' }), ziel({ stageId: 'b', position: 2, name: 'Chiang Mai' }), ziel({ stageId: 'c', position: 3 })]), [['TH', 'Thailand', 'Bangkok und Chiang Mai']])
    assert.deepEqual(kurz(['Rom', 'Neapel', 'Bari', 'Lecce', 'Matera'].map((name, index) => ziel({ stageId: name, position: index + 1, name, countryCode: 'IT', countryLabel: 'Italien' }))),
      [['IT', 'Italien', 'Rom, Neapel und 3 weitere']])
  })

  test('das Land Panama wiederholt seinen Namen nicht, die Stadt schon', () => {
    const panama = { countryCode: 'PA', countryLabel: 'Panama' }
    assert.deepEqual(kurz([ziel({ stageId: 'pa', name: 'Panama', ...panama })]), [['PA', 'Panama', null]])
    assert.deepEqual(kurz([ziel({ stageId: 'pa', name: 'Panama', ...panama }), ziel({ stageId: 'stadt', position: 2, name: 'Panama-Stadt', ...panama })]), [['PA', 'Panama', 'Panama-Stadt']])
  })

  test('ein Ort ohne Land wird keinem Land zugeschlagen, auch wenn er wie eines heisst', () => {
    const ziele = [
      ziel({ stageId: 'unbekannt', name: 'Panama', countryCode: null, countryLabel: null }),
      ziel({ stageId: 'stadt', position: 2, name: 'Panama-Stadt', countryCode: 'PA', countryLabel: 'Panama', placeId: 'geonames:3703443' }),
    ]
    assert.deepEqual(kurz(ziele), [['PA', 'Panama', 'Panama-Stadt']])
    assert.equal(zieleOhneLand(ziele), 'Panama')
    assert.equal(zieleOhneLand([ziele[1]!]), null)
    assert.deepEqual(zielLaender([ziele[0]!], []), [])
  })

  test('gleicher Ortsname in zwei Ländern bleibt getrennt', () => {
    assert.deepEqual(kurz([
      ziel({ stageId: 'a', name: 'San José', countryCode: 'CR', countryLabel: 'Costa Rica' }),
      ziel({ stageId: 'b', position: 2, name: 'San José', countryCode: 'US', countryLabel: 'Vereinigte Staaten' }),
    ]).map(([code, , orte]) => [code, orte]), [['CR', 'San José'], ['US', 'San José']])
  })

  test('die Ampel kommt unverändert aus der Einreiseübersicht; ohne Zeile bleibt sie neutral', () => {
    const ziele = [ziel({ stageId: 'a' }), ziel({ stageId: 'b', position: 2, countryCode: 'ID', name: 'Ubud' }), ziel({ stageId: 'c', position: 3, countryCode: 'KH', name: 'Siem Reap' })]
    assert.deepEqual(zielLaender(ziele, [zeile('ID', 'orange'), zeile('TH', 'gruen')]).map(({ code, ampel }) => [code, ampel]), [['TH', 'gruen'], ['ID', 'orange'], ['KH', 'neutral']])
  })
})

describe('Hinweise: beim Aufenthalt, den sie betreffen', () => {
  const warnung = bereich<DestinationSafetyLage>('critical_warning', {
    text: 'Kritischer Hinweis',
    details: [{ ...detail, id: 's1', titel: 'Warnung', text: 'Eins' }, { ...detail, id: 's2', titel: 'Warnung', text: 'Zwei' }],
    links: [quelle, { href: 'https://example.test/safety-2', label: 'Zweite Quelle', art: 'source' }],
  })
  const hinweise = (ziele: DestinationEssentialZiel[]) => zielLaender(ziele, []).flatMap((land) => land.hinweise.map(({ titel, ort }) => [land.code, titel, ort]))

  test('leere, unbekannte und nicht verfügbare Bereiche sind kein Hinweis', () => {
    for (const lage of ['keine_evidence', 'unknown', 'unavailable'] as const) {
      assert.deepEqual(hinweise([ziel({ stageId: 'a', sicherheit: bereich<DestinationSafetyLage>(lage, { text: lage, unvollstaendig: lage !== 'keine_evidence' }) })]), [], lage)
    }
    assert.deepEqual(hinweise([ziel({ stageId: 'a', einreise: bereich<DestinationOfficialLage>('insufficient_context', { text: 'Angaben fehlen' }) })]), [])
  })

  test('derselbe Einreisehinweis für drei Orte steht einmal und ohne Ort', () => {
    const einreise = bereich<DestinationOfficialLage>('required', { text: 'Erforderlich', details: [detail], links: [quelle] })
    const ziele = [ziel({ stageId: 'a', einreise }), ziel({ stageId: 'b', position: 2, name: 'Ko Chang', einreise: structuredClone(einreise) }), ziel({ stageId: 'c', position: 3, name: 'Phuket', einreise: structuredClone(einreise) })]
    assert.deepEqual(hinweise(ziele), [['TH', 'Einreise', null]])
    assert.deepEqual(zielLaender(ziele, [])[0]!.hinweise[0]!.bereich, einreise)
  })

  test('Sicherheit und Reisezeit nennen ihren Ort, sobald sie nicht für das ganze Land gelten', () => {
    assert.deepEqual(hinweise([
      ziel({ stageId: 'bkk' }),
      ziel({ stageId: 'koc', position: 2, name: 'Ko Chang', sicherheit: warnung }),
      ziel({ stageId: 'hkt', position: 3, name: 'Phuket', sicherheit: structuredClone(warnung), saison: bereich<DestinationSeasonalLage>('timing_notice', { text: 'Regenzeit' }) }),
    ]), [['TH', 'Sicherheit', 'Ko Chang und Phuket'], ['TH', 'Reisezeit', 'Phuket']])
  })

  test('beim zweiten Besuch desselben Orts unterscheidet der Zeitraum die Aufenthalte', () => {
    assert.deepEqual(hinweise([
      ziel({ stageId: 'bkk-1' }),
      ziel({ stageId: 'cnx', position: 2, name: 'Chiang Mai' }),
      ziel({ stageId: 'bkk-2', position: 3, zeitraumText: '18. Nov. – 20. Nov.', sicherheit: warnung }),
    ]), [['TH', 'Sicherheit', 'Bangkok (18. Nov. – 20. Nov.)']])
  })

  test('verschiedene Warnungen, Personen, Dokumente und Quellen werden nicht zusammengelegt', () => {
    const optionen = bereich<DestinationOfficialLage>('option_abhaengig', { text: 'Je nach Reisedokument unterschiedlich', details: [detail], links: [quelle] })
    const personen = bereich<DestinationOfficialLage>('reisende_abhaengig', { text: 'Je nach Reisendem unterschiedlich', details: [{ ...detail, id: 'detail-2', kontextText: 'Mina', dokumentLabel: 'Reisepass Serbien' }] })
    const [land] = zielLaender([ziel({ stageId: 'a', einreise: optionen, sicherheit: warnung }), ziel({ stageId: 'b', position: 2, name: 'Phuket', einreise: personen, sicherheit: { ...warnung, details: [warnung.details[0]!] } })], [])
    assert.deepEqual(land!.hinweise.map(({ titel, ort }) => [titel, ort]), [['Einreise', 'Bangkok'], ['Sicherheit', 'Bangkok'], ['Einreise', 'Phuket'], ['Sicherheit', 'Phuket']])
    assert.deepEqual(land!.hinweise.map(({ bereich: eintrag }) => [eintrag.details.length, eintrag.links.length]), [[1, 1], [2, 2], [1, 0], [1, 2]])
    assert.equal(land!.hinweise[2]!.bereich.details[0]!.dokumentLabel, 'Reisepass Serbien')
    assert.equal(new Set(land!.hinweise.map(({ id }) => id)).size, 4)
  })
})

describe('mit der echten Ableitung', () => {
  test('eine Reise ohne geprüfte Angaben ergibt Länder ohne Hinweis', () => {
    const ableitung = destinationEssentialsAbleiten({ reise: { stages: [
      etappe({ id: 'bkk', position: 1, name: 'Bangkok', countryCode: 'TH', arrivalDate: '2026-11-01', departureDate: '2026-11-04' }),
      etappe({ id: 'koc', position: 2, name: 'Ko Chang', countryCode: 'TH' }),
      etappe({ id: 'kh', position: 3, name: 'Siem Reap', countryCode: 'KH' }),
      etappe({ id: 'bkk-2', position: 4, name: 'Bangkok', countryCode: 'TH' }),
      etappe({ id: 'panama-ort', position: 5, name: 'Panama', countryCode: null }),
      etappe({ id: 'pa', position: 6, name: 'Panama City', countryCode: 'PA' }),
    ] } })
    assert.equal(ableitung.hatHinweise, false)
    assert.equal(ableitung.loestSucheAus, false)
    assert.deepEqual(zielLaender(ableitung.ziele, []).map(({ code, orte, ampel, hinweise }) => [code, orte, ampel, hinweise.length]), [
      ['TH', 'Bangkok und Ko Chang', 'neutral', 0], ['KH', 'Siem Reap', 'neutral', 0], ['PA', 'Panama-Stadt', 'neutral', 0],
    ])
    assert.equal(zieleOhneLand(ableitung.ziele), 'Panama')
  })
})
