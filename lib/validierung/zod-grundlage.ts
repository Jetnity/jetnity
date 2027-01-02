/**
 * Zwei Eigenschaften der Eingabeprüfung, die Zod 4 sonst ändert.
 *
 * Textlängen zählen in UTF-16-Einheiten (`text.length`). Zod 4 zählt Unicode-Zeichen.
 * Ein Emoji belegt zwei Einheiten, zählt dort aber einfach: `max(256)` liesse bis zu
 * 512 Einheiten durch, `min(2)` wiese ein einzelnes Emoji neu ab. Die Grenzen sind in
 * Einheiten festgelegt, ebenso `maxLength` in den Formularen und die
 * Official-Truth-Verträge. Eine Einstellung dafür gibt es nicht. Deshalb ersetzt diese
 * Datei `min`, `max`, `length` und `nonempty` am gemeinsamen Prototyp der Textschemata.
 *
 * Kein Code aus Zeichenketten. Zod 4 übersetzt Objektschemata mit `new Function`. Die
 * CSP erlaubt kein `unsafe-eval`; schon die Probe meldet dort einen Verstoss.
 *
 * Die Datei wirkt durch ihren Import und muss vor dem ersten Schema geladen sein. Der
 * Vertragstest prüft das für jede Datei mit einer Textgrenze.
 */
import { z } from 'zod'

z.config({ jitless: true })

type Meldung<Name extends 'min' | 'max' | 'length'> = Parameters<z.ZodString[Name]>[1]
type Laengenpruefung = z.core.$ZodCheckMaxLength | z.core.$ZodCheckMinLength | z.core.$ZodCheckLengthEquals

/** Übernimmt Grenze, Meldung und Metadaten von Zod und ersetzt nur die Zählweise. */
function inEinheiten<P extends Laengenpruefung>(
  pruefung: P,
  befund: (laenge: number) => { code: 'too_small' | 'too_big'; grenze: number; genau?: true } | null,
): P {
  pruefung._zod.check = (payload) => {
    const text = payload.value
    if (typeof text !== 'string') return
    const problem = befund(text.length)
    if (!problem) return
    const rest = {
      origin: 'string' as const,
      inclusive: true,
      ...(problem.genau ? { exact: true } : {}),
      input: text,
      inst: pruefung,
      continue: !pruefung._zod.def.abort,
    }
    payload.issues.push(
      problem.code === 'too_big'
        ? { ...rest, code: 'too_big', maximum: problem.grenze }
        : { ...rest, code: 'too_small', minimum: problem.grenze },
    )
  }
  return pruefung
}

const hoechstens = (grenze: number, meldung?: Meldung<'max'>) =>
  inEinheiten(z.maxLength(grenze, meldung), (laenge) => (laenge > grenze ? { code: 'too_big', grenze } : null))

const mindestens = (grenze: number, meldung?: Meldung<'min'>) =>
  inEinheiten(z.minLength(grenze, meldung), (laenge) => (laenge < grenze ? { code: 'too_small', grenze } : null))

const genau = (grenze: number, meldung?: Meldung<'length'>) =>
  inEinheiten(z.length(grenze, meldung), (laenge) =>
    laenge === grenze ? null : { code: laenge > grenze ? 'too_big' : 'too_small', grenze, genau: true },
  )

// Zod richtet den Prototyp beim ersten Textschema ein, deshalb zuerst eines anlegen.
const prototyp: object = Object.getPrototypeOf(z.string())

function ersetzen(name: 'min' | 'max' | 'length' | 'nonempty', methode: (this: z.ZodString, ...werte: never[]) => z.ZodString) {
  Object.defineProperty(prototyp, name, { configurable: true, enumerable: false, writable: true, value: methode })
}

ersetzen('max', function (grenze: number, meldung?: Meldung<'max'>) {
  return this.check(hoechstens(grenze, meldung))
})
ersetzen('min', function (grenze: number, meldung?: Meldung<'min'>) {
  return this.check(mindestens(grenze, meldung))
})
ersetzen('length', function (grenze: number, meldung?: Meldung<'length'>) {
  return this.check(genau(grenze, meldung))
})
ersetzen('nonempty', function (meldung?: Meldung<'min'>) {
  return this.check(mindestens(1, meldung))
})
