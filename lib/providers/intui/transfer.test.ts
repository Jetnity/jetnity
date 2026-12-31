import assert from 'node:assert/strict'
import { test } from 'node:test'

import { MOBILITY_SUCHE_GRENZEN } from '@/lib/mobility/domain'
import { mobilityProviderAus } from '@/lib/mobility/factory'
import { providerOpsUsagePolicyAusProvider } from '@/lib/provider-ops/usage-policy'
import { intuiPort } from './server'
import { transferErgebnisLesen, transferSucheSchema, type TransferErgebnis, type TransferSuche } from './vertrag'

const suche: TransferSuche = {
  originName: 'Testort A', destinationName: 'Testort B',
  date: '2028-02-29', pickupTime: '08:05', travellers: 2,
}

// Ausschliesslich Jetnity-Testdaten. Keine Aussage über Intui-Angebote.
const beispiel = {
  id: 'synthetisch-1', title: ' Testfahrt A ',
  preis: { betrag: 12.34, waehrung: ' chf ', basis: 'pro_fahrzeug' },
}

function synthetischeSuche(eingabe: unknown): TransferErgebnis {
  const gelesen = transferSucheSchema.safeParse(eingabe)
  if (!gelesen.success) return { status: 'invalid', options: [] }
  const passt = (Object.keys(suche) as (keyof TransferSuche)[]).every(k => gelesen.data[k] === suche[k])
  return transferErgebnisLesen(passt ? [beispiel] : [])
}

test('PREPARED_DISABLED bleibt vor jeder Eingabe gesperrt, ohne Anfrage oder Buchung', async t => {
  const netz = t.mock.method(globalThis, 'fetch', () => assert.fail('Netzwerkzugriff'))
  const manipuliert = new Proxy({ ...suche, aktiv: true, consent: true }, {
    get: () => assert.fail('Gesperrter Port liest Eingaben'),
  })
  assert.equal(mobilityProviderAus(), null)
  assert.deepEqual(Object.keys(intuiPort).sort(), ['status', 'suchen', 'usagePolicy'])
  assert.equal(intuiPort.status, 'PREPARED_DISABLED')
  assert.equal(Reflect.set(intuiPort, 'status', 'aktiv'), false)
  for (const anfrage of [suche, manipuliert]) {
    assert.deepEqual(await intuiPort.suchen(anfrage), {
      status: 'unavailable', grund: 'PREPARED_DISABLED', options: [],
    })
  }
  assert.equal(netz.mock.callCount(), 0)
})

test('Ungeprüfte Rechte bleiben gesperrt, ohne Frist oder Attributionsannahme', () => {
  assert.equal(Reflect.set(intuiPort.usagePolicy, 'cacheClass', 'short_search'), false)
  assert.equal(Reflect.set(intuiPort, 'usagePolicy', {}), false)
  assert.deepEqual(providerOpsUsagePolicyAusProvider(intuiPort), {
    cacheClass: 'forbidden', persistClass: 'forbidden', attributionRequired: null, displayNotice: null,
  })
  assert.deepEqual(intuiPort.usagePolicy, providerOpsUsagePolicyAusProvider(intuiPort))
})

test('Testsuche ohne Cookies und Nutzerkonto erhält lokale Zeit und trennt CHF von der Zahlung', () => {
  const eingabe = { ...suche, originName: ' Testort A ' }
  assert.deepEqual(transferSucheSchema.parse(eingabe), suche)
  assert.deepEqual(synthetischeSuche(eingabe), {
    status: 'ok',
    options: [{
      id: 'synthetisch-1', title: 'Testfahrt A', mode: 'transfer',
      preis: { betrag: 12.34, waehrung: 'CHF', basis: 'pro_fahrzeug' },
      anzeigeWunsch: 'CHF', waehrungsabgleich: 'matched', zahlungswaehrung: null,
    }],
  })
})

test('Alle fünf Suchwerte bestimmen den Testtreffer, eine leere Suche ist kein Fehler', () => {
  for (const variante of [
    { originName: 'Testort C' }, { destinationName: 'Testort C' },
    { date: '2028-03-01' }, { pickupTime: '00:00' }, { travellers: 1 },
    { pickupTime: '23:59' }, { travellers: MOBILITY_SUCHE_GRENZEN.reisende.max },
  ]) {
    assert.deepEqual(synthetischeSuche({ ...suche, ...variante }), { status: 'empty', options: [] })
  }
})

test('Pflichtfelder ohne Defaults, keine unmöglichen Termine, Zusatzdaten oder Freigaben', () => {
  for (const feld of Object.keys(suche)) {
    assert.equal(synthetischeSuche({ ...suche, [feld]: undefined }).status, 'invalid')
  }
  for (const fehler of [
    { originName: ' ' }, { destinationName: '' }, { destinationName: ' TESTORT A ' },
    { date: '2027-02-29' }, { date: null }, { date: '2028-2-9' },
    { pickupTime: '24:00' }, { pickupTime: '12:60' }, { pickupTime: '8:05' }, { pickupTime: '08:05Z' },
    { travellers: 0 }, { travellers: 1.5 }, { travellers: '2' },
    { travellers: MOBILITY_SUCHE_GRENZEN.reisende.max + 1 },
    { email: 'test' }, { tripId: 'intern' }, { consent: true }, { aktiv: true },
  ]) {
    assert.deepEqual(synthetischeSuche({ ...suche, ...fehler }), { status: 'invalid', options: [] })
  }
})

test('Fremdwährung, ungeklärte Preisbasis und fehlender Preis bleiben unterscheidbar', () => {
  const euro = { betrag: 9.87, waehrung: 'EUR', basis: 'pro_person' }
  const ergebnis = transferErgebnisLesen([
    { ...beispiel, preis: euro },
    { ...beispiel, id: 'synthetisch-2', preis: null },
    { ...beispiel, id: 'synthetisch-3', preis: { ...euro, basis: 'ungeklaert' } },
    { ...beispiel, id: 'synthetisch-4', preis: { ...euro, basis: 'gesamt' } },
  ])
  assert.equal(ergebnis.status, 'ok')
  const [person, fehlend, offen, gesamt] = ergebnis.options
  assert.deepEqual(person.preis, euro)
  assert.equal(person.waehrungsabgleich, 'mismatch')
  assert.equal(fehlend.preis, null)
  assert.equal(fehlend.waehrungsabgleich, 'unknown')
  assert.equal(offen.preis?.basis, 'ungeklaert')
  assert.equal(gesamt.preis?.basis, 'gesamt')
  assert.ok(ergebnis.options.every(t => t.zahlungswaehrung === null))
})

test('Ungültige Beträge, Währungen und Preisbasen liefern keine verwertbaren Treffer', () => {
  for (const preis of [
    ...[-1, NaN, Infinity, '12.34', null].map(betrag => ({ ...beispiel.preis, betrag })),
    ...['', 'ZZZ', 'Fr.', null].map(waehrung => ({ ...beispiel.preis, waehrung })),
    { ...beispiel.preis, basis: 'unbekannter Tarif' },
    { betrag: 10, waehrung: 'CHF' }, { betrag: 10 }, { waehrung: 'EUR' },
    { ...beispiel.preis, zahlungswaehrung: 'CHF' },
  ]) {
    assert.deepEqual(transferErgebnisLesen([{ ...beispiel, preis }]), { status: 'error', options: [] })
  }
})

test('Keine Teilübernahme bei fehlerhaften Testdaten, Buchungszielen oder doppelten IDs', () => {
  for (const daten of [
    null, {}, [null], [{ ...beispiel, title: ' ' }], [{ ...beispiel, id: '' }],
    [beispiel, { ...beispiel, id: ' synthetisch-1 ' }],
    [beispiel, { ...beispiel, id: 'synthetisch-2', bookingUrl: 'test' }],
    [{ ...beispiel, affiliate: true }], [{ ...beispiel, live: true }],
    Array.from({ length: MOBILITY_SUCHE_GRENZEN.angebote + 1 }, (_, i) => ({ ...beispiel, id: String(i) })),
  ]) {
    assert.deepEqual(transferErgebnisLesen(daten), { status: 'error', options: [] })
  }
})
