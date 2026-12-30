import { datumSchweiz } from '@/lib/trips/datum-anzeige'

export type Modus = 'train' | 'bus' | 'flight' | 'ferry'
export const namen: Record<Modus, string> = { train: 'Zug', bus: 'Bus', flight: 'Flug', ferry: 'Fähre' }
export type Ort = {
  id: string
  name: string
  country: string
  lat: number | null
  lng: number | null
  weight?: number
  placeId?: string | null
}
export type Paar = [number | null, number | null]
export type Katalog = {
  date: string
  publisher: string
  places: Ort[]
  routes: Record<string, Partial<Record<Modus, Paar>>>
}
export type Register = Pick<Katalog, 'date' | 'places'> & { publisher?: string }
export type Abschnitt = { von: Ort; nach: Ort; datum: string }
export type Wahl = { mode: Modus; preis: number | null; minuten: number | null }
export const normal = (s: string) =>
  s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss')
const laender = new Intl.DisplayNames(['de-CH'], { type: 'region' })
export const land = (o: Ort) => (/^[A-Z]{2}$/.test(o.country) ? laender.of(o.country) || o.country : '')
export const geld = (cent: number) =>
  'CHF ' + new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cent / 100)
export const dauer = (min: number) =>
  [min >= 60 ? Math.floor(min / 60) + ' Std.' : '', min % 60 || min === 0 ? (min % 60) + ' Min.' : '']
    .filter(Boolean)
    .join(' ')
export function heute(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function tag(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const date = new Date(s + 'T12:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(s + 'T')
}
export const datumText = (s: string) => datumSchweiz(s) ?? 'Datum offen'
export function gleich(a: Ort, b: Ort) {
  return a.id === b.id || (a.name === b.name && a.country === b.country && a.lat === b.lat && a.lng === b.lng)
}
export function ausEtappe(orte: Ort[], ort: Ort) {
  const direkt = orte.find((p) => p.id === ort.id)
  if (direkt) return direkt
  const treffer = orte.filter(
    (p) => normal(p.name) === normal(ort.name) && (!ort.country || p.country === ort.country),
  )
  if (treffer.length !== 1) return ort
  const kandidat = treffer[0]!
  if (
    ort.lat !== null &&
    ort.lng !== null &&
    kandidat.lat !== null &&
    kandidat.lng !== null &&
    (Math.abs(ort.lat - kandidat.lat) > 0.65 || Math.abs(ort.lng - kandidat.lng) > 0.65)
  )
    return ort
  return ort.placeId ? { ...kandidat, placeId: ort.placeId } : kandidat
}
export function angebote(katalog: Katalog, von: string, nach: string): Wahl[] {
  const row = katalog.routes[von + '/' + nach] || {}
  return (Object.keys(namen) as Modus[]).flatMap((mode) => {
    const pair = row[mode]
    return pair ? [{ mode, preis: pair[0], minuten: pair[1] }] : []
  })
}
// Der bisherige /links/-Pfad ist nur als Ziel der Impact-Weiterleitung belegt.
// Suchangaben dienen der lokalen Eingabehilfe und gelangen nicht in die Adresse.
export function partnerlink(von: Ort, nach: Ort, datum: string, personen: number, mode?: Modus) {
  if (gleich(von, nach) || (datum !== '' && (!tag(datum) || datum < heute()))) return null
  if (!Number.isInteger(personen) || personen < 1 || personen > 9) return null
  return {
    href: 'https://www.omio.com/',
    von: von.name, nach: nach.name, datum, personen, mode, waehrung: 'CHF',
  }
}
