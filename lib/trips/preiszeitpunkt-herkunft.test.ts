import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { CommercialProvenance } from '@/lib/commercial-provenance/domain'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { reiseLesen } from '@/lib/trips/schema'
import { alsNutzlast, planpunktAus, PreiszeitpunktUebernahmeFehler, type PunktZeile } from '@/lib/trips/abbildung'
import { kostenbild, gespeicherterPreis } from '@/lib/trips/kostenbild'
import { gastreiseLadenNach, gastreiseSpeichern, gastPlanpunktBearbeiten } from '@/lib/trips/gastspeicher'
import { accountPlanSchreiben } from '@/lib/trips/trip-plan-integrated/account-write'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { kommerziellErhalten } from '@/lib/reiseaenderung/geschuetzt'
import { reisedatenLesen } from '@/lib/trips/manuelle-reisedaten'
import {
  PREISZEITPUNKT_GESPERRT,
  PREISZEITPUNKT_UNGUELTIG,
  herkunftAnzeige,
  preisnachweisLesen,
  preiszeitpunktLesen,
  vorbereiteterPreiszeitpunktvertrag,
  zeitpunktAnzeige,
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
  return { ...reise.days[0]!.items[0]!, ...extra }
}

function reiseMit(extra: Partial<PlanpunktMitPreisnachweis> = {}) {
  const reise = aufenthaltFixture()
  reise.days[0]!.items[0] = ferry(extra)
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

function provenance(): CommercialProvenance {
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
  }
}

test('P01 Nutzerpreis mit freiwilligem Preisstand', () => {
  const punkt = ferry({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const gelesen = preisnachweisLesen(punkt)
  assert.equal(gelesen.herkunft.art, 'nutzerangabe')
  assert.equal(gelesen.zeitpunkt.art, 'datum')
  assert.equal(herkunftAnzeige(gelesen.herkunft), 'Nutzerangabe')
  assert.equal(zeitpunktAnzeige(gelesen), 'Preisstand: 23.12.2026')
})

test('P02 Nutzerpreis ohne Preisstand', () => {
  const gelesen = preisnachweisLesen(ferry({ priceOrigin: 'user_intake' }))
  assert.equal(gelesen.herkunft.art, 'nutzerangabe')
  assert.equal(gelesen.zeitpunkt.art, 'fehlend')
  assert.equal(zeitpunktAnzeige(gelesen), 'Preiszeitpunkt unbekannt')
})

test('P03 Altpreis mit unbekannter Herkunft', () => {
  const gelesen = preisnachweisLesen(ferry())
  assert.equal(gelesen.herkunft.art, 'unbekannt')
  assert.equal(herkunftAnzeige(gelesen.herkunft), 'Herkunft unbekannt')
})

test('P04 Altpreis mit unbekanntem Zeitpunkt', () => {
  const gelesen = preisnachweisLesen(ferry({ provider: 'duffel' }))
  assert.equal(gelesen.zeitpunkt.art, 'fehlend')
  assert.equal(zeitpunktAnzeige(gelesen), 'Preiszeitpunkt unbekannt')
})

test('P05 Belegter Anbieterpreis mit tatsächlichem Abrufzeitpunkt', () => {
  const gelesen = preisnachweisLesen(ferry({ provider: 'fixture', externalRef: 'offer-1' }), provenance())
  assert.equal(gelesen.herkunft.art, 'anbieter_belegt')
  if (gelesen.herkunft.art === 'anbieter_belegt') {
    assert.equal(gelesen.herkunft.retrievedAt, '2026-12-20T09:15:00Z')
  }
  assert.match(zeitpunktAnzeige(gelesen), /^Abgerufen am /)
  assert.doesNotMatch(readFileSync('components/trips/LeistungsStatus.tsx', 'utf8'), /preisnachweisLesen\([^)]*provenance/)
  for (const datei of [
    'components/trips/FlugBestand.tsx',
    'components/trips/MietwagenBereich.tsx',
    'components/trips/MobilitaetBereich.tsx',
    'components/trips/TripWorkspacePlan.tsx',
    'components/trips/TripWorkspaceUebersicht.tsx',
    'components/trips/UnterkunftBestand.tsx',
    'components/trips/reiseplan/Aufenthalt.tsx',
    'components/trips/reiseplan/PlanEintrag.tsx',
  ]) {
    assert.doesNotMatch(readFileSync(datei, 'utf8'), /GespeicherterPreisstand[^>]*provenance=/)
  }
})

test('P06 Anbietername allein begründet keine belegte Herkunft', () => {
  const gelesen = preisnachweisLesen(ferry({ provider: 'duffel', externalRef: 'abc' }))
  assert.equal(gelesen.herkunft.art, 'unbekannt')
})

test('P07 Nutzer kann keine Anbieterherkunft erzeugen', () => {
  const reise = reiseMit()
  const original = reise.days[0]!.items[0]!
  assert.throws(() => punktAendern(reise, original, edit(original, { priceOrigin: 'persisted_snapshot', priceAsOf: '2026-12-23' }), undefined, undefined, undefined, VERTRAG), new RegExp(PREISZEITPUNKT_UNGUELTIG))
  assert.throws(() => punktAendern(reise, original, edit(original, { priceOrigin: 'live_api' }), undefined, undefined, undefined, VERTRAG), new RegExp(PREISZEITPUNKT_UNGUELTIG))
})

test('P08 Keine automatische Zeitstempel-Erfindung', () => {
  const quelle = readFileSync('lib/trips/preiszeitpunkt-herkunft.ts', 'utf8')
  assert.doesNotMatch(quelle, /Date\.now\(|new Date\(\)/)
  const gelesen = preisnachweisLesen(ferry())
  assert.equal(gelesen.zeitpunkt.art, 'fehlend')
  assert.equal(gelesen.herkunft.art, 'unbekannt')
})

test('P09 Datumsangabe bleibt ohne erfundene Uhrzeit', () => {
  assert.deepEqual(preiszeitpunktLesen('2026-12-23'), { art: 'datum', wert: '2026-12-23' })
  assert.equal(preiszeitpunktLesen('2026-12-23T00:00:00').art, 'ungueltig')
  assert.equal(zeitpunktAnzeige(preisnachweisLesen(ferry({ priceOrigin: 'manual', priceAsOf: '2026-12-23' }))), 'Preisstand: 23.12.2026')
})

test('P10 Ungültige Zeit- und Herkunftsangaben', () => {
  assert.equal(preiszeitpunktLesen('23.12.2026').art, 'ungueltig')
  assert.equal(preiszeitpunktLesen('2026-13-40').art, 'ungueltig')
  const reise = reiseMit()
  const original = reise.days[0]!.items[0]!
  assert.throws(() => punktAendern(reise, original, edit(original, { priceOrigin: 'user_intake', priceAsOf: 'gestern' }), undefined, undefined, undefined, VERTRAG), new RegExp(PREISZEITPUNKT_UNGUELTIG))
})

test('P11 Gast-Save und Reload', () => {
  const zurueck = speicher()
  try {
    const basis = gastreiseSpeichern(aufenthaltFixture())
    const original = basis.days[0]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(basis, original, edit(original, { priceOrigin: 'user_intake', priceAsOf: '2026-12-23' }), undefined, undefined, undefined, undefined, VERTRAG)
    const reload = gastreiseLadenNach(gespeichert.id)!
    const punkt = reload.days[0]!.items[0]! as PlanpunktMitPreisnachweis
    assert.equal(punkt.priceOrigin, 'user_intake')
    assert.equal(punkt.priceAsOf, '2026-12-23')
    assert.equal(punkt.id, original.id)
  } finally { zurueck() }
})

test('P12 Isolierter Konto-Save und kanonischer Readback', async () => {
  const trip = '00000000-0000-4000-8000-000000000001'
  const day = '00000000-0000-4000-8000-000000000002'
  const item = '00000000-0000-4000-8000-000000000003'
  const version = '2026-12-05T12:00:00Z'
  const original: PunktZeile = {
    id: item, updated_at: version, day_id: day, stage_id: 'stage-a', kind: 'transfer', title: 'TEST Fähre', note: null,
    position: 1, starts_on: '2026-12-09', starts_at: '20:00:00', ends_on: '2026-12-10', ends_at: '07:00:00',
    price_amount: 75, price_currency: 'EUR', provider: null, external_ref: null, booking_url: null, booking_status: 'unconfirmed',
    mobility_mode: 'ferry', mobility_evidence: 'user', origin_name: 'Ancona', destination_name: 'Split', created_at: version,
  }
  const daten = { ...reisedatenLesen(), priceAmount: 75, priceCurrency: 'EUR', mobilityMode: 'ferry' as const, originName: 'Ancona', destinationName: 'Split' }
  const eingabe = { tripId: trip, itemId: item, expectedVersion: version, aenderung: { art: 'inhalt', dayId: day, inhalt: {
    kind: 'transfer', title: original.title, note: null, startsOn: original.starts_on, startsAt: '20:00', endsOn: original.ends_on, endsAt: '07:00',
    reisedaten: daten, priceOrigin: 'user_intake', priceAsOf: '2026-12-23',
  } } }
  const calls: { action: string; values?: unknown }[] = []
  const queue: unknown[] = [original, { id: day }, { ...original, price_origin: 'user_intake', price_as_of: '2026-12-23', updated_at: '2026-12-05T12:00:01Z' }]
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
  const result = await accountPlanSchreiben(db, 'test-owner', 'bearbeiten', eingabe, undefined, undefined, undefined, VERTRAG) as PlanpunktMitPreisnachweis
  assert.equal(result.priceOrigin, 'user_intake')
  assert.equal(result.priceAsOf, '2026-12-23')
  const write = calls.find((call) => call.action === 'update')!.values as Record<string, unknown>
  assert.equal(write.price_origin, 'user_intake')
  assert.equal(write.price_as_of, '2026-12-23')
  const gelesen = planpunktAus({ ...original, price_origin: 'user_intake', price_as_of: '2026-12-23' }) as PlanpunktMitPreisnachweis
  assert.equal(gelesen.priceAsOf, '2026-12-23')
})

test('P13 Verlustfreie zukünftige Gastübernahme bleibt gesperrt', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  assert.throws(() => alsNutzlast(reise), PreiszeitpunktUebernahmeFehler)
})

test('P14 Bearbeitung derselben Original-ID', () => {
  const reise = reiseMit()
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, edit(original, { priceOrigin: 'user_intake', priceAsOf: '2026-12-23' }), undefined, undefined, undefined, VERTRAG)
  assert.equal(next.days[0]!.items[0]!.id, original.id)
})

test('P15 Fehlende Felder erhalten vorhandene Werte', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, edit(original), undefined, undefined, undefined, VERTRAG)
  const punkt = next.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceOrigin, 'user_intake')
  assert.equal(punkt.priceAsOf, '2026-12-23')
})

test('P16 Explizite Leerwerte und Löschabsichten', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, edit(original, { priceOrigin: 'user_intake', priceAsOf: null }), undefined, undefined, undefined, VERTRAG)
  assert.equal((next.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf, null)
})

test('P17 Keine inkompatiblen Schreibversuche ohne Vertrag', () => {
  const zurueck = speicher()
  try {
    const basis = gastreiseSpeichern(aufenthaltFixture())
    const original = basis.days[0]!.items[0]!
    assert.throws(() => gastPlanpunktBearbeiten(basis, original, edit(original, { priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })), new RegExp(PREISZEITPUNKT_GESPERRT))
    assert.throws(() => gastreiseSpeichern(reiseMit({ priceOrigin: 'user_intake' })), new RegExp(PREISZEITPUNKT_GESPERRT))
  } finally { zurueck() }
})

test('P18 Geschützte Anbieterpreise bleiben unverändert', () => {
  const reise = aufenthaltFixture()
  const stay = reise.days[1]!.items[0]!
  assert.equal(stay.priceAmount, 300)
  assert.throws(() => punktAendern(reise, stay, {
    art: 'inhalt', dayId: stay.dayId, inhalt: { kind: 'stay', title: stay.title, note: stay.note, startsOn: stay.startsOn, startsAt: stay.startsAt, endsOn: stay.endsOn, endsAt: stay.endsAt, priceOrigin: 'user_intake', priceAsOf: '2026-12-23' },
  }, undefined, undefined, undefined, VERTRAG))
  assert.equal(reise.days[1]!.items[0]!.priceAmount, 300)
})

test('P19 Buchungsstatus und Referenzen unverändert', () => {
  const reise = reiseMit({ bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: '2026-12-09T10:00:00.000Z' })
  const original = reise.days[0]!.items[0]!
  const next = punktAendern(reise, original, { art: 'platzierung', dayId: original.dayId }, undefined, undefined, undefined, VERTRAG)
  assert.equal(next.days[0]!.items[0]!.bookingStatus, 'booked')
  assert.equal(next.days[0]!.items[0]!.bookingSource, 'user')
  assert.equal(next.days[0]!.items[0]!.externalRef, original.externalRef)
})

test('P20 True Trip Cost ohne Doppelzählung', () => {
  const reise = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const bild = kostenbild(reise)
  assert.equal(bild.posten.filter((posten) => posten.id === 'ferry').length, 1)
  assert.equal(gespeicherterPreis(reise.days[0]!.items[0]!).art, 'preis')
})

test('P21 Unterschiedliche Währungen unverändert getrennt', () => {
  const bild = kostenbild(reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' }))
  assert.deepEqual(bild.summen.map((summe) => summe.waehrung).sort(), ['CHF', 'EUR'])
})

test('P22 Budgetdifferenz unverändert', () => {
  const ohne = aufenthaltFixture()
  ohne.budgetAmount = 800
  const mit = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  mit.budgetAmount = 800
  assert.deepEqual(kostenbild(ohne).budget, kostenbild(mit).budget)
})

test('P23 Reiseänderung und What-if erhalten Preisnachweise', () => {
  const vorher = reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' })
  const nachher = { ...vorher, title: 'WORK TEST geändert' }
  const erhalten = kommerziellErhalten(vorher, nachher)
  const punkt = erhalten.days[0]!.items[0]! as PlanpunktMitPreisnachweis
  assert.equal(punkt.priceOrigin, 'user_intake')
  assert.equal(punkt.priceAsOf, '2026-12-23')
})

test('P24 Rücknahme, Retry und Revisionskonflikt', () => {
  const zurueck = speicher()
  try {
    const basis = gastreiseSpeichern(aufenthaltFixture())
    const original = basis.days[0]!.items[0]!
    const gespeichert = gastPlanpunktBearbeiten(basis, original, edit(original, { priceOrigin: 'user_intake', priceAsOf: '2026-12-23' }), undefined, undefined, undefined, undefined, VERTRAG)
    assert.throws(() => gastPlanpunktBearbeiten(basis, original, edit(original, { priceOrigin: 'user_intake', priceAsOf: '2026-12-22' }), undefined, undefined, undefined, undefined, VERTRAG), /geändert|neu/i)
    const retry = gastreiseLadenNach(gespeichert.id)!
    assert.equal((retry.days[0]!.items[0]! as PlanpunktMitPreisnachweis).priceAsOf, '2026-12-23')
  } finally { zurueck() }
})

test('P25 Keine falsche Live-Preis- oder Verfügbarkeitsaussage', () => {
  const texte = [
    herkunftAnzeige({ art: 'nutzerangabe', quelle: 'user_intake' }),
    herkunftAnzeige({ art: 'anbieter_belegt', retrievedAt: '2026-12-20T09:15:00Z', sourceKind: 'persisted_snapshot' }),
    zeitpunktAnzeige(preisnachweisLesen(ferry({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' }))),
  ].join(' ')
  assert.doesNotMatch(texte, /aktueller Preis|live|verfügbar|jetzt buchbar/i)
})

test('P26 SQL-/TypeScript-Validierungsparität', () => {
  const sql = readFileSync('scripts/db/preiszeitpunkt-herkunft-1/price-origin-time.CANDIDATE.sql', 'utf8')
  assert.match(sql, /user_intake/)
  assert.match(sql, /manual/)
  assert.match(sql, /price_as_of/)
  assert.equal(preiszeitpunktLesen('2026-12-23').art, 'datum')
  assert.equal(preiszeitpunktLesen('2026-12-20T09:15:00Z').art, 'zeitpunkt')
  assert.equal(preiszeitpunktLesen('2026-02-31').art, 'ungueltig')
  assert.equal(preiszeitpunktLesen('2026-02-29').art, 'ungueltig')
  assert.equal(preiszeitpunktLesen('2024-02-29').art, 'datum')
  assert.match(sql, /when 2 then/)
  assert.doesNotMatch(sql, /create (or replace )?function/i)
})

test('P27 Kompatibilität mit allen vorbereiteten Speicherverträgen', () => {
  const sql = readFileSync('scripts/db/preiszeitpunkt-herkunft-1/price-origin-time.CANDIDATE.sql', 'utf8')
  assert.doesNotMatch(sql, /create or replace function public.reise_anlegen/)
  assert.doesNotMatch(sql, /flug_route_itinerary_metadata/)
  assert.doesNotMatch(readFileSync('scripts/db/flugnummer-segment-1/flight-number.CANDIDATE.sql', 'utf8'), /price_origin/)
  assert.doesNotMatch(readFileSync('scripts/db/endpunkt-zeitzonen-1/endpoint-timezones.CANDIDATE.sql', 'utf8'), /price_origin/)
  assert.doesNotMatch(readFileSync('scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql', 'utf8'), /price_origin/)
})

test('P28 Ältere Clients und Bestandsschutz', () => {
  const gelesen = reiseLesen(aufenthaltFixture())
  assert.ok(gelesen)
  assert.equal((gelesen!.days[0]!.items[0] as PlanpunktMitPreisnachweis).priceOrigin, undefined)
  const zurueck = speicher()
  try {
    const basis = gastreiseSpeichern(reiseMit({ priceOrigin: 'user_intake', priceAsOf: '2026-12-23' }), undefined, undefined, undefined, undefined, VERTRAG)
    const ohneFeld = { ...basis, title: 'WORK TEST Titel' }
    const erhalten = gastreiseSpeichern(ohneFeld)
    assert.equal((erhalten.days[0]!.items[0] as PlanpunktMitPreisnachweis).priceAsOf, '2026-12-23')
  } finally { zurueck() }
})

test('P29 Keine automatische Aktivierung durch Build', () => {
  assert.doesNotMatch(readFileSync('components/trips/PlanpunktEditor.tsx', 'utf8'), /vorbereiteterPreiszeitpunktvertrag/)
  assert.doesNotMatch(readFileSync('components/trips/GastArbeitsbereich.tsx', 'utf8'), /vorbereiteterPreiszeitpunktvertrag|preiszeitpunktvertrag/)
  assert.doesNotMatch(readFileSync('lib/trips/aktionen.ts', 'utf8'), /vorbereiteterPreiszeitpunktvertrag/)
  assert.equal(readFileSync('scripts/db/preiszeitpunkt-herkunft-1/price-origin-time.CANDIDATE.sql', 'utf8').includes('NOT INSTALLED'), true)
})

test('P30 Keine Providerrequests oder neuen Kosten', () => {
  const quelle = readFileSync('lib/trips/preiszeitpunkt-herkunft.ts', 'utf8')
  assert.doesNotMatch(quelle, /fetch\(|duffel|viator|stripe|openai/i)
  assert.doesNotMatch(quelle, /commercial-provenance\/persistenz|commercial-provenance\/pruefen/)
  assert.doesNotMatch(quelle, /Date\.now\(/)
  assert.doesNotMatch(readFileSync('package.json', 'utf8'), /preiszeitpunkt/)
})
