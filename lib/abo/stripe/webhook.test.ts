import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, test } from 'node:test'

import { ereignisbuchAnlegen, kanonischenSpeicherAnlegen, kontozuordnungAnlegen } from '@/lib/abo/stripe/speicher'
import { stripeAboObjekt, stripeAboStand, stripeEreignis, TEST_ABO, TEST_ANBIETER_STAND, TEST_GEHEIMNIS, TEST_JETZT_MS, TEST_KONTO, TEST_KONTO_FREMD, TEST_KUNDE, TEST_PERIODE_START } from '@/lib/abo/stripe/fixtures'
import { stripeHerkunftPruefen, stripeSignaturKopf, stripeWebhookEmpfangen, webhookLokalVerarbeiten } from '@/lib/abo/stripe/webhook'

const fetchVorher = globalThis.fetch
let netz = 0

before(() => {
  globalThis.fetch = async (ziel) => {
    netz += 1
    throw new Error(`Netzwerk gesperrt: ${String(ziel)}`)
  }
})

after(() => {
  globalThis.fetch = fetchVorher
})

beforeEach(() => {
  netz = 0
})

function welt(optionen: { speicherFehler?: boolean; ereignisFehler?: boolean; snapshot?: ReturnType<typeof stripeAboStand> | null } = {}) {
  const speicher = kanonischenSpeicherAnlegen({ fehlschlag: optionen.speicherFehler })
  const ereignisse = ereignisbuchAnlegen({ fehlschlag: optionen.ereignisFehler })
  const zuordnung = kontozuordnungAnlegen()
  zuordnung.setzen({ konto: TEST_KONTO, anbieterRef: TEST_ABO, kunde: TEST_KUNDE })
  const snapshot = optionen.snapshot === undefined ? stripeAboStand() : optionen.snapshot
  return {
    speicher,
    ereignisse,
    zuordnung,
    ports: {
      speicher,
      ereignisse,
      zuordnung,
      anbieterStandLesen: async () => snapshot,
    },
  }
}

async function senden(w: ReturnType<typeof welt>, ereignis: ReturnType<typeof stripeEreignis>, extra: { geheimnis?: string; kopf?: string; jetztMs?: number; anbieterStand?: string } = {}) {
  const rohkoerper = JSON.stringify(ereignis)
  const jetztMs = extra.jetztMs ?? TEST_JETZT_MS
  return webhookLokalVerarbeiten({
    rohkoerper,
    signaturKopf: extra.kopf ?? stripeSignaturKopf(rohkoerper, extra.geheimnis ?? TEST_GEHEIMNIS, Math.floor(jetztMs / 1000)),
    geheimnis: TEST_GEHEIMNIS,
    jetztMs,
    anbieterStand: extra.anbieterStand ?? TEST_ANBIETER_STAND,
    ports: w.ports,
  })
}

describe('B09.3: Herkunft', () => {
  test('fehlende oder ungültige Herkunft bestätigt nichts', async () => {
    const w = welt()
    const roh = JSON.stringify(stripeEreignis())
    assert.equal(stripeHerkunftPruefen({ rohkoerper: roh, signaturKopf: undefined, geheimnis: TEST_GEHEIMNIS, jetztMs: TEST_JETZT_MS }).ok, false)
    assert.equal((await senden(w, stripeEreignis(), { kopf: 't=1,v1=00' })).ok, false)
    assert.equal((await senden(w, stripeEreignis(), { geheimnis: 'whsec_anderes' })).ok, false)
    const alt = Math.floor(TEST_JETZT_MS / 1000) - 3600
    assert.equal((await senden(w, stripeEreignis(), { kopf: stripeSignaturKopf(roh, TEST_GEHEIMNIS, alt) })).ok, false)
    assert.equal(w.speicher.alle().length, 0)
    assert.equal(netz, 0)
  })
})

describe('B09.4 bis B09.9: Ereignisse, Zuordnung, Persistenz', () => {
  test('gültiges aktives Ereignis übernimmt den kanonischen Stand', async () => {
    const w = welt()
    const ausgang = await senden(w, stripeEreignis())
    assert.equal(ausgang.ok, true)
    assert.equal(ausgang.ok && ausgang.berechtigt, true)
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'aktiv')
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.konto, TEST_KONTO)
  })

  test('Mehrfachzustellung desselben Ereignisses schreibt nicht erneut', async () => {
    const w = welt()
    const ereignis = stripeEreignis({ id: 'evt_doppelt' })
    assert.equal((await senden(w, ereignis)).ok, true)
    const zweite = await senden(w, ereignis)
    assert.deepEqual(zweite, { ok: true, ausgang: 'WIEDERHOLUNG', berechtigt: true, geschrieben: false })
    assert.equal(w.speicher.alle().length, 1)
  })

  test('verspätete Ereignisse setzen keinen neueren Stand zurück', async () => {
    const w = welt()
    await senden(w, stripeEreignis({ id: 'evt_neu' }), { anbieterStand: '2026-12-15T12:00:00.000Z' })
    w.ports.anbieterStandLesen = async () => stripeAboStand({ status: 'canceled' })
    const spaet = await senden(w, stripeEreignis({ id: 'evt_alt', object: undefined }), { anbieterStand: '2026-12-14T12:00:00.000Z' })
    assert.equal(spaet.ok, true)
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'aktiv')
  })

  test('ungeordnete neuere Kündigung gilt, ältere aktive Meldung nicht', async () => {
    const w = welt({ snapshot: stripeAboStand({ status: 'canceled' }) })
    const spaeter = Date.parse('2026-12-16T12:00:00.000Z')
    await senden(w, stripeEreignis({ id: 'evt_cancel' }), { jetztMs: spaeter, anbieterStand: '2026-12-16T12:00:00.000Z' })
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'beendet')
    w.ports.anbieterStandLesen = async () => stripeAboStand({ status: 'active' })
    await senden(w, stripeEreignis({ id: 'evt_alt_aktiv' }), { jetztMs: spaeter, anbieterStand: '2026-12-15T12:00:00.000Z' })
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'beendet')
  })

  test('Konto und Abo bleiben konsistent, fremde Zuordnung schreibt nicht', async () => {
    const w = welt()
    w.zuordnung.setzen({ konto: TEST_KONTO, anbieterRef: TEST_ABO, kunde: TEST_KUNDE })
    await senden(w, stripeEreignis({ id: 'evt_konto' }))
    assert.throws(() => w.zuordnung.setzen({ konto: TEST_KONTO_FREMD, anbieterRef: TEST_ABO }))
    const ohne = welt()
    ohne.ports.zuordnung = kontozuordnungAnlegen()
    const ausgang = await senden(ohne, stripeEreignis({ id: 'evt_ohne' }))
    assert.equal(ausgang.ok, false)
    assert.equal(ohne.speicher.alle().length, 0)
  })

  test('Kündigung, Ablauf und offene Zahlung folgen der Matrix', async () => {
    const gekuendigt = welt({ snapshot: stripeAboStand({ cancelAtPeriodEnd: true }) })
    await senden(gekuendigt, stripeEreignis({ id: 'evt_kuend' }))
    assert.equal(gekuendigt.speicher.lesen('stripe', TEST_ABO)?.status, 'gekuendigt')

    const offen = welt({ snapshot: stripeAboStand({ status: 'past_due' }) })
    const zahlung = await senden(offen, stripeEreignis({ id: 'evt_past', type: 'invoice.payment_failed', object: { id: 'in_1', object: 'invoice', customer: TEST_KUNDE, subscription: TEST_ABO } }))
    assert.equal(zahlung.ok && zahlung.berechtigt, false)
    assert.equal(offen.speicher.lesen('stripe', TEST_ABO)?.status, 'zahlung_offen')
  })

  test('Persistenzfehler meldet keinen Erfolg und merkt das Ereignis nicht als erledigt', async () => {
    const w = welt({ speicherFehler: true })
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_fail' }))
    assert.deepEqual(ausgang, { ok: false, grund: 'PERSISTENZ', berechtigt: false, geschrieben: false })
    assert.equal(w.ereignisse.gelesen('evt_fail'), null)
  })

  test('Checkout-Abschluss und unbekannte Ereignisse geben nichts frei', async () => {
    const w = welt()
    assert.equal(stripeAboObjekt().current_period_start, TEST_PERIODE_START)
    const checkout = await senden(w, stripeEreignis({ id: 'evt_cs', type: 'checkout.session.completed', object: { id: 'cs_1', object: 'checkout.session', customer: TEST_KUNDE, subscription: TEST_ABO } }))
    assert.equal(checkout.ok && checkout.berechtigt, false)
    assert.equal(w.speicher.alle().length, 0)
    const unbekannt = await senden(w, stripeEreignis({ id: 'evt_unk', type: 'ping' }))
    assert.equal(unbekannt.ok && unbekannt.ausgang, 'IGNORIERT')
    assert.equal(w.speicher.alle().length, 0)
  })

  test('fehlende Anbieter-Evidenz gibt nichts frei', async () => {
    const w = welt({ snapshot: null })
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_ohne_stand' }))
    assert.equal(ausgang.ok, false)
    assert.equal(w.speicher.alle().length, 0)
  })
})

test('Live-Webhook bleibt PREPARED_DISABLED', () => {
  assert.deepEqual(stripeWebhookEmpfangen({}), { ok: false, grund: 'PREPARED_DISABLED', berechtigt: false, geschrieben: false })
  assert.equal(netz, 0)
})
