import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'

import { stripeAnbieterAnfrage, stripeCheckoutStarten, stripeLaufzeitNachweis, stripePortalStarten, stripeWebhookEmpfangen } from '@/lib/abo/stripe/adapter'
import { STRIPE_ADAPTER_ZUSTAND, stripeAdapterAktiv, stripeAdapterZustand } from '@/lib/abo/stripe/zustand'

const fetchVorher = globalThis.fetch
let netz = 0

before(() => {
  globalThis.fetch = async (ziel) => {
    netz += 1
    throw new Error(`Netzwerk gesperrt: ${String(ziel)}`)
  }
})

after(() => {
  globalThis.fetch = fetchVorher
})

const GESCHUETZT = {
  'lib/abo/abo-stand.ts': '437f7d3a0017950f00d3967d4cff3a6b3939347d9460647b1e861e43814348a6',
  'lib/abo/ki-anfrage.ts': '392dbe59e1f4fd14d62597da8202952388792c31b4e4d1f9a221e190251b2759',
  'lib/abo/ki-anbindung.test.ts': '47dee681cf40c562e211ff363b7bd0333f542fc4cdb04f1039d29d761a90ab51',
  'lib/abo/ki-kontingent-native.test.ts': 'f30c75274de4bbb1bebb140648e15db3d9075052fdaa5878b7abd85e23aa3b67',
  'lib/modell/kontingent.ts': 'aad3e3505312afb9bd5467dc863927293d9b6b27ab8e60de16b840ff4b3ef870',
} as const

test('B09.10: deaktivierter Adapter ohne Netz, ohne ENV-Aktivierung, ohne Schreiben', () => {
  const umgebung = {
    STRIPE_SECRET_KEY: 'sk_test_synthetisch',
    STRIPE_WEBHOOK_SECRET: 'whsec_synthetisch',
    JETNITY_STRIPE_AKTIV: 'true',
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_test_synthetisch',
  }
  assert.equal(STRIPE_ADAPTER_ZUSTAND, 'PREPARED_DISABLED')
  assert.equal(stripeAdapterZustand(umgebung), 'PREPARED_DISABLED')
  assert.equal(stripeAdapterAktiv(umgebung), false)
  assert.deepEqual(stripeLaufzeitNachweis(umgebung), {
    zustand: 'PREPARED_DISABLED',
    aktiv: false,
    envAktiviert: false,
    vorhandeneStripeWerte: ['JETNITY_STRIPE_AKTIV', 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
  })
  assert.equal(stripeAnbieterAnfrage('https://api.stripe.com/v1/subscriptions').angefragt, false)
  assert.equal(stripeCheckoutStarten({}).session, null)
  assert.equal(stripePortalStarten({}).session, null)
  const liveWebhook = stripeWebhookEmpfangen({})
  assert.equal(liveWebhook.geschrieben, false)
  assert.equal(liveWebhook.ok, false)
  if (!liveWebhook.ok) assert.equal(liveWebhook.speicher.aktuellBerechtigt, false)
  assert.equal(netz, 0)
})

test('kein aktiver Importpfad und keine öffentliche Checkout-, Portal- oder Webhook-Route', () => {
  const quellen = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'app', 'components', 'lib', 'proxy.ts'], { encoding: 'utf8' })
    .split('\n')
    .filter((datei) => /\.tsx?$/.test(datei) && !/\.test\.tsx?$/.test(datei))
  const mit = (muster: RegExp) => quellen.filter((datei) => muster.test(readFileSync(datei, 'utf8'))).sort()
  assert.deepEqual(mit(/from '@\/lib\/abo\/stripe/), [])
  assert.deepEqual(mit(/api\.stripe\.com/), [])
  assert.deepEqual(mit(/from ['"]stripe['"]/), [])
  const stripeQuellen = quellen.filter((datei) => datei.startsWith('lib/abo/stripe/'))
  for (const datei of stripeQuellen) {
    const text = readFileSync(datei, 'utf8')
    assert.doesNotMatch(text, /from '@\/lib\/abo\//, datei)
    assert.doesNotMatch(text, /JETNITY_KI_ABO/, datei)
    assert.doesNotMatch(text, /\.rpc\(|supabase|\.from\(['"]/, datei)
  }
  const routen = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'app'], { encoding: 'utf8' })
  assert.doesNotMatch(routen, /stripe|checkout|billing-portal/i)
})

test('bestehende Abo- und Kostenverträge bleiben byte-identisch', () => {
  for (const [datei, erwartet] of Object.entries(GESCHUETZT)) {
    const hash = createHash('sha256').update(readFileSync(datei)).digest('hex')
    assert.equal(hash, erwartet, datei)
  }
  const paket = readFileSync('package.json', 'utf8')
  assert.doesNotMatch(paket, /"stripe"/)
  const sql = readFileSync('scripts/db/abo-ki-kontingent-1/install.sql', 'utf8')
  assert.match(sql, /gratis_anfragen integer NOT NULL DEFAULT 5/)
  assert.match(sql, /status IN \('aktiv', 'gekuendigt', 'zahlung_offen', 'beendet', 'unklar'\)/)
})

test('keine kunden-sichtbare Bezeichnung KI in den neuen Stripe-Dateien', () => {
  const dateien = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'lib/abo/stripe'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
  for (const datei of dateien) {
    if (datei.endsWith('.test.ts')) continue
    assert.doesNotMatch(readFileSync(datei, 'utf8'), /\bKI\b/, datei)
  }
})
