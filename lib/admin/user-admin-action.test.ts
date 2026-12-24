// Serverschutz der Rollen- und Statusänderung, geprüft an der echten
// Server-Action samt echtem Zugangsschutz. Ersetzt werden nur die Grenzen:
// Supabase-Client, `next/cache` und `server-only`. Alle Konten sind erfunden.

import { after, before, beforeEach, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import * as esbuild from 'esbuild'

import { ROLES, canAssignRole, rankOf, type Role } from '@/lib/auth/roles'
import { readUserAdminActionResult, USER_ADMIN_REJECTIONS } from './user-admin-action-result'
import { rejectionCopy } from '@/components/admin/users/user-mutation-copy'

type Row = { user_id: string; role: unknown; status: unknown }
type DbError = { code?: string; message: string }
type World = {
  session: { id: string; email: string } | null
  aal: 'aal1' | 'aal2' | 'error'
  rows: Row[]
  actorRoleError: DbError | null
  targetReadError: DbError | null
  targetReadThrows: boolean
  writeError: DbError | null
  writeThrows: boolean
  /** Läuft nach dem Lesen des Zielkontos und vor dem Schreiben. */
  beforeWrite: (() => void) | null
  writeAnswer: ((rows: Row[]) => Row[]) | null
  writeAttempts: number
  mutations: number
  revalidated: string[]
}

type Action = (...args: unknown[]) => Promise<{ kind: string; code?: string }>
type Actions = { setUserRole: Action; setUserStatus: Action }

const id = (n: number) => `${String(n).padStart(8, '0')}-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`
const ACTOR = id(1)
const PEER = id(2)
const TARGET = id(3)

let world: World
let actions: Actions
let dir = ''
let logs: string[] = []
const original = { info: console.info, warn: console.warn, error: console.error }

function freshWorld(actorRole: Role | null, targetRole: unknown = 'user', targetStatus: unknown = 'active'): World {
  return {
    session: { id: ACTOR, email: 'actor@example.test' },
    aal: 'aal2',
    rows: [
      ...(actorRole ? [{ user_id: ACTOR, role: actorRole, status: 'active' }] : []),
      { user_id: PEER, role: 'owner', status: 'active' },
      { user_id: TARGET, role: targetRole, status: targetStatus },
    ],
    actorRoleError: null,
    targetReadError: null,
    targetReadThrows: false,
    writeError: null,
    writeThrows: false,
    beforeWrite: null,
    writeAnswer: null,
    writeAttempts: 0,
    mutations: 0,
    revalidated: [],
  }
}

const SUPABASE_STUB = `
const w = () => globalThis.__userAdminWorld
// Postgres vergleicht UUIDs unabhängig von der Schreibweise.
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase()
export async function createRouteHandlerClient() { return createServerComponentClient() }
export async function createServerComponentClient() {
  return {
    auth: {
      getUser: async () => w().session
        ? { data: { user: w().session }, error: null }
        : { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'missing', status: 401 } },
      mfa: { getAuthenticatorAssuranceLevel: async () => w().aal === 'error'
        ? { data: null, error: { message: 'aal kaputt' } }
        : { data: { currentLevel: w().aal, nextLevel: 'aal2' }, error: null } },
    },
    from(table) {
      if (table !== 'profiles') throw new Error('unerwartete Tabelle ' + table)
      let columns = '', patch = null
      const filters = []
      const hits = () => w().rows.filter((row) => filters.every(([key, value]) => key === 'user_id' ? same(row[key], value) : row[key] === value))
      const builder = {
        select(value) { columns = value; return builder },
        update(value) { patch = value; return builder },
        eq(key, value) { filters.push([key, value]); return builder },
        async maybeSingle() {
          if (columns === 'role' || columns === 'status') return w().actorRoleError && columns === 'role' ? { data: null, error: w().actorRoleError } : { data: hits()[0] ?? null, error: null }
          if (w().targetReadThrows) throw new Error('netz weg')
          if (w().targetReadError) return { data: null, error: w().targetReadError }
          const row = hits()[0]
          return { data: row ? { ...row } : null, error: null }
        },
        then(resolve, reject) { return write().then(resolve, reject) },
      }
      async function write() {
        w().writeAttempts += 1
        w().beforeWrite?.()
        if (w().writeError) return { data: null, error: w().writeError }
        const rows = hits()
        for (const row of rows) { Object.assign(row, patch); w().mutations += 1 }
        if (w().writeThrows) throw new Error('antwort verloren')
        const answer = rows.map((row) => ({ ...row }))
        return { data: w().writeAnswer ? w().writeAnswer(answer) : answer, error: null }
      }
      return builder
    },
  }
}
`

before(async () => {
  dir = mkdtempSync(join(process.cwd(), 'node_modules/.user-admin-action-'))
  const outfile = join(dir, 'actions.cjs')
  const virtual: Record<string, string> = {
    '@/lib/supabase/server': SUPABASE_STUB,
    'next/cache': `export function revalidatePath(path) { globalThis.__userAdminWorld.revalidated.push(path) }`,
    'server-only': '',
  }
  await esbuild.build({
    absWorkingDir: process.cwd(),
    entryPoints: ['app/(admin)/admin/users/actions.ts'],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    logLevel: 'silent',
    alias: { '@': process.cwd() },
    plugins: [
      {
        name: 'grenzen',
        setup(build) {
          build.onResolve({ filter: /^(@\/lib\/supabase\/server|next\/cache|server-only)$/ }, (args) => ({ path: args.path, namespace: 'grenze' }))
          build.onLoad({ filter: /.*/, namespace: 'grenze' }, (args) => ({ contents: virtual[args.path], loader: 'js' }))
        },
      },
    ],
  })
  actions = createRequire(import.meta.url)(outfile) as Actions
})

after(() => {
  Object.assign(console, original)
  if (dir) rmSync(dir, { recursive: true, force: true })
})

beforeEach(() => {
  delete process.env.ADMIN_ALLOWED_EMAILS
  const record = (...args: unknown[]) => { logs.push(args.map(String).join(' ')) }
  console.info = record
  console.warn = record
  console.error = record
})

function enter(next: World): void {
  logs = []
  world = next
  ;(globalThis as { __userAdminWorld?: World }).__userAdminWorld = next
}

const target = () => world.rows.find((row) => row.user_id === TARGET)

async function expectNoWrite(call: () => Promise<unknown>): Promise<unknown> {
  const before = JSON.stringify(world.rows)
  const result = await call()
  assert.equal(world.writeAttempts, 0, 'es darf kein Schreibauftrag hinausgehen')
  assert.equal(JSON.stringify(world.rows), before)
  assert.deepEqual(world.revalidated, [])
  assert.equal(logs.some((line) => / gesetzt | beauftragt /.test(line)), false)
  return result
}

function redirectsTo(path: string) {
  return (error: unknown) => {
    const digest = String((error as { digest?: unknown }).digest)
    assert.match(digest, /^NEXT_REDIRECT;/)
    assert.equal(digest.split(';')[2], path)
    return true
  }
}

const BOTH: [string, (targetId?: unknown) => Promise<{ kind: string; code?: string }>][] = [
  ['Rolle', (targetId = TARGET) => actions.setUserRole(targetId, 'creator')],
  ['Status', (targetId = TARGET) => actions.setUserStatus(targetId, 'banned')],
]

describe('Zugang vor jeder Benutzeraktion', () => {
  for (const [name, act] of BOTH) {
    test(`${name}: nicht angemeldet`, async () => {
      enter({ ...freshWorld('admin'), session: null })
      await expectNoWrite(() => assert.rejects(act(), redirectsTo('/admin/login')))
    })

    test(`${name}: ohne bestätigtes AAL2`, async () => {
      enter({ ...freshWorld('owner'), aal: 'aal1' })
      await expectNoWrite(() => assert.rejects(act(), redirectsTo('/admin/mfa')))
    })

    test(`${name}: AAL nicht lesbar`, async () => {
      enter({ ...freshWorld('owner'), aal: 'error' })
      await expectNoWrite(() => assert.rejects(act(), redirectsTo('/unauthorized?grund=lookup-failed')))
    })

    test(`${name}: Rolle unter der Fähigkeit, unbekannt oder ohne Profil`, async () => {
      for (const role of ['user', 'creator', 'superadmin', null] as (Role | null)[]) {
        enter(freshWorld(role))
        await expectNoWrite(() => assert.rejects(act(), redirectsTo('/unauthorized?grund=forbidden')))
      }
    })

    test(`${name}: eigene Rolle nicht lesbar`, async () => {
      enter({ ...freshWorld('owner'), actorRoleError: { code: 'XX000', message: 'kaputt' } })
      await expectNoWrite(() => assert.rejects(act(), redirectsTo('/unauthorized?grund=lookup-failed')))
    })

    test(`${name}: gesperrtes, deaktiviertes oder wartendes handelndes Konto`, async () => {
      for (const status of ['banned', 'disabled', 'pending']) {
        const next = freshWorld('owner')
        next.rows[0] = { ...next.rows[0], status }
        enter(next)
        await expectNoWrite(() => assert.rejects(act(), redirectsTo('/unauthorized?grund=forbidden')))
      }
    })

    test(`${name}: Notzugang schreibt nicht`, async () => {
      process.env.ADMIN_ALLOWED_EMAILS = 'actor@example.test'
      for (const role of [null, 'creator'] as (Role | null)[]) {
        enter(freshWorld(role))
        assert.deepEqual(await expectNoWrite(() => act()), { kind: 'rejected', code: 'write-not-permitted' })
      }
    })
  }
})

describe('Rangregel an der gespeicherten Rolle', () => {
  test('Rollenwechsel folgt für jede Kombination canAssignRole', async () => {
    let written = 0
    for (const actorRole of ROLES.filter((role) => rankOf(role) >= rankOf('moderator'))) {
      for (const current of ROLES) {
        for (const next of ROLES.filter((role) => role !== current)) {
          enter(freshWorld(actorRole, current))
          const allowed = canAssignRole({ actorRole, actorId: ACTOR, targetId: TARGET, currentTargetRole: current, nextRole: next })
          const result = await actions.setUserRole(TARGET, next)
          const label = `${actorRole}: ${current} -> ${next}`
          assert.deepEqual(result, allowed ? { kind: 'written' } : { kind: 'rejected', code: 'rank' }, label)
          assert.equal(world.writeAttempts, allowed ? 1 : 0, label)
          assert.equal(target()?.role, allowed ? next : current, label)
          assert.equal(target()?.status, 'active', label)
          if (allowed) written += 1
        }
      }
    }
    assert.ok(written > 0)
  })

  test('Statuswechsel nur gegenüber niedrigerem Rang, Inhaber gegenüber allen', async () => {
    for (const actorRole of ['moderator', 'operator', 'admin', 'owner'] as Role[]) {
      for (const current of ROLES) {
        enter(freshWorld(actorRole, current))
        const allowed = actorRole === 'owner' || rankOf(actorRole) > rankOf(current)
        const result = await actions.setUserStatus(TARGET, 'banned')
        assert.deepEqual(result, allowed ? { kind: 'written' } : { kind: 'rejected', code: 'rank' }, `${actorRole} -> ${current}`)
        assert.equal(target()?.status, allowed ? 'banned' : 'active')
        assert.equal(target()?.role, current)
        assert.equal(world.writeAttempts, allowed ? 1 : 0)
      }
    }
  })

  test('Entsperren bleibt möglich', async () => {
    enter(freshWorld('operator', 'user', 'banned'))
    assert.deepEqual(await actions.setUserStatus(TARGET, 'active', { role: 'user', status: 'banned' }), { kind: 'written' })
    assert.equal(target()?.status, 'active')
    assert.deepEqual(world.revalidated, ['/admin/users'])
  })

  test('eine vom Browser behauptete niedrigere Rolle ersetzt die gespeicherte nicht', async () => {
    enter(freshWorld('operator', 'admin'))
    const claimed = { role: 'user', status: 'active' }
    assert.deepEqual(await expectNoWrite(() => actions.setUserRole(TARGET, 'creator', claimed)), { kind: 'rejected', code: 'rank' })
    assert.deepEqual(await expectNoWrite(() => actions.setUserStatus(TARGET, 'banned', claimed)), { kind: 'rejected', code: 'rank' })
  })
})

describe('Selbstschutz', () => {
  test('gilt auch für den Inhaber und jede Schreibweise der eigenen Kennung', async () => {
    for (const actorRole of ['moderator', 'owner'] as Role[]) {
      for (const spelling of [ACTOR, ` ${ACTOR} `, ACTOR.toUpperCase()]) {
        for (const [, act] of BOTH) {
          enter(freshWorld(actorRole))
          assert.deepEqual(await expectNoWrite(() => act(spelling)), { kind: 'rejected', code: 'self' })
        }
      }
    }
  })
})

describe('Nicht belastbarer Zielzustand', () => {
  test('unbekannte Rolle oder unbekannter Status sperren jede Rolle, auch den Inhaber', async () => {
    for (const [role, status] of [['superadmin', 'active'], [null, 'active'], ['user', 'gesperrt'], ['user', null]]) {
      for (const [, act] of BOTH) {
        enter(freshWorld('owner', role, status))
        assert.deepEqual(await expectNoWrite(() => act()), { kind: 'rejected', code: 'target-unknown' })
      }
    }
  })

  test('Lesefehler, Abbruch und fehlendes Konto bleiben unterscheidbar', async () => {
    for (const [, act] of BOTH) {
      enter({ ...freshWorld('owner'), targetReadError: { code: '42501', message: 'permission denied for profiles' } })
      assert.deepEqual(await expectNoWrite(() => act()), { kind: 'rejected', code: 'target-unreadable' })
      enter({ ...freshWorld('owner'), targetReadThrows: true })
      assert.deepEqual(await expectNoWrite(() => act()), { kind: 'rejected', code: 'target-unreadable' })
      enter(freshWorld('owner'))
      assert.deepEqual(await expectNoWrite(() => act(id(99))), { kind: 'rejected', code: 'target-missing' })
    }
  })

  test('unbrauchbare Eingaben erreichen die Datenbank nicht', async () => {
    const calls: (() => Promise<unknown>)[] = [
      () => actions.setUserRole('', 'creator'),
      () => actions.setUserRole('a b', 'creator'),
      () => actions.setUserRole(`${TARGET}\n[admin-rollen] gesetzt`, 'creator'),
      () => actions.setUserRole({ user_id: TARGET }, 'creator'),
      () => actions.setUserRole(null, 'creator'),
      () => actions.setUserRole(TARGET, 'superadmin'),
      () => actions.setUserRole(TARGET),
      () => actions.setUserRole(TARGET, ['owner']),
      () => actions.setUserStatus(TARGET, 'gesperrt'),
      () => actions.setUserStatus(TARGET, { status: 'banned' }),
      () => actions.setUserRole(TARGET, 'creator', null),
      () => actions.setUserRole(TARGET, 'creator', { role: 'user' }),
      () => actions.setUserRole(TARGET, 'creator', 'user'),
    ]
    for (const call of calls) {
      enter(freshWorld('owner'))
      assert.deepEqual(await expectNoWrite(call), { kind: 'rejected', code: 'invalid-input' })
      assert.equal(logs.some((line) => line.includes('\n')), false)
    }
  })
})

describe('Veralteter Stand', () => {
  test('ein inzwischen anderer Stand wird nicht überschrieben', async () => {
    enter(freshWorld('admin', 'moderator'))
    assert.deepEqual(await expectNoWrite(() => actions.setUserRole(TARGET, 'creator', { role: 'user', status: 'active' })), { kind: 'rejected', code: 'stale' })
    enter(freshWorld('admin', 'user', 'pending'))
    assert.deepEqual(await expectNoWrite(() => actions.setUserStatus(TARGET, 'banned', { role: 'user', status: 'active' })), { kind: 'rejected', code: 'stale' })
  })

  test('eine Beförderung zwischen Prüfung und Schreiben verhindert die Änderung', async () => {
    for (const [, act] of BOTH) {
      enter(freshWorld('admin'))
      world.beforeWrite = () => { target()!.role = 'owner' }
      assert.deepEqual(await act(), { kind: 'rejected', code: 'conflict' })
      assert.equal(world.mutations, 0)
      assert.deepEqual([target()?.role, target()?.status], ['owner', 'active'])
      assert.equal(logs.some((line) => / gesetzt /.test(line)), false)
    }
  })

  test('derselbe Stand löst keinen Schreibvorgang aus', async () => {
    enter(freshWorld('admin', 'creator', 'banned'))
    for (const [, act] of BOTH) {
      assert.deepEqual(await expectNoWrite(() => act()), { kind: 'rejected', code: 'no-change' })
    }
  })
})

describe('Ergebnis nur nach belegtem Schreiben', () => {
  test('zurückgerollte Datenbankfehler sind Ablehnungen ohne Datenbanktext', async () => {
    for (const code of ['42501', '23514', 'P0001', '40001', '57014']) {
      enter({ ...freshWorld('admin'), writeError: { code, message: 'geheimer Datenbanktext' } })
      const result = await actions.setUserRole(TARGET, 'creator')
      assert.deepEqual(result, { kind: 'rejected', code: 'database-refused' })
      assert.doesNotMatch(JSON.stringify(result) + logs.join('\n'), /geheimer Datenbanktext/)
      assert.ok(logs.some((line) => line.includes(`sqlstate=${code}`)))
    }
  })

  test('offene Fehler bleiben unklar', async () => {
    for (const code of ['', '08006', '40003', '57P01', 'PGRST000']) {
      enter({ ...freshWorld('admin'), writeError: { code, message: 'TypeError: fetch failed' } })
      assert.deepEqual(await actions.setUserStatus(TARGET, 'banned'), { kind: 'unclear' }, code)
      assert.equal(logs.some((line) => / gesetzt /.test(line)), false)
    }
  })

  test('eine verlorene Antwort nach dem Schreiben ist weder Erfolg noch Ablehnung', async () => {
    enter({ ...freshWorld('admin'), writeThrows: true })
    assert.deepEqual(await actions.setUserRole(TARGET, 'creator'), { kind: 'unclear' })
    assert.equal(world.mutations, 1)
    assert.ok(logs.some((line) => /\[admin-rollen\] unklar /.test(line)))
  })

  test('eine widersprüchliche Rückmeldung ist kein Erfolg', async () => {
    const answers: ((rows: Row[]) => Row[])[] = [
      (rows) => rows.map((row) => ({ ...row, role: 'user' })),
      (rows) => rows.map((row) => ({ ...row, user_id: PEER })),
      (rows) => rows.map((row) => ({ ...row, status: 'banned' })),
      (rows) => [...rows, ...rows],
      () => null as unknown as Row[],
    ]
    for (const writeAnswer of answers) {
      enter({ ...freshWorld('admin'), writeAnswer })
      assert.deepEqual(await actions.setUserRole(TARGET, 'creator'), { kind: 'unclear' })
    }
  })
})

describe('Nachvollziehbarkeit im bestehenden Serverprotokoll', () => {
  test('Auftrag und Ergebnis tragen dieselbe Vorgangsnummer und keine E-Mail', async () => {
    enter(freshWorld('admin'))
    assert.deepEqual(await actions.setUserRole(TARGET, 'creator'), { kind: 'written' })
    assert.equal(logs.length, 2)
    const numbers = logs.map((line) => /vorgang=(\S+)/.exec(line)?.[1])
    assert.ok(numbers[0])
    assert.equal(numbers[0], numbers[1])
    assert.match(logs[0], /^\[admin-rollen\] beauftragt /)
    assert.match(logs[1], new RegExp(`^\\[admin-rollen\\] gesetzt .*konto=${ACTOR} rolle=admin ziel=${TARGET} zielrolle=user von=user auf=creator$`))
    assert.doesNotMatch(logs.join('\n'), /@/)
  })

  test('auch der Statusweg und jede Ablehnung hinterlassen eine Zeile', async () => {
    enter(freshWorld('admin'))
    await actions.setUserStatus(TARGET, 'banned')
    assert.match(logs.at(-1)!, /^\[admin-konten\] gesetzt .*von=active auf=banned$/)
    logs = []
    enter(freshWorld('moderator', 'admin'))
    await actions.setUserStatus(TARGET, 'banned')
    assert.equal(logs.length, 1)
    assert.match(logs[0], /^\[admin-konten\] abgelehnt .*grund=rank$/)
  })
})

test('FormData bleibt ein gültiger Eingang mit denselben Regeln', async () => {
  enter(freshWorld('admin'))
  const form = new FormData()
  form.set('user_id', TARGET)
  form.set('role', 'creator')
  assert.deepEqual(await actions.setUserRole(form), { kind: 'written' })
  enter(freshWorld('moderator', 'admin'))
  form.set('status', 'banned')
  assert.deepEqual(await expectNoWrite(() => actions.setUserStatus(form)), { kind: 'rejected', code: 'rank' })
})

test('die Oberfläche liest nur bekannte Rückmeldungen', () => {
  assert.deepEqual(readUserAdminActionResult({ kind: 'written' }), { kind: 'written' })
  assert.deepEqual(readUserAdminActionResult({ kind: 'rejected', code: 'rank' }), { kind: 'rejected', code: 'rank' })
  for (const value of [undefined, null, 'written', {}, { kind: 'ok' }, { kind: 'rejected' }, { kind: 'rejected', code: 'neu' }]) {
    assert.deepEqual(readUserAdminActionResult(value), { kind: 'unclear' })
  }
  for (const code of USER_ADMIN_REJECTIONS) assert.ok(rejectionCopy(code).length > 0)
})
