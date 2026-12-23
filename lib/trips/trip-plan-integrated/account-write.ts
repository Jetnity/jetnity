import 'server-only'
import { preisBearbeitbar, PREIS_GESPERRT, vorbereiteterPreisvertrag, type Preisvertrag, type UnterkunftNutzerpreis } from '../unterkunft-nutzerpreis'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { planpunktAus } from '@/lib/trips/abbildung'
import { neuePlanpunktNutzlastSchema } from '@/lib/trips/schema'
import { KONFLIKT, manuellBearbeitbar, manuellerInhaltSchema, planAenderungSchema } from './manual'
import { ortsbindungPruefen, reisedatenFuer, type ManuelleReisedaten } from '@/lib/trips/manuelle-reisedaten'
import type { TripItemKind } from '@/types/trips'
import { autofahrtOriginalschutzPruefen, autofahrtSchreibenPruefen, type Autofahrtvertrag } from '@/lib/trips/eigene-autofahrt'
import { zeitzonenSchreibspalten, zeitzonenSchreibenPruefen, type Endpunktzeitzonenvertrag, type PlanpunktMitEndpunktzeitzonen } from '@/lib/trips/endpunkt-zeitzonen'
import { preiszeitpunktAktiv, preisnachweisSchreibspalten, preisnachweisSchreibenPruefen, PREISZEITPUNKT_GESPERRT, type PlanpunktMitPreisnachweis, type Preiszeitpunktvertrag } from '@/lib/trips/preiszeitpunkt-herkunft'
import { nachweisFuerWeitereNutzerpreise, nutzerpreisBearbeitbar, weitereNutzerpreisNachweisbindungPruefen, weitereNutzerpreisSchreibenPruefen, weitereNutzerpreiseAktiv, WEITERE_NUTZERPREISE_GESPERRT, type WeitereNutzerpreiseVertrag } from '@/lib/trips/weitere-nutzerpreise'

// Review contract for the future column. Generated types still describe the installed schema.
type VorbereitetePreisDB = Database & { public: { Tables: { trip_items: {
  Update: { user_stay_price?: UnterkunftNutzerpreis | null; departure_time_zone?: string | null; arrival_time_zone?: string | null; price_origin?: string | null; price_as_of?: string | null }
  Insert: { departure_time_zone?: string | null; arrival_time_zone?: string | null; price_origin?: string | null; price_as_of?: string | null }
} } } }

function datenSpalten(kind: TripItemKind, daten?: ManuelleReisedaten, termine?: { startsOn?: string | null; endsOn?: string | null }) {
  if (!daten) return {}
  const v = reisedatenFuer(kind, daten, termine)
  return { price_amount: v.priceAmount, price_currency: v.priceCurrency,
    mobility_mode: v.mobilityMode, origin_name: v.originName, destination_name: v.destinationName,
    origin_place_id: v.originPlaceId, destination_place_id: v.destinationPlaceId,
    connection_ref: v.connectionRef, mobility_changes: v.mobilityChanges, mobility_evidence: v.mobilityEvidence,
    rental_supplier: v.rentalSupplier, vehicle_class: v.vehicleClass, transmission: v.transmission, rental_evidence: v.rentalEvidence }
}

const kennung = z.string().uuid()
const version = z.string().datetime({ offset: true })
const bearbeiten = z.object({ tripId: kennung, itemId: kennung, expectedVersion: version, aenderung: planAenderungSchema }).strict()
const READBACK_FEHLER = 'Der gespeicherte Nutzerpreis konnte nicht bestätigt werden. Bitte lade die Reise neu.'

function kontoNutzerpreisReadbackPruefen(
  zeile: Record<string, unknown> | null | undefined,
  erwartet: {
    userId: string
    tripId: string
    itemId: string
    kind: string
    priceAmount: number | null
    priceCurrency: string | null
    priceOrigin?: string | null
    priceAsOf?: string | null
    pruefeNachweis: boolean
    provider: string | null
    externalRef: string | null
    bookingUrl: string | null
    bookingStatus: string | null | undefined
    bookingSource: string | null | undefined
    bookingConfirmedAt: string | null | undefined
  },
) {
  if (!zeile) throw new Error(READBACK_FEHLER)
  const punkt = planpunktAus(zeile as Parameters<typeof planpunktAus>[0])
  if (
    zeile.user_id !== erwartet.userId
    || zeile.trip_id !== erwartet.tripId
    || punkt.id !== erwartet.itemId
    || punkt.kind !== erwartet.kind
    || punkt.priceAmount !== erwartet.priceAmount
    || punkt.priceCurrency !== erwartet.priceCurrency
    || !punkt.rowVersion
    || punkt.provider !== erwartet.provider
    || punkt.externalRef !== erwartet.externalRef
    || punkt.bookingUrl !== erwartet.bookingUrl
    || punkt.bookingStatus !== (erwartet.bookingStatus ?? 'unconfirmed')
    || (punkt.bookingSource ?? null) !== (erwartet.bookingSource ?? null)
    || (punkt.bookingConfirmedAt ?? null) !== (erwartet.bookingConfirmedAt ?? null)
  ) throw new Error(READBACK_FEHLER)
  if (erwartet.pruefeNachweis) {
    const gelesen = punkt as PlanpunktMitPreisnachweis
    if ((gelesen.priceOrigin ?? null) !== (erwartet.priceOrigin ?? null)
      || (gelesen.priceAsOf ?? null) !== (erwartet.priceAsOf ?? null)) {
      throw new Error(READBACK_FEHLER)
    }
  }
  return punkt
}

/** Uses the authenticated RLS client only. Row version is a SQL predicate, not a preflight promise. */
export async function accountPlanSchreiben(db: SupabaseClient<Database>, userId: string | null, art: 'anlegen' | 'bearbeiten', input: unknown, vertrag?: Preisvertrag, autofahrtvertrag?: Autofahrtvertrag, zeitzonenvertrag?: Endpunktzeitzonenvertrag, preiszeitpunktvertrag?: Preiszeitpunktvertrag, weitereNutzerpreiseVertrag?: WeitereNutzerpreiseVertrag) {
  if (!userId) throw new Error('Bitte melde dich an, um deine Reise zu speichern.')
  if (art === 'anlegen') {
    const v = neuePlanpunktNutzlastSchema.extend({ clientRef: kennung }).strict().parse(input)
    ortsbindungPruefen(v.reisedaten)
    if (v.kind !== 'flight') {
      manuellerInhaltSchema.parse({ kind: v.kind, title: v.title, note: v.note, startsOn: v.startsOn, startsAt: v.startsAt, endsOn: v.endsOn, endsAt: v.endsAt, reisedaten: v.reisedaten })
    } else if (v.startsOn || v.endsOn || v.endsAt || v.reisedaten) throw new Error('Bitte verwende die vorgesehene Detailansicht.')
    const day = await db.from('trip_days').select('id, stage_id').eq('id', v.dayId).eq('trip_id', v.tripId).eq('user_id', userId).maybeSingle()
    if (day.error || !day.data) throw new Error('Dieser Tag ist nicht verfügbar.')
    // Stable form request ID prevents duplicate creation after a lost response.
    autofahrtSchreibenPruefen(v.reisedaten?.mobilityMode, autofahrtvertrag)
    zeitzonenSchreibenPruefen(v.kind, v.departureTimeZone, v.arrivalTimeZone, zeitzonenvertrag)
    const angelegtPreis = v.nutzerpreis
      ? weitereNutzerpreisSchreibenPruefen({
        id: v.clientRef, dayId: v.dayId, stageId: day.data.stage_id, kind: v.kind, title: v.title, note: v.note,
        position: 1, startsOn: v.startsOn ?? null, startsAt: v.startsAt, endsOn: v.endsOn ?? null, endsAt: v.endsAt ?? null,
        priceAmount: null, priceCurrency: null, provider: null, externalRef: null, bookingUrl: null,
        bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null,
        mobilityMode: null, originPlaceId: null, destinationPlaceId: null, originName: null, destinationName: null,
        connectionRef: null, mobilityChanges: null, mobilityEvidence: null, rentalSupplier: null, vehicleClass: null,
        transmission: null, rentalEvidence: null,
      }, v.nutzerpreis, weitereNutzerpreiseVertrag)
      : null
    preisnachweisSchreibenPruefen(
      nachweisFuerWeitereNutzerpreise(v.kind) && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag) ? 'transfer' : v.kind,
      v.priceOrigin, v.priceAsOf, preiszeitpunktvertrag, {
      priceAmount: angelegtPreis?.priceAmount ?? v.reisedaten?.priceAmount ?? null,
      priceCurrency: angelegtPreis?.priceCurrency ?? v.reisedaten?.priceCurrency ?? null,
    })
    const nachweisSpalten = preisnachweisSchreibspalten(v.priceOrigin, v.priceAsOf, preiszeitpunktvertrag)
    const erwartetOrigin = Object.hasOwn(nachweisSpalten, 'price_origin')
      ? nachweisSpalten.price_origin ?? null
      : null
    const erwartetZeit = Object.hasOwn(nachweisSpalten, 'price_as_of')
      ? nachweisSpalten.price_as_of ?? null
      : null
    const values = { id: v.clientRef, trip_id: v.tripId, day_id: v.dayId, stage_id: day.data.stage_id,
      kind: v.kind, title: v.title, note: v.note, starts_on: v.startsOn ?? null,
      starts_at: v.startsAt, ends_on: v.endsOn ?? null, ends_at: v.endsAt ?? null, ...datenSpalten(v.kind, v.reisedaten, v),
      ...(angelegtPreis ? { price_amount: angelegtPreis.priceAmount, price_currency: angelegtPreis.priceCurrency } : {}),
      ...zeitzonenSchreibspalten(v.departureTimeZone, v.arrivalTimeZone, zeitzonenvertrag),
      ...nachweisSpalten }
    const existing = await db.from('trip_items').select('*').eq('id', v.clientRef).eq('trip_id', v.tripId).eq('user_id', userId).maybeSingle()
    if (existing.error) throw new Error('Der Speicherstand konnte nicht geprüft werden.')
    if (existing.data) {
      const row = planpunktAus(existing.data)
      if (row.dayId !== v.dayId || row.kind !== v.kind || row.title !== v.title || row.note !== v.note ||
        row.startsOn !== (v.startsOn ?? null) || row.startsAt !== v.startsAt || row.endsOn !== (v.endsOn ?? null) || row.endsAt !== (v.endsAt ?? null)) throw new Error(KONFLIKT)
      if (v.reisedaten && Object.entries(reisedatenFuer(v.kind, v.reisedaten, v)).some(([key, value]) => row[key as keyof typeof row] !== value)) throw new Error(KONFLIKT)
      if (angelegtPreis) {
        if (row.priceAmount !== angelegtPreis.priceAmount || row.priceCurrency !== angelegtPreis.priceCurrency) throw new Error(KONFLIKT)
        if (preiszeitpunktAktiv(preiszeitpunktvertrag)) {
          const gelesen = row as PlanpunktMitPreisnachweis
          if ((gelesen.priceOrigin ?? null) !== erwartetOrigin || (gelesen.priceAsOf ?? null) !== erwartetZeit) throw new Error(KONFLIKT)
        }
        return kontoNutzerpreisReadbackPruefen(existing.data as Record<string, unknown>, {
          userId, tripId: v.tripId, itemId: v.clientRef, kind: v.kind,
          priceAmount: angelegtPreis.priceAmount, priceCurrency: angelegtPreis.priceCurrency,
          priceOrigin: erwartetOrigin, priceAsOf: erwartetZeit,
          pruefeNachweis: preiszeitpunktAktiv(preiszeitpunktvertrag),
          provider: null, externalRef: null, bookingUrl: null,
          bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null,
        })
      }
      return row
    }
    const last = await db.from('trip_items').select('position').eq('trip_id', v.tripId).eq('day_id', v.dayId).order('position', { ascending: false }).limit(1)
    if (last.error) throw new Error('Der Tagesplan konnte nicht geprüft werden.')
    const write = await (db as SupabaseClient<VorbereitetePreisDB>).from('trip_items').insert({ ...values, position: Math.min((last.data?.[0]?.position ?? 0) + 1, 500) }).select('*').maybeSingle()
    if (write.error || !write.data) throw new Error('Der Punkt konnte nicht bestätigt gespeichert werden. Bitte versuche es erneut.')
    if (angelegtPreis) {
      return kontoNutzerpreisReadbackPruefen(write.data as Record<string, unknown>, {
        userId, tripId: v.tripId, itemId: v.clientRef, kind: v.kind,
        priceAmount: angelegtPreis.priceAmount, priceCurrency: angelegtPreis.priceCurrency,
        priceOrigin: erwartetOrigin, priceAsOf: erwartetZeit,
        pruefeNachweis: preiszeitpunktAktiv(preiszeitpunktvertrag),
        provider: null, externalRef: null, bookingUrl: null,
        bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null,
      })
    }
    return planpunktAus(write.data)
  }
  const v = bearbeiten.parse(input)
  const a = v.aenderung
  const preis = a.art === 'inhalt' ? a.inhalt.userStayPrice : undefined
  if (preis !== undefined && vertrag !== vorbereiteterPreisvertrag) throw new Error(PREIS_GESPERRT)
  let original: ReturnType<typeof planpunktAus> | undefined
  if (a.art === 'inhalt') {
    const lesen = await db.from('trip_items').select('*').eq('id', v.itemId).eq('trip_id', v.tripId).eq('user_id', userId).maybeSingle()
    if (lesen.error || !lesen.data) throw new Error(KONFLIKT)
    original = planpunktAus(lesen.data)
    if (original.rowVersion !== v.expectedVersion || !manuellBearbeitbar(original) || original.kind !== a.inhalt.kind) throw new Error(KONFLIKT)
    if (preis !== undefined && (lesen.data.user_id !== userId || lesen.data.trip_id !== v.tripId ||
      original.id !== v.itemId || !preisBearbeitbar(original) || lesen.data.booking_status !== 'unconfirmed' ||
      lesen.data.booking_source != null || lesen.data.booking_confirmed_at != null)) throw new Error(KONFLIKT)
    ortsbindungPruefen(a.inhalt.reisedaten, original)
    autofahrtOriginalschutzPruefen(original, autofahrtvertrag)
    autofahrtSchreibenPruefen(a.inhalt.reisedaten?.mobilityMode, autofahrtvertrag)
    zeitzonenSchreibenPruefen(original.kind, a.inhalt.departureTimeZone, a.inhalt.arrivalTimeZone, zeitzonenvertrag)
    const zielPreis = a.inhalt.nutzerpreis
      ? weitereNutzerpreisSchreibenPruefen(original, a.inhalt.nutzerpreis, weitereNutzerpreiseVertrag)
      : a.inhalt.reisedaten
        ? { priceAmount: a.inhalt.reisedaten.priceAmount, priceCurrency: a.inhalt.reisedaten.priceCurrency }
        : { priceAmount: original.priceAmount, priceCurrency: original.priceCurrency }
    preisnachweisSchreibenPruefen(
      nachweisFuerWeitereNutzerpreise(original.kind) && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag) ? 'transfer' : original.kind,
      a.inhalt.priceOrigin, a.inhalt.priceAsOf, preiszeitpunktvertrag, zielPreis)
    if (!weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag) && nachweisFuerWeitereNutzerpreise(original.kind)
      && (zielPreis.priceAmount !== original.priceAmount || zielPreis.priceCurrency !== original.priceCurrency)) {
      throw new Error('Eigene Gesamtpreise für Flüge und Aktivitäten können noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.')
    }
    if (nachweisFuerWeitereNutzerpreise(original.kind) && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag)) {
      weitereNutzerpreisNachweisbindungPruefen(original, zielPreis, preiszeitpunktvertrag)
    }
    if (!preiszeitpunktAktiv(preiszeitpunktvertrag) && a.inhalt.reisedaten) {
      const nachweis = original as PlanpunktMitPreisnachweis
      const neu = a.inhalt.reisedaten
      if ((nachweis.priceOrigin || nachweis.priceAsOf) && (neu.priceAmount !== original.priceAmount || neu.priceCurrency !== original.priceCurrency)) {
        throw new Error(PREISZEITPUNKT_GESPERRT)
      }
    }
  }
  if (a.dayId !== null) {
    kennung.parse(a.dayId)
    const day = await db.from('trip_days').select('id').eq('id', a.dayId).eq('trip_id', v.tripId).eq('user_id', userId).maybeSingle()
    if (day.error || !day.data) throw new Error('Dieser Tag ist nicht verfügbar.')
  }
  const values = { ...(preis !== undefined ? { user_stay_price: preis } : {}), day_id: a.dayId, ...(a.art === 'inhalt' ? {
    title: a.inhalt.title, note: a.inhalt.note, starts_on: a.inhalt.startsOn ?? null,
    starts_at: a.inhalt.startsAt, ends_on: a.inhalt.endsOn ?? null, ends_at: a.inhalt.endsAt ?? null,
    ...datenSpalten(a.inhalt.kind, a.inhalt.reisedaten, a.inhalt),
    ...(a.inhalt.nutzerpreis && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag)
      ? { price_amount: a.inhalt.nutzerpreis.priceAmount, price_currency: a.inhalt.nutzerpreis.priceCurrency }
      : {}),
    ...zeitzonenSchreibspalten(
      a.inhalt.departureTimeZone,
      a.inhalt.arrivalTimeZone,
      zeitzonenvertrag,
      original as PlanpunktMitEndpunktzeitzonen,
    ),
    ...preisnachweisSchreibspalten(
      a.inhalt.priceOrigin,
      a.inhalt.priceAsOf,
      preiszeitpunktvertrag,
      original as PlanpunktMitPreisnachweis,
      a.inhalt.nutzerpreis
        ? { priceAmount: a.inhalt.nutzerpreis.priceAmount, priceCurrency: a.inhalt.nutzerpreis.priceCurrency }
        : a.inhalt.reisedaten
          ? { priceAmount: a.inhalt.reisedaten.priceAmount, priceCurrency: a.inhalt.reisedaten.priceCurrency }
          : { priceAmount: original?.priceAmount ?? null, priceCurrency: original?.priceCurrency ?? null },
    ),
  } : {}) }
  const tabelle = (db as SupabaseClient<VorbereitetePreisDB>).from('trip_items')
  let query = tabelle.update(values).eq('id', v.itemId).eq('trip_id', v.tripId)
    .eq('user_id', userId).eq('updated_at', v.expectedVersion)
  if (a.art === 'inhalt') query = query.eq('kind', a.inhalt.kind).is('provider', null).is('external_ref', null).is('booking_url', null)
  if (a.art === 'inhalt' && ['stay', 'transfer', 'rental_car'].includes(a.inhalt.kind)) query = query.eq('booking_status', 'unconfirmed')
  if (preis !== undefined) query = query.is('price_amount', null).is('price_currency', null)
    .is('booking_source', null).is('booking_confirmed_at', null)
  if (a.art === 'inhalt' && a.inhalt.nutzerpreis) query = query.eq('booking_status', 'unconfirmed')
  const write = await query.select('*').maybeSingle()
  if (write.error || !write.data) throw new Error(KONFLIKT)
  let punkt = planpunktAus(write.data)
  if (a.art === 'inhalt' && a.inhalt.nutzerpreis && original) {
    const nachweisSpalten = preisnachweisSchreibspalten(
      a.inhalt.priceOrigin, a.inhalt.priceAsOf, preiszeitpunktvertrag,
      original as PlanpunktMitPreisnachweis,
      { priceAmount: a.inhalt.nutzerpreis.priceAmount, priceCurrency: a.inhalt.nutzerpreis.priceCurrency },
    )
    punkt = kontoNutzerpreisReadbackPruefen(write.data as Record<string, unknown>, {
      userId, tripId: v.tripId, itemId: v.itemId, kind: original.kind,
      priceAmount: a.inhalt.nutzerpreis.priceAmount, priceCurrency: a.inhalt.nutzerpreis.priceCurrency,
      priceOrigin: Object.hasOwn(nachweisSpalten, 'price_origin')
        ? nachweisSpalten.price_origin ?? null
        : ((original as PlanpunktMitPreisnachweis).priceOrigin ?? null),
      priceAsOf: Object.hasOwn(nachweisSpalten, 'price_as_of')
        ? nachweisSpalten.price_as_of ?? null
        : ((original as PlanpunktMitPreisnachweis).priceAsOf ?? null),
      pruefeNachweis: preiszeitpunktAktiv(preiszeitpunktvertrag),
      provider: original.provider, externalRef: original.externalRef, bookingUrl: original.bookingUrl,
      bookingStatus: original.bookingStatus, bookingSource: original.bookingSource, bookingConfirmedAt: original.bookingConfirmedAt,
    })
  }
  if (preis !== undefined && (
    write.data.user_id !== userId || write.data.trip_id !== v.tripId || punkt.id !== v.itemId ||
    !Object.hasOwn(write.data, 'user_stay_price') || !punkt.rowVersion || !preisBearbeitbar(punkt) ||
    write.data.booking_status !== 'unconfirmed' || write.data.booking_source != null || write.data.booking_confirmed_at != null ||
    JSON.stringify(punkt.userStayPrice ?? null) !== JSON.stringify(preis)
  )) throw new Error('Der gespeicherte Unterkunftspreis konnte nicht bestätigt werden. Bitte lade die Reise neu.')
  return punkt
}

/** Isolated account write for a manual flight total. Product actions omit the contract. */
export async function accountFlugPreisSchreiben(
  db: SupabaseClient<Database>,
  userId: string | null,
  input: unknown,
  weitereNutzerpreiseVertrag?: WeitereNutzerpreiseVertrag,
  preiszeitpunktvertrag?: Preiszeitpunktvertrag,
) {
  if (!userId) throw new Error('Bitte melde dich an, um deine Reise zu speichern.')
  if (!weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag)) throw new Error(WEITERE_NUTZERPREISE_GESPERRT)
  const v = z.object({
    tripId: kennung,
    itemId: kennung,
    expectedVersion: version,
    priceAmount: z.number().finite().min(0).nullable(),
    priceCurrency: z.string().regex(/^[A-Z]{3}$/).nullable(),
    priceOrigin: z.string().max(40).nullable().optional(),
    priceAsOf: z.string().max(64).nullable().optional(),
  }).strict().parse(input)
  const lesen = await db.from('trip_items').select('*').eq('id', v.itemId).eq('trip_id', v.tripId).eq('user_id', userId).maybeSingle()
  if (lesen.error || !lesen.data) throw new Error(KONFLIKT)
  const original = planpunktAus(lesen.data)
  if (original.rowVersion !== v.expectedVersion || !nutzerpreisBearbeitbar(original) || original.kind !== 'flight') throw new Error(KONFLIKT)
  const preis = weitereNutzerpreisSchreibenPruefen(original, { priceAmount: v.priceAmount, priceCurrency: v.priceCurrency }, weitereNutzerpreiseVertrag)
  weitereNutzerpreisNachweisbindungPruefen(original, preis, preiszeitpunktvertrag)
  preisnachweisSchreibenPruefen('transfer', v.priceOrigin, v.priceAsOf, preiszeitpunktvertrag, preis)
  const nachweisSpalten = preisnachweisSchreibspalten(v.priceOrigin, v.priceAsOf, preiszeitpunktvertrag, original as PlanpunktMitPreisnachweis, preis)
  const values = {
    price_amount: preis.priceAmount,
    price_currency: preis.priceCurrency,
    ...nachweisSpalten,
  }
  const write = await (db as SupabaseClient<VorbereitetePreisDB>).from('trip_items').update(values)
    .eq('id', v.itemId).eq('trip_id', v.tripId).eq('user_id', userId).eq('updated_at', v.expectedVersion)
    .eq('kind', 'flight').eq('booking_status', 'unconfirmed').is('provider', null).is('external_ref', null).is('booking_url', null)
    .select('*').maybeSingle()
  if (write.error || !write.data) throw new Error(KONFLIKT)
  const erwartetOrigin = Object.hasOwn(nachweisSpalten, 'price_origin')
    ? nachweisSpalten.price_origin ?? null
    : ((original as PlanpunktMitPreisnachweis).priceOrigin ?? null)
  const erwartetZeit = Object.hasOwn(nachweisSpalten, 'price_as_of')
    ? nachweisSpalten.price_as_of ?? null
    : ((original as PlanpunktMitPreisnachweis).priceAsOf ?? null)
  return kontoNutzerpreisReadbackPruefen(write.data as Record<string, unknown>, {
    userId, tripId: v.tripId, itemId: v.itemId, kind: 'flight',
    priceAmount: preis.priceAmount, priceCurrency: preis.priceCurrency,
    priceOrigin: erwartetOrigin, priceAsOf: erwartetZeit,
    pruefeNachweis: preiszeitpunktAktiv(preiszeitpunktvertrag),
    provider: original.provider, externalRef: original.externalRef, bookingUrl: original.bookingUrl,
    bookingStatus: original.bookingStatus, bookingSource: original.bookingSource, bookingConfirmedAt: original.bookingConfirmedAt,
  })
}
