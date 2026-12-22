import { nutzerpreisSchema, preisBearbeitbar, PREIS_GESPERRT, vorbereiteterPreisvertrag, type Preisvertrag, type PlanpunktMitNutzerpreis } from '../unterkunft-nutzerpreis'
import { z } from 'zod'
import { planpunktFormularSchema } from '@/lib/trips/schema'
import type { Trip, TripItem } from '@/types/trips'
import { manuellBearbeitbar, ortsbindungPruefen, reisedatenFuer } from '@/lib/trips/manuelle-reisedaten'
import { autofahrtOriginalschutzPruefen, autofahrtSchreibenPruefen, type Autofahrtvertrag } from '@/lib/trips/eigene-autofahrt'

export const KONFLIKT = 'Der Planpunkt hat sich inzwischen geändert. Bitte lade die Reise neu; deine Eingabe bleibt erhalten.'
export { manuellBearbeitbar } from '@/lib/trips/manuelle-reisedaten'

/** Validated explicit local fields. An absent date never comes from placement. */
export const manuellerInhaltSchema = planpunktFormularSchema.omit({ clientRef: true }).extend({
  userStayPrice: nutzerpreisSchema.nullable().optional(),
  kind: z.enum(['activity', 'note', 'stay', 'transfer', 'rental_car']),
 }).strict().superRefine((v, ctx) => {
  if (v.reisedaten) {
    try { reisedatenFuer(v.kind, v.reisedaten) }
    catch (error) { ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['reisedaten'], message: error instanceof Error ? error.message : 'Bitte prüfe die Reiseangaben.' }) }
  }
  if (v.endsOn && !v.startsOn) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['startsOn'], message: 'Bitte gib für ein Enddatum auch das Anfangsdatum an.' })
  if (v.endsAt && !v.startsAt) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['startsAt'], message: 'Bitte gib für eine Endzeit auch die Anfangszeit an.' })
  if (v.startsOn && v.endsOn && (v.endsOn < v.startsOn ||
    (v.kind === 'stay' && v.endsOn === v.startsOn) ||
    (v.endsOn === v.startsOn && v.startsAt && v.endsAt && v.endsAt <= v.startsAt))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['endsOn'], message: 'Das Ende muss nach dem Anfang liegen. Für Mitternacht bitte das Enddatum ausdrücklich angeben.' })
  }
})
export const planAenderungSchema = z.discriminatedUnion('art', [
  z.object({ art: z.literal('inhalt'), inhalt: manuellerInhaltSchema, dayId: z.string().min(1).max(80).nullable() }).strict(),
  z.object({ art: z.literal('platzierung'), dayId: z.string().min(1).max(80).nullable() }).strict(),
])
export type PlanAenderung = z.infer<typeof planAenderungSchema>

export function allePlanpunkte(reise: Trip): PlanpunktMitNutzerpreis[] {
  return [...reise.days.flatMap(day => day.items), ...reise.ohneTag]
}

export function punktAendern(reise: Trip, original: TripItem, eingabe: unknown, vertrag?: Preisvertrag, autofahrtvertrag?: Autofahrtvertrag): Trip {
  const a = planAenderungSchema.parse(eingabe)
  const matches = allePlanpunkte(reise).filter(item => item.id === original.id)
  if (matches.length !== 1 || JSON.stringify(matches[0]) !== JSON.stringify(original)) throw new Error(KONFLIKT)
  if (a.dayId !== null && reise.days.filter(day => day.id === a.dayId).length !== 1) throw new Error('Dieser Tag gehört nicht zur Reise.')
  if (a.art === 'inhalt' && (!manuellBearbeitbar(original) || a.inhalt.kind !== original.kind)) {
    throw new Error('Dieser Punkt wird in seiner vorgesehenen Detailansicht bearbeitet.')
  }
  if (a.art === 'inhalt' && a.inhalt.userStayPrice !== undefined &&
    (vertrag !== vorbereiteterPreisvertrag || !preisBearbeitbar(original))) throw new Error(PREIS_GESPERRT)
  if (a.art === 'inhalt') {
    ortsbindungPruefen(a.inhalt.reisedaten, original)
    autofahrtOriginalschutzPruefen(original, autofahrtvertrag)
    autofahrtSchreibenPruefen(a.inhalt.reisedaten?.mobilityMode, autofahrtvertrag)
  }
  // Never rewrite stage, price, booking, route or provider facts on placement.
  const next: PlanpunktMitNutzerpreis = { ...original, ...(a.art === 'inhalt' ? {
    title: a.inhalt.title, note: a.inhalt.note, startsOn: a.inhalt.startsOn ?? null,
    startsAt: a.inhalt.startsAt, endsOn: a.inhalt.endsOn ?? null, endsAt: a.inhalt.endsAt ?? null,
    ...(a.inhalt.reisedaten ? reisedatenFuer(original.kind, a.inhalt.reisedaten, a.inhalt) : {}),
  } : {}), dayId: a.dayId }
  if (a.art === 'inhalt' && a.inhalt.userStayPrice !== undefined) {
    if (a.inhalt.userStayPrice === null) delete next.userStayPrice
    else next.userStayPrice = a.inhalt.userStayPrice
  }
  return { ...reise, revision: reise.revision + 1,
    days: reise.days.map(day => ({ ...day, items: [...day.items.filter(item => item.id !== original.id), ...(day.id === a.dayId ? [next] : [])] })),
    ohneTag: [...reise.ohneTag.filter(item => item.id !== original.id), ...(a.dayId === null ? [next] : [])],
  }
}
