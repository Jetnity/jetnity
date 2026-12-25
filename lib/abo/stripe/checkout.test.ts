import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  CHECKOUT_RUECKKEHR_PFADE,
  PORTAL_RUECKKEHR_PFADE,
  SERVERSEITIGER_TARIF,
  checkoutAbsichtPruefen,
  checkoutBrowserSchema,
  portalAbsichtPruefen,
  portalBrowserSchema,
  stripeCheckoutStarten,
  stripePortalStarten,
} from '@/lib/abo/stripe/checkout'
import { TEST_KONTO } from '@/lib/abo/stripe/fixtures'

const identitaet = { konto: TEST_KONTO }

test('B09.11: Preis und Tarif kommen nicht aus dem Browser', () => {
  const erlaubt = checkoutAbsichtPruefen({ browser: { tarif: 'jetnity-pro' }, identitaet })
  assert.equal(erlaubt.ok, true)
  if (!erlaubt.ok) return
  assert.equal(erlaubt.konto, TEST_KONTO)
  assert.deepEqual(erlaubt.tarif, SERVERSEITIGER_TARIF)
  assert.equal(checkoutBrowserSchema.safeParse({ tarif: 'jetnity-pro' }).success, true)
  assert.equal(portalBrowserSchema.safeParse({}).success, true)
  assert.deepEqual([...CHECKOUT_RUECKKEHR_PFADE], ['/account', '/planen'])
  assert.deepEqual([...PORTAL_RUECKKEHR_PFADE], ['/account'])

  for (const browser of [
    { tarif: 'jetnity-pro', betrag: 900 },
    { tarif: 'jetnity-pro', waehrung: 'chf' },
    { tarif: 'jetnity-pro', price: 'price_frei' },
    { tarif: 'jetnity-pro', success_url: 'https://evil.example' },
    { tarif: 'anderes' },
    { konto: TEST_KONTO, tarif: 'jetnity-pro' },
  ]) {
    assert.equal(checkoutAbsichtPruefen({ browser, identitaet }).ok, false, JSON.stringify(browser))
  }
})

test('Kontozuordnung nur aus serverseitiger Identität', () => {
  assert.deepEqual(checkoutAbsichtPruefen({ browser: { tarif: 'jetnity-pro' }, identitaet: null }), { ok: false, grund: 'IDENTITAET' })
  assert.equal(portalAbsichtPruefen({ browser: {}, identitaet: null }).ok, false)
})

test('keine unkontrollierten Weiterleitungsziele', () => {
  for (const ziel of ['https://evil.example', '//evil.example', '/admin', 'account']) {
    assert.equal(checkoutAbsichtPruefen({ browser: { tarif: 'jetnity-pro' }, identitaet, erfolgPfad: ziel }).ok, false, ziel)
    assert.equal(portalAbsichtPruefen({ browser: {}, identitaet, rueckkehrPfad: ziel }).ok, false, ziel)
  }
  assert.equal(checkoutAbsichtPruefen({ browser: { tarif: 'jetnity-pro' }, identitaet, erfolgPfad: '/account', abbruchPfad: '/planen' }).ok, true)
})

test('Live-Checkout und Portal bleiben PREPARED_DISABLED und erzeugen keine Session', () => {
  assert.deepEqual(stripeCheckoutStarten({ tarif: 'jetnity-pro', betrag: 1 }), { ok: false, zustand: 'PREPARED_DISABLED', session: null })
  assert.deepEqual(stripePortalStarten({}), { ok: false, zustand: 'PREPARED_DISABLED', session: null })
})
