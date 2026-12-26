import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, test } from 'node:test'

import {
  stripeAboObjekt,
  stripeAboStand,
  stripeEreignis,
  TEST_ABO,
  TEST_ANBIETER_STAND,
  TEST_GEHEIMNIS,
  TEST_JETZT_MS,
  TEST_KONTO,
  TEST_KONTO_FREMD,
  TEST_KUNDE,
} from '@/lib/abo/stripe/fixtures'
import { stripeSignaturKopf } from '@/lib/abo/stripe/webhook'
import { fingerabdruckLokalBilden } from '@/lib/abo/stripe/integration/fingerabdruck'
import {
  ereignisIdentitaetLesen,
  IDENTITAET_SOLL_HASH_ABO,
  IDENTITAET_SOLL_HASH_IGNORIERT,
} from '@/lib/abo/stripe/integration/identitaet'
import * as PersistenzFehlerModul from '@/lib/abo/stripe/integration/persistenzfehler'
import {
  persistenzFehlerAusUnbekannt,
  persistenzFehlerErzeugen,
  persistenzFehlerNachSchreibport,
  persistenzFehlerPruefen,
  schreibvorgangKontextAnlegen,
} from '@/lib/abo/stripe/integration/persistenzfehler'
import { transaktionalenSpeicherAnlegen, type SpeicherOptionen } from '@/lib/abo/stripe/integration/speicher'
import { integrationLokalVerarbeiten, type IntegrationsPorts, type Schreibadapter } from '@/lib/abo/stripe/integration/verarbeitung'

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

function snapshotMitVersion(
  teile: Parameters<typeof stripeAboStand>[0] = {},
  version: string | number | null = TEST_ANBIETER_STAND,
) {
  const stand = stripeAboStand(teile) as Record<string, unknown>
  if (version !== null) stand.anbieterStand = version
  return stand
}

function welt(optionen: SpeicherOptionen & { snapshot?: Record<string, unknown> | null; binden?: boolean } = {}) {
  const speicher = transaktionalenSpeicherAnlegen(optionen)
  speicher.kontoAktivieren(TEST_KONTO)
  speicher.kontoAktivieren(TEST_KONTO_FREMD)
  if (optionen.binden !== false) {
    speicher.identitaetBinden({ konto: TEST_KONTO, kunde: TEST_KUNDE, abo: TEST_ABO })
  }
  const snapshot = optionen.snapshot === undefined ? snapshotMitVersion() : optionen.snapshot
  return {
    speicher,
    ports: {
      identitaetLesen: speicher.identitaetLesen,
      ereignisLesen: speicher.ereignisLesen,
      anbieterStandLesen: async () => snapshot,
      fingerabdruckBilden: speicher.fingerabdruckBilden,
      schreibadapter: speicher.schreibadapter,
      sitzungWiederverwendenErlaubt: speicher.sitzungWiederverwendenErlaubt,
      sitzungNeu: speicher.sitzungNeu,
    },
  }
}

async function senden(
  w: ReturnType<typeof welt>,
  ereignis: ReturnType<typeof stripeEreignis>,
  extra: { geheimnis?: string; kopf?: string; jetztMs?: number; rohkoerper?: string; clientKonto?: unknown } = {},
) {
  const rohkoerper = extra.rohkoerper ?? JSON.stringify(ereignis)
  const jetztMs = extra.jetztMs ?? TEST_JETZT_MS
  return integrationLokalVerarbeiten({
    rohkoerper,
    signaturKopf: 'kopf' in extra ? extra.kopf : stripeSignaturKopf(rohkoerper, extra.geheimnis ?? TEST_GEHEIMNIS, Math.floor(jetztMs / 1000)),
    geheimnis: TEST_GEHEIMNIS,
    jetztMs,
    ports: w.ports,
    clientKonto: extra.clientKonto,
  })
}

describe('S3.2: Signatur und Vertrauensgrenzen', () => {
  test('gültige Signatur verarbeitet, ungültige und manipulierte Ereignisse nicht', async () => {
    const w = welt()
    const ereignis = stripeEreignis()
    const roh = JSON.stringify(ereignis)
    const gut = await senden(w, ereignis)
    assert.equal(gut.ok, true)
    assert.equal(gut.ok && gut.ausgang, 'VERARBEITET')
    assert.equal(gut.ok && gut.aboGueltig, true)
    assert.equal(gut.produktberechtigt, false)

    const leer = welt()
    assert.equal((await senden(leer, ereignis, { kopf: undefined })).ok, false)
    assert.equal((await senden(leer, ereignis, { kopf: 't=1,v1=00' })).ok, false)
    assert.equal((await senden(leer, ereignis, { geheimnis: 'whsec_anderes' })).ok, false)
    const alt = Math.floor(TEST_JETZT_MS / 1000) - 3600
    assert.equal((await senden(leer, ereignis, { kopf: stripeSignaturKopf(roh, TEST_GEHEIMNIS, alt) })).ok, false)

    const manipuliert = JSON.stringify({ ...ereignis, data: { object: stripeAboObjekt({ status: 'canceled' }) } })
    const kopf = stripeSignaturKopf(roh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000))
    const manipuliertAusgang = await senden(leer, ereignis, { rohkoerper: manipuliert, kopf })
    assert.equal(manipuliertAusgang.ok, false)
    if (!manipuliertAusgang.ok) assert.equal(manipuliertAusgang.grund, 'HERKUNFT')
    assert.equal(leer.speicher.alleEreignisse().length, 0)
    assert.equal(leer.speicher.alleAbos().length, 0)
    assert.equal(netz, 0)
  })

  test('Ereignisinhalt ohne gelesenen Anbieterstand begründet keinen Stand', async () => {
    const w = welt({ snapshot: snapshotMitVersion({ status: 'canceled' }) })
    const ausgang = await senden(w, stripeEreignis({ object: stripeAboObjekt({ status: 'active' }) }))
    assert.equal(ausgang.ok, true)
    assert.equal(ausgang.ok && ausgang.aboGueltig, false)
    assert.equal(w.speicher.aboLesen(TEST_ABO)?.status, 'beendet')
  })

  test('fremde, fehlende und clientseitige Kontozuordnung schreibt nichts', async () => {
    const fehlend = welt({ binden: false })
    const fehlt = await senden(fehlend, stripeEreignis())
    assert.equal(fehlt.ok, false)
    if (!fehlt.ok) assert.equal(fehlt.grund, 'ZUORDNUNG')
    assert.equal(fehlend.speicher.alleEreignisse().length, 0)

    const fremd = welt({ binden: false })
    fremd.speicher.identitaetBinden({ konto: TEST_KONTO_FREMD, kunde: 'cus_fremd', abo: 'sub_fremd' })
    const fremdAusgang = await senden(fremd, stripeEreignis())
    assert.equal(fremdAusgang.ok, false)
    if (!fremdAusgang.ok) assert.equal(fremdAusgang.grund, 'ZUORDNUNG')
    assert.equal(fremd.speicher.alleAbos().length, 0)

    const client = welt()
    const clientAusgang = await senden(client, stripeEreignis(), { clientKonto: TEST_KONTO_FREMD })
    assert.equal(clientAusgang.ok, false)
    if (!clientAusgang.ok) assert.equal(clientAusgang.grund, 'ZUORDNUNG')
    assert.equal(client.speicher.alleEreignisse().length, 0)
    assert.equal(netz, 0)
  })
})

describe('S3.3: Idempotenz, Widerspruch, Reihenfolge, Teilzustand', () => {
  test('identische Wiederholung bleibt idempotent und liest die aktuelle Abo-Gültigkeit', async () => {
    const w = welt()
    const erst = await senden(w, stripeEreignis({ id: 'evt_wieder' }))
    assert.equal(erst.ok && erst.ausgang, 'VERARBEITET')
    w.ports.anbieterStandLesen = async () => snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:01:00.000Z')
    const spaeter = stripeEreignis({
      id: 'evt_ende',
      object: stripeAboObjekt({ status: 'canceled' }),
    })
    spaeter.created = Math.floor(TEST_JETZT_MS / 1000) + 60
    const ende = await senden(w, spaeter)
    assert.equal(ende.ok && ende.aboGueltig, false)
    const wieder = await senden(w, stripeEreignis({ id: 'evt_wieder' }))
    assert.equal(wieder.ok && wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(wieder.ok && wieder.aboGueltig, false)
    assert.equal(wieder.ok && wieder.ereignisGeschrieben, false)
    assert.equal(w.speicher.alleEreignisse().filter((zeile) => zeile.ereignisId === 'evt_wieder').length, 1)
    assert.equal(w.speicher.aboLesen(TEST_ABO)?.status, 'beendet')
  })

  test('widersprüchliche Ereignisidentität wird abgelehnt und ändert nichts', async () => {
    const w = welt()
    assert.equal((await senden(w, stripeEreignis({ id: 'evt_konflikt' }))).ok, true)
    const vorher = w.speicher.aboLesen(TEST_ABO)
    const anderes = stripeEreignis({ id: 'evt_konflikt', object: stripeAboObjekt({ customer: 'cus_anders' }) })
    const konflikt = await senden(w, anderes)
    assert.equal(konflikt.ok, false)
    if (!konflikt.ok) assert.equal(konflikt.grund, 'WIDERSPRUCH')
    assert.deepEqual(w.speicher.aboLesen(TEST_ABO), vorher)
    assert.equal(w.speicher.ereignisLesen('evt_konflikt')?.status, 'aktiv')
  })

  test('gleiche Kennung und gleicher Typ mit anderem Kunden oder anderem Abo bleiben Widerspruch', async () => {
    const w = welt()
    assert.equal((await senden(w, stripeEreignis({ id: 'evt_inhalt' }))).ok, true)
    const andererKunde = await senden(w, stripeEreignis({ id: 'evt_inhalt', object: stripeAboObjekt({ customer: 'cus_fremd' }) }))
    assert.equal(andererKunde.ok, false)
    if (!andererKunde.ok) assert.equal(andererKunde.grund, 'WIDERSPRUCH')
    const anderesAbo = await senden(w, stripeEreignis({ id: 'evt_inhalt', object: stripeAboObjekt({ id: 'sub_anders' }) }))
    assert.equal(anderesAbo.ok, false)
    if (!anderesAbo.ok) assert.equal(anderesAbo.grund, 'WIDERSPRUCH')
    assert.equal(w.speicher.aboLesen(TEST_ABO)?.status, 'aktiv')
  })

  test('widersprüchliche Wiederholung eines ignorierten Ereignisses ändert nichts', async () => {
    const w = welt()
    const erst = await senden(w, stripeEreignis({ id: 'evt_ignoriert', type: 'charge.succeeded' }))
    assert.equal(erst.ok && erst.ausgang, 'IGNORIERT')
    const anders = stripeEreignis({ id: 'evt_ignoriert', type: 'charge.succeeded', object: stripeAboObjekt({ customer: 'cus_anders' }) })
    const konflikt = await senden(w, anders)
    assert.equal(konflikt.ok, false)
    if (!konflikt.ok) assert.equal(konflikt.grund, 'WIDERSPRUCH')
    const zeit = stripeEreignis({ id: 'evt_ignoriert', type: 'charge.succeeded' })
    zeit.created = Math.floor(TEST_JETZT_MS / 1000) + 15
    const zeitKonflikt = await senden(w, zeit)
    assert.equal(zeitKonflikt.ok, false)
    if (!zeitKonflikt.ok) assert.equal(zeitKonflikt.grund, 'WIDERSPRUCH')
    assert.equal(w.speicher.alleEreignisse().length, 1)
    assert.equal(w.speicher.alleAbos().length, 0)
  })

  test('verspäteter Anbieterstand überschreibt keinen neueren Stand', async () => {
    const w = welt({ snapshot: snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:02:00.000Z') })
    const neu = stripeEreignis({ id: 'evt_neu' })
    neu.created = Math.floor(TEST_JETZT_MS / 1000) - 30
    assert.equal((await senden(w, neu)).ok, true)
    assert.equal(w.speicher.aboLesen(TEST_ABO)?.status, 'beendet')
    assert.equal(w.speicher.aboLesen(TEST_ABO)?.anbieterStand, '2026-12-15T12:02:00.000Z')
    w.ports.anbieterStandLesen = async () => snapshotMitVersion({ status: 'active' }, '2026-12-15T12:00:00.000Z')
    const alt = stripeEreignis({ id: 'evt_alt' })
    alt.created = Math.floor(TEST_JETZT_MS / 1000) + 90
    const spaet = await senden(w, alt)
    assert.equal(spaet.ok && spaet.uebernahme, 'VERALTET')
    assert.equal(spaet.ok && spaet.aboGeaendert, false)
    assert.equal(w.speicher.aboLesen(TEST_ABO)?.status, 'beendet')
  })

  test('fehlende Snapshot-Version und widersprüchliche Zeit bleiben geschlossen', async () => {
    const ohne = welt({ snapshot: snapshotMitVersion({}, null) })
    const fehlt = await senden(ohne, stripeEreignis({ id: 'evt_ohne_version' }))
    assert.equal(fehlt.ok, false)
    if (!fehlt.ok) assert.equal(fehlt.grund, 'EVIDENZ')
    assert.equal(ohne.speicher.alleEreignisse().length, 0)

    const ungueltig = welt({ snapshot: snapshotMitVersion({}, 'kein-zeitpunkt') })
    const zeit = await senden(ungueltig, stripeEreignis({ id: 'evt_version_ungueltig' }))
    assert.equal(zeit.ok, false)
    if (!zeit.ok) assert.equal(zeit.grund, 'EVIDENZ')
    assert.equal(ungueltig.speicher.alleAbos().length, 0)

    const zukunft = welt({ snapshot: snapshotMitVersion({}, '2026-12-15T12:10:00.000Z') })
    const spaeter = await senden(zukunft, stripeEreignis({ id: 'evt_version_zukunft' }))
    assert.equal(spaeter.ok, false)
    if (!spaeter.ok) assert.equal(spaeter.grund, 'EVIDENZ')
    assert.equal(zukunft.speicher.alleEreignisse().length, 0)
  })

  test('konkurrierende identische Wiederholungen bleiben idempotent', async () => {
    const w = welt()
    const ereignis = stripeEreignis({ id: 'evt_parallel' })
    const antworten = await Promise.all([senden(w, ereignis), senden(w, ereignis), senden(w, ereignis), senden(w, ereignis)])
    assert.equal(antworten.filter((ausgang) => ausgang.ok && ausgang.ausgang === 'VERARBEITET').length, 1)
    assert.equal(antworten.filter((ausgang) => ausgang.ok && ausgang.ausgang === 'WIEDERHOLUNG').length, 3)
    assert.equal(w.speicher.alleEreignisse().length, 1)
    assert.equal(w.speicher.alleAbos().length, 1)
  })

  test('konkurrierende widersprüchliche Ereignisse und Snapshots erzeugen keinen zweiten Stand', async () => {
    const w = welt()
    let n = 0
    w.ports.anbieterStandLesen = async () => {
      n += 1
      return n === 1
        ? snapshotMitVersion({ status: 'canceled' }, '2026-12-15T12:02:00.000Z')
        : snapshotMitVersion({ status: 'active' }, '2026-12-15T12:00:00.000Z')
    }
    const a = stripeEreignis({ id: 'evt_konflikt_parallel' })
    const b = stripeEreignis({ id: 'evt_konflikt_parallel', object: stripeAboObjekt({ customer: 'cus_anders' }) })
    const antworten = await Promise.all([senden(w, a), senden(w, b)])
    assert.equal(antworten.filter((ausgang) => ausgang.ok).length, 1)
    assert.equal(antworten.filter((ausgang) => !ausgang.ok).length, 1)
    assert.equal(w.speicher.alleEreignisse().length, 1)
    assert.equal(w.speicher.alleAbos().length, 1)
    const bekannt = w.speicher.ereignisLesen('evt_konflikt_parallel')
    assert.ok(bekannt)
    const nachlauf = await senden(w, bekannt?.kunde === 'cus_anders' ? a : b)
    assert.equal(nachlauf.ok, false)
    if (!nachlauf.ok) assert.equal(nachlauf.grund, 'WIDERSPRUCH')
  })

  test('Fehler vor, während und nach der Persistenz hinterlassen keinen Teilzustand', async () => {
    const vorher = welt({ fehlerVorher: true })
    const vor = await senden(vorher, stripeEreignis({ id: 'evt_vor' }))
    assert.equal(vor.ok, false)
    if (!vor.ok) {
      assert.equal(vor.grund, 'PERSISTENZ')
      assert.equal(vor.speicher, 'UNVERAENDERT')
    }
    assert.equal(vorher.speicher.alleEreignisse().length, 0)
    assert.equal(vorher.speicher.alleAbos().length, 0)

    const mitte = welt({ fehlerNachAbo: true })
    const nachAbo = await senden(mitte, stripeEreignis({ id: 'evt_mitte' }))
    assert.equal(nachAbo.ok, false)
    if (!nachAbo.ok) assert.equal(nachAbo.speicher, 'UNVERAENDERT')
    assert.equal(mitte.speicher.alleEreignisse().length, 0)
    assert.equal(mitte.speicher.alleAbos().length, 0)

    const buch = welt({ fehlerImEreignisbuch: true })
    const nachBuch = await senden(buch, stripeEreignis({ id: 'evt_buch' }))
    assert.equal(nachBuch.ok, false)
    if (!nachBuch.ok) assert.equal(nachBuch.speicher, 'UNVERAENDERT')
    assert.equal(buch.speicher.alleEreignisse().length, 0)
    assert.equal(buch.speicher.alleAbos().length, 0)
  })

  test('verlorene Commit-Antwort behauptet keinen Erfolg; die Wiederaufnahme bleibt idempotent', async () => {
    const w = welt({ antwortVerloren: true })
    const verloren = await senden(w, stripeEreignis({ id: 'evt_commit' }))
    assert.equal(verloren.ok, false)
    if (!verloren.ok) {
      assert.equal(verloren.grund, 'PERSISTENZ')
      assert.equal(verloren.wiederaufnahme, true)
      assert.equal(verloren.speicher, 'UNBEKANNT')
    }
    assert.equal(w.speicher.ereignisLesen('evt_commit')?.ausgang, 'VERARBEITET')
    assert.equal(w.speicher.aboLesen(TEST_ABO)?.status, 'aktiv')
    w.speicher.sitzungNeu()
    const wieder = await senden(w, stripeEreignis({ id: 'evt_commit' }))
    assert.equal(wieder.ok && wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(wieder.ok && wieder.ereignisGeschrieben, false)
    assert.equal(w.speicher.alleEreignisse().length, 1)
    assert.equal(w.speicher.alleAbos().length, 1)
  })

  test('übergrosse Zeitwerte und fehlerhafte Portabfragen bleiben geschlossen', async () => {
    const w = welt()
    const riesig = stripeEreignis({ id: 'evt_zeit_riesig' })
    riesig.created = 1e20
    const roh = JSON.stringify(riesig)
    const zeit = await integrationLokalVerarbeiten({
      rohkoerper: roh,
      signaturKopf: stripeSignaturKopf(roh, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports: w.ports,
    })
    assert.equal(zeit.ok, false)
    if (!zeit.ok) {
      assert.equal(zeit.grund, 'EREIGNIS')
      assert.equal(zeit.speicher, 'UNVERAENDERT')
    }
    assert.equal(w.speicher.alleEreignisse().length, 0)

    const ereignisFehler = welt()
    ereignisFehler.ports.ereignisLesen = () => {
      throw new Error('Ereignisbuch nicht lesbar')
    }
    const lesen = await senden(ereignisFehler, stripeEreignis({ id: 'evt_lesen' }))
    assert.equal(lesen.ok, false)
    if (!lesen.ok) {
      assert.equal(lesen.grund, 'PERSISTENZ')
      assert.equal(lesen.speicher, 'UNVERAENDERT')
    }
    assert.equal(ereignisFehler.speicher.alleEreignisse().length, 0)

    const identitaetFehler = welt()
    identitaetFehler.ports.identitaetLesen = () => {
      throw new Error('Bindung nicht lesbar')
    }
    const bindung = await senden(identitaetFehler, stripeEreignis({ id: 'evt_bindung' }))
    assert.equal(bindung.ok, false)
    if (!bindung.ok) {
      assert.equal(bindung.grund, 'PERSISTENZ')
      assert.equal(bindung.produktberechtigt, false)
    }
    assert.equal(identitaetFehler.speicher.alleAbos().length, 0)
    assert.equal(netz, 0)
  })

  test('Checkout-Rückkehr und unbekannte Ereignisse bleiben ohne Abo-Gültigkeit und ohne Produktberechtigung', async () => {
    const w = welt()
    const checkout = await senden(w, stripeEreignis({ id: 'evt_checkout', type: 'checkout.session.completed' }))
    assert.equal(checkout.ok && checkout.ausgang, 'IGNORIERT')
    assert.equal(checkout.ok && checkout.aboGueltig, false)
    assert.equal(checkout.produktberechtigt, false)
    assert.equal(w.speicher.alleAbos().length, 0)
    const unbekannt = await senden(w, stripeEreignis({ id: 'evt_unbekannt', type: 'charge.succeeded' }))
    assert.equal(unbekannt.ok && unbekannt.ausgang, 'IGNORIERT')
    assert.equal(w.speicher.alleAbos().length, 0)
  })

  test('Fingerabdruck unterscheidet fehlende und leere Werte', () => {
    const leer = fingerabdruckLokalBilden({
      ereignisId: 'evt_fp', ereignisTyp: 'customer.subscription.updated', kunde: '', abo: 'sub_fp',
      status: 'aktiv', gueltigAb: '2026-01-01T00:00:00.000Z', gueltigBis: '2099-01-01T00:00:00.000Z', anbieterStand: '2026-06-01T00:00:00.000Z',
    })
    const fehlt = fingerabdruckLokalBilden({
      ereignisId: 'evt_fp', ereignisTyp: 'customer.subscription.updated', kunde: null, abo: 'sub_fp',
      status: 'aktiv', gueltigAb: '2026-01-01T00:00:00.000Z', gueltigBis: '2099-01-01T00:00:00.000Z', anbieterStand: '2026-06-01T00:00:00.000Z',
    })
    assert.notEqual(leer, fehlt)
  })
})

describe('R2: Ereignisidentität und typisierte Persistenzfehler', () => {
  test('feste Identitätsvektoren und Hash-Sollwerte bleiben stabil', () => {
    const abo = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis()))
    const ignoriert = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis({ id: 'evt_ignoriert', type: 'charge.succeeded' })))
    assert.equal(abo.ok && abo.hash, IDENTITAET_SOLL_HASH_ABO)
    assert.equal(ignoriert.ok && ignoriert.hash, IDENTITAET_SOLL_HASH_IGNORIERT)
  })

  test('unterschiedliche ungültige Identitätswerte, fehlender Schlüssel und JSON-null bleiben getrennt', () => {
    const ungueltigA = stripeEreignis({ object: stripeAboObjekt({ status: 1 }) })
    const ungueltigB = stripeEreignis({ object: stripeAboObjekt({ status: 2 }) })
    assert.equal(ereignisIdentitaetLesen(JSON.stringify(ungueltigA)).ok, false)
    assert.equal(ereignisIdentitaetLesen(JSON.stringify(ungueltigB)).ok, false)
    const fehlend = stripeAboObjekt()
    delete (fehlend as { cancel_at_period_end?: unknown }).cancel_at_period_end
    const fehlendLage = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis({ object: fehlend })))
    const nullLage = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis({ object: stripeAboObjekt({ cancel_at_period_end: null }) })))
    assert.equal(fehlendLage.ok && fehlendLage.identitaet.cancelAtPeriodEnd.lage, 'FEHLEND')
    assert.equal(nullLage.ok && nullLage.identitaet.cancelAtPeriodEnd.lage, 'NULL')
    assert.notEqual(fehlendLage.ok && fehlendLage.hash, nullLage.ok && nullLage.hash)
  })

  test('mehrdeutige Periodenquellen und doppelte JSON-Schlüssel werden abgelehnt', () => {
    const mehrdeutig = stripeEreignis({
      object: stripeAboObjekt({ period_start: 1_796_083_200, period_end: 1_798_761_600 }),
    })
    assert.equal(ereignisIdentitaetLesen(JSON.stringify(mehrdeutig)).ok, false)
    const doppelt = '{"id":"evt_doppelt","type":"customer.subscription.updated","created":1765800000,"data":{"object":{"id":"sub_synthetisch_1","object":"subscription","customer":"cus_synthetisch_1","status":"active","status":"canceled","cancel_at_period_end":false,"pause_collection":null,"current_period_start":1796083200,"current_period_end":1798761600}}}'
    assert.equal(ereignisIdentitaetLesen(doppelt).ok, false)
  })

  test('abweichendes cancel_at_period_end und pause_collection sind Widerspruch', async () => {
    const w = welt()
    assert.equal((await senden(w, stripeEreignis({ id: 'evt_cancel' }))).ok, true)
    const cancel = await senden(w, stripeEreignis({ id: 'evt_cancel', object: stripeAboObjekt({ cancel_at_period_end: true }) }))
    assert.equal(cancel.ok, false)
    if (!cancel.ok) assert.equal(cancel.grund, 'WIDERSPRUCH')
    const pause = await senden(w, stripeEreignis({
      id: 'evt_cancel',
      object: stripeAboObjekt({ pause_collection: { behavior: 'void', resumes_at: 1_798_761_600 } }),
    }))
    assert.equal(pause.ok, false)
    if (!pause.ok) assert.equal(pause.grund, 'WIDERSPRUCH')
  })

  test('identische Wiederholung braucht keinen erreichbaren Anbieterstand', async () => {
    const w = welt()
    assert.equal((await senden(w, stripeEreignis({ id: 'evt_ohne_anbieter' }))).ok, true)
    w.ports.anbieterStandLesen = async () => {
      throw new Error('Anbieter nicht erreichbar')
    }
    const wieder = await senden(w, stripeEreignis({ id: 'evt_ohne_anbieter' }))
    assert.equal(wieder.ok && wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(wieder.ok && wieder.aboGueltig, true)
  })

  test('unbekannte und widersprüchliche typisierte Fehler bleiben geschlossen', () => {
    const widerspruch = persistenzFehlerPruefen({
      name: 'PersistenzFehler',
      code: 'WIDERSPRUCH',
      speicher: 'UNBEKANNT',
      wiederaufnahme: true,
      geschrieben: false,
      sqlstate: 'JT001',
      phase: 'VOR_COMMIT',
    })
    assert.equal(widerspruch.code, 'UNBEKANNT')
    assert.equal(widerspruch.geschrieben, null)
    const unbekannt = persistenzFehlerAusUnbekannt({ irgendwas: true }, 'COMMIT_GESENDET')
    assert.equal(unbekannt.code, 'UNBEKANNT')
    assert.equal(unbekannt.geschrieben, null)
    const bekannt = persistenzFehlerAusUnbekannt({ code: 'JT001' }, 'VOR_COMMIT')
    assert.equal(bekannt.code, 'UNBEKANNT')
    assert.equal(bekannt.geschrieben, null)
  })

  test('COMMIT_GESENDET gilt vor dem Absenden; unklarer Abschluss belastet die Sitzung', async () => {
    const verloren = welt({ antwortVerloren: true })
    const commit = await senden(verloren, stripeEreignis({ id: 'evt_commit_gesendet' }))
    assert.equal(commit.ok, false)
    if (!commit.ok) {
      assert.equal(commit.speicher, 'UNBEKANNT')
      assert.equal(commit.geschrieben, null)
      assert.equal(commit.wiederaufnahme, true)
    }
    assert.equal(verloren.speicher.sitzungWiederverwendenErlaubt(), false)
    assert.equal(verloren.speicher.ereignisLesen('evt_commit_gesendet')?.ausgang, 'VERARBEITET')
  })

  test('nachweislich zurückgerollter Schreibversuch bleibt UNVERAENDERT', async () => {
    const vorher = welt({ fehlerVorher: true })
    const vor = await senden(vorher, stripeEreignis({ id: 'evt_rollback' }))
    assert.equal(vor.ok, false)
    if (!vor.ok) {
      assert.equal(vor.speicher, 'UNVERAENDERT')
      assert.equal(vor.geschrieben, false)
    }
    const verloren = welt({ antwortVerloren: true })
    const commit = await senden(verloren, stripeEreignis({ id: 'evt_sitzung' }))
    assert.equal(commit.ok, false)
    if (!commit.ok) {
      assert.equal(commit.speicher, 'UNBEKANNT')
      assert.equal(commit.geschrieben, null)
    }
    const gleicheSitzung = await senden(verloren, stripeEreignis({ id: 'evt_sitzung' }))
    assert.equal(gleicheSitzung.ok, false)
    if (!gleicheSitzung.ok) assert.equal(gleicheSitzung.speicher, 'UNBEKANNT')
    verloren.speicher.sitzungNeu()
    const neu = await senden(verloren, stripeEreignis({ id: 'evt_sitzung' }))
    assert.equal(neu.ok && neu.ausgang, 'WIEDERHOLUNG')
    void persistenzFehlerErzeugen
  })
})

describe('R3: Ereigniszeit, Snapshot-Version und Transaktionsnachweis', () => {
  test('ignoriertes Ereignis speichert die Erstellungszeit nur in der Identität und keine Snapshot-Version', async () => {
    const w = welt()
    const ereignis = stripeEreignis({ id: 'evt_r3_ignoriert', type: 'charge.succeeded' })
    const erst = await senden(w, ereignis)
    assert.equal(erst.ok && erst.ausgang, 'IGNORIERT')
    const zeile = w.speicher.ereignisLesen('evt_r3_ignoriert')
    assert.ok(zeile)
    assert.equal(zeile?.anbieterStand, null)
    assert.equal(zeile?.status, null)
    assert.equal(zeile?.identitaet.ereignisErstellt.length > 0, true)
    assert.notEqual(zeile?.anbieterStand, zeile?.identitaet.ereignisErstellt)
    const wieder = await senden(w, ereignis)
    assert.equal(wieder.ok && wieder.ausgang, 'WIEDERHOLUNG')
    assert.equal(w.speicher.ereignisLesen('evt_r3_ignoriert')?.anbieterStand, null)
    const zeit = stripeEreignis({ id: 'evt_r3_ignoriert', type: 'charge.succeeded' })
    zeit.created = Math.floor(TEST_JETZT_MS / 1000) + 21
    const konflikt = await senden(w, zeit)
    assert.equal(konflikt.ok, false)
    if (!konflikt.ok) assert.equal(konflikt.grund, 'WIDERSPRUCH')
    assert.equal(w.speicher.alleEreignisse().length, 1)
    assert.equal(w.speicher.alleAbos().length, 0)
  })

  test('vorgetäuschte Snapshot-Version eines ignorierten Ereignisses wird abgelehnt', async () => {
    const w = welt()
    const ident = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis({ id: 'evt_r3_fake', type: 'charge.succeeded' })))
    assert.equal(ident.ok, true)
    if (!ident.ok) return
    const kontext = schreibvorgangKontextAnlegen()
    await assert.rejects(
      () => w.speicher.dauerhaftVerarbeiten({
        ereignisId: ident.identitaet.ereignisId,
        ereignisTyp: ident.identitaet.ereignisTyp,
        kunde: TEST_KUNDE,
        abo: TEST_ABO,
        status: null,
        gueltigAb: null,
        gueltigBis: null,
        anbieterStand: ident.identitaet.ereignisErstellt,
        fingerabdruck: fingerabdruckLokalBilden({
          ereignisId: ident.identitaet.ereignisId,
          ereignisTyp: ident.identitaet.ereignisTyp,
          kunde: TEST_KUNDE,
          abo: TEST_ABO,
          status: null,
          gueltigAb: null,
          gueltigBis: null,
          anbieterStand: ident.identitaet.ereignisErstellt,
        }),
        jetztMs: TEST_JETZT_MS,
        ereignisIdentitaet: ident.hash,
        identitaet: ident.identitaet,
      }, kontext),
      (fehler: unknown) => {
        const geprueft = w.speicher.schreibfehlerPruefen(fehler, kontext)
        assert.equal(geprueft.code, 'EVIDENZ')
        return true
      },
    )
    assert.equal(w.speicher.alleEreignisse().length, 0)
  })

  test('erfolgreicher Commit mit anschliessendem ECONNRESET bleibt UNBEKANNT', async () => {
    const w = welt()
    w.ports.schreibadapter = {
      ...w.ports.schreibadapter,
      dauerhaftVerarbeiten: async (eingabe, kontext) => {
        await w.speicher.dauerhaftVerarbeiten(eingabe, kontext)
        const fehler = new Error('read ECONNRESET') as Error & { code: string }
        fehler.code = 'ECONNRESET'
        throw fehler
      },
    }
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r3_reset' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNBEKANNT')
      assert.equal(ausgang.geschrieben, null)
      assert.equal(ausgang.wiederaufnahme, true)
    }
    assert.equal(w.speicher.ereignisLesen('evt_r3_reset')?.ausgang, 'VERARBEITET')
  })

  test('erfolgreicher Commit mit untypisiertem Fehlercode bleibt UNBEKANNT', async () => {
    const w = welt()
    w.ports.schreibadapter = {
      ...w.ports.schreibadapter,
      dauerhaftVerarbeiten: async (eingabe, kontext) => {
        await w.speicher.dauerhaftVerarbeiten(eingabe, kontext)
        throw { code: 'XX000' }
      },
    }
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r3_xx' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNBEKANNT')
      assert.equal(ausgang.geschrieben, null)
      assert.equal(ausgang.wiederaufnahme, true)
    }
  })

  test('JT001, JT002 und JT003 ohne bestätigten Rollback bleiben UNBEKANNT', async () => {
    for (const sqlstate of ['JT001', 'JT002', 'JT003'] as const) {
      const w = welt()
      w.ports.schreibadapter = {
        ...w.ports.schreibadapter,
        dauerhaftVerarbeiten: async () => {
          throw { code: sqlstate }
        },
      }
      const ausgang = await senden(w, stripeEreignis({ id: `evt_r3_${sqlstate}` }))
      assert.equal(ausgang.ok, false)
      if (!ausgang.ok) {
        assert.equal(ausgang.grund, 'PERSISTENZ')
        assert.equal(ausgang.speicher, 'UNBEKANNT')
        assert.equal(ausgang.geschrieben, null)
        assert.equal(ausgang.wiederaufnahme, true)
      }
      assert.equal(w.speicher.alleEreignisse().length, 0)
    }
  })

  test('manipuliertes Fehlerobjekt mit vorgetäuschter Phase VOR_COMMIT bleibt UNBEKANNT', async () => {
    const w = welt()
    w.ports.schreibadapter = {
      ...w.ports.schreibadapter,
      dauerhaftVerarbeiten: async () => {
        throw persistenzFehlerErzeugen({ code: 'WIDERSPRUCH', phase: 'VOR_COMMIT', sqlstate: 'JT001' })
      },
    }
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r3_fake_phase' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNBEKANNT')
      assert.equal(ausgang.geschrieben, null)
      assert.equal(ausgang.wiederaufnahme, true)
    }
    const ohneNachweis = persistenzFehlerNachSchreibport(
      persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }),
      schreibvorgangKontextAnlegen(),
    )
    assert.equal(ohneNachweis.code, 'UNBEKANNT')
    const kopie = persistenzFehlerNachSchreibport({
      ...persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }),
    }, schreibvorgangKontextAnlegen())
    assert.equal(kopie.code, 'UNBEKANNT')
  })

  test('nachweislich bestätigter Rollback bleibt UNVERAENDERT', async () => {
    const w = welt({ fehlerVorher: true })
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r3_rollback' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNVERAENDERT')
      assert.equal(ausgang.geschrieben, false)
      assert.equal(ausgang.wiederaufnahme, false)
    }
    assert.equal(w.speicher.alleEreignisse().length, 0)
  })

  test('Fehler vor Übergabe an den Schreibport bleibt ohne Schreibversuch', async () => {
    const w = welt()
    w.ports.fingerabdruckBilden = () => {
      throw new Error('Fingerabdruck nicht bildbar')
    }
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r3_finger' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.grund, 'PERSISTENZ')
      assert.equal(ausgang.speicher, 'UNVERAENDERT')
      assert.equal(ausgang.geschrieben, false)
    }
    assert.equal(w.speicher.alleEreignisse().length, 0)
  })

  test('Wiederaufnahme nach unbekanntem Commit-Ergebnis und belastete Sitzung', async () => {
    const w = welt({ antwortVerloren: true })
    const verloren = await senden(w, stripeEreignis({ id: 'evt_r3_resume' }))
    assert.equal(verloren.ok, false)
    if (!verloren.ok) {
      assert.equal(verloren.speicher, 'UNBEKANNT')
      assert.equal(verloren.geschrieben, null)
    }
    const gleiche = await senden(w, stripeEreignis({ id: 'evt_r3_resume' }))
    assert.equal(gleiche.ok, false)
    if (!gleiche.ok) assert.equal(gleiche.speicher, 'UNBEKANNT')
    w.speicher.sitzungNeu()
    const wieder = await senden(w, stripeEreignis({ id: 'evt_r3_resume' }))
    assert.equal(wieder.ok && wieder.ausgang, 'WIEDERHOLUNG')
  })
})

function rollbackEingabe(id: string) {
  const gelesen = ereignisIdentitaetLesen(JSON.stringify(stripeEreignis({ id })))
  if (!gelesen.ok) throw new Error('identitaet')
  const fingerEingabe = {
    ereignisId: gelesen.identitaet.ereignisId,
    ereignisTyp: gelesen.identitaet.ereignisTyp,
    kunde: TEST_KUNDE,
    abo: TEST_ABO,
    status: 'aktiv',
    gueltigAb: '2026-12-01T00:00:00.000Z',
    gueltigBis: '2027-01-01T00:00:00.000Z',
    anbieterStand: TEST_ANBIETER_STAND,
  }
  return {
    ...fingerEingabe,
    fingerabdruck: fingerabdruckLokalBilden(fingerEingabe),
    jetztMs: TEST_JETZT_MS,
    ereignisIdentitaet: gelesen.hash,
    identitaet: gelesen.identitaet,
  }
}

describe('R4: Rollback-Nachweisautorität', () => {
  test('keine frei aufrufbare Rollback-Bestätigung ohne aktive Transaktion', async () => {
    assert.equal('rollbackNachweisBestaetigen' in PersistenzFehlerModul, false)
    assert.equal('persistenzFehlerNachRollback' in PersistenzFehlerModul, false)
    assert.equal('transaktionAusfuehren' in PersistenzFehlerModul, false)
    assert.equal('speicherSchreibvorgangAusfuehren' in PersistenzFehlerModul, false)
    assert.equal('nativerSchreibvorgangAusfuehren' in PersistenzFehlerModul, false)
    const ohneTransaktion = persistenzFehlerNachSchreibport(
      persistenzFehlerErzeugen({ code: 'WIDERSPRUCH', phase: 'VOR_COMMIT', sqlstate: 'JT001' }),
      schreibvorgangKontextAnlegen(),
    )
    assert.equal(ohneTransaktion.code, 'UNBEKANNT')
    assert.equal(ohneTransaktion.geschrieben, null)
    const kontext = schreibvorgangKontextAnlegen()
    assert.equal('stripeSchreibadapterLauf' in PersistenzFehlerModul, false)
    assert.equal('adapterLaufBinden' in PersistenzFehlerModul, false)
    assert.equal('adapterAufrufErlaubt' in PersistenzFehlerModul, false)
    const ohneRollback = persistenzFehlerNachSchreibport(
      persistenzFehlerErzeugen({ code: 'WIDERSPRUCH', phase: 'VOR_COMMIT', sqlstate: 'JT001' }),
      kontext,
    )
    assert.equal(ohneRollback.code, 'UNBEKANNT')
    assert.equal(ohneRollback.geschrieben, null)
  })

  test('bestätigter Rollback ist unveränderlich und nur einmal verbrauchbar', async () => {
    const w = welt({ fehlerVorher: true })
    const kontext = schreibvorgangKontextAnlegen()
    let gefangen: unknown
    try {
      await w.speicher.dauerhaftVerarbeiten(rollbackEingabe('evt_r4_rollback'), kontext)
    } catch (fehler) {
      gefangen = fehler
    }
    assert.ok(gefangen && typeof gefangen === 'object')
    assert.equal(Object.isFrozen(gefangen), true)
    assert.throws(() => {
      ;(gefangen as { code: string }).code = 'UNBEKANNT'
    })
    const kopie = w.speicher.schreibfehlerPruefen({ ...(gefangen as object) }, kontext)
    assert.equal(kopie.code, 'UNBEKANNT')
    const erst = w.speicher.schreibfehlerPruefen(gefangen, kontext)
    assert.equal(erst.code, 'UNVERAENDERT')
    assert.equal(erst.geschrieben, false)
    const wiederverwendet = w.speicher.schreibfehlerPruefen(gefangen, kontext)
    assert.equal(wiederverwendet.code, 'UNBEKANNT')
    assert.equal(wiederverwendet.geschrieben, null)
  })

  test('fremder Rollback-Nachweis nach erfolgreichem Commit bleibt UNBEKANNT', async () => {
    const vorher = welt({ fehlerVorher: true })
    const fremdKontext = schreibvorgangKontextAnlegen()
    let fremderNachweis: unknown
    try {
      await vorher.speicher.dauerhaftVerarbeiten(rollbackEingabe('evt_r4_fremd_quelle'), fremdKontext)
    } catch (fehler) {
      fremderNachweis = fehler
    }
    assert.ok(fremderNachweis)
    const w = welt()
    w.ports.schreibadapter = {
      ...w.ports.schreibadapter,
      dauerhaftVerarbeiten: async (eingabe, kontext) => {
        await w.speicher.dauerhaftVerarbeiten(eingabe, kontext)
        throw fremderNachweis
      },
    }
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r4_fremd' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNBEKANNT')
      assert.equal(ausgang.geschrieben, null)
      assert.equal(ausgang.wiederaufnahme, true)
    }
    assert.equal(w.speicher.ereignisLesen('evt_r4_fremd')?.ausgang, 'VERARBEITET')
  })

  test('tatsächlich bestätigter Rollback bleibt UNVERAENDERT', async () => {
    const w = welt({ fehlerVorher: true })
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r4_rollback_ok' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNVERAENDERT')
      assert.equal(ausgang.geschrieben, false)
      assert.equal(ausgang.wiederaufnahme, false)
    }
    assert.equal(w.speicher.alleEreignisse().length, 0)
  })
})

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((fertig) => {
    resolve = fertig
  })
  return { promise, resolve }
}

async function rollbackMitKontext(
  w: ReturnType<typeof welt>,
  id: string,
  kontext = schreibvorgangKontextAnlegen(),
) {
  try {
    await w.speicher.dauerhaftVerarbeiten(rollbackEingabe(id), kontext)
    throw new Error('Rollback erwartet')
  } catch (fehler) {
    return { kontext, fehler }
  }
}

describe('R5: nebenläufige Vorgangsbindung und Nachweisautorität', () => {
  test('G01: zwei gleichzeitig zurückgerollte Vorgänge behalten ihre eigenen Nachweise', async () => {
    const aBereit = deferred()
    const bBereit = deferred()
    const frei = deferred()
    const a = welt({
      fehlerVorher: true,
      nachBeginn: async () => {
        aBereit.resolve()
        await frei.promise
      },
    })
    const b = welt({
      fehlerVorher: true,
      nachBeginn: async () => {
        bBereit.resolve()
        await frei.promise
      },
    })
    const laufA = rollbackMitKontext(a, 'evt_r5_g01_a')
    const laufB = rollbackMitKontext(b, 'evt_r5_g01_b')
    await Promise.all([aBereit.promise, bBereit.promise])
    frei.resolve()
    const [ausA, ausB] = await Promise.all([laufA, laufB])
    const nachweisA = a.speicher.schreibfehlerPruefen(ausA.fehler, ausA.kontext)
    const nachweisB = b.speicher.schreibfehlerPruefen(ausB.fehler, ausB.kontext)
    assert.equal(nachweisA.speicher, 'UNVERAENDERT')
    assert.equal(nachweisA.geschrieben, false)
    assert.equal(nachweisB.speicher, 'UNVERAENDERT')
    assert.equal(nachweisB.geschrieben, false)
  })

  test('G02: erfolgreicher Commit akzeptiert keinen fremden Rollback-Nachweis', async () => {
    const bFertig = deferred()
    const aDarfZurueck = deferred()
    const b = welt({
      nachBeginn: async () => undefined,
    })
    const bKontext = schreibvorgangKontextAnlegen()
    const bLauf = b.speicher.dauerhaftVerarbeiten(rollbackEingabe('evt_r5_g02_b'), bKontext).then((wert) => {
      bFertig.resolve()
      return wert
    })
    await bFertig.promise
    const bAusgang = await bLauf
    assert.equal(bAusgang.ausgang, 'VERARBEITET')

    const a = welt({
      fehlerVorher: true,
      nachBeginn: async () => {
        await aDarfZurueck.promise
      },
    })
    const aLauf = rollbackMitKontext(a, 'evt_r5_g02_a')
    aDarfZurueck.resolve()
    const ausA = await aLauf
    const fremdBeiB = b.speicher.schreibfehlerPruefen(ausA.fehler, bKontext)
    assert.equal(fremdBeiB.code, 'UNBEKANNT')
    assert.equal(fremdBeiB.geschrieben, null)
    assert.equal(fremdBeiB.wiederaufnahme, true)
    const eigenA = a.speicher.schreibfehlerPruefen(ausA.fehler, ausA.kontext)
    assert.equal(eigenA.speicher, 'UNVERAENDERT')
    assert.equal(eigenA.geschrieben, false)
  })

  test('G03: überkreuzte Nachweise paralleler Vorgänge werden beide abgelehnt', async () => {
    const aBereit = deferred()
    const bBereit = deferred()
    const frei = deferred()
    const a = welt({
      fehlerVorher: true,
      nachBeginn: async () => {
        aBereit.resolve()
        await frei.promise
      },
    })
    const b = welt({
      fehlerVorher: true,
      nachBeginn: async () => {
        bBereit.resolve()
        await frei.promise
      },
    })
    const laufA = rollbackMitKontext(a, 'evt_r5_g03_a')
    const laufB = rollbackMitKontext(b, 'evt_r5_g03_b')
    await Promise.all([aBereit.promise, bBereit.promise])
    frei.resolve()
    const [ausA, ausB] = await Promise.all([laufA, laufB])
    const kreuzA = a.speicher.schreibfehlerPruefen(ausA.fehler, ausB.kontext)
    const kreuzB = b.speicher.schreibfehlerPruefen(ausB.fehler, ausA.kontext)
    assert.equal(kreuzA.code, 'UNBEKANNT')
    assert.equal(kreuzA.geschrieben, null)
    assert.equal(kreuzB.code, 'UNBEKANNT')
    assert.equal(kreuzB.geschrieben, null)
    assert.equal(a.speicher.schreibfehlerPruefen(ausA.fehler, ausA.kontext).speicher, 'UNVERAENDERT')
    assert.equal(b.speicher.schreibfehlerPruefen(ausB.fehler, ausB.kontext).speicher, 'UNVERAENDERT')
  })

  test('G04: fingierte Transaktion mit Callback-Rückgabe true erzeugt keinen Nachweis', async () => {
    assert.equal('transaktionAusfuehren' in PersistenzFehlerModul, false)
    assert.equal('rollbackNachweisBestaetigen' in PersistenzFehlerModul, false)
    assert.equal('speicherSchreibvorgangAusfuehren' in PersistenzFehlerModul, false)
    assert.equal('nativerSchreibvorgangAusfuehren' in PersistenzFehlerModul, false)
    const kontext = schreibvorgangKontextAnlegen()
    const fingiert = persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT' })
    const ohneAutoritaet = persistenzFehlerNachSchreibport(fingiert, kontext)
    assert.equal(ohneAutoritaet.code, 'UNBEKANNT')
    assert.equal(ohneAutoritaet.geschrieben, null)
    assert.equal(ohneAutoritaet.wiederaufnahme, true)
    assert.equal('persistenzFehlerNachAdapterRollback' in PersistenzFehlerModul, false)
    assert.equal('schreibvorgangRollbackBereitstellen' in PersistenzFehlerModul, false)
    assert.equal('stripeSchreibadapterLauf' in PersistenzFehlerModul, false)
    assert.equal('adapterLaufBinden' in PersistenzFehlerModul, false)
    assert.equal('adapterAufrufErlaubt' in PersistenzFehlerModul, false)
    const mintKontext = schreibvorgangKontextAnlegen()
    const fingierterNachweis = persistenzFehlerNachSchreibport(fingiert, mintKontext)
    assert.equal(fingierterNachweis.code, 'UNBEKANNT')
    assert.equal(fingierterNachweis.geschrieben, null)
    assert.equal(fingierterNachweis.wiederaufnahme, true)
  })

  test('G05: tatsächlich bestätigter eigener Rollback bleibt UNVERAENDERT', async () => {
    const w = welt({ fehlerVorher: true })
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r5_g05' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNVERAENDERT')
      assert.equal(ausgang.geschrieben, false)
      assert.equal(ausgang.wiederaufnahme, false)
    }
    assert.equal(w.speicher.alleEreignisse().length, 0)
  })

  test('G06: verlorene Commit-Antwort bleibt trotz späterem SELECT 1 UNBEKANNT', async () => {
    const w = welt({ antwortVerloren: true })
    const verloren = await senden(w, stripeEreignis({ id: 'evt_r5_g06' }))
    assert.equal(verloren.ok, false)
    if (!verloren.ok) {
      assert.equal(verloren.speicher, 'UNBEKANNT')
      assert.equal(verloren.geschrieben, null)
      assert.equal(verloren.wiederaufnahme, true)
    }
    assert.equal(w.speicher.ereignisLesen('evt_r5_g06')?.ausgang, 'VERARBEITET')
    const verfuegbar = w.speicher.ereignisLesen('evt_r5_g06') !== null
    assert.equal(verfuegbar, true)
    const gleiche = await senden(w, stripeEreignis({ id: 'evt_r5_g06' }))
    assert.equal(gleiche.ok, false)
    if (!gleiche.ok) assert.equal(gleiche.speicher, 'UNBEKANNT')
  })

  test('G07: manipulierte, kopierte und wiederverwendete Nachweise werden abgelehnt', async () => {
    const w = welt({ fehlerVorher: true })
    const kontext = schreibvorgangKontextAnlegen()
    const aus = await rollbackMitKontext(w, 'evt_r5_g07', kontext)
    assert.equal(Object.isFrozen(aus.fehler), true)
    assert.throws(() => {
      ;(aus.fehler as { code: string }).code = 'UNBEKANNT'
    })
    const kopie = w.speicher.schreibfehlerPruefen({ ...(aus.fehler as object) }, kontext)
    assert.equal(kopie.code, 'UNBEKANNT')
    const erst = w.speicher.schreibfehlerPruefen(aus.fehler, kontext)
    assert.equal(erst.speicher, 'UNVERAENDERT')
    const wieder = w.speicher.schreibfehlerPruefen(aus.fehler, kontext)
    assert.equal(wieder.code, 'UNBEKANNT')
    assert.equal(wieder.geschrieben, null)
  })
})

describe('R6: gekapselte Nachweisautorität ohne Stacktrace', () => {
  test('persistenzfehler exportiert keine Nachweiserzeugung und keine Phasenbestätigung', async () => {
    const verboten = [
      'adapterLaufBinden',
      'adapterAufrufErlaubt',
      'rollbackNachweisBestaetigen',
      'persistenzFehlerNachRollback',
      'persistenzFehlerNachAdapterRollback',
      'schreibvorgangBeginnen',
      'schreibvorgangRollbackBereitstellen',
      'schreibvorgangNachCommitSchliessen',
      'nachweisAusstellen',
      'transaktionAusfuehren',
      'speicherSchreibvorgangAusfuehren',
      'nativerSchreibvorgangAusfuehren',
    ]
    for (const name of verboten) {
      assert.equal(name in PersistenzFehlerModul, false)
    }
    const quelle = await import('node:fs').then((fs) => fs.readFileSync('lib/abo/stripe/integration/persistenzfehler.ts', 'utf8'))
    assert.equal(quelle.includes('Error().stack'), false)
    assert.equal(quelle.includes('adapterAufrufErlaubt'), false)
    assert.equal(/speicher\.ts|native\.test\.ts/.test(quelle), false)
  })

  test('bestätigter Speicher-Rollback bleibt ohne Dateinamenprüfung UNVERAENDERT', async () => {
    const w = welt({ fehlerVorher: true })
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r6_rollback' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNVERAENDERT')
      assert.equal(ausgang.geschrieben, false)
    }
  })
})

describe('R7: zusammengehörige Adapterverantwortung', () => {
  test('Integrationsvertrag bindet Schreiben und Persistenzbewertung an denselben Adapter', async () => {
    const vertrag: Schreibadapter = welt().speicher.schreibadapter
    assert.equal(typeof vertrag.dauerhaftVerarbeiten, 'function')
    assert.equal(typeof vertrag.schreibfehlerPruefen, 'function')
    const ports: IntegrationsPorts = welt().ports
    assert.equal('dauerhaftVerarbeiten' in ports, false)
    assert.equal('schreibfehlerPruefen' in ports, false)
    assert.equal(typeof ports.schreibadapter.dauerhaftVerarbeiten, 'function')
    assert.equal(typeof ports.schreibadapter.schreibfehlerPruefen, 'function')
    const quelle = await import('node:fs').then((fs) => fs.readFileSync('lib/abo/stripe/integration/verarbeitung.ts', 'utf8'))
    assert.equal(quelle.includes('schreibadapter: Schreibadapter'), true)
    assert.equal(/dauerhaftVerarbeiten: \(eingabe: VerarbeitungsEingabe/.test(quelle.split('export type IntegrationsPorts')[1]?.split('export type IntegrationsAusgang')[0] ?? ''), false)
    assert.equal(quelle.includes('schreibfehlerPruefen?:'), false)
  })

  test('fehlender zusammengehöriger Adapter bleibt UNBEKANNT', async () => {
    const w = welt()
    const ports = {
      ...w.ports,
      schreibadapter: undefined,
    } as unknown as IntegrationsPorts
    const rohkoerper = JSON.stringify(stripeEreignis({ id: 'evt_r7_ohne_adapter' }))
    const ausgang = await integrationLokalVerarbeiten({
      rohkoerper,
      signaturKopf: stripeSignaturKopf(rohkoerper, TEST_GEHEIMNIS, Math.floor(TEST_JETZT_MS / 1000)),
      geheimnis: TEST_GEHEIMNIS,
      jetztMs: TEST_JETZT_MS,
      ports,
    })
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.grund, 'PERSISTENZ')
      assert.equal(ausgang.speicher, 'UNBEKANNT')
      assert.equal(ausgang.geschrieben, null)
      assert.equal(ausgang.wiederaufnahme, true)
    }
    assert.equal(w.speicher.alleEreignisse().length, 0)
  })

  test('bestätigter Rollback bleibt über den zusammengehörigen Adapter UNVERAENDERT', async () => {
    const w = welt({ fehlerVorher: true })
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r7_rollback' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNVERAENDERT')
      assert.equal(ausgang.geschrieben, false)
      assert.equal(ausgang.wiederaufnahme, false)
    }
    assert.equal(w.speicher.alleEreignisse().length, 0)
  })

  test('fremder Nachweis über einen anderen Adapter bleibt UNBEKANNT', async () => {
    const quelle = welt({ fehlerVorher: true })
    const kontext = schreibvorgangKontextAnlegen()
    let fremderNachweis: unknown
    try {
      await quelle.speicher.dauerhaftVerarbeiten(rollbackEingabe('evt_r7_fremd_quelle'), kontext)
    } catch (fehler) {
      fremderNachweis = fehler
    }
    const w = welt()
    w.ports.schreibadapter = {
      dauerhaftVerarbeiten: async (eingabe, vorgang) => {
        await w.speicher.dauerhaftVerarbeiten(eingabe, vorgang)
        throw fremderNachweis
      },
      schreibfehlerPruefen: w.speicher.schreibfehlerPruefen,
    }
    const ausgang = await senden(w, stripeEreignis({ id: 'evt_r7_fremd' }))
    assert.equal(ausgang.ok, false)
    if (!ausgang.ok) {
      assert.equal(ausgang.speicher, 'UNBEKANNT')
      assert.equal(ausgang.geschrieben, null)
      assert.equal(ausgang.wiederaufnahme, true)
    }
  })
})
