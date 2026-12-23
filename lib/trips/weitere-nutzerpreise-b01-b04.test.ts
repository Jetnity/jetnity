import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { alsNutzlast, type PunktZeile } from '@/lib/trips/abbildung'
import { gastreiseAblegen, gastreiseLadenNach, gastreiseSpeichern, gastFlugPreisSetzen, gastPlanpunktBearbeiten } from '@/lib/trips/gastspeicher'
import { accountFlugPreisSchreiben, accountPlanSchreiben } from '@/lib/trips/trip-plan-integrated/account-write'
import { vorbereiteterPreiszeitpunktvertrag, PREISZEITPUNKT_GESPERRT } from '@/lib/trips/preiszeitpunkt-herkunft'
import {
  WEITERE_NUTZERPREISE_GESPERRT,
  vorbereiteterWeitereNutzerpreiseVertrag,
} from '@/lib/trips/weitere-nutzerpreise'

const VERTRAG: typeof vorbereiteterWeitereNutzerpreiseVertrag = vorbereiteterWeitereNutzerpreiseVertrag
const ZEIT: typeof vorbereiteterPreiszeitpunktvertrag = vorbereiteterPreiszeitpunktvertrag

function speicher() {
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const ablage = new Map<string, string>()
  let writes = 0
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => ablage.get(key) ?? null,
        setItem: (key: string, value: string) => { writes += 1; ablage.set(key, value) },
        removeItem: (key: string) => ablage.delete(key),
      },
    },
  })
  return {
    writes: () => writes,
    restore: () => {
      if (vorher) Object.defineProperty(globalThis, 'window', vorher)
      else delete (globalThis as { window?: unknown }).window
    },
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

function kontoDb(queue: unknown[], calls: { action: string; values?: unknown }[]) {
  return { from() {
    const call = { action: 'select' as string, values: undefined as unknown }
    calls.push(call)
    const next = () => ({ data: queue.shift() ?? null, error: null })
    const builder = {
      select() { return builder }, update(values: unknown) { call.action = 'update'; call.values = values; return builder },
      insert(values: unknown) { call.action = 'insert'; call.values = values; return builder },
      eq() { return builder }, is() { return builder }, order() { return builder }, limit() { return builder },
      maybeSingle: async () => next(),
      then(resolve: (value: unknown) => unknown) { return Promise.resolve(next()).then(resolve) },
    }
    return builder
  } } as unknown as SupabaseClient<Database>
}

function aktivitaetAnlegen(trip: string, day: string, item: string, extra: Record<string, unknown> = {}) {
  return {
    tripId: trip, dayId: day, clientRef: item, kind: 'activity' as const, title: 'TEST Markt', note: null,
    startsOn: '2026-12-11', startsAt: null, endsOn: null, endsAt: null,
    nutzerpreis: { priceAmount: 18, priceCurrency: 'CHF' },
    ...extra,
  }
}

function aktivitaetZeile(trip: string, day: string, item: string, extra: Record<string, unknown> = {}) {
  return {
    id: item, updated_at: '2026-12-05T12:00:01Z', day_id: day, stage_id: 'stage-a', kind: 'activity',
    title: 'TEST Markt', note: null, position: 1, starts_on: '2026-12-11', starts_at: null, ends_on: null, ends_at: null,
    price_amount: 18, price_currency: 'CHF', provider: null, external_ref: null, booking_url: null,
    booking_status: 'unconfirmed', booking_source: null, booking_confirmed_at: null,
    created_at: '2026-12-05T12:00:01Z', trip_id: trip, user_id: 'test-owner',
    ...extra,
  } as PunktZeile
}

test('B01 neue Reise ohne Vorgänger mit manuellem Flugpreis bleibt gesperrt', () => {
  const stand = speicher()
  try {
    const reise = aufenthaltFlugFixture()
    assert.equal(reise.days[0]!.items[0]!.priceAmount, 600)
    assert.throws(() => gastreiseSpeichern(reise), new RegExp(WEITERE_NUTZERPREISE_GESPERRT))
    assert.equal(stand.writes(), 0)
    assert.equal(gastreiseLadenNach(reise.id), null)
  } finally { stand.restore() }
})

test('B01 neue Reise ohne Vorgänger mit manuellem Aktivitätspreis bleibt gesperrt', () => {
  const stand = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 18, priceCurrency: 'CHF' }
    assert.throws(() => gastreiseSpeichern(reise), new RegExp(WEITERE_NUTZERPREISE_GESPERRT))
    assert.equal(stand.writes(), 0)
  } finally { stand.restore() }
})

test('B01 fehlender Aktivierungsvertrag sperrt Ablage neuer Nutzerpreise', () => {
  const stand = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 21, priceCurrency: 'EUR' }
    assert.throws(() => gastreiseAblegen(reise), new RegExp(WEITERE_NUTZERPREISE_GESPERRT))
    assert.equal(stand.writes(), 0)
  } finally { stand.restore() }
})

test('B01 bestehender unveränderter Preis bleibt ohne Vertrag erhalten', () => {
  const stand = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 18, priceCurrency: 'CHF' }
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, undefined, VERTRAG)
    const geladen = gastreiseLadenNach(reise.id)!
    const erneut = gastreiseSpeichern({ ...geladen, title: 'Bestand bleibt' })
    assert.equal(erneut.days[2]!.items[0]!.priceAmount, 18)
    assert.equal(erneut.days[2]!.items[0]!.priceCurrency, 'CHF')
  } finally { stand.restore() }
})

test('B01 legitimer geschützter Anbieterbestand bleibt ohne Vertrag schreibbar', () => {
  const stand = speicher()
  try {
    const reise = aufenthaltFlugFixture()
    reise.days[0]!.items[0] = {
      ...reise.days[0]!.items[0]!,
      provider: 'fixture', externalRef: 'flt-1', bookingUrl: 'https://example.test/flug',
      priceAmount: 600, priceCurrency: 'CHF',
    }
    const gespeichert = gastreiseSpeichern(reise)
    assert.equal(gespeichert.days[0]!.items[0]!.priceAmount, 600)
    assert.equal(gespeichert.days[0]!.items[0]!.provider, 'fixture')
    assert.ok(stand.writes() > 0)
  } finally { stand.restore() }
})

test('B01 Übernahme streicht unbewiesene Flug- und Aktivitätspreise weiter', () => {
  const reise = aktivitaetsreise()
  reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 18, priceCurrency: 'CHF' }
  const nutzlast = alsNutzlast(reise)
  assert.equal(nutzlast.days[2]!.items[0]!.price_amount, null)
})

test('B02 ohne Preiszeitpunktvertrag sperrt Preisänderung mit vorhandenem Nachweis vor dem Schreiben', async () => {
  const trip = '00000000-0000-4000-8000-000000000021'
  const item = '00000000-0000-4000-8000-000000000023'
  const version = '2026-12-05T12:00:00Z'
  const original = {
    id: item, updated_at: version, day_id: '00000000-0000-4000-8000-000000000022', stage_id: 'stage-a', kind: 'flight',
    title: 'TEST Flug', note: null, position: 1, starts_on: '2026-12-09', starts_at: '18:00:00', ends_on: '2026-12-14', ends_at: '07:00:00',
    price_amount: 100, price_currency: 'CHF', provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
    price_origin: 'manual', price_as_of: '2026-12-20', created_at: version, trip_id: trip, user_id: 'test-owner',
  } as PunktZeile
  const calls: { action: string; values?: unknown }[] = []
  await assert.rejects(() => accountFlugPreisSchreiben(kontoDb([original], calls), 'test-owner', {
    tripId: trip, itemId: item, expectedVersion: version, priceAmount: 120, priceCurrency: 'CHF',
  }, VERTRAG), new RegExp(PREISZEITPUNKT_GESPERRT))
  assert.equal(calls.filter((call) => call.action === 'update').length, 0)
})

test('B02 Aktivitätskontopfad sperrt Nachweis ohne Preiszeitpunktvertrag', async () => {
  const trip = '00000000-0000-4000-8000-000000000031'
  const day = '00000000-0000-4000-8000-000000000032'
  const item = '00000000-0000-4000-8000-000000000033'
  const version = '2026-12-05T12:00:00Z'
  const original = {
    id: item, updated_at: version, day_id: day, stage_id: 'stage-a', kind: 'activity', title: 'TEST Markt', note: null,
    position: 1, starts_on: '2026-12-11', starts_at: null, ends_on: null, ends_at: null,
    price_amount: 9, price_currency: 'CHF', provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
    price_origin: 'user_intake', price_as_of: '2026-12-20', created_at: version, trip_id: trip, user_id: 'test-owner',
  } as PunktZeile
  const calls: { action: string; values?: unknown }[] = []
  await assert.rejects(() => accountPlanSchreiben(kontoDb([original], calls), 'test-owner', 'bearbeiten', {
    tripId: trip, itemId: item, expectedVersion: version, aenderung: aktivitaetEdit(n12Punkt({
      id: item, kind: 'activity', title: 'TEST Markt', dayId: day, startsOn: '2026-12-11',
    }), { nutzerpreis: { priceAmount: 11, priceCurrency: 'CHF' } }),
  }, undefined, undefined, undefined, undefined, VERTRAG), new RegExp(PREISZEITPUNKT_GESPERRT))
  assert.equal(calls.filter((call) => call.action === 'update').length, 0)
})

test('B02 vier Vertragskombinationen bleiben getrennt', async () => {
  const trip = '00000000-0000-4000-8000-000000000041'
  const item = '00000000-0000-4000-8000-000000000043'
  const version = '2026-12-05T12:00:00Z'
  const original = {
    id: item, updated_at: version, day_id: '00000000-0000-4000-8000-000000000042', stage_id: 'stage-a', kind: 'flight',
    title: 'TEST Flug', note: null, position: 1, starts_on: '2026-12-09', starts_at: '18:00:00', ends_on: '2026-12-14', ends_at: '07:00:00',
    price_amount: null, price_currency: null, provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
    created_at: version, trip_id: trip, user_id: 'test-owner',
  } as PunktZeile
  const eingabe = { tripId: trip, itemId: item, expectedVersion: version, priceAmount: 40, priceCurrency: 'CHF' }
  await assert.rejects(() => accountFlugPreisSchreiben(kontoDb([original], []), 'test-owner', eingabe), new RegExp(WEITERE_NUTZERPREISE_GESPERRT))
  await assert.rejects(() => accountFlugPreisSchreiben(kontoDb([original], []), 'test-owner', eingabe, undefined, ZEIT), new RegExp(WEITERE_NUTZERPREISE_GESPERRT))
  const nurPreis: { action: string; values?: unknown }[] = []
  const preisErgebnis = await accountFlugPreisSchreiben(
    kontoDb([original, { ...original, price_amount: 40, price_currency: 'CHF', updated_at: '2026-12-05T12:00:01Z' }], nurPreis),
    'test-owner', eingabe, VERTRAG,
  )
  assert.equal(preisErgebnis.priceAmount, 40)
  assert.equal(nurPreis.filter((call) => call.action === 'update').length, 1)
  assert.equal(Object.hasOwn(nurPreis.find((call) => call.action === 'update')!.values as object, 'price_origin'), false)
  const beide: { action: string; values?: unknown }[] = []
  const beideErgebnis = await accountFlugPreisSchreiben(
    kontoDb([original, { ...original, price_amount: 40, price_currency: 'CHF', price_origin: 'manual', price_as_of: '2026-12-23', updated_at: '2026-12-05T12:00:01Z' }], beide),
    'test-owner', { ...eingabe, priceOrigin: 'manual', priceAsOf: '2026-12-23' }, VERTRAG, ZEIT,
  )
  assert.equal((beideErgebnis as { priceOrigin?: string | null }).priceOrigin, 'manual')
  const write = beide.find((call) => call.action === 'update')!.values as Record<string, unknown>
  assert.equal(write.price_origin, 'manual')
  assert.equal(write.price_as_of, '2026-12-23')
  assert.equal(beide.filter((call) => call.action === 'update').length, 1)
})

test('B02 Gast und Konto: geänderter Preis ohne neuen Nachweis wird unbekannt, Löschung ergibt null, unverändert erhält fehlende Felder', () => {
  const stand = speicher()
  try {
    const reise = aktivitaetsreise()
    reise.days[2]!.items[0] = { ...reise.days[2]!.items[0]!, priceAmount: 9, priceCurrency: 'CHF', priceOrigin: 'manual', priceAsOf: '2026-12-20' } as typeof reise.days[2]['items'][0]
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const original = gastreiseLadenNach(reise.id)!.days[2]!.items[0]!
    const geaendert = gastPlanpunktBearbeiten(gastreiseLadenNach(reise.id)!, original, aktivitaetEdit(original, {
      nutzerpreis: { priceAmount: 12, priceCurrency: 'CHF' },
    }), undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const nachAenderung = geaendert.days[2]!.items[0]! as { priceOrigin?: string | null; priceAsOf?: string | null }
    assert.equal(nachAenderung.priceOrigin ?? null, null)
    assert.equal(nachAenderung.priceAsOf ?? null, null)
    const unveraendert = gastPlanpunktBearbeiten(geaendert, geaendert.days[2]!.items[0]!, aktivitaetEdit(geaendert.days[2]!.items[0]!, {
      title: 'TEST Markt bleibt',
      nutzerpreis: { priceAmount: 12, priceCurrency: 'CHF' },
    }), undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    assert.equal((unveraendert.days[2]!.items[0]! as { priceOrigin?: string | null }).priceOrigin ?? null, null)
    const geloescht = gastPlanpunktBearbeiten(unveraendert, unveraendert.days[2]!.items[0]!, aktivitaetEdit(unveraendert.days[2]!.items[0]!, {
      nutzerpreis: { priceAmount: null, priceCurrency: null },
      priceOrigin: null,
      priceAsOf: null,
    }), undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    assert.equal(geloescht.days[2]!.items[0]!.priceAmount, null)
    assert.equal((geloescht.days[2]!.items[0]! as { priceOrigin?: string | null }).priceOrigin ?? null, null)
  } finally { stand.restore() }
})

test('B03 abweichender Konto-Readback gilt nicht als erfolgreiche Speicherung', async () => {
  const trip = '00000000-0000-4000-8000-000000000051'
  const item = '00000000-0000-4000-8000-000000000053'
  const version = '2026-12-05T12:00:00Z'
  const original = {
    id: item, updated_at: version, day_id: '00000000-0000-4000-8000-000000000052', stage_id: 'stage-a', kind: 'flight',
    title: 'TEST Flug', note: null, position: 1, starts_on: '2026-12-09', starts_at: '18:00:00', ends_on: '2026-12-14', ends_at: '07:00:00',
    price_amount: null, price_currency: null, provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
    created_at: version, trip_id: trip, user_id: 'test-owner',
  } as PunktZeile
  const eingabe = { tripId: trip, itemId: item, expectedVersion: version, priceAmount: 70, priceCurrency: 'CHF' }
  await assert.rejects(() => accountFlugPreisSchreiben(
    kontoDb([original, { ...original, id: '00000000-0000-4000-8000-000000000099', price_amount: 70, price_currency: 'CHF', updated_at: '2026-12-05T12:00:01Z' }], []),
    'test-owner', eingabe, VERTRAG,
  ), /nicht bestätigt/)
  await assert.rejects(() => accountFlugPreisSchreiben(
    kontoDb([original, { ...original, price_amount: 71, price_currency: 'CHF', updated_at: '2026-12-05T12:00:01Z' }], []),
    'test-owner', eingabe, VERTRAG,
  ), /nicht bestätigt/)
  await assert.rejects(() => accountFlugPreisSchreiben(
    kontoDb([original, { ...original, price_amount: 70, price_currency: 'CHF', user_id: 'other-owner', updated_at: '2026-12-05T12:00:01Z' }], []),
    'test-owner', eingabe, VERTRAG,
  ), /nicht bestätigt/)
  await assert.rejects(() => accountFlugPreisSchreiben(
    kontoDb([original, { ...original, price_amount: 70, price_currency: 'CHF', booking_status: 'booked', updated_at: '2026-12-05T12:00:01Z' }], []),
    'test-owner', eingabe, VERTRAG,
  ), /nicht bestätigt/)
})

test('B03 Retry und Revisionskonflikt schreiben nicht still weiter', async () => {
  const trip = '00000000-0000-4000-8000-000000000061'
  const item = '00000000-0000-4000-8000-000000000063'
  const version = '2026-12-05T12:00:00Z'
  const original = {
    id: item, updated_at: version, day_id: '00000000-0000-4000-8000-000000000062', stage_id: 'stage-a', kind: 'flight',
    title: 'TEST Flug', note: null, position: 1, starts_on: '2026-12-09', starts_at: '18:00:00', ends_on: '2026-12-14', ends_at: '07:00:00',
    price_amount: null, price_currency: null, provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
    created_at: version, trip_id: trip, user_id: 'test-owner',
  } as PunktZeile
  await assert.rejects(() => accountFlugPreisSchreiben(
    kontoDb([{ ...original, updated_at: '2026-12-05T12:00:09Z' }], []),
    'test-owner', { tripId: trip, itemId: item, expectedVersion: version, priceAmount: 15, priceCurrency: 'CHF' }, VERTRAG,
  ), /geändert|neu/)
  const calls: { action: string; values?: unknown }[] = []
  const erste = await accountFlugPreisSchreiben(
    kontoDb([original, { ...original, price_amount: 15, price_currency: 'CHF', updated_at: '2026-12-05T12:00:01Z' }], calls),
    'test-owner', { tripId: trip, itemId: item, expectedVersion: version, priceAmount: 15, priceCurrency: 'CHF' }, VERTRAG,
  )
  assert.equal(erste.rowVersion, '2026-12-05T12:00:01Z')
  assert.equal(calls.filter((call) => call.action === 'update').length, 1)
})

test('B02 Gastflug ohne Preiszeitpunktvertrag sperrt Preisänderung mit Nachweis', () => {
  const stand = speicher()
  try {
    const reise = aufenthaltFlugFixture()
    reise.days[0]!.items[0] = {
      ...reise.days[0]!.items[0]!,
      priceAmount: 100, priceCurrency: 'CHF', priceOrigin: 'manual', priceAsOf: '2026-12-20',
    } as typeof reise.days[0]['items'][0]
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const vorher = stand.writes()
    assert.throws(() => gastFlugPreisSetzen(
      gastreiseLadenNach(reise.id)!, 'roundtrip', { priceAmount: 130, priceCurrency: 'CHF' }, VERTRAG,
    ), new RegExp(PREISZEITPUNKT_GESPERRT))
    assert.equal(stand.writes(), vorher)
    assert.equal(gastreiseLadenNach(reise.id)!.days[0]!.items[0]!.priceAmount, 100)
  } finally { stand.restore() }
})

test('B02-R1 Gastflug: partielle Nachweisangaben, Betrags- und Währungsänderung machen fehlende Felder unbekannt', () => {
  const stand = speicher()
  try {
    const reise = aufenthaltFlugFixture()
    reise.days[0]!.items[0] = {
      ...reise.days[0]!.items[0]!,
      priceAmount: 100, priceCurrency: 'CHF', priceOrigin: 'manual', priceAsOf: '2026-12-20',
    } as typeof reise.days[0]['items'][0]
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const betrag = gastFlugPreisSetzen(
      gastreiseLadenNach(reise.id)!, 'roundtrip', { priceAmount: 130, priceCurrency: 'CHF' }, VERTRAG, ZEIT,
      { priceOrigin: 'user_intake' },
    )
    const nachBetrag = betrag.days[0]!.items[0]! as { priceAmount: number | null; priceOrigin?: string | null; priceAsOf?: string | null }
    assert.equal(nachBetrag.priceAmount, 130)
    assert.equal(nachBetrag.priceOrigin, 'user_intake')
    assert.equal(nachBetrag.priceAsOf ?? null, null)
    const waehrung = gastFlugPreisSetzen(
      gastreiseLadenNach(reise.id)!, 'roundtrip', { priceAmount: 130, priceCurrency: 'EUR' }, VERTRAG, ZEIT,
    )
    const nachWaehrung = waehrung.days[0]!.items[0]! as { priceCurrency: string | null; priceOrigin?: string | null; priceAsOf?: string | null }
    assert.equal(nachWaehrung.priceCurrency, 'EUR')
    assert.equal(nachWaehrung.priceOrigin ?? null, null)
    assert.equal(nachWaehrung.priceAsOf ?? null, null)
    const beideFehlend = gastFlugPreisSetzen(
      gastreiseLadenNach(reise.id)!, 'roundtrip', { priceAmount: 140, priceCurrency: 'EUR' }, VERTRAG, ZEIT,
      { priceOrigin: 'manual', priceAsOf: '2026-12-23' },
    )
    const danach = gastFlugPreisSetzen(
      beideFehlend, 'roundtrip', { priceAmount: 150, priceCurrency: 'EUR' }, VERTRAG, ZEIT,
    )
    const nachBeide = danach.days[0]!.items[0]! as { priceOrigin?: string | null; priceAsOf?: string | null }
    assert.equal(nachBeide.priceOrigin ?? null, null)
    assert.equal(nachBeide.priceAsOf ?? null, null)
    const unveraendert = gastFlugPreisSetzen(
      danach, 'roundtrip', { priceAmount: 150, priceCurrency: 'EUR' }, VERTRAG, ZEIT,
    )
    assert.equal((unveraendert.days[0]!.items[0]! as { priceOrigin?: string | null }).priceOrigin ?? null, null)
    const geloescht = gastFlugPreisSetzen(
      unveraendert, 'roundtrip', { priceAmount: null, priceCurrency: null }, VERTRAG, ZEIT,
      { priceOrigin: null, priceAsOf: null },
    )
    assert.equal(geloescht.days[0]!.items[0]!.priceAmount, null)
    assert.equal((geloescht.days[0]!.items[0]! as { priceOrigin?: string | null }).priceOrigin ?? null, null)
  } finally { stand.restore() }
})

test('B02-R1 Gast und Konto liefern dasselbe Nachweisergebnis bei geändertem Flugpreis', async () => {
  const stand = speicher()
  try {
    const reise = aufenthaltFlugFixture()
    reise.days[0]!.items[0] = {
      ...reise.days[0]!.items[0]!,
      priceAmount: 100, priceCurrency: 'CHF', priceOrigin: 'manual', priceAsOf: '2026-12-20',
    } as typeof reise.days[0]['items'][0]
    gastreiseSpeichern(reise, undefined, undefined, undefined, undefined, ZEIT, VERTRAG)
    const gast = gastFlugPreisSetzen(
      gastreiseLadenNach(reise.id)!, 'roundtrip', { priceAmount: 111, priceCurrency: 'CHF' }, VERTRAG, ZEIT,
      { priceOrigin: 'user_intake' },
    ).days[0]!.items[0]! as { priceOrigin?: string | null; priceAsOf?: string | null }
    const trip = '00000000-0000-4000-8000-000000000071'
    const item = '00000000-0000-4000-8000-000000000073'
    const version = '2026-12-05T12:00:00Z'
    const original = {
      id: item, updated_at: version, day_id: '00000000-0000-4000-8000-000000000072', stage_id: 'stage-a', kind: 'flight',
      title: 'TEST Flug', note: null, position: 1, starts_on: '2026-12-09', starts_at: '18:00:00', ends_on: '2026-12-14', ends_at: '07:00:00',
      price_amount: 100, price_currency: 'CHF', provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
      price_origin: 'manual', price_as_of: '2026-12-20', created_at: version, trip_id: trip, user_id: 'test-owner',
    } as PunktZeile
    const konto = await accountFlugPreisSchreiben(
      kontoDb([original, { ...original, price_amount: 111, price_currency: 'CHF', price_origin: 'user_intake', price_as_of: null, updated_at: '2026-12-05T12:00:01Z' }], []),
      'test-owner',
      { tripId: trip, itemId: item, expectedVersion: version, priceAmount: 111, priceCurrency: 'CHF', priceOrigin: 'user_intake' },
      VERTRAG, ZEIT,
    ) as { priceOrigin?: string | null; priceAsOf?: string | null }
    assert.equal(gast.priceOrigin, 'user_intake')
    assert.equal(gast.priceAsOf ?? null, null)
    assert.equal(konto.priceOrigin, gast.priceOrigin)
    assert.equal(konto.priceAsOf ?? null, gast.priceAsOf ?? null)
  } finally { stand.restore() }
})

test('B03-R1 Neuanlage bestätigt kanonischen Readback und lehnt abweichenden Betrag, Währung und Nachweis ab', async () => {
  const trip = '00000000-0000-4000-8000-000000000081'
  const day = '00000000-0000-4000-8000-000000000082'
  const item = '00000000-0000-4000-8000-000000000083'
  const eingabe = aktivitaetAnlegen(trip, day, item, { priceOrigin: 'manual', priceAsOf: '2026-12-23' })
  const gespeichert = aktivitaetZeile(trip, day, item, { price_origin: 'manual', price_as_of: '2026-12-23' })
  const calls: { action: string; values?: unknown }[] = []
  const ok = await accountPlanSchreiben(
    kontoDb([{ id: day, stage_id: 'stage-a' }, null, [{ position: 0 }], gespeichert], calls),
    'test-owner', 'anlegen', eingabe, undefined, undefined, undefined, ZEIT, VERTRAG,
  )
  assert.equal(ok.id, item)
  assert.equal(ok.priceAmount, 18)
  assert.equal(ok.priceCurrency, 'CHF')
  assert.equal((ok as { priceOrigin?: string | null }).priceOrigin, 'manual')
  assert.equal(calls.filter((call) => call.action === 'insert').length, 1)
  await assert.rejects(() => accountPlanSchreiben(
    kontoDb([{ id: day, stage_id: 'stage-a' }, null, [{ position: 0 }], { ...gespeichert, price_amount: 19 }], []),
    'test-owner', 'anlegen', eingabe, undefined, undefined, undefined, ZEIT, VERTRAG,
  ), /nicht bestätigt/)
  await assert.rejects(() => accountPlanSchreiben(
    kontoDb([{ id: day, stage_id: 'stage-a' }, null, [{ position: 0 }], { ...gespeichert, price_currency: 'EUR' }], []),
    'test-owner', 'anlegen', eingabe, undefined, undefined, undefined, ZEIT, VERTRAG,
  ), /nicht bestätigt/)
  await assert.rejects(() => accountPlanSchreiben(
    kontoDb([{ id: day, stage_id: 'stage-a' }, null, [{ position: 0 }], { ...gespeichert, price_origin: 'user_intake' }], []),
    'test-owner', 'anlegen', eingabe, undefined, undefined, undefined, ZEIT, VERTRAG,
  ), /nicht bestätigt/)
})

test('B03-R1 Retry über bestehende clientRef bestätigt Readback und meldet widersprüchlichen Preis als Konflikt', async () => {
  const trip = '00000000-0000-4000-8000-000000000091'
  const day = '00000000-0000-4000-8000-000000000092'
  const item = '00000000-0000-4000-8000-000000000093'
  const eingabe = aktivitaetAnlegen(trip, day, item, { priceOrigin: 'manual', priceAsOf: '2026-12-23' })
  const gespeichert = aktivitaetZeile(trip, day, item, { price_origin: 'manual', price_as_of: '2026-12-23' })
  const retryCalls: { action: string; values?: unknown }[] = []
  const wiederholt = await accountPlanSchreiben(
    kontoDb([{ id: day, stage_id: 'stage-a' }, gespeichert], retryCalls),
    'test-owner', 'anlegen', eingabe, undefined, undefined, undefined, ZEIT, VERTRAG,
  )
  assert.equal(wiederholt.id, item)
  assert.equal(wiederholt.priceAmount, 18)
  assert.equal(retryCalls.filter((call) => call.action === 'insert').length, 0)
  await assert.rejects(() => accountPlanSchreiben(
    kontoDb([{ id: day, stage_id: 'stage-a' }, { ...gespeichert, price_amount: 21 }], []),
    'test-owner', 'anlegen', eingabe, undefined, undefined, undefined, ZEIT, VERTRAG,
  ), /geändert/)
  await assert.rejects(() => accountPlanSchreiben(
    kontoDb([{ id: day, stage_id: 'stage-a' }, { ...gespeichert, price_currency: 'EUR' }], []),
    'test-owner', 'anlegen', eingabe, undefined, undefined, undefined, ZEIT, VERTRAG,
  ), /geändert/)
  await assert.rejects(() => accountPlanSchreiben(
    kontoDb([{ id: day, stage_id: 'stage-a' }, { ...gespeichert, price_origin: 'user_intake' }], []),
    'test-owner', 'anlegen', eingabe, undefined, undefined, undefined, ZEIT, VERTRAG,
  ), /geändert/)
  await assert.rejects(() => accountPlanSchreiben(
    kontoDb([{ id: day, stage_id: 'stage-a' }, { ...gespeichert, user_id: 'other-owner' }], []),
    'test-owner', 'anlegen', eingabe, undefined, undefined, undefined, ZEIT, VERTRAG,
  ), /nicht bestätigt/)
})
