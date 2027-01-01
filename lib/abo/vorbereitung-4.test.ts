import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'

import KontoAbo from '@/components/abo/KontoAbo'
import AdminAbos from '@/components/abo/AdminAbos'
import { preisAnzeige } from '@/lib/jetnity-pro/angebot-server'
import { adminAnzeige, kontoAnzeige } from '@/lib/jetnity-pro/lesen-server'
import { berechtigungAusCheckoutRueckkehr } from './stripe/uebersetzung'
import { TEST_KONTO, TEST_KONTO_FREMD, TEST_GEHEIMNIS } from './stripe/fixtures'
import { abrechnung, ereigniseingang } from '@/scripts/stripe-vorbereitung-4/dienst'
import { TESTPREISE, meldung, pruefstand, signieren } from '@/scripts/stripe-vorbereitung-4/fixture'

const user = { id: TEST_KONTO, is_anonymous: false }
const monat = { tarif: 'jetnity-pro', intervall: 'monat' }
const jahr = { tarif: 'jetnity-pro', intervall: 'jahr' }
const rechnung = { ziel: 'rechnungen' }

test('S4 · Auslieferung ohne Preise, Aktionen, URL-Entscheid oder fingierte Zähler', async () => {
  assert.equal(preisAnzeige(), null)
  assert.equal(preisAnzeige({ ...TESTPREISE, jahr: TESTPREISE.monat }), null)
  const preise = preisAnzeige(TESTPREISE)!
  assert.ok(preise.jahr.rabatt)
  assert.equal(preise.monat.rabatt, null)
  assert.doesNotMatch(JSON.stringify(preise), /price_|preisKennung/)
  assert.equal(await kontoAnzeige(user), null)
  const seite = renderToStaticMarkup(createElement(KontoAbo, { stand: null }))
  assert.equal(seite.match(/disabled=""/g)?.length, 2)
  assert.doesNotMatch(seite, /\bKI\b|\d+ von \d+|kein Abo hinterlegt/)
  assert.match(renderToStaticMarkup(createElement(AdminAbos, { stand: null })), /nicht freigeschaltet/)
  const admin = readFileSync('app/(admin)/admin/payments/page.tsx', 'utf8')
  assert.match(admin, /await requireAdminPage\(\{ surface: 'payments', capability: 'betrieb-lesen' \}\)[\s\S]*await enforceActiveAdminAccountPage[\s\S]*await adminAnzeige\(admin\)/)
  assert.match(readFileSync('app/account/abo/page.tsx', 'utf8'), /auth.getUser\(\)[\s\S]+await kontoAnzeige\(user\)/)
  for (const pfad of ['app/(public)/preise/page.tsx', 'app/account/abo/page.tsx', 'app/(admin)/admin/payments/page.tsx']) {
    assert.doesNotMatch(readFileSync(pfad, 'utf8'), /searchParams|buchenAction|portalAction|stripe-vorbereitung|process.env|use server/)
  }
})

test('S4 · Kein Import der Prüfstrecke im Produkt und kein Zugang zur Stripe-Schreibseite', () => {
  const dateien = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--',
    'app', 'components', 'lib', 'proxy.ts'], { encoding: 'utf8' }).split('\n')
  for (const datei of dateien.filter(pfad => /\.[cm]?[jt]sx?$/.test(pfad) && !pfad.includes('.test.'))) {
    const quelle = readFileSync(datei, 'utf8')
    assert.doesNotMatch(quelle, /stripe-vorbereitung-4/, datei)
    if (!datei.startsWith('lib/abo/stripe/')) {
      assert.doesNotMatch(quelle, /(?:\/|^)abo\/stripe\/|stripe_ereignis_verarbeiten|stripe_identitaet_binden/, datei)
    }
  }
})

test('S4 · Falsche Bestätigungen und verwechselte Kunden können keine Bindung erzeugen', async () => {
  let bindungen = 0
  const zuordnung = {
    lesen: async () => ({ konto: TEST_KONTO, kunde: 'cus_eigen', belegt: false }),
    binden: async () => { bindungen++ },
  }
  const korrekt = {
    vorgang: 'v', konto: TEST_KONTO, kunde: 'cus_eigen', abo: 'sub_eigen', status: 'complete',
    intervall: 'monat', preisKennung: TESTPREISE.monat.preisKennung,
  }
  for (const falsch of [
    { vorgang: 'fremd' }, { konto: TEST_KONTO_FREMD }, { kunde: 'cus_fremd' }, { status: 'open' },
    { intervall: 'jahr' }, { preisKennung: TESTPREISE.jahr.preisKennung }, { abo: '' },
  ]) {
    const dienst = abrechnung(async () => user, zuordnung, {
      checkout: async () => ({ vorgang: 'v', url: 'https://anbieter.invalid/checkout/v' }),
      bestaetigung: async () => ({ ...korrekt, ...falsch }),
      portal: async () => 'https://anbieter.invalid/portal/v?redirect=//fremd.invalid',
    }, TESTPREISE)
    assert.equal(await (await dienst.checkout(monat))?.bestaetigen(), false)
    assert.equal(await dienst.portal(rechnung), null)
  }
  assert.equal(bindungen, 0)
})

test('S4 · Persönliche Daten nur für den Besitzer, Fehler bereinigt, Notzugang ohne Daten', async () => {
  const quelle = {
    async kontoLesen() { return { konto: TEST_KONTO_FREMD, kontingent: { gesamt: 1, uebrig: 1 }, portal: true, abos: [] } },
    async adminLesen() { throw new Error('rohdaten') },
  }
  assert.equal((await kontoAnzeige(user, quelle))?.daten, null)
  assert.equal(await kontoAnzeige({ ...user, is_anonymous: true }, quelle), null)
  const notzugang = { user: { id: TEST_KONTO, email: null }, grant: 'break-glass' as const, role: null }
  assert.equal(await adminAnzeige(notzugang, quelle), null)
  const fehler = await adminAnzeige({ ...notzugang, grant: 'role', role: 'operator' }, quelle)
  assert.ok(fehler?.fehler)
  assert.doesNotMatch(JSON.stringify(fehler), /rohdaten/)
})

test('S4 · Checkout bis Widerruf über S1, S2, S3 und die kanonische Kontingententscheidung', async t => {
  const { db, adapter, ports, webhook, konto, admin } = pruefstand()
  t.after(db.stop)
  await db.vorbereiten([TEST_KONTO, TEST_KONTO_FREMD])
  const kunde = konto(TEST_KONTO)
  const fremd = konto(TEST_KONTO_FREMD)
  const abos = async () => (await kunde.anzeige())!.daten!.abos
  const anzeigen = async () => (await abos())[0]
  const entscheid = (n: number) => db.entscheidung(TEST_KONTO, String(n).padStart(64, '0'))
  assert.equal((await entscheid(1)).entscheidung, 'NICHT_FREIGEGEBEN')
  db.kontingentFixture()
  assert.equal((await entscheid(1)).basis, 'gratis')
  const kontingent = (await kunde.anzeige())!.daten!.kontingent
  assert.equal(kontingent.uebrig, kontingent.gesamt - 1)

  await t.test('Manipulation, fehlende oder anonyme Sitzung und offene Rückkehrziele bleiben geschlossen', async () => {
    for (const feld of ['konto', 'customer', 'price', 'betrag', 'waehrung', 'preisKennung', 'rabatt', 'steuer', 'success_url', 'return_url', 'berechtigt', 'abo']) {
      assert.equal(await kunde.checkout({ ...monat, [feld]: TEST_KONTO_FREMD }), null)
      assert.equal(await kunde.portal({ ...rechnung, [feld]: TEST_KONTO_FREMD }), null)
    }
    for (const body of [null, {}, ['monat'], { ...monat, tarif: 'fremd' }, { ...monat, intervall: 'woche' }]) {
      assert.equal(await kunde.checkout(body), null)
    }
    for (const sitzung of [null, { id: TEST_KONTO }, { ...user, is_anonymous: true }, { ...user, id: randomUUID() }]) {
      const dienst = abrechnung(async () => sitzung, db.zuordnung, adapter.anbieter, TESTPREISE)
      assert.equal(await dienst.checkout(monat), null)
      assert.equal(await dienst.portal(rechnung), null)
    }
    assert.equal(await abrechnung(async () => user, db.zuordnung, adapter.anbieter, null).checkout(monat), null)
    assert.equal(await abrechnung(async () => user, db.zuordnung, {
      ...adapter.anbieter, checkout: async () => ({ url: 'https://anbieter.invalid@fremd.invalid/', vorgang: 'a' }),
    }, TESTPREISE).checkout(monat), null)
    assert.equal(adapter.vorgaenge.size, 0)
    assert.equal(adapter.portale.size, 0)
  })

  const start = await kunde.checkout(monat)
  assert.ok(start)
  const [auftrag] = adapter.vorgaenge.values()
  assert.equal(auftrag.preis.preisKennung, TESTPREISE.monat.preisKennung)
  assert.equal(auftrag.erfolg, 'https://jetnity.invalid/account')
  assert.equal(auftrag.abbruch, 'https://jetnity.invalid/planen')
  assert.deepEqual((await kunde.checkout(monat))?.antwort, start.antwort)
  assert.equal(await kunde.checkout(jahr), null)
  assert.equal(await start.bestaetigen(), false)
  const aktiv = adapter.abschliessen(start.antwort.url)
  const erstes = meldung(aktiv, 'customer.subscription.created')
  await t.test('Rückkehr und Checkout-Abschluss gewähren nichts, nur bestätigte Bindung zählt', async () => {
    assert.equal(berechtigungAusCheckoutRueckkehr('?success=1&session_id=demo'), false)
    assert.deepEqual(await abos(), [])
    assert.equal((await webhook.empfangen(...erstes)).ok, false)
    assert.equal(await start.bestaetigen(), true)
    assert.equal(await start.bestaetigen(), true)
    assert.equal(await kunde.checkout(monat), null)
    await assert.rejects(db.zuordnung.binden(TEST_KONTO_FREMD, aktiv.customer, aktiv.id), { code: 'JT002' })
    assert.equal(await fremd.portal(rechnung), null)
    const ignoriert = await webhook.empfangen(...meldung(aktiv, 'checkout.session.completed'))
    assert.ok(ignoriert.ok && ignoriert.ausgang === 'IGNORIERT' && !ignoriert.aboGueltig)
    assert.deepEqual(await abos(), [])
    assert.equal(adapter.lesungen(), 0)
  })

  await t.test('Signatur vor Zugriff, fremde Zuordnung und falscher Snapshot geschlossen', async () => {
    let gelesen = 0
    const eingang = ereigniseingang({ ...ports, ereignisLesen: async () => { gelesen++; return null } }, TEST_GEHEIMNIS)
    for (const signatur of [undefined, 'falsch', erstes[1]]) {
      const ausgang = await eingang.empfangen(erstes[0] + ' ', signatur)
      assert.ok(!ausgang.ok && ausgang.grund === 'HERKUNFT')
    }
    assert.equal(gelesen, 0)
    const falsch = await webhook.empfangen(...meldung({ ...aktiv, customer: 'cus_fremd' }))
    assert.ok(!falsch.ok && falsch.grund === 'ZUORDNUNG')
    assert.equal(adapter.lesungen(), 0)
    const fehlstand = ereigniseingang({ ...ports, anbieterStandLesen: async () => ({ ...aktiv, customer: 'cus_fremd' }) }, TEST_GEHEIMNIS)
    assert.equal((await fehlstand.empfangen(...erstes)).ok, false)
    assert.deepEqual(await abos(), [])
  })

  await t.test('Fehler im Ereignisbuch rollt Abo zurück, parallele Zustellung übernimmt genau einmal', async () => {
    await db.sql(`CREATE FUNCTION block() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Test'; END $$;
      CREATE TRIGGER block BEFORE INSERT ON stripe_ereignis_private.ereignisse FOR EACH STATEMENT EXECUTE FUNCTION block()`)
    const fehler = await webhook.empfangen(...erstes)
    assert.ok(!fehler.ok && fehler.grund === 'PERSISTENZ' && fehler.geschrieben === false)
    assert.deepEqual(await abos(), [])
    await db.sql('DROP TRIGGER block ON stripe_ereignis_private.ereignisse')
    const resultate = await Promise.all([webhook.empfangen(...erstes), webhook.empfangen(...erstes)])
    assert.deepEqual(resultate.map(r => r.ok && r.ausgang).sort(), ['VERARBEITET', 'WIEDERHOLUNG'])
    assert.ok(resultate.every(r => r.ok && r.aboGueltig && !r.produktberechtigt))
    assert.equal((await entscheid(2)).basis, 'abo')
    assert.equal((await anzeigen()).intervall, 'monat')
    assert.deepEqual((await fremd.anzeige())?.daten?.abos, [])
    const kollidiert = await webhook.empfangen(...signieren(erstes[0].replace('"active"', '"canceled"')))
    assert.ok(!kollidiert.ok && kollidiert.grund === 'WIDERSPRUCH')
  })

  await t.test('Portal nur für eigenen Kunden, Kündigung zum Periodenende und Verlängerung', async () => {
    for (const aktion of ['kuendigen', 'verlaengern'] as const) {
      const portal = await kunde.portal({ ziel: 'verwalten' })
      assert.ok(portal)
      const auftrag = adapter.portale.get(portal.url)!
      assert.equal(auftrag.kunde, aktiv.customer)
      assert.equal(auftrag.rueckkehr, 'https://jetnity.invalid/account')
      adapter.portalBenutzen(portal.url, aktion)
      assert.equal((await anzeigen()).intervall, null, 'Keine veralteten Anbieterzusätze')
      const ausgang = await webhook.empfangen(...meldung(aktiv))
      assert.ok(ausgang.ok && ausgang.aboGueltig)
      assert.equal((await anzeigen()).status, aktion === 'kuendigen' ? 'gekuendigt' : 'aktiv')
      assert.equal((await anzeigen()).verlaengerung, aktion === 'verlaengern')
    }
    assert.ok(adapter.portalBenutzen((await kunde.portal(rechnung))!.url, 'rechnung'))
    assert.deepEqual((await kunde.anzeige())?.daten?.kontingent, kontingent)
  })

  await t.test('Offene Zahlung, verspätetes Ereignis und Wiederaufnahme nach verlorenem Commit-Ergebnis', async () => {
    const offen = adapter.aendern(aktiv.id, { status: 'past_due', zahlung: 'offen' })
    const eingang = meldung(offen, 'invoice.payment_failed')
    const verloren = ereigniseingang({ ...ports, schreibadapter: {
      async dauerhaftVerarbeiten(e, k) {
        await ports.schreibadapter.dauerhaftVerarbeiten(e, k)
        throw new Error('Antwort verloren')
      },
      schreibfehlerPruefen: ports.schreibadapter.schreibfehlerPruefen,
    } }, TEST_GEHEIMNIS)
    const ergebnis = await verloren.empfangen(...eingang)
    assert.ok(!ergebnis.ok && ergebnis.geschrieben === null && ergebnis.wiederaufnahme)
    const erneut = await webhook.empfangen(...eingang)
    assert.ok(erneut.ok && erneut.ausgang === 'WIEDERHOLUNG' && !erneut.aboGueltig)
    assert.equal((await anzeigen()).status, 'zahlung_offen')
    const alt = ereigniseingang({ ...ports, anbieterStandLesen: async () => aktiv }, TEST_GEHEIMNIS)
    const verspaetet = await alt.empfangen(...meldung(aktiv))
    assert.ok(verspaetet.ok && verspaetet.uebernahme === 'VERALTET' && !verspaetet.aboGueltig)
    const lesungen = adapter.lesungen()
    const wiederholt = await webhook.empfangen(...erstes)
    assert.ok(wiederholt.ok && !wiederholt.aboGueltig)
    assert.equal(adapter.lesungen(), lesungen)
    assert.equal((await entscheid(3)).basis, 'gratis')
  })

  await t.test('Jahresabo, unklarer Stand und bereinigte Admin-Anzeige erst mit AAL2', async () => {
    const vorgang = await fremd.checkout(jahr)
    assert.ok(vorgang)
    const zweites = adapter.abschliessen(vorgang.antwort.url)
    assert.equal(zweites.preisKennung, TESTPREISE.jahr.preisKennung)
    assert.ok(await vorgang.bestaetigen())
    adapter.aendern(zweites.id, { status: 'trialing', zahlung: 'unklar' })
    const ergebnis = await webhook.empfangen(...meldung(zweites))
    assert.ok(ergebnis.ok && !ergebnis.aboGueltig)
    assert.equal((await db.entscheidung(TEST_KONTO_FREMD, '1'.repeat(64))).entscheidung, 'ABO_UNKLAR')
    assert.equal(await admin('operator', 'aal1'), null)
    assert.equal(await admin('user', 'aal2'), null)
    assert.equal(await admin('operator', 'aal2', 'banned'), null)
    const sicht = (await admin('operator', 'aal2'))?.daten
    assert.equal(sicht?.abos.length, 2)
    assert.ok(sicht?.abos.some(a => a.intervall === 'jahr' && a.status === 'unklar'))
    assert.ok(sicht?.fehler.some(f => f.grund === 'PERSISTENZ'))
    assert.doesNotMatch(JSON.stringify(sicht), /cus_|price_|sub_|evt_|whsec_|fingerabdruck/)
    assert.doesNotMatch(JSON.stringify(await kunde.anzeige()), /11111111|22222222|cus_|sub_|price_/)
  })

  await t.test('Zahlung bestätigt, dann Ablauf und Entzug bei aufgebrauchtem Kontingent', async () => {
    const neu = adapter.aendern(aktiv.id, { status: 'active', zahlung: 'bezahlt', current_period_end: aktiv.current_period_end + 86400 })
    const bezahlt = await webhook.empfangen(...meldung(neu, 'invoice.paid'))
    assert.ok(bezahlt.ok && bezahlt.aboGueltig)
    assert.equal((await entscheid(4)).basis, 'abo')
    const ende = adapter.aendern(aktiv.id, { current_period_end: Math.floor(Date.now() / 1000) - 1 })
    const beendet = await webhook.empfangen(...meldung(ende, 'customer.subscription.deleted'))
    assert.ok(beendet.ok && !beendet.aboGueltig)
    await db.sql('UPDATE abo_private.ki_regel SET gratis_anfragen=0')
    assert.equal((await entscheid(4)).entscheidung, 'ABO_ERFORDERLICH')
    assert.equal((await anzeigen()).status, 'beendet')
    assert.equal((await kunde.anzeige())?.daten?.kontingent.uebrig, 0)
    assert.equal((await db.sql('SELECT konto FROM abo_private.abos')).length, 2)
  })
})
