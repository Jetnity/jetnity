import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { confirmationEffect } from '@/components/admin/users/user-mutation-copy'

const subject = {
  userId: '00000003-aaaa-4aaa-8aaa-000000000003',
  email: 'ziel@example.test',
  displayName: 'Ziel',
  role: 'user' as const,
  status: 'active' as const,
}

describe('Statusdialog bleibt ehrlich', () => {
  test('Sperren nennt den Administrationsbereich und lässt Anmeldung unverändert', () => {
    const text = confirmationEffect(subject, { kind: 'status', nextStatus: 'banned' })
    assert.ok(text)
    assert.match(text, /Administrationsbereich/)
    assert.match(text, /Anmeldung und bestehende Sitzungen ausserhalb der Administration enden dadurch nicht/)
    assert.doesNotMatch(text, /verhindert keine Anmeldung und entzieht keine Rolle/)
  })

  test('Entsperren verlangt weiter Rolle und AAL2', () => {
    const text = confirmationEffect({ ...subject, status: 'banned' }, { kind: 'status', nextStatus: 'active' })
    assert.ok(text)
    assert.match(text, /Rolle und AAL2/)
    assert.match(text, /ausserhalb der Administration bleiben unverändert/)
  })
})
