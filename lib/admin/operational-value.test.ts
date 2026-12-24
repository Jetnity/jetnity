import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import * as esbuild from 'esbuild'

import { OPERATIONAL_STATE_LABEL, OPERATIONAL_STATE_MEANING, OPERATIONAL_STATES, withoutValue } from './operational-value'

type Answer = { data: unknown; error: { message: string; code?: string } | null; status?: number }
type Views = Record<'stats' | 'health' | 'series', () => Promise<string>> & { unbound: (enabled: boolean) => string }

let dir = ''
let views: Views
const calls: string[] = []

function answer(next: Partial<Record<string, Answer>>): void {
  calls.length = 0
  ;(globalThis as { __overviewRpc?: unknown }).__overviewRpc = async (name: string) => {
    calls.push(name)
    const value = next[name]
    if (!value) throw new Error(`unerwartete Abfrage ${name}`)
    return value
  }
}

before(async () => {
  dir = mkdtempSync(join(process.cwd(), 'node_modules/.admin-overview-'))
  const outfile = join(dir, 'views.cjs')
  await esbuild.build({
    absWorkingDir: process.cwd(),
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `
        import { renderToStaticMarkup } from 'react-dom/server'
        import Stats from '@/components/admin/home/AdminStatsStrip'
        import Health from '@/components/admin/home/AdminHealthCards'
        import Series from '@/components/admin/home/AdminTimeSeries'
        import Unbound from '@/components/admin/home/AdminUnboundSources'
        export const stats = async () => renderToStaticMarkup(await Stats())
        export const health = async () => renderToStaticMarkup(await Health())
        export const series = async () => renderToStaticMarkup(await Series())
        export const unbound = (enabled) => renderToStaticMarkup(<Unbound accountCountsEnabled={enabled} />)
      `,
    },
    outfile,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    packages: 'external',
    logLevel: 'silent',
    alias: { '@': process.cwd() },
    plugins: [
      {
        name: 'grenzen',
        setup(build) {
          build.onResolve({ filter: /^@\/lib\/supabase\/server$/ }, () => ({ path: 'supabase', namespace: 'grenze' }))
          build.onLoad({ filter: /.*/, namespace: 'grenze' }, () => ({
            contents: 'export async function createServerComponentClient() { return { rpc: (name, args) => globalThis.__overviewRpc(name, args) } }',
            loader: 'js',
          }))
        },
      },
    ],
  })
  views = createRequire(import.meta.url)(outfile) as Views
})

after(() => {
  if (dir) rmSync(dir, { recursive: true, force: true })
})

const states = (html: string) => [...html.matchAll(/data-operational-state="([^"]+)"/g)].map((match) => match[1])
const metrics = (row: Record<string, unknown>): Record<string, Answer> => ({ admin_reisen_kennzahlen: { data: [row], error: null } })
const days = (values: unknown[]): Record<string, Answer> => ({
  admin_reisen_zeitreihe: {
    data: values.map((anzahl, index) => ({ tag: `2026-10-${String(index + 1).padStart(2, '0')}`, anzahl })),
    error: null,
  },
})

describe('Stand eines Betriebswerts', () => {
  test('fünf unterscheidbare Stände, jeder mit eigener Erklärung', () => {
    assert.equal(new Set(OPERATIONAL_STATES.map((state) => OPERATIONAL_STATE_LABEL[state])).size, 5)
    assert.equal(new Set(OPERATIONAL_STATES.map((state) => OPERATIONAL_STATE_MEANING[state])).size, 5)
    assert.equal(withoutValue('x', 'not-checked', 'y').value, '–')
  })

  test('eine gemessene Null bleibt eine Null, ein fehlendes Feld wird keine', async () => {
    answer(metrics({ reisen_gesamt: 4, reisen_30d: 0, konten_mit_reise_30d: 0 }))
    const zero = await views.stats()
    assert.deepEqual(states(zero), ['measured', 'measured'])
    assert.equal((zero.match(/>0<\/span>/g) ?? []).length, 2)

    for (const row of [
      { reisen_gesamt: 4, reisen_30d: null, konten_mit_reise_30d: 1 },
      { reisen_gesamt: 4, konten_mit_reise_30d: 1 },
      { reisen_gesamt: 4, reisen_30d: -1, konten_mit_reise_30d: 0 },
    ]) {
      answer(metrics(row))
      const html = await views.stats()
      assert.deepEqual(states(html), ['unavailable', 'unavailable'])
      assert.doesNotMatch(html, />0<\/span>/)
      assert.match(html, /unvollständig oder ungültig/)
    }
  })

  test('Fehler und fehlende Auskunft sind beide ohne Zahl und nennen verschiedene Gründe', async () => {
    answer({ admin_reisen_kennzahlen: { data: null, error: { message: 'kaputt', code: 'XX000' }, status: 500 } })
    const failed = await views.stats()
    answer({ admin_reisen_kennzahlen: { data: [], error: null } })
    const denied = await views.stats()
    for (const html of [failed, denied]) assert.deepEqual(states(html), ['unavailable', 'unavailable'])
    assert.match(failed, /role="alert"/)
    assert.doesNotMatch(denied, /role="alert"/)
    assert.match(denied, /Keine Auskunft für diese Sitzung/)
  })

  test('der RLS-Katalog meldet ohne lesbare Zeilen keinen guten Zustand', async () => {
    answer({ admin_security_overview: { data: [{ rls_enabled: true, policy_count: 2 }, { rls_enabled: false, policy_count: 0 }], error: null } })
    const read = await views.health()
    assert.deepEqual(states(read), ['measured', 'measured'])
    assert.match(read, /1\/2/)
    assert.match(read, /1 Tabellen ohne RLS/)
    for (const value of [
      { data: [], error: null },
      { data: null, error: { message: 'kaputt' } },
      { data: [{ rls_enabled: true, policy_count: null }], error: null },
      { data: [{ rls_enabled: null, policy_count: 1 }], error: null },
    ]) {
      answer({ admin_security_overview: value })
      const html = await views.health()
      assert.deepEqual(states(html), ['unavailable', 'unavailable'])
      assert.doesNotMatch(html, /Im gelesenen Katalog aktiv/)
    }
  })

  test('ein Tag ohne lesbare Anzahl macht die Tagesreihe ungültig', async () => {
    answer(days(Array.from({ length: 14 }, () => 0)))
    assert.match(await views.series(), /Keine neuen Reisen im dargestellten Zeitraum/)
    answer(days(Array.from({ length: 14 }, (_, index) => (index === 5 ? null : 1))))
    const broken = await views.series()
    assert.match(broken, /unvollständig oder ungültig/)
    assert.doesNotMatch(broken, /<figure/)
  })

  test('Bereiche ohne Quelle stehen da, ohne etwas abzufragen', () => {
    answer({})
    const off = views.unbound(false)
    assert.deepEqual(states(off), ['not-enabled', 'not-enabled', 'not-checked'])
    assert.deepEqual(states(views.unbound(true)), ['not-enabled', 'not-checked'])
    assert.doesNotMatch(off, /CHF|>0</)
    assert.deepEqual(calls, [])
  })
})
