import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import { etappenZiel, vorgeschlagenerFlughafen } from '@/lib/trips/organisieren/katalog'
import { ideenZiele, offeneReiseideen, reiseideen } from '@/lib/trips/reiseideen'
import type { TripDay, TripItem, TripStage } from '@/types/trips'

const etappe = (id: string, name: string, countryCode: string | null, placeId: string | null, position = 1): TripStage =>
  ({ id, position, name, placeId, countryCode, latitude: null, longitude: null, arrivalDate: null, departureDate: null })
const tokio = etappe('tyo', 'Tokyo', 'JP', 'geonames:1850147')
const kyoto = etappe('kyo', 'Kyoto', 'JP', 'geonames:1857910', 2)
const bangkok = etappe('bkk', 'Bangkok', 'TH', 'geonames:1609350')
const punkt = (title: string) => ({ id: title, title }) as TripItem
const reise = (stages: TripStage[], geplant: string[] = []) => ({ stages, days: [{ id: 't1', items: geplant.map(punkt) }] as unknown as TripDay[] })

const QUELLEN = 'docs/REISEIDEEN_QUELLEN.md'
/** Offizielle Tourismus- und Betreiberseiten. Ein Blog oder Portal genügt nicht. */
const OFFIZIELL = new Set([
  'www.gotokyo.org', 'www.meijijingu.or.jp', 'kyoto.travel', 'www.japan.travel', 'nijo-jocastle.city.kyoto.lg.jp',
])

describe('Ideen von Jetnity', () => {
  it('Tokio und Kyoto haben je 8 bis 10 eigene Ideen mit Namen, Thema und ein bis zwei Sätzen', () => {
    for (const ziel of [tokio, kyoto]) {
      const ideen = reiseideen(ziel)
      assert.ok(ideen.length >= 8 && ideen.length <= 10, `${ziel.name}: ${ideen.length}`)
      assert.equal(new Set(ideen.map((idee) => idee.name)).size, ideen.length)
      for (const idee of ideen) {
        assert.deepEqual(Object.keys(idee).sort(), ['name', 'text', 'thema'], 'kein Preis, keine Zeit, kein Ort auf der Karte')
        const saetze = idee.text.match(/[.!?](?=\s|$)/g)?.length ?? 0
        assert.ok(saetze >= 1 && saetze <= 2, `${idee.name}: ${saetze} Sätze`)
        assert.ok(idee.name.length <= 120)
        assert.doesNotMatch(`${idee.name} ${idee.text}`, /ß|\bKI\b|\d\s*(?:km|m|min|Minuten|Uhr|Yen|CHF|%|Sterne)\b|¥|€/i, idee.name)
      }
    }
  })

  it('jede Aussage steht wortgleich mit offizieller Quelle und Prüfdatum im Quellenverzeichnis', () => {
    assert.ok(existsSync(QUELLEN))
    const zeilen = readFileSync(QUELLEN, 'utf8').split('\n').filter((zeile) => zeile.startsWith('| ')).map((zeile) => zeile.split('|').slice(1, -1).map((feld) => feld.trim()))
    for (const idee of [...reiseideen(tokio), ...reiseideen(kyoto)]) {
      const treffer = zeilen.filter(([name]) => name === idee.name)
      assert.equal(treffer.length, 1, `${idee.name} genau einmal im Verzeichnis`)
      const [, thema, text, quelle, datum] = treffer[0]!
      assert.deepEqual([thema, text], [idee.thema, idee.text])
      const adressen = quelle!.match(/https:\/\/[^\s)<>]+/g) ?? []
      assert.ok(adressen.length > 0, idee.name)
      for (const adresse of adressen) assert.ok(OFFIZIELL.has(new URL(adresse).host), `${idee.name}: ${adresse}`)
      assert.match(datum!, /^\d{2}\.\d{2}\.\d{4}$/, idee.name)
    }
  })

  it('zugeordnet wird über die Ortskennung, nicht über den Namen', () => {
    assert.ok(reiseideen({ ...tokio, name: 'Irgendwo', countryCode: null }).length > 0)
    assert.deepEqual(reiseideen({ ...tokio, placeId: null }), [], 'der Name allein genügt nicht')
    assert.deepEqual(reiseideen({ ...tokio, placeId: 'geonames:1' }), [])
    assert.deepEqual(reiseideen({ ...tokio, countryCode: 'US' }), [], 'widerspricht das Land, wird nichts gezeigt')
    assert.deepEqual(reiseideen(null), [])
  })

  it('Thailand verwendet dieselben Ideen wie «Organisieren»; dessen Katalog und Flughafen-Vorschläge kennen Japan nicht', () => {
    assert.equal(reiseideen(bangkok), etappenZiel(bangkok)!.aktivitaeten)
    for (const ziel of [tokio, kyoto]) {
      assert.equal(etappenZiel(ziel), null)
      assert.equal(vorgeschlagenerFlughafen(ziel.placeId, ziel.name, ziel), null)
    }
  })

  it('blendet Geplantes aus, auch ohne Tag und bei anderer Schreibweise', () => {
    const [erste, zweite] = reiseideen(tokio)
    const offen = offeneReiseideen(reise([tokio], [` ${erste!.name.toUpperCase()} `]), [punkt(zweite!.name)], tokio)
    assert.equal(offen.length, reiseideen(tokio).length - 2)
    assert.ok(!offen.includes(erste!) && !offen.includes(zweite!))
  })

  it('ein mehrmals besuchtes Ziel erscheint einmal, Ziele ohne Ideen werden genannt', () => {
    const { ziele, ohne } = ideenZiele(reise([tokio, kyoto, { ...tokio, id: 'tyo-2', position: 3 }, etappe('osa', 'Osaka', 'JP', 'geonames:1853909', 4)]), [])
    assert.deepEqual(ziele.map((ziel) => [ziel.ort, ziel.etappenIds]), [['Tokio', ['tyo', 'tyo-2']], ['Kyoto', ['kyo']]])
    assert.deepEqual(ohne, ['Osaka'])
  })
})
