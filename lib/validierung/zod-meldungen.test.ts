import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { z } from 'zod'

import { standardmeldung } from '@/lib/validierung/zod-meldungen'

const erste = (schema: z.ZodType, wert: unknown) => {
  const geprueft = schema.safeParse(wert)
  assert.equal(geprueft.success, false)
  return geprueft.error!.issues[0]!.message
}

describe('Standardmeldungen bleiben im Wortlaut von Zod 3.25.76', () => {
  // Erwartungswerte aus einem Lauf gegen Zod 3.25.76, nicht aus der Abbildung abgeleitet.
  const faelle: readonly [string, z.ZodType, unknown, string][] = [
    ['fehlend', z.string(), undefined, 'Required'],
    ['null', z.string(), null, 'Expected string, received null'],
    ['Liste statt Objekt', z.object({}), [], 'Expected object, received array'],
    ['NaN', z.number(), Number.NaN, 'Expected number, received nan'],
    ['Kommazahl', z.number().int(), 1.5, 'Expected integer, received float'],
    ['Tupel', z.tuple([z.string()]), 'x', 'Expected array, received string'],
    ['Auswahl falsch', z.enum(['a', 'b']), 'c', "Invalid enum value. Expected 'a' | 'b', received 'c'"],
    ['Auswahl fehlt', z.enum(['a', 'b']), undefined, 'Required'],
    ['Auswahl falscher Typ', z.enum(['a', 'b']), 1, "Expected 'a' | 'b', received number"],
    ['Festwert', z.literal('a'), 'b', 'Invalid literal value, expected "a"'],
    ['Muster', z.string().regex(/^a$/), 'b', 'Invalid'],
    ['Kennung', z.string().guid(), 'b', 'Invalid uuid'],
    ['Zeitpunkt', z.string().datetime(), 'b', 'Invalid datetime'],
    ['Anfang', z.string().startsWith('https://'), 'b', 'Invalid input: must start with "https://"'],
    ['Text kurz', z.string().min(2), 'b', 'String must contain at least 2 character(s)'],
    ['Text lang', z.string().max(1), 'bb', 'String must contain at most 1 character(s)'],
    ['Text genau', z.string().length(2), 'b', 'String must contain exactly 2 character(s)'],
    ['Liste kurz', z.array(z.string()).min(1), [], 'Array must contain at least 1 element(s)'],
    ['Liste lang', z.array(z.string()).max(1), ['a', 'b'], 'Array must contain at most 1 element(s)'],
    ['Zahl klein', z.number().min(1), 0, 'Number must be greater than or equal to 1'],
    ['Zahl positiv', z.number().positive(), 0, 'Number must be greater than 0'],
    ['Zahl gross', z.number().max(1), 2, 'Number must be less than or equal to 1'],
    ['Zahl unter', z.number().lt(1), 1, 'Number must be less than 1'],
    ['Fremdfelder', z.object({}).strict(), { a: 1, b: 2 }, "Unrecognized key(s) in object: 'a', 'b'"],
    ['Vereinigung', z.union([z.object({ a: z.string() }), z.object({ b: z.string() })]), {}, 'Invalid input'],
    ['Unterscheider', z.discriminatedUnion('art', [z.object({ art: z.literal('a') }), z.object({ art: z.literal('b') })]),
      { art: 'c' }, "Invalid discriminator value. Expected 'a' | 'b'"],
  ]
  for (const [name, schema, wert, meldung] of faelle) test(name, () => assert.equal(erste(schema, wert), meldung))

  test('eigene Meldungen gehen vor', () => {
    assert.equal(erste(z.string().min(2, 'Zu kurz.'), 'b'), 'Zu kurz.')
  })

  test('eine weitere Zod-Instanz überschreibt den Wortlaut nicht', () => {
    const vorher = z.config()
    assert.equal(vorher.customError, standardmeldung)
    z.config({ localeError: () => 'fremde Sprache' })
    try {
      assert.equal(erste(z.string(), undefined), 'Required')
    } finally {
      z.config(z.core.locales.en())
    }
  })
})
