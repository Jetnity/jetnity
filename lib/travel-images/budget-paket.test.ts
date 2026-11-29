import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import { pruefe, UNSPLASH_BUDGET_LOCAL_UNAPPLIED_RPCS } from '../../scripts/db/verwendung.mjs'

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '../..')
const PAKET = 'scripts/db/unsplash-budget-1'
const QUELLE = 'lib/travel-images/budget-datenbank.ts'

test('das Budget-Paket ist nur vorbereitet und der Aufruf hängt an genau dieser Datei', () => {
  assert.deepEqual(UNSPLASH_BUDGET_LOCAL_UNAPPLIED_RPCS, [
    { name: 'unsplash_budget_freigeben', sourcePath: QUELLE, sqlPath: `${PAKET}/install.sql` },
    { name: 'unsplash_budget_sendung_schliessen', sourcePath: QUELLE, sqlPath: `${PAKET}/install.sql` },
    { name: 'unsplash_budget_sperren', sourcePath: QUELLE, sqlPath: `${PAKET}/install.sql` },
  ])
  const { befunde, lokaleUnapplied } = pruefe()
  assert.deepEqual(befunde.filter((befund) => String(befund.name).startsWith('unsplash_budget_')), [])
  assert.deepEqual(
    lokaleUnapplied.filter((eintrag) => String(eintrag.name).startsWith('unsplash_budget_')).map((eintrag) => eintrag.name),
    ['unsplash_budget_freigeben', 'unsplash_budget_sendung_schliessen', 'unsplash_budget_sperren'],
  )

  const adapter = readFileSync(join(WURZEL, QUELLE), 'utf8')
  assert.equal(adapter.includes(".from('"), false)
  assert.equal(adapter.includes('unsplash_budget_private'), false)
  const installation = readFileSync(join(WURZEL, PAKET, 'install.sql'), 'utf8')
  assert.equal(installation.includes('ALTER TABLE public.'), false)
  assert.equal(installation.includes('DROP TABLE public.'), false)
  assert.equal(/CREATE\s+ROLE/i.test(installation), false)
  const rueckbau = readFileSync(join(WURZEL, PAKET, 'rollback.sql'), 'utf8')
  assert.equal(/DROP\s+(SCHEMA|TABLE|FUNCTION)\b[^;]*\bCASCADE\b/i.test(rueckbau), false)
  assert.match(rueckbau, /DROP SCHEMA IF EXISTS unsplash_budget_private;/)
  assert.match(rueckbau, /unerwartete Abhängigkeit/)
  assert.match(rueckbau, /^BEGIN;/m)
  assert.match(rueckbau, /^COMMIT;/m)
  assert.match(installation, /^BEGIN;/m)
  assert.doesNotMatch(installation, /^COMMIT;/m)
  const nachpruefung = readFileSync(join(WURZEL, PAKET, 'nachpruefung.sql'), 'utf8')
  assert.match(nachpruefung, /^COMMIT;/m)
  assert.doesNotMatch(nachpruefung, /^BEGIN;/m)
  assert.equal(rueckbau.includes('DROP TABLE public.'), false)
})
