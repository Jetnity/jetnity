import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { reisedatenLesen } from '@/lib/trips/manuelle-reisedaten'
import { abschnitteLesen, RP03_ZUSTAND, type Abschnitt } from '@/scripts/workspace-rp-03-native-prep-1/modell'
import { reisen } from '@/scripts/workspace-rp-03-native-prep-1/reisen'
import { entwurfPruefen } from '@/scripts/workspace-rp-03-native-prep-1/uebergabe'
import type { Trip } from '@/types/trips'

const zeilen = (reise: Trip) => abschnitteLesen(reise).flatMap(g => g.zeilen)
const tagZeilen = (reise: Trip) => abschnitteLesen(reise).filter(g => g.titel.startsWith('Tag ')).flatMap(g => g.zeilen)
const besitztAuftrag = (z: Abschnitt) => Boolean(z.auftrag)
const bus = {
  kind: 'transfer', title: 'Bus zum Rhein', startsOn: '2027-05-01', endsOn: '2027-05-01',
  startsAt: '11:05', endsAt: '11:20', note: null,
  reisedaten: { ...reisedatenLesen(), originName: 'Museum', destinationName: 'Rhein', mobilityMode: 'bus', priceAmount: 0, priceCurrency: 'CHF' },
}

test('Vorbereitet, ohne Live-Import, externe Ziele oder Speicherung', () => {
  assert.equal(RP03_ZUSTAND, 'PREPARED_DISABLED')
  const dateien = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' }).split('\0')
  const treffer = dateien.filter(pfad => /\.(?:[mc]?[jt]sx?|css)$/.test(pfad)
    && !pfad.startsWith('scripts/workspace-rp-03-native-prep-1/')
    && !/^lib\/trips\/rp-03-native-prep-1\/(?:modell|browser)\.test\.ts$/.test(pfad)
    && /rp-03-native-prep-1|RP03_ZUSTAND/.test(readFileSync(pfad, 'utf8')))
  assert.deepEqual(treffer, [])
  for (const datei of ['modell.ts', 'uebergabe.ts', 'Verbindungen.tsx']) {
    const text = readFileSync('scripts/workspace-rp-03-native-prep-1/' + datei, 'utf8')
    assert.doesNotMatch(text, /https?:|fetch\s*\(|XMLHttpRequest|sendBeacon|<a\b|href=|localStorage|sessionStorage|document\.cookie|PrivacyBee|supabase|\bKI\b/i)
  }
  assert.equal(execFileSync('git', ['hash-object', 'docs/ACTIVE_WORK_STATUS.md'], { encoding: 'utf8' }).trim(), '90bb112f8006faf5285d51b9fcfeb2183556beb8')
})

test('Alle synthetischen Fälle sind unveränderlich, ohne erfundene Streckenwerte oder Buchungsstatus', () => {
  for (const erstellen of Object.values(reisen)) {
    const reise = erstellen()
    const vorher = JSON.stringify(reise)
    const original = [...reise.days.flatMap(t => t.items), ...reise.ohneTag]
    for (const z of zeilen(reise)) {
      if (z.original) assert.ok(original.includes(z.original))
      assert.equal(z.stand === 'eingetragen', !!z.original)
      assert.equal(z.stand === 'offen', !!z.auftrag)
      assert.ok(!('dauerMinuten' in z || 'distanzMeter' in z || 'preis' in z || 'buchungStatus' in z))
      if (z.auftrag) {
        assert.equal(z.auftrag.vorgabe.kind, 'transfer')
        assert.ok(reise.days.some(t => t.id === z.auftrag!.vorgabe.tagId && t.dayDate === z.auftrag!.datum))
      }
    }
    assert.equal(JSON.stringify(reise), vorher)
  }
})

test('Reihenfolge über den Tagesplan, Ortslücken bleiben leer und manuell planbar', () => {
  const r = reisen.stadtbesuch()
  assert.equal(r.days[0].items[0].id, 'rhein')
  const [weg] = tagZeilen(r)
  assert.equal(weg.kontext, 'Kunstmuseum → Spaziergang am Rhein')
  assert.match(weg.hinweis, /Ortsangaben fehlen/)
  assert.deepEqual(weg.auftrag?.vorgabe, { kind: 'transfer', tagId: r.days[0].id })
  assert.equal(r.days[0].items[0].id, 'rhein')
})

test('Zwischen zwei Fahrten zählen das Ziel der ersten und der Start der nächsten', () => {
  const r = reisen.zweiStoppsBekannteOrte()
  const weg = tagZeilen(r).find(besitztAuftrag)!
  assert.deepEqual(weg.auftrag?.vorgabe.von, { name: 'Kunstmuseum', placeId: null })
  assert.deepEqual(weg.auftrag?.vorgabe.nach, { name: 'Museumscafé', placeId: null })
  r.days[0].items[1].originPlaceId = r.days[0].items[0].destinationPlaceId
  assert.equal(tagZeilen(r).find(z => z.stand === 'gleich')?.auftrag, undefined)
  assert.equal(tagZeilen(r).some(besitztAuftrag), false)
})

test('Ein vorhandener Transfer zwischen Aktivitäten erzeugt keinen zweiten Planungsvorschlag', () => {
  const r = reisen.stadtbesuch()
  const fahrt = reisen.zweiStoppsBekannteOrte().days[0].items[1]
  r.days[0].items.push(fahrt)
  assert.deepEqual(tagZeilen(r).map(z => z.original), [fahrt])
})

test('Belegte Bahn bleibt genau ein Originaleintrag, auch über Mitternacht', () => {
  for (const r of [reisen.zweiStoppsBekannteOrte(), reisen.nachtzug()]) {
    const alle = zeilen(r)
    const bahn = alle.find(z => z.original?.mobilityMode === 'rail')!
    assert.equal(bahn.stand, 'eingetragen')
    assert.equal(alle.filter(z => z.original === bahn.original).length, 1)
    assert.equal(bahn.auftrag, undefined)
  }
})

test('Ein Flug am selben Datum belegt keine Verbindung, auch mit Buchung', () => {
  const [hin] = zeilen(reisen.flugNurUeberDatum())
  assert.equal(hin.stand, 'pruefen')
  assert.equal(hin.original, undefined)
  assert.match(hin.hinweis, /Nur das Datum/)
  const unklar = zeilen(reisen.offeneUndMehrdeutigeStrecke())
  assert.equal(unklar[1].stand, 'pruefen')
})

test('Ein belegter Eintrag ersetzt keine fehlende Ortsidentität', () => {
  const zeile = zeilen(reisen.gebuchtOhneOrtsidentitaet()).find(z => z.original)!
  assert.equal(zeile.original?.bookingStatus, 'booked')
  assert.match(zeile.hinweis, /Ortsnamen/)
  assert.equal(zeile.auftrag, undefined)
})

test('Wiederkehrende Aufenthalte binden an unterschiedliche Reisetage', () => {
  const r = reisen.wiederholterAufenthalt()
  const offen = zeilen(r).filter(besitztAuftrag)
  assert.equal(offen.length, 4)
  assert.deepEqual(offen.map(z => z.auftrag!.vorgabe.tagId), r.days.map(t => t.id))
  assert.equal(new Set(offen.map(z => z.id)).size, 4)
})

test('Gleichnamige Orte, widersprüchliche und doppelte Referenzen erhalten keine Übergabe', () => {
  const [gleich] = zeilen(reisen.gleichnamigeOrte())
  assert.equal(gleich.stand, 'pruefen')
  assert.match(gleich.hinweis, /Mehrere Orte/)
  for (const r of [reisen.widerspruechlicheKantenidentitaet(), reisen.mehrdeutigeKantenkennung()]) {
    assert.ok(zeilen(r).some(z => z.stand === 'pruefen' && z.hinweis.includes('Aufenthalte') && !z.auftrag))
  }
  const r = reisen.stadtbesuch()
  r.days[0].items[1].id = r.days[0].items[0].id
  assert.equal(tagZeilen(r).length, 0)
})

test('Ungültige Chronologie, fehlendes Datum und verkürzte Agenda bleiben offen', () => {
  assert.deepEqual(zeilen(reisen.ungueltigeChronologie()), [])
  assert.equal(tagZeilen(reisen.fehlendesTagesdatum()).some(besitztAuftrag), false)
  const lang = reisen.mehrAlsDreiEintraege()
  assert.deepEqual(tagZeilen(lang), [])
  assert.ok(abschnitteLesen(lang).some(g => g.hinweis?.includes('Vorschau')))
})

test('Nur manuelle Eingaben gelangen in die Vorschau, auch Nullkosten und Nachtzeiten', () => {
  const r = reisen.stadtbesuch()
  const a = tagZeilen(r)[0].auftrag!
  const vorher = JSON.stringify(r)
  const nehmen = (v: unknown) => entwurfPruefen(r, a, a.vorgabe.tagId, v).entwurf
  assert.equal(nehmen(bus)?.werte.reisedaten.priceAmount, 0)
  assert.equal(nehmen({ ...bus, startsAt: '23:10', endsOn: '2027-05-02', endsAt: '01:00' })?.werte.endsAt, '01:00')
  const offen = nehmen({ ...bus, startsAt: null, endsAt: null, reisedaten: { ...bus.reisedaten, priceAmount: null, priceCurrency: null } })
  assert.equal(offen?.werte.startsAt, null)
  assert.equal(offen?.werte.reisedaten.priceAmount, null)
  assert.equal(JSON.stringify(r), vorher)
})

test('Fremder Abschnitt, falsche Reise oder veralteter Tag bleiben gesperrt', () => {
  const r = reisen.stadtbesuch()
  const a = tagZeilen(r)[0].auftrag!
  assert.ok(entwurfPruefen(r, a, 'fremd', bus).fehler)
  for (const patch of [{ reiseId: 'fremd' }, { revision: a.revision + 1 }, { abschnittId: 'fremd' }, { datum: '2027-05-02' }]) {
    assert.ok(entwurfPruefen(r, { ...a, ...patch }, a.vorgabe.tagId, bus).fehler)
  }
  r.days[0].items.pop()
  assert.ok(entwurfPruefen(r, a, a.vorgabe.tagId, bus).fehler)
})

test('Keine erfundenen Bindungen, falschen Zeiten, Anbieter- oder Buchungswerte', () => {
  const r = reisen.stadtbesuch()
  const a = tagZeilen(r)[0].auftrag!
  const ablehnen = (v: unknown) => assert.ok(entwurfPruefen(r, a, a.vorgabe.tagId, v).fehler, JSON.stringify(v))
  for (const patch of [{ priceAmount: -1 }, { priceAmount: 1.001 }, { priceCurrency: null }, { originName: ' ' },
    { originPlaceId: 'fremd' }, { mobilityMode: 'car' }, { rentalSupplier: 'Test' }]) {
    ablehnen({ ...bus, reisedaten: { ...bus.reisedaten, ...patch } })
  }
  for (const patch of [{ kind: 'flight' }, { provider: 'X' }, { bookingStatus: 'booked' }, { priceOrigin: 'partner' },
    { endsAt: '11:00' }, { startsAt: '27:01' }, { startsOn: '2027-05-02' }, { endsOn: null }]) ablehnen({ ...bus, ...patch })
})
