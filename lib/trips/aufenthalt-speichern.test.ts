import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aufenthaltFixture } from './aufenthalt-fixture'
import { aufenthaltTeile } from './aufenthalt'
import { reisedatenLesen } from './manuelle-reisedaten'
import { gastreiseSpeichern, gastreiseLadenNach, gastPlanpunktAnlegen, gastPlanpunktBearbeiten, gastBuchungsstatusSetzen, zurUebernahme } from './gastspeicher'
import { allePlanpunkte } from './trip-plan-integrated/manual'

// The same persisted guest graph used by the real UI, including fresh-read conflict protection.
test('Gast: manuelle Fähre und Mietwagen speichern, erneut lesen, bearbeiten; gleiche IDs in der Kontoübernahme', () => {
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const ablage = new Map<string, string>()
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
    getItem: (key: string) => ablage.get(key) ?? null,
    setItem: (key: string, value: string) => ablage.set(key, value), removeItem: (key: string) => ablage.delete(key),
  } } })
  try {
    let reise = aufenthaltFixture(); reise.days[0]!.items = []
    reise = gastreiseSpeichern(reise)
    reise = gastPlanpunktAnlegen(reise, { dayId: 'day-1', kind: 'transfer', title: 'TEST Nachtfähre', note: null,
      startsOn: '2026-12-09', startsAt: '20:00', endsOn: '2026-12-10', endsAt: '07:00', clientRef: '00000000-0000-4000-8000-000000000001',
      reisedaten: { ...reisedatenLesen(), mobilityMode: 'ferry', originName: 'Ancona', destinationName: 'Split', connectionRef: 'TEST', priceAmount: 75, priceCurrency: 'EUR' },
    })
    reise = gastreiseLadenNach(reise.id)!
    const original = allePlanpunkte(reise).find(p => p.id === 'item-00000000-0000-4000-8000-000000000001')!
    assert.ok(original); assert.equal(original.connectionRef, 'TEST')
    const aenderung = { art: 'inhalt' as const, dayId: original.dayId, inhalt: {
      kind: original.kind, title: original.title, note: 'Synthetische Nutzerangabe', startsOn: original.startsOn,
      startsAt: '21:00', endsOn: original.endsOn, endsAt: original.endsAt,
      reisedaten: { ...reisedatenLesen(original), priceAmount: 0 },
    } }
    const alt = reise
    reise = gastPlanpunktBearbeiten(reise, original, aenderung)
    assert.throws(() => gastPlanpunktBearbeiten(alt, original, aenderung), /geändert|neu/i)
    reise = gastreiseLadenNach(reise.id)!
    assert.equal(aufenthaltTeile(reise, 'stage-a', 'day-1').teile.weiterreisen[0]?.item.id, original.id)
    assert.equal(aufenthaltTeile(reise, 'stage-b', 'day-2').teile.ankommen[0]?.item.priceAmount, 0)
    reise = gastPlanpunktAnlegen(reise, { dayId: 'day-2', kind: 'rental_car', title: 'TEST Mietwagen', note: null,
      startsOn: '2026-12-10', startsAt: null, endsOn: '2026-12-13', endsAt: null, clientRef: '00000000-0000-4000-8000-000000000002',
      reisedaten: { ...reisedatenLesen(), originName: 'Split Bahnhof', destinationName: 'Zagreb Bahnhof', rentalSupplier: 'TEST', priceAmount: 40, priceCurrency: 'CHF' },
    })
    reise = gastBuchungsstatusSetzen(reise, original.id, true)
    reise = gastreiseLadenNach(reise.id)!
    const gebucht = allePlanpunkte(reise).find(p => p.id === original.id)!
    assert.equal(gebucht.bookingStatus, 'booked'); assert.equal(gebucht.bookingSource, 'user')
    assert.throws(() => gastPlanpunktBearbeiten(reise, gebucht, aenderung), /Detailansicht/)
    assert.equal(allePlanpunkte(reise).find(p => p.id === 'item-00000000-0000-4000-8000-000000000002')?.destinationName, 'Zagreb Bahnhof')
    const transfer = zurUebernahme()
    assert.ok(JSON.stringify(transfer).includes('Zagreb Bahnhof'))
    assert.ok(JSON.stringify(transfer).includes('00000000-0000-4000-8000-000000000001'))
    assert.equal(allePlanpunkte(reise).filter(p => p.id === original.id).length, 1)
  } finally {
    if (vorher) Object.defineProperty(globalThis, 'window', vorher)
    else Reflect.deleteProperty(globalThis, 'window')
  }
})
