import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { alsNutzlast, planpunktAus, type PunktZeile } from '@/lib/trips/abbildung'
import { kostenbild } from '@/lib/trips/kostenbild'
import { rappen } from '@/lib/trips/planpunkt-preis'
import { gastreiseLadenNach, gastreiseSpeichern, gastFlugPreisSetzen, gastPlanpunktBearbeiten } from '@/lib/trips/gastspeicher'
import { accountFlugPreisSchreiben, accountPlanSchreiben } from '@/lib/trips/trip-plan-integrated/account-write'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { kommerziellErhalten } from '@/lib/reiseaenderung/geschuetzt'
import { vorbereiteterPreiszeitpunktvertrag } from '@/lib/trips/preiszeitpunkt-herkunft'
import {
  WEITERE_NUTZERPREISE_GESPERRT,
  weitereNutzerpreisLesen,
  weitereNutzerpreisUebernahmePruefen,
  vorbereiteterWeitereNutzerpreiseVertrag,
} from '@/lib/trips/weitere-nutzerpreise'

const VERTRAG: typeof vorbereiteterWeitereNutzerpreiseVertrag = vorbereiteterWeitereNutzerpreiseVertrag
const ZEIT: typeof vorbereiteterPreiszeitpunktvertrag = vorbereiteterPreiszeitpunktvertrag

function speicher() {
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const ablage = new Map<string, string>()
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => ablage.get(key) ?? null,
        setItem: (key: string, value: string) => ablage.set(key, value),
        removeItem: (key: string) => ablage.delete(key),
      },
    },
  })
  return () => {
    if (vorher) Object.defineProperty(globalThis, 'window', vorher)
    else delete (globalThis as { window?: unknown }).window
  }
}

function aktivitaetsreise() {
  const reise = aufenthaltFixture()
  reise.days[2]!.items = [n12Punkt({
    id: 'act-1', kind: 'activity', title: 'TEST Markt', dayId: 'day-3', stageId: 'stage-b',
    startsOn: '2026-12-11',
  })]
  return reise
}

function aktivitaetEdit(item: ReturnType<typeof n12Punkt>, extra: Record<string, unknown> = {}) {
  return {
    art: 'inhalt' as const,
    dayId: item.dayId,
    inhalt: {
      kind: 'activity' as const,
      title: item.title,
      note: item.note,
      startsOn: item.startsOn,
      startsAt: item.startsAt,
      endsOn: item.endsOn,
      endsAt: item.endsAt,
      ...extra,
    },
  }
}

test('M01 Manueller Flugpreis mit gültigem Betrag und Währung', () => {
  const zurueck = speicher()
  try {
    const reise = aufenthaltFlugFixture()
    reise.days[0]!.items[0] = { ...reise.days[0]!.items[0]!, priceAmount: null, priceCurrency: null }
    gastreiseSpeichern(reise)
    const gespeichert = gastFlugPreisSetzen(gastreiseLadenNach(reise.id)!, 'roundtrip', { priceAmount: 640, priceCurrency: 'CHF' }, VERTRAG)
    const punkt = gespeichert.days[0]!.items[0]!
    assert.equal(punkt.priceAmount, 640)
    assert.equal(punkt.priceCurrency, 'CHF')
    assert.equal(punkt.id, 'roundtrip')
  } finally { zurueck() }
})

test('M02 Manueller Aktivitätspreis mit gültigem Betrag und Währung', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    gastreiseSpeichern(reise)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 45.5, priceCurrency: 'EUR' },
    }), undefined, undefined, undefined, undefined, undefined, VERTRAG)
    const punkt = gespeichert.days[2]!.items[0]!
    assert.equal(punkt.priceAmount, 45.5)
    assert.equal(punkt.priceCurrency, 'EUR')
    assert.equal(punkt.id, 'act-1')
  } finally { zurueck() }
})

test('M03 Fehlender Preis bleibt unbekannt', () => {
  const bild = kostenbild(aktivitaetsreise())
  assert.equal(bild.ohnePreis.some((posten) => posten.id === 'act-1'), true)
  assert.equal(bild.posten.some((posten) => posten.id === 'act-1'), false)
})

test('M04 Nullbetrag unterscheidbar von fehlendem Betrag', () => {
  const fehlt = weitereNutzerpreisLesen({ priceAmount: null, priceCurrency: null })
  const frei = weitereNutzerpreisLesen({ priceAmount: 0, priceCurrency: 'CHF' })
  assert.equal(fehlt.priceAmount, null)
  assert.equal(frei.priceAmount, 0)
  const reise = aktivitaetsreise()
  reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 0, priceCurrency: 'CHF' }
  const bild = kostenbild(reise)
  assert.equal(bild.posten.find((posten) => posten.id === 'act-1')?.betrag, 0)
  assert.equal(bild.ohnePreis.some((posten) => posten.id === 'act-1'), false)
})

test('M05 Negative und ungültige Beträge', () => {
  assert.throws(() => weitereNutzerpreisLesen({ priceAmount: -1, priceCurrency: 'CHF' }))
  assert.throws(() => weitereNutzerpreisLesen({ priceAmount: Number.NaN, priceCurrency: 'CHF' }))
  assert.throws(() => weitereNutzerpreisLesen({ priceAmount: Number.POSITIVE_INFINITY, priceCurrency: 'CHF' }))
})

test('M06 Dezimal- und Rundungsvertrag', () => {
  assert.equal(weitereNutzerpreisLesen({ priceAmount: 10.25, priceCurrency: 'CHF' }).priceAmount, 10.25)
  assert.throws(() => weitereNutzerpreisLesen({ priceAmount: 10.256, priceCurrency: 'CHF' }))
  assert.equal(rappen(10.25), 1025)
})

test('M07 Ungültige oder fehlende Währung', () => {
  assert.throws(() => weitereNutzerpreisLesen({ priceAmount: 10, priceCurrency: null }))
  assert.throws(() => weitereNutzerpreisLesen({ priceAmount: 10, priceCurrency: 'chf' }))
  assert.throws(() => weitereNutzerpreisLesen({ priceAmount: null, priceCurrency: 'CHF' }))
})

test('M08 Flugpreis wird nicht je Segment multipliziert', () => {
  const reise = aufenthaltFlugFixture()
  const bild = kostenbild(reise)
  const posten = bild.posten.filter((eintrag) => eintrag.id === 'roundtrip')
  assert.equal(posten.length, 1)
  assert.equal(posten[0]?.betrag, 600)
  assert.equal(reise.days[0]!.items[0]!.routeItinerary?.legs.flatMap((leg) => leg.segments).length, 4)
})

test('M09 Aktivitätspreis wird nicht je Reisenden multipliziert', () => {
  const reise = aktivitaetsreise()
  reise.travellers = 4
  reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 80, priceCurrency: 'CHF' }
  assert.equal(kostenbild(reise).posten.find((posten) => posten.id === 'act-1')?.betrag, 80)
})

test('M10 Bestehender Unterkunftspreisvertrag unverändert', () => {
  const stay = aufenthaltFixture().days[1]!.items[0]!
  assert.equal(stay.kind, 'stay')
  assert.equal(stay.priceAmount, 300)
  assert.equal('userStayPrice' in stay, false)
  assert.doesNotMatch(readFileSync('lib/trips/unterkunft-nutzerpreis.ts', 'utf8'), /weitere-nutzerpreise/)
})

test('M11 Verbindungspreise unverändert', () => {
  const ferry = aufenthaltFixture().days[0]!.items[0]!
  assert.equal(ferry.priceAmount, 75)
  assert.equal(ferry.priceCurrency, 'EUR')
})

test('M12 Mietwagenpreise unverändert', () => {
  const reise = aufenthaltFixture()
  reise.days[3]!.items = [n12Punkt({
    id: 'car-1', kind: 'rental_car', title: 'TEST Mietwagen', dayId: 'day-4', stageId: 'stage-b',
    priceAmount: 120, priceCurrency: 'EUR',
  })]
  assert.equal(kostenbild(reise).posten.find((posten) => posten.id === 'car-1')?.betrag, 120)
})

test('M13 Anbieterpreis nicht überschreibbar', () => {
  const reise = aufenthaltFlugFixture()
  reise.days[0]!.items[0] = { ...reise.days[0]!.items[0]!, provider: 'fixture', externalRef: 'flt-1', priceAmount: 600, priceCurrency: 'CHF' }
  assert.throws(() => punktAendern(reise, reise.days[0]!.items[0]!, {
    art: 'inhalt', dayId: 'day-1', inhalt: { kind: 'activity', title: 'x', note: null, startsOn: null, startsAt: null, endsOn: null, endsAt: null },
  }, undefined, undefined, undefined, undefined, VERTRAG))
  const zurueck = speicher()
  try {
    gastreiseSpeichern(reise)
    assert.throws(() => gastFlugPreisSetzen(gastreiseLadenNach(reise.id)!, 'roundtrip', { priceAmount: 1, priceCurrency: 'CHF' }, VERTRAG), /sicher gespeichert/)
  } finally { zurueck() }
})

test('M14 Keine Anbieterherkunft durch Nutzereingabe', () => {
  const zurueck = speicher()
  try {
    const reise = aufenthaltFlugFixture()
    reise.days[0]!.items[0] = { ...reise.days[0]!.items[0]!, priceAmount: null, priceCurrency: null }
    gastreiseSpeichern(reise)
    assert.throws(() => gastFlugPreisSetzen(
      gastreiseLadenNach(reise.id)!,
      'roundtrip',
      { priceAmount: 10, priceCurrency: 'CHF' },
      VERTRAG,
      ZEIT,
      { priceOrigin: 'persisted_snapshot' },
    ))
  } finally { zurueck() }
})

test('M15 Buchungsstatus und Referenzen unverändert', () => {
  const zurueck = speicher()
  try {
    const reise = aufenthaltFlugFixture()
    const original = reise.days[0]!.items[0]!
    reise.days[0]!.items[0] = { ...original, priceAmount: null, priceCurrency: null }
    gastreiseSpeichern(reise)
    const gespeichert = gastFlugPreisSetzen(gastreiseLadenNach(reise.id)!, 'roundtrip', { priceAmount: 12, priceCurrency: 'CHF' }, VERTRAG)
    const punkt = gespeichert.days[0]!.items[0]!
    assert.equal(punkt.bookingStatus, original.bookingStatus)
    assert.equal(punkt.provider, null)
    assert.equal(punkt.externalRef, null)
    assert.equal(punkt.bookingUrl, null)
    assert.deepEqual(punkt.routeItinerary, original.routeItinerary)
  } finally { zurueck() }
})

test('M16 Gast-Save und Reload', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    gastreiseSpeichern(reise)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 22, priceCurrency: 'CHF' },
    }), undefined, undefined, undefined, undefined, undefined, VERTRAG)
    const reload = gastreiseLadenNach(reise.id)!
    assert.equal(reload.days[2]!.items[0]!.priceAmount, 22)
    assert.equal(reload.days[2]!.items[0]!.priceCurrency, 'CHF')
  } finally { zurueck() }
})

test('M17 Isolierter Konto-Save und kanonischer Readback', async () => {
  const trip = '00000000-0000-4000-8000-000000000001'
  const day = '00000000-0000-4000-8000-000000000002'
  const item = '00000000-0000-4000-8000-000000000003'
  const version = '2026-12-05T12:00:00Z'
  const original: PunktZeile = {
    id: item, updated_at: version, day_id: day, stage_id: 'stage-a', kind: 'activity', title: 'TEST Markt', note: null,
    position: 1, starts_on: '2026-12-11', starts_at: null, ends_on: null, ends_at: null,
    price_amount: null, price_currency: null, provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
    created_at: version,
  }
  Object.assign(original, { trip_id: trip, user_id: 'test-owner' })
  const eingabe = { tripId: trip, itemId: item, expectedVersion: version, aenderung: { art: 'inhalt', dayId: day, inhalt: {
    kind: 'activity', title: original.title, note: null, startsOn: original.starts_on, startsAt: null, endsOn: null, endsAt: null,
    nutzerpreis: { priceAmount: 33, priceCurrency: 'EUR' },
  } } }
  const calls: { action: string; values?: unknown }[] = []
  const queue: unknown[] = [original, { id: day }, { ...original, price_amount: 33, price_currency: 'EUR', updated_at: '2026-12-05T12:00:01Z', trip_id: trip, user_id: 'test-owner' }]
  const db = { from() {
    const call = { action: 'select' as string, values: undefined as unknown }
    calls.push(call)
    const builder = {
      select() { return builder }, update(values: unknown) { call.action = 'update'; call.values = values; return builder },
      insert() { return builder }, eq() { return builder }, is() { return builder }, order() { return builder }, limit() { return builder },
      maybeSingle: async () => ({ data: queue.shift(), error: null }),
    }
    return builder
  } } as unknown as SupabaseClient<Database>
  const result = await accountPlanSchreiben(db, 'test-owner', 'bearbeiten', eingabe, undefined, undefined, undefined, undefined, VERTRAG)
  assert.equal(result.priceAmount, 33)
  assert.equal(result.priceCurrency, 'EUR')
  const write = calls.find((call) => call.action === 'update')!.values as Record<string, unknown>
  assert.equal(write.price_amount, 33)
  assert.equal(write.price_currency, 'EUR')
  const gelesen = planpunktAus({ ...original, price_amount: 33, price_currency: 'EUR' })
  assert.equal(gelesen.priceAmount, 33)
})

test('M18 Verlustfreie zukünftige Gastübernahme bleibt gesperrt', () => {
  const reise = aktivitaetsreise()
  reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 18, priceCurrency: 'CHF' }
  assert.throws(() => weitereNutzerpreisUebernahmePruefen(reise), /sicher gespeichert/)
  const nutzlast = alsNutzlast(reise)
  assert.equal(nutzlast.days[2]!.items[0]!.price_amount, null)
})

test('M19 Bearbeitung derselben Original-ID', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    gastreiseSpeichern(reise)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 9, priceCurrency: 'CHF' },
    }), undefined, undefined, undefined, undefined, undefined, VERTRAG)
    assert.equal(gespeichert.days[2]!.items[0]!.id, original.id)
    assert.equal(gespeichert.days[2]!.items[0]!.dayId, original.dayId)
  } finally { zurueck() }
})

test('M20 Preis löschen ohne verwaisten Nachweis', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 9, priceCurrency: 'CHF', priceOrigin: 'manual', priceAsOf: '2026-12-23' } as typeof reise.days[2]['items'][0]
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: null, priceCurrency: null },
    }), undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const punkt = gespeichert.days[2]!.items[0]! as { priceAmount: number | null; priceOrigin?: string | null; priceAsOf?: string | null }
    assert.equal(punkt.priceAmount, null)
    assert.equal(punkt.priceOrigin ?? null, null)
    assert.equal(punkt.priceAsOf ?? null, null)
  } finally { zurueck() }
})

test('M21 Betragsänderung mit korrekter Nachweisbindung', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 9, priceCurrency: 'CHF', priceOrigin: 'manual', priceAsOf: '2026-12-20' } as typeof reise.days[2]['items'][0]
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 11, priceCurrency: 'CHF' },
    }), undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const punkt = gespeichert.days[2]!.items[0]! as { priceAmount: number | null; priceOrigin?: string | null; priceAsOf?: string | null }
    assert.equal(punkt.priceAmount, 11)
    assert.equal(punkt.priceOrigin ?? null, null)
    assert.equal(punkt.priceAsOf ?? null, null)
  } finally { zurueck() }
})

test('M22 Währungsänderung mit korrekter Nachweisbindung', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 9, priceCurrency: 'CHF', priceOrigin: 'user_intake' } as typeof reise.days[2]['items'][0]
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 9, priceCurrency: 'EUR' },
      priceOrigin: 'manual',
    }), undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const punkt = gespeichert.days[2]!.items[0]! as { priceCurrency: string | null; priceOrigin?: string | null }
    assert.equal(punkt.priceCurrency, 'EUR')
    assert.equal(punkt.priceOrigin, 'manual')
  } finally { zurueck() }
})

test('M23 Partielle Herkunfts- und Zeitangaben gemäss #1364', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    gastreiseSpeichern(reise)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 14, priceCurrency: 'CHF' },
      priceOrigin: 'user_intake',
    }), undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const punkt = gespeichert.days[2]!.items[0]! as { priceOrigin?: string | null; priceAsOf?: string | null }
    assert.equal(punkt.priceOrigin, 'user_intake')
    assert.equal(punkt.priceAsOf ?? null, null)
  } finally { zurueck() }
})

test('M24 Unveränderter Preis erhält seinen Nachweis', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 14, priceCurrency: 'CHF', priceOrigin: 'manual', priceAsOf: '2026-12-23' } as typeof reise.days[2]['items'][0]
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      title: 'TEST Markt neu',
      nutzerpreis: { priceAmount: 14, priceCurrency: 'CHF' },
    }), undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const punkt = gespeichert.days[2]!.items[0]! as { title: string; priceOrigin?: string | null; priceAsOf?: string | null }
    assert.equal(punkt.title, 'TEST Markt neu')
    assert.equal(punkt.priceOrigin, 'manual')
    assert.equal(punkt.priceAsOf, '2026-12-23')
  } finally { zurueck() }
})

test('M25 Fehlende Felder und explizite Leerwerte', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 14, priceCurrency: 'CHF' }
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, undefined, VERTRAG)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const unveraendert = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      title: 'TEST Markt bleibt',
    }), undefined, undefined, undefined, undefined, undefined, VERTRAG)
    assert.equal(unveraendert.days[2]!.items[0]!.priceAmount, 14)
    const original2 = unveraendert.days[2]!.items[0]!
    const geloescht = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original2, aktivitaetEdit(original2, {
      nutzerpreis: { priceAmount: null, priceCurrency: null },
    }), undefined, undefined, undefined, undefined, undefined, VERTRAG)
    assert.equal(geloescht.days[2]!.items[0]!.priceAmount, null)
  } finally { zurueck() }
})

test('M26 Keine inkompatiblen Schreibversuche ohne Vertrag', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    gastreiseSpeichern(reise)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    assert.throws(() => gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 5, priceCurrency: 'CHF' },
    })), /sicher gespeichert/)
    assert.equal(gastreiseLadenNach(reise.id)!.days[2]!.items[0]!.priceAmount, null)
  } finally { zurueck() }
})

test('M27 Keine Doppelzählung in True Trip Cost', () => {
  const reise = aufenthaltFlugFixture()
  reise.days[2]!.items = [n12Punkt({ id: 'act-1', kind: 'activity', title: 'TEST Markt', dayId: 'day-3', priceAmount: 40, priceCurrency: 'CHF' })]
  const bild = kostenbild(reise)
  assert.equal(bild.posten.filter((posten) => posten.id === 'roundtrip').length, 1)
  assert.equal(bild.posten.filter((posten) => posten.id === 'act-1').length, 1)
  assert.equal(bild.summen.find((summe) => summe.waehrung === 'CHF')?.gesamt, 640)
})

test('M28 Währungen getrennt', () => {
  const reise = aktivitaetsreise()
  reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 40, priceCurrency: 'USD' }
  const bild = kostenbild(reise)
  assert.equal(bild.summen.some((summe) => summe.waehrung === 'USD'), true)
  assert.equal(bild.summen.some((summe) => summe.waehrung === 'EUR'), true)
})

test('M29 Bestehender Budgetvergleich unverändert', () => {
  const reise = aufenthaltFixture()
  reise.budgetAmount = 800
  reise.currency = 'CHF'
  const vorher = kostenbild(aufenthaltFixture())
  const nachher = kostenbild(reise)
  assert.equal(vorher.budget, null)
  assert.equal(nachher.budget?.vergleich, null)
})

test('M30 Reiseänderung und What-if schützen Originalpreise', () => {
  const original = aufenthaltFlugFixture()
  const veraendert = aufenthaltFlugFixture()
  veraendert.days[0]!.items[0] = { ...veraendert.days[0]!.items[0]!, priceAmount: 1, priceCurrency: 'EUR' }
  const erhalten = kommerziellErhalten(original, veraendert)
  assert.equal(erhalten.days[0]!.items[0]!.priceAmount, 600)
  assert.equal(erhalten.days[0]!.items[0]!.priceCurrency, 'CHF')
})

test('M31 Rücknahme, Retry und Revisionskonflikt', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    gastreiseSpeichern(reise)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const erste = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 7, priceCurrency: 'CHF' },
    }), undefined, undefined, undefined, undefined, undefined, VERTRAG)
    assert.throws(() => gastPlanpunktBearbeiten(reise, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 8, priceCurrency: 'CHF' },
    }), undefined, undefined, undefined, undefined, undefined, VERTRAG))
    const retry = gastPlanpunktBearbeiten(erste, erste.days[2]!.items[0]!, aktivitaetEdit(erste.days[2]!.items[0]!, {
      nutzerpreis: { priceAmount: 7, priceCurrency: 'CHF' },
    }), undefined, undefined, undefined, undefined, undefined, VERTRAG)
    assert.equal(retry.days[2]!.items[0]!.priceAmount, 7)
  } finally { zurueck() }
})

test('M32 Ältere Clients und Bestandsschutz', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 7, priceCurrency: 'CHF' }
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, undefined, VERTRAG)
    const ohnePreis = aktivitaetsreise()
    ohnePreis.id = reise.id
    ohnePreis.revision = gastreiseLadenNach(reise.id)!.revision
    assert.throws(() => gastreiseSpeichern(ohnePreis), /sicher gespeichert/)
    assert.equal(gastreiseLadenNach(reise.id)!.days[2]!.items[0]!.priceAmount, 7)
  } finally { zurueck() }
})

test('M33 Native SQL-/TypeScript-Vertragsparität', () => {
  const sql = readFileSync('scripts/db/weitere-nutzerpreise-1/flight-activity-user-price.CANDIDATE.sql', 'utf8')
  assert.match(sql, /REVIEW CANDIDATE ONLY. NOT INSTALLED/)
  assert.match(sql, /new.kind = 'flight'/)
  assert.match(sql, /new.kind = 'activity'/)
  assert.match(sql, /new.kind in \('stay', 'note'\)/)
  assert.match(sql, /booking_status is not distinct from 'booked'/)
  assert.doesNotMatch(sql, /create or replace function public.reise_anlegen/)
  assert.equal(weitereNutzerpreisLesen({ priceAmount: 0, priceCurrency: 'CHF' }).priceAmount, 0)
})

test('M34 Kompatibilität mit allen vorbereiteten Speicherverträgen', () => {
  for (const datei of [
    'scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql',
    'scripts/db/endpunkt-zeitzonen-1/endpoint-timezones.CANDIDATE.sql',
    'scripts/db/flugnummer-segment-1/flight-number.CANDIDATE.sql',
    'scripts/db/preiszeitpunkt-herkunft-1/price-origin-time.CANDIDATE.sql',
  ]) {
    assert.doesNotMatch(readFileSync(datei, 'utf8'), /trip_items_flug_handelsfelder_schuetzen/)
  }
})

test('M35 Keine automatische Aktivierung durch Build', () => {
  assert.doesNotMatch(readFileSync('components/trips/GastArbeitsbereich.tsx', 'utf8'), /vorbereiteterWeitereNutzerpreiseVertrag|weitereNutzerpreiseVertrag/)
  assert.doesNotMatch(readFileSync('components/trips/KontoArbeitsbereich.tsx', 'utf8'), /vorbereiteterWeitereNutzerpreiseVertrag|weitereNutzerpreiseVertrag/)
  assert.doesNotMatch(readFileSync('lib/trips/aktionen.ts', 'utf8'), /vorbereiteterWeitereNutzerpreiseVertrag/)
  assert.doesNotMatch(readFileSync('components/trips/TripWorkspace.tsx', 'utf8'), /weitereNutzerpreiseVertrag/)
})

test('bestehende kommerzielle Aktivitätspreise bleiben ohne neuen Vertrag schreibbar', () => {
  const zurueck = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = {
      ...reise.days[2]!.items[0]!,
      priceAmount: 18,
      priceCurrency: 'EUR',
      provider: 'getyourguide',
      externalRef: 'gyg-1',
      bookingUrl: 'https://example.com/dom',
    }
    const gespeichert = gastreiseSpeichern(reise)
    assert.equal(gespeichert.days[2]!.items[0]!.priceAmount, 18)
    assert.equal(gespeichert.days[2]!.items[0]!.provider, 'getyourguide')
  } finally { zurueck() }
})

test('M36 Keine Providerrequests oder neuen Kosten', () => {
  const quelle = readFileSync('lib/trips/weitere-nutzerpreise.ts', 'utf8')
  assert.doesNotMatch(quelle, /fetch\(|openai|duffel|stripe/i)
  assert.equal(WEITERE_NUTZERPREISE_GESPERRT.includes('sicher gespeichert'), true)
})

test('M17b Isolierter Konto-Flugpreis und Readback', async () => {
  const trip = '00000000-0000-4000-8000-000000000011'
  const item = '00000000-0000-4000-8000-000000000013'
  const version = '2026-12-05T12:00:00Z'
  const original: PunktZeile = {
    id: item, updated_at: version, day_id: '00000000-0000-4000-8000-000000000012', stage_id: 'stage-a', kind: 'flight',
    title: 'TEST Flug', note: null, position: 1, starts_on: '2026-12-09', starts_at: '18:00:00', ends_on: '2026-12-14', ends_at: '07:00:00',
    price_amount: null, price_currency: null, provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
    created_at: version,
  }
  Object.assign(original, { trip_id: trip, user_id: 'test-owner' })
  const calls: { action: string; values?: unknown }[] = []
  const queue: unknown[] = [original, { ...original, price_amount: 640, price_currency: 'CHF', updated_at: '2026-12-05T12:00:01Z', trip_id: trip, user_id: 'test-owner' }]
  const db = { from() {
    const call = { action: 'select' as string, values: undefined as unknown }
    calls.push(call)
    const builder = {
      select() { return builder }, update(values: unknown) { call.action = 'update'; call.values = values; return builder },
      insert() { return builder }, eq() { return builder }, is() { return builder }, order() { return builder }, limit() { return builder },
      maybeSingle: async () => ({ data: queue.shift(), error: null }),
    }
    return builder
  } } as unknown as SupabaseClient<Database>
  const result = await accountFlugPreisSchreiben(db, 'test-owner', {
    tripId: trip, itemId: item, expectedVersion: version, priceAmount: 640, priceCurrency: 'CHF',
  }, VERTRAG)
  assert.equal(result.priceAmount, 640)
  assert.equal(calls.filter((call) => call.action === 'update').length, 1)
})
