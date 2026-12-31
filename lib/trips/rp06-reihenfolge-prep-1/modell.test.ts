import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bedeutung, fingerprint } from '@/lib/reiseaenderung/direct/bestaetigung'
import { RUECKNAHME_FRIST_MS } from '@/lib/reiseaenderung/direct/rueckgaengig'
import { aenderungAlsNutzlast } from '@/lib/reiseaenderung/nutzlast'
import { tagesTimelineAbleiten } from '@/lib/trips/trip-timeline-core-1'
import { ordnungsauftrag, positionenSpeichern, type Reisezugriff } from '@/scripts/workspace-rp06-reihenfolge-prep-1/auftrag'
import { beispiel, testzugriff } from '@/scripts/workspace-rp06-reihenfolge-prep-1/beispiel'
import { einordnen, neuOrdnen, tagesordnung } from '@/scripts/workspace-rp06-reihenfolge-prep-1/modell'
import type { Trip } from '@/types/trips'

const tag = 'day-3'
const alt = ['boot', 'stadt', 'markt', 'meer']
const neu = ['boot', 'markt', 'meer', 'stadt']
const punkte = (r: Trip) => r.days[2]!.items
const anzeige = (r: Trip) => tagesTimelineAbleiten(punkte(r)).flatMap(g => g.punkte.map(p => p.punkt.id))

test('Alle sechs Folgen über einzeln einfügbare Plätze erreichbar, auch bei gleichen Titeln und Lücken', () => {
  const reise = beispiel()
  for (const p of punkte(reise)) p.title = 'Ausflug'
  const quelle = structuredClone(reise)
  const plan = tagesordnung(reise, tag)!
  assert.deepEqual(plan.ids, alt)
  const folgen = new Set<string>()
  for (let von = 1; von <= 3; von++) for (let nach = 1; nach <= 3; nach++) {
    const ids = einordnen(plan, alt, von, nach)
    folgen.add(ids.join())
    const ziel = neuOrdnen(reise, tag, ids)
    if (von === nach) { assert.equal(ziel, null); continue }
    assert.ok(ziel)
    assert.deepEqual(anzeige(ziel), ids)
    assert.deepEqual(punkte(ziel).map(p => p.position), [1, 4, 7, 12])
    for (const punkt of punkte(ziel)) {
      const original = punkte(quelle).find(p => p.id === punkt.id)!
      assert.deepEqual({ ...punkt, position: original.position }, original)
    }
    assert.deepEqual(neuOrdnen(ziel, tag, alt), quelle)
    assert.equal(ziel.days[1], reise.days[1])
    assert.equal(ziel.ohneTag, reise.ohneTag)
  }
  const umgekehrt = einordnen(plan, neu, 1, 2)
  assert.deepEqual(umgekehrt, ['boot', 'meer', 'markt', 'stadt'])
  folgen.add(umgekehrt.join())
  assert.equal(folgen.size, 6)
  assert.deepEqual(reise, quelle)
})

test('Lokale Zeitachse führt, auch bei unsortiertem Graphen. Gleichstand erlaubt, Zeitwechsel gesperrt', () => {
  const reise = beispiel()
  punkte(reise).reverse()
  for (const p of punkte(reise)) if (['stadt', 'markt'].includes(p.id)) p.startsAt = '08:30'
  const plan = tagesordnung(reise, tag)!
  assert.deepEqual(plan.ids, ['stadt', 'markt', 'boot', 'meer'])
  const wunsch = ['markt', 'stadt', 'boot', 'meer']
  assert.deepEqual(anzeige(neuOrdnen(reise, tag, wunsch)!), wunsch)
  assert.equal(neuOrdnen(reise, tag, ['meer', 'markt', 'boot', 'stadt']), null)
  assert.equal(einordnen(plan, plan.ids, 0, 3), plan.ids)
  assert.equal(plan.reihen[3]!.grund, 'Kein weiterer freier Platz')
})

test('Geschützte Plätze werden übersprungen und bleiben in Graph und Zeitleiste exakt erhalten', () => {
  for (const schutz of [
    { bookingStatus: 'booked', bookingSource: 'user' }, { bookingSource: 'user' }, { bookingConfirmedAt: '2026-12-01' },
    { kind: 'flight' }, { provider: 'test' }, { externalRef: 'test' }, { bookingUrl: 'https://test.invalid/' },
    { priceAmount: 0, priceCurrency: 'CHF' }, { stageId: 'stage-c' }, { startsOn: '2026-12-10' }, { endsOn: '2026-12-12' },
    { kind: 'transfer', arrivalTimeZone: 'Europe/Zurich' }, { kind: 'transfer', departureTimeZone: 'Europe/Zagreb' },
    { kind: 'transfer', mobilityMode: 'car' }, { priceOrigin: 'user' }, { priceAsOf: '2026-12-01' },
  ]) {
    const reise = beispiel()
    const fest = Object.assign(punkte(reise)[2]!, schutz)
    const plan = tagesordnung(reise, tag)!
    assert.ok(plan.reihen[2]!.grund, JSON.stringify(schutz))
    assert.equal(neuOrdnen(reise, tag, neu), null)
    assert.equal(einordnen(plan, alt, 2, 1), alt)
    assert.equal(einordnen(plan, alt, 1, 2), alt)
    const ziel = neuOrdnen(reise, tag, einordnen(plan, alt, 1, 3))!
    assert.deepEqual(anzeige(ziel), ['boot', 'meer', 'markt', 'stadt'])
    assert.equal(punkte(ziel)[2], fest)
  }
})

test('Keine Änderung bei Zusatzfeldern statt IDs, Duplikaten, fremden Tagen, ungültigen Zeitwerten oder unklaren Plätzen', () => {
  const reise = beispiel()
  for (const ids of [[], alt, alt.slice(1), [...neu, 'ferry'], ['boot', 'stadt', 'stadt', 'meer'],
    ['boot', 'stay', 'markt', 'stadt'], ['meer', 'stadt', 'markt', 'boot'], ['boot', 'meer', 'markt', { id: 'stadt' }]]) {
    assert.equal(neuOrdnen(reise, tag, ids as string[]), null)
  }
  assert.equal(neuOrdnen(reise, 'day-2', neu), null)
  assert.equal(tagesordnung(reise, 'unbekannt'), null)
  assert.deepEqual(tagesordnung(reise, 'day-4')!.ids, [])
  assert.equal(tagesordnung({ ...reise, revision: 1_000_000_000 }, tag), null)
  for (const patch of [{ position: 4 }, { position: undefined }, { position: 0 }, { dayId: 'day-2' }, { id: 'ferry' }, { startsAt: '25:61' }]) {
    const kopie = structuredClone(reise)
    Object.assign(punkte(kopie)[2]!, patch)
    assert.equal(neuOrdnen(kopie, tag, neu), null)
  }
})

test('Bestehende RPC-Nutzlast erhält nur geänderte Positionen. Keine Handels-, Buchungs- oder Zeitzonenfelder', () => {
  const reise = beispiel()
  const ziel = neuOrdnen(reise, tag, neu)!
  const payload = (graph: Trip) => aenderungAlsNutzlast(graph, 'a'.repeat(64), reise.revision) as {
    days: { items: { id: string; position: number }[] }[]
  }
  const soll = payload(reise)
  const items = soll.days[2]!.items
  soll.days[2]!.items = neu.map((id, i) => ({ ...items.find(p => p.id === id)!, position: items[i]!.position }))
  assert.deepEqual(payload(ziel), soll)
  assert.doesNotMatch(JSON.stringify(soll), /booking|price_amount|provider|time_zone/)
})

test('Eine Bestätigung bei Doppelklick, unabhängiger Readback, nur eine bestätigte Inverse', async () => {
  const basis = beispiel()
  const port = testzugriff(basis)
  const ids = [...neu]
  const auftrag = ordnungsauftrag(basis, tag, ids)!
  ids.reverse()
  const [ergebnis, zweiterKlick] = await Promise.all([auftrag.ausfuehren(port.zugriff), auftrag.ausfuehren(port.zugriff)])
  assert.equal(zweiterKlick, ergebnis)
  assert.equal(port.anzahl(), 1)
  assert.ok(ergebnis.ok && ergebnis.ruecknahme)
  assert.deepEqual(anzeige(ergebnis.reise), neu)
  assert.equal(ergebnis.reise.revision, basis.revision + 1)
  assert.equal(ergebnis.ruecknahme.bis, Date.parse(ergebnis.reise.updatedAt) + RUECKNAHME_FRIST_MS)
  const undo = await ergebnis.ruecknahme.ausfuehren(port.zugriff)
  assert.ok(undo.ok && !undo.ruecknahme)
  assert.equal(bedeutung(undo.reise), bedeutung(basis))
  assert.equal(undo.reise.revision, basis.revision + 2)
  assert.notEqual(undo.reise.lastMutationId, ergebnis.reise.lastMutationId)
  assert.equal((await auftrag.ausfuehren(port.zugriff)).ok, false)
  assert.equal(port.anzahl(), 2)
})

test('Nach verlorener Antwort bleibt die Nachprüfung rein lesend, bis einschliesslich Rücknahmefrist', async () => {
  const basis = beispiel()
  const port = testzugriff(basis, 'verloren')
  const auftrag = ordnungsauftrag(basis, tag, neu)!
  const eins = await auftrag.ausfuehren(port.zugriff)
  assert.ok(!eins.ok && eins.art === 'ungewiss')
  const zwei = await auftrag.ausfuehren(port.zugriff)
  assert.ok(zwei.ok && zwei.ruecknahme)
  assert.equal(port.anzahl(), 1)
  const rueck = zwei.ruecknahme
  for (const jetzt of [rueck.bis! + 1, NaN, 0]) {
    const r = await rueck.ausfuehren({ ...port.zugriff, jetzt: () => jetzt })
    assert.ok(!r.ok && r.art === 'eingabe')
  }
  assert.equal(port.anzahl(), 1)
  assert.ok((await rueck.ausfuehren({ ...port.zugriff, jetzt: () => rueck.bis! })).ok)
})

test('Fremder, fehlender oder konkurrierender Stand verhindert Schreiben und Rücknahme', async () => {
  const basis = beispiel()
  const port = testzugriff(basis)
  const auftrag = ordnungsauftrag(basis, tag, neu)!
  for (const aktuell of [null, { ...basis, id: 'fremd' }, { ...basis, revision: 2 }, { ...basis, title: 'Anders' }]) {
    const r = await auftrag.ausfuehren({ ...port.zugriff, lesen: async () => aktuell })
    assert.ok(!r.ok && r.art === 'konflikt')
  }
  assert.equal(port.anzahl(), 0)
  const ok = await auftrag.ausfuehren(port.zugriff)
  assert.ok(ok.ok && ok.ruecknahme)
  const geaendert = structuredClone(ok.reise)
  punkte(geaendert)[1]!.bookingStatus = 'booked'
  const r = await ok.ruecknahme.ausfuehren({ ...port.zugriff, lesen: async () => geaendert })
  assert.ok(!r.ok && r.art === 'konflikt')
  assert.equal(port.anzahl(), 1)
})

test('Weder Schreibantwort noch falsche Revision, Mutation oder Graphbedeutung allein bestätigen den Erfolg', async () => {
  const basis = beispiel()
  for (const patch of [{ revision: 3 }, { lastMutationId: 'andere' }, { title: 'unerwartet' }]) {
    const port = testzugriff(basis)
    const auftrag = ordnungsauftrag(basis, tag, neu)!
    const r = await auftrag.ausfuehren({ ...port.zugriff, lesen: async id => {
      const stand = await port.zugriff.lesen(id)
      return port.anzahl() ? { ...stand!, ...patch } : stand
    } })
    assert.ok(!r.ok && r.art === 'konflikt' && !r.ruecknahme)
    assert.equal(port.anzahl(), 1)
  }
})

test('Nur IDs und Prüfdaten an den Empfänger. Zusätzliche Felder, Abweichungen und veraltete Basis scheitern vor dem Schreiben', async () => {
  const basis = beispiel()
  const port = testzugriff(basis)
  const nachrichten: Parameters<Reisezugriff['schreiben']>[0][] = []
  await ordnungsauftrag(basis, tag, neu)!.ausfuehren({
    ...port.zugriff, schreiben: async wunsch => { nachrichten.push(wunsch); return { konflikt: true } },
  })
  const wunsch = nachrichten[0]!
  assert.deepEqual(Object.keys(wunsch).sort(), ['basisRevision', 'ids', 'nachher', 'seed', 'standHash', 'tagId', 'tripId', 'vorher', 'zurueck'])
  const speicher = { lesen: port.zugriff.lesen, schreiben: async () => assert.fail('Unzulässiger Schreibversuch') }
  for (const patch of [{ trip: basis }, { bookingStatus: 'booked' }, { ids: alt }, { ids: [1, 2] }, { standHash: '0'.repeat(64) },
    { tripId: 'fremd' }, { basisRevision: 4 }, { tagId: 'day-1' }, { zurueck: true }, { nachher: 'b'.repeat(64) }]) {
    assert.deepEqual(await positionenSpeichern({ ...wunsch, ...patch }, speicher), { konflikt: true })
  }
  const inzwischen = structuredClone(basis)
  punkte(inzwischen)[1]!.rowVersion = '2026-12-30T07:00:00Z'
  assert.deepEqual(await positionenSpeichern(wunsch, { ...speicher, lesen: async () => inzwischen }), { konflikt: true })
})

test('Auch mit korrekt neu berechnetem Zielhash kann die Rücknahme nur die echte Vorfolge wiederherstellen', async () => {
  const basis = beispiel()
  const port = testzugriff(basis)
  const erfolg = await ordnungsauftrag(basis, tag, neu)!.ausfuehren(port.zugriff)
  assert.ok(erfolg.ok && erfolg.ruecknahme)
  const nachrichten: Parameters<Reisezugriff['schreiben']>[0][] = []
  await erfolg.ruecknahme.ausfuehren({
    ...port.zugriff, schreiben: async wunsch => { nachrichten.push(wunsch); return { konflikt: true } },
  })
  const wunsch = nachrichten[0]!
  const ids = ['boot', 'meer', 'stadt', 'markt']
  const nachher = await fingerprint(bedeutung(neuOrdnen(erfolg.reise, tag, ids)!))
  const speicher = { lesen: port.zugriff.lesen, schreiben: async () => assert.fail('Unerlaubte Rücknahme') }
  assert.ok((await positionenSpeichern({ ...wunsch, ids, nachher }, speicher)).konflikt)
  assert.ok((await positionenSpeichern({ ...wunsch, seed: crypto.randomUUID() }, speicher)).konflikt)
  const spaet = Date.parse(erfolg.reise.updatedAt) + RUECKNAHME_FRIST_MS + 1
  assert.ok((await positionenSpeichern(wunsch, { ...speicher, jetzt: () => spaet })).konflikt)
  assert.equal(port.anzahl(), 1)
})
