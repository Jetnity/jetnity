import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { einfach, probe, pruefadapter, retour, stand, zeile } from '@/scripts/travelpayouts-data-api-p0/beispiele'
import { preisorientierung } from './adapter'
import { anfrage, auswerten, pruefeAuswahl, reisetage, type Auswahl, type Antwort } from './vertrag'

function lese(data: unknown, a: Auswahl = einfach) {
  return auswerten(a, { success: true, data }, stand)
}

test('Kein Laufzeittransport, auch mit eingeschleusten Feldern und bei globalem fetch', t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw Error('Netzwerk gesperrt') })
  for (const a of [einfach, retour, { ...retour, aktiviert: true, token: 'synthetisch' }]) {
    assert.deepEqual(preisorientierung(a), { status: 'deaktiviert' })
  }
  assert.equal(fetch.mock.callCount(), 0)
  for (const datei of ['adapter', 'vertrag']) {
    const text = readFileSync('lib/travelpayouts-data-api-p0/' + datei + '.ts', 'utf8')
    assert.match(text, /^import 'server-only'/)
    assert.doesNotMatch(text, /process\.env|fetch\(|https?:|node:(?:net|http|tls|dns)|supabase|localStorage|document\.|['"]use server['"]/)
  }
})

for (const von of ['ZRH', 'GVA', 'BSL'] as const) {
  for (const a of [einfach, retour, { ...retour, feld: 'rueck' } as const]) {
    test(von + ' · ' + a.art + ' · nur ' + a.feld + ' variabel, genaue Parameter, bestätigte CHF', async () => {
      const auswahl = { ...a, von }
      const basis = { origin: von, destination: 'LIS', currency: 'chf', show_to_affiliates: true }
      const ziel = a.art === 'einfach' ? {
        methode: 'GET', markt: 'CH', pfad: '/v2/prices/latest', parameter: {
          ...basis, one_way: true, beginning_of_period: '2027-04-01', period_type: 'month', page: 1, limit: 100,
        },
      } : {
        methode: 'GET', markt: 'CH', pfad: '/v2/prices/week-matrix', parameter: { ...basis, depart_date: a.hin, return_date: a.rueck },
      }
      assert.deepEqual(anfrage(auswahl), ziel)
      const p = pruefadapter(async (request) => {
        assert.deepEqual(request, ziel)
        return probe([zeile(auswahl)])
      }, () => stand)
      const wert = await p.lesen(auswahl)
      assert.equal(wert.status, 'orientierung')
      assert.deepEqual(wert.preise, [{
        tag: a.feld === 'hin' ? a.hin : a.rueck, gefunden: stand - 19 * 60_000,
        bis: stand + 341 * 60_000, rappen: 18400, umstiege: 0,
      }])
    })
  }
}

test('Eingabe streng beschränkt, kein Kontingent und keine personenbezogenen Felder bei Ablehnung', async () => {
  let n = 0
  const p = pruefadapter(async () => { n++; return probe([]) }, () => stand)
  for (const delta of [
    { von: 'BER' }, { nach: 'lis' }, { nach: 'ZRH' }, { nach: 'LIS?user=x' }, { hin: '2027-02-29' },
    { nach: 'BER' }, { hin: '2027-04-16' }, // Formal gültig, aber ausserhalb des Testkatalogs.
    { hin: '2027-04-06' }, { hin: '2029-04-07' }, { feld: 'rueck' }, { art: 'gabel' },
    { rueck: '2027-04-14' }, { art: 'retour', rueck: '2027-04-14' },
    { teilnehmer: 2 }, { reiseId: 'synthetisch' }, { konto: {} }, { email: 'probe@example.invalid' }, { market: 'US' },
  ]) assert.equal((await p.lesen({ ...einfach, ...delta } as Auswahl)).status, 'ungueltig')
  assert.equal(n, 0)
  assert.equal(pruefeAuswahl(null, stand), null)
})

test('Schweizer Kalender, Monatsgrenze und Reihenfolge begrenzen das Fenster', () => {
  const a = { ...einfach, hin: '2027-05-01' }
  assert.deepEqual(reisetage(a, stand), ['2027-05-01', '2027-05-02', '2027-05-03', '2027-05-04'])
  assert.equal(pruefeAuswahl(a, Date.parse('2027-05-01T22:01:00Z')), null)
  assert.deepEqual(reisetage({ ...retour, rueck: retour.hin }, stand), ['2027-04-12','2027-04-13','2027-04-14','2027-04-15'])
  assert.equal(lese([{ ...zeile(), depart_date: '2027-04-30' }], a).status, 'leer')
})

test('Keine Verwechslung von Strecken, Reiseklassen, Rückflügen oder Reisetagen', () => {
  for (const delta of [
    { origin: 'GVA' }, { destination: 'OPO' }, { trip_class: 1 }, { return_date: '2027-04-16' },
    { depart_date: '2027-04-19' }, { show_to_affiliates: false },
  ]) assert.equal(lese([{ ...zeile(), ...delta }]).status, 'leer')
  assert.equal(lese([zeile()], retour).status, 'leer')
  assert.equal(lese([{ ...zeile(retour), return_date: '2027-04-23' }], retour).status, 'leer')
  assert.equal(lese([{ ...zeile(retour), depart_date: '2027-04-16' }], { ...retour, feld: 'rueck' }).status, 'leer')
})

test('Frist am Rand, inaktive und abgelaufene Werte verschwinden, keine neue Frist durch den Abruf', () => {
  const iso = (delta: number) => new Date(stand + delta).toISOString()
  for (const delta of [{ found_at: iso(-21_600_000) }, { expires_at: iso(0) }, { actual: false }]) {
    assert.equal(lese([{ ...zeile(), ...delta }]).status, 'veraltet')
  }
  assert.equal(lese([{ ...zeile(), found_at: iso(-21_599_999) }]).status, 'orientierung')
  assert.equal(auswerten(einfach, { success: true, data: [zeile()], expires_at: iso(0) }, stand).status, 'veraltet')
  const daten: Antwort = { success: true, data: [
    { ...zeile(), actual: false, value: 10 }, { ...zeile(), value: 89.99 },
    { ...zeile(), value: 106.25, found_at: iso(-1000), expires_at: iso(3000) },
    { ...zeile(), value: 109, found_at: iso(-1000) },
  ] }
  const res = auswerten(einfach, daten, stand)
  assert.equal(res.status, 'orientierung')
  assert.deepEqual(res.preise, [{ tag: einfach.hin, rappen: 10625, gefunden: stand - 1000, bis: stand + 3000, umstiege: 0 }])
})

test('Ungültige Formate, Geldbeträge, Zukunft und widersprüchliche Herkunft scheitern geschlossen', () => {
  for (const delta of [
    { actual: 'true' }, { found_at: '2027-04-07' }, { found_at: '2027-04-07T07:35:01Z' },
    { found_at: '2027-02-30T07:35:00Z' }, { found_at: '2027-04-07T07:35:00+28:00' }, { found_at: undefined },
    { expires_at: 'morgen' }, { expires_at: '2027-04-01T00:00:00Z' }, { currency: 'EUR' }, { market: 'RU' },
    { number_of_changes: -1 }, { depart_date: '2027-04-31' }, { return_date: null },
    ...[NaN, Infinity, 0, -1, '90', 1.001, null, 1e10].map(value => ({ value })),
  ]) assert.equal(lese([{ ...zeile(), ...delta }]).status, 'fehler', JSON.stringify(delta))
  for (const roh of [null, {}, { success: false, data: [] }, { success: true, data: null },
    ...[{ error: 'x' }, { currency: 'USD' }, { market: 'DE' }, { data: Array(101).fill(zeile()) }]
      .map(delta => ({ success: true, data: [zeile()], ...delta }))]) {
    assert.equal(auswerten(einfach, roh, stand).status, 'fehler')
  }
  assert.equal(lese([]).status, 'leer')
})

test('Fehlender CH/CHF-Nachweis, defektes oder zu grosses JSON und Fehlerstatus ergeben keine Preise', async () => {
  for (const delta of [
    { markt: undefined }, { markt: 'DE' }, { waehrung: undefined }, { waehrung: 'USD' },
    { json: '{' }, { json: ' '.repeat(65_536) + probe([zeile()]).json }, { status: 301 }, { status: 403 },
  ]) {
    let n = 0
    const p = pruefadapter(async () => { n++; return { ...probe([zeile()]), ...delta } }, () => stand)
    assert.equal((await p.lesen(einfach)).status, 'fehler')
    assert.equal(n, 1)
  }
  const p = pruefadapter(async () => { throw new Error('synthetisches Detail') }, () => stand)
  assert.deepEqual(await p.lesen(einfach), { status: 'fehler' })
})

test('Keine Rohdaten, keine fremden URLs und keine geteilten veränderlichen Daten im Cache', async () => {
  let zeit = stand, n = 0
  const p = pruefadapter(async () => {
    n++
    return probe([{ ...zeile(), url: 'https://example.invalid', konto: 'intern', expires_at: new Date(stand + 500).toISOString() }])
  }, () => zeit)
  const [a, b] = await Promise.all([p.lesen(einfach), p.lesen(einfach)])
  assert.equal(a.status, 'orientierung')
  assert.doesNotMatch(JSON.stringify(a), /intern|invalid|konto/)
  a.auswahl.nach = 'BER'
  assert.deepEqual(await p.lesen(einfach), b)
  assert.equal(n, 1)
  zeit += 500
  assert.equal((await p.lesen(einfach)).status, 'veraltet')
  assert.equal(n, 2)
})

test('Cache trennt Routen und Achsen, verfällt nach fünf Minuten und wird beim Stopp unzugänglich', async () => {
  let zeit = stand, n = 0
  const p = pruefadapter(async () => { n++; return probe([zeile(), zeile(retour)]) }, () => zeit)
  for (const a of [einfach, retour, { ...retour, feld: 'rueck' } as const, { ...einfach, von: 'BSL' } as const]) await p.lesen(a)
  zeit += 299_999
  await p.lesen(einfach)
  assert.equal(n, 4)
  zeit++
  await p.lesen(einfach)
  assert.equal(n, 5)
  p.stoppen()
  assert.equal((await p.lesen(einfach)).status, 'deaktiviert')
  assert.equal(n, 5)
})

test('Ein Tag, der seit dem Abruf in Zürich vergangen ist, kommt auch bei laufender Cachefrist nicht zurück', async () => {
  let zeit = Date.parse('2027-04-14T21:59:00Z')
  const p = pruefadapter(async () => probe([{
    ...zeile(), found_at: '2027-04-14T21:58:00Z', depart_date: '2027-04-14',
  }]), () => zeit)
  assert.equal((await p.lesen(einfach)).status, 'orientierung')
  zeit += 60_000
  assert.equal((await p.lesen(einfach)).status, 'leer')
})

test('Ein Wiederholungsversuch bei temporärem Status, auch Fehlversuche belasten das rollende Budget', async () => {
  let zeit = stand, n = 0
  const p = pruefadapter(async () => ({ status: ++n === 8 ? 200 : 503, ...{ markt: 'CH', waehrung: 'CHF', json: probe([]).json } }), () => zeit)
  for (let i = 0; i < 3; i++) assert.equal((await p.lesen(einfach)).status, 'fehler')
  assert.equal((await p.lesen(einfach)).status, 'limit')
  assert.equal(n, 6)
  zeit += 60_000
  assert.equal((await p.lesen(einfach)).status, 'leer')
  assert.equal(n, 8)
})

test('429 ohne eindeutige Freigabe sperrt alle Strecken dauerhaft und wird nicht wiederholt', async () => {
  for (const retryAfter of [undefined, 'unbekannt', '-1', '1.2']) {
    let n = 0, zeit = stand
    const p = pruefadapter(async () => { n++; return { status: 429, retryAfter } }, () => zeit)
    assert.equal((await p.lesen(einfach)).status, 'limit')
    zeit += 86_400_000
    assert.equal((await p.lesen(retour)).status, 'limit')
    assert.equal(n, 1)
  }
})

test('429 beachtet Retry-After in Sekunden oder als HTTP-Datum und eine Mindestpause', async () => {
  for (const retryAfter of ['120', new Date(stand + 120_000).toUTCString(), '1']) {
    let n = 0, zeit = stand
    const p = pruefadapter(async () => ++n === 1 ? { status: 429, retryAfter } : probe([]), () => zeit)
    assert.equal((await p.lesen(einfach)).status, 'limit')
    zeit += (retryAfter === '1' ? 60_000 : 120_000) - 1
    assert.equal((await p.lesen(retour)).status, 'limit')
    assert.equal(n, 1)
    zeit++
    assert.equal((await p.lesen(retour)).status, 'leer')
    assert.equal(n, 2)
  }
})

test('Eine angeordnete Pause verhindert auch Sofort-Retry bei 503 und die Anzeige aus dem Cache', async () => {
  let n = 0
  const p = pruefadapter(async () => ++n === 1 ? probe([zeile()]) : { status: 503, retryAfter: '180' }, () => stand)
  assert.equal((await p.lesen(einfach)).status, 'orientierung')
  assert.equal((await p.lesen(retour)).status, 'limit')
  assert.equal((await p.lesen(einfach)).status, 'limit')
  assert.equal(n, 2)
})

test('Kill-Switch beendet laufende und zusammengefasste Aufträge auch bei nicht reagierender Quelle', async () => {
  const signale: AbortSignal[] = []
  const p = pruefadapter((_, signal) => { signale.push(signal); return new Promise(() => {}) }, () => stand)
  const offen = [p.lesen(einfach), p.lesen(einfach), p.lesen(retour)]
  assert.equal((await p.lesen({ ...einfach, von: 'BSL' })).status, 'limit')
  p.stoppen()
  for (const r of await Promise.all(offen)) assert.equal(r.status, 'deaktiviert')
  assert.deepEqual(signale.map(s => s.aborted), [true, true])
})

test('Timeout schliesst trotz ausbleibender Antwort, ohne zweite unkontrollierte Arbeit', { timeout: 6000 }, async () => {
  const signale: AbortSignal[] = []
  const p = pruefadapter((_, signal) => { signale.push(signal); return new Promise(() => {}) }, () => stand)
  assert.deepEqual(await p.lesen(einfach), { status: 'fehler' })
  assert.deepEqual(signale.map(s => s.aborted), [true])
})
