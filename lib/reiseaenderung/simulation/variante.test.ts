import { strict as assert } from 'node:assert'
import test from 'node:test'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { manuellSpeichern } from '../direct/speichern'
import { varianteAusprobieren } from './variante'

const seed = 'beef0000-0000-4000-8000-000000000000'
const reise = () => ({ ...aufenthaltFixture(), party: [] })
const sim = (basis: ReturnType<typeof aufenthaltFixture> = reise(), eingabe = { budgetAmount: 800 }) =>
  varianteAusprobieren(basis, eingabe, seed, 'guest')

test('B02–B07, B13, B18–B21, B26: identische lokale Operationen auf isoliertem Bestand', async () => {
  const basis = reise(), original = structuredClone(basis)
  for (const eingabe of [
    { startDate: '2026-12-10' }, { duration: 8 }, { duration: 4 },
    { stages: [{ id: 'stage-b', days: 5 }] },
    { verteilung: [{ id: 'stage-a', days: 1 }, { id: 'stage-b', days: 5 }, { id: 'stage-c', days: 0 }] },
    { startDate: '2026-12-10', duration: 8, budgetAmount: 800 },
  ]) {
    const a = await varianteAusprobieren(basis, eingabe, seed, 'guest')
    const b = await varianteAusprobieren(basis, eingabe, seed, 'account')
    assert(a.ok, !a.ok && a.meldung || '')
    assert(b.ok, !b.ok && b.meldung || '')
    assert.deepEqual(a.bericht, b.bericht)
    assert.deepEqual(basis, original)
    assert.equal(a.vorschau.nachher.revision, basis.revision)
    assert.deepEqual(a.vorschau.nachher.party, basis.party)
    assert.equal(a.bericht.einreiseNeuPruefen, true)
    if (eingabe.duration) assert.equal(a.vorschau.nachher.days.length, eingabe.duration)
    if (eingabe.verteilung) assert.deepEqual(a.vorschau.nachher.days.map(d => d.id), basis.days.map(d => d.id))
  }
})

test('B08/B25/B27: ungültige Kombinationen, Ersatzgraph, Ortsabfrage und Grenzen abweisen', async () => {
  for (const input of [{ duration: 8, verteilung: [{ id:'stage-a', days: 2 }] }, { nachher: reise() },
    { neuerStopp: { ortId:'geonames:123', tage:2, nachEtappeId:null } }, { stages: [{ id:'fremd', days: 3 }] }]) {
    assert.equal((await varianteAusprobieren(reise(), input, seed, 'guest')).ok, false)
  }
  const a = reise()
  a.days.push(a.days[0]!)
  assert.equal((await sim(a)).ok, false)
  const b = reise()
  b.days[0]!.items = Array.from({ length: 300 }, (_, i) => ({ ...b.days[0]!.items[0]!, id: 'p'+i }))
  assert.equal((await sim(b)).ok, false)
})

test('B14–B18: mehrere Segmente, Rückweg, wiederholter Besuch, offene Kosten und Budget', async () => {
  const basis = aufenthaltFlugFixture()
  const result = await sim(basis)
  assert(result.ok)
  assert.equal(result.bericht.einreiseNeuPruefen, false)
  assert.equal(result.bericht.nachher.kosten.posten.length, 1)
  assert.equal(result.bericht.nachher.kosten.summen[0]!.gesamt, 600)
  assert.equal(result.bericht.nachher.besuche.filter(b => b.stage.id === 'stage-a').length, 2)
  assert.equal(result.bericht.nachher.kosten.budget?.betrag, 800)
  assert.deepEqual(result.bericht.preisdifferenzen, [])
})

test('B23: gleiche Revision und gleichzeitig fremd geändertes Budget, auch bei gleichem Zielwert', async () => {
  const basis = reise(), r = await sim(basis)
  assert(r.ok)
  const saved = await manuellSpeichern(r.vorschau.anfrage, {
    lesen: async () => ({ ...basis, budgetAmount: 799 }),
    schreiben: async () => { assert.fail('keine Mutation erlaubt') },
  })
  assert(!saved.ok)
  assert.equal(saved.art, 'konflikt')
})
