// Ausschliesslich für den isolierten PostgreSQL-Lauf aus konto-lokal.mjs.
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as warten } from 'node:timers/promises'
import pg from 'pg'

const aufruf = 'select public.reise_tagespositionen_v1($1::jsonb) as ergebnis'

export async function abbild(db) {
  const { rows } = await db.query(`select jsonb_build_object(
    'reise', (select to_jsonb(t) from public.trips t),
    'etappen', (select jsonb_agg(s order by id) from public.trip_stages s),
    'tage', (select jsonb_agg(d order by id) from public.trip_days d),
    'items', (select jsonb_agg(i order by id) from public.trip_items i)) as roh`)
  return rows[0].roh
}

export function pruefeDelta(vorher, nachher, paket, name) {
  const erwartet = structuredClone(vorher)
  assert.equal(paket.trip_id, vorher.reise.id)
  assert.equal(paket.revision, vorher.reise.revision)
  erwartet.reise.revision++
  erwartet.reise.last_mutation_id = paket.mutation_id
  erwartet.reise.updated_at = nachher.reise.updated_at
  assert.ok(paket.changes.length >= 2)
  for (const { id, von, nach } of paket.changes) {
    const punkt = erwartet.items.find(p => p.id === id)
    assert.equal(punkt.day_id, paket.day_id)
    assert.equal(punkt.position, von)
    assert.notEqual(von, nach)
    assert.equal(punkt.booking_status, 'unconfirmed')
    assert.notEqual(punkt.kind, 'flight')
    punkt.position = nach
    punkt.updated_at = nachher.items.find(p => p.id === id).updated_at
  }
  assert.deepEqual(nachher, erwartet)
  if (process.env.RP06_ABBILDER) {
    mkdirSync(process.env.RP06_ABBILDER, { recursive: true })
    writeFileSync(process.env.RP06_ABBILDER + '/' + name + '.json', JSON.stringify({ vorher, paket, nachher }, null, 2) + '\n')
  }
  console.log('PASS vollständiger Zeilenvergleich', name, paket.changes.length, 'Positionen')
}

// Auch fachlich unzulässige Testaufträge mit formal korrekter Kennung prüfen.
function binden(paket) {
  const delta = paket.changes.map(p => [p.id, p.von, p.nach].join(':')).join(',')
  const text = ['rp06-v1', paket.trip_id, paket.day_id, paket.revision, paket.seed,
    paket.undo ? 'undo' : 'move', paket.before_hash, paket.after_hash, delta].join('|')
  return { ...paket, mutation_id: createHash('sha256').update(text).digest('hex') }
}

function inverse(paket, undo) {
  return binden({ ...paket, revision: paket.revision + 1, undo,
    seed: undo ? paket.seed : randomUUID(), before_hash: paket.after_hash, after_hash: paket.before_hash,
    changes: paket.changes.map(p => ({ id: p.id, von: p.nach, nach: p.von })),
  })
}

export async function pruefeDirekt(db, original) {
  const stand = await abbild(db)
  const korrekt = inverse(original, true)
  const [a, b, c] = korrekt.changes
  const bewegung = inverse(original, false)
  const flug = stand.items[0]
  const anderer = stand.items.find(p => p.day_id !== original.day_id)
  const tauschen = (p, q) => [
    { id: p.id, von: p.position, nach: q.position },
    { id: q.id, von: q.position, nach: p.position },
  ]
  const zweiter = stand.items.filter(p => p.day_id === anderer.day_id)
  const negativ = [
    { ...korrekt, price: 1 }, { ...korrekt, revision: String(korrekt.revision) },
    { ...korrekt, mutation_id: '0'.repeat(64) }, { ...korrekt, day_id: null },
    { ...korrekt, changes: [{ ...a, metadata: {} }, b, c] },
    binden({ ...korrekt, seed: randomUUID() }),
    binden({ ...korrekt, changes: tauschen(stand.items[1], stand.items[2]) }),
    binden({ ...bewegung, revision: original.revision }),
    binden({ ...bewegung, day_id: anderer.day_id }),
    binden({ ...bewegung, changes: tauschen(flug, stand.items[1]) }),
    binden({ ...bewegung, changes: tauschen(stand.items[1], anderer) }),
    binden({ ...bewegung, changes: tauschen(zweiter[0], zweiter[1]), day_id: anderer.day_id }),
    ...[[], [a], [a, b, b], [b, a, c], [a, b, { ...c, nach: 499 }], [a, b, { ...c, nach: b.nach }],
      [a, b, { ...c, id: randomUUID() }], [a, b, { ...c, von: null }]].map(changes => binden({ ...bewegung, changes })),
  ]
  for (const paket of negativ) {
    await assert.rejects(db.query(aufruf, [paket]), e => ['22023', 'P0001'].includes(e.code))
    assert.deepEqual(await abbild(db), stand)
  }
  // Die SQL-Grenze muss auch ohne Anwendungsvorprüfung greifen. Nur in der
  // zurückgerollten synthetischen Transaktion wird ein bisheriger Platz fest.
  for (const merkmal of ["time_zone='Europe/Zurich'", "starts_on='2026-12-12'",
    "kind='stay', booking_status='booked', booking_source='user', booking_confirmed_at=now()",
    "metadata='{\"routeItinerary\":{\"v\":0}}'::jsonb", 'position=5']) {
    await db.query('begin')
    try {
      await db.query('update public.trip_items set ' + merkmal + ' where id=$1', [a.id])
      const probe = await abbild(db)
      const changes = bewegung.changes.map(p => p.id === a.id && merkmal === 'position=5'
        ? { ...p, von: 5 } : p.nach === a.von && merkmal === 'position=5' ? { ...p, nach: 5 } : p)
      const geaendert = binden({ ...bewegung, revision: probe.reise.revision, changes })
      await assert.rejects(db.query(aufruf, [geaendert]), { code: 'P0001', message: 'Gesperrter oder fremder Platz' })
    } finally { await db.query('rollback') }
    assert.deepEqual(await abbild(db), stand)
  }
  console.log('PASS Zeitzone, anderer Tag, Buchung, Metadaten, doppelte Position vor dem UPDATE gesperrt')
  assert.equal((await db.query(`select has_function_privilege('anon', 'public.reise_tagespositionen_v1(jsonb)', 'execute')
    or has_function_privilege('service_role', 'public.reise_tagespositionen_v1(jsonb)', 'execute') as offen`)).rows[0].offen, false)
  await db.query('set role anon')
  await assert.rejects(db.query(aufruf, [korrekt]), { code: '42501' })
  await db.query('set role authenticated')
  console.log('PASS', negativ.length, 'ungültige Aufträge, anon und service_role ohne Ausführungsrecht')
}

export async function pruefeKonkurrenz(db, owner, original) {
  const zweite = new pg.Client({ host: '/tmp/rp06', port: 5432, database: 'postgres', user: 'rp06_owner', ssl: false })
  await zweite.connect()
  try {
    await zweite.query('set role authenticated')
    await zweite.query("select set_config('request.jwt.claim.sub', $1, false)", [owner])
    await zweite.query("set statement_timeout = '10s'")
    const start = await abbild(db)
    const paket = inverse(original, false)
    const anders = binden({ ...paket, seed: randomUUID(), changes: original.changes.map(p => {
      const q = original.changes.find(w => w.von === p.nach)
      return { id: p.id, von: p.nach, nach: q.nach }
    }) })
    // Beide Vorschläge müssen gegen denselben Ausgangsstand gültig sein.
    await zweite.query('begin')
    await zweite.query(aufruf, [anders])
    await zweite.query('rollback')
    assert.deepEqual(await abbild(db), start)
    await db.query('begin')
    await db.query(aufruf, [paket])
    const wartend = zweite.query(aufruf, [anders]).then(() => 'erfolg', error => error.code)
    let blockiert = false
    for (let i = 0; i < 100 && !blockiert; i++) {
      blockiert = (await db.query('select pg_backend_pid() = any(pg_blocking_pids($1)) as wartet', [zweite.processID])).rows[0].wartet
      if (!blockiert) await warten(20)
    }
    await db.query('commit')
    assert.equal(await wartend, 'P0001')
    assert.ok(blockiert)
    const ende = await abbild(zweite)
    pruefeDelta(start, ende, paket, 'Konkurrenz')
    assert.equal((await zweite.query(aufruf, [paket])).rows[0].ergebnis.replay, true)
    assert.deepEqual(await abbild(db), ende)
    console.log('PASS zwei PostgreSQL-Sitzungen, nachgewiesene Sperre, genau ein Commit, konfliktfreies Replay')
    if (process.env.RP06_FRIST === '1') {
      // Die SQL-Uhr läuft unverändert. Die Servergrenze auch ohne Browser prüfen.
      const zurueck = inverse(paket, true)
      await zweite.query('begin')
      await zweite.query(aufruf, [zurueck])
      await zweite.query('rollback')
      await warten(121000)
      await assert.rejects(zweite.query(aufruf, [zurueck]), { code: 'P0001', message: 'Keine gültige Rücknahme' })
      assert.deepEqual(await abbild(db), ende)
      console.log('PASS dieselbe Inverse erst gültig und nach 121 Sekunden gesperrt')
    }
  } finally {
    await zweite.end()
  }
}
