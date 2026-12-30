import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import MobilitaetBereich from '@/components/trips/MobilitaetBereich'
import TwelveGoAffiliateLinks from '@/components/trips/TwelveGoAffiliateLinks'
import { leereMobilitaet } from '@/lib/trips/mobilitaet-felder'
import { unbestaetigteBuchung } from '@/lib/trips/buchung'
import type { Trip, TripItem, TripStage } from '@/types/trips'

const JETZT = '2026-10-27T18:00:00.000Z'

function etappe(teil: Partial<TripStage> & Pick<TripStage, 'id' | 'name' | 'position'>): TripStage {
  return {
    countryCode: 'TH',
    arrivalDate: null,
    departureDate: null,
    latitude: null,
    longitude: null,
    placeId: null,
    ...teil,
  }
}

function reise(teil: Partial<Trip> = {}): Trip {
  return {
    id: 'trip-flaeche',
    clientRef: 'ref-bleibt-lokal',
    title: 'Flaeche',
    origin: 'Zürich',
    originPlaceId: 'geonames:2657896',
    startDate: '2026-11-01',
    endDate: '2026-11-20',
    travellers: 2,
    currency: 'CHF',
    budgetAmount: null,
    status: 'draft',
    pace: 'calm',
    interests: [],
    travelWish: null,
    revision: 1,
    lastMutationId: null,
    stages: [
      etappe({ id: 'bkk', name: 'Bangkok', position: 1, placeId: 'geonames:1609350' }),
      etappe({ id: 'koh', name: 'Koh Chang', position: 2 }),
      etappe({ id: 'hkt', name: 'Phuket', position: 3 }),
    ],
    days: [],
    ohneTag: [],
    createdAt: JETZT,
    updatedAt: JETZT,
    ...teil,
  }
}

function anker(html: string): string[] {
  return [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((treffer) => treffer[0])
}

describe('12Go-Fläche', () => {
  test('Strecken ohne geprüfte Zuordnung teilen sich einen Link; kein Drittinhalt, kein Deep Link', () => {
    const html = renderToStaticMarkup(createElement(TwelveGoAffiliateLinks, { reise: reise() }))
    assert.equal(html.includes('data-twelve-go-affiliate="1"'), true)
    assert.match(html, /öffnet sich in einem neuen Tab/)
    assert.match(html, /auch die Buchung läuft dort/)
    assert.match(html, /Preise und Plätze kommen von 12Go\. Bei einer Buchung kann Jetnity eine Provision erhalten\./)
    const links = anker(html)
    assert.equal(links.length, 1)
    assert.doesNotMatch(html, /17323861|sub_id|jetnity-mobility-route|preconnect|prefetch/)
    assert.equal(links.every((link) => link.includes('target="_blank"')), true)
    assert.equal(links.every((link) => link.includes('rel="noopener noreferrer sponsored"')), true)
    assert.equal(links.every((link) => link.includes('min-h-11')), true)
    assert.equal(links.every((link) => link.includes('data-twelve-go-art="generic"')), true)
    assert.equal(links.every((link) => link.includes('href="https://12go.asia/"')), true)
    assert.equal(links.every((link) => link.includes('Bei 12Go suchen')), true)
    assert.match(html, /Strecke, Datum und Reisende gibst du dort ein/)
    assert.equal(html.includes('data-twelve-go-kante="bkk:koh"'), true)
    assert.equal(html.includes('data-twelve-go-kante="koh:hkt"'), true)
    assert.equal(html.includes('data-twelve-go-kante="bkk:hkt"'), false)
    assert.equal(html.includes('<iframe'), false)
    assert.equal(html.includes('<script'), false)
    assert.equal(html.includes('<img'), false)
    assert.equal(html.includes('src='), false)
    assert.doesNotMatch(html, /\/de\/travel\/|date=|CHF|ref-bleibt/)
    assert.equal(html.includes('Zürich'), false)
  })

  test('ohne zweite Etappe gibt es keinen Ausgang', () => {
    const html = renderToStaticMarkup(
      createElement(TwelveGoAffiliateLinks, {
        reise: reise({ stages: [etappe({ id: 'bkk', name: 'Bangkok', position: 1 })] }),
      }),
    )
    assert.equal(html, '', 'keine leere Fläche')
  })

  test('geplantes Transferdatum steht in der Fläche und nicht in der Adresse', () => {
    const transfer: TripItem = {
      id: 'transfer-1',
      dayId: null,
      stageId: null,
      kind: 'transfer',
      title: 'Fähre',
      note: null,
      position: 1,
      startsOn: '2026-11-15',
      startsAt: null,
      endsOn: '2026-11-16',
      endsAt: null,
      priceAmount: null,
      priceCurrency: 'CHF',
      provider: null,
      externalRef: null,
      bookingUrl: null,
      ...unbestaetigteBuchung(),
      ...leereMobilitaet(),
      originPlaceId: 'geonames:1609350',
      destinationPlaceId: 'geonames:9002',
      originName: 'Bangkok',
      destinationName: 'Koh Chang',
    }
    const html = renderToStaticMarkup(
      createElement(TwelveGoAffiliateLinks, {
        reise: reise({
          stages: [
            etappe({ id: 'bkk', name: 'Bangkok', position: 1, placeId: 'geonames:1609350', arrivalDate: '2026-11-01' }),
            etappe({ id: 'koh', name: 'Koh Chang', position: 2, placeId: 'geonames:9002', arrivalDate: '2026-11-16' }),
          ],
          ohneTag: [transfer],
        }),
      }),
    )
    assert.equal(html.includes('data-geplant="2026-11-15"'), true)
    assert.match(html, /Bangkok → Koh Chang · geplant am 15\. Nov/)
    assert.doesNotMatch(html, /date=|2026-11-15\?|currency=CHF|pax=/)
  })

  test('wiederholtes Ortspaar zeigt kein Datum und keine date-Abfrage', () => {
    const transfer = (id: string, startsOn: string): TripItem => ({
      id,
      dayId: null,
      stageId: id === 'alt' ? 'a1' : null,
      kind: 'transfer',
      title: 'Fähre',
      note: null,
      position: 1,
      startsOn,
      startsAt: null,
      endsOn: null,
      endsAt: null,
      priceAmount: null,
      priceCurrency: null,
      provider: null,
      externalRef: null,
      bookingUrl: null,
      ...unbestaetigteBuchung(),
      ...leereMobilitaet(),
      originPlaceId: 'geonames:9001',
      destinationPlaceId: 'geonames:9002',
      originName: 'Bangkok',
      destinationName: 'Koh Chang',
    })
    const schleife = [
      etappe({ id: 'a1', name: 'Bangkok', position: 1, placeId: 'geonames:9001', arrivalDate: '2026-11-01' }),
      etappe({ id: 'b1', name: 'Koh Chang', position: 2, placeId: 'geonames:9002', arrivalDate: '2026-11-16' }),
      etappe({ id: 'a2', name: 'Bangkok', position: 3, placeId: 'geonames:9001', arrivalDate: '2026-11-20' }),
      etappe({ id: 'b2', name: 'Koh Chang', position: 4, placeId: 'geonames:9002', arrivalDate: '2026-11-24' }),
    ]
    const html = renderToStaticMarkup(
      createElement(TwelveGoAffiliateLinks, {
        reise: reise({ stages: schleife, ohneTag: [transfer('alt', '2026-11-15')] }),
      }),
    )
    assert.equal(html.includes('data-geplant="2026-11-15"'), false)
    assert.equal(html.includes('geplant am'), false)
    assert.equal(html.match(/data-geplant=""/g)?.length, 3)
    assert.doesNotMatch(html, /date=|2026-11-15/)
    assert.equal(html.includes('data-twelve-go-kante="a1:b1"'), true)
    assert.equal(html.includes('data-twelve-go-kante="a2:b2"'), true)

    const zwei = renderToStaticMarkup(
      createElement(TwelveGoAffiliateLinks, {
        reise: reise({
          stages: schleife,
          ohneTag: [transfer('t1', '2026-11-15'), transfer('t2', '2026-11-20')],
        }),
      }),
    )
    assert.equal(zwei.includes('geplant am'), false)
    assert.doesNotMatch(zwei, /date=|2026-11-15|2026-11-20/)

    const gedreht = renderToStaticMarkup(
      createElement(TwelveGoAffiliateLinks, {
        reise: reise({
          stages: [
            etappe({ id: 'b1', name: 'Koh Chang', position: 1, placeId: 'geonames:9002' }),
            etappe({ id: 'a1', name: 'Bangkok', position: 2, placeId: 'geonames:9001' }),
          ],
          ohneTag: [transfer('alt', '2026-11-15')],
        }),
      }),
    )
    assert.equal(gedreht.includes('data-twelve-go-kante="b1:a1"'), true)
    assert.equal(gedreht.includes('data-geplant="2026-11-15"'), false)
    assert.doesNotMatch(gedreht, /date=|2026-11-15/)

    const veraltet = renderToStaticMarkup(
      createElement(TwelveGoAffiliateLinks, {
        reise: reise({
          stages: [
            etappe({ id: 'a1', name: 'Bangkok', position: 1, placeId: 'geonames:9001' }),
            etappe({ id: 'b1', name: 'Phuket', position: 2, placeId: 'geonames:9003' }),
          ],
          ohneTag: [transfer('alt', '2026-11-15')],
        }),
      }),
    )
    assert.equal(veraltet.includes('data-geplant=""'), true)
    assert.equal(veraltet.includes('geplant am'), false)
    assert.doesNotMatch(veraltet, /date=|2026-11-15/)
  })

  test('native Informationen mit neuem Schalter nur im sichtbaren Verbindungsbereich', (t) => {
    const key = 'NEXT_PUBLIC_TWELVE_GO_TIMETABLE_ENABLED'
    const oldKey = 'NEXT_PUBLIC_TWELVE_GO_TIMETABLE_PREVIEW'
    const before = process.env[key], beforeOld = process.env[oldKey]
    t.after(() => {
      if (before === undefined) delete process.env[key]; else process.env[key] = before
      if (beforeOld === undefined) delete process.env[oldKey]; else process.env[oldKey] = beforeOld
    })
    process.env[key] = 'true'
    delete process.env[oldKey]
    const visible = renderToStaticMarkup(createElement(MobilitaetBereich, { reise: reise(), sichtbar: true }))
    assert.doesNotMatch(visible, /17323861|sub_id|<iframe|<script|<img|preconnect|prefetch/)
    assert.equal(anker(visible).filter(link => link.includes('href="https://12go.asia/"')).length, 1)
    assert.match(visible, /data-twelve-go-timetable="1"/)
    const hidden = renderToStaticMarkup(createElement(MobilitaetBereich, { reise: reise(), sichtbar: false }))
    assert.doesNotMatch(hidden, /data-twelve-go-timetable="1"|data-twelve-go-affiliate="1"/)
    process.env[key] = 'false'
    const off = renderToStaticMarkup(createElement(MobilitaetBereich, { reise: reise(), sichtbar: true }))
    assert.match(off, /data-twelve-go-affiliate="1"/)
    assert.doesNotMatch(off, /data-twelve-go-timetable="1"/)
  })

  test('Verbindungen zeigen Bestand, dann 12Go, dann das eigene Eintragen, und keine Suche ohne Anbieter', () => {
    const html = renderToStaticMarkup(createElement(MobilitaetBereich, { reise: reise() }))
    const bestand = html.indexOf('data-organisieren-flaeche="bestand"')
    const affiliate = html.indexOf('data-twelve-go-affiliate="1"')
    const eintragen = html.indexOf('data-organisieren-flaeche="manuell"')
    assert.equal(bestand >= 0 && affiliate > bestand, true)
    assert.equal(eintragen === -1 || eintragen > affiliate, true)
    assert.equal(html.includes('data-organisieren-flaeche="suche"'), false)
    assert.equal(html.includes('Verbindungen prüfen'), false)
    assert.equal(html.includes('<iframe'), false)
    assert.equal(anker(html).filter(link => link.includes('href="https://12go.asia/"')).length, 1)
    assert.doesNotMatch(html, /17323861|sub_id|jetnity-mobility-route|preconnect|prefetch/)
  })
})
