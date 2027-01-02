import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { z } from 'zod'

import { duffelAngebotSchema } from '@/lib/flights/duffel/antwort'
import { offerSchema } from '@/lib/providers/discovercars/search/contract'
import { travellerEingabeSchema } from '@/lib/readiness/schema'
import { gastFlugRouteManuellSetzen } from '@/lib/trips/gastspeicher'
import { neuePlanpunktNutzlastSchema, reiseSchema } from '@/lib/trips/schema'
import type { Trip } from '@/types/trips'

const ZEIT = '2026-09-01T10:00:00.000Z'
const reise = (punkt: Record<string, unknown> = {}) => ({
  id: 'trip-1', title: 'Japan', pace: 'balanced', createdAt: ZEIT, updatedAt: ZEIT,
  ohneTag: [{ id: 'punkt-1', kind: 'activity', title: 'Museum', createdAt: ZEIT, updatedAt: ZEIT, ...punkt }],
})
const angebot = {
  offer_id: 'angebot-1', car: { name: 'Kleinwagen' }, price: { total: 100, currency: 'CHF' },
  supplier: { name: 'Vermieter' }, url: {},
}

describe('Eingabeverträge, die Zod 4 sonst still geändert hätte', () => {
  test('ein Mietwagen ohne Bild, Logo und Links bleibt ein Angebot', () => {
    const gelesen = offerSchema.parse(angebot)
    assert.equal(gelesen.car.image, null)
    assert.equal(gelesen.supplier?.name, 'Vermieter')
    assert.equal(gelesen.supplier?.logo, null)
    assert.deepEqual(gelesen.url, { web: null, rental_conditions: null })
  })

  test('eine Staatsbürgerschaft ohne Land wird nicht schon am Feld abgewiesen', () => {
    const meldungen = (citizenship: unknown) =>
      travellerEingabeSchema.safeParse({ clientRef: 'person-1', citizenships: [citizenship] }).error?.issues.map((i) => i.message) ?? []
    assert.deepEqual(meldungen({}), meldungen({ countryCode: null }))
    assert.ok(!meldungen({}).includes('Required'))
  })

  test('Standardwerte: fehlende Felder werden gefüllt, null bleibt null', () => {
    const { ohneTag: [punkt], ...rest } = reiseSchema.parse(reise())
    assert.deepEqual([rest.travellers, rest.currency, rest.status, rest.revision, rest.days], [1, 'CHF', 'draft', 1, []])
    assert.deepEqual([punkt!.bookingStatus, punkt!.bookingSource, punkt!.mobilityMode, punkt!.position], ['unconfirmed', null, null, 1])
    assert.equal(reiseSchema.parse(reise({ mobilityMode: null })).ohneTag[0]!.mobilityMode, null)
    assert.equal(reiseSchema.safeParse({ ...reise(), travellers: null }).success, false)
    assert.equal(reiseSchema.safeParse({ ...reise(), pace: undefined }).success, false)
  })

  test('ein Buchungslink wird geprüft, aber nicht umgeschrieben', () => {
    const link = 'https://example.com/buchung '
    assert.equal(reiseSchema.parse(reise({ bookingUrl: link })).ohneTag[0]!.bookingUrl, link)
    for (const falsch of [' https://example.com', 'http://example.com', 'javascript:alert(1)', 'kein link', '']) {
      assert.equal(reiseSchema.safeParse(reise({ bookingUrl: falsch })).success, false, falsch)
    }
  })

  test('Kennungen: dieselbe Form wie bisher, keine neue Versionspflicht', () => {
    const { tripId } = neuePlanpunktNutzlastSchema.shape
    for (const gut of ['11111111-1111-1111-1111-111111111111', '4F1C0A52-8C1B-4D1E-9F65-0C6B2F0E7A11']) {
      assert.equal(tripId.safeParse(gut).success, true, gut)
    }
    for (const falsch of ['', '1111', '11111111-1111-1111-1111-11111111111g', ' 11111111-1111-1111-1111-111111111111', null]) {
      assert.equal(tripId.safeParse(falsch).success, false, String(falsch))
    }
  })
})

describe('GHSA-mrhx-c7xc-m3w5: Mengengrenzen greifen vor den Elementen', () => {
  test('ein überlanges Array liefert eine Meldung und liest kein Element', () => {
    let gelesen = 0
    const schema = z.array(z.string().transform((wert) => { gelesen += 1; return wert })).max(3)
    const geprueft = schema.safeParse(Array.from({ length: 200_000 }, () => 1))
    assert.equal(geprueft.error?.issues.length, 1)
    assert.equal(geprueft.error?.issues[0]?.code, 'too_big')
    assert.equal(gelesen, 0)
  })

  test('eine Reise mit 100000 kaputten Planpunkten erzeugt keine Meldungsflut', () => {
    const geprueft = reiseSchema.safeParse({ ...reise(), ohneTag: Array.from({ length: 100_000 }, () => null) })
    assert.equal(geprueft.success, false)
    assert.ok(geprueft.error!.issues.length < 5)
  })

  test('Flugangebote: Reisende und Gepäck sind begrenzt, 100 Einträge bleiben gültig', () => {
    const angebotMit = (passengers: unknown) => ({
      id: 'angebot-1', total_amount: '100.00', total_currency: 'CHF',
      slices: [{ duration: 'PT2H', segments: [{
        origin: 'ZRH', destination: 'LHR', departing_at: '2026-11-01T05:10:00', arriving_at: '2026-11-01T06:05:00',
        marketing_carrier: { iata_code: 'BA' }, marketing_carrier_flight_number: '715', passengers,
      }] }],
    })
    const liste = (laenge: number, wert: unknown) => Array.from({ length: laenge }, () => wert)
    assert.equal(duffelAngebotSchema.safeParse(angebotMit(liste(100, { baggages: liste(100, { quantity: 1 }) }))).success, true)
    for (const zuViele of [liste(100_000, null), [{ baggages: liste(100_000, null) }]]) {
      assert.equal(duffelAngebotSchema.safeParse(angebotMit(zuViele)).error?.issues.length, 1)
    }
  })

  test('der Gastweg der manuellen Flugroute lehnt Übermengen vor der Reise ab', () => {
    const segmente = new Proxy(Array.from({ length: 50_000 }), {
      get(ziel, name, empfaenger) {
        assert.ok(typeof name === 'symbol' || !/^\d+$/.test(name), 'kein Segment darf gelesen werden')
        return Reflect.get(ziel, name, empfaenger)
      },
    })
    assert.throws(() => gastFlugRouteManuellSetzen({} as Trip, 'punkt-1', segmente), { message: 'Höchstens vier Flugsegmente sind möglich.' })
  })
})
