import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { describe, test } from 'node:test'

import { z } from 'zod'

import '@/lib/validierung/zod-meldungen'

const EMOJI = '😀'
const MODUL = 'lib/validierung/zod-grundlage.ts'

/** Dateien ohne das Modul. Beide gehören zu Paketen mit eigenem, unverändertem Nachweis. */
const AUSNAHMEN = new Set([
  // Die Kennung stammt von Stripe und ist ASCII, dort zählen beide Versionen gleich.
  'lib/abo/abo-stand.ts',
  // Gesperrt und ohne Speicherweg. Vor einer Aktivierung muss die Datei das Modul laden.
  'lib/trips/abschnittsunterlagen.ts',
])

describe('Textlängen zählen in UTF-16-Einheiten wie unter Zod 3', () => {
  const faelle: [string, z.ZodType<unknown>, string, string, string][] = [
    ['max', z.string().max(4), EMOJI.repeat(2), `${EMOJI.repeat(2)}a`, 'String must contain at most 4 character(s)'],
    ['min', z.string().min(2), EMOJI, 'a', 'String must contain at least 2 character(s)'],
    ['length', z.string().length(4), EMOJI.repeat(2), EMOJI.repeat(4), 'String must contain exactly 4 character(s)'],
    ['nonempty', z.string().nonempty(), 'a', '', 'String must contain at least 1 character(s)'],
    ['trim vor max', z.string().trim().max(4), ` ${EMOJI.repeat(2)} `, EMOJI.repeat(3), 'String must contain at most 4 character(s)'],
    ['eigene Meldung', z.string().max(4, 'Zu lang.'), 'abcd', EMOJI.repeat(3), 'Zu lang.'],
  ]
  for (const [name, schema, gueltig, ungueltig, meldung] of faelle) {
    test(name, () => {
      assert.equal(schema.safeParse(gueltig).success, true)
      const ergebnis = schema.safeParse(ungueltig)
      assert.equal(ergebnis.success, false)
      assert.deepEqual(ergebnis.error?.issues.map((problem) => problem.message), [meldung])
    })
  }

  test('Listen und Metadaten bleiben unberührt', () => {
    assert.equal(z.array(z.string()).max(2).safeParse(['a', 'b', 'c']).success, false)
    assert.equal(z.string().max(4).maxLength, 4)
    assert.equal(z.string().min(2).minLength, 2)
  })
})

test('Objektschemata erzeugen keinen Code aus Zeichenketten, wie es die CSP verlangt', () => {
  const original = globalThis.Function
  let aufrufe = 0
  globalThis.Function = new Proxy(original, {
    construct(ziel, werte) { aufrufe += 1; return Reflect.construct(ziel, werte) },
    apply(ziel, selbst, werte) { aufrufe += 1; return Reflect.apply(ziel, selbst, werte) },
  })
  try {
    const schema = z.object({ name: z.string().max(4), tage: z.array(z.object({ nr: z.number() })) }).strict()
    assert.equal(schema.safeParse({ name: 'Rom', tage: [{ nr: 1 }] }).success, true)
    assert.equal(schema.safeParse({ name: 'Florenz', tage: [] }).success, false)
  } finally {
    globalThis.Function = original
  }
  assert.equal(aufrufe, 0)
})

test('jede Datei mit einer Textgrenze lädt die Grundlage', () => {
  const dateien = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', 'app', 'components', 'lib', 'scripts'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split('\n')
    .filter((datei) => /\.tsx?$/.test(datei) && !/\.test\.tsx?$/.test(datei) && existsSync(datei))

  const ziele = (datei: string): string[] => {
    const text = readFileSync(datei, 'utf8')
    return [...text.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'";]*?from\s+)?['"]([^'"]+)['"]/gm)].flatMap(([, ziel]) => {
      if (!ziel.startsWith('@/') && !ziel.startsWith('.')) return []
      const basis = ziel.startsWith('@/') ? ziel.slice(2) : normalize(join(dirname(datei), ziel))
      const treffer = [basis, `${basis}.ts`, `${basis}.tsx`, `${basis}/index.ts`].find((pfad) => /\.tsx?$/.test(pfad) && existsSync(pfad))
      return treffer ? [treffer] : []
    })
  }
  const laedt = (datei: string, gesehen: Set<string>): boolean => {
    if (datei === MODUL) return true
    if (gesehen.has(datei)) return false
    gesehen.add(datei)
    return ziele(datei).some((ziel) => laedt(ziel, gesehen))
  }

  const mitGrenze = dateien.filter((datei) => {
    const text = readFileSync(datei, 'utf8')
    return /from ['"]zod['"]/.test(text) && /z\s*\.string\(\)(?:\s*\.\w+\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*?\s*\.(?:min|max|length|nonempty)\(/.test(text)
  })
  assert.ok(mitGrenze.length > 40, `nur ${mitGrenze.length} Dateien gefunden`)
  assert.deepEqual(mitGrenze.filter((datei) => !AUSNAHMEN.has(datei) && !laedt(datei, new Set())), [])
})
