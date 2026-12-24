// Echte Login-, Admin-, Callback-, Reset- und Code-Oberfläche im Browser, Auth und Netz synthetisch.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { after, before, describe, test, type TestContext } from 'node:test'

import * as esbuild from 'esbuild'
import { chromium, type Browser, type Page } from 'playwright'

import type { ZweiFaktorBoot } from '@/scripts/auth/zwei-faktor-harness/fixture'

const URSPRUNG = 'http://zwei-faktor.invalid'
const CODE = 'ABCD-EFGH-JKMN-PQRS'
const NEUES_PASSWORT = 'Neues-Passwort-2026!'

let browser: Browser
let script = ''

before(async () => {
  const wurzel = process.cwd()
  const fixture = join(wurzel, 'scripts/auth/zwei-faktor-harness/fixture.ts')
  const bundle = await esbuild.build({
    absWorkingDir: wurzel, entryPoints: ['scripts/auth/zwei-faktor-harness/harness.tsx'],
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic',
    plugins: [{
      name: 'zwei-faktor-synthetisch',
      setup(build) {
        build.onResolve({ filter: /^(?:@\/lib\/supabase\/client|next\/navigation|\.\/actions)$/ }, () => ({ path: fixture }))
        build.onResolve({ filter: /^@\// }, (args) => build.resolve(join(wurzel, args.path.slice(2)), { resolveDir: wurzel, kind: args.kind }))
      },
    }],
    define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' },
    banner: { js: 'var __name=(target)=>target;' },
  })
  script = bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')
  const args = ['--no-sandbox', '--disable-dev-shm-usage']
  try {
    browser = await chromium.launch({ headless: true, args })
  } catch (fehler) {
    if (!(fehler instanceof Error) || !/Executable doesn't exist/.test(fehler.message)) throw fehler
    browser = await chromium.launch({ channel: 'chrome', headless: true, args })
  }
}, { timeout: 90_000 })
after(async () => { await browser?.close() })

type Api = (anfrage: { methode: string; pfad: string; inhalt: string | null }) => { status: number; body: unknown }
const NICHT_VERFUEGBAR: Api = () => ({ status: 503, body: { ok: false, code: 'nicht_verfuegbar', stand: 'PREPARED_DISABLED' } })

async function oeffnen(t: TestContext, boot: ZweiFaktorBoot, api: Api = NICHT_VERFUEGBAR, suche = ''): Promise<Page> {
  const kontext = await browser.newContext()
  t.after(() => kontext.close())
  const page = await kontext.newPage()
  page.setDefaultTimeout(7_000)
  page.on('pageerror', (fehler) => { throw fehler })
  await page.route('**/*', async (route) => {
    const anfrage = route.request()
    const pfad = new URL(anfrage.url()).pathname
    if (pfad.startsWith('/api/')) {
      const { status, body } = api({ methode: anfrage.method(), pfad, inhalt: anfrage.postData() })
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
      return
    }
    await route.fulfill({
      contentType: 'text/html',
      body: pfad === '/start'
        ? `<!doctype html><html lang="de"><meta charset="utf-8"><link rel="icon" href="data:,"><div id="root"></div><script>window.__zweiFaktorBoot=${JSON.stringify(boot)};${script}</script></html>`
        : '<!doctype html><title>Ziel</title>',
    })
  })
  await page.goto(`${URSPRUNG}/start${suche}`)
  return page
}

const stand = (page: Page) => page.evaluate(() => window.__zweiFaktor)

async function anmelden(page: Page) {
  await page.getByLabel('E-Mail').fill('a@example.test')
  await page.getByLabel('Passwort', { exact: true }).fill('geheim')
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
}

describe('Login: Abbrechen im 2FA-Dialog', () => {
  test('meldet die AAL1-Sitzung ab, leert das Passwort und leitet nicht weiter', async (t) => {
    const page = await oeffnen(t, { seite: 'login', faktor: true })
    await anmelden(page)
    await page.getByRole('dialog').waitFor()
    assert.equal((await stand(page)).angemeldet, true)
    await page.getByRole('button', { name: 'Abbrechen' }).click()
    await page.getByText('Die Abmeldung wurde bestätigt.').waitFor()
    assert.equal(await page.getByRole('dialog').count(), 0)
    const { aufrufe, angemeldet } = await stand(page)
    assert.equal(angemeldet, false)
    assert.deepEqual(aufrufe, ['signIn', 'challenge', 'signOut:local'])
    assert.equal(await page.getByLabel('Passwort', { exact: true }).inputValue(), '')
  })

  test('scheitert die Abmeldung, bleibt das sichtbar und lässt sich wiederholen', async (t) => {
    const page = await oeffnen(t, { seite: 'login', faktor: true, signOutFehler: 1 })
    await anmelden(page)
    await page.getByRole('button', { name: 'Abbrechen' }).click()
    await page.getByText('Die Abmeldung konnte nicht bestätigt werden.').waitFor()
    assert.equal(await page.getByRole('button', { name: 'Anmelden', exact: true }).isDisabled(), true)
    await page.getByRole('button', { name: 'Nochmals abmelden' }).click()
    await page.getByText('Die Abmeldung wurde bestätigt.').waitFor()
    assert.equal((await stand(page)).angemeldet, false)
  })

  test('lässt sich die 2FA-Prüfung nicht starten, bleibt keine AAL1-Sitzung offen', async (t) => {
    const page = await oeffnen(t, { seite: 'login', faktor: true, challengeFehler: true })
    await anmelden(page)
    await page.getByText('Die Abmeldung wurde bestätigt.').waitFor()
    assert.equal((await stand(page)).angemeldet, false)
    assert.equal(await page.getByRole('dialog').count(), 0)
  })

  test('ein richtiger Code leitet weiter und meldet nicht ab; ohne Faktor geht es direkt weiter', async (t) => {
    const page = await oeffnen(t, { seite: 'login', faktor: true })
    await anmelden(page)
    assert.match((await page.getByRole('link', { name: 'Kein Zugriff auf die App?' }).getAttribute('href')) ?? '', /^\/auth\/zwei-faktor\?next=/)
    await page.getByLabel('6-stelliger Code').fill('123456')
    await page.getByRole('button', { name: 'Bestätigen' }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    assert.deepEqual((await stand(page)).aufrufe, ['signIn', 'challenge', 'verify', 'replace:/reisen'])

    const ohne = await oeffnen(t, { seite: 'login', faktor: false })
    await anmelden(ohne)
    await ohne.waitForFunction(() => window.__zweiFaktor.aufrufe.includes('replace:/reisen'))
    assert.deepEqual((await stand(ohne)).aufrufe, ['signIn', 'replace:/reisen'])
  })
})

/** Nach der Abmeldung lädt die Seite voll neu. Der Stand davor muss das überstehen. */
async function standMerken(page: Page) {
  await page.evaluate(() => {
    const stand = window.__zweiFaktor
    window.addEventListener('pagehide', () => { sessionStorage.setItem('stand', JSON.stringify(stand)) })
  })
}
const gemerkt = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem('stand') ?? 'null') as Window['__zweiFaktor'])

describe('Administration: Abbrechen im 2FA-Dialog', () => {
  test('meldet die AAL1-Sitzung ab und führt zur Admin-Anmeldung', async (t) => {
    const page = await oeffnen(t, { seite: 'admin', faktor: true })
    await page.getByRole('dialog').waitFor()
    await standMerken(page)
    await page.getByRole('button', { name: 'Abbrechen', exact: true }).click()
    await page.waitForURL(`${URSPRUNG}/admin/login`)
    const { aufrufe, angemeldet } = await gemerkt(page)
    assert.equal(angemeldet, false)
    assert.deepEqual(aufrufe, ['challenge', 'signOut:local'])
  })

  test('scheitert die Abmeldung, bleibt die Seite stehen, sagt es und lässt sich wiederholen', async (t) => {
    const page = await oeffnen(t, { seite: 'admin', faktor: true, signOutFehler: 1 })
    await page.getByRole('dialog').waitFor()
    await standMerken(page)
    await page.getByRole('button', { name: 'Abbrechen', exact: true }).click()
    await page.getByRole('alert').filter({ hasText: 'Du bist noch angemeldet' }).waitFor()
    assert.equal((await stand(page)).angemeldet, true)
    await page.getByRole('button', { name: 'Abbrechen und abmelden' }).click()
    await page.waitForURL(`${URSPRUNG}/admin/login`)
    assert.equal((await gemerkt(page)).angemeldet, false)
  })

  test('auch ohne Dialog gibt es keinen Weg zurück, der die AAL1-Sitzung stehen lässt', async (t) => {
    for (const lage of [{ faktor: true, challengeFehler: true }, { faktor: false }]) {
      const page = await oeffnen(t, { seite: 'admin', ...lage })
      await standMerken(page)
      await page.getByText(lage.faktor ? 'fetch failed' : 'fehlt ein bestätigter Authenticator').waitFor()
      assert.equal(await page.locator('a[href="/admin/login"]').count(), 0)
      await page.getByRole('button', { name: 'Abbrechen und abmelden' }).click()
      await page.waitForURL(`${URSPRUNG}/admin/login`)
      assert.equal((await gemerkt(page)).angemeldet, false)
    }
  })

  test('ein richtiger Code lässt den Server prüfen und meldet nicht ab', async (t) => {
    const page = await oeffnen(t, { seite: 'admin', faktor: true })
    await page.getByLabel('6-stelliger Code').fill('123456')
    await page.getByRole('button', { name: 'Bestätigen' }).click()
    await page.waitForFunction(() => window.__zweiFaktor.aufrufe.includes('bestaetigt:aal2:/admin'))
    assert.deepEqual((await stand(page)).aufrufe, ['challenge', 'verify', 'bestaetigt:aal2:/admin'])
  })
})

describe('Rückkehr von Google, Apple oder einem E-Mail-Link', () => {
  const ersterWechsel = async (page: Page) => {
    await page.waitForFunction(() => window.__zweiFaktor.aufrufe.some((a) => a.startsWith('replace:')))
    return (await stand(page)).aufrufe
  }

  test('mit 2FA geht es zuerst zum zweiten Faktor und nie mit «Erfolgreich angemeldet»', async (t) => {
    const page = await oeffnen(t, { seite: 'callback', faktor: true, angemeldet: true }, NICHT_VERFUEGBAR, '?next=%2Freisen%2Fabc')
    assert.deepEqual(await ersterWechsel(page), ['replace:/auth/zwei-faktor?next=%2Freisen%2Fabc'])
    assert.equal(await page.getByText('Erfolgreich angemeldet').count(), 0)
  })

  test('ist der Stand nicht lesbar, entscheidet die 2FA-Seite; ohne 2FA geht es direkt weiter', async (t) => {
    const unklar = await oeffnen(t, { seite: 'callback', faktor: true, angemeldet: true, faktorenFehler: 1 })
    assert.deepEqual(await ersterWechsel(unklar), ['replace:/auth/zwei-faktor?next=%2Freisen'])
    const ohne = await oeffnen(t, { seite: 'callback', faktor: false, angemeldet: true })
    assert.deepEqual(await ersterWechsel(ohne), ['replace:/reisen'])
  })

  test('der Admin-Link geht unverändert zur Administration, die immer AAL2 verlangt', async (t) => {
    const page = await oeffnen(t, { seite: 'callback', faktor: true, angemeldet: true }, NICHT_VERFUEGBAR, '?weiter=admin')
    assert.deepEqual(await ersterWechsel(page), ['replace:/admin'])
  })
})

async function neuesPasswort(page: Page) {
  await page.getByLabel('Neues Passwort').fill(NEUES_PASSWORT)
  await page.getByLabel('Passwort bestätigen').fill(NEUES_PASSWORT)
  await page.getByRole('button', { name: 'Passwort speichern' }).click()
  await page.getByText('Passwort erfolgreich aktualisiert.').waitFor()
}

describe('Passwort zurücksetzen mit aktiver 2FA', () => {
  test('verlangt zuerst TOTP; ein falscher Code ist kein Ende; danach gilt das neue Passwort', async (t) => {
    const page = await oeffnen(t, { seite: 'reset', faktor: true })
    await page.getByRole('heading', { name: 'Zuerst den zweiten Faktor bestätigen' }).waitFor()
    assert.equal(await page.getByLabel('Neues Passwort').count(), 0)
    await page.getByText('Wiederherstellungscodes sind derzeit nicht verfügbar.').waitFor()
    const feld = page.getByLabel('6-stelliger Code')
    await feld.fill('000000')
    await page.getByRole('button', { name: 'Bestätigen' }).click()
    await page.getByText('Der Code ist ungültig.').waitFor()
    await feld.fill('123456')
    await page.getByRole('button', { name: 'Bestätigen' }).click()
    await neuesPasswort(page)
    const { aufrufe } = await stand(page)
    assert.equal(aufrufe.filter((a) => a === 'challenge').length, 2)
    assert.deepEqual(aufrufe.filter((a) => a.startsWith('updateUser')), ['updateUser:aal2'])
  })

  test('geht ohne Authenticator-App mit einem Wiederherstellungscode', async (t) => {
    const eingeloest: (string | null)[] = []
    const page = await oeffnen(t, { seite: 'reset', faktor: true }, ({ pfad, inhalt }) => {
      if (!pfad.endsWith('/einloesen')) return { status: 200, body: { ok: true, stand: 'AKTIV' } }
      eingeloest.push(inhalt)
      return eingeloest.length === 1
        ? { status: 400, body: { ok: false, code: 'code_ungueltig' } }
        : { status: 200, body: { ok: true } }
    })
    await page.getByRole('button', { name: 'Wiederherstellungscode verwenden' }).click()
    await page.getByLabel('Wiederherstellungscode', { exact: true }).fill('falsch')
    await page.getByRole('button', { name: 'Code einlösen' }).click()
    await page.getByText('nicht gültig oder wurde schon benutzt').waitFor()
    await page.getByLabel('Wiederherstellungscode', { exact: true }).fill(CODE)
    // Der Server entfernt die Faktoren; der synthetische Auth-Server zieht nach.
    await page.evaluate(() => { window.__zweiFaktor.faktor = false })
    await page.getByRole('button', { name: 'Code einlösen' }).click()
    await page.getByText('Die Zwei-Faktor-Anmeldung ist jetzt aus').waitFor()
    await page.getByRole('button', { name: 'Weiter' }).click()
    await neuesPasswort(page)
    assert.equal(eingeloest[1], JSON.stringify({ code: CODE }))
    assert.ok((await stand(page)).aufrufe.includes('refresh'))
    assert.equal(page.url().includes('ABCD'), false)
  })

  test('Teilfehler: kein Erfolg, der Code bleibt stehen und führt beim nächsten Mal zu Ende', async (t) => {
    const antworten: { status: number; body: unknown }[] = [
      { status: 503, body: { ok: false, code: 'ausfall' } },
      { status: 503, body: { ok: false, code: 'abschluss_offen' } },
      { status: 200, body: { ok: true } },
    ]
    const gesendet: (string | null)[] = []
    const page = await oeffnen(t, { seite: 'reset', faktor: true }, ({ pfad, inhalt }) => {
      if (!pfad.endsWith('/einloesen')) return { status: 200, body: { ok: true, stand: 'AKTIV' } }
      gesendet.push(inhalt)
      return antworten[gesendet.length - 1]
    })
    await page.getByRole('button', { name: 'Wiederherstellungscode verwenden' }).click()
    const feld = page.getByLabel('Wiederherstellungscode', { exact: true })
    await feld.fill(CODE)
    for (const text of ['Versuche es bitte mit demselben Code noch einmal.', 'Gib denselben Code bitte noch einmal ein.']) {
      await page.getByRole('button', { name: 'Code einlösen' }).click()
      await page.getByText(text).waitFor()
      assert.equal(await feld.inputValue(), CODE)
      assert.equal(await page.getByText('Dein Zugang ist wiederhergestellt').count(), 0)
    }
    assert.equal((await stand(page)).aufrufe.includes('refresh'), false)
    await page.evaluate(() => { window.__zweiFaktor.faktor = false })
    await page.getByRole('button', { name: 'Code einlösen' }).click()
    await page.getByText('Dein Zugang ist wiederhergestellt').waitFor()
    assert.deepEqual(gesendet, Array(3).fill(JSON.stringify({ code: CODE })))
  })

  test('wurde inzwischen eine neue App eingerichtet, heisst es nicht, 2FA sei aus', async (t) => {
    const page = await oeffnen(t, { seite: 'reset', faktor: true }, ({ pfad }) => pfad.endsWith('/einloesen')
      ? { status: 409, body: { ok: false, code: 'faktor_neu' } }
      : { status: 200, body: { ok: true, stand: 'AKTIV' } })
    await page.getByRole('button', { name: 'Wiederherstellungscode verwenden' }).click()
    await page.getByLabel('Wiederherstellungscode', { exact: true }).fill(CODE)
    await page.getByRole('button', { name: 'Code einlösen' }).click()
    await page.getByText('deshalb bleibt die Zwei-Faktor-Anmeldung an').waitFor()
    assert.equal(await page.getByText('Die Zwei-Faktor-Anmeldung ist jetzt aus').count(), 0)
    assert.equal(await page.getByLabel('Neues Passwort').count(), 0)
  })

  test('Abbrechen meldet die Reset-Sitzung ab und führt zur Anmeldung', async (t) => {
    const page = await oeffnen(t, { seite: 'reset', faktor: true })
    await page.evaluate(() => {
      const { aufrufe } = window.__zweiFaktor
      window.addEventListener('pagehide', () => { sessionStorage.setItem('aufrufe', JSON.stringify(aufrufe)) })
    })
    await page.getByRole('button', { name: 'Abbrechen und abmelden' }).click()
    await page.waitForURL(`${URSPRUNG}/login`)
    assert.deepEqual(JSON.parse(await page.evaluate(() => sessionStorage.getItem('aufrufe') ?? '[]')), ['signOut:local'])
  })

  test('ist der Stand nicht lesbar, erscheint kein Formular; danach geht es über TOTP weiter', async (t) => {
    const page = await oeffnen(t, { seite: 'reset', faktor: true, faktorenFehler: 1 })
    await page.getByRole('heading', { name: 'Sicherheitsstand nicht prüfbar' }).waitFor()
    assert.equal(await page.getByLabel('Neues Passwort').count(), 0)
    await page.getByRole('button', { name: 'Erneut prüfen' }).click()
    await page.getByRole('heading', { name: 'Zuerst den zweiten Faktor bestätigen' }).waitFor()
    assert.deepEqual((await stand(page)).aufrufe, [])
  })

  test('ohne 2FA bleibt der Ablauf wie bisher; ohne Sitzung kommt der Hinweis auf den Link', async (t) => {
    const page = await oeffnen(t, { seite: 'reset', faktor: false })
    await neuesPasswort(page)
    const ohne = await oeffnen(t, { seite: 'reset', faktor: true, angemeldet: false })
    await ohne.getByRole('heading', { name: 'Link aus der E-Mail öffnen' }).waitFor()
  })
})

describe('Wiederherstellungscodes im Konto', () => {
  test('verlangt TOTP, zeigt die Codes einmal und danach nur noch die Anzahl', async (t) => {
    let erstellt = false
    const page = await oeffnen(t, { seite: 'karte', faktor: true }, ({ methode }) => {
      if (methode === 'GET') return { status: 200, body: { ok: true, stand: 'AKTIV', offen: erstellt ? 10 : 0, gesamt: 10, erstelltUm: null } }
      if (!erstellt) { erstellt = true; return { status: 403, body: { ok: false, code: 'bestaetigung_noetig' } } }
      return { status: 200, body: { ok: true, codes: [CODE] } }
    })
    await page.getByText('Du hast noch keine gültigen Codes.').waitFor()
    await page.getByRole('button', { name: 'Codes erstellen' }).click()
    await page.getByLabel('Bestätige zuerst mit dem aktuellen Code').fill('123456')
    await page.getByRole('button', { name: 'Bestätigen' }).click()
    await page.getByText(CODE).waitFor()
    await page.getByText('Sie werden nur dieses eine Mal angezeigt.').waitFor()
    const [datei] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als Textdatei speichern' }).click()])
    assert.equal(datei.suggestedFilename(), 'jetnity-wiederherstellungscodes.txt')
    await page.getByRole('button', { name: 'Ich habe die Codes gespeichert' }).click()
    await page.getByText('Unbenutzte Codes').waitFor()
    assert.equal(await page.getByText(CODE).count(), 0)
  })

  test('scheitert das Erstellen, erscheinen keine Codes und der Grund stimmt', async (t) => {
    for (const [body, text] of [
      [{ ok: false, code: 'gleichzeitig_erstellt' }, 'Gleichzeitig wurden an einer anderen Stelle neue Codes erstellt.'],
      [{ ok: false, code: 'kein_faktor' }, 'Es wurden keine Codes erstellt'],
      [{ ok: false, code: 'ausfall' }, 'Deine bisherigen Codes gelten vielleicht nicht mehr.'],
    ] as const) {
      const page = await oeffnen(t, { seite: 'karte', faktor: true }, ({ methode }) => methode === 'GET'
        ? { status: 200, body: { ok: true, stand: 'AKTIV', offen: 0, gesamt: 0, erstelltUm: null } }
        : { status: 409, body })
      await page.getByRole('button', { name: 'Codes erstellen' }).click()
      await page.getByText(text).waitFor()
      assert.equal(await page.locator('[data-wiederherstellung-codes]').count(), 0)
    }
  })

  test('solange die Migration fehlt, steht dort ein ruhiger Hinweis ohne Aktion', async (t) => {
    const page = await oeffnen(t, { seite: 'karte', faktor: true })
    await page.getByText('Wiederherstellungscodes sind derzeit nicht verfügbar.').waitFor()
    assert.equal(await page.getByRole('button').count(), 0)
  })
})
