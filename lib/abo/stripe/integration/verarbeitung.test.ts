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
import { transaktionalenSpeicherAnlegen, type SpeicherOptionen } from '@/lib/abo/stripe/integration/speicher'
import { integrationLokalVerarbeiten } from '@/lib/abo/stripe/integration/verarbeitung'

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
      dauerhaftVerarbeiten: speicher.dauerhaftVerarbeiten,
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
