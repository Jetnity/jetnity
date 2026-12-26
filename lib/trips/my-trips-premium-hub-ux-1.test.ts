import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import KontoReiseArchivAktion from '@/components/trips/KontoReiseArchivAktion'
import Reisekarte from '@/components/trips/Reisekarte'
import Reisezeile from '@/components/trips/Reisezeile'
import { kontoReisenSichten } from '@/lib/account/reise-archiv'
import { anstehendeReisen, kartenRasterKlasse, reiseStand, sucheHilft } from '@/lib/trips/my-trips-premium-hub-ux-1'
import type { TripSummary } from '@/types/trips'

const hier = dirname(fileURLToPath(import.meta.url))
const HEUTE = '2026-10-01'

function quelle(relativ: string) {
  return readFileSync(join(hier, relativ), 'utf8')
}

function reise(teil: Partial<TripSummary> & Pick<TripSummary, 'id' | 'title'>): TripSummary {
  return {
    origin: 'Zürich',
    startDate: null,
    endDate: null,
    travellers: 2,
    currency: 'CHF',
    budgetAmount: null,
    status: 'planned',
    updatedAt: '2026-09-01T10:00:00.000Z',
    stages: [{ name: 'Lissabon', position: 1 }],
    stageCount: 1,
    dayCount: 7,
    itemCount: 4,
    ...teil,
  }
}

const REISEN = [
  reise({ id: 'kyoto', title: 'Kyoto', origin: 'Genf', startDate: '2026-11-18', endDate: '2026-11-28' }),
  reise({ id: 'offen', title: 'Offen', origin: null, stages: [], status: 'draft' }),
  reise({ id: 'lissabon', title: 'Lissabon', startDate: '2026-10-22', endDate: '2026-10-29' }),
  reise({ id: 'porto', title: 'Porto', startDate: '2026-09-28', endDate: '2026-10-04', status: 'booked' }),
  reise({ id: 'rom', title: 'Rom', startDate: '2026-08-01', endDate: '2026-08-08' }),
  reise({ id: 'archiv', title: 'Archiv', status: 'archived', archivePreviousStatus: 'planned', startDate: '2026-12-01', endDate: '2026-12-08' }),
]

describe('Meine Reisen: was noch zählt zuerst, jede Reise genau einmal', () => {
  test('unterwegs, als Nächstes, ohne Datum; Vergangenes und Archiviertes stehen nicht bei den Karten', () => {
    const sicht = kontoReisenSichten(REISEN, '', HEUTE)
    const karten = anstehendeReisen(sicht.gruppen)
    assert.deepEqual(karten.map(({ reise, lage }) => [reise.id, lage]), [['porto', 'aktiv'], ['lissabon', 'kommend'], ['kyoto', 'kommend'], ['offen', 'ohneDatum']])
    assert.deepEqual(sicht.gruppen.vergangen.map((eintrag) => eintrag.id), ['rom'])
    assert.deepEqual(sicht.archiv.map((eintrag) => eintrag.id), ['archiv'])
    const alle = [...karten.map(({ reise }) => reise.id), ...sicht.gruppen.vergangen.map((r) => r.id), ...sicht.archiv.map((r) => r.id)]
    assert.deepEqual([...alle].sort(), REISEN.map((r) => r.id).sort())
  })

  test('der Stand kommt aus Reisedaten und Gerätetag und wird ohne Gerätetag nicht behauptet', () => {
    assert.equal(reiseStand(REISEN[2]!, HEUTE), 'Noch 21 Tage bis zur Abreise')
    assert.equal(reiseStand(REISEN[3]!, HEUTE), 'Tag 4 von 7')
    assert.equal(reiseStand(REISEN[1]!, HEUTE), null)
    assert.equal(reiseStand(REISEN[4]!, HEUTE), null)
    for (const eintrag of REISEN) assert.equal(reiseStand(eintrag, null), null)
  })

  test('eine Reise nimmt die ganze Breite, zwei bis vier füllen ihre Reihe', () => {
    assert.doesNotMatch(kartenRasterKlasse(1), /grid-cols/)
    assert.match(kartenRasterKlasse(2), /sm:grid-cols-2/)
    assert.doesNotMatch(kartenRasterKlasse(2), /grid-cols-3/)
    assert.match(kartenRasterKlasse(3), /sm:grid-cols-3/)
    assert.match(kartenRasterKlasse(4), /sm:grid-cols-2.*xl:grid-cols-4/)
    assert.match(kartenRasterKlasse(7), /lg:grid-cols-3/)
  })

  test('Suche und Auswahl erscheinen erst, wenn sie helfen, und bleiben, solange sie wirken', () => {
    const ruhe = { reisen: 3, hatWeiter: false, q: '', archiv: 'alle', cursor: null }
    assert.equal(sucheHilft(ruhe), false)
    assert.equal(sucheHilft({ ...ruhe, reisen: 5 }), true)
    for (const teil of [{ hatWeiter: true }, { q: 'Rom' }, { archiv: 'archiv' }, { cursor: 'x' }]) assert.equal(sucheHilft({ ...ruhe, reisen: 0, ...teil }), true)
  })
})

describe('Meine Reisen: Verträge der Bausteine', () => {
  const ruhig = { collectionId: 'c', vorgaenge: [], ausfuehren: () => {} }

  test('Gerätetag, Suche und Archiv bleiben am bestehenden Weg', () => {
    const sammlung = quelle('../../components/trips/MyTripsCollection.tsx')
    assert.match(sammlung, /useGeraetekalendertag/)
    assert.match(sammlung, /kontoReisenSichten\(zeilen, '', heute\)/)
    assert.match(sammlung, /data-reisen-kalender="wartet"/)
    for (const verboten of ['fetch(', 'reisenLaden', 'readiness', 'visa', 'provider', 'duffel', 'citizenship']) {
      assert.equal(sammlung.toLowerCase().includes(verboten.toLowerCase()), false, verboten)
    }
    assert.doesNotMatch(sammlung, /(?<!\d)0\s*%/)
  })

  test('die Zahl im Archivtitel steht nur, wenn alle Reisen der Ansicht geladen sind', () => {
    const sammlung = quelle('../../components/trips/MyTripsCollection.tsx')
    assert.match(sammlung, /vollstaendig=\{cursor === null && !angenommen\?\.hatWeiter\}/)
    assert.match(sammlung, /\{vollstaendig \? <span[^>]*>\{anzahlText\(archiviert\.length\)\}<\/span> : null\}/)
  })

  test('Archivaktion liegt ausserhalb des Reise-Links, auf Karte und Zeile', () => {
    const optionen = createElement(KontoReiseArchivAktion, { reise: REISEN[2]!, workflow: ruhig, aufBild: true })
    for (const html of [
      renderToStaticMarkup(createElement(Reisekarte, { reise: REISEN[2]!, heute: HEUTE, optionen })),
      renderToStaticMarkup(createElement(Reisezeile, { reise: REISEN[2]!, archiviert: false, optionen })),
    ]) {
      const link = html.match(/<a [\s\S]*?<\/a>/g) ?? []
      assert.equal(link.length, 1)
      assert.doesNotMatch(link[0]!, /<button|<details/)
      assert.match(html, /<button type="button" data-reisen-aktion="archivieren" class="[^"]*min-h-11/)
      assert.match(html, /aria-label="Optionen für Lissabon"/)
    }
  })

  test('archiviert wird wiederhergestellt; ohne belegten früheren Status gibt es keine Aktion', () => {
    const wieder = renderToStaticMarkup(createElement(KontoReiseArchivAktion, { reise: REISEN[5]!, workflow: ruhig }))
    assert.match(wieder, /data-reisen-aktion="wiederherstellen"/)
    assert.match(wieder, /Wiederherstellen/)
    const bleibt = renderToStaticMarkup(createElement(KontoReiseArchivAktion, { reise: { ...REISEN[5]!, archivePreviousStatus: null }, workflow: ruhig }))
    assert.match(bleibt, />Bleibt im Archiv</)
    assert.doesNotMatch(bleibt, /<button|<details/)
  })

  test('solange die Aktion läuft, ist ihr Knopf gesperrt', () => {
    const vorgang = { operationId: 'o', tripId: 'lissabon', titel: 'Lissabon', collectionId: 'c', aktion: 'archivieren', status: 'planned', updatedAt: '', archivePreviousStatus: null, write: 'pending', meldung: '', observation: 'unread', observedStatus: null, listenlieferung: 'keine' } as const
    const html = renderToStaticMarkup(createElement(KontoReiseArchivAktion, { reise: REISEN[2]!, workflow: { ...ruhig, vorgaenge: [vorgang] } }))
    assert.match(html, /data-reisen-aktion="archivieren" disabled=""/)
  })

  test('Bildnachweis der Reisekarte liegt unten rechts am Foto, ausserhalb des Links und unter offenen Optionen', () => {
    const karte = quelle('../../components/trips/Reisekarte.tsx')
    const nachweis = quelle('../../styles/bildnachweis.css')
    assert.match(karte, /<StadtbildNachweis ziel=\{ziel\} ecke="unten-rechts" richtung="oben"/)
    assert.match(nachweis, /\.bildnachweis \{ position: absolute; z-index: 5; \}/, 'das ⓘ (5) liegt über dem gespannten Link (1)')
    assert.match(karte, /after:z-\[1\]/)
    assert.match(nachweis, /\.reisekarte \.bildnachweis-feld \{ width: min\(20rem, calc\(100cqi - 1rem\)\); \}/)
    assert.match(nachweis, /\.reisekarte:has\(\.bildnachweis-feld:not\(\[hidden\]\), \[data-reisen-menue\]\[open\]\) \{ z-index: 3; \}/)
  })

  test('die Lage des ⓘ auf den übrigen Flächen', () => {
    assert.match(quelle('../../components/trips/organisieren/Stadtbild.tsx'), /ecke = 'oben-rechts'/)
    assert.match(quelle('../../components/trips/reiseplan/Route.tsx'), /ecke="miniatur"/)
    // Unten rechts läge die 44-px-Fläche bei 320 px auf dem Link «In eigenen Worten beschreiben».
    assert.match(quelle('../../components/home/HomeHero.tsx'), /ecke="oben-rechts" richtung="unten"/)
    assert.match(quelle('../../components/home/HomeInspiration.tsx'), /ecke="oben-rechts"/)
    assert.match(quelle('../../components/inspiration/explorer-1/Inspirationskarte.tsx'), /ecke="oben-rechts"/)
  })

  test('Error und Empty bleiben auf der Kontoseite getrennt', () => {
    const seite = quelle('../../app/(public)/reisen/page.tsx')
    const sammlung = quelle('../../components/trips/MyTripsCollection.tsx')
    assert.match(sammlung, /const gelesen = Boolean\(angenommen && !angenommen\.ungueltig && !problem\)/)
    assert.match(sammlung, /const leer = gelesen && zeilen\.length === 0/)
    assert.match(sammlung, /\{problem \? \(\s*<ReisenMeldung\s+titel="Deine Reisen konnten nicht geladen werden"/)
    assert.match(sammlung, /\{leerKonto \? \(\s*<ReisenLeer/)
    const rahmen = quelle('../../components/workspace/WorkspaceShell.tsx')
    assert.match(rahmen, /Reise planen/)
    assert.match(rahmen, /<GastCreateLink createLabel="Reise planen"/)
    assert.match(quelle('../../components/trips/GastCreateLink.tsx'), /createHref = '\/planen'/)
    assert.equal(seite.includes('fetch('), false)
  })
})
