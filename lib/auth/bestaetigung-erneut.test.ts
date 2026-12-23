import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  BESTAETIGUNG_ERNEUT_ANTWORT,
  BESTAETIGUNG_ERNEUT_EMAIL,
  BESTAETIGUNG_ERNEUT_NETZ,
  BESTAETIGUNG_ERNEUT_SPERRE_MS,
  BESTAETIGUNG_ERNEUT_WARTE,
  bestaetigungErneutAbgelaufeneSperrenEntfernen,
  bestaetigungErneutGespeicherteSperren,
  bestaetigungErneutLaufzeitSetzen,
  bestaetigungErneutOffeneSperren,
  bestaetigungErneutSenden,
  bestaetigungErneutSperreRestMs,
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
    assert.match(ui, /bestaetigungErneutSperreRestMs/)
    assert.match(ui, /bestaetigungErneutAbgelaufeneSperrenEntfernen/)
    assert.match(ui, /disabled=\{gesperrt\}/)
    assert.equal(ui.includes('BESTAETIGUNG_ERNEUT_SPERRE_MS'), false)
    assert.equal(ui.includes('service_role'), false)
    assert.equal(ui.includes('localStorage'), false)
    assert.equal(register.includes('auth.resend'), false)
  })

  test('abgelaufene Sperre wird entfernt und erlaubt eine neue Anfrage', async () => {
    const attrappe = authAttrappe({ error: null })
    const erste = await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: attrappe.auth,
      jetzt: () => 10_000,
    })
    assert.equal(erste.art, 'neutral')
    assert.equal(bestaetigungErneutOffeneSperren(10_000), 1)
    assert.equal(bestaetigungErneutSperreRestMs('person@example.com', 10_000), BESTAETIGUNG_ERNEUT_SPERRE_MS)

    const zuFrueh = await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: attrappe.auth,
      jetzt: () => 10_000 + BESTAETIGUNG_ERNEUT_SPERRE_MS - 1,
    })
    assert.deepEqual(zuFrueh, { art: 'warten', meldung: BESTAETIGUNG_ERNEUT_WARTE })
    assert.equal(attrappe.aufrufe.length, 1)

    const nachAblauf = 10_000 + BESTAETIGUNG_ERNEUT_SPERRE_MS
    assert.equal(bestaetigungErneutSperreRestMs('person@example.com', nachAblauf), 0)
    assert.equal(bestaetigungErneutOffeneSperren(nachAblauf), 0)

    const zweite = await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: attrappe.auth,
      jetzt: () => nachAblauf,
    })
    assert.equal(zweite.art, 'neutral')
    assert.equal(attrappe.aufrufe.length, 2)
    assert.equal(bestaetigungErneutOffeneSperren(nachAblauf), 1)
  })

  test('verzögerte Antwort verlängert die Sperre nicht über den Startzeitpunkt', async () => {
    let freigeben: () => void = () => {}
    const warten = new Promise<void>((resolve) => {
      freigeben = resolve
    })
    let uhr = 20_000
    const auth: BestaetigungErneutAuth = {
      async resend() {
        await warten
        return { error: null }
      },
    }
    const lauf = bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth,
      jetzt: () => uhr,
    })
    uhr = 20_000 + 15_000
    assert.equal(
      bestaetigungErneutSperreRestMs('person@example.com', uhr),
      BESTAETIGUNG_ERNEUT_SPERRE_MS,
    )
    freigeben()
    assert.equal((await lauf).art, 'neutral')
    assert.equal(
      bestaetigungErneutSperreRestMs('person@example.com', 20_000 + 15_000),
      BESTAETIGUNG_ERNEUT_SPERRE_MS - 15_000,
    )
    assert.equal(
      bestaetigungErneutSperreRestMs('person@example.com', 20_000 + BESTAETIGUNG_ERNEUT_SPERRE_MS),
      0,
    )
  })

  test('parallele Anfragen verschiedener Adressen bleiben getrennt', async () => {
    const attrappe = authAttrappe({ error: null })
    const [a, b] = await Promise.all([
      bestaetigungErneutSenden({
        email: 'eins@example.com',
        origin: 'https://jetnity.test',
        next: '/reisen',
        auth: attrappe.auth,
        jetzt: () => 30_000,
      }),
      bestaetigungErneutSenden({
        email: 'zwei@example.com',
        origin: 'https://jetnity.test',
        next: '/reisen',
        auth: attrappe.auth,
        jetzt: () => 30_000,
      }),
    ])
    assert.equal(a.art, 'neutral')
    assert.equal(b.art, 'neutral')
    assert.equal(attrappe.aufrufe.length, 2)
    assert.equal(bestaetigungErneutOffeneSperren(30_000), 2)
  })

  test('abgelaufene Sperre verschwindet ohne Folgeanfrage über den Ablauf-Timer', async () => {
    let uhr = 40_000
    const geplant: Array<{ at: number; aufgabe: () => void; aktiv: boolean }> = []
    bestaetigungErneutLaufzeitSetzen({
      jetzt: () => uhr,
      planen: (aufgabe, ms) => {
        const eintrag = { at: uhr + ms, aufgabe, aktiv: true }
        geplant.push(eintrag)
        return () => {
          eintrag.aktiv = false
        }
      },
    })
    const attrappe = authAttrappe({ error: null })
    const erste = await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: attrappe.auth,
    })
    assert.equal(erste.art, 'neutral')
    assert.equal(bestaetigungErneutGespeicherteSperren(), 1)

    uhr = 40_000 + BESTAETIGUNG_ERNEUT_SPERRE_MS
    for (const eintrag of geplant) {
      if (eintrag.aktiv && eintrag.at <= uhr) {
        eintrag.aktiv = false
        eintrag.aufgabe()
      }
    }
    assert.equal(bestaetigungErneutGespeicherteSperren(), 0)

    const zweite = await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: attrappe.auth,
    })
    assert.equal(zweite.art, 'neutral')
    assert.equal(attrappe.aufrufe.length, 2)
  })

  test('Unmount entfernt nur bereits abgelaufene Sperren', async () => {
    const attrappe = authAttrappe({ error: null })
    await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth: attrappe.auth,
      jetzt: () => 50_000,
    })
    bestaetigungErneutAbgelaufeneSperrenEntfernen(50_000)
    assert.equal(bestaetigungErneutGespeicherteSperren(), 1)
    bestaetigungErneutAbgelaufeneSperrenEntfernen(50_000 + BESTAETIGUNG_ERNEUT_SPERRE_MS)
    assert.equal(bestaetigungErneutGespeicherteSperren(), 0)
  })

  test('verzögerte Antwort nach Sperrablauf lässt keinen Eintrag zurück und schützt den Lauf', async () => {
    let freigeben: () => void = () => {}
    const warten = new Promise<void>((resolve) => {
      freigeben = resolve
    })
    let uhr = 60_000
    const geplant: Array<{ at: number; aufgabe: () => void; aktiv: boolean }> = []
    bestaetigungErneutLaufzeitSetzen({
      jetzt: () => uhr,
      planen: (aufgabe, ms) => {
        const eintrag = { at: uhr + ms, aufgabe, aktiv: true }
        geplant.push(eintrag)
        return () => {
          eintrag.aktiv = false
        }
      },
    })
    const aufrufe: string[] = []
    const auth: BestaetigungErneutAuth = {
      async resend(eingabe) {
        aufrufe.push(eingabe.email)
        await warten
        return { error: null }
      },
    }
    const lauf = bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth,
    })
    const parallel = await bestaetigungErneutSenden({
      email: 'person@example.com',
      origin: 'https://jetnity.test',
      next: '/reisen',
      auth,
    })
    assert.deepEqual(parallel, { art: 'warten', meldung: BESTAETIGUNG_ERNEUT_WARTE })

    uhr = 60_000 + BESTAETIGUNG_ERNEUT_SPERRE_MS
    for (const eintrag of geplant) {
      if (eintrag.aktiv && eintrag.at <= uhr) {
        eintrag.aktiv = false
        eintrag.aufgabe()
      }
    }
    assert.equal(bestaetigungErneutGespeicherteSperren(), 1)
    freigeben()
    assert.equal((await lauf).art, 'neutral')
    assert.equal(bestaetigungErneutGespeicherteSperren(), 0)
    assert.equal(aufrufe.length, 1)
  })
})
