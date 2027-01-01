import 'server-only'

import { z } from 'zod'

import { commercialWaehrungBewerten } from '@/lib/commercial-provenance/waehrung'
import { MOBILITY_SUCHE_GRENZEN } from '@/lib/mobility/domain'
import { mobilitySucheEingabeSchema } from '@/lib/mobility/schema'

// Jetnity-interne Suchdaten. Datum und Uhrzeit gelten lokal am Abholort.
// Anders als bei der allgemeinen Suche sind alle fünf Angaben obligatorisch.
const felder = mobilitySucheEingabeSchema.shape
export const transferSucheSchema = z.object({
  originName: felder.originName,
  destinationName: felder.destinationName,
  date: felder.date.removeDefault().unwrap(),
  pickupTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  travellers: felder.travellers.removeDefault(),
}).strict().refine(({ originName, destinationName }) =>
  originName.normalize().toLowerCase() !== destinationName.normalize().toLowerCase(),
)

export type TransferSuche = z.infer<typeof transferSucheSchema>

// Interne Vergleichsdaten ohne Anbieterformat, Verfügbarkeit oder Buchungsziel.
const waehrungen = new Set(Intl.supportedValuesOf('currency'))
const anzeigeWunsch = 'CHF' as const
const preisSchema = z.object({
  betrag: z.number().finite().nonnegative(),
  waehrung: z.string().trim().toUpperCase().refine(code => waehrungen.has(code)),
  basis: z.enum(['gesamt', 'pro_person', 'pro_fahrzeug', 'ungeklaert']),
}).strict()

const trefferSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(MOBILITY_SUCHE_GRENZEN.titel),
  preis: preisSchema.nullable(),
}).strict().transform(treffer => ({
  ...treffer,
  mode: 'transfer' as const,
  anzeigeWunsch,
  waehrungsabgleich: commercialWaehrungBewerten({
    requestedCurrency: anzeigeWunsch,
    quotedCurrency: treffer.preis?.waehrung ?? null,
  }),
  zahlungswaehrung: null,
}))

export type TransferErgebnis =
  | { status: 'ok'; options: z.infer<typeof trefferSchema>[] }
  | { status: 'empty' | 'invalid' | 'error'; options: [] }
  | { status: 'unavailable'; grund: 'PREPARED_DISABLED'; options: [] }

// Ein ungültiger Satz darf weder als «keine Treffer» noch als Angebot gelten.
export function transferErgebnisLesen(daten: unknown): TransferErgebnis {
  if (!Array.isArray(daten) || daten.length > MOBILITY_SUCHE_GRENZEN.angebote) {
    return { status: 'error', options: [] }
  }
  if (daten.length === 0) return { status: 'empty', options: [] }
  const ergebnis = trefferSchema.array().safeParse(daten)
  if (!ergebnis.success || new Set(ergebnis.data.map(t => t.id)).size !== daten.length) {
    return { status: 'error', options: [] }
  }
  return { status: 'ok', options: ergebnis.data }
}
