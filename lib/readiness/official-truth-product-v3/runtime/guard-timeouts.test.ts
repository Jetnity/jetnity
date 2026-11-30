import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import type { DevGuardRequest } from './guard-contract'

const target = 'https://yfvbxvijcorffwxbxahl.supabase.co'
const operation = { schema: 1 as const, operationId: 'op3_' + 'a'.repeat(32), selection: 'b'.repeat(64) }
const cases: [DevGuardRequest, number, number, string][] = [
  [{ schema: 1, intent: 'review' }, 25000, 30000, 'review'],
  [{ ...operation, intent: 'mutate', action: 'resume' }, 25000, 30000, 'resume'],
  [{ ...operation, intent: 'mutate', action: 'retire_unknown' }, 10000, 15000, 'retire'],
  [{ ...operation, intent: 'confirm', action: 'resume' }, 10000, 15000, 'confirm'],
  [{ ...operation, intent: 'confirm', action: 'retire_unknown' }, 10000, 15000, 'confirm'],
]

test('real server lifetime extends only Dev review/resume and retains the target gate', async t => {
  let actualTarget = target
  const durations: number[] = [], calls: string[] = []
  const timer = globalThis.setTimeout
  t.mock.method(globalThis, 'setTimeout', ((...args: Parameters<typeof setTimeout>) => {
    durations.push(Number(args[1])); return timer(...args)
  }) as typeof setTimeout)
  t.mock.module(new URL('../method/human-release.ts', import.meta.url), {
    namedExports: { getHumanRelease: () => ({ targetUrl: actualTarget }) },
  })
  t.mock.module(new URL('../../../supabase/server.ts', import.meta.url), { namedExports: {
    getServerSupabaseUrl: () => actualTarget,
    async createServerComponentClient() { return { rpc(name: string) {
      calls.push(name)
      return { async abortSignal(signal: AbortSignal) {
        assert.equal(signal.aborted, false)
        return { data: null, error: null, status: 200 }
      } }
    } } },
  } })
  const { runDevGuardRequest } = await import('./guard-server')
  for (const [request, serverMs, , rpc] of cases) {
    durations.length = 0; calls.length = 0
    await runDevGuardRequest(request, new AbortController().signal)
    assert.deepEqual(durations, [serverMs])
    assert.deepEqual(calls, ['official_v3_guard_' + rpc + '_v1'])
  }
  actualTarget = 'https://unapproved.invalid'
  durations.length = 0; calls.length = 0
  await runDevGuardRequest(cases[0]![0], new AbortController().signal)
  assert.deepEqual(durations, []); assert.deepEqual(calls, [])
})

test('actual browser dispatch retains 15s for confirm/retirement, 30s only for review/resume', async () => {
  const file = 'app/(admin)/admin/official-truth/guard/DevGuardPanel.tsx'
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const nodes: ts.FunctionDeclaration[] = []
  function visit(node: ts.Node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === 'dispatch') nodes.push(node)
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(nodes.length, 1)
  const executable = ts.transpileModule(nodes[0]!.getText(source), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
  for (const [request, , browserMs] of cases) {
    const durations: number[] = [], cleared: number[] = [], messages: string[] = []
    const locked = { current: false }, controller = { current: null as AbortController | null }
    const context = vm.createContext({ AbortController, locked, controller, mounted: { current: true },
      setBusy() {}, setMessage: (text: string) => messages.push(text),
      setTimeout: (_fn: () => void, ms: number) => { durations.push(ms); return 1 },
      clearTimeout: (id: number) => cleared.push(id),
      // A failed response must retain the journal; this fixture never performs network IO.
      lade: async () => ({ fehler: true }),
    })
    vm.runInContext(executable, context)
    await context.dispatch(request)
    assert.deepEqual(durations, [browserMs]); assert.deepEqual(cleared, [1])
    assert.equal(locked.current, false); assert.equal(controller.current, null)
    assert.equal(messages.length, 1)
    if (request.intent !== 'review') assert.match(messages[0]!, /Bestätige denselben vorgemerkten Vorgang/)
  }
})
