import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

import { kanonisch } from '@/lib/reiseaenderung/direct/bestaetigung'
import { gastreiseAendern, gastreiseSpeichern, gastspeicherLaden, VeralteteFassungFehler } from '@/lib/trips/gastspeicher'
import { beispiel } from '@/scripts/workspace-rp06-reihenfolge-prep-1/beispiel'
import { ordnungsauftrag } from './auftrag'
import { folgeAnwenden, vorbereiteteTagesfolge, type Tagesfolge } from './folge'
import { gastReihenfolge } from './gast'
import { neuOrdnen } from './modell'

const tag = 'day-3'
const ids = ['boot', 'meer', 'stadt', 'markt']
const aktiv = 'jetnity:reise:v3'
const vorher = Object.getOwnPropertyDescriptor(globalThis, 'window')
afterEach(() => {
  if (vorher) Object.defineProperty(globalThis, 'window', vorher)
  else Reflect.deleteProperty(globalThis, 'window')
})

function gast() {
  const ablage = new Map<string, string>()
  const stand = { stumm: false, lesefehler: false, writes: 0 }
  const localStorage = {
    getItem(k: string) {
      if (stand.lesefehler) throw new Error('Lesefehler')
      return ablage.get(k) ?? null
    },
    setItem(k: string, wert: string) {
      assert.equal(k, aktiv)
      stand.writes++
      if (!stand.stumm) ablage.set(k, wert)
    },
    removeItem() { assert.fail('Unerwartete Löschung') },
  }
  Object.assign(globalThis, { window: { localStorage } })
  const start = beispiel()
  Object.assign(start.days[2]!.items[0]!, { kind: 'flight', priceAmount: 340, priceCurrency: 'CHF' })
  // Eine Neuanlage dieses Preises ist gesperrt. Für die Bestandsschutzprobe
  // liegt die synthetische Buchung bereits vor dem ersten echten Lesen vor.
  assert.throws(() => gastreiseSpeichern(start), /Gesamtpreise/)
  ablage.set(aktiv, JSON.stringify(start))
  const basis = gastspeicherLaden().aktiv!
  stand.writes = 0
  return { basis, stand, ablage }
}

test('Speichern und Inverse verwenden ausschliesslich die aktive Gastreise', async () => {
  const { basis, stand, ablage } = gast()
  const erfolg = await ordnungsauftrag(basis, tag, ids)!.ausfuehren(gastReihenfolge)
  assert.ok(erfolg.ok && erfolg.ruecknahme)
  const neu = gastspeicherLaden().aktiv!
  assert.equal(neu.revision, basis.revision + 1)
  assert.deepEqual(neu.days[2]!.items.map(p => p.id), ids)
  assert.deepEqual(neu.days[2]!.items[0], basis.days[2]!.items[0])
  assert.ok((await erfolg.ruecknahme.ausfuehren(gastReihenfolge)).ok)
  assert.equal(stand.writes, 2)
  assert.deepEqual(gastspeicherLaden().aktiv?.days, basis.days)
  assert.deepEqual([...ablage.keys()], [aktiv])
})

test('Unbestätigter Schreibversuch bleibt bei Wiederholung rein lesend', async () => {
  const { basis, stand } = gast()
  const auftrag = ordnungsauftrag(basis, tag, ids)!
  stand.stumm = true
  const versuch = await auftrag.ausfuehren(gastReihenfolge)
  assert.ok(!versuch.ok && versuch.art === 'ungewiss')
  stand.stumm = false
  assert.equal((await auftrag.ausfuehren(gastReihenfolge)).ok, false)
  assert.equal(stand.writes, 1)
  assert.deepEqual(gastspeicherLaden().aktiv, basis)
})

test('Verlorene Bestätigung nach echtem Schreiben wird ohne zweiten Schreibversuch nachgelesen', async () => {
  const { basis, stand } = gast()
  const auftrag = ordnungsauftrag(basis, tag, ids)!
  const versuch = await auftrag.ausfuehren({
    ...gastReihenfolge,
    async schreiben(wunsch) {
      await gastReihenfolge.schreiben(wunsch)
      stand.lesefehler = true
      throw new Error('Antwort verloren')
    },
  })
  assert.ok(!versuch.ok && versuch.art === 'ungewiss')
  stand.lesefehler = false
  const ok = await auftrag.ausfuehren(gastReihenfolge)
  assert.ok(ok.ok && ok.ruecknahme)
  assert.equal(stand.writes, 1)
})

test('Unlesbar, Reise gewechselt, zwischenzeitliche Buchung oder veraltete Revision lassen den Speicher unverändert', async () => {
  const { basis, stand, ablage } = gast()
  const auftrag = ordnungsauftrag(basis, tag, ids)!
  stand.lesefehler = true
  const fehler = await auftrag.ausfuehren(gastReihenfolge)
  assert.ok(!fehler.ok && fehler.art === 'unverfuegbar')
  stand.lesefehler = false
  const gebucht = structuredClone(basis)
  Object.assign(gebucht.days[2]!.items[1]!, { kind: 'flight', bookingStatus: 'booked', bookingSource: 'user' })
  for (const andererStand of [{ ...basis, id: 'trip-andere' }, { ...basis, revision: basis.revision + 1 }, gebucht]) {
    ablage.set(aktiv, JSON.stringify(andererStand))
    const ergebnis = await auftrag.ausfuehren(gastReihenfolge)
    assert.ok(!ergebnis.ok && ergebnis.art === 'konflikt')
    assert.equal(stand.writes, 0)
    assert.equal(ablage.get(aktiv), JSON.stringify(andererStand))
  }
})

test('Der synchrone Gastvertrag sperrt JSON, Mutationswechsel, Seiteneffekte und Änderungen direkt vor dem Schreiben', () => {
  const { basis, stand, ablage } = gast()
  const mutationId = 'b'.repeat(64)
  const folge: Tagesfolge = { vertrag: vorbereiteteTagesfolge, mutationId, ids, tagId: tag,
    stand: kanonisch(basis), ziel: kanonisch(neuOrdnen(basis, tag, ids)) }
  const eingabe = { tripId: basis.id, mutationId, basisRevision: basis.revision, operationen: [],
    manuelleNacharbeit: { tagesfolge: folge } }
  assert.equal(folgeAnwenden(basis, folge, 'a'.repeat(64)), null)
  assert.throws(() => gastreiseAendern(JSON.parse(JSON.stringify(eingabe))), VeralteteFassungFehler)
  assert.throws(() => gastreiseAendern({ ...eingabe, kennung: () => 'injektion' }), VeralteteFassungFehler)
  ablage.set(aktiv, JSON.stringify({ ...basis, title: 'Anderer Tab' }))
  assert.throws(() => gastreiseAendern(eingabe), VeralteteFassungFehler)
  assert.equal(stand.writes, 0)
})
