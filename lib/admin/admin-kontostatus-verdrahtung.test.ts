import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'

function dateien(verzeichnis: string): string[] {
  const treffer: string[] = []
  for (const eintrag of readdirSync(verzeichnis)) {
    const pfad = join(verzeichnis, eintrag)
    if (statSync(pfad).isDirectory()) treffer.push(...dateien(pfad))
    else if (/^route\.tsx?$/.test(eintrag)) treffer.push(pfad)
  }
  return treffer
}

describe('Kontostatus-Schutz ist verdrahtet', () => {
  test('Layout und Benutzeraktionen prüfen den eigenen Status nach dem bestehenden Guard', () => {
    const layout = readFileSync(join(process.cwd(), 'app/(admin)/layout.tsx'), 'utf8')
    const actions = readFileSync(join(process.cwd(), 'app/(admin)/admin/users/actions.ts'), 'utf8')
    assert.match(layout, /requireAdminPage\(\{\s*surface:\s*'admin-bereich'\s*\}\)/)
    assert.match(layout, /enforceActiveAdminAccountPage\(user\.id, grant\)/)
    assert.match(actions, /requireAdminPage\(\{\s*surface:\s*'users-action',\s*capability:\s*'konten-verwalten'\s*\}\)/)
    assert.match(actions, /enforceActiveAdminAccountPage\(actor\.user\.id, actor\.grant\)/)
  })

  test('jede Admin-API prüft den eigenen Status nach requireAdminApi', () => {
    const routen = dateien(join(process.cwd(), 'app/api/admin'))
    assert.ok(routen.length >= 19)
    for (const datei of routen) {
      const text = readFileSync(datei, 'utf8')
      assert.match(text, /requireAdminApi/, datei)
      assert.match(text, /enforceActiveAdminAccountApi\(gate\.user\.id, gate\.grant\)/, datei)
    }
  })

  test('zentrale Auth-Dateien bleiben unverändert gegenüber dem Statusschutz', () => {
    for (const pfad of ['proxy.ts', 'lib/auth/admin-guard.ts', 'lib/auth/admin-access.ts', 'lib/auth/roles.ts']) {
      const text = readFileSync(join(process.cwd(), pfad), 'utf8')
      assert.equal(text.includes('kontostatus-schutz'), false, pfad)
      assert.equal(text.includes('enforceActiveAdminAccount'), false, pfad)
    }
  })
})
