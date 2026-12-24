import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

test('Login/Register/Callback titles stay without duplicated Jetnity suffix', () => {
  assert.match(readFileSync('app/(public)/login/page.tsx', 'utf8'), /title:\s*'Login'/)
  assert.doesNotMatch(readFileSync('app/(public)/login/page.tsx', 'utf8'), /Login – Jetnity/)
  assert.match(readFileSync('app/(public)/register/page.tsx', 'utf8'), /title:\s*'Registrieren'/)
  assert.doesNotMatch(readFileSync('app/(public)/register/page.tsx', 'utf8'), /Registrieren – Jetnity/)
  assert.match(readFileSync('app/auth/callback/page.tsx', 'utf8'), /title:\s*'Anmeldung wird abgeschlossen'/)
  assert.doesNotMatch(readFileSync('app/auth/callback/page.tsx', 'utf8'), /– Jetnity/)
})
