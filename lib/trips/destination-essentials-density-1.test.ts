// lib/trips/destination-essentials-density-1.test.ts
//
// «Einreise & Reiseziele»: Was unbestätigt ist, sagt ein Satz für alle Länder. Belegte
// Hinweise bleiben vollständig, mit Quelle. Die Ableitung selbst prüft
// destination-essentials.test.ts.

import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import EinreiseUndZiele from '@/components/trips/uebersicht/EinreiseUndZiele'
import { EINREISE_AMPEL_TEXT, type EinreiseAmpel, type EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import {
  DESTINATION_ESSENTIALS_LEERTEXT,
  DESTINATION_ESSENTIALS_TITEL,
  DESTINATION_OFFICIAL_OPTION_ABHAENGIG_TEXT,
  type DestinationEssentialBereich,
  type DestinationEssentialDetail,
  type DestinationEssentialLink,
  type DestinationEssentialZiel,
  type DestinationOfficialLage,
  type DestinationSafetyLage,
  type DestinationSeasonalLage,
} from '@/lib/trips/destination-essentials'

const VERBOTENE_ALLCLEAR = /keine Hinweise erforderlich|\bsicher\b|vollständig|alles erledigt|unbedenklich/i
const EIN_SATZ = 'Hier liegt noch keine bestätigte Einreiseangabe vor. Verbindlich ist die Auskunft der Behörde.'

function bereich<Lage extends string>(
  lage: Lage,
  extra: Partial<DestinationEssentialBereich<Lage>> = {},
): DestinationEssentialBereich<Lage> {
  return { lage, text: DESTINATION_ESSENTIALS_LEERTEXT, unvollstaendig: false, details: [], links: [], ...extra }
}

function ziel(teil: Partial<DestinationEssentialZiel> & Pick<DestinationEssentialZiel, 'stageId'>): DestinationEssentialZiel {
  return {
    position: 1,
    name: 'Florenz',
    countryCode: 'IT',
    countryLabel: 'Italien',
    placeId: null,
    latitude: null,
    longitude: null,
    arrivalDate: '2026-09-12',
    departureDate: '2026-09-15',
    zeitraumText: '12. Sep. – 15. Sep.',
    einreise: bereich<DestinationOfficialLage>('keine_evidence'),
    sicherheit: bereich<DestinationSafetyLage>('keine_evidence'),
    saison: bereich<DestinationSeasonalLage>('keine_evidence'),
    hatHinweise: false,
    ...teil,
  }
}

const zeile = (countryCode: string, land: string, ampel: EinreiseAmpel): EinreiseUebersichtZeile => ({ countryCode, land, ampel, ampelText: EINREISE_AMPEL_TEXT[ampel] })

function html(ziele: DestinationEssentialZiel[], zeilen: EinreiseUebersichtZeile[] = []): string {
  return renderToStaticMarkup(createElement(EinreiseUndZiele, {
    essentials: {
      titel: DESTINATION_ESSENTIALS_TITEL, ziele, leerText: DESTINATION_ESSENTIALS_LEERTEXT, hatZiele: ziele.length > 0,
      hatHinweise: ziele.some((eintrag) => eintrag.hatHinweise), loestSucheAus: false,
    },
    zeilen,
    onEinreise: () => assert.fail('Rendering öffnet nichts'),
    onVorbereitung: () => assert.fail('Rendering öffnet nichts'),
  }))
}

const zaehle = (text: string, suche: string) => text.split(suche).length - 1
const sichtbar = (text: string) => text.replace(/<span[^>]*class="sr-only"[^>]*>[^<]*<\/span>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
const laender = (text: string) => [...text.matchAll(/<li data-destination-country="([^"]+)"/g)].map((treffer) => treffer[1])

const detail: DestinationEssentialDetail = { id: 'detail-1', titel: 'Visum', text: 'Visum erforderlich', kontextText: null, dokumentLabel: 'Reisepass Schweiz' }
const quelle: DestinationEssentialLink = { href: 'https://example.test/official', label: 'Offizielle Quelle öffnen', art: 'source' }

const drei = [
  ziel({ stageId: 'stage-fl' }),
  ziel({ stageId: 'stage-rm', position: 2, name: 'Rom', zeitraumText: '15. Sep. – 20. Sep.' }),
  ziel({ stageId: 'stage-vn', position: 3, name: 'Venedig', zeitraumText: '20. Sep. – 23. Sep.' }),
]

describe('Einreise & Reiseziele: nichts Bestätigtes', () => {
  test('ohne Ziel steht ein ruhiger Satz, keine leere Liste; der Weg zur Prüfung bleibt', () => {
    const text = html([])
    assert.match(text, /Sobald ein Ziel mit Land feststeht, findest du hier die Einreise dazu\./)
    assert.doesNotMatch(text, /<ul|<details|data-einreise-ohne-land/)
    assert.match(text, />Alle Einreiseinfos öffnen /)
    assert.match(text, /href="https:\/\/www\.eda\.admin\.ch\/reisehinweise"/)
    assert.doesNotMatch(text, VERBOTENE_ALLCLEAR)
  })

  test('drei leere Ziele in einem Land: ein Land, seine Orte in Reisefolge, ein Satz', () => {
    const text = html(drei)
    assert.deepEqual(laender(text), ['IT'])
    assert.equal(zaehle(text, EIN_SATZ), 1)
    assert.match(sichtbar(text), /Italien Florenz, Rom und Venedig/)
    assert.equal(zaehle(sichtbar(text), 'Italien'), 1)
    assert.doesNotMatch(text, /<details|data-destination-hinweise|<dt/)
    assert.doesNotMatch(text, new RegExp(DESTINATION_ESSENTIALS_LEERTEXT))
    assert.doesNotMatch(text, VERBOTENE_ALLCLEAR)
  })

  test('ein Ziel, das wie sein Land heisst, nennt den Namen einmal', () => {
    const text = html([ziel({ stageId: 'pa', name: 'Panama', countryCode: 'PA', countryLabel: 'Panama' })])
    assert.equal(zaehle(sichtbar(text), 'Panama'), 1)
  })

  test('derselbe Ort zweimal steht einmal beim Land', () => {
    const text = html([ziel({ stageId: 'a', name: 'Rom' }), ziel({ stageId: 'b', position: 2, name: 'Rom', zeitraumText: '20. Sep. – 22. Sep.' })])
    assert.deepEqual(laender(text), ['IT'])
    assert.equal(zaehle(sichtbar(text), 'Rom'), 1)
  })

  test('der Stand steht nur im Satz; je Zeile bleibt er für Screenreader verständlich', () => {
    const text = html([...drei, ziel({ stageId: 'fr', position: 4, name: 'Nizza', countryCode: 'FR', countryLabel: 'Frankreich' })], [zeile('IT', 'Italien', 'neutral')])
    assert.match(text, /data-einreise-stand="offen"/)
    assert.doesNotMatch(sichtbar(text), /Noch nicht bestätigt/)
    assert.equal(zaehle(text, '<span data-einreise-ampel="neutral" class="sr-only">Noch nicht bestätigt</span>'), 2)
  })
})

describe('Einreise & Reiseziele: bestätigter Stand', () => {
  const frankreich = ziel({ stageId: 'fr', position: 4, name: 'Nizza', countryCode: 'FR', countryLabel: 'Frankreich' })

  test('ab einem bestätigten Land trägt jede Zeile ihren Stand, auch die offene', () => {
    const text = html([...drei, frankreich], [zeile('IT', 'Italien', 'gruen'), zeile('FR', 'Frankreich', 'neutral')])
    assert.match(text, /data-einreise-stand="teilweise"/)
    assert.match(sichtbar(text), /Für einen Teil deiner Ziele liegt eine bestätigte Einreiseangabe vor\./)
    assert.match(sichtbar(text), /Italien Florenz, Rom und Venedig Kein Visum nötig[\s\S]*Frankreich Nizza Noch nicht bestätigt/)
    assert.doesNotMatch(text, /data-einreise-ampel="[a-z]+" class="sr-only"/)
    assert.equal(zaehle(text, EIN_SATZ), 0)
  })

  test('alle bestätigt: der Satz bleibt an die Angaben der Reisenden gebunden; ein nötiges Visum ist kein Häkchen', () => {
    const text = html([drei[0]!, frankreich], [zeile('IT', 'Italien', 'gruen'), zeile('FR', 'Frankreich', 'orange')])
    assert.match(text, /data-einreise-stand="bestaetigt"/)
    assert.match(sichtbar(text), /Gemäss den bestätigten Angaben für deine Reisenden\. Prüfe sie vor der Abreise nochmals\./)
    assert.match(sichtbar(text), /Visum oder Einreisegenehmigung nötig/)
    const orange = text.slice(text.indexOf('data-einreise-ampel="orange"'))
    assert.match(orange.slice(0, orange.indexOf('</span>')), /text-status-achtung/)
    assert.equal(zaehle(text, 'text-status-ok'), 1)
    assert.doesNotMatch(text, VERBOTENE_ALLCLEAR)
  })

  test('ein Ziel ohne Land bleibt sichtbar offen, auch wenn alle übrigen bestätigt sind', () => {
    const text = html([drei[0]!, ziel({ stageId: 'x', position: 2, name: 'Insel', countryCode: null, countryLabel: null })], [zeile('IT', 'Italien', 'gruen')])
    assert.match(text, /data-einreise-stand="teilweise"/)
    assert.match(sichtbar(text), /Noch ohne Land und deshalb ohne Einreiseangabe: Insel\./)
    assert.deepEqual(laender(text), ['IT'])
  })
})

describe('Einreise & Reiseziele: belegte Hinweise', () => {
  test('nur das Land mit belegtem Hinweis lässt sich aufklappen, leere Bereiche bekommen keine Überschrift', () => {
    const text = html([
      ziel({
        stageId: 'stage-fl',
        hatHinweise: true,
        sicherheit: bereich<DestinationSafetyLage>('critical_warning', {
          text: 'Kritischer Sicherheitshinweis',
          details: [{ id: 'safety-1', titel: 'Reisewarnung', text: 'Kritischer Sicherheitshinweis · aktuell', kontextText: 'Betroffene Region', dokumentLabel: null }],
          links: [quelle],
        }),
      }),
      ziel({ stageId: 'fr', position: 2, name: 'Nizza', countryCode: 'FR', countryLabel: 'Frankreich' }),
    ])
    assert.equal(zaehle(text, '<details'), 1)
    assert.match(text, /Hinweise zu <!-- -->Italien|Hinweise zu Italien/)
    assert.doesNotMatch(text, /<details[^>]*\bopen\b/)
    assert.deepEqual([...text.matchAll(/<dt[^>]*>([^<]+)<\/dt>/g)].map((treffer) => treffer[1]), ['Sicherheit'])
    assert.match(text, /Reisewarnung: Kritischer Sicherheitshinweis · aktuell · Betroffene Region/)
    assert.match(text, /href="https:\/\/example\.test\/official" target="_blank" rel="noopener noreferrer"/)
    // Der Satz zur Einreise bleibt: Ein Sicherheitshinweis bestätigt keine Einreise.
    assert.equal(zaehle(text, EIN_SATZ), 1)
  })

  test('Einreise, Sicherheit und Reisezeit behalten Text, Dokument und Quelle', () => {
    const text = html([ziel({
      stageId: 'stage-fl',
      hatHinweise: true,
      einreise: bereich<DestinationOfficialLage>('conditional', { text: 'Einreise bedingt', details: [detail], links: [quelle] }),
      sicherheit: bereich<DestinationSafetyLage>('important_notice', { text: 'Wichtiger Sicherheitshinweis', details: [{ ...detail, id: 's', titel: 'Hinweis', text: 'Demonstrationen', dokumentLabel: null }] }),
      saison: bereich<DestinationSeasonalLage>('timing_check', { text: 'Reisezeit prüfen', details: [{ ...detail, id: 'z', titel: 'Monsun', text: 'Reisezeit prüfen · aktuell', dokumentLabel: null }] }),
    })])
    assert.deepEqual([...text.matchAll(/<dt[^>]*>([^<]+)<\/dt>/g)].map((treffer) => treffer[1]), ['Einreise', 'Sicherheit', 'Reisezeit'])
    assert.match(text, /Einreise bedingt[\s\S]*Visum: Visum erforderlich · Reisepass Schweiz[\s\S]*Wichtiger Sicherheitshinweis[\s\S]*Monsun: Reisezeit prüfen · aktuell/)
    assert.match(text, /<summary[^>]*min-h-11/)
  })

  test('unbekannt, nicht verfügbar und fehlende Angaben decken der Satz und der nächste Schritt ab; veraltet bleibt sichtbar', () => {
    for (const lage of ['unknown', 'unavailable', 'insufficient_context'] as const) {
      const text = html([ziel({ stageId: 'a', hatHinweise: true, einreise: bereich<DestinationOfficialLage>(lage, { text: `Einreise ${lage}`, unvollstaendig: true, details: [detail] }) })])
      assert.doesNotMatch(text, /<details/, lage)
      assert.equal(zaehle(text, EIN_SATZ), 1, lage)
      assert.doesNotMatch(text, VERBOTENE_ALLCLEAR)
    }
    const veraltet = html([ziel({ stageId: 'a', hatHinweise: true, einreise: bereich<DestinationOfficialLage>('stale', { text: 'Einreise veraltet', unvollstaendig: true }) })])
    assert.match(veraltet, /<details[\s\S]*Einreise veraltet/)
  })

  test('je nach Dokument verschiedene Ergebnisse werden nicht zu einer Aussage', () => {
    const text = html([ziel({ stageId: 'a', hatHinweise: true, einreise: bereich<DestinationOfficialLage>('option_abhaengig', { text: DESTINATION_OFFICIAL_OPTION_ABHAENGIG_TEXT, details: [detail, { ...detail, id: 'detail-2', text: 'Nicht erforderlich', dokumentLabel: 'Reisepass Serbien' }] }) })])
    assert.match(text, new RegExp(DESTINATION_OFFICIAL_OPTION_ABHAENGIG_TEXT))
    assert.match(text, /Visum: Visum erforderlich · Reisepass Schweiz[\s\S]*Visum: Nicht erforderlich · Reisepass Serbien/)
  })

  test('trägt ein leerer Bereich doch Angaben oder Quellen, werden sie gezeigt', () => {
    assert.match(html([ziel({ stageId: 'a', einreise: bereich<DestinationOfficialLage>('keine_evidence', { details: [detail] }) })]), /<dt[^>]*>Einreise<\/dt>[\s\S]*Visum erforderlich/)
    assert.match(html([ziel({ stageId: 'a', saison: bereich<DestinationSeasonalLage>('keine_evidence', { links: [quelle] }) })]), /<dt[^>]*>Reisezeit<\/dt>[\s\S]*example\.test/)
  })
})

describe('Einreise & Reiseziele: Grenzen der Komponente', () => {
  test('Titel und Suchmarke bleiben, nichts nimmt sich den Fokus', () => {
    for (const text of [html([]), html(drei)]) {
      assert.match(text, /aria-labelledby="einreise-ziele-titel" data-destination-essentials="ein" data-destination-search="nein"/)
      assert.match(text, /<h3 id="einreise-ziele-titel"[^>]*>Einreise &amp; Reiseziele<\/h3>/)
      assert.doesNotMatch(text, /autofocus/i)
    }
  })

  test('kein Anbieter-, Datenbank- oder Suchzugriff', () => {
    for (const pfad of ['components/trips/uebersicht/EinreiseUndZiele.tsx', 'lib/trips/ziel-laender.ts']) {
      const inhalt = readFileSync(resolve(pfad), 'utf8')
      assert.doesNotMatch(inhalt, /@supabase|createClient|service_role|serviceRole|process\.env|localStorage|indexedDB/, pfad)
      assert.doesNotMatch(inhalt, /fetch\(|axios|duffel|amadeus|sucheSollMounten|sucheOeffnen/, pfad)
      assert.doesNotMatch(inhalt, /destinationEssentialsAbleiten\(|officialTruth|requirementsProvider/, pfad)
    }
  })
})
