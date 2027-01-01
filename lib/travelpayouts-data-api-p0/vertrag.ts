import 'server-only'
import { z } from 'zod'
import { tageUtc } from '@/lib/activities/zeit'

const TAG = 86_400_000
const PREISALTER = 6 * 60 * 60_000 // interne P0-Obergrenze
const kalender = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' })
const datum = z.string().refine(d => tageUtc(d) !== null)
const strecke = {
  von: z.enum(['ZRH', 'GVA', 'BSL']),
  nach: z.string().regex(/^[A-Z]{3}$/),
  hin: datum,
}
const eingabe = z.discriminatedUnion('art', [
  z.object({ ...strecke, art: z.literal('einfach'), feld: z.literal('hin') }).strict(),
  z.object({ ...strecke, art: z.literal('retour'), rueck: datum, feld: z.enum(['hin', 'rueck']) }).strict(),
])
export type Auswahl = z.infer<typeof eingabe>

export function pruefeAuswahl(wert: unknown, jetzt: number): Auswahl | null {
  const gelesen = eingabe.safeParse(wert)
  if (!gelesen.success) return null
  const a = gelesen.data
  const heute = tageUtc(kalender.format(jetzt))!
  const ende = a.art === 'retour' ? a.rueck : a.hin
  if (a.von === a.nach || a.hin > ende || tageUtc(a.hin)! < heute || tageUtc(ende)! > heute + 330 * TAG) return null
  return a
}

export function wunschtag(a: Auswahl) {
  return a.feld === 'hin' ? a.hin : a.rueck
}

// Markt als zwingende interne Auflage. Kein unbelegter V2-Parameter und kein impliziter Standardmarkt.
type Basis = { origin: Auswahl['von']; destination: string; currency: 'chf'; show_to_affiliates: true }
export type Anfrage = { methode: 'GET'; markt: 'CH' } & (
  | { pfad: '/v2/prices/latest'; parameter: Basis & {
      one_way: true; period_type: 'month'; beginning_of_period: string; limit: 100; page: 1
    } }
  | { pfad: '/v2/prices/week-matrix'; parameter: Basis & { depart_date: string; return_date: string } }
)

export function anfrage(a: Auswahl): Anfrage {
  const basis: Basis = { origin: a.von, destination: a.nach, currency: 'chf', show_to_affiliates: true }
  if (a.art === 'einfach') {
    return { methode: 'GET', markt: 'CH', pfad: '/v2/prices/latest', parameter: {
      ...basis, one_way: true, period_type: 'month', beginning_of_period: a.hin.slice(0, 8) + '01', limit: 100, page: 1,
    } }
  }
  return { methode: 'GET', markt: 'CH', pfad: '/v2/prices/week-matrix', parameter: {
    ...basis, depart_date: a.hin, return_date: a.rueck,
  } }
}

export function reisetage(a: Auswahl, jetzt: number) {
  const mitte = tageUtc(wunschtag(a))!
  return Array.from({ length: 7 }, (_, i) => new Date(mitte + (i - 3) * TAG).toISOString().slice(0, 10))
    .filter(tag => (a.art !== 'einfach' || tag.slice(0, 7) === a.hin.slice(0, 7)) &&
      pruefeAuswahl({ ...a, [a.feld]: tag }, jetzt))
}

// CH/CHF sind Nachweise der Testquelle, keine erfundenen Felder der V2-Antwort.
// Zusätzliche, widersprechende Angaben in der Antwort führen zur Ablehnung.
const bindung = {
  currency: z.enum(['chf', 'CHF']).optional(),
  market: z.enum(['ch', 'CH']).optional(),
}
const zeit = z.string().datetime({ offset: true }).refine(s =>
  /(?:Z|[+-](?:0\d|1[0-3]):[0-5]\d|[+-]14:00)$/.test(s) && Number.isFinite(Date.parse(s)))
const zeile = z.object({
  ...bindung,
  origin: z.string().regex(/^[A-Z]{3}$/),
  destination: z.string().regex(/^[A-Z]{3}$/),
  depart_date: datum,
  return_date: z.union([datum, z.literal('')]),
  show_to_affiliates: z.boolean(),
  actual: z.boolean(),
  trip_class: z.number().int(),
  number_of_changes: z.number().int().nonnegative(),
  value: z.number().finite().positive().max(100_000).refine(v => Math.round(v * 100) / 100 === v),
  found_at: zeit,
  expires_at: zeit.optional(), // nur als zusätzliche, verkürzende Schranke
})
const antwort = z.object({
  ...bindung,
  success: z.literal(true),
  error: z.null().optional(),
  expires_at: zeit.optional(),
  data: z.array(zeile).max(100),
})
export type Preiszeile = z.infer<typeof zeile>
export type Antwort = z.infer<typeof antwort>
export type Tagespreis = Readonly<{ tag: string; rappen: number; gefunden: number; bis: number; umstiege: number }>
export type Ergebnis =
  | { status: 'deaktiviert' | 'ungueltig' | 'fehler' | 'limit' | 'leer' | 'veraltet' }
  | { status: 'orientierung'; auswahl: Auswahl; preise: readonly Tagespreis[] }

function passenderTag(a: Auswahl, p: Preiszeile) {
  if (p.origin !== a.von || p.destination !== a.nach || p.trip_class !== 0 || !p.show_to_affiliates) return null
  if (a.art === 'einfach') return p.return_date === '' ? p.depart_date : null
  if (a.feld === 'rueck') return p.depart_date === a.hin ? p.return_date : null
  return p.return_date === a.rueck ? p.depart_date : null
}

export function auswerten(a: Auswahl, roh: unknown, jetzt: number): Ergebnis {
  if (!pruefeAuswahl(a, jetzt)) return { status: 'ungueltig' }
  const parsed = antwort.safeParse(roh)
  if (!parsed.success) return { status: 'fehler' }
  const tage = reisetage(a, jetzt)
  const preise = new Map<string, Tagespreis>()
  const frist = parsed.data.expires_at ? Date.parse(parsed.data.expires_at) : Infinity
  let veraltet = false
  for (const p of parsed.data.data) {
    const tag = passenderTag(a, p)
    if (!tag || !tage.includes(tag)) continue
    const gefunden = Date.parse(p.found_at)
    const bis = Math.min(frist, gefunden + PREISALTER, p.expires_at ? Date.parse(p.expires_at) : Infinity)
    if (gefunden > jetzt || bis <= gefunden) return { status: 'fehler' }
    if (!p.actual || bis <= jetzt) {
      veraltet = true
      continue
    }
    // Pro Tag der jüngste Fund. Nur bei identischem Zeitpunkt entscheidet der Preis.
    const rappen = Math.round(p.value * 100)
    const alt = preise.get(tag)
    if (!alt || gefunden > alt.gefunden || (gefunden === alt.gefunden && rappen < alt.rappen)) {
      preise.set(tag, { tag, rappen, gefunden, bis, umstiege: p.number_of_changes })
    }
  }
  if (!preise.size) return { status: veraltet ? 'veraltet' : 'leer' }
  return { status: 'orientierung', auswahl: a, preise: [...preise.values()].sort((x, y) => x.tag.localeCompare(y.tag)) }
}
