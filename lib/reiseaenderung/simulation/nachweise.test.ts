import assert from 'node:assert/strict'
import test from 'node:test'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { conflictFixture } from '@/scripts/direct-trip-editing-1/fixture'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import { kostenbild } from '@/lib/trips/kostenbild'
import type { Trip } from '@/types/trips'
import type { Zeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import { manuellSpeichern } from '../direct/speichern'
import { befundVergleich } from './befunde'
import { varianteAusprobieren } from './variante'

const seed = '12345678-6789-4567-8123-456789012345'
function stand(reise: Trip) {
  const zeit: { wert: Zeitpruefung | null } = { wert: null }
  const kosten = kostenbild(reise), audit = tripAuditV1(reise, undefined, { kosten, zeitGeprueft: z => { zeit.wert = z } })
  return { reise, kosten, audit, zeit: zeit.wert }
}

test('B01/B21/B28: keine Eingabe, wiederholte Varianten, kein Netzwerk oder Speicher, echte Befunde identisch', async () => {
  const basis = aufenthaltFixture(), vorher = structuredClone(basis), audit = stand(basis).audit
  const netz = globalThis.fetch
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis,'localStorage',{ configurable:true, get() { throw new Error('Speicherzugriff') } })
  globalThis.fetch = () => { throw new Error('Netzwerkzugriff') }
  try {
    assert.equal((await varianteAusprobieren(basis, {}, seed, 'guest')).ok, false)
    const a = await varianteAusprobieren(basis, { duration:8 }, seed, 'guest')
    assert(a.ok)
    assert.deepEqual(a, await varianteAusprobieren(basis, { duration:8 }, seed, 'guest'))
    assert.deepEqual(basis, vorher)
    assert.deepEqual(stand(basis).audit,audit)
  } finally {
    globalThis.fetch = netz
    if (storage) Object.defineProperty(globalThis,'localStorage',storage)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

test('B09/B10/B11: Termin des gebuchten Originals, neuer lokaler Verdacht und belegte Korrektur des Tageskonflikts', async () => {
  const basis = conflictFixture(), fix = basis.days[0]!.items[1]!
  const original = structuredClone(fix)
  const budget = await varianteAusprobieren(basis,{ budgetAmount: 1500 },seed,'guest')
  assert(budget.ok)
  assert(budget.bericht.befunde.some(z => z.urteil === 'vorhanden' && z.fund.refs.itemIds?.includes(fix.id)))
  const start = await varianteAusprobieren(basis,{ startDate:'2026-10-09' },seed,'guest')
  assert(start.ok)
  const termin = start.bericht.befunde.find(z => z.fund.id === JSON.stringify(['aufenthalt','termin',fix.id]))
  assert.equal(termin?.urteil,'behoben')
  const paar = start.bericht.befunde.find(z => z.fund.domain === 'time' && z.danach?.state === 'possible_conflict')
  assert.deepEqual(paar?.fund.refs.itemIds?.slice().sort(), ['fixed-transfer','item-1'])
  assert.equal(paar?.urteil,'offen', 'Ortszeiten beweisen keine neue absolute Überschneidung')
  assert.deepEqual(start.vorschau.nachher.days[0]!.items[1],original)
  const wieder = await varianteAusprobieren(start.vorschau.nachher,{startDate:'2026-10-07'},seed,'guest')
  assert(wieder.ok)
  assert.equal(wieder.bericht.befunde.find(z => z.fund.id === termin!.fund.id)?.urteil,'neu')
})

test('B03/B11/B12: offene Nächte vergleichen, schliessen und von unprüfbar unterscheiden', async () => {
  const basis = aufenthaltFixture()
  basis.stages = [basis.stages[1]!]
  basis.startDate = '2026-12-10'; basis.endDate = '2026-12-13'
  basis.days = basis.days.slice(1,5).map((d,i) => ({ ...d, dayIndex:i+1, items:d.items.filter(p => p.kind === 'stay') }))
  const r = await varianteAusprobieren(basis,{duration:6},seed,'guest')
  assert(r.ok)
  assert(r.bericht.befunde.some(z => z.urteil === 'neu' && 'naechte' in z.fund.evidence && z.fund.evidence.naechte === 2))
  const offen = structuredClone(basis)
  offen.days[0]!.items[0]!.endsOn = '2026-12-12'
  assert(befundVergleich(stand(offen),stand(basis)).some(z => z.urteil === 'behoben' && z.fund.domain === 'lodging'))
  const luecke = structuredClone(basis)
  luecke.days[0]!.items[0]!.endsOn = null
  const diff = befundVergleich(stand(offen),stand(luecke))
  assert(diff.some(z => z.urteil === 'offen' && z.fund.domain === 'lodging'))
  assert(!diff.some(z => z.urteil === 'behoben' && z.fund.domain === 'lodging'))
})

test('B17–B20: CHF/EUR, Null, unbekannter Preis und mehrere getrennte Personen', async () => {
  const basis = aufenthaltFixture()
  const zeit = { createdAt:basis.createdAt, updatedAt:basis.updatedAt }
  basis.travellers = 2
  basis.party = ['CH','HR'].map((land,i) => ({ ...zeit, id:'synthetisch-'+i, clientRef:'traveller:'+(i+1), label:null,
    residenceCountryCode:land, citizenships:[{...zeit,id:'land'+i,clientRef:'land'+i,countryCode:land}],
    documents:[{...zeit,id:'pass'+i,clientRef:'pass'+i,documentType:'passport',issuingCountryCode:land,
      citizenshipClientRef:'land'+i,expiresOn:'2030-12-31'}] }))
  const tag = basis.days[0]!
  tag.items.push({ ...tag.items[0]!, id:'preis-offen',priceAmount:null,priceCurrency:null })
  const r = await varianteAusprobieren(basis,{ startDate:'2026-12-10',budgetAmount:1000 },seed,'guest')
  assert(r.ok)
  assert.deepEqual(r.vorschau.nachher.party,basis.party)
  assert.equal(r.bericht.einreiseNeuPruefen,true)
  assert.deepEqual(r.bericht.nachher.kosten.summen.map(s => [s.waehrung,s.gesamt]),[['CHF',300],['EUR',75]])
  assert(r.bericht.nachher.kosten.posten.some(p => p.betrag === 0))
  assert.deepEqual(r.bericht.nachher.kosten.ohnePreis.map(p => p.id),['preis-offen'])
})

test('B22–B25: Übernahme, verlorene Antwort, Wiederholung und falsche Reise über isolierte Ports', async () => {
  for (const quelle of ['guest','account'] as const) {
    const basis = conflictFixture()
    const r = await varianteAusprobieren(basis,{startDate:'2026-10-09',budgetAmount:900},seed,quelle)
    assert(r.ok)
    let current = basis, writes = 0, reads = 0
    const ports = { quelle, lesen: async () => {
      if (++reads === 2) throw Error('Lesung unterbrochen')
      return current
    }, schreiben: async (trip:Trip, mutation:string, revision:number) => {
      writes++; current = {...trip,lastMutationId:mutation,revision:revision+1}
      throw Error('Antwort verloren')
    }}
    const request = r.vorschau.anfrage
    const first = await manuellSpeichern(request, ports)
    assert(!first.ok && first.art === 'ungewiss')
    const again = await manuellSpeichern(request,ports)
    assert(again.ok)
    assert.equal(writes,1)
    assert.deepEqual(again.reise.days,r.vorschau.nachher.days)
    assert.equal(again.reise.budgetAmount,900)
    const fremd = await manuellSpeichern(request,{...ports,lesen:async () => ({...basis,id:'andere-reise'})})
    assert(!fremd.ok && fremd.art === 'sitzung')
    assert.equal(writes,1)
  }
})

test('B27: 30 explizite Zeitintervalle begrenzen die Ausgabe und lassen keine Entwarnung zu', async () => {
  const basis = conflictFixture(), tag = basis.days[0]!, p = tag.items[0]!
  tag.items = Array.from({ length: 30 }, (_, i) => ({...p, id:'test-'+i, position:i+1}))
  const v = await varianteAusprobieren(basis,{budgetAmount:900},seed,'guest')
  assert(v.ok)
  assert(v.bericht.begrenzt)
  assert(v.bericht.befunde.length <= 400)
  assert(v.bericht.befunde.every(z => z.urteil === 'offen'))
})

test('Gleiches Budgetproblem erhält anhand vergleichbarer CHF-Beträge Richtung und Ausmass', async () => {
  const basis = aufenthaltFixture()
  for (const d of basis.days) for (const p of d.items) p.priceCurrency = 'CHF'
  basis.budgetAmount = 200
  for (const [budgetAmount,urteil] of [[100,'verschaerft'],[250,'verbessert'],[500,'behoben']] as const) {
    const r = await varianteAusprobieren(basis,{budgetAmount},seed,'guest')
    assert(r.ok)
    assert.equal(r.bericht.budgetDifferenz,budgetAmount-200)
    assert.deepEqual(r.bericht.preisdifferenzen,[])
    assert.equal(r.bericht.befunde.find(z => z.fund.id === 'kosten:budget')?.urteil,urteil)
  }
})

test('B04–B06: Kürzung zeigt betroffene Leistungen, längerer Aufenthalt verschiebt Folgeaufenthalt, Verteilung erhält Tages-IDs', async () => {
  const basis = aufenthaltFixture()
  const kurz = await varianteAusprobieren(basis,{duration:3},seed,'guest')
  assert(kurz.ok)
  assert(kurz.bericht.befunde.some(z => z.urteil === 'neu' && z.fund.refs.itemIds?.includes('train')))
  assert(kurz.vorschau.nachher.ohneTag.some(p => p.id === 'train' && p.startsOn === '2026-12-13'))
  const lang = await varianteAusprobieren(basis,{stages:[{id:'stage-b',days:5}]},seed,'guest')
  assert(lang.ok)
  assert.equal(lang.vorschau.nachher.days.find(d => d.id === 'day-6')?.dayDate,'2026-12-15')
  const verteilt = await varianteAusprobieren(basis,{verteilung:[
    {id:'stage-a',days:1},{id:'stage-b',days:5},{id:'stage-c',days:0},
  ]},seed,'guest')
  assert(verteilt.ok)
  assert.equal(verteilt.vorschau.nachher.days.at(-1)?.stageId,'stage-b')
  assert.deepEqual(verteilt.vorschau.nachher.days.map(d => d.id),basis.days.map(d => d.id))
})

test('Gerenderter Vergleich nennt die betroffenen Originalleistungen und hält die Variante erkennbar getrennt', async () => {
  const {createElement} = await import('react')
  const {renderToStaticMarkup} = await import('react-dom/server')
  const {default: Ansicht} = await import('@/components/trips/ReiseVariantenVergleich')
  const v = await varianteAusprobieren(aufenthaltFixture(),{duration:3},seed,'guest')
  assert(v.ok)
  const html = renderToStaticMarkup(createElement(Ansicht,{bericht:v.bericht,vorschau:v.vorschau}))
  for (const text of ['Dein aktueller Reiseplan','Deine ausprobierte Variante','Neu entstanden','TEST Zug nach Zagreb','Nicht zuverlässig vergleichbar','Einreiseanforderungen']) assert(html.includes(text),text)
})
