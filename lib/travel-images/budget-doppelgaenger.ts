import type { BudgetUrteil, GemeinsamesBudget } from '@/lib/travel-images/budget'

// Doppelgänger eines gemeinsamen Speichers für Tests innerhalb eines Prozesses.
// Er ist kein Nachweis über getrennte Serverprozesse. Den führt
// `scripts/db/unsplash-budget-1/native.test.ts` gegen PostgreSQL 17.
// Reservieren und Öffnen der Sendung sind ein einziger Schritt.

export type BudgetDoppelgaenger = GemeinsamesBudget & {
  readonly reserviert: () => number
  readonly abgelehnt: () => number
  readonly anbieterLimits: () => readonly number[]
}

export function gemeinsamesBudgetDoppelgaenger(
  optionen: { limit?: number; fensterMs?: number; uhr?: () => number; verzoegerungMs?: number } = {},
): BudgetDoppelgaenger {
  const limit = optionen.limit ?? 40
  const fensterMs = optionen.fensterMs ?? 60 * 60 * 1000
  const uhr = optionen.uhr ?? (() => Date.now())
  const verzoegerung = optionen.verzoegerungMs ?? 0
  let zeiten: number[] = []
  let gesperrtBis = 0
  let abgelehnt = 0
  let gesamt = 0
  let sendungsKennung: string | null = null
  let laufnummer = 0
  const anbieterLimits: number[] = []

  function neueKennung(): string {
    laufnummer += 1
    return `00000000-0000-4000-8000-${laufnummer.toString(16).padStart(12, '0')}`
  }

  function entscheiden(): BudgetUrteil {
    const jetzt = uhr()
    zeiten = zeiten.filter((zeit) => zeit > jetzt - fensterMs)
    if (gesperrtBis > jetzt) {
      abgelehnt += 1
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((gesperrtBis - jetzt) / 1000)) }
    }
    if (zeiten.length >= limit) {
      abgelehnt += 1
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((zeiten[0]! + fensterMs - jetzt) / 1000)) }
    }
    zeiten.push(jetzt)
    gesamt += 1
    const kennung = neueKennung()
    return { ok: true, kennung }
  }

  return {
    async freigeben() {
      if (sendungsKennung !== null) {
        abgelehnt += 1
        return { ok: false, retryAfterSec: 60 }
      }
      const urteil = entscheiden()
      if (verzoegerung > 0) await new Promise((fertig) => setTimeout(fertig, verzoegerung))
      if (urteil.ok) sendungsKennung = urteil.kennung
      return urteil
    },
    async sendungSchliessen(kennung) {
      if (sendungsKennung === null || sendungsKennung !== kennung) throw new Error('fremde sendung')
      sendungsKennung = null
    },
    async anbieterLimit(sekunden, kennung) {
      anbieterLimits.push(sekunden)
      gesperrtBis = Math.max(gesperrtBis, uhr() + sekunden * 1000)
      if (sendungsKennung === kennung) sendungsKennung = null
    },
    reserviert: () => gesamt,
    abgelehnt: () => abgelehnt,
    anbieterLimits: () => anbieterLimits,
  }
}
