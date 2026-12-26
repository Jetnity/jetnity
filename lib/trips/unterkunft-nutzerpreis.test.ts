import { vorbereiteterPreisvertrag, type PlanpunktMitNutzerpreis } from './unterkunft-nutzerpreis'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { alsNutzlast } from '@/lib/trips/abbildung'
import { kostenbild } from '@/lib/trips/kostenbild'
import { reiseLesen } from '@/lib/trips/schema'
import { gespeicherteKosten } from '@/lib/trips/trip-plan-integrated/day'
import { varianteAusprobieren } from '@/lib/reiseaenderung/simulation/variante'

function reiseMitPreis(amountMinor = 30_000, currency = 'CHF') {
  const trip = aufenthaltFixture()
  const stay = trip.days[1]!.items[0]!
  const userStayPrice = { version: 1, source: 'user', scope: 'stay_total', amountMinor, currency } as const
  const item = { ...stay, priceAmount: null, priceCurrency: null, userStayPrice }
  trip.days[1]!.items = [item]
  return { trip, item }
}

test('Drei Nächte, eine Original-ID, ein eigener Gesamtpreis', () => {
  const { trip, item } = reiseMitPreis()
  trip.ohneTag.push({ ...item })
  assert.equal(kostenbild(trip).summen.find(s => s.waehrung === 'CHF')?.gesamt, 300)
  assert.equal(gespeicherteKosten(trip, item.dayId).totals[0]?.amount, 300)
})

test('Explizite Null bleibt im Gastgraph und unterscheidet sich von fehlend', () => {
  const { trip, item } = reiseMitPreis(0, 'EUR')
  const reload = reiseLesen(JSON.parse(JSON.stringify(trip)))!
  assert.deepEqual(reload.days[1]!.items[0]!.userStayPrice, item.userStayPrice)
  assert.equal(kostenbild(reload).posten.find(p => p.id === item.id)?.betrag, 0)
  delete reload.days[1]!.items[0]!.userStayPrice
  assert.ok(kostenbild(reload).ohnePreis.some(p => p.id === item.id))
})

test('Gemischte Anbieter- und Nutzerpreise werden aus der Summe ausgeschlossen', () => {
  const { trip, item } = reiseMitPreis()
  trip.days[1]!.items = [{ ...item, priceAmount: 90, priceCurrency: 'EUR' }]
  const bild = kostenbild(trip)
  assert.equal(bild.ungueltig, 1)
  assert.equal(bild.posten.some(p => p.id === item.id), false)
})

test('Gastübernahme hält vor der alten, verlustbehafteten Nutzlast an', () => {
  assert.throws(() => alsNutzlast(reiseMitPreis().trip), /Unterkunftspreis/)
})

test('Budgetvariante bewertet beide Seiten mit derselben Nutzerangabe', async () => {
  const { trip } = reiseMitPreis()
  const result = await varianteAusprobieren(trip, { budgetAmount: 800 }, '12345678-6789-4567-8123-456789012345', 'guest')
  assert.ok(result.ok)
  for (const seite of [result.bericht.vorher, result.bericht.nachher]) {
    assert.equal(seite.kosten.posten.find(p => p.id === 'stay')?.betrag, 300)
  }
})

test('Betrag und Währung bilden einen geschlossenen, versionierten Nutzervertrag', async () => {
  const { preisEingabe, nutzerpreisSchema } = await import('./unterkunft-nutzerpreis')
  assert.deepEqual(preisEingabe('', ''), { ok: true, preis: null })
  for (const [wert, code, feld] of [['', 'CHF', 'betrag'], ['0', '', 'waehrung'], ['10', '12!', 'waehrung'],
    ['-2', 'CHF', 'betrag'], ['Infinity', 'CHF', 'betrag'], ['1e2', 'CHF', 'betrag'], ['1.0001', 'CHF', 'betrag'],
    ['10000000000', 'CHF', 'betrag']]) {
    const r = preisEingabe(wert!, code!)
    assert.ok(!r.ok)
    assert.equal(r.feld, feld)
    assert.match(r.meldung, /Bitte|Gesamtbetrag/)
  }
  for (const [text, minor] of [['0', 0], ['4,09', 409], ['9999999999.99', 999999999999]] as const) {
    const r = preisEingabe(text, 'chf')
    assert.ok(r.ok && r.preis)
    assert.equal(r.preis.amountMinor, minor)
    assert.equal(r.preis.currency, 'CHF')
    for (const change of [{ version: 2 }, { source: 'provider' }, { scope: 'per_night' }, { amountMinor: NaN },
      { amountMinor: 0.1 }, { priceConfirmed: true }, { bookingStatus: 'booked' }]) {
      assert.equal(nutzerpreisSchema.safeParse({ ...r.preis, ...change }).success, false)
    }
  }
})

test('Gastadapter: Vorschau, Abbrechen, zweimal bestätigen, neu laden, ändern und entfernen', async () => {
  const { SCHLUESSEL, gastPlanpunktBearbeiten, gastreiseSpeichern, gastreiseLadenNach } = await import('./gastspeicher')
  const { gastreisenUebernehmen } = await import('./uebernahme')
  const { punktAendern } = await import('./trip-plan-integrated/manual')
  const { trip, item } = reiseMitPreis()
  const preis = item.userStayPrice
  const ohne: PlanpunktMitNutzerpreis = { ...item }
  delete ohne.userStayPrice
  trip.days[1]!.items = [ohne]
  const bytes = new Map([[SCHLUESSEL.aktiv as string, JSON.stringify(trip)]])
  let writes = 0
  const old = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
    getItem: (key: string) => bytes.get(key) ?? null,
    setItem: (key: string, val: string) => { writes++; bytes.set(key, val) },
    removeItem: (key: string) => { writes++; bytes.delete(key) },
  } } })
  const edit = (userStayPrice: typeof preis | null) => ({ art: 'inhalt', dayId: item.dayId, inhalt: {
    kind: 'stay', title: item.title, note: null, startsOn: item.startsOn, endsOn: item.endsOn, startsAt: null, userStayPrice,
  } })
  try {
    const basis = gastreiseLadenNach(trip.id)!
    const original = basis.days[1]!.items[0]!
    const proposal = punktAendern(basis, original, edit(preis), vorbereiteterPreisvertrag)
    assert.throws(() => gastreiseSpeichern(proposal), /Unterkunftspreis/)
    assert.throws(() => gastPlanpunktBearbeiten(basis, original, edit(preis)), /Unterkunftspreis/)
    for (const kind of ['activity', 'note', 'transfer', 'rental_car', 'flight'] as const) {
      const anderer = { ...original, kind }
      assert.throws(() => punktAendern({ ...basis, ohneTag: [anderer], days: [] }, anderer,
        { ...edit(preis), dayId: null, inhalt: { ...edit(preis).inhalt, kind } }, vorbereiteterPreisvertrag))
    }
    assert.equal(writes, 0)
    gastPlanpunktBearbeiten(basis, original, edit(preis), vorbereiteterPreisvertrag)
    assert.throws(() => gastPlanpunktBearbeiten(basis, original, edit(preis), vorbereiteterPreisvertrag), /geändert/)
    assert.equal(writes, 1)
    const reload = gastreiseLadenNach(trip.id)!
    assert.equal(reload.revision, basis.revision + 1)
    assert.deepEqual(reload.days[1]!.items[0]!.userStayPrice, preis)
    const saved = bytes.get(SCHLUESSEL.aktiv)
    let kontoWrites = 0
    const adoption = await gastreisenUebernehmen(async () => { kontoWrites++; return { ok: true, wert: 'unused' } })
    assert.equal(adoption.art, 'fehler')
    assert.equal(kontoWrites, 0)
    assert.equal(bytes.get(SCHLUESSEL.aktiv), saved)
    assert.equal(writes, 1)
    const changed = gastPlanpunktBearbeiten(reload, reload.days[1]!.items[0]!, edit({ ...preis, amountMinor: 0 }), vorbereiteterPreisvertrag)
    assert.equal(changed.days[1]!.items[0]!.userStayPrice?.amountMinor, 0)
    const removed = gastPlanpunktBearbeiten(changed, changed.days[1]!.items[0]!, edit(null), vorbereiteterPreisvertrag)
    assert.equal(Object.hasOwn(removed.days[1]!.items[0]!, 'userStayPrice'), false)
    assert.equal(writes, 3)
    assert.equal(removed.revision, basis.revision + 3)
  } finally {
    if (old) Object.defineProperty(globalThis, 'window', old)
    else Reflect.deleteProperty(globalThis, 'window')
  }
})

test('Datumsvariante, Audit und Change Impact erhalten die Herkunft und den offenen Preisstand', async () => {
  const { preisEinordnung } = await import('@/lib/reiseaenderung/direct/buchungs-hinweise')
  const { directChanges } = await import('@/lib/reiseaenderung/change-impact-foundation-v1/changes')
  const { trip, item } = reiseMitPreis()
  const vorher = JSON.stringify(trip)
  for (const quelle of ['guest', 'account'] as const) {
    const v = await varianteAusprobieren(trip, { startDate: '2026-12-10' }, '12345678-6789-4567-8123-456789012345', quelle)
    assert.ok(v.ok)
    for (const seite of [v.bericht.vorher, v.bericht.nachher]) {
      assert.match(seite.audit.sections.find(s => s.domain === 'costs')!.detail, /300/)
      assert.ok(seite.audit.notChecked.some(grenze => /beim Anbieter gilt:.*Preis/.test(grenze)), 'der Preisstand bleibt offen')
      assert.equal(seite.kosten.posten.find(p => p.id === item.id)?.quelle, 'nutzer')
    }
    assert.deepEqual(v.bericht.preisdifferenzen, [])
  }
  assert.equal(JSON.stringify(trip), vorher)
  const aenderung = directChanges(trip, reiseMitPreis(31_000).trip)
  assert.ok(aenderung.changes.some(c => c.id === item.id && c.fields.includes('userStayPrice')))
  assert.match(preisEinordnung(item), /Eigener Gesamtpreis.*300 CHF.*verlässlicher Preisstand.*nicht vor/)
})

test('Produkteditor hat keinen Preis-Intake; isolierter Editor nur für bearbeitbare Original-Unterkünfte', async () => {
  const { createElement } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { default: Editor } = await import('@/components/trips/PlanpunktEditor')
  const { trip, item } = reiseMitPreis()
  const props = { reise: trip, item, tagId: item.dayId!, generation: 1, onAnlegen: async () => null,
    onAbbrechen: () => {}, onFertig: () => {}, operationAktuell: () => true, operationBeginnen: () => 1 }
  const render = (p: Parameters<typeof Editor>[0]) => renderToStaticMarkup(createElement(Editor, p))
  assert.doesNotMatch(render(props), /data-preisfeld/)
  assert.match(render({ ...props, preisvertrag: vorbereiteterPreisvertrag }), /Eigener Unterkunftspreis/)
  for (const change of [{ kind: 'note' as const }, { bookingStatus: 'booked' as const }, { provider: 'TEST' },
    { externalRef: 'TEST' }, { bookingUrl: 'https://example.invalid' }, { priceAmount: 0, priceCurrency: 'EUR' }]) {
    assert.doesNotMatch(render({ ...props, item: { ...item, ...change }, preisvertrag: vorbereiteterPreisvertrag }), /data-preisfeld/)
  }
})
