import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'

const wurzel = process.cwd()

function quelle(pfad: string): string {
  return readFileSync(join(wurzel, pfad), 'utf8')
}

describe('security_events bleibt die eine Audit-Wahrheit', () => {
  test('die Anwendung liest security_events und schreibt sie nicht', () => {
    for (const pfad of [
      'app/api/admin/security/events/route.ts',
      'app/api/admin/security/list/route.ts',
      'app/api/admin/security/summary/route.ts',
    ]) {
      const text = quelle(pfad)
      assert.match(text, /\.from\('security_events'\)/)
      assert.doesNotMatch(text, /\.insert\(/)
    }
    const aktion = quelle('lib/admin/user-admin-action.ts')
    assert.doesNotMatch(aktion, /security_events/)
    assert.match(aktion, /\[admin-rollen\]|LOG_PREFIX/)
  })

  test('das Vorbereitungspaket ist unangewendet und liegt nicht in den Migrationen', () => {
    const sql = quelle('scripts/db/admin-security-events-audit-1/10-prepare-unapplied.sql')
    const rollback = quelle('scripts/db/admin-security-events-audit-1/20-rollback-unapplied.sql')
    assert.match(sql, /UNAPPLIED/)
    assert.match(rollback, /UNAPPLIED/)
    assert.match(sql, /admin_profile_role_changed/)
    assert.match(sql, /admin_profile_status_changed/)
    assert.match(sql, /actor_id/)
    assert.match(sql, /admin_audit_actor_missing/)
    assert.match(rollback, /DROP TRIGGER IF EXISTS profiles_admin_konten_audit_v1/)
    assert.match(rollback, /DROP FUNCTION IF EXISTS public\.admin_konten_aenderung_auditieren_v1/)
    const insertBlock = sql.slice(sql.indexOf('INSERT INTO public.security_events'))
    assert.doesNotMatch(insertBlock, /email|display_name|access_token|refresh_token|service_role_key/i)
    assert.match(sql, /Not claimed:[\s\S]*atomicity with Auth/)
    const migrationen = readdirSync(join(wurzel, 'supabase/migrations')).join('\n')
    assert.doesNotMatch(migrationen, /admin_konten_aenderung_auditieren_v1|admin-security-events-audit-1/)
    const workflow = quelle('.github/workflows/ci.yml')
    const paket = quelle('package.json')
    assert.doesNotMatch(workflow, /admin-security-events-audit-1/)
    assert.doesNotMatch(paket, /admin-security-events-audit-1/)
  })

  test('bestehende Leser behalten den security_events-Vertrag', () => {
    const baseline = quelle('supabase/migrations/20260815060111_baseline.sql')
    assert.match(baseline, /CREATE TABLE IF NOT EXISTS "public"\."security_events"/)
    const policy = quelle('supabase/migrations/20260817100800_faehigkeiten.sql')
    assert.match(policy, /security_events_lesen/)
    assert.match(policy, /darf_betrieb_lesen/)
  })
})
