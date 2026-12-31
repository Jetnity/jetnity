import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  ausdruecklich, flugsucheEinfach, flugsucheZrhBkk, konkretesHotel, omioZug,
  staySuchseiteAlsAngebot, twelveGoBus, unterkunftssucheZuerich,
} from '../fixture'
import { kontoPersistenz, merkIdentitaet, merklisteM1aZustand } from '../vertrag'
import { angaben, filtern, waehrungshinweis } from './anzeige'
import { beispiele } from './beispiele'
import { Merkliste } from './Merkliste'

test('M1A behält die einzige Identität, Dubletten ändern weder Reihenfolge noch Original', () => {
  const liste = beispiele([
    konkretesHotel, { ...konkretesHotel, titel: 'Zweiter Titel' }, omioZug, omioZug, twelveGoBus, twelveGoBus,
    { ...omioZug, datum: '2027-05-21' }, flugsucheZrhBkk, flugsucheEinfach, flugsucheEinfach,
  ].map(ausdruecklich))
  assert.equal(liste.length, 6)
  assert.equal(angaben(liste[0].eintrag).titel, konkretesHotel.titel)
  assert.equal(new Set(liste.map(m => m.identitaet)).size, 6)
  for (const m of liste) assert.equal(m.identitaet, merkIdentitaet(m.eintrag))
  assert.equal(angaben(liste[2].eintrag).wann, 'Ohne Reisetag')
  assert.equal(angaben(liste[3].eintrag).wann, '21.05.2027')
})

test('Kein stilles Merken, keine Umdeutung von Suchen, keine Preis- oder Buchungsbehauptungen', () => {
  assert.equal(merklisteM1aZustand(), 'PREPARED_DISABLED')
  assert.equal(kontoPersistenz().geschrieben, false)
  for (const unzulaessig of [
    { eintrag: konkretesHotel }, { ...ausdruecklich(konkretesHotel), quelle: 'iframe' },
    ausdruecklich(staySuchseiteAlsAngebot), ausdruecklich({ ...omioZug, vonId: '0' }),
    ausdruecklich({ ...flugsucheEinfach, suchweg: 'unbekannt' }),
    ausdruecklich({ ...twelveGoBus, datum: '2027-05-20' }),
    ...['price', 'verfuegbar', 'booking_status', 'email', 'access_token'].map(key => ausdruecklich({ ...konkretesHotel, [key]: true })),
  ]) assert.throws(() => beispiele([ausdruecklich(omioZug), unzulaessig]))
  const [normalisiert] = beispiele([ausdruecklich({ ...konkretesHotel, buchungBestaetigt: true })])
  assert.equal('buchungBestaetigt' in normalisiert.eintrag, false)
  assert.equal(normalisiert.wahrheit.buchungBestaetigt, false)
  for (const { wahrheit } of beispiele()) {
    assert.deepEqual([wahrheit.preisGeprueft, wahrheit.verfuegbarkeitGeprueft, wahrheit.buchungBestaetigt,
      wahrheit.reservierung, wahrheit.abfahrtBestaetigt], [false, false, false, false, false])
  }
})

test('Familie, Kategorie und Suchwörter ergänzen sich, Suchwährungen bleiben getrennt', () => {
  const liste = beispiele()
  assert.equal(filtern(liste, 'verbindungshinweis', '', 'MAILAND zürich').length, 1)
  assert.equal(filtern(liste, 'konkretes_angebot', 'stay', '').length, 1)
  assert.equal(filtern(liste, 'suche', 'flight', 'premium BKK').length, 1)
  assert.equal(filtern(liste, 'suche', 'flight', 'Zürich').length, 0)
  const suchen = filtern(liste, 'suche', 'stay', 'zürich')
  assert.equal(suchen.length, 2)
  assert.match(waehrungshinweis(suchen), /keinen Preisvergleich und keine Umrechnung/)
  assert.match(waehrungshinweis(suchen.slice(0, 1)), /keine geprüften Preise/)
  const a = beispiele([unterkunftssucheZuerich, { ...unterkunftssucheZuerich, waehrung: 'EUR' }].map(ausdruecklich))
  assert.equal(a.length, 2)
  assert.notEqual(a[0].identitaet, a[1].identitaet)
})

test('Beide Flugbeispiele sind getrennte Travelpayouts-Suchen mit passendem Reisezeitraum', () => {
  const fluege = filtern(beispiele(), 'suche', 'flight', 'Travelpayouts')
  assert.equal(fluege.length, 2)
  const [einfach, retour] = fluege.map(m => angaben(m.eintrag))
  assert.deepEqual(einfach, {
    titel: 'ZRH → BKK', wann: '20.05.2027',
    detail: 'Economy · 2 Erwachsene · 0 Kinder · 0 Babys · Travelpayouts',
  })
  assert.equal(retour.titel, 'ZRH ↔ BKK')
  assert.equal(retour.wann, '20.05.2027 – 03.06.2027')
  assert.equal(retour.detail, 'Premium Economy · 2 Erwachsene · 0 Kinder · 0 Babys · Travelpayouts')
})

test('Darstellung unterscheidet alle Kabinen und benennt den abweichenden Rückflughafen', () => {
  const fluege = beispiele(['economy', 'premium_economy', 'business', 'first'].map(kabine =>
    ausdruecklich({ ...flugsucheZrhBkk, kabine, flugArt: 'gabel', rueckflugAb: 'HKT' })))
  assert.deepEqual(fluege.map(m => angaben(m.eintrag).detail.split(' · ')[0]), ['Economy', 'Premium Economy', 'Business', 'First Class'])
  assert.ok(fluege.every(m => angaben(m.eintrag).titel.includes('zurück ab HKT')))
})

test('Keine produktive Einbindung, Navigation, Speicher- oder Netzwerkzugriffe der Oberfläche', () => {
  const html = renderToStaticMarkup(createElement(Merkliste, { start: beispiele() }))
  assert.equal(html.match(/<article /g)?.length, 9)
  assert.doesNotMatch(html, /href=|src=|<iframe|https?:\/\/(?!www.w3.org)|<form/)
  const modul = 'lib/saved-offers/merkliste-m1-1/rp04'
  for (const f of ['anzeige.ts', 'Merkliste.tsx', 'beispiele.ts']) {
    assert.doesNotMatch(readFileSync(join(modul, f), 'utf8'),
      /\b(localStorage|sessionStorage|indexedDB|cookie|fetch|XMLHttpRequest|sendBeacon|WebSocket|supabase|createHash)\b/i)
  }
  for (const root of ['app', 'components', 'lib']) {
    for (const name of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      const pfad = join(root, name)
      if (pfad.startsWith(modul + '/') || !/\.[cm]?[jt]sx?$/.test(name)) continue
      assert.doesNotMatch(readFileSync(pfad, 'utf8'), /['"][^'"]*\/rp04(?:\/|['"])/, pfad)
    }
  }
})
