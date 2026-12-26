import { ORGANISIEREN_EINGABE_KLASSE, ORGANISIEREN_PRIMAR_KLASSE, ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import type { RentalResponse } from '@/lib/providers/discovercars/search/contract'

export async function rentalRequest(body: unknown, signal: AbortSignal): Promise<RentalResponse> {
  const response = await fetch('/api/rental-cars/discovercars', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal, cache: 'no-store',
  })
  const data: RentalResponse = await response.json()
  return data
}

export const FIELD = ORGANISIEREN_EINGABE_KLASSE
export const BUTTON = ORGANISIEREN_SEKUNDAER_KLASSE
export const PRIMARY = ORGANISIEREN_PRIMAR_KLASSE
export const CATEGORY: Record<string, string> = { small: 'Kleinwagen', medium: 'Mittelklasse', large: 'Grosse Fahrzeuge', premium: 'Premium', suv: 'SUV', vans: 'Vans', commercial: 'Nutzfahrzeuge' }
export const TRANSMISSION: Record<string, string> = { automatic: 'Automatik', manual: 'Schaltung' }
export function money(amount: number | null | undefined, currency: string) {
  return amount == null ? 'Nicht angegeben' : new Intl.NumberFormat('de-CH', { style: 'currency', currency }).format(amount)
}

export function rentalDate(value: string) {
  return new Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
}
