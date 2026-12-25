import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import {
  stripeEreignisbuchLesen,
  stripeEreignisDauerhaftVerarbeiten,
  stripeIdentitaetDauerhaftBinden,
} from '@/lib/abo/stripe/persistenz/vertrag'
import {
  STRIPE_EREIGNIS_PERSISTENZ_ZUSTAND,
  stripeEreignisPersistenzAktiv,
  stripeEreignisPersistenzZustand,
} from '@/lib/abo/stripe/persistenz/zustand'

const fetchVorher = globalThis.fetch
let netz = 0

test('Persistenz bleibt PREPARED_DISABLED ohne Netz und ohne Schreiben', () => {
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
    assert.equal(STRIPE_EREIGNIS_PERSISTENZ_ZUSTAND, 'PREPARED_DISABLED')
    assert.equal(stripeEreignisPersistenzZustand(umgebung), 'PREPARED_DISABLED')
    assert.equal(stripeEreignisPersistenzAktiv(umgebung), false)
    for (const ausgang of [
      stripeIdentitaetDauerhaftBinden({ konto: 'x' }),
      stripeEreignisDauerhaftVerarbeiten({ id: 'evt_x' }),
      stripeEreignisbuchLesen({ id: 'evt_x' }),
    ]) {
      assert.deepEqual(ausgang, {
        ok: false,
        grund: 'PREPARED_DISABLED',
        zustand: 'PREPARED_DISABLED',
        geschrieben: false,
        berechtigt: false,
        angefragt: false,
      })
    }
    assert.equal(netz, 0)
  } finally {
    globalThis.fetch = fetchVorher
  }
})

test('kein Produktpfad importiert die Persistenz und das SQL-Paket bleibt unangewendet', () => {
  const quellen = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'app', 'components', 'lib', 'proxy.ts'], { encoding: 'utf8' })
    .split('\n')
    .filter((datei) => /\.tsx?$/.test(datei) && !/\.test\.tsx?$/.test(datei) && !datei.startsWith('lib/abo/stripe/persistenz/'))
  const mit = quellen.filter((datei) => /stripe\/persistenz/.test(readFileSync(datei, 'utf8')))
  assert.deepEqual(mit, [])
  const paket = readFileSync('package.json', 'utf8')
  assert.doesNotMatch(paket, /"stripe"/)
  const install = readFileSync('scripts/db/stripe-ereignisvertrag-1/install.sql', 'utf8')
  assert.match(install, /public\.abo_stand_uebernehmen/)
  assert.doesNotMatch(install, /freigabe/)
  const dateien = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'scripts/db/stripe-ereignisvertrag-1'], { encoding: 'utf8' })
  assert.doesNotMatch(dateien, /freigabe\.sql/)
})
