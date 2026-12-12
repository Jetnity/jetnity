import type { TripItem } from '@/types/trips'
import { nutzerpreisSchema, type PlanpunktMitNutzerpreis } from './unterkunft-nutzerpreis'

export function rappen(betrag: number): number | null {
  if (!Number.isFinite(betrag) || betrag < 0) return null
  const ganz = Math.round(betrag * 100)
  if (!Number.isSafeInteger(ganz) || Math.abs(ganz / 100 - betrag) > 1e-8) return null
  return ganz
}

type Lesung =
  | { art: 'ohne' }
  | { art: 'ungueltig' }
  | { art: 'preis'; rappen: number; waehrung: string; quelle?: 'nutzer' }

export type Preisfelder = Pick<TripItem, 'priceAmount' | 'priceCurrency'> &
  Partial<Pick<PlanpunktMitNutzerpreis, 'kind' | 'userStayPrice' | 'provider' | 'externalRef' | 'bookingUrl'>>

export function preisLesen(punkt: Preisfelder): Lesung {
  if (punkt.userStayPrice !== undefined) {
    const gelesen = nutzerpreisSchema.safeParse(punkt.userStayPrice)
    // The user can mark an existing stay as booked later. Its historical total
    // stays readable, but the booked row is locked to further content edits.
    if (!gelesen.success || punkt.kind !== 'stay' || punkt.provider !== null ||
      punkt.externalRef !== null || punkt.bookingUrl !== null || punkt.priceAmount !== null || punkt.priceCurrency !== null)
      return { art: 'ungueltig' }
    return { art: 'preis', rappen: gelesen.data.amountMinor, waehrung: gelesen.data.currency, quelle: 'nutzer' }
  }
  if (punkt.priceAmount === null && punkt.priceCurrency === null) return { art: 'ohne' }
  if (typeof punkt.priceAmount !== 'number' || typeof punkt.priceCurrency !== 'string') return { art: 'ungueltig' }
  if (!/^[A-Z]{3}$/.test(punkt.priceCurrency)) return { art: 'ungueltig' }
  const wert = rappen(punkt.priceAmount)
  return wert === null ? { art: 'ungueltig' } : { art: 'preis', rappen: wert, waehrung: punkt.priceCurrency }
}
