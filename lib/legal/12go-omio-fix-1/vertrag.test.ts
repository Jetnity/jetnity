import assert from 'node:assert/strict'
import { test } from 'node:test'
import { promises as fs } from 'node:fs'
import { GET } from '@/app/api/mobility/omio/route'
import { POST } from '@/app/api/mobility/twelve-go-timetable/route'
import { archivErstellen } from '@/lib/providers/omio/archiv'
import { dauer, geld, partnerlink, type Ort } from '@/lib/providers/omio/katalog'
import { aktuelleWerte, belegterStand, katalogtag } from '@/lib/providers/omio/preisstand'
import { manuelleOrte } from '@/lib/providers/omio/zielregionen'
import { timetableAnfrageSchema } from '@/lib/providers/twelve-go/timetable/schema'

const optionen = [{ mode: 'train' as const, preis: 1420, minuten: 197 }]
const bangkok = { id: '10', name: 'Bangkok', country: 'TH', lat: 13.75, lng: 100.5 }
const phuket = { id: '11', name: 'Phuket', country: 'TH', lat: 7.89, lng: 98.4 }
const ziel = {
  country: 'TH', from: 'Bangkok', to: 'Phuket',
  fromPlaceId: 'geonames:1609350', toPlaceId: 'geonames:1151254',
}

test('O09–11 Schweizer Kalendertage über Monatswechsel, Schaltjahr und Zeitumstellung', () => {
  for (const [stand, letzterTag, ersterGesperrt] of [
    ['2026-12-25', '2027-01-01', '2027-01-02'],
    ['2028-02-22', '2028-02-29', '2028-03-01'],
    ['2027-03-22', '2027-03-29', '2027-03-30'],
    ['2027-10-25', '2027-11-01', '2027-11-02'],
  ]) {
    assert.deepEqual(aktuelleWerte(optionen, stand, letzterTag), optionen)
    assert.equal(aktuelleWerte(optionen, stand, ersterGesperrt)[0]?.preis, null)
  }
  assert.equal(katalogtag(new Date('2027-01-01T23:00:00Z')), '2027-01-02')
  assert.equal(katalogtag(new Date('2027-07-01T22:00:00Z')), '2027-07-02')
  for (const stand of [undefined, null, 123, '', '2027-02-29', '2027-01-16', '2027-01-08T00:00Z', ['2027-01-08']]) {
    assert.equal(belegterStand(stand, '2027-01-15'), '')
    assert.deepEqual(aktuelleWerte(optionen, stand, '2027-01-15'), [{ mode: 'train', preis: null, minuten: 197 }])
  }
  assert.equal(geld(1420), 'CHF 14.20')
  assert.equal(dauer(197), '3 Std. 17 Min.')
  assert.equal(dauer(60), '1 Std.')
  assert.equal(dauer(7), '7 Min.')
})

test('O09 Server prüft auch bei zwischengespeichertem Archiv jede Antwort neu, kein CDN-Preis', async t => {
  const key = 'ab'.repeat(32)
  const alt = process.env.OMIO_KATALOG_SCHLUESSEL
  t.after(() => {
    if (alt === undefined) delete process.env.OMIO_KATALOG_SCHLUESSEL
    else process.env.OMIO_KATALOG_SCHLUESSEL = alt
  })
  process.env.OMIO_KATALOG_SCHLUESSEL = key
  const fixture = archivErstellen(Buffer.from(JSON.stringify({
    date: '2027-01-01', publisher: '8110171', places: [bangkok, phuket], routes: { '10/11': { train: [1420, 197] } },
  })), key)
  t.mock.method(fs, 'readFile', async (path: string) => {
    assert.match(path, /data[/\\]omio[/\\]ch.katalog$/)
    return fixture
  })
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-08T22:59:59Z') })
  const get = (query = '') => GET(new Request('https://local.test/api/mobility/omio' + query))
  assert.equal((await get('?von=10&nach=11&date=2099')).status, 400)
  const werte = () => get('?von=10&nach=11')
  const tag7 = await werte()
  assert.equal(tag7.status, 200)
  assert.match(tag7.headers.get('cache-control')!, /no-store/)
  assert.deepEqual((await tag7.json()).options, optionen)
  t.mock.timers.tick(1000)
  assert.deepEqual((await (await werte()).json()).options, [{ mode: 'train', preis: null, minuten: 197 }])
  assert.deepEqual(await (await get()).json(), { date: '2027-01-01', places: [bangkok, phuket] })
})

test('O06 Kein Serverabruf mit gesetztem Flag, manipuliertem Consent oder gültigem Streckenpaar', async t => {
  const flag = process.env.TWELVE_GO_TIMETABLE_ENABLED
  t.after(() => {
    if (flag === undefined) delete process.env.TWELVE_GO_TIMETABLE_ENABLED
    else process.env.TWELVE_GO_TIMETABLE_ENABLED = flag
  })
  const fetcher = t.mock.method(globalThis, 'fetch', () => { throw Error('Netzwerk verboten') })
  const senden = (body: object) => POST(new Request('https://local.test/api/mobility/twelve-go-timetable?consent=1', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-consent': 'true', cookie: 'AD_STORAGE=true; AD_USER_DATA=true' },
    body: JSON.stringify(body),
  }))
  for (const wert of ['false', 'true']) {
    process.env.TWELVE_GO_TIMETABLE_ENABLED = wert
    const antwort = await senden(ziel)
    assert.equal(antwort.status, 503)
    assert.match(antwort.headers.get('cache-control')!, /no-store/)
    assert.doesNotMatch(await antwort.text(), /17323861|12go\.asia/)
  }
  assert.equal((await senden({ ...ziel, consent: true })).status, 400)
  assert.equal(fetcher.mock.callCount(), 0)
})

test('O12 Manuelle Katalogwahl braucht eindeutigen Ort, Land und Koordinaten', () => {
  const zuordnung = (orte: Ort[]) => manuelleOrte(orte, []).find(o => o.id === '10')?.placeId
  assert.equal(zuordnung([bangkok]), ziel.fromPlaceId)
  assert.equal(zuordnung([bangkok, { ...bangkok, id: 'alt' }]), undefined)
  assert.equal(zuordnung([{ ...bangkok, country: 'US' }]), undefined)
  assert.equal(zuordnung([{ ...bangkok, lat: null }]), undefined)
  assert.equal(zuordnung([{ ...bangkok, lat: 10 }]), undefined)
  assert.equal(zuordnung([{ ...bangkok, placeId: 'geonames:99999' }]), 'geonames:99999')
  assert.equal(timetableAnfrageSchema.safeParse(ziel).success, true)
  assert.equal(timetableAnfrageSchema.safeParse({ ...ziel, to: 'Ko Chang', toPlaceId: 'geonames:1153735' }).success, false)
})

test('O03/O07/O08 Zürich → Wien bleibt neutral für eine und mehrere Personen', () => {
  const von = { ...bangkok, name: 'Zürich', country: 'CH', id: 'reise:privat' }
  const nach = { ...phuket, name: 'Wien', country: 'AT' }
  for (const personen of [1, 2, 9]) {
    const angebot = partnerlink(von, nach, '2080-01-12', personen, 'train')
    assert.equal(angebot?.personen, personen)
    assert.equal(angebot?.href, 'https://www.omio.com/')
    assert.equal(angebot?.waehrung, 'CHF')
  }
  assert.equal(partnerlink(von, nach, '2080-01-12', 1.5), null)
})
