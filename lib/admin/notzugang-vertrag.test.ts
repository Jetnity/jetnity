import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'

import { decideAdminAccountStatus } from './kontostatus-schutz'
import {
  decideAdminAccess,
  parseBreakGlassAllowlist,
  reachesDatabase,
} from '@/lib/auth/admin-access'
import { applyAdminAal } from '@/lib/auth/admin-aal'
import { adminWriteErlaubt } from '@/lib/auth/admin-write-gate'

const wurzel = process.cwd()
const allowlist = parseBreakGlassAllowlist('notzugang@jetnity.test')
const notzugang = {
  id: 'break-glass-user',
  email: 'notzugang@jetnity.test',
}

function quelle(pfad: string): string {
  return readFileSync(join(wurzel, pfad), 'utf8')
}

describe('B01-R1 Notzugangsvertrag bleibt begrenzt', () => {
  test('Notzugang öffnet nur die Oberfläche und trägt nicht in die Datenbank', () => {
    const entscheidung = decideAdminAccess({
      user: notzugang,
      lookup: { status: 'ok', role: 'user' },
      allowlist,
    })
    assert.deepEqual(entscheidung, { allowed: true, grant: 'break-glass', role: 'user' })
    assert.equal(reachesDatabase(entscheidung), false)
    assert.deepEqual(adminWriteErlaubt({ grant: 'break-glass' }), {
      erlaubt: false,
      grund: 'break_glass',
    })
  })

  test('Notzugang bleibt an AAL2 gebunden', () => {
    const frei = decideAdminAccess({
      user: notzugang,
      lookup: { status: 'failed', reason: 'rollen-ausfall' },
      allowlist,
    })
    assert.equal(frei.allowed && frei.grant, 'break-glass')
    assert.deepEqual(applyAdminAal(frei, { status: 'ok', currentLevel: 'aal1' }), {
      allowed: false,
      denial: 'aal2-required',
    })
    assert.deepEqual(applyAdminAal(frei, { status: 'failed', reason: 'aal-ausfall' }), {
      allowed: false,
      denial: 'aal-lookup-failed',
    })
    assert.deepEqual(applyAdminAal(frei, { status: 'ok', currentLevel: 'aal2' }), frei)
  })

  test('fehlende Profilzeile bleibt der bestehende UI-Pfad, jeder andere Status sperrt', () => {
    assert.deepEqual(decideAdminAccountStatus({ ok: false, reason: 'missing' }, 'break-glass'), {
      allowed: true,
      status: 'active',
    })
    assert.deepEqual(decideAdminAccountStatus({ ok: true, status: 'active' }, 'break-glass'), {
      allowed: true,
      status: 'active',
    })
    for (const status of ['banned', 'disabled', 'pending', 'unknown']) {
      assert.deepEqual(
        decideAdminAccountStatus({ ok: true, status }, 'break-glass'),
        { allowed: false, denial: 'forbidden' },
        status,
      )
    }
    assert.deepEqual(decideAdminAccountStatus({ ok: false, reason: 'unknown' }, 'break-glass'), {
      allowed: false,
      denial: 'forbidden',
    })
    assert.deepEqual(decideAdminAccountStatus({ ok: false, reason: 'failed' }, 'break-glass'), {
      allowed: false,
      denial: 'lookup-failed',
    })
  })

  test('Statusschutz folgt dem bestehenden Guard und ändert Auth-Dateien nicht', () => {
    const layout = quelle('app/(admin)/layout.tsx')
    const koerper = layout.slice(layout.indexOf('export default async function AdminAreaLayout'))
    assert.match(koerper, /requireAdminPage\(\{\s*surface:\s*'admin-bereich'\s*\}\)/)
    assert.match(koerper, /enforceActiveAdminAccountPage\(user\.id, grant\)/)
    assert.ok(koerper.indexOf('requireAdminPage') < koerper.indexOf('enforceActiveAdminAccountPage'))

    for (const pfad of [
      'proxy.ts',
      'lib/auth/admin-guard.ts',
      'lib/auth/admin-access.ts',
      'lib/auth/admin-aal.ts',
      'lib/auth/admin-write-gate.ts',
      'lib/auth/roles.ts',
    ]) {
      const text = quelle(pfad)
      assert.equal(text.includes('kontostatus-schutz'), false, pfad)
      assert.equal(text.includes('enforceActiveAdminAccount'), false, pfad)
      assert.equal(text.includes('decideAdminAccountStatus'), false, pfad)
    }
  })

  test('Kontosperrung ausserhalb der Administration bleibt offener Folgeauftrag', () => {
    const proxy = quelle('proxy.ts')
    const guard = quelle('lib/auth/admin-guard.ts')
    assert.equal(proxy.includes('profiles.status'), false)
    assert.equal(proxy.includes("select('status')"), false)
    assert.equal(guard.includes("select('status')"), false)
    assert.match(guard, /supabase\.auth\.getUser\(\)/)
    const slice = quelle('docs/JETNITY_ADMIN_PROFESSIONAL_SLICE_2_2026-12-24.md')
    assert.match(slice, /Anmeldung und Sitzungen ausserhalb der Administration werten `banned` weiter nicht aus/)
    assert.match(slice, /STOP für `proxy.ts` \/ `lib\/auth\/\*`/)
  })
})
