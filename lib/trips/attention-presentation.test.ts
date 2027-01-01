// lib/trips/attention-presentation.test.ts
//
// «Noch zu erledigen» in der Reiseübersicht: Aus Hinweisen werden Schritte, und die Ansicht zeigt
// sie einmal, mit höchstens zwei Handlungen. Nicht Prüfbares ist nie ein Schritt und nie erledigt.

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import Reiseschritte from '@/components/trips/uebersicht/Reiseschritte'
import type { AttentionAbleitung, AttentionPunkt } from '@/lib/trips/attention'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { attentionAktionAlsDetail } from '@/lib/trips/detail'
import { reiseschritteAbleiten, type Reiseschritt, type Reiseschritte as Stand } from '@/lib/trips/reiseschritte'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import type { Trip } from '@/types/trips'

function punkt(id: string, teil: Partial<AttentionPunkt> = {}): AttentionPunkt {
  return {
    id,
    signal: 'official.stale',
    schwere: 'bald',
    lage: 'stale',
    titel: 'Offizielle Anforderungen erneut prüfen',
    ebene: 'reise',
    aktion: { art: 'bereich', bereich: 'uebersicht', preparationZiel: { bereich: 'offizielle-anforderungen', travellerClientRef: 'traveller:1' } },
    ...teil,
  }
}

function flut(): AttentionPunkt[] {
  return Array.from({ length: 64 }, (_, index) => punkt(`opaque-member-${index}`))
}

function stand(punkte: AttentionPunkt[], reise: Trip = aufenthaltFixture()): Stand {
  const attention: AttentionAbleitung = {
    punkte, sichtbar: punkte.slice(0, 3), weitere: punkte.slice(3), leerstand: null,
    orchestrierung: { safety: 'angebunden', seasonal: 'angebunden' },
  }
  return reiseschritteAbleiten({ reise, bericht: tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true }), attention, reisendeBearbeitbar: true })
}

/** Schritte, die aus Hinweisen stammen. Planungsschritte und Befunde haben andere Kennungen. */
function ausHinweisen(punkte: AttentionPunkt[], reise?: Trip): Reiseschritt[] {
  return stand(punkte, reise).schritte.filter((schritt) => punkte.some((eintrag) => eintrag.id === schritt.id))
}

describe('Noch zu erledigen: aus Hinweisen werden Schritte', () => {
  test('leere Liste und Einzelpunkt erfinden nichts', () => {
    const ohne = stand([])
    assert.equal(ohne.schritte.every((schritt) => schritt.id.startsWith('schritt:')), true)
    const einzeln = punkt('einzeln')
    const mit = stand([einzeln])
    assert.equal(mit.schritte.length, ohne.schritte.length + 1)
    assert.deepEqual(mit.schritte.filter((schritt) => schritt.id !== 'einzeln'), ohne.schritte)
    assert.deepEqual(mit.schritte.find((schritt) => schritt.id === 'einzeln'), {
      id: 'einzeln', symbol: 'warnung', titel: einzeln.titel, zeilen: [], dringend: false, neben: null,
      haupt: { label: 'Erneut prüfen', ziel: { art: 'oeffnen', aktion: einzeln.aktion } },
    })
  })

  test('64 gleich lautende Einzelprüfungen sind genau ein Schritt', () => {
    const schritte = ausHinweisen(flut())
    assert.deepEqual(schritte.map((schritt) => schritt.id), ['opaque-member-0'])
  })

  test('auch nicht benachbarte Duplikate zählen einmal; das früheste bestimmt den Platz', () => {
    const reisezeit = punkt('reisezeit', { signal: 'seasonal.timing_check', lage: 'warning', titel: 'Reisezeit hat eine erhebliche Wirkung', aktion: null })
    assert.deepEqual(ausHinweisen([punkt('ZZZ:CH:unbekannt'), reisezeit, punkt('AAA/DE/anderer-fall')]).map((schritt) => schritt.id), ['ZZZ:CH:unbekannt', 'reisezeit'])
  })

  for (const [feld, teil] of [
    ['Signal', { signal: 'readiness.stale' }],
    ['Titel', { titel: 'Vorbereitungspunkte erneut prüfen' }],
    ['Titel-Whitespace', { titel: 'Offizielle Anforderungen erneut prüfen ' }],
  ] as [string, Partial<AttentionPunkt>][]) {
    test(`abweichendes Feld bleibt ein eigener Schritt: ${feld}`, () => {
      assert.deepEqual(ausHinweisen([punkt('gleich'), punkt('anders', teil), punkt('wieder-gleich')]).map((schritt) => schritt.id), ['gleich', 'anders'])
    })
  }

  test('ein Personenziel bleibt nur, wenn es für alle zusammengefassten Hinweise gilt', () => {
    const fuer = (person?: string): AttentionPunkt['aktion'] => ({ art: 'bereich', bereich: 'uebersicht', preparationZiel: { bereich: 'offizielle-anforderungen', ...(person && { travellerClientRef: person }) } })
    const ziel = (punkte: AttentionPunkt[]) => {
      const [schritt] = ausHinweisen(punkte)
      assert.equal(schritt!.haupt?.ziel.art, 'oeffnen')
      return schritt!.haupt!.ziel.art === 'oeffnen' ? schritt!.haupt!.ziel.aktion : null
    }
    assert.deepEqual(ziel([punkt('a', { aktion: fuer('opaque:/not-a-person-id') }), punkt('b', { aktion: fuer('opaque:/not-a-person-id') })]), fuer('opaque:/not-a-person-id'))
    assert.deepEqual(ziel([punkt('a', { aktion: fuer('traveller:1') }), punkt('b', { aktion: fuer('traveller:2') })]), fuer())
    assert.deepEqual(ziel([punkt('a', { aktion: fuer('traveller:1') }), punkt('b', { aktion: fuer() })]), fuer())
  })

  test('eingefrorene Hinweise bleiben unverändert, das Ergebnis ist wiederholbar', () => {
    const punkte = [punkt('warnung', { signal: 'safety.critical_warning', schwere: 'blockierend', lage: 'warning', titel: 'Sicherheitslage braucht Aufmerksamkeit', aktion: null }), ...flut()]
    const vorher = structuredClone(punkte)
    for (const eintrag of punkte) {
      if (eintrag.aktion) { Object.freeze(eintrag.aktion.preparationZiel); Object.freeze(eintrag.aktion) }
      Object.freeze(eintrag)
    }
    Object.freeze(punkte)
    assert.deepEqual(stand(punkte), stand(punkte))
    assert.deepEqual(punkte, vorher)
  })

  test('unterschiedliche geschützte Terminabweichungen bleiben getrennt und dringend', () => {
    const basis: Partial<AttentionPunkt> = { signal: 'item.date_mismatch', schwere: 'bald', lage: 'stale', ebene: 'item', aktion: null }
    const schritte = ausHinweisen([
      punkt('dom', { ...basis, titel: 'Dom: 12. Sept. 2026 weicht vom geplanten Tag 19. Sept. 2026 ab' }),
      punkt('museum', { ...basis, titel: 'Museum: 12. Sept. 2026 weicht vom geplanten Tag 19. Sept. 2026 ab' }),
      punkt('dom-anders', { ...basis, titel: 'Dom: 13. Sept. 2026 weicht vom geplanten Tag 19. Sept. 2026 ab' }),
    ])
    assert.deepEqual(schritte.map((schritt) => schritt.id), ['dom', 'museum', 'dom-anders'])
    assert.equal(schritte.every((schritt) => schritt.dringend), true)
    // Ohne belegtes Ziel gibt es keinen Knopf.
    assert.equal(schritte.every((schritt) => schritt.haupt === null && schritt.neben === null), true)
  })

  test('nicht verfügbar, unbekannt, ungeprüft oder fehlgeschlagen ist nie ein Schritt und nie erledigt', () => {
    const ohne = stand([])
    for (const signal of [
      'safety.unavailable', 'seasonal.unavailable', 'official.unavailable', 'safety.unknown', 'seasonal.unknown', 'official.unknown',
      'safety.ungeprueft', 'seasonal.ungeprueft', 'official.ungeprueft', 'safety.insufficient_context', 'seasonal.insufficient_context',
      'safety.error', 'seasonal.error', 'safety.stale', 'seasonal.stale',
    ]) assert.deepEqual(stand([punkt('p', { signal, titel: `Titel ${signal}`, aktion: null })]), ohne, signal)
  })

  test('Reihenfolge: kritische Sicherheitswarnung, wichtiger Hinweis, Widersprüche, übrige Hinweise, Planung', () => {
    const reise = aufenthaltFixture()
    reise.days[1]!.items[0]!.stageId = reise.stages[2]!.id
    const { schritte } = stand([
      punkt('kritisch', { signal: 'safety.critical_warning', schwere: 'blockierend', lage: 'warning', titel: 'Sicherheitslage braucht Aufmerksamkeit', aktion: null }),
      punkt('wichtig', { signal: 'safety.important_notice', lage: 'warning', titel: 'Wichtiger Sicherheitshinweis', aktion: null }),
      punkt('reisezeit', { signal: 'seasonal.timing_check', lage: 'warning', titel: 'Reisezeit hat eine erhebliche Wirkung', aktion: null }),
      ...flut(),
    ], reise)
    assert.deepEqual(schritte.map((schritt) => [schritt.id, schritt.dringend]), [
      ['kritisch', true], ['wichtig', true], ['["aufenthalt","ort","stay"]', true], ['reisezeit', false], ['opaque-member-0', false],
      ['schritt:dokumente', false], ['schritt:aktivitaeten', false],
    ])
  })

  test('Sicherheit und Reisezeit nennen kein Ziel; ihr Knopf führt in die Vorbereitung, wo der Hinweis steht', () => {
    for (const signal of ['safety.critical_warning', 'safety.important_notice', 'seasonal.timing_check', 'seasonal.timing_notice']) {
      const [schritt] = ausHinweisen([punkt('p', { signal, titel: signal, aktion: null })])
      assert.equal(schritt!.haupt?.label, 'Hinweis ansehen', signal)
      assert.ok(schritt!.haupt!.ziel.art === 'oeffnen')
      assert.equal(attentionAktionAlsDetail(schritt!.haupt!.ziel.aktion), 'reise', signal)
    }
  })
})

function schritt(id: string, teil: Partial<Reiseschritt> = {}): Reiseschritt {
  const vorgabe = { kind: 'activity', tagId: 'day-1' } as const
  return {
    id, symbol: 'aktivitaet', titel: `Schritt ${id}`, zeilen: [`Zeile ${id}`], dringend: false,
    haupt: { label: `Haupt ${id}`, ziel: { art: 'suchen', kategorie: 'aktivitaeten' } },
    neben: { label: `Neben ${id}`, ziel: { art: 'eintragen', vorgabe } },
    ...teil,
  }
}

function html(teil: Partial<Stand> = {}, weitereBeimStart?: boolean): string {
  return renderToStaticMarkup(createElement(Reiseschritte, {
    stand: { schritte: [], fertig: [], vollstaendig: false, vergangen: false, ...teil },
    weitereBeimStart,
    onSchritt: () => assert.fail('Rendering darf keine Aktion auslösen'),
  }))
}

const schrittIds = (text: string) => [...text.matchAll(/<li data-reiseschritt="([^"]+)"/g)].map((treffer) => treffer[1])
/** Knöpfe im Inhalt. Der Knopf in der Überschrift klappt den Bereich auf und zu und zählt nicht dazu. */
const knoepfe = (text: string) => [...text.split('</h2>').at(-1)!.matchAll(/<button[^>]*>/g)].map((treffer) => treffer[0])

describe('Noch zu erledigen: Darstellung', () => {
  const sieben = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => schritt(id))

  test('vier Schritte sind sichtbar, der Rest kommt erst mit dem Knopf davor', () => {
    const text = html({ schritte: sieben })
    assert.deepEqual(schrittIds(text), ['a', 'b', 'c', 'd'])
    assert.doesNotMatch(text, /Schritt e/)
    const umschalter = /<button type="button" aria-expanded="false" aria-controls="([^"]+)"[^>]*>3 weitere Schritte anzeigen<\/button>/.exec(text)
    assert.ok(umschalter, 'Knopf für die weiteren Schritte')
    const ziel = text.indexOf(`id="${umschalter[1]}" hidden=""`)
    assert.ok(ziel > umschalter.index, 'der eingeblendete Bereich folgt auf den Knopf')
    assert.match(text, /Das bringt deine Reise jetzt weiter\./)
  })

  test('nach der Rückkehr zu einem weiteren Schritt bleibt der Rest offen und vollständig', () => {
    const text = html({ schritte: sieben }, true)
    assert.deepEqual(schrittIds(text), ['a', 'b', 'c', 'd', 'e', 'f', 'g'])
    assert.match(text, /aria-expanded="true"[^>]*>Weniger anzeigen<\/button>/)
  })

  test('Einzahl bei einem weiteren Schritt, kein Knopf bei genau vier', () => {
    assert.match(html({ schritte: sieben.slice(0, 5) }), />1 weiteren Schritt anzeigen<\/button>/)
    assert.doesNotMatch(html({ schritte: sieben.slice(0, 4) }), /als-naechstes-weitere/)
  })

  test('höchstens zwei Handlungen je Schritt; nur die Hauptaktion des ersten ist gefüllt', () => {
    const text = html({ schritte: sieben.slice(0, 3) })
    const alle = knoepfe(text)
    assert.equal(alle.length, 6)
    assert.deepEqual(alle.map((knopf) => /bg-primary/.test(knopf)), [true, false, false, false, false, false])
    assert.equal(alle.every((knopf) => /min-h-11/.test(knopf)), true)
  })

  test('jeder Knopf trägt den Schritt und einen eigenen Anker für die Fokus-Rückkehr', () => {
    const text = html({ schritte: sieben }, true)
    const anker = [...text.matchAll(/data-attention-punkt="([^"]+)" data-schritt-rueckkehr="([^"]+)"/g)].map((treffer) => [treffer[1], treffer[2]])
    assert.equal(anker.length, 14)
    assert.deepEqual(anker.slice(0, 2), [['a', 'a'], ['a', 'a:neben']])
    assert.equal(new Set(anker.map(([, rueckkehr]) => rueckkehr)).size, anker.length)
  })

  test('ein Schritt ohne Handlung bleibt reine Information; dringend ist er trotzdem gekennzeichnet', () => {
    const text = html({ schritte: [schritt('a', { haupt: null, neben: null, dringend: true, symbol: 'warnung' }), schritt('b')] })
    const [erster, zweiter] = text.split('<li data-reiseschritt="b"')
    assert.doesNotMatch(erster!.slice(erster!.indexOf('<li data-reiseschritt="a"')), /<button/)
    assert.match(erster!, /data-reiseschritt-dringend="true"/)
    assert.doesNotMatch(zweiter!, /data-reiseschritt-dringend/)
  })

  test('Erledigtes steht nur im eigenen Block, nie als Schritt', () => {
    const text = html({ schritte: [schritt('a')], fertig: [{ id: 'unterkunft', text: 'Unterkunft für 7 Nächte' }, { id: 'weiterreise', text: 'Weiterreise' }] })
    const [oben, unten] = text.split('data-reiseschritte-fertig=""')
    assert.ok(unten)
    assert.doesNotMatch(oben!, /Unterkunft für 7 Nächte|Weiterreise|Schon geplant/)
    assert.match(unten, /Schon geplant[\s\S]*Unterkunft für 7 Nächte[\s\S]*Weiterreise/)
    assert.doesNotMatch(unten, /<button/)
    assert.doesNotMatch(html({ schritte: [schritt('a')] }), /data-reiseschritte-fertig/)
  })

  test('ohne Schritt heisst es nur dann «vollständig», wenn sich der ganze Plan prüfen liess', () => {
    const ganz = html({ vollstaendig: true })
    assert.match(ganz, /Dein Plan ist vollständig\.[\s\S]*Alles Wichtige ist geplant/)
    const unklar = html({ vollstaendig: false })
    assert.doesNotMatch(unklar, /vollständig|Alles Wichtige|text-status-ok/)
    assert.match(unklar, /Im Moment ist kein Schritt offen\.[\s\S]*Ein Teil lässt sich noch nicht prüfen[\s\S]*«Reise prüfen»/)
    for (const text of [ganz, unklar]) {
      assert.doesNotMatch(text, /<li/)
      assert.deepEqual(knoepfe(text), [])
    }
  })

  test('nach der Reise bleibt «Noch zu erledigen» ruhig und ohne Planungsschritte', () => {
    const vorbei = html({ vergangen: true, fertig: [{ id: 'unterkunft', text: 'Unterkunft' }] })
    assert.match(vorbei, /Noch zu erledigen/)
    assert.match(vorbei, /Diese Reise liegt hinter dir/)
    assert.doesNotMatch(vorbei, /data-reiseschritt=/)
    assert.doesNotMatch(vorbei, /Schon geplant/)
  })

  test('opake Kennungen sind kein sichtbarer Text, gespeicherte Titel kein HTML', () => {
    const text = html({ schritte: [schritt('opaque-member-1', {
      titel: '<img src=x onerror=alert(1)>', zeilen: ['A → B', 'B → A', 'A → B'], neben: null, haupt: { label: 'Ansehen', ziel: { art: 'suchen', kategorie: 'verbindungen' } },
    })] })
    assert.doesNotMatch(text.replace(/<[^>]*>/g, ''), /opaque-member/)
    assert.doesNotMatch(text, /<img/)
    // Undatiert heisst dieselbe Strecke zweimal gleich. Beide Zeilen bleiben stehen.
    assert.equal((text.match(/>A → B</g) ?? []).length, 2)
  })
})
