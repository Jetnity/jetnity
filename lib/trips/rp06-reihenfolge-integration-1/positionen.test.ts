import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { pruefe } from '../../../scripts/db/verwendung.mjs'

const quelle = 'lib/trips/rp06-reihenfolge-integration-1/konto.ts'
const ordner = 'scripts/db/rp06-reihenfolge-positionsschreibweg-1'
const pfad = ordner + '/install-candidate.sql'
const sql = readFileSync(pfad, 'utf8')
const konto = readFileSync(quelle, 'utf8')

test('Die Positionsfunktion bleibt ausschliesslich für den lokalen Kontoaufrufer inventarisiert', () => {
  const pruefen = (datei: string, vorhanden: boolean, inhalt = sql) => pruefe({
    dateien: [datei], lese: () => konto,
    typenInhalt: readFileSync('types/supabase.ts', 'utf8'),
    sqlVorhanden: (p: string) => vorhanden && p === pfad, sqlInhalt: () => inhalt,
  })
  const gut = pruefen(quelle, true)
  assert.deepEqual(gut.befunde, [])
  assert.equal(gut.lokaleUnapplied.length, 1)
  assert.equal(gut.lokaleUnapplied[0].classification, 'LOCAL/UNAPPLIED')
  assert.equal(gut.lokaleUnapplied[0].sqlPath, pfad)
  assert.equal(pruefen('lib/anderer.ts', true).befunde[0].grund, 'wrong-source')
  assert.equal(pruefen(quelle, false).befunde[0].grund, 'missing-sql')
  assert.equal(pruefen(quelle, true, 'select 1').befunde[0].grund, 'missing-sql')
})

test('Ein einziger RPC-Pfad, keine Ganzgraph-Nutzlast oder Installation durch Produktcode', () => {
  assert.deepEqual([...konto.matchAll(/\.rpc\('([^']+)'/g)].map(m => m[1]), ['reise_tagespositionen_v1'])
  assert.doesNotMatch(konto, /reise_aendern|aenderungAlsNutzlast|install-candidate|service.role|\.update\(/i)
  assert.match(sql, /security invoker\s+set search_path = pg_catalog, pg_temp\s+set row_security = on/i)
  assert.doesNotMatch(sql, /security definer|set_config|alter table|create trigger|create policy|\b(?:insert into|delete from|truncate)\b/i)
  assert.deepEqual([...sql.matchAll(/update public\.(\w+) (?:as )?\w+ set ([^;\n]+)/gi)].map(m => m.slice(1)),
    [['trip_items', 'position = w.nach'], ['trips', 'last_mutation_id = mutation']])
  const rueckbau = readFileSync(ordner + '/rollback-candidate.sql', 'utf8')
  assert.match(rueckbau, /drop function public\.reise_tagespositionen_v1\(jsonb\) restrict;/i)
  assert.doesNotMatch(rueckbau, /\bcascade\b|alter table|drop trigger|drop policy/i)
})
