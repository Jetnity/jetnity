/**
 * Standardmeldungen der Eingabeprüfung – ein Vertrag, unabhängig von der Zod-Version.
 *
 * Viele Schemata tragen eigene deutsche Meldungen; die gehen immer vor. Wo keine
 * steht, liefert Zod einen Standardtext, und der erreicht über `issues[0].message`
 * API-Antworten und Formularhinweise. Zod 4 formuliert diese Texte neu und nennt
 * dabei mehr über das Schema. Diese Abbildung hält den bisherigen Wortlaut.
 *
 * Gesetzt wird `customError`, nicht `localeError`: Lädt ein Bundle eine weitere
 * Zod-Instanz, schreibt diese ihre Sprache erneut in die gemeinsame Konfiguration
 * und würde `localeError` überschreiben.
 *
 * Die Datei wirkt durch ihren Import. Schemata, deren Meldungen nach aussen gehen,
 * importieren sie neben `zod`.
 */
import { z } from 'zod'

import '@/lib/validierung/zod-textlaengen'

type RohesProblem = z.core.$ZodRawIssue

const ART: Readonly<Record<string, string>> = { int: 'integer', record: 'object', tuple: 'array', nonoptional: 'value' }
const FORMAT: Readonly<Record<string, string>> = { guid: 'uuid' }

function empfangen(wert: unknown): string {
  if (wert === null) return 'null'
  if (Array.isArray(wert)) return 'array'
  if (wert instanceof Date) return 'date'
  if (wert instanceof Map) return 'map'
  if (wert instanceof Set) return 'set'
  if (typeof wert === 'number' && Number.isNaN(wert)) return 'nan'
  return typeof wert
}

const auswahl = (werte: readonly unknown[]) =>
  werte.map((wert) => (typeof wert === 'string' ? `'${wert}'` : String(wert))).join(' | ')

function typMeldung(erwartet: string, wert: unknown): string {
  if (wert === undefined) return 'Required'
  if ((erwartet === 'number' || erwartet === 'int') && (wert === Infinity || wert === -Infinity)) return 'Number must be finite'
  if (erwartet === 'int' && typeof wert === 'number' && !Number.isNaN(wert)) return 'Expected integer, received float'
  return `Expected ${ART[erwartet] ?? erwartet}, received ${empfangen(wert)}`
}

function wertMeldung(problem: Extract<RohesProblem, { code: 'invalid_value' }>): string {
  const wert = problem.input
  const def = problem.inst?._zod.def
  if (!def || !('type' in def) || def.type !== 'enum') {
    return `Invalid literal value, expected ${JSON.stringify(problem.values[0])}`
  }
  if (wert === undefined) return 'Required'
  const werte = auswahl(problem.values)
  return typeof wert === 'string'
    ? `Invalid enum value. Expected ${werte}, received '${wert}'`
    : `Expected ${werte}, received ${empfangen(wert)}`
}

function formatMeldung(problem: Extract<RohesProblem, { code: 'invalid_format' }>): string {
  switch (problem.format) {
    case 'regex':
      return 'Invalid'
    case 'starts_with':
      return `Invalid input: must start with "${String(problem.prefix)}"`
    case 'ends_with':
      return `Invalid input: must end with "${String(problem.suffix)}"`
    case 'includes':
      return `Invalid input: must include "${String(problem.includes)}"`
    default:
      return `Invalid ${FORMAT[problem.format] ?? problem.format}`
  }
}

function grenzMeldung(problem: Extract<RohesProblem, { code: 'too_small' | 'too_big' }>): string {
  const klein = problem.code === 'too_small'
  const grenze = String(klein ? problem.minimum : problem.maximum)
  const genau = problem.exact === true
  const einschliesslich = problem.inclusive !== false
  if (problem.origin === 'array' || problem.origin === 'set') {
    const mass = genau ? 'exactly' : klein ? (einschliesslich ? 'at least' : 'more than') : einschliesslich ? 'at most' : 'less than'
    return `${problem.origin === 'array' ? 'Array' : 'Set'} must contain ${mass} ${grenze} element(s)`
  }
  if (problem.origin === 'string') {
    const mass = genau ? 'exactly' : klein ? (einschliesslich ? 'at least' : 'over') : einschliesslich ? 'at most' : 'under'
    return `String must contain ${mass} ${grenze} character(s)`
  }
  const richtung = klein ? 'greater than' : 'less than'
  return `Number must be ${richtung}${einschliesslich ? ' or equal to' : ''} ${grenze}`
}

/** Standardtext zu einem Problem; exportiert für den Vertragstest. */
export function standardmeldung(problem: RohesProblem): string {
  switch (problem.code) {
    case 'invalid_type':
      return typMeldung(problem.expected, problem.input)
    case 'invalid_value':
      return wertMeldung(problem)
    case 'invalid_format':
      return formatMeldung(problem)
    case 'too_small':
    case 'too_big':
      return grenzMeldung(problem)
    case 'unrecognized_keys':
      return `Unrecognized key(s) in object: ${problem.keys.map((name) => `'${name}'`).join(', ')}`
    case 'not_multiple_of':
      return `Number must be a multiple of ${String(problem.divisor)}`
    case 'invalid_union':
      return Array.isArray(problem.options)
        ? `Invalid discriminator value. Expected ${auswahl(problem.options)}`
        : 'Invalid input'
    default:
      return 'Invalid input'
  }
}

z.config({ customError: standardmeldung })
