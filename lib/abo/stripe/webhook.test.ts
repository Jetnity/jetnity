import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, test } from 'node:test'

import { ereignisbuchAnlegen, kanonischenSpeicherAnlegen, kontozuordnungAnlegen, PersistenzFehler } from '@/lib/abo/stripe/speicher'
import { stripeAboObjekt, stripeAboStand, stripeEreignis, TEST_ABO, TEST_ANBIETER_STAND, TEST_GEHEIMNIS, TEST_JETZT_MS, TEST_KONTO, TEST_KONTO_FREMD, TEST_KUNDE, TEST_PERIODE_START } from '@/lib/abo/stripe/fixtures'
import { stripeAboUebersetzen } from '@/lib/abo/stripe/uebersetzung'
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

function welt(optionen: { speicherFehler?: boolean; ereignisFehler?: boolean; snapshot?: ReturnType<typeof stripeAboStand> | Record<string, unknown> | null } = {}) {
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
    assert.equal(stripeHerkunftPruefen({ rohkoerper: roh, signaturKopf: stripeSignaturKopf(roh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)), geheimnis: TEST_GEHEIMNIS, jetztMs: Number.NaN }).ok, false)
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
    assert.equal(ausgang.ok && ausgang.ereignis.ausgang, 'VERARBEITET')
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'aktiv')
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.konto, TEST_KONTO)
  })

  test('Mehrfachzustellung desselben Ereignisses schreibt nicht erneut', async () => {
    const w = welt()
    const ereignis = stripeEreignis({ id: 'evt_doppelt' })
    assert.equal((await senden(w, ereignis)).ok, true)
    const zweite = await senden(w, ereignis)
    assert.deepEqual(zweite, {
      ok: true,
      ausgang: 'WIEDERHOLUNG',
      berechtigt: true,
      ereignis: { ausgang: 'VERARBEITET' },
      geschrieben: false,
    })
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
    assert.deepEqual(ausgang, {
      ok: false,
      grund: 'PERSISTENZ',
      berechtigt: false,
      geschrieben: false,
      wiederaufnahme: false,
      speicher: { bekannt: true, aboVorhanden: false, ereignisGemerk: false, aktuellBerechtigt: false },
    })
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

describe('B04-R1: Ereigniswiederholung und aktuelle Berechtigung', () => {
  test('Wiederholung nach Kündigung gibt die historische Freigabe nicht erneut', async () => {
    const w = welt()
    const aktiv = stripeEreignis({ id: 'evt_aktiv' })
    const erste = await senden(w, aktiv)
    assert.equal(erste.ok && erste.berechtigt, true)

    w.ports.anbieterStandLesen = async () => stripeAboStand({ status: 'canceled' })
    await senden(w, stripeEreignis({ id: 'evt_ende' }), { anbieterStand: '2026-12-16T12:00:00.000Z', jetztMs: Date.parse('2026-12-16T12:00:00.000Z') })
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'beendet')

    const wiederholt = await senden(w, aktiv, { jetztMs: Date.parse('2026-12-16T12:00:00.000Z') })
    assert.deepEqual(wiederholt, {
      ok: true,
      ausgang: 'WIEDERHOLUNG',
      berechtigt: false,
      ereignis: { ausgang: 'VERARBEITET' },
      geschrieben: false,
    })
    assert.equal(w.speicher.alle().length, 1)
    assert.equal(w.ereignisse.gelesen('evt_aktiv')?.ausgang, 'VERARBEITET')
    assert.equal('berechtigt' in (w.ereignisse.gelesen('evt_aktiv') ?? {}), false)
  })

  test('Wiederholung nach Ablauf, Zahlungsstatus und unklarer Evidenz bleibt unberechtigt', async () => {
    const abgelaufen = welt()
    const start = stripeEreignis({ id: 'evt_ablauf' })
    await senden(abgelaufen, start)
    const nachEnde = await senden(abgelaufen, start, { jetztMs: Date.parse('2027-01-01T00:00:00.000Z') })
    assert.equal(nachEnde.ok && nachEnde.ausgang, 'WIEDERHOLUNG')
    assert.equal(nachEnde.ok && nachEnde.berechtigt, false)

    const zahlung = welt({ snapshot: stripeAboStand({ status: 'past_due' }) })
    const offen = stripeEreignis({ id: 'evt_offen' })
    await senden(zahlung, offen)
    const wiederholtOffen = await senden(zahlung, offen)
    assert.equal(wiederholtOffen.ok && wiederholtOffen.berechtigt, false)
    assert.equal(zahlung.speicher.lesen('stripe', TEST_ABO)?.status, 'zahlung_offen')

    const unklar = welt({ snapshot: stripeAboStand({ status: 'trialing' }) })
    const probe = stripeEreignis({ id: 'evt_trial' })
    await senden(unklar, probe)
    const wiederholtUnklar = await senden(unklar, probe)
    assert.equal(wiederholtUnklar.ok && wiederholtUnklar.berechtigt, false)
    assert.equal(unklar.speicher.lesen('stripe', TEST_ABO)?.status, 'unklar')
  })
})

describe('B04-R2: konsistente Identitätsbindung', () => {
  test('Rechnung ohne Abonnementkennung und widersprüchliche Konten schreiben nicht', async () => {
    const ohneAbo = welt()
    const rechnung = await senden(ohneAbo, stripeEreignis({
      id: 'evt_in_ohne',
      type: 'invoice.paid',
      object: { id: 'in_ohne_abo', object: 'invoice', customer: TEST_KUNDE },
    }))
    assert.equal(rechnung.ok, false)
    assert.equal(ohneAbo.speicher.alle().length, 0)

    const widerspruch = welt()
    const widerspruchZuordnung = kontozuordnungAnlegen()
    widerspruchZuordnung.setzen({ konto: TEST_KONTO, anbieterRef: TEST_ABO })
    widerspruchZuordnung.setzen({ konto: TEST_KONTO_FREMD, kunde: TEST_KUNDE })
    widerspruch.zuordnung = widerspruchZuordnung
    widerspruch.ports.zuordnung = widerspruchZuordnung
    const ausgang = await senden(widerspruch, stripeEreignis({ id: 'evt_widerspruch' }))
    assert.equal(ausgang.ok, false)
    assert.equal(!ausgang.ok && ausgang.grund, 'ZUORDNUNG')
    assert.equal(widerspruch.speicher.alle().length, 0)
  })

  test('gelesener Anbieterstand muss zur erwarteten Abo- und Kundenkennung passen', async () => {
    const fremdesAbo = welt({ snapshot: stripeAboStand({ id: 'sub_fremd' }) })
    const abo = await senden(fremdesAbo, stripeEreignis({ id: 'evt_fremd_abo' }))
    assert.equal(abo.ok, false)
    assert.equal(!abo.ok && abo.grund, 'EVIDENZ')
    assert.equal(fremdesAbo.speicher.alle().length, 0)

    const fremderKunde = welt({ snapshot: stripeAboStand({ customer: 'cus_fremd' }) })
    const kunde = await senden(fremderKunde, stripeEreignis({ id: 'evt_fremd_kunde' }))
    assert.equal(kunde.ok, false)
    assert.equal(fremderKunde.speicher.alle().length, 0)

    const ohneKunde = welt({ snapshot: stripeAboStand({ customer: null }) })
    const fehlt = await senden(ohneKunde, stripeEreignis({ id: 'evt_ohne_kunde' }))
    assert.equal(fehlt.ok, false)
    assert.equal(ohneKunde.speicher.alle().length, 0)
    assert.equal(ohneKunde.zuordnung.kundeFuerAbo(TEST_ABO), TEST_KUNDE)
  })
})

describe('B04-R2.1: vollständige Identitätsautorität', () => {
  test('unvollständige Konto-, Kunden- oder Abo-Zuordnung gibt nichts frei', async () => {
    const nurAbo = welt()
    const nurAboZuordnung = kontozuordnungAnlegen()
    nurAboZuordnung.setzen({ konto: TEST_KONTO, anbieterRef: TEST_ABO })
    nurAbo.zuordnung = nurAboZuordnung
    nurAbo.ports.zuordnung = nurAboZuordnung
    const aboAusgang = await senden(nurAbo, stripeEreignis({ id: 'evt_nur_abo' }))
    assert.equal(aboAusgang.ok, false)
    assert.equal(!aboAusgang.ok && aboAusgang.grund, 'ZUORDNUNG')
    assert.equal(nurAbo.speicher.alle().length, 0)

    const ohneKunde = welt()
    const ohneKundeAusgang = await senden(ohneKunde, stripeEreignis({
      id: 'evt_ohne_ereignis_kunde',
      object: stripeAboObjekt({ customer: undefined }),
    }))
    assert.equal(ohneKundeAusgang.ok, false)
    assert.equal(ohneKunde.speicher.alle().length, 0)

    const nurKunde = welt()
    const nurKundeZuordnung = kontozuordnungAnlegen()
    nurKundeZuordnung.setzen({ konto: TEST_KONTO, kunde: TEST_KUNDE })
    nurKunde.zuordnung = nurKundeZuordnung
    nurKunde.ports.zuordnung = nurKundeZuordnung
    const kundeAusgang = await senden(nurKunde, stripeEreignis({ id: 'evt_nur_kunde' }))
    assert.equal(kundeAusgang.ok, false)
    assert.equal(!kundeAusgang.ok && kundeAusgang.grund, 'ZUORDNUNG')
    assert.equal(nurKunde.speicher.alle().length, 0)

    const ohneBindung = welt()
    const ohneBindungZuordnung = kontozuordnungAnlegen()
    ohneBindungZuordnung.setzen({ konto: TEST_KONTO, anbieterRef: TEST_ABO })
    ohneBindungZuordnung.setzen({ konto: TEST_KONTO, kunde: TEST_KUNDE })
    ohneBindung.zuordnung = ohneBindungZuordnung
    ohneBindung.ports.zuordnung = ohneBindungZuordnung
    const bindungAusgang = await senden(ohneBindung, stripeEreignis({ id: 'evt_ohne_bindung' }))
    assert.equal(bindungAusgang.ok, false)
    assert.equal(!bindungAusgang.ok && bindungAusgang.grund, 'ZUORDNUNG')
    assert.equal(ohneBindung.speicher.alle().length, 0)
  })

  test('Wiederholung prüft die Identitätsbindung erneut und gibt bei Widerspruch nichts frei', async () => {
    const w = welt()
    const ereignis = stripeEreignis({ id: 'evt_replay_id' })
    assert.equal((await senden(w, ereignis)).ok, true)
    w.ports.zuordnung = kontozuordnungAnlegen()
    const wiederholt = await senden(w, ereignis)
    assert.equal(wiederholt.ok, false)
    assert.equal(!wiederholt.ok && wiederholt.grund, 'ZUORDNUNG')
    assert.equal(!wiederholt.ok && wiederholt.berechtigt, false)
    assert.deepEqual(!wiederholt.ok && wiederholt.speicher, { bekannt: false })
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'aktiv')
  })

  test('Wiederholung bleibt mit dem kanonisch gespeicherten Kontoinhaber konsistent', async () => {
    const w = welt()
    const fremd = stripeAboUebersetzen({
      meldung: stripeAboStand(),
      konto: TEST_KONTO_FREMD,
      anbieterStand: TEST_ANBIETER_STAND,
      jetztMs: TEST_JETZT_MS,
    })
    assert.equal(fremd.ok, true)
    if (!fremd.ok) return
    w.speicher.uebernehmen(fremd.stand, TEST_JETZT_MS)
    w.ereignisse.schreiben({ id: 'evt_replay_konto', ausgang: 'VERARBEITET', anbieterRef: TEST_ABO })
    const wiederholt = await senden(w, stripeEreignis({ id: 'evt_replay_konto' }))
    assert.equal(wiederholt.ok, false)
    assert.equal(!wiederholt.ok && wiederholt.grund, 'ZUORDNUNG')
    assert.equal(!wiederholt.ok && wiederholt.berechtigt, false)
    assert.deepEqual(!wiederholt.ok && wiederholt.speicher, { bekannt: false })
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.konto, TEST_KONTO_FREMD)
  })

  test('abgelehnte Zuordnungsoperation ändert keine lokalen Zuordnungsdaten', () => {
    const zuordnung = kontozuordnungAnlegen()
    zuordnung.setzen({ konto: TEST_KONTO, anbieterRef: TEST_ABO, kunde: TEST_KUNDE })
    assert.throws(() => zuordnung.setzen({ konto: TEST_KONTO_FREMD, anbieterRef: TEST_ABO, kunde: 'cus_neu' }))
    assert.equal(zuordnung.kontoFuerAbo(TEST_ABO), TEST_KONTO)
    assert.equal(zuordnung.kontoFuerKunde(TEST_KUNDE), TEST_KONTO)
    assert.equal(zuordnung.kundeFuerAbo(TEST_ABO), TEST_KUNDE)
    assert.equal(zuordnung.kontoFuerKunde('cus_neu'), null)

    assert.throws(() => zuordnung.setzen({ konto: TEST_KONTO_FREMD, anbieterRef: 'sub_neu', kunde: TEST_KUNDE }))
    assert.equal(zuordnung.kontoFuerAbo('sub_neu'), null)
    assert.equal(zuordnung.kundeFuerAbo('sub_neu'), null)
    assert.equal(zuordnung.kontoFuerKunde(TEST_KUNDE), TEST_KONTO)
  })
})

describe('B04-R3: Teilfehler und konkurrierende Ereignisse', () => {
  test('Abo geschrieben, Ereignisbuch fehlgeschlagen: kein Erfolg, sichere Wiederaufnahme', async () => {
    const speicher = kanonischenSpeicherAnlegen()
    const zuordnung = kontozuordnungAnlegen()
    zuordnung.setzen({ konto: TEST_KONTO, anbieterRef: TEST_ABO, kunde: TEST_KUNDE })
    let ereignisFehler = true
    const intern = ereignisbuchAnlegen()
    const ereignisse = {
      gelesen: intern.gelesen,
      schreiben(ergebnis: Parameters<typeof intern.schreiben>[0]) {
        if (ereignisFehler) throw new PersistenzFehler()
        intern.schreiben(ergebnis)
      },
    }
    const w = {
      speicher,
      ereignisse: intern,
      zuordnung,
      ports: {
        speicher,
        ereignisse,
        zuordnung,
        anbieterStandLesen: async () => stripeAboStand(),
      },
    }
    const ereignis = stripeEreignis({ id: 'evt_teil' })
    const erster = await senden(w, ereignis)
    assert.deepEqual(erster, {
      ok: false,
      grund: 'PERSISTENZ',
      berechtigt: false,
      geschrieben: true,
      wiederaufnahme: true,
      speicher: { bekannt: true, aboVorhanden: true, ereignisGemerk: false, aktuellBerechtigt: true },
    })
    assert.equal(speicher.lesen('stripe', TEST_ABO)?.status, 'aktiv')
    assert.equal(intern.gelesen('evt_teil'), null)

    ereignisFehler = false
    const wieder = await senden(w, ereignis)
    assert.equal(wieder.ok, true)
    assert.equal(wieder.ok && wieder.ausgang, 'VERARBEITET')
    assert.equal(wieder.ok && wieder.geschrieben, false)
    assert.equal(speicher.alle().length, 1)
    assert.equal(intern.gelesen('evt_teil')?.ausgang, 'VERARBEITET')
  })

  test('parallele Ereignisse desselben Abos erzeugen keine zweite Buchung und keinen veralteten Stand', async () => {
    const w = welt()
    await senden(w, stripeEreignis({ id: 'evt_parallel_start' }))
    w.ports.anbieterStandLesen = async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
      return stripeAboStand({ status: 'canceled' })
    }
    const spaeter = Date.parse('2026-12-16T12:00:00.000Z')
    const [erste, zweite] = await Promise.all([
      senden(w, stripeEreignis({ id: 'evt_parallel_a' }), { jetztMs: spaeter, anbieterStand: '2026-12-16T12:00:00.000Z' }),
      senden(w, stripeEreignis({ id: 'evt_parallel_b' }), { jetztMs: spaeter, anbieterStand: '2026-12-16T12:00:01.000Z' }),
    ])
    assert.equal(erste.ok, true)
    assert.equal(zweite.ok, true)
    assert.equal(w.speicher.alle().length, 1)
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'beendet')
    assert.equal(w.speicher.aktuellBerechtigt('stripe', TEST_ABO, spaeter), false)

    w.ports.anbieterStandLesen = async () => stripeAboStand({ status: 'active' })
    const alt = await senden(w, stripeEreignis({ id: 'evt_parallel_alt' }), { jetztMs: spaeter, anbieterStand: '2026-12-15T12:00:00.000Z' })
    assert.equal(alt.ok, true)
    assert.equal(alt.ok && alt.berechtigt, false)
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'beendet')
    assert.equal(w.speicher.alle().length, 1)
  })
})

describe('B04-R3: wahrer lokaler Speicherstand nach Fehlschlag', () => {
  test('autorisierter Teilfehler meldet den bereits erreichten lokalen Stand', async () => {
    const w = welt({ snapshot: null })
    assert.equal((await senden(w, stripeEreignis({ id: 'evt_vorher' }))).ok, false)
    w.ports.anbieterStandLesen = async () => stripeAboStand()
    assert.equal((await senden(w, stripeEreignis({ id: 'evt_ok' }))).ok, true)
    w.ports.anbieterStandLesen = async () => null
    const evidenz = await senden(w, stripeEreignis({ id: 'evt_evidenz' }))
    assert.equal(evidenz.ok, false)
    assert.equal(!evidenz.ok && evidenz.grund, 'EVIDENZ')
    assert.equal(!evidenz.ok && evidenz.berechtigt, false)
    assert.deepEqual(!evidenz.ok && evidenz.speicher, {
      bekannt: true,
      aboVorhanden: true,
      ereignisGemerk: false,
      aktuellBerechtigt: true,
    })
    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'aktiv')
  })
})

describe('B04-R3.1: autorisierte Speicherdiagnostik', () => {
  test('fehlende Herkunft oder Identität gibt keine kontobezogene Speicherinformation aus', async () => {
    const w = welt()
    assert.equal((await senden(w, stripeEreignis({ id: 'evt_vorher' }))).ok, true)

    const herkunft = await senden(w, stripeEreignis({ id: 'evt_danach' }), { kopf: 't=1,v1=00' })
    assert.equal(herkunft.ok, false)
    assert.equal(!herkunft.ok && herkunft.grund, 'HERKUNFT')
    assert.equal(!herkunft.ok && herkunft.berechtigt, false)
    assert.deepEqual(!herkunft.ok && herkunft.speicher, { bekannt: false })

    const zeit = await senden(w, stripeEreignis({ id: 'evt_zeit' }), { anbieterStand: 'kein-zeitpunkt' })
    assert.equal(zeit.ok, false)
    assert.equal(!zeit.ok && zeit.grund, 'EVIDENZ')
    assert.deepEqual(!zeit.ok && zeit.speicher, { bekannt: false })

    w.ports.zuordnung = kontozuordnungAnlegen()
    const identitaet = await senden(w, stripeEreignis({ id: 'evt_ohne_id' }))
    assert.equal(identitaet.ok, false)
    assert.equal(!identitaet.ok && identitaet.grund, 'ZUORDNUNG')
    assert.equal(!identitaet.ok && identitaet.berechtigt, false)
    assert.deepEqual(!identitaet.ok && identitaet.speicher, { bekannt: false })

    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.status, 'aktiv')
    assert.equal(w.ereignisse.gelesen('evt_danach'), null)
  })

  test('Erstverarbeitung prüft den kanonischen Kontoinhaber und gibt bei Widerspruch keine Speicherdiagnostik aus', async () => {
    const w = welt({ snapshot: null })
    const fremd = stripeAboUebersetzen({
      meldung: stripeAboStand(),
      konto: TEST_KONTO_FREMD,
      anbieterStand: TEST_ANBIETER_STAND,
      jetztMs: TEST_JETZT_MS,
    })
    assert.equal(fremd.ok, true)
    if (!fremd.ok) return
    w.speicher.uebernehmen(fremd.stand, TEST_JETZT_MS)

    const evidenz = await senden(w, stripeEreignis({ id: 'evt_erst_fremd_evidenz' }))
    assert.equal(evidenz.ok, false)
    assert.equal(!evidenz.ok && evidenz.grund, 'ZUORDNUNG')
    assert.equal(!evidenz.ok && evidenz.berechtigt, false)
    assert.deepEqual(!evidenz.ok && evidenz.speicher, { bekannt: false })

    w.ports.anbieterStandLesen = async () => stripeAboStand()
    const schreiben = await senden(w, stripeEreignis({ id: 'evt_erst_fremd_schreiben' }))
    assert.equal(schreiben.ok, false)
    assert.equal(!schreiben.ok && schreiben.grund, 'ZUORDNUNG')
    assert.equal(!schreiben.ok && schreiben.berechtigt, false)
    assert.deepEqual(!schreiben.ok && schreiben.speicher, { bekannt: false })

    assert.equal(w.speicher.lesen('stripe', TEST_ABO)?.konto, TEST_KONTO_FREMD)
    assert.equal(w.ereignisse.gelesen('evt_erst_fremd_evidenz'), null)
    assert.equal(w.ereignisse.gelesen('evt_erst_fremd_schreiben'), null)
  })
})

describe('B02-R1: ungültige Anbieterstände am Webhook', () => {
  test('ungültige Zeit- und Identitätsnachweise geben nichts frei', async () => {
    const w = welt()
    const zeit = await senden(w, stripeEreignis({ id: 'evt_jetzt_ungueltig' }), { jetztMs: Number.NaN })
    assert.equal(zeit.ok, false)
    assert.equal(!zeit.ok && zeit.grund, 'EVIDENZ')
    assert.equal(w.speicher.alle().length, 0)

    const stand = await senden(w, stripeEreignis({ id: 'evt_stand_ungueltig' }), { anbieterStand: 'kein-zeitpunkt' })
    assert.equal(stand.ok, false)
    assert.equal(!stand.ok && stand.grund, 'EVIDENZ')
    assert.equal(w.speicher.alle().length, 0)
  })

  test('unvollständige oder nicht verifizierbare Anbieterwerte geben nichts frei', async () => {
    for (const snapshot of [
      { id: TEST_ABO, customer: TEST_KUNDE, status: 'active' },
      stripeAboStand({ cancelAtPeriodEnd: 'true' as unknown as boolean }),
      { ...stripeAboStand(), currentPeriodEnd: TEST_PERIODE_START },
      { ...stripeAboStand(), pauseCollection: undefined },
      { ...stripeAboStand(), customer: null },
      { ...stripeAboStand(), cancelAtPeriodEnd: false, cancel_at_period_end: true },
      null,
      'active',
    ]) {
      const w = welt({ snapshot: snapshot as never })
      const ausgang = await senden(w, stripeEreignis({ id: `evt_bad_${JSON.stringify(snapshot)}` }))
      assert.equal(ausgang.ok, false, JSON.stringify(snapshot))
      assert.equal(w.speicher.alle().length, 0)
    }
  })
})

test('Live-Webhook bleibt PREPARED_DISABLED', () => {
  assert.deepEqual(stripeWebhookEmpfangen({}), {
    ok: false,
    grund: 'PREPARED_DISABLED',
    berechtigt: false,
    geschrieben: false,
    wiederaufnahme: false,
    speicher: { bekannt: false },
  })
  assert.equal(netz, 0)
})
