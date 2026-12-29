import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import DiscoverCarsSuche from '@/components/trips/DiscoverCarsSuche'
import MietwagenBereich from '@/components/trips/MietwagenBereich'
import DiscoverCarsMietwagen from '@/components/trips/rental/DiscoverCarsMietwagen'
import { beispielreise } from '@/lib/reiseaenderung/fixtures/reise'
import { rentalCarProviderAus } from '@/lib/rental-cars/factory'

describe('DiscoverCars Suche vor der bewussten Anzeige', () => {
  test('das externe Formular bleibt bis zur Freigabe zu und nennt weder Anbieterquelle noch Ort', () => {
    const html = renderToStaticMarkup(createElement(DiscoverCarsSuche))
    assert.doesNotMatch(html, />Suchformular laden</, 'Widget-CTA bleibt bis zur Consent-Abnahme aus')
    assert.match(html, /Das Suchformular ist hier noch nicht freigegeben/)
    assert.match(html, /Es wird nicht geladen, und DiscoverCars erhält dadurch keine Daten/)
    assert.match(html, /data-discovercars-zustand="ruhend"/)
    assert.doesNotMatch(html, /<iframe|<script|<img|<link|\ssrc=|Suvarnabhumi|BKK/)
    assert.match(html, /min-h-11/)
  })

  test('neben der Suche steht jederzeit der geschützte Partnerlink, mit Provisionshinweis', () => {
    const html = renderToStaticMarkup(createElement(DiscoverCarsMietwagen, { reise: beispielreise() }))
    assert.match(html, /href="https:\/\/www\.discovercars\.com\/\?a_aid=jetnity" target="_blank" rel="noopener noreferrer sponsored" referrerPolicy="no-referrer"/i)
    assert.match(html, /Partnerangebote · Jetnity kann Provision erhalten\./)
    assert.doesNotMatch(html, /Preise und Verfügbarkeit beim Anbieter\. Buchung erst mit Anbieterbestätigung\./)
    assert.doesNotMatch(html, /Preise und Verfügbarkeit kommen vom jeweiligen Anbieter/)
  })

  test('Bestand bleibt; native Suche rendert ohne Anbieterquellen oder private Reiseidentifikatoren', () => {
    const reise = beispielreise({ id: 'trip-uuid-geheim', clientRef: 'client-ref-geheim', title: 'Privater Titel', currency: 'THB', travellers: 4 })
    const html = renderToStaticMarkup(createElement(MietwagenBereich, { reise, onManuellAnlegen: async () => null }))
    assert.match(html, /Noch kein Mietwagen in deiner Reise/)
    assert.match(html, /Mietwagen selbst eintragen/)
    const start = html.indexOf('data-discovercars-native="1"')
    assert.ok(start > 0)
    const section = html.slice(start, html.indexOf('data-organisieren-flaeche="manuell"'))
    assert.match(section, /Mietwagen suchen/); assert.doesNotMatch(section, /<iframe|<script|\ssrc=/)
    for (const value of ['trip-uuid-geheim', 'client-ref-geheim', 'Privater Titel', 'THB', 'a_bid', 'aff_data1']) assert.equal(section.includes(value), false, value)
    assert.equal(rentalCarProviderAus(), null)
  })

  test('verborgener Mietwagenbereich rendert keine Suchkomponente', () => {
    const html = renderToStaticMarkup(createElement(MietwagenBereich, { reise: beispielreise(), sichtbar: false }))
    assert.match(html, /Noch kein Mietwagen in deiner Reise/)
    assert.doesNotMatch(html, /data-discovercars-suche|data-discovercars-native|discovercars\.com|<iframe/)
  })
})
