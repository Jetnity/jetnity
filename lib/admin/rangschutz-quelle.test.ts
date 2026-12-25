import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'

const wurzel = process.cwd()

function quelle(pfad: string): string {
  return readFileSync(join(wurzel, pfad), 'utf8')
}

describe('Datenbank-Rangschutz bleibt getrennt und ungeprüft auf dem Host', () => {
  test('Migrationen prüfen den Zielrang bei Statuswechsel nicht', () => {
    for (const pfad of [
      'supabase/migrations/20260817100100_policies.sql',
      'supabase/migrations/20260817100500_rollenwechsel_beim_anlegen.sql',
    ]) {
      const text = quelle(pfad)
      const statusBlock = text.slice(text.indexOf('if new.status is distinct from old.status'))
      assert.match(statusBlock, /Der eigene Kontostatus lässt sich nicht ändern/)
      assert.match(statusBlock, /Keine Berechtigung, den Kontostatus zu ändern/)
      assert.doesNotMatch(
        statusBlock.slice(0, statusBlock.indexOf('return new;')),
        /rollenrang\(old\.role\)|target_rank|Zielrang/,
      )
    }
  })

  test('das separate Paket prüft den Zielrang bei Statuswechsel und Löschung', () => {
    const paket = quelle('scripts/db/profile-authority-integrity-1/install-candidate.sql')
    assert.match(paket, /UNAPPLIED/)
    assert.match(paket, /profil_autoritaet_integritaet_pruefen_v1/)
    assert.match(paket, /target_rank := public\.rollenrang\(old\.role\)/)
    assert.match(paket, /actor_role <> 'owner' and actor_rank <= target_rank/)
    assert.match(paket, /own profile status is immutable/)
  })

  test('das Paket liegt nicht in den Migrationen', () => {
    const migrationen = readdirSync(join(wurzel, 'supabase/migrations')).join('\n')
    assert.doesNotMatch(migrationen, /profile-authority-integrity|profil_autoritaet_integritaet/)
  })

  test('die Anwendung prüft den Zielrang vor dem Schreiben', () => {
    const aktion = quelle('lib/admin/user-admin-action.ts')
    assert.match(aktion, /actorRole === 'owner' \|\| rankOf\(actorRole\) > rankOf\(role\)/)
  })
})
