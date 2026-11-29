import type { BudgetUrteil, GemeinsamesBudget } from '@/lib/travel-images/budget'

// Doppelgänger eines gemeinsamen Speichers für Tests. Er ist KEIN Nachweis, dass es im Betrieb einen solchen Speicher
// gibt (siehe `budget.ts`): Er bildet nur den Vertrag nach, damit sich prüfen lässt, dass der Code
//   · vor jedem Aufruf von api.unsplash.com genau eine Reservierung verlangt,
//   · bei «nein», Ausnahme, Zeitüberschreitung und unlesbarer Antwort nichts aufruft,
//   · Aufrufe aller «Instanzen» (hier: getrennte Zustandshalter mit einem gemeinsamen Port) zusammen zählt.
// Reservieren ist ein einziger synchroner Schritt (prüfen und zählen), also atomar, wie es der echte Speicher sein müsste.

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
  const anbieterLimits: number[] = []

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
    return { ok: true }
  }

  return {
    async reservieren() {
      const urteil = entscheiden()
      if (verzoegerung > 0) await new Promise((fertig) => setTimeout(fertig, verzoegerung))
      return urteil
    },
    async darfSenden() {
      const jetzt = uhr()
      if (gesperrtBis > jetzt) {
        return { ok: false as const, retryAfterSec: Math.max(1, Math.ceil((gesperrtBis - jetzt) / 1000)) }
      }
      return { ok: true as const }
    },
    async anbieterLimit(sekunden) {
      anbieterLimits.push(sekunden)
      gesperrtBis = Math.max(gesperrtBis, uhr() + sekunden * 1000)
    },
    reserviert: () => gesamt,
    abgelehnt: () => abgelehnt,
    anbieterLimits: () => anbieterLimits,
  }
}
