import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { aboBerechtigt, berechtigungAusCheckoutRueckkehr, stripeAboStandLesen, stripeAboUebersetzen, stripeStatusUebersetzen } from '@/lib/abo/stripe/uebersetzung'
import { TEST_ANBIETER_STAND, TEST_JETZT_MS, TEST_KONTO, TEST_PERIODE_ENDE, TEST_PERIODE_START, stripeAboStand } from '@/lib/abo/stripe/fixtures'

const uebersetzen = (teile: Parameters<typeof stripeAboStand>[0] = {}, jetztMs = TEST_JETZT_MS) =>
  stripeAboUebersetzen({ meldung: stripeAboStand(teile), konto: TEST_KONTO, anbieterStand: TEST_ANBIETER_STAND, jetztMs })

describe('B09.1 und B09.2: Zustandsübersetzung', () => {
  test('aktive und bestätigte Abos werden aktiv', () => {
    const gelesen = uebersetzen()
    assert.equal(gelesen.ok, true)
    if (!gelesen.ok) return
    assert.equal(gelesen.stand.status, 'aktiv')
    assert.equal(gelesen.berechtigt, true)
  })

  test('Kündigung zum Periodenende bleibt bis zum Ablauf berechtigt', () => {
    const gelesen = uebersetzen({ cancelAtPeriodEnd: true })
    assert.equal(gelesen.ok && gelesen.stand.status, 'gekuendigt')
    assert.equal(gelesen.ok && gelesen.berechtigt, true)
  })

  test('nach Ablauf des bezahlten Zeitraums ist das Abo beendet', () => {
    const gelesen = uebersetzen({}, TEST_PERIODE_ENDE * 1000)
    assert.equal(gelesen.ok && gelesen.stand.status, 'beendet')
    assert.equal(gelesen.ok && gelesen.berechtigt, false)
  })

  test('offene und fehlgeschlagene Zahlungen geben nichts frei', () => {
    for (const status of ['past_due', 'unpaid', 'incomplete'] as const) {
      const gelesen = uebersetzen({ status })
      assert.equal(gelesen.ok && gelesen.stand.status, 'zahlung_offen', status)
      assert.equal(gelesen.ok && gelesen.berechtigt, false, status)
    }
  })

  test('unvollständige, gekündigte und abgelaufene unvollständige Abos', () => {
    assert.equal(stripeStatusUebersetzen({ status: 'incomplete', cancelAtPeriodEnd: false, pauseCollection: false }, false), 'zahlung_offen')
    assert.equal(stripeStatusUebersetzen({ status: 'canceled', cancelAtPeriodEnd: false, pauseCollection: false }, false), 'beendet')
    assert.equal(stripeStatusUebersetzen({ status: 'incomplete_expired', cancelAtPeriodEnd: false, pauseCollection: false }, false), 'beendet')
  })

  test('pausiert, Testphase und unbekannt bleiben unklar und unberechtigt', () => {
    for (const teile of [{ status: 'paused' }, { status: 'trialing' }, { status: 'active', pauseCollection: true }, { status: 'something_new' }]) {
      const gelesen = uebersetzen(teile)
      assert.equal(gelesen.ok && gelesen.stand.status, 'unklar', JSON.stringify(teile))
      assert.equal(gelesen.ok && gelesen.berechtigt, false, JSON.stringify(teile))
    }
  })

  test('unvollständige Perioden erzeugen keinen Stand', () => {
    assert.deepEqual(uebersetzen({ currentPeriodEnd: 0 }), { ok: false, grund: 'UNVOLLSTAENDIG' })
    assert.equal(stripeAboUebersetzen({ meldung: stripeAboStand(), konto: 'kein-konto', anbieterStand: TEST_ANBIETER_STAND, jetztMs: TEST_JETZT_MS }).ok, false)
  })
})

describe('B02-R1: Laufzeitprüfung externer Anbieterwerte', () => {
  test('ungültige, unvollständige und nicht verifizierbare Werte werden abgelehnt', () => {
    assert.equal(stripeAboStandLesen(null), null)
    assert.equal(stripeAboStandLesen('active'), null)
    assert.equal(stripeAboStandLesen([]), null)
    assert.equal(stripeAboStandLesen({ id: 'sub_x', status: 'active' }), null)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), cancelAtPeriodEnd: 'true' }), null)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), pauseCollection: 'yes' }), null)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), currentPeriodStart: 1.5 }), null)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), currentPeriodEnd: TEST_PERIODE_START }), null)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), currentPeriodEnd: TEST_PERIODE_START + 6 * 366 * 24 * 60 * 60 }), null)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), currentPeriodEnd: 4_200_000_000 }), null)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), customer: null }), null)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), pauseCollection: undefined }), null)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), cancel_at_period_end: false }), null)
    assert.equal(stripeAboUebersetzen({ meldung: stripeAboStand(), konto: TEST_KONTO, anbieterStand: TEST_ANBIETER_STAND, jetztMs: Number.NaN }).ok, false)
    assert.equal(stripeAboUebersetzen({ meldung: stripeAboStand(), konto: TEST_KONTO, anbieterStand: 'kein-zeitpunkt', jetztMs: TEST_JETZT_MS }).ok, false)
    assert.equal(stripeAboUebersetzen({ meldung: stripeAboStand(), konto: TEST_KONTO, anbieterStand: TEST_ANBIETER_STAND, jetztMs: Number.POSITIVE_INFINITY }).ok, false)
    assert.equal(stripeAboStandLesen({ ...stripeAboStand(), pause_collection: null }), null)
    assert.equal(stripeAboStandLesen(stripeAboStand())?.status, 'active')
    assert.equal(stripeAboStandLesen({
      id: 'sub_synthetisch_1',
      customer: 'cus_synthetisch_1',
      status: 'active',
      cancel_at_period_end: false,
      pause_collection: null,
      current_period_start: TEST_PERIODE_START,
      current_period_end: TEST_PERIODE_ENDE,
    })?.pauseCollection, false)
  })

  test('trialing bleibt unklar und unberechtigt, auch an der Periodengrenze', () => {
    const probe = uebersetzen({ status: 'trialing' })
    assert.equal(probe.ok && probe.stand.status, 'unklar')
    assert.equal(probe.ok && probe.berechtigt, false)
    const amEnde = uebersetzen({ status: 'trialing' }, TEST_PERIODE_ENDE * 1000)
    assert.equal(amEnde.ok && amEnde.stand.status, 'beendet')
    assert.equal(amEnde.ok && amEnde.berechtigt, false)
    const knappDavor = uebersetzen({}, TEST_PERIODE_ENDE * 1000 - 1)
    assert.equal(knappDavor.ok && knappDavor.berechtigt, true)
    const genauAmEnde = uebersetzen({}, TEST_PERIODE_ENDE * 1000)
    assert.equal(genauAmEnde.ok && genauAmEnde.berechtigt, false)
  })
})

describe('B09.12: keine unberechtigte Freigabe', () => {
  test('nur aktiv und gekuendigt im Zeitraum berechtigen', () => {
    const basis = uebersetzen()
    assert.equal(basis.ok, true)
    if (!basis.ok) return
    assert.equal(aboBerechtigt(basis.stand, TEST_JETZT_MS), true)
    assert.equal(aboBerechtigt({ ...basis.stand, status: 'zahlung_offen' }, TEST_JETZT_MS), false)
    assert.equal(aboBerechtigt({ ...basis.stand, status: 'unklar' }, TEST_JETZT_MS), false)
    assert.equal(aboBerechtigt({ ...basis.stand, status: 'beendet' }, TEST_JETZT_MS), false)
  })

  test('eine Checkout-Rückkehrseite begründet keine Berechtigung', () => {
    assert.equal(berechtigungAusCheckoutRueckkehr('?session_id=cs_test_synthetisch&success=1'), false)
    assert.equal(berechtigungAusCheckoutRueckkehr(undefined), false)
  })
})
