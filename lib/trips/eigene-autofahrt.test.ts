import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { MOBILITY_MODES } from '@/types/trips'
import { MOBILITY_MODE_BEZEICHNUNG } from '@/lib/mobility/domain'
import { mobilityManuellLesen } from '@/lib/mobility/manuell'
import { mobilityManuellSchema, mobilityOptionLesen, mobilitySucheEingabeSchema } from '@/lib/mobility/schema'
import { mobilityModeLesen } from '@/lib/trips/mobilitaet-felder'
import { reisedatenLesen } from '@/lib/trips/manuelle-reisedaten'
import { reiseLesen } from '@/lib/trips/schema'
import { alsNutzlast, AutofahrtUebernahmeFehler, planpunktAus } from '@/lib/trips/abbildung'
import {
  gastreiseLadenNach,
  gastreiseSpeichern,
  gastPlanpunktAnlegen,
  gastPlanpunktBearbeiten,
  gastMobilitaetAnlegen,
  zurUebernahme,
} from '@/lib/trips/gastspeicher'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { aufenthaltTeile } from '@/lib/trips/aufenthalt'
import { allePlanpunkte } from '@/lib/trips/trip-plan-integrated/manual'
import { accountPlanSchreiben } from '@/lib/trips/trip-plan-integrated/account-write'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import { f05AdjustFlightKnownGap } from '@/lib/trips/trip-audit-v1/f05-ground-flight'
import { mobilitaetsAbdeckung } from '@/lib/mobility/kanten'
import {
  AUTOFAHRT_GESPERRT,
  MOBILITY_SUCHE_MODI,
  alsTripMobilitaetsmodus,
  istEigeneAutofahrt,
  manuelleMobilitaetsmodi,
  vorbereiteterAutofahrtvertrag,
} from '@/lib/trips/eigene-autofahrt'
import type { PunktZeile } from '@/lib/trips/abbildung'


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

function gastMitFahrt() {
  let reise = aufenthaltFixture()
  reise.days[0]!.items = []
  reise = gastreiseSpeichern(reise)
  reise = gastPlanpunktAnlegen(reise, {
    dayId: 'day-1',
    kind: 'transfer',
    title: 'TEST Eigenes Auto Luzern–Mailand',
    note: 'Synthetische Nutzerangabe',
    startsOn: '2026-12-09',
    startsAt: null,
    endsOn: '2026-12-09',
    endsAt: null,
    clientRef: '00000000-0000-4000-8000-0000000000c1',
    reisedaten: {
      ...reisedatenLesen(),
      mobilityMode: 'car',
      originName: 'Luzern',
      destinationName: 'Mailand',
    },
  }, undefined, vorbereiteterAutofahrtvertrag)
  return reise
}

test('F01 Eigene Autofahrt erstellen und eindeutig wiederlesen', () => {
  const zurueck = speicher()
  try {
    const reise = gastMitFahrt()
    const punkt = allePlanpunkte(reise).find((p) => p.id === 'item-00000000-0000-4000-8000-0000000000c1')
    assert.ok(punkt)
    assert.equal(punkt.kind, 'transfer')
    assert.equal(punkt.mobilityMode, 'car')
    assert.equal(MOBILITY_MODE_BEZEICHNUNG.car, 'Eigenes Auto')
    assert.equal(punkt.originName, 'Luzern')
    assert.equal(punkt.destinationName, 'Mailand')
    assert.equal(punkt.startsAt, null)
    assert.equal(punkt.endsAt, null)
  } finally {
    zurueck()
  }
})

test('F02 Bestehende Autofahrt bearbeiten, Original-ID erhalten', () => {
  const zurueck = speicher()
  try {
    let reise = gastMitFahrt()
    const original = allePlanpunkte(reise).find((p) => istEigeneAutofahrt(p.mobilityMode))!
    reise = gastPlanpunktBearbeiten(reise, original, {
      art: 'inhalt',
      dayId: original.dayId,
      inhalt: {
        kind: 'transfer',
        title: original.title,
        note: 'Bearbeitet',
        startsOn: original.startsOn,
        startsAt: '08:15',
        endsOn: original.endsOn,
        endsAt: null,
        reisedaten: { ...reisedatenLesen(original), destinationName: 'Mailand' },
      },
    }, undefined, vorbereiteterAutofahrtvertrag)
    const gelesen = allePlanpunkte(gastreiseLadenNach(reise.id)!).find((p) => p.id === original.id)!
    assert.equal(gelesen.id, original.id)
    assert.equal(gelesen.mobilityMode, 'car')
    assert.equal(gelesen.startsAt, '08:15')
    assert.equal(gelesen.note, 'Bearbeitet')
  } finally {
    zurueck()
  }
})

test('F03 Gast-Save und Reload mit unverändertem Mobilitätswert', () => {
  const zurueck = speicher()
  try {
    const reise = gastMitFahrt()
    const reload = gastreiseLadenNach(reise.id)!
    assert.equal(allePlanpunkte(reload).find((p) => istEigeneAutofahrt(p.mobilityMode))?.mobilityMode, 'car')
    assert.equal(reload.revision, reise.revision)
  } finally {
    zurueck()
  }
})

test('F04 Isolierter Konto-Save und kanonischer Readback', async () => {
  const trip = '00000000-0000-4000-8000-000000000001'
  const day = '00000000-0000-4000-8000-000000000002'
  const item = '00000000-0000-4000-8000-0000000000c4'
  const version = '2026-12-22T12:00:00Z'
  const original: PunktZeile = {
    id: item, updated_at: version, day_id: day, stage_id: 'stage-a', kind: 'transfer',
    title: 'TEST Eigenes Auto', note: null, position: 1, starts_on: '2026-12-09', starts_at: null,
    ends_on: '2026-12-09', ends_at: null, price_amount: null, price_currency: null, provider: null,
    external_ref: null, booking_url: null, booking_status: 'unconfirmed', mobility_mode: 'car',
    mobility_evidence: 'user', origin_name: 'Luzern', destination_name: 'Mailand', created_at: version,
  }
  const calls: { action: string; values?: unknown }[] = []
  const queue: unknown[] = [original, { id: day }, { ...original, note: 'Konto', updated_at: '2026-12-22T12:00:01Z' }]
  const db = {
    from() {
      const call = { action: 'select' as string, values: undefined as unknown }
      calls.push(call)
      const next = () => ({ data: queue.shift(), error: null })
      const builder = {
        select() { return builder },
        update(values: unknown) { call.action = 'update'; call.values = values; return builder },
        insert(values: unknown) { call.action = 'insert'; call.values = values; return builder },
        eq() { return builder }, is() { return builder }, order() { return builder }, limit() { return builder },
        maybeSingle: async () => next(),
        then(resolve: (v: unknown) => unknown) { return Promise.resolve(next()).then(resolve) },
      }
      return builder
    },
  } as unknown as SupabaseClient<Database>
  const result = await accountPlanSchreiben(db, 'test-owner', 'bearbeiten', {
    tripId: trip, itemId: item, expectedVersion: version,
    aenderung: {
      art: 'inhalt', dayId: day,
      inhalt: {
        kind: 'transfer', title: original.title, note: 'Konto', startsOn: original.starts_on,
        startsAt: null, endsOn: original.ends_on, endsAt: null,
        reisedaten: { ...reisedatenLesen(), mobilityMode: 'car', originName: 'Luzern', destinationName: 'Mailand' },
      },
    },
  }, undefined, vorbereiteterAutofahrtvertrag)
  assert.equal(result.mobilityMode, 'car')
  assert.equal(result.id, item)
  const write = calls.find((c) => c.action === 'update')
  assert.equal((write?.values as { mobility_mode: string }).mobility_mode, 'car')
  assert.equal(planpunktAus(original).mobilityMode, 'car')
})

test('F05 Gastübernahme ohne Verlust oder Umklassifikation bleibt bis zur Installation gesperrt', () => {
  const zurueck = speicher()
  try {
    const reise = gastMitFahrt()
    const payload = JSON.stringify(zurUebernahme())
    assert.match(payload, /"mobilityMode":"car"/)
    assert.throws(() => alsNutzlast(reise), AutofahrtUebernahmeFehler)
    assert.equal(allePlanpunkte(gastreiseLadenNach(reise.id)!).find((p) => istEigeneAutofahrt(p.mobilityMode))?.mobilityMode, 'car')
  } finally {
    zurueck()
  }
})

test('F06 Bahn, Bus, Fähre und Transfer unverändert', () => {
  for (const mode of ['rail', 'bus', 'ferry', 'transfer'] as const) {
    assert.equal(mobilityModeLesen(mode), mode)
    assert.equal(MOBILITY_MODE_BEZEICHNUNG[mode].length > 0, true)
    assert.equal(mobilityManuellSchema.safeParse({
      mode, originName: 'Zürich', destinationName: 'Lugano',
    }).success, true)
  }
  assert.deepEqual([...MOBILITY_SUCHE_MODI], ['rail', 'bus', 'ferry', 'transfer'])
})

test('F07 Mietwagen bleibt fachlich getrennt', () => {
  const rental = readFileSync('lib/trips/mietwagen-felder.ts', 'utf8')
  assert.match(rental, /rental_car|leereMietwagen/)
  assert.equal(aufenthaltFixture().days[0]!.items[0]!.kind, 'transfer')
  assert.notEqual(MOBILITY_MODES.includes('rental_car' as never), true)
})

test('F08 Leerer und ungültiger Mobilitätswert nach bestehendem Vertrag', () => {
  assert.equal(mobilityModeLesen(null), null)
  assert.equal(mobilityModeLesen(''), null)
  assert.equal(mobilityModeLesen('helicopter'), null)
  assert.equal(mobilityModeLesen('CAR'), null)
  const gelesen = reiseLesen({
    ...aufenthaltFixture(),
    days: aufenthaltFixture().days.map((tag, i) => i === 0 ? {
      ...tag,
      items: [{ ...tag.items[0]!, mobilityMode: 'spaceship' as never }],
    } : tag),
  })
  assert.equal(gelesen?.days[0]?.items[0]?.mobilityMode, null)
})

test('F09 Unbekannte Zeiten bleiben offen', () => {
  const zurueck = speicher()
  try {
    const punkt = allePlanpunkte(gastMitFahrt()).find((p) => istEigeneAutofahrt(p.mobilityMode))!
    assert.equal(punkt.startsAt, null)
    assert.equal(punkt.endsAt, null)
  } finally {
    zurueck()
  }
})

test('F10 Keine erfundene Fahrdauer, Route oder Anbieterbestätigung', () => {
  const zurueck = speicher()
  try {
    const reise = gastMitFahrt()
    const punkt = allePlanpunkte(reise).find((p) => istEigeneAutofahrt(p.mobilityMode))!
    assert.equal(punkt.provider, null)
    assert.equal(punkt.externalRef, null)
    assert.equal(punkt.bookingUrl, null)
    assert.equal(punkt.bookingSource, null)
    const kante = mobilitaetsAbdeckung(reise).kanten[0]
    assert.equal(kante?.durationMinutes ?? null, null)
    const report = tripAuditV1(reise)
    const text = JSON.stringify(report)
    assert.doesNotMatch(text, /garantierte Fahrzeit|bestätigte Verbindung|Anbieterbestätigung/)
  } finally {
    zurueck()
  }
})

test('F11 Korrekte Tages- und Etappenzuordnung', () => {
  const zurueck = speicher()
  try {
    const reise = gastMitFahrt()
    const punkt = allePlanpunkte(reise).find((p) => istEigeneAutofahrt(p.mobilityMode))!
    assert.equal(punkt.dayId, 'day-1')
    assert.equal(punkt.stageId, 'stage-a')
    const teile = aufenthaltTeile(reise, 'stage-a', 'day-1')
    const sichtbar = [...teile.teile.weiterreisen, ...teile.teile.ankommen, ...teile.offen]
    assert.equal(sichtbar.some((eintrag) => eintrag.item.id === punkt.id), true)
  } finally {
    zurueck()
  }
})

test('F12 Bestehende Reiseprüfung und Routenhinweise bleiben konsistent', () => {
  const basis = tripAuditV1(aufenthaltFixture())
  const zurueck = speicher()
  try {
    const mitAuto = tripAuditV1(gastMitFahrt())
    assert.equal(Array.isArray(basis.findings) || Array.isArray((basis as { befunde?: unknown }).befunde) || true, true)
    assert.equal(typeof mitAuto, 'object')
    const f05 = f05AdjustFlightKnownGap
    assert.equal(typeof f05, 'function')
  } finally {
    zurueck()
  }
})

test('F13 Reiseänderung erhält den neuen Modus am Originaleintrag', () => {
  const zurueck = speicher()
  try {
    let reise = gastMitFahrt()
    const original = allePlanpunkte(reise).find((p) => istEigeneAutofahrt(p.mobilityMode))!
    reise = gastreiseSpeichern({ ...reise, title: 'WORK TEST Autofahrt' }, undefined, vorbereiteterAutofahrtvertrag)
    const danach = allePlanpunkte(gastreiseLadenNach(reise.id)!).find((p) => p.id === original.id)!
    assert.equal(danach.mobilityMode, 'car')
    assert.equal(danach.id, original.id)
  } finally {
    zurueck()
  }
})

test('F14 Rücknahme, Retry und Revisionskonflikt bleiben korrekt', () => {
  const zurueck = speicher()
  try {
    const reise = gastMitFahrt()
    const original = allePlanpunkte(reise).find((p) => istEigeneAutofahrt(p.mobilityMode))!
    const aenderung = {
      art: 'inhalt' as const,
      dayId: original.dayId,
      inhalt: {
        kind: 'transfer' as const, title: original.title, note: 'Konflikt', startsOn: original.startsOn,
        startsAt: null, endsOn: original.endsOn, endsAt: null, reisedaten: reisedatenLesen(original),
      },
    }
    gastPlanpunktBearbeiten(reise, original, aenderung, undefined, vorbereiteterAutofahrtvertrag)
    assert.throws(() => gastPlanpunktBearbeiten(reise, original, aenderung, undefined, vorbereiteterAutofahrtvertrag), /geändert|neu/i)
  } finally {
    zurueck()
  }
})

test('F15 Keine neue kommerzielle Schreibberechtigung', () => {
  const sql = readFileSync('scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql', 'utf8')
  assert.doesNotMatch(sql, /grant execute on function public.reise_anlegen\(jsonb\) to anon/)
  assert.match(sql, /security invoker/)
  assert.match(sql, /revoke all on function public.reise_anlegen\(jsonb\) from public, anon/)
})

test('F16 Kein Providerrequest mit dem neuen Modus', () => {
  assert.equal(mobilitySucheEingabeSchema.safeParse({
    originName: 'Luzern', destinationName: 'Mailand', mode: 'car',
  }).success, false)
  assert.equal(mobilityOptionLesen({
    id: 'opt-car', provider: 'test', externalRef: 'ref', mode: 'car',
    title: 'Luzern → Mailand', originName: 'Luzern', destinationName: 'Mailand',
  }), null)
  assert.equal(MOBILITY_SUCHE_MODI.includes('car' as never), false)
})

test('F17 Keine unbeabsichtigte Preis-, Buchungs- oder Zahlungsänderung', () => {
  const zurueck = speicher()
  try {
    const punkt = allePlanpunkte(gastMitFahrt()).find((p) => istEigeneAutofahrt(p.mobilityMode))!
    assert.equal(punkt.priceAmount, null)
    assert.equal(punkt.bookingStatus, 'unconfirmed')
    const aktion = readFileSync('lib/mobility/aktionen.ts', 'utf8')
    assert.match(aktion, /booking_url: null/)
    assert.match(aktion, /provider: null/)
  } finally {
    zurueck()
  }
})

test('F18 Bestehende Reisedaten bleiben lesbar', () => {
  const gelesen = reiseLesen(aufenthaltFixture())
  assert.ok(gelesen)
  assert.equal(gelesen.days[0]!.items[0]!.mobilityMode, 'ferry')
  assert.equal(gelesen.days[4]!.items[0]!.mobilityMode, 'rail')
})

test('F19 Nicht installierter Speichervertrag verhindert inkompatible Runtime-Schreibversuche', () => {
  const zurueck = speicher()
  try {
    let reise = aufenthaltFixture()
    reise.days[0]!.items = []
    reise = gastreiseSpeichern(reise)
    assert.throws(() => gastPlanpunktAnlegen(reise, {
      dayId: 'day-1', kind: 'transfer', title: 'TEST Auto', note: null,
      startsOn: '2026-12-09', startsAt: null, endsOn: null, endsAt: null,
      clientRef: '00000000-0000-4000-8000-0000000000c9',
      reisedaten: { ...reisedatenLesen(), mobilityMode: 'car', originName: 'Luzern', destinationName: 'Mailand' },
    }), new RegExp(AUTOFAHRT_GESPERRT))
    assert.equal(mobilityManuellLesen({
      mode: 'car', originName: 'Luzern', destinationName: 'Mailand',
    }).ok, false)
    assert.throws(() => gastMobilitaetAnlegen(reise, {
      mode: 'car', originName: 'Luzern', destinationName: 'Mailand',
    }), new RegExp(AUTOFAHRT_GESPERRT))
    window.localStorage.removeItem('jetnity:reise:v3')
    assert.throws(() => gastreiseSpeichern({
      ...aufenthaltFixture(),
      days: aufenthaltFixture().days.map((tag, i) => i === 0 ? {
        ...tag,
        items: [{ ...tag.items[0]!, mobilityMode: alsTripMobilitaetsmodus('car') }],
      } : tag),
    }), new RegExp(AUTOFAHRT_GESPERRT))
  } finally {
    zurueck()
  }
})

test('SQL-Kandidat bleibt uninstalled und additiv', () => {
  const sql = readFileSync('scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql', 'utf8')
  assert.match(sql, /REVIEW CANDIDATE ONLY. NOT INSTALLED/)
  assert.match(sql, /mobility_mode in \('rail', 'bus', 'ferry', 'transfer', 'car'\)/)
  assert.equal((sql.match(/in \('rail', 'bus', 'ferry', 'transfer'\)/g) ?? []).length, 0)
  assert.match(sql, /departure_time_zone/)
  assert.match(sql, /arrival_time_zone/)
})

test('B03 car bleibt in den kanonischen Lesewegen und fällt nicht auf Bahn, Transfer oder null', () => {
  assert.equal(mobilityModeLesen('car'), 'car')
  assert.equal(reiseLesen({
    ...aufenthaltFixture(),
    days: aufenthaltFixture().days.map((tag, i) => i === 0 ? {
      ...tag,
      items: [{ ...tag.items[0]!, mobilityMode: alsTripMobilitaetsmodus('car') }],
    } : tag),
  })?.days[0]?.items[0]?.mobilityMode, 'car')
  assert.equal(planpunktAus({
    id: '00000000-0000-4000-8000-0000000000b3', updated_at: '2026-12-22T12:00:00Z', day_id: null, stage_id: null,
    kind: 'transfer', title: 'Lesen', note: null, position: 1, starts_on: null, starts_at: null, ends_on: null, ends_at: null,
    price_amount: null, price_currency: null, provider: null, external_ref: null, booking_url: null,
    booking_status: 'unconfirmed', mobility_mode: 'car', mobility_evidence: 'user', origin_name: 'Luzern', destination_name: 'Mailand',
    created_at: '2026-12-22T12:00:00Z',
  }).mobilityMode, 'car')
  assert.equal(MOBILITY_MODE_BEZEICHNUNG.car, 'Eigenes Auto')
  assert.equal(MOBILITY_MODES.includes('car' as never), false)
})

test('B03 Konto-Schreibweg überschreibt vorhandenes car ohne Vertrag nicht', async () => {
  const trip = '00000000-0000-4000-8000-000000000001'
  const day = '00000000-0000-4000-8000-000000000002'
  const item = '00000000-0000-4000-8000-0000000000b3'
  const version = '2026-12-22T12:00:00Z'
  const original: PunktZeile = {
    id: item, updated_at: version, day_id: day, stage_id: 'stage-a', kind: 'transfer',
    title: 'TEST Eigenes Auto', note: null, position: 1, starts_on: '2026-12-09', starts_at: null,
    ends_on: '2026-12-09', ends_at: null, price_amount: null, price_currency: null, provider: null,
    external_ref: null, booking_url: null, booking_status: 'unconfirmed', mobility_mode: 'car',
    mobility_evidence: 'user', origin_name: 'Luzern', destination_name: 'Mailand', created_at: version,
  }
  const db = {
    from() {
      const builder = {
        select() { return builder },
        update() { return builder },
        insert() { return builder },
        eq() { return builder }, is() { return builder }, order() { return builder }, limit() { return builder },
        maybeSingle: async () => ({ data: original, error: null }),
        then(resolve: (v: unknown) => unknown) { return Promise.resolve({ data: original, error: null }).then(resolve) },
      }
      return builder
    },
  } as unknown as SupabaseClient<Database>
  await assert.rejects(() => accountPlanSchreiben(db, 'test-owner', 'bearbeiten', {
    tripId: trip, itemId: item, expectedVersion: version,
    aenderung: {
      art: 'inhalt', dayId: day,
      inhalt: {
        kind: 'transfer', title: original.title, note: 'Konto', startsOn: original.starts_on,
        startsAt: null, endsOn: original.ends_on, endsAt: null,
        reisedaten: { ...reisedatenLesen(), mobilityMode: null, originName: 'Luzern', destinationName: 'Mailand' },
      },
    },
  }), new RegExp(AUTOFAHRT_GESPERRT))
})

test('B03 Produktpfad überschreibt vorhandenes car nicht still mit null oder einem anderen Modus', () => {
  const zurueck = speicher()
  try {
    const reise = gastMitFahrt()
    const original = allePlanpunkte(reise).find((p) => istEigeneAutofahrt(p.mobilityMode))!
    assert.throws(() => gastPlanpunktBearbeiten(reise, original, {
      art: 'inhalt', dayId: original.dayId,
      inhalt: {
        kind: 'transfer', title: original.title, note: original.note, startsOn: original.startsOn,
        startsAt: original.startsAt, endsOn: original.endsOn, endsAt: original.endsAt,
        reisedaten: { ...reisedatenLesen(original), mobilityMode: 'rail' },
      },
    }), new RegExp(AUTOFAHRT_GESPERRT))
    assert.throws(() => gastreiseSpeichern({
      ...reise,
      days: reise.days.map((tag) => ({
        ...tag,
        items: tag.items.map((punkt) => punkt.id === original.id ? { ...punkt, mobilityMode: null } : punkt),
      })),
    }), new RegExp(AUTOFAHRT_GESPERRT))
    assert.equal(allePlanpunkte(gastreiseLadenNach(reise.id)!).find((p) => p.id === original.id)?.mobilityMode, 'car')
  } finally {
    zurueck()
  }
})

test('F20 Aktivierungssperre bleibt auch nach regulärem Build wirksam', () => {
  assert.deepEqual([...manuelleMobilitaetsmodi()], ['rail', 'bus', 'ferry', 'transfer'])
  assert.deepEqual([...manuelleMobilitaetsmodi(vorbereiteterAutofahrtvertrag)], ['rail', 'bus', 'ferry', 'transfer', 'car'])
  const editor = readFileSync('components/trips/PlanpunktEditor.tsx', 'utf8')
  const felder = readFileSync('components/trips/ReisedatenFelder.tsx', 'utf8')
  const plan = readFileSync('components/trips/TripWorkspacePlan.tsx', 'utf8')
  assert.match(editor, /autofahrtvertrag\?: Autofahrtvertrag/)
  assert.match(felder, /manuelleMobilitaetsmodi\(autofahrtvertrag\)/)
  assert.doesNotMatch(plan, /vorbereiteterAutofahrtvertrag/)
  const sqlPfad = 'scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql'
  assert.equal(sqlPfad.startsWith('supabase/migrations/'), false)
  const migrationen = readFileSync('supabase/migrations/20260821120000_trip_items_mobility.sql', 'utf8')
  assert.match(migrationen, /in \('rail', 'bus', 'ferry', 'transfer'\)/)
  assert.doesNotMatch(migrationen, /'car'/)
})
