import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  BESTAETIGUNG_ERNEUT_ANTWORT,
  BESTAETIGUNG_ERNEUT_EMAIL,
  BESTAETIGUNG_ERNEUT_NETZ,
  BESTAETIGUNG_ERNEUT_WARTE,
  bestaetigungErneutSenden,
  bestaetigungErneutZuruecksetzen,
  type BestaetigungErneutAuth,
} from '@/lib/auth/bestaetigung-erneut'

const hier = dirname(fileURLToPath(import.meta.url))

function authAttrappe(antwort: { error: { message: string } | null } | Error): {
  auth: BestaetigungErneutAuth
  aufrufe: Array<{ type: string; email: string; redirect?: string }>
} {
  const aufrufe: Array<{ type: string; email: string; redirect?: string }> = []
  return {
    aufrufe,
    auth: {
      async resend(eingabe) {
        aufrufe.push({
          type: eingabe.type,
          email: eingabe.email,
          redirect: eingabe.options?.emailRedirectTo,
        })
        if (antwort instanceof Error) throw antwort
        return antwort
      },
    },
  }
}

describe('Bestätigungsmail erneut anfordern', () => {
  beforeEach(() => {
    bestaetigungErneutZuruecksetzen()
  })

  test('sendet über den bestehenden Signup-Resend und bleibt öffentlich neutral', async () => {
    const attrappe = authAttrappe({ error: null })
    const ergebnis = await bestaetigungErneutSenden({
      email: '  Person@Example.COM ',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: attrappe.auth,
      jetzt: () => 1_000,
    })
    assert.deepEqual(ergebnis, { art: 'neutral', meldung: BESTAETIGUNG_ERNEUT_ANTWORT })
    assert.equal(attrappe.aufrufe.length, 1)
    assert.equal(attrappe.aufrufe[0]?.type, 'signup')
    assert.equal(attrappe.aufrufe[0]?.email, 'person@example.com')
    assert.equal(
      attrappe.aufrufe[0]?.redirect,
      'https://jetnity.test/auth/callback?next=%2Freisen',
    )
    assert.equal(BESTAETIGUNG_ERNEUT_ANTWORT.toLowerCase().includes('existiert'), false)
    assert.equal(BESTAETIGUNG_ERNEUT_ANTWORT.toLowerCase().includes('bereits bestätigt'), false)
  })

  test('unbekannte Adresse und fachliche Ablehnung leaken nichts', async () => {
    const unbekannt = authAttrappe({ error: { message: 'User not found' } })
    const schonDa = authAttrappe({ error: { message: 'Email already confirmed' } })
    const a = await bestaetigungErneutSenden({
      email: 'fehlt@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: unbekannt.auth,
      jetzt: () => 2_000,
    })
    bestaetigungErneutZuruecksetzen()
    const b = await bestaetigungErneutSenden({
      email: 'da@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: schonDa.auth,
      jetzt: () => 2_000,
    })
    assert.deepEqual(a, b)
    assert.equal(a.art, 'neutral')
    assert.equal(a.meldung, BESTAETIGUNG_ERNEUT_ANTWORT)
  })

  test('Doppelklick und enge Wiederholung senden nicht erneut', async () => {
    let freigeben: () => void = () => {}
    const warten = new Promise<void>((resolve) => {
      freigeben = resolve
    })
    const aufrufe: string[] = []
    const auth: BestaetigungErneutAuth = {
      async resend(eingabe) {
        aufrufe.push(eingabe.email)
        await warten
        return { error: null }
      },
    }
    const erster = bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth,
      jetzt: () => 5_000,
    })
    const zweiter = await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth,
      jetzt: () => 5_000,
    })
    assert.deepEqual(zweiter, { art: 'warten', meldung: BESTAETIGUNG_ERNEUT_WARTE })
    freigeben()
    assert.equal((await erster).art, 'neutral')
    const dritter = await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth,
      jetzt: () => 5_100,
    })
    assert.deepEqual(dritter, { art: 'warten', meldung: BESTAETIGUNG_ERNEUT_WARTE })
    assert.equal(aufrufe.length, 1)
  })

  test('Netzfehler bleiben unterscheidbar, ungültige Adresse sendet nicht', async () => {
    const netz = authAttrappe({ error: { message: 'Failed to fetch' } })
    const netzErgebnis = await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: netz.auth,
      jetzt: () => 8_000,
    })
    assert.deepEqual(netzErgebnis, { art: 'netz', meldung: BESTAETIGUNG_ERNEUT_NETZ })

    const leer = authAttrappe({ error: null })
    const ungueltig = await bestaetigungErneutSenden({
      email: 'keine-adresse',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: leer.auth,
    })
    assert.deepEqual(ungueltig, { art: 'ungueltig', meldung: BESTAETIGUNG_ERNEUT_EMAIL })
    assert.equal(leer.aufrufe.length, 0)
  })

  test('Register, Login und Callback verdrahten den erneuten Versand', () => {
    const register = readFileSync(join(hier, '../../components/auth/RegisterForm.tsx'), 'utf8')
    const login = readFileSync(join(hier, '../../components/auth/LoginForm.tsx'), 'utf8')
    const callback = readFileSync(join(hier, '../../app/auth/callback/CallbackClient.tsx'), 'utf8')
    const ui = readFileSync(join(hier, '../../components/auth/BestaetigungErneut.tsx'), 'utf8')
    assert.match(register, /BestaetigungErneut/)
    assert.match(login, /BestaetigungErneut/)
    assert.match(callback, /BestaetigungErneut/)
    assert.match(ui, /bestaetigungErneutSenden/)
    assert.match(ui, /disabled=\{gesperrt\}/)
    assert.equal(ui.includes('service_role'), false)
    assert.equal(register.includes('auth.resend'), false)
  })
})
