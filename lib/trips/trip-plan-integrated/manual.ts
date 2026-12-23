import { nutzerpreisSchema, preisBearbeitbar, PREIS_GESPERRT, vorbereiteterPreisvertrag, type Preisvertrag, type PlanpunktMitNutzerpreis } from '../unterkunft-nutzerpreis'
import { z } from 'zod'
import { planpunktFormularSchema } from '@/lib/trips/schema'
import type { Trip, TripItem } from '@/types/trips'
import { manuellBearbeitbar, ortsbindungPruefen, reisedatenFuer } from '@/lib/trips/manuelle-reisedaten'
import { autofahrtOriginalschutzPruefen, autofahrtSchreibenPruefen, type Autofahrtvertrag } from '@/lib/trips/eigene-autofahrt'
import { lokaleReihenfolgeErlaubt, zeitzonenSchreibwert, zeitzonenSchreibenPruefen, zeitzonenangabeLesen, endpunktzeitzonenAktiv, type Endpunktzeitzonenvertrag, type PlanpunktMitEndpunktzeitzonen } from '@/lib/trips/endpunkt-zeitzonen'
import { angabeLesen, preisBetragGeaendert, preisnachweisErlaubtFuer, preisnachweisSchreibwert, preisnachweisSchreibenPruefen, preiszeitpunktAktiv, PREISZEITPUNKT_GESPERRT, punktPreisnachweis, type PlanpunktMitPreisnachweis, type Preiszeitpunktvertrag } from '@/lib/trips/preiszeitpunkt-herkunft'
import { nachweisFuerWeitereNutzerpreise, nutzerpreisBearbeitbar, weitereNutzerpreisSchema, weitereNutzerpreisSchreibenPruefen, weitereNutzerpreiseAktiv, WEITERE_NUTZERPREISE_GESPERRT, type WeitereNutzerpreiseVertrag } from '@/lib/trips/weitere-nutzerpreise'

export const KONFLIKT = 'Der Planpunkt hat sich inzwischen geändert. Bitte lade die Reise neu; deine Eingabe bleibt erhalten.'
export { manuellBearbeitbar } from '@/lib/trips/manuelle-reisedaten'

/** Validated explicit local fields. An absent date never comes from placement. */
export const manuellerInhaltSchema = planpunktFormularSchema.omit({ clientRef: true }).extend({
  userStayPrice: nutzerpreisSchema.nullable().optional(),
  nutzerpreis: weitereNutzerpreisSchema.optional(),
  kind: z.enum(['activity', 'note', 'stay', 'transfer', 'rental_car', 'flight']),
}).strict().superRefine((v, ctx) => {
  if (v.reisedaten) {
    try { reisedatenFuer(v.kind, v.reisedaten) }
    catch (error) { ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['reisedaten'], message: error instanceof Error ? error.message : 'Bitte prüfe die Reiseangaben.' }) }
  }
  if (v.nutzerpreis && v.kind !== 'activity' && v.kind !== 'flight') {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['nutzerpreis'], message: 'Ein eigener Gesamtpreis gehört hier nur zu Flug oder Aktivität.' })
  }
  if (v.kind === 'flight' && !v.nutzerpreis) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['nutzerpreis'], message: 'Flugroute bearbeitest du in der Detailansicht. Hier gehört nur der eigene Gesamtpreis hin.' })
  }
  if (v.endsOn && !v.startsOn) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['startsOn'], message: 'Bitte gib für ein Enddatum auch das Anfangsdatum an.' })
  if (v.endsAt && !v.startsAt) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['startsAt'], message: 'Bitte gib für eine Endzeit auch die Anfangszeit an.' })
  if (v.startsOn && v.endsOn && v.kind === 'stay' && v.endsOn === v.startsOn) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['endsOn'], message: 'Das Ende muss nach dem Anfang liegen. Für Mitternacht bitte das Enddatum ausdrücklich angeben.' })
  } else if (v.startsOn && v.endsOn && !lokaleReihenfolgeErlaubt(v.startsOn, v.startsAt, v.endsOn, v.endsAt, v.departureTimeZone, v.arrivalTimeZone)) {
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

export function punktAendern(reise: Trip, original: TripItem, eingabe: unknown, vertrag?: Preisvertrag, autofahrtvertrag?: Autofahrtvertrag, zeitzonenvertrag?: Endpunktzeitzonenvertrag, preiszeitpunktvertrag?: Preiszeitpunktvertrag, weitereNutzerpreiseVertrag?: WeitereNutzerpreiseVertrag): Trip {
  const a = planAenderungSchema.parse(eingabe)
  const matches = allePlanpunkte(reise).filter(item => item.id === original.id)
  if (matches.length !== 1 || JSON.stringify(matches[0]) !== JSON.stringify(original)) throw new Error(KONFLIKT)
  if (a.dayId !== null && reise.days.filter(day => day.id === a.dayId).length !== 1) throw new Error('Dieser Tag gehört nicht zur Reise.')
  const flugpreisNur =
    a.art === 'inhalt'
    && original.kind === 'flight'
    && a.inhalt.kind === 'flight'
    && !!a.inhalt.nutzerpreis
    && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag)
    && nutzerpreisBearbeitbar(original)
  if (a.art === 'inhalt' && !flugpreisNur && (!manuellBearbeitbar(original) || a.inhalt.kind !== original.kind)) {
    throw new Error('Dieser Punkt wird in seiner vorgesehenen Detailansicht bearbeitet.')
  }
  if (a.art === 'inhalt' && a.inhalt.userStayPrice !== undefined &&
    (vertrag !== vorbereiteterPreisvertrag || !preisBearbeitbar(original))) throw new Error(PREIS_GESPERRT)
  if (a.art === 'inhalt') {
    ortsbindungPruefen(a.inhalt.reisedaten, original)
    autofahrtOriginalschutzPruefen(original, autofahrtvertrag)
    autofahrtSchreibenPruefen(a.inhalt.reisedaten?.mobilityMode, autofahrtvertrag)
    zeitzonenSchreibenPruefen(original.kind, a.inhalt.departureTimeZone, a.inhalt.arrivalTimeZone, zeitzonenvertrag)
    const zielPreis = a.inhalt.nutzerpreis
      ? { priceAmount: a.inhalt.nutzerpreis.priceAmount, priceCurrency: a.inhalt.nutzerpreis.priceCurrency }
      : a.inhalt.reisedaten
        ? { priceAmount: a.inhalt.reisedaten.priceAmount, priceCurrency: a.inhalt.reisedaten.priceCurrency }
        : { priceAmount: original.priceAmount, priceCurrency: original.priceCurrency }
    if (a.inhalt.nutzerpreis) weitereNutzerpreisSchreibenPruefen(original, a.inhalt.nutzerpreis, weitereNutzerpreiseVertrag)
    if ((a.inhalt.priceOrigin !== undefined || a.inhalt.priceAsOf !== undefined)
      && nachweisFuerWeitereNutzerpreise(original.kind)
      && !preisnachweisErlaubtFuer(original.kind)
      && !weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag)) {
      throw new Error(WEITERE_NUTZERPREISE_GESPERRT)
    }
    preisnachweisSchreibenPruefen(
      nachweisFuerWeitereNutzerpreise(original.kind) && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag) ? 'transfer' : original.kind,
      a.inhalt.priceOrigin,
      a.inhalt.priceAsOf,
      preiszeitpunktvertrag,
      zielPreis,
    )
  }
  // Never rewrite stage, price, booking, route or provider facts on placement.
  // Flight rows stay route-locked: only day placement and prepared user price may change here.
  const next: PlanpunktMitNutzerpreis & PlanpunktMitEndpunktzeitzonen & PlanpunktMitPreisnachweis = { ...original, ...(a.art === 'inhalt' ? (flugpreisNur ? {
    ...(a.inhalt.nutzerpreis && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag)
      ? { priceAmount: a.inhalt.nutzerpreis.priceAmount, priceCurrency: a.inhalt.nutzerpreis.priceCurrency }
      : {}),
    ...(preiszeitpunktAktiv(preiszeitpunktvertrag) && (angabeLesen(a.inhalt.priceOrigin) !== 'fehlend' || angabeLesen(a.inhalt.priceAsOf) !== 'fehlend') ? {
      priceOrigin: angabeLesen(a.inhalt.priceOrigin) === 'fehlend'
        ? ((original as PlanpunktMitPreisnachweis).priceOrigin ?? null)
        : preisnachweisSchreibwert(a.inhalt.priceOrigin, 'origin'),
      priceAsOf: angabeLesen(a.inhalt.priceAsOf) === 'fehlend'
        ? ((original as PlanpunktMitPreisnachweis).priceAsOf ?? null)
        : preisnachweisSchreibwert(a.inhalt.priceAsOf, 'zeit'),
    } : {}),
  } : {
    title: a.inhalt.title, note: a.inhalt.note, startsOn: a.inhalt.startsOn ?? null,
    startsAt: a.inhalt.startsAt, endsOn: a.inhalt.endsOn ?? null, endsAt: a.inhalt.endsAt ?? null,
    ...(a.inhalt.reisedaten ? reisedatenFuer(original.kind, a.inhalt.reisedaten, a.inhalt) : {}),
    ...(a.inhalt.nutzerpreis && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag)
      ? { priceAmount: a.inhalt.nutzerpreis.priceAmount, priceCurrency: a.inhalt.nutzerpreis.priceCurrency }
      : {}),
    ...(endpunktzeitzonenAktiv(zeitzonenvertrag) && (zeitzonenangabeLesen(a.inhalt.departureTimeZone) !== 'fehlend' || zeitzonenangabeLesen(a.inhalt.arrivalTimeZone) !== 'fehlend') ? {
      departureTimeZone: zeitzonenangabeLesen(a.inhalt.departureTimeZone) === 'fehlend'
        ? ((original as PlanpunktMitEndpunktzeitzonen).departureTimeZone ?? null)
        : zeitzonenSchreibwert(a.inhalt.departureTimeZone),
      arrivalTimeZone: zeitzonenangabeLesen(a.inhalt.arrivalTimeZone) === 'fehlend'
        ? ((original as PlanpunktMitEndpunktzeitzonen).arrivalTimeZone ?? null)
        : zeitzonenSchreibwert(a.inhalt.arrivalTimeZone),
    } : {}),
    ...(preiszeitpunktAktiv(preiszeitpunktvertrag) && (preisnachweisErlaubtFuer(original.kind) || (nachweisFuerWeitereNutzerpreise(original.kind) && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag))) && (angabeLesen(a.inhalt.priceOrigin) !== 'fehlend' || angabeLesen(a.inhalt.priceAsOf) !== 'fehlend') ? {
      priceOrigin: angabeLesen(a.inhalt.priceOrigin) === 'fehlend'
        ? ((original as PlanpunktMitPreisnachweis).priceOrigin ?? null)
        : preisnachweisSchreibwert(a.inhalt.priceOrigin, 'origin'),
      priceAsOf: angabeLesen(a.inhalt.priceAsOf) === 'fehlend'
        ? ((original as PlanpunktMitPreisnachweis).priceAsOf ?? null)
        : preisnachweisSchreibwert(a.inhalt.priceAsOf, 'zeit'),
    } : {}),
  }) : {}), dayId: a.dayId }
  if (!weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag) && nachweisFuerWeitereNutzerpreise(original.kind) && preisBetragGeaendert(original, next)) {
    throw new Error(WEITERE_NUTZERPREISE_GESPERRT)
  }
  if (!preiszeitpunktAktiv(preiszeitpunktvertrag) && preisBetragGeaendert(original, next)) {
    const alt = punktPreisnachweis(original as PlanpunktMitPreisnachweis)
    if (alt.priceOrigin || alt.priceAsOf) throw new Error(PREISZEITPUNKT_GESPERRT)
  }
  if (preiszeitpunktAktiv(preiszeitpunktvertrag) && a.art === 'inhalt') {
    if (next.priceAmount == null || !next.priceCurrency) {
      next.priceOrigin = null
      next.priceAsOf = null
    } else if (preisBetragGeaendert(original, next)) {
      if (angabeLesen(a.inhalt.priceOrigin) === 'fehlend') next.priceOrigin = null
      if (angabeLesen(a.inhalt.priceAsOf) === 'fehlend') next.priceAsOf = null
    }
  }
  if (a.art === 'inhalt' && a.inhalt.userStayPrice !== undefined) {
    if (a.inhalt.userStayPrice === null) delete next.userStayPrice
    else next.userStayPrice = a.inhalt.userStayPrice
  }
  return { ...reise, revision: reise.revision + 1,
    days: reise.days.map(day => ({ ...day, items: [...day.items.filter(item => item.id !== original.id), ...(day.id === a.dayId ? [next] : [])] })),
    ohneTag: [...reise.ohneTag.filter(item => item.id !== original.id), ...(a.dayId === null ? [next] : [])],
  }
}
