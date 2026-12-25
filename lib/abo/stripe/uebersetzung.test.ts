import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { aboBerechtigt, berechtigungAusCheckoutRueckkehr, stripeAboUebersetzen, stripeStatusUebersetzen } from '@/lib/abo/stripe/uebersetzung'
import { TEST_ANBIETER_STAND, TEST_JETZT_MS, TEST_KONTO, TEST_PERIODE_ENDE, stripeAboStand } from '@/lib/abo/stripe/fixtures'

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
