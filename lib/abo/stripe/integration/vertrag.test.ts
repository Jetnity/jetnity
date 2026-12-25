import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import {
  stripeEreignisbuchLesen,
  stripeEreignisDauerhaftVerarbeiten,
  stripeIdentitaetDauerhaftBinden,
} from '@/lib/abo/stripe/persistenz/vertrag'
import { stripeWebhookEmpfangen } from '@/lib/abo/stripe/webhook'
import {
  stripeIntegrationEreignisLesen,
  stripeIntegrationEmpfangen,
  stripeIntegrationIdentitaetBinden,
} from '@/lib/abo/stripe/integration/vertrag'
import {
  STRIPE_INTEGRATION_ZUSTAND,
  stripeIntegrationAktiv,
  stripeIntegrationZustand,
} from '@/lib/abo/stripe/integration/zustand'

const fetchVorher = globalThis.fetch
let netz = 0

const GESCHUETZT = {
  'lib/abo/abo-stand.ts': '437f7d3a0017950f00d3967d4cff3a6b3939347d9460647b1e861e43814348a6',
  'lib/abo/ki-anfrage.ts': '392dbe59e1f4fd14d62597da8202952388792c31b4e4d1f9a221e190251b2759',
  'lib/abo/ki-anbindung.test.ts': '47dee681cf40c562e211ff363b7bd0333f542fc4cdb04f1039d29d761a90ab51',
  'lib/abo/ki-kontingent-native.test.ts': 'f30c75274de4bbb1bebb140648e15db3d9075052fdaa5878b7abd85e23aa3b67',
  'lib/abo/stripe/adapter.ts': '2f0deb3de99371e8f6cbb6e319df95c50c0256d89463e0f4e4d7df8d01332667',
  'lib/abo/stripe/adapter.test.ts': '309e831685b8fc9a5f73705dfdf0474f77f6d8d603fde8f7f4d909d07ca46035',
  'lib/abo/stripe/checkout.ts': '6f423e52c761c512b5ee0896c83cca1fae5f80e0ecf5941d4c57d5c313053643',
  'lib/abo/stripe/checkout.test.ts': 'c17c64a69a1e3e33a40f6a7a6491d2ef3403f118d1a14321366e529cd9fa50eb',
  'lib/abo/stripe/fixtures.ts': 'cc51cb2c182cecef16b212941508d069496548b3d7979c284d0959effdbf7297',
  'lib/abo/stripe/speicher.ts': '3e00fa2c2420366368b29799f617a29cc7c68a631c21789af7b711159d67b04b',
  'lib/abo/stripe/uebersetzung.ts': 'e238dce25e588fbbac569f4a3593c2de52f15eabfa0b1cc5250b8bf8b7a4e7d6',
  'lib/abo/stripe/uebersetzung.test.ts': 'db0dee057a5eab18ae16e37fff95d654f4e6776d1864603d4349bef636593690',
  'lib/abo/stripe/webhook.ts': 'f00e402b8cfe9763f3844683b339a783ea5745f1420cc9461c42ebb448d1d702',
  'lib/abo/stripe/webhook.test.ts': '10cfd795b3673177497da15cbf71556e31d350d7bde2f1c8ce610527b4d7acf0',
  'lib/abo/stripe/zustand.ts': '62d4c7ae12453f91e152ded2669f046f6f4938a1c21d74b749d69fcf5393b247',
  'lib/abo/stripe/persistenz/native.test.ts': '6eae55a51348d6ef7a1ad486c8bea1651309bdada7491e2b43c8a673719c60fd',
  'lib/abo/stripe/persistenz/vertrag.test.ts': 'a9c8b13640a421cb96ef04e92fbba7860b4cf947581f154331a1b59d63ee4cf5',
  'lib/abo/stripe/persistenz/vertrag.ts': '7172da897c08348b5b69d2530a030c0a4ffa89ad6b6b9d6f409221d24e454b1c',
  'lib/abo/stripe/persistenz/zustand.ts': '86d916969d95baaec3105d318ef3980eaa200bdc07618d1e8d3aaef9a68f1f0a',
  'lib/modell/kontingent.ts': 'aad3e3505312afb9bd5467dc863927293d9b6b27ab8e60de16b840ff4b3ef870',
  'scripts/db/abo-ki-kontingent-1/install.sql': '04ac799b69953fd9e4af48ebad23f234ace85643dfc4d75b43e9814ac601a056',
  'package.json': 'e8da1825fe3a3fb7fef1c79085c255209e3e2b4c2c7a97ab59ca33fa1c2f303c',
  'package-lock.json': '67e329a78971ef9191fc4fe0f56ff095b32014c50dc185c773342486a4bf910c',
  '.env.example': 'd71260aa879b1879abcd2f2fbda1caced731720109e706609093c411eae22bd5',
  'docs/STRIPE_VORBEREITUNG_SLICE_1_2026-12-25.md': '882f1a5efef49db998dc6dd7973b2f4fceaa69fc20e5d81f2f9492444cd9df59',
  'docs/STRIPE_VORBEREITUNG_SLICE_2_2026-12-25.md': '397f768c494f12a02275ce429f9b8753acd5bbb0476c12e88a98ab6a61199c14',
  'scripts/db/stripe-ereignisvertrag-1/install.sql': '3ed19c6a13c1b71ba4901cbbdcf02697b67114a4683ab63e0fa723e6a2432381',
} as const

test('Integration bleibt PREPARED_DISABLED ohne Netz, ohne ENV-Aktivierung und ohne Schreiben', () => {
  globalThis.fetch = async (ziel) => {
    netz += 1
    throw new Error(`Netzwerk gesperrt: ${String(ziel)}`)
  }
  try {
    const umgebung = {
      STRIPE_SECRET_KEY: 'sk_test_synthetisch',
      STRIPE_WEBHOOK_SECRET: 'whsec_synthetisch',
      JETNITY_STRIPE_AKTIV: 'true',
    }
    assert.equal(STRIPE_INTEGRATION_ZUSTAND, 'PREPARED_DISABLED')
    assert.equal(stripeIntegrationZustand(umgebung), 'PREPARED_DISABLED')
    assert.equal(stripeIntegrationAktiv(umgebung), false)
    for (const ausgang of [
      stripeIntegrationEmpfangen({ id: 'evt_x', konto: 'client' }),
      stripeIntegrationIdentitaetBinden({ konto: 'x' }),
      stripeIntegrationEreignisLesen({ id: 'evt_x' }),
    ]) {
      assert.deepEqual(ausgang, {
        ok: false,
        grund: 'PREPARED_DISABLED',
        zustand: 'PREPARED_DISABLED',
        geschrieben: false,
        aboGueltig: false,
        produktberechtigt: false,
        angefragt: false,
      })
    }
    const liveWebhook = stripeWebhookEmpfangen({})
    assert.equal(liveWebhook.ok, false)
    assert.equal(stripeIdentitaetDauerhaftBinden({}).geschrieben, false)
    assert.equal(stripeEreignisDauerhaftVerarbeiten({}).geschrieben, false)
    assert.equal(stripeEreignisbuchLesen({}).geschrieben, false)
    const erst = stripeIntegrationEmpfangen({ id: 'evt_x' })
    assert.equal(Object.isFrozen(erst), true)
    assert.throws(() => {
      ;(erst as { ok: boolean; grund: string }).ok = true
      ;(erst as { ok: boolean; grund: string }).grund = 'MANIPULIERT'
    })
    const danach = stripeIntegrationEmpfangen({ id: 'evt_y' })
    const binden = stripeIntegrationIdentitaetBinden({ konto: 'x' })
    const lesen = stripeIntegrationEreignisLesen({ id: 'evt_z' })
    assert.equal(danach.ok, false)
    assert.equal(danach.grund, 'PREPARED_DISABLED')
    assert.equal(binden.grund, 'PREPARED_DISABLED')
    assert.equal(lesen.grund, 'PREPARED_DISABLED')
    assert.notEqual(danach, erst)
    assert.equal(netz, 0)
  } finally {
    globalThis.fetch = fetchVorher
  }
})

test('kein Produktpfad importiert die Integration und keine öffentliche Webhook-Route existiert', () => {
  const quellen = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'app', 'components', 'lib', 'proxy.ts'], { encoding: 'utf8' })
    .split('\n')
    .filter((datei) => /\.tsx?$/.test(datei) && !/\.test\.tsx?$/.test(datei) && !datei.startsWith('lib/abo/stripe/integration/'))
  const mit = quellen.filter((datei) => /stripe\/integration/.test(readFileSync(datei, 'utf8')))
  assert.deepEqual(mit, [])
  const routen = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'app'], { encoding: 'utf8' })
  assert.doesNotMatch(routen, /stripe|checkout|billing-portal/i)
  const paket = readFileSync('package.json', 'utf8')
  assert.doesNotMatch(paket, /"stripe"/)
})

test('Slice 1, die kanonische Abo-Logik und die unveränderten Slice-2-Live-Pfade bleiben byte-identisch', () => {
  for (const [datei, erwartet] of Object.entries(GESCHUETZT)) {
    const hash = createHash('sha256').update(readFileSync(datei)).digest('hex')
    assert.equal(hash, erwartet, datei)
  }
})

test('die Integrationsschicht legt keine Geheimnisse, Zahlungsdaten oder Rohereignisse offen', () => {
  const dateien = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'lib/abo/stripe/integration'], { encoding: 'utf8' })
    .split('\n')
    .filter((datei) => datei && !datei.endsWith('.test.ts'))
  for (const datei of dateien) {
    const text = readFileSync(datei, 'utf8')
    assert.doesNotMatch(text, /sk_live|sk_test|whsec_|card_number|iban/i, datei)
    assert.doesNotMatch(text, /\.rpc\(|supabase|\.from\(['"]/, datei)
    assert.doesNotMatch(text, /from '@\/lib\/abo\//, datei)
    assert.doesNotMatch(text, /\bKI\b/, datei)
  }
})
