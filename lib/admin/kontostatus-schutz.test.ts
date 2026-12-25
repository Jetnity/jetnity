import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  ADMIN_REQUIRED_ACCOUNT_STATUS,
  darfKontostatusWechseln,
  decideActiveAccountStatus,
  decideAdminAccountStatus,
  loadOwnAccountStatus,
} from './kontostatus-schutz'

describe('Kontostatus-Schutz', () => {
  test('lässt nur genau active zu', () => {
    assert.equal(ADMIN_REQUIRED_ACCOUNT_STATUS, 'active')
    assert.deepEqual(decideActiveAccountStatus({ ok: true, status: 'active' }), {
      allowed: true,
      status: 'active',
    })
    for (const status of ['banned', 'disabled', 'pending', 'unknown', 'ACTIVE', 'Active', ' ']) {
      assert.deepEqual(
        decideActiveAccountStatus({ ok: true, status }),
        { allowed: false, denial: 'forbidden' },
        status,
      )
    }
  })

  test('fehlend und unbekannt sind verboten, Lesefehler bleibt Ausfall', () => {
    assert.deepEqual(decideActiveAccountStatus({ ok: false, reason: 'missing' }), {
      allowed: false,
      denial: 'forbidden',
    })
    assert.deepEqual(decideActiveAccountStatus({ ok: false, reason: 'unknown' }), {
      allowed: false,
      denial: 'forbidden',
    })
    assert.deepEqual(decideActiveAccountStatus({ ok: false, reason: 'failed' }), {
      allowed: false,
      denial: 'lookup-failed',
    })
  })

  test('Lesen unterscheidet leer, unlesbar und geworfen', async () => {
    assert.deepEqual(
      await loadOwnAccountStatus(async () => ({ data: { status: 'banned' }, error: null })),
      { ok: true, status: 'banned' },
    )
    assert.deepEqual(
      await loadOwnAccountStatus(async () => ({ data: null, error: null })),
      { ok: false, reason: 'missing' },
    )
    assert.deepEqual(
      await loadOwnAccountStatus(async () => ({ data: { status: null }, error: null })),
      { ok: false, reason: 'unknown' },
    )
    assert.deepEqual(
      await loadOwnAccountStatus(async () => ({ data: null, error: { message: 'kaputt' } })),
      { ok: false, reason: 'failed' },
    )
    assert.deepEqual(
      await loadOwnAccountStatus(async () => {
        throw new Error('netz weg')
      }),
      { ok: false, reason: 'failed' },
    )
  })

  test('Notzugang ohne Profil bleibt der bestehende UI-Pfad, gesperrt bleibt gesperrt', () => {
    assert.deepEqual(decideAdminAccountStatus({ ok: false, reason: 'missing' }, 'break-glass'), {
      allowed: true,
      status: 'active',
    })
    assert.deepEqual(decideAdminAccountStatus({ ok: false, reason: 'missing' }, 'role'), {
      allowed: false,
      denial: 'forbidden',
    })
    assert.deepEqual(decideAdminAccountStatus({ ok: true, status: 'banned' }, 'break-glass'), {
      allowed: false,
      denial: 'forbidden',
    })
    assert.deepEqual(decideAdminAccountStatus({ ok: false, reason: 'failed' }, 'break-glass'), {
      allowed: false,
      denial: 'lookup-failed',
    })
  })

  test('eigenes Konto bleibt gesperrt für Statuswechsel, Entsperren braucht höheren Rang', () => {
    assert.equal(
      darfKontostatusWechseln({
        actorId: 'a',
        targetId: 'a',
        actorIsOwner: true,
        actorRank: 50,
        targetRank: 50,
      }),
      false,
    )
    assert.equal(
      darfKontostatusWechseln({
        actorId: 'admin',
        targetId: 'user',
        actorIsOwner: false,
        actorRank: 40,
        targetRank: 0,
      }),
      true,
    )
    assert.equal(
      darfKontostatusWechseln({
        actorId: 'admin',
        targetId: 'peer',
        actorIsOwner: false,
        actorRank: 40,
        targetRank: 40,
      }),
      false,
    )
    assert.equal(
      darfKontostatusWechseln({
        actorId: 'owner',
        targetId: 'admin',
        actorIsOwner: true,
        actorRank: 50,
        targetRank: 40,
      }),
      true,
    )
  })
})
