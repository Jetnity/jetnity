import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { CommercialProvenance } from '@/lib/commercial-provenance/domain'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { planpunktAus, type PunktZeile } from '@/lib/trips/abbildung'
import { gastreiseLadenNach, gastreiseSpeichern, gastPlanpunktBearbeiten } from '@/lib/trips/gastspeicher'
import { accountPlanSchreiben } from '@/lib/trips/trip-plan-integrated/account-write'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { kommerziellErhalten } from '@/lib/reiseaenderung/geschuetzt'
import { reisedatenLesen } from '@/lib/trips/manuelle-reisedaten'
import {
  PREISZEITPUNKT_GESPERRT,
  PREISZEITPUNKT_UNGUELTIG,
  preisnachweisLesen,
  preiszeitpunktLesen,
  vorbereiteterPreiszeitpunktvertrag,
  type PlanpunktMitPreisnachweis,
} from '@/lib/trips/preiszeitpunkt-herkunft'

const VERTRAG: typeof vorbereiteterPreiszeitpunktvertrag = vorbereiteterPreiszeitpunktvertrag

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

function ferry(extra: Partial<PlanpunktMitPreisnachweis> = {}): PlanpunktMitPreisnachweis {
  const reise = aufenthaltFixture()
  return {
    ...reise.days[0]!.items[0]!,
    provider: 'fixture',
    externalRef: 'offer-1',
    ...extra,
  }
}

function schreibFerry(extra: Partial<PlanpunktMitPreisnachweis> = {}): PlanpunktMitPreisnachweis {
  const reise = aufenthaltFixture()
  return { ...reise.days[0]!.items[0]!, ...extra }
}

function reiseMit(extra: Partial<PlanpunktMitPreisnachweis> = {}) {
  const reise = aufenthaltFixture()
  reise.days[0]!.items[0] = schreibFerry(extra)
  return reise
}

function edit(item: PlanpunktMitPreisnachweis, extra: Record<string, unknown> = {}) {
  return {
    art: 'inhalt' as const,
    dayId: item.dayId,
    inhalt: {
      kind: 'transfer' as const,
      title: item.title,
      note: item.note,
      startsOn: item.startsOn,
      startsAt: item.startsAt,
      endsOn: item.endsOn,
      endsAt: item.endsAt,
      reisedaten: reisedatenLesen(item),
      ...extra,
    },
  }
}

function provenance(extra: Partial<CommercialProvenance> = {}): CommercialProvenance {
  return {
    domain: 'mobility',
    quelle: { providerId: 'fixture', providerBelegt: true, sourceKind: 'persisted_snapshot', sourceLabel: 'Fixture' },
    referenz: { externalRef: 'offer-1', providerOfferId: 'offer-1', referenzIstKeinTrust: true },
    zeit: { retrievedAt: '2026-12-20T09:15:00Z', observedAt: '2026-12-20T09:15:00Z', freshUntil: null },
    waehrung: { requestedCurrency: 'EUR', quotedCurrency: 'EUR' },
    preis: { amount: 75, amountStatus: 'quoted' },
    persistenz: 'snapshot',
    affiliate: { status: 'absent', partnerId: null, clickId: null, attributionRef: null },
    availabilityStatus: 'unknown',
    vergleichsschluessel: null,
    ...extra,
  }
}

function kontoZeile(extra: Partial<PunktZeile> = {}): PunktZeile {
  const version = '2026-12-05T12:00:00Z'
  return {
    id: '00000000-0000-4000-8000-000000000003',
    updated_at: version,
    day_id: '00000000-0000-4000-8000-000000000002',
    stage_id: 'stage-a',
    kind: 'transfer',
    title: 'TEST Fähre',
    note: null,
    position: 1,
    starts_on: '2026-12-09',
    starts_at: '20:00:00',
    ends_on: '2026-12-10',
    ends_at: '07:00:00',
    price_amount: 75,
    price_currency: 'EUR',
    provider: null,
    external_ref: null,
    booking_url: null,
    booking_status: 'unconfirmed',
    mobility_mode: 'ferry',
    mobility_evidence: 'user',
    origin_name: 'Ancona',
    destination_name: 'Split',
    created_at: version,
    price_origin: 'user_intake',
    price_as_of: '2026-12-23',
    ...extra,
  }
}

function kontoDb(queue: unknown[], calls: { action: string; values?: unknown }[]) {
  return { from() {
    const call = { action: 'select' as string, values: undefined as unknown }
    calls.push(call)
    const builder = {
      select() { return builder },
      update(values: unknown) { call.action = 'update'; call.values = values; return builder },
      insert() { return builder },
      eq() { return builder }, is() { return builder }, order() { return builder }, limit() { return builder },
      maybeSingle: async () => ({ data: queue.shift(), error: null }),
    }
    return builder
  } } as unknown as SupabaseClient<Database>
}

test('B01 gebundener autorisierter Anbieternachweis bleibt belegt', () => {
  const gelesen = preisnachweisLesen(ferry(), provenance())
  assert.equal(gelesen.herkunft.art, 'anbieter_belegt')
})

test('B01 Nachweis eines anderen Planpunkts bleibt unbekannt', () => {
  const gelesen = preisnachweisLesen(ferry({ externalRef: 'offer-2' }), provenance())
  assert.equal(gelesen.herkunft.art, 'unbekannt')
})

test('B01 abweichender Betrag bleibt unbekannt', () => {
  const gelesen = preisnachweisLesen(ferry({ priceAmount: 80 }), provenance())
  assert.equal(gelesen.herkunft.art, 'unbekannt')
})

test('B01 abweichende Währung bleibt unbekannt', () => {
  const gelesen = preisnachweisLesen(ferry({ priceCurrency: 'CHF' }), provenance())
  assert.equal(gelesen.herkunft.art, 'unbekannt')
})

test('B01 nicht autorisierter Nachweis bleibt unbekannt', () => {
  const gelesen = preisnachweisLesen(ferry(), provenance({
    quelle: { providerId: 'fixture', providerBelegt: false, sourceKind: 'persisted_snapshot', sourceLabel: 'Fixture' },
  }))
  assert.equal(gelesen.herkunft.art, 'unbekannt')
})

test('B01 unvollständiger Nachweis bleibt unbekannt', () => {
  const gelesen = preisnachweisLesen(ferry(), provenance({
    zeit: { retrievedAt: null, observedAt: '2026-12-20T09:15:00Z', freshUntil: null },
  }))
  assert.equal(gelesen.herkunft.art, 'unbekannt')
})

test('B01 Nutzerpreis mit unpassendem Anbieternachweis bleibt Nutzerangabe', () => {
  const gelesen = preisnachweisLesen(ferry({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23', priceAmount: 80 }), provenance())
  assert.equal(gelesen.herkunft.art, 'nutzerangabe')
})

test('B02 TypeScript lehnt ungültige Kalender- und Offsetwerte ab', () => {
  for (const wert of ['2026-13-01', '2026-12-32', '2026-02-31', '2026-02-29', '2026-04-31', '2026-12-20T24:00:00Z', '2026-12-20T09:60:00Z', '2026-12-20T09:15:60Z', '2026-12-20T09:15:00+15:00', '2026-12-20T09:15:00+00:60']) {
    assert.equal(preiszeitpunktLesen(wert).art, 'ungueltig', wert)
  }
  assert.equal(preiszeitpunktLesen('2024-02-29').art, 'datum')
  assert.equal(preiszeitpunktLesen('2026-12-23').art, 'datum')
  assert.equal(preiszeitpunktLesen('2026-12-20T09:15:00Z').art, 'zeitpunkt')
  assert.equal(preiszeitpunktLesen('2026-12-20T09:15:00+02:00').art, 'zeitpunkt')
  assert.equal(preiszeitpunktLesen(null).art, 'fehlend')
  assert.equal(preiszeitpunktLesen(undefined).art, 'fehlend')
})

test('B03 unveränderter Preis behält den Nachweis', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, edit(original), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceOrigin, 'user_intake')
  assert.equal(punkt.priceAsOf, '2026-12-23')
})

test('B03 Preisänderung ohne neue Nachweisangabe übernimmt keine alte Belegqualität', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, edit(original, {
    reisedaten: { ...reisedatenLesen(original), priceAmount: 80, priceCurrency: 'EUR' },
  }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceAmount, 80)
  assert.equal(punkt.priceOrigin ?? null, null)
  assert.equal(punkt.priceAsOf ?? null, null)
})

test('B03 Währungsänderung ohne neue Nachweisangabe übernimmt keine alte Belegqualität', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, edit(original, {
    reisedaten: { ...reisedatenLesen(original), priceAmount: 75, priceCurrency: 'CHF' },
  }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceCurrency, 'CHF')
  assert.equal(punkt.priceOrigin ?? null, null)
  assert.equal(punkt.priceAsOf ?? null, null)
})

test('B03 Löschung des Betrags hinterlässt keinen verwaisten Nachweis', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, edit(original, {
    reisedaten: { ...reisedatenLesen(original), priceAmount: null, priceCurrency: null },
  }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceAmount, null)
  assert.equal(punkt.priceOrigin ?? null, null)
  assert.equal(punkt.priceAsOf ?? null, null)
})

test('B03 ohne Vertrag bleibt Preisänderung mit Nachweis fail-closed', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  assert.throws(() => punktAendern(reise, original, edit(original, {
    reisedaten: { ...reisedatenLesen(original), priceAmount: 80, priceCurrency: 'EUR' },
  })), new RegExp(PREISZEITPUNKT_GESPERRT))
})

test('B03 Gast- und Kontoschreibweg: Nutzlast, Schreibanzahl, Readback, Retry und Konflikt', async () => {
  const zurueck = speicher()
  try {
    const basis = gastreiseSpeichern(aufenthaltFixture())
    const original = basis.days[0]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(basis, original, edit(original as PlanpunktMitPreisnachweis, {
      priceOrigin: 'user_intake',
      priceAsOf: '2026-12-23',
    }), undefined, undefined, undefined, undefined, VERTRAG)
    const nachPreis = gastPlanpunktBearbeiten(gespeichert, gespeichert.days[0]!.items[0]!, edit(gespeichert.days[0]!.items[0]! as PlanpunktMitPreisnachweis, {
      reisedaten: { ...reisedatenLesen(gespeichert.days[0]!.items[0]!), priceAmount: 80, priceCurrency: 'EUR' },
    }), undefined, undefined, undefined, undefined, VERTRAG)
    const gastPunkt = nachPreis.days[0]!.items[0]! as PlanpunktMitPreisnachweis
    assert.equal(gastPunkt.priceAmount, 80)
    assert.equal(gastPunkt.priceOrigin ?? null, null)
    assert.equal(gastPunkt.priceAsOf ?? null, null)
    assert.throws(() => gastPlanpunktBearbeiten(gespeichert, gespeichert.days[0]!.items[0]!, edit(gespeichert.days[0]!.items[0]! as PlanpunktMitPreisnachweis, {
      priceOrigin: 'user_intake',
      priceAsOf: '2026-12-22',
    }), undefined, undefined, undefined, undefined, VERTRAG), /geändert|neu/i)
    const retry = gastreiseLadenNach(nachPreis.id)!
    assert.equal((retry.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAmount, 80)
    assert.equal((retry.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf ?? null, null)
  } finally { zurueck() }

  const original = kontoZeile()
  const day = original.day_id
  const trip = '00000000-0000-4000-8000-000000000001'
  const daten = { ...reisedatenLesen(), priceAmount: 80, priceCurrency: 'EUR', mobilityMode: 'ferry' as const, originName: 'Ancona', destinationName: 'Split' }
  const eingabe = { tripId: trip, itemId: original.id, expectedVersion: original.updated_at, aenderung: { art: 'inhalt', dayId: day, inhalt: {
    kind: 'transfer', title: original.title, note: null, startsOn: original.starts_on, startsAt: '20:00', endsOn: original.ends_on, endsAt: '07:00',
    reisedaten: daten,
  } } }
  const calls: { action: string; values?: unknown }[] = []
  const queue: unknown[] = [original, { id: day }, { ...original, price_amount: 80, price_origin: null, price_as_of: null, updated_at: '2026-12-05T12:00:01Z' }]
  const result = await accountPlanSchreiben(kontoDb(queue, calls), 'test-owner', 'bearbeiten', eingabe, undefined, undefined, undefined, VERTRAG) as PlanpunktMitPreisnachweis
  const writes = calls.filter((call) => call.action === 'update')
  assert.equal(writes.length, 1)
  const write = writes[0]!.values as Record<string, unknown>
  assert.equal(write.price_amount, 80)
  assert.equal(write.price_origin, null)
  assert.equal(write.price_as_of, null)
  assert.equal(result.priceAmount, 80)
  assert.equal(result.priceOrigin ?? null, null)
  const gelesen = planpunktAus({ ...original, price_amount: 80, price_origin: null, price_as_of: null }) as PlanpunktMitPreisnachweis
  assert.equal(gelesen.priceAsOf ?? null, null)

  const konfliktCalls: { action: string; values?: unknown }[] = []
  await assert.rejects(() => accountPlanSchreiben(kontoDb([original], konfliktCalls), 'test-owner', 'bearbeiten', {
    ...eingabe, expectedVersion: '2026-12-05T11:00:00Z',
  }, undefined, undefined, undefined, VERTRAG), /geändert|neu/i)
  assert.equal(konfliktCalls.filter((call) => call.action === 'update').length, 0)
})

test('B04 fehlend, null, leer und gültig bleiben unterscheidbar', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const fehlend = punktAendern(reise, original, edit(original), undefined, undefined, undefined, VERTRAG)
  assert.equal((fehlend.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceOrigin, 'user_intake')
  assert.equal((fehlend.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf, '2026-12-23')
  const geleert = punktAendern(reise, original, edit(original, { priceOrigin: null, priceAsOf: '' }), undefined, undefined, undefined, VERTRAG)
  assert.equal((geleert.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceOrigin ?? null, null)
  assert.equal((geleert.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf ?? null, null)
  const gueltig = punktAendern(reise, original, edit(original, { priceOrigin: 'manual', priceAsOf: '2026-12-22' }), undefined, undefined, undefined, VERTRAG)
  assert.equal((gueltig.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceOrigin, 'manual')
  assert.equal((gueltig.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf, '2026-12-22')
})

test('B04 keine automatische Herkunftsaufwertung von unbekannt zu user_intake', () => {
  const reise = reiseMit()
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, edit(original, { priceAsOf: '2026-12-23' }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceAsOf, '2026-12-23')
  assert.equal(punkt.priceOrigin ?? null, null)
})

test('B04 fehlende Felder erhalten den Wert nur bei unveränderter Preisidentität', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const gleich = punktAendern(reise, original, edit(original, { title: 'TEST Fähre neu' }), undefined, undefined, undefined, VERTRAG)
  assert.equal((gleich.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf, '2026-12-23')
  const anders = punktAendern(reise, original, edit(original, {
    reisedaten: { ...reisedatenLesen(original), priceAmount: 90, priceCurrency: 'EUR' },
  }), undefined, undefined, undefined, VERTRAG)
  assert.equal((anders.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf ?? null, null)
})

test('B04 neuer Nachweis ohne Betrag und Währung scheitert vor dem Schreiben', () => {
  const reise = reiseMit({ priceAmount: null, priceCurrency: null })
  const original = reise.days[0]!.items[0]!
  assert.throws(() => punktAendern(reise, original, edit(original, {
    priceOrigin: 'user_intake',
    priceAsOf: '2026-12-23',
    reisedaten: { ...reisedatenLesen(original), priceAmount: null, priceCurrency: null },
  }), undefined, undefined, undefined, VERTRAG), new RegExp(PREISZEITPUNKT_UNGUELTIG))
})

test('B04 Gast und Konto liefern dasselbe Ergebnis für fehlend und leer', async () => {
  const zurueck = speicher()
  try {
    const basis = gastreiseSpeichern(reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' }), undefined, undefined, undefined, undefined, VERTRAG)
    const original = basis.days[0]!.items[0]! as PlanpunktMitPreisnachweis
    const gastFehlend = gastPlanpunktBearbeiten(basis, original, edit(original), undefined, undefined, undefined, undefined, VERTRAG)
    assert.equal((gastFehlend.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf, '2026-12-23')
    const gastLeer = gastPlanpunktBearbeiten(gastFehlend, gastFehlend.days[0]!.items[0]!, edit(gastFehlend.days[0]!.items[0]! as PlanpunktMitPreisnachweis, {
      priceOrigin: '',
      priceAsOf: null,
    }), undefined, undefined, undefined, undefined, VERTRAG)
    assert.equal((gastLeer.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceOrigin ?? null, null)
    assert.equal((gastLeer.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf ?? null, null)
  } finally { zurueck() }

  const original = kontoZeile()
  const day = original.day_id
  const trip = '00000000-0000-4000-8000-000000000001'
  const daten = { ...reisedatenLesen(), priceAmount: 75, priceCurrency: 'EUR', mobilityMode: 'ferry' as const, originName: 'Ancona', destinationName: 'Split' }
  const fehlendEingabe = { tripId: trip, itemId: original.id, expectedVersion: original.updated_at, aenderung: { art: 'inhalt', dayId: day, inhalt: {
    kind: 'transfer', title: original.title, note: null, startsOn: original.starts_on, startsAt: '20:00', endsOn: original.ends_on, endsAt: '07:00',
    reisedaten: daten,
  } } }
  const fehlendCalls: { action: string; values?: unknown }[] = []
  const fehlend = await accountPlanSchreiben(kontoDb([original, { id: day }, original], fehlendCalls), 'test-owner', 'bearbeiten', fehlendEingabe, undefined, undefined, undefined, VERTRAG) as PlanpunktMitPreisnachweis
  const fehlendWrite = fehlendCalls.find((call) => call.action === 'update')!.values as Record<string, unknown>
  assert.equal(fehlendWrite.price_origin, undefined)
  assert.equal(fehlendWrite.price_as_of, undefined)
  assert.equal(fehlend.priceAsOf, '2026-12-23')

  const leerCalls: { action: string; values?: unknown }[] = []
  const leer = await accountPlanSchreiben(kontoDb([
    original, { id: day }, { ...original, price_origin: null, price_as_of: null, updated_at: '2026-12-05T12:00:01Z' },
  ], leerCalls), 'test-owner', 'bearbeiten', {
    ...fehlendEingabe,
    aenderung: { ...fehlendEingabe.aenderung, inhalt: { ...fehlendEingabe.aenderung.inhalt, priceOrigin: '', priceAsOf: null } },
  }, undefined, undefined, undefined, VERTRAG) as PlanpunktMitPreisnachweis
  const leerWrite = leerCalls.find((call) => call.action === 'update')!.values as Record<string, unknown>
  assert.equal(leerWrite.price_origin, null)
  assert.equal(leerWrite.price_as_of, null)
  assert.equal(leer.priceOrigin ?? null, null)
})

test('B05 Originalnachweise bleiben, fremde Nachweise werden nicht eingeschleust', () => {
  const vorher = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const nachher = {
    ...vorher,
    title: 'WORK TEST geändert',
    days: vorher.days.map((tag, index) => index !== 0 ? tag : {
      ...tag,
      items: [{ ...tag.items[0]!, priceOrigin: 'manual', priceAsOf: '2026-01-01' } as PlanpunktMitPreisnachweis],
    }),
  }
  const erhalten = kommerziellErhalten(vorher, nachher)
  const punkt = erhalten.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceOrigin, 'user_intake')
  assert.equal(punkt.priceAsOf, '2026-12-23')
})

test('B05 fehlender Originalnachweis darf nicht aus dem Vorschlag entstehen', () => {
  const vorher = reiseMit()
  const nachher = {
    ...vorher,
    days: vorher.days.map((tag, index) => index !== 0 ? tag : {
      ...tag,
      items: [{ ...tag.items[0]!, priceOrigin: 'user_intake', priceAsOf: '2026-12-23' } as PlanpunktMitPreisnachweis],
    }),
  }
  const erhalten = kommerziellErhalten(vorher, nachher)
  const punkt = erhalten.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceOrigin ?? null, null)
  assert.equal(punkt.priceAsOf ?? null, null)
})

test('B05 neue Planpunkte erhalten keine unbelegten Preisnachweise', () => {
  const vorher = reiseMit()
  const neu = {
    ...vorher.days[0]!.items[0]!,
    id: 'injected',
    title: 'Neuer Punkt',
    priceOrigin: 'user_intake',
    priceAsOf: '2026-12-23',
  } as PlanpunktMitPreisnachweis
  const nachher = {
    ...vorher,
    days: vorher.days.map((tag, index) => index !== 0 ? tag : { ...tag, items: [...tag.items, neu] }),
  }
  const erhalten = kommerziellErhalten(vorher, nachher)
  const punkt = erhalten.days[0]!.items.find((item) => item.id === 'injected') as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceOrigin ?? null, null)
  assert.equal(punkt.priceAsOf ?? null, null)
})

function preisWechsel(item: PlanpunktMitPreisnachweis, betrag: number, waehrung: string, extra: Record<string, unknown> = {}) {
  return edit(item, {
    reisedaten: { ...reisedatenLesen(item), priceAmount: betrag, priceCurrency: waehrung },
    ...extra,
  })
}

test('R1 Betragsänderung mit ausschliesslich neuer Herkunft lässt den alten Preisstand nicht gelten', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, preisWechsel(original, 80, 'EUR', { priceOrigin: 'manual' }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceAmount, 80)
  assert.equal(punkt.priceOrigin, 'manual')
  assert.equal(punkt.priceAsOf ?? null, null)
})

test('R2 Betragsänderung mit ausschliesslich neuem Preisstand lässt die alte Herkunft nicht gelten', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, preisWechsel(original, 80, 'EUR', { priceAsOf: '2026-12-22' }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceAmount, 80)
  assert.equal(punkt.priceOrigin ?? null, null)
  assert.equal(punkt.priceAsOf, '2026-12-22')
})

test('R3 Währungsänderung mit ausschliesslich neuer Herkunft lässt den alten Preisstand nicht gelten', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, preisWechsel(original, 75, 'CHF', { priceOrigin: 'manual' }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceCurrency, 'CHF')
  assert.equal(punkt.priceOrigin, 'manual')
  assert.equal(punkt.priceAsOf ?? null, null)
})

test('R4 Währungsänderung mit ausschliesslich neuem Preisstand lässt die alte Herkunft nicht gelten', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, preisWechsel(original, 75, 'CHF', { priceAsOf: '2026-12-22' }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceCurrency, 'CHF')
  assert.equal(punkt.priceOrigin ?? null, null)
  assert.equal(punkt.priceAsOf, '2026-12-22')
})

test('R5 Explizite Löschung nur eines Felds bei geändertem Preis', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, preisWechsel(original, 80, 'EUR', { priceAsOf: null }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceAmount, 80)
  assert.equal(punkt.priceOrigin ?? null, null)
  assert.equal(punkt.priceAsOf ?? null, null)
})

test('R6 Unveränderter Preis mit partieller Bearbeitung erhält fehlende Felder', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, edit(original, { priceAsOf: '2026-12-22' }), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceAmount, 75)
  assert.equal(punkt.priceOrigin, 'user_intake')
  assert.equal(punkt.priceAsOf, '2026-12-22')
})

test('R7 Kontoschreibnutzlast bei partieller Preisänderung', async () => {
  const original = kontoZeile()
  const day = original.day_id
  const trip = '00000000-0000-4000-8000-000000000001'
  const daten = { ...reisedatenLesen(), priceAmount: 80, priceCurrency: 'EUR', mobilityMode: 'ferry' as const, originName: 'Ancona', destinationName: 'Split' }
  const eingabe = { tripId: trip, itemId: original.id, expectedVersion: original.updated_at, aenderung: { art: 'inhalt', dayId: day, inhalt: {
    kind: 'transfer', title: original.title, note: null, startsOn: original.starts_on, startsAt: '20:00', endsOn: original.ends_on, endsAt: '07:00',
    reisedaten: daten, priceOrigin: 'manual',
  } } }
  const calls: { action: string; values?: unknown }[] = []
  const queue: unknown[] = [original, { id: day }, { ...original, price_amount: 80, price_origin: 'manual', price_as_of: null, updated_at: '2026-12-05T12:00:01Z' }]
  const result = await accountPlanSchreiben(kontoDb(queue, calls), 'test-owner', 'bearbeiten', eingabe, undefined, undefined, undefined, VERTRAG) as PlanpunktMitPreisnachweis
  const writes = calls.filter((call) => call.action === 'update')
  assert.equal(writes.length, 1)
  const write = writes[0]!.values as Record<string, unknown>
  assert.equal(write.price_amount, 80)
  assert.equal(write.price_origin, 'manual')
  assert.equal(write.price_as_of, null)
  assert.equal(result.priceOrigin, 'manual')
  assert.equal(result.priceAsOf ?? null, null)
  const gelesen = planpunktAus({ ...original, price_amount: 80, price_origin: 'manual', price_as_of: null }) as PlanpunktMitPreisnachweis
  assert.equal(gelesen.priceOrigin, 'manual')
  assert.equal(gelesen.priceAsOf ?? null, null)
})
