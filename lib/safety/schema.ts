// lib/safety/schema.ts
//
// Untrusted Trip-Kontext. Official-/Safety-Evidence vom Browser wird verworfen.
// Reisenden-/Konto-Claims sind keine Safety-Wahrheit: sie werden abgelehnt.
// Ein Konto-tripId schaltet auf serverseitige RLS-Reise, nicht auf Client-Route.

import { z } from 'zod'
import '@/lib/validierung/zod-meldungen'

import { flugRouteItinerarySchema } from '@/lib/route/schema'
import { SAFETY_GRENZEN, safetyLandescode } from '@/lib/safety/domain'
import { istKalenderdatum } from '@/lib/safety/evidence'
import { TRIP_ITEM_KINDS } from '@/types/trips'

/**
 * Client-Felder, die niemals Safety-Wahrheit werden dürfen.
 * Wird am Rohobjekt geprüft, bevor Zod unbekannte Keys verwirft.
 */
const SAFETY_VERBOTENE_CLIENT_WAHRHEIT = [
  'party',
  'travellers',
  'citizenships',
  'citizenship',
  'citizenshipCountryCodes',
  'documents',
  'traveller',
  'user_id',
  'userId',
  'ownerId',
] as const

export function safetyVerboteneClientWahrheit(wert: unknown): string[] {
  if (!wert || typeof wert !== 'object' || Array.isArray(wert)) return []
  return SAFETY_VERBOTENE_CLIENT_WAHRHEIT.filter((feld) =>
    Object.prototype.hasOwnProperty.call(wert, feld),
  )
}

const datum = z
  .string()
  .refine(istKalenderdatum, { message: 'Datum muss ein gültiges Kalenderdatum sein.' })
  .nullable()

const id = z.string().trim().min(1).max(80)

const landescode = z
  .unknown()
  .transform((wert, ctx) => {
    if (wert == null || wert === '') return null
    const code = safetyLandescode(wert)
    if (!code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Ländercode muss zwei Grossbuchstaben haben',
      })
      return z.NEVER
    }
    return code
  })

const name = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((wert) => !/<\/?[a-z][\s\S]*>/i.test(wert), { message: 'Kein HTML in Ortsnamen.' })

const etappeSchema = z.object({
  id,
  name,
  countryCode: landescode.nullable().default(null),
  placeId: z.string().trim().min(3).max(64).nullable().default(null),
  latitude: z.number().min(-90).max(90).nullable().default(null),
  longitude: z.number().min(-180).max(180).nullable().default(null),
  arrivalDate: datum.nullable().default(null),
  departureDate: datum.nullable().default(null),
})

const tagSchema = z.object({
  id,
  stageId: id.nullable().default(null),
  dayDate: datum.nullable().default(null),
})

const punktSchema = z.object({
  id,
  kind: z.enum(TRIP_ITEM_KINDS),
  title: name,
  stageId: id.nullable().default(null),
  dayId: id.nullable().default(null),
  startsOn: datum.nullable().default(null),
  endsOn: datum.nullable().default(null),
  originPlaceId: z.string().trim().min(3).max(64).nullable().default(null),
  destinationPlaceId: z.string().trim().min(3).max(64).nullable().default(null),
  routeItinerary: flugRouteItinerarySchema.nullable().optional(),
})

const safetyAnfrageFelderSchema = z
  .object({
    /** Kanonische Konto-Reise. Nur UUID; Gastkennungen `trip-<uuid>` sind keine Server-Wahrheit. */
    tripId: z.string().trim().min(1).max(80).optional(),
    startDate: datum.nullable().optional(),
    endDate: datum.nullable().optional(),
    stages: z.array(etappeSchema).max(20).default([]),
    days: z.array(tagSchema).max(60).default([]),
    items: z.array(punktSchema).max(80).default([]),
    originPlaceId: z.string().trim().min(3).max(64).nullable().optional(),
    officialResult: z.unknown().optional(),
    llmResult: z.unknown().optional(),
    safetyFacts: z.unknown().optional(),
    evaluations: z.unknown().optional(),
  })
  .superRefine((wert, ctx) => {
    if (JSON.stringify(wert).length > SAFETY_GRENZEN.maxAnfrageBytes) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Die Anfrage ist zu gross.' })
    }
  })

export const safetyAnfrageSchema = z.preprocess((wert, ctx) => {
  const verboten = safetyVerboteneClientWahrheit(wert)
  if (verboten.length > 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Reisenden- oder Kontoangaben dürfen nicht vom Browser gesetzt werden.',
    })
    return z.NEVER
  }
  return wert
}, safetyAnfrageFelderSchema)

export type SafetyAnfrage = z.infer<typeof safetyAnfrageFelderSchema>
