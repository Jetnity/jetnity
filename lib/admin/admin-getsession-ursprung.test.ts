import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'

function dateien(verzeichnis: string): string[] {
  const treffer: string[] = []
  for (const eintrag of readdirSync(verzeichnis)) {
    const pfad = join(verzeichnis, eintrag)
    if (statSync(pfad).isDirectory()) treffer.push(...dateien(pfad))
    else if (/\.(ts|tsx)$/.test(eintrag)) treffer.push(pfad)
  }
  return treffer
}

describe('Admin-Bereich und getSession', () => {
  test('Admin-Seiten, Admin-Komponenten und Admin-APIs rufen getSession nicht auf', () => {
    const wurzeln = [
      join(process.cwd(), 'app/(admin)'),
      join(process.cwd(), 'app/api/admin'),
      join(process.cwd(), 'components/admin'),
    ]
    for (const wurzel of wurzeln) {
      for (const datei of dateien(wurzel)) {
        const text = readFileSync(datei, 'utf8')
        assert.equal(text.includes('getSession('), false, datei)
        assert.equal(text.includes('suppressGetSessionWarning'), false, datei)
      }
    }
  })

  test('der Admin-Guard prüft die Identität weiter mit getUser, nicht mit getSession', () => {
    const guard = readFileSync(join(process.cwd(), 'lib/auth/admin-guard.ts'), 'utf8')
    assert.match(guard, /supabase\.auth\.getUser\(\)/)
    const ohneKommentar = guard.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    assert.equal(/auth\.getSession\s*\(/.test(ohneKommentar), false)
    assert.match(guard, /mfa\.getAuthenticatorAssuranceLevel\(\)/)
  })

  test('die AAL-Abfrage der Bibliothek liest session.user und kann die Warnung auslösen', () => {
    const quelle = readFileSync(
      join(process.cwd(), 'node_modules/@supabase/auth-js/src/GoTrueClient.ts'),
      'utf8',
    )
    const aal = quelle.slice(quelle.indexOf('private async _getAuthenticatorAssuranceLevel'))
    assert.match(aal, /await this\.getSession\(\)/)
    assert.match(aal, /session\.user\.factors/)
  })
})
