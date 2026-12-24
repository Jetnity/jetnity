import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'

import { ADMIN_NAV_ITEMS } from './navigation'

const wurzel = process.cwd()

function quelle(pfad: string): string {
  return readFileSync(join(wurzel, pfad), 'utf8')
}

describe('Zahlungen und Security verlangen dieselbe Fähigkeit wie die Navigation', () => {
  test('Navigation nennt betrieb-lesen', () => {
    assert.equal(ADMIN_NAV_ITEMS.find((item) => item.href === '/admin/payments')?.capability, 'betrieb-lesen')
    assert.equal(ADMIN_NAV_ITEMS.find((item) => item.href === '/admin/security')?.capability, 'betrieb-lesen')
  })

  test('Zahlungsseite verlangt betrieb-lesen', () => {
    const seite = quelle('app/(admin)/admin/payments/page.tsx')
    assert.match(seite, /requireAdminPage\(\{\s*surface:\s*'payments',\s*capability:\s*'betrieb-lesen'\s*\}\)/)
  })

  test('Security-Seite verlangt betrieb-lesen', () => {
    const seite = quelle('app/(admin)/admin/security/page.tsx')
    assert.match(seite, /requireAdminPage\(\{\s*surface:\s*'security',\s*capability:\s*'betrieb-lesen'\s*\}\)/)
  })

  test('Zahlungs- und Security-APIs behalten ihre bestehenden Fähigkeiten', () => {
    for (const [pfad, capability] of [
      ['app/api/admin/payments/list/route.ts', 'betrieb-lesen'],
      ['app/api/admin/payments/summary/route.ts', 'betrieb-lesen'],
      ['app/api/admin/payments/breakdown/route.ts', 'betrieb-lesen'],
      ['app/api/admin/payments/webhooks/route.ts', 'betrieb-lesen'],
      ['app/api/admin/payments/refunds/route.ts', 'betrieb-lesen'],
      ['app/api/admin/payments/refund/route.ts', 'betrieb-eingreifen'],
      ['app/api/admin/security/events/route.ts', 'betrieb-lesen'],
      ['app/api/admin/security/list/route.ts', 'betrieb-lesen'],
      ['app/api/admin/security/summary/route.ts', 'betrieb-lesen'],
      ['app/api/admin/security/block/route.ts', 'betrieb-eingreifen'],
      ['app/api/admin/security/unblock/route.ts', 'betrieb-eingreifen'],
    ] as const) {
      const route = quelle(pfad)
      assert.match(route, new RegExp(`capability:\\s*'${capability}'`))
      assert.match(route, /enforceActiveAdminAccountApi/)
    }
  })
})
