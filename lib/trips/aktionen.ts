// lib/trips/aktionen.ts
//
// Die schreibenden Vorgänge an einer Reise im Konto.
//
// Server Actions sind eigene Eintrittspunkte: Kein Layout und keine Middleware
// schützt sie. Jede Funktion hier holt sich die Identität deshalb selbst über
// `auth.getUser()` – nicht über `auth.getSession()`, die auf dem Server nur den
// Cookie wiedergibt, ohne die Signatur zu prüfen.
//
// Der Zugriff läuft über den Anon-Key und damit als `authenticated`. Es gibt
// keinen `eq('user_id', …)`-Filter und keine Service-Role: Die Policies aus
// `20260817120000_reiseschema.sql` sind die Durchsetzung, dieses Modul ist der
// Aufrufer. Ein Löschvorgang auf eine fremde Kennung trifft null Zeilen,
// ein Schreibvorgang scheitert – beides ohne Zutun dieses Codes.
//
// Jede Eingabe läuft durch ein Zod-Schema, bevor sie die Datenbank erreicht.
// Der Aufrufer ist ein Client, auch wenn der Aufruf wie ein Funktionsaufruf
// aussieht: Eine Server Action ist ein öffentlicher HTTP-Endpunkt.
//
// Rückgabe ist immer ein Ergebnis und keine Ausnahme. Eine geworfene Ausnahme
// erreicht den Browser in der Produktion als „An error occurred in the Server
// Components render" – ein Satz, der niemandem sagt, was zu tun ist.
//
// Der Aufruf von `public.reise_anlegen()` selbst steht seit Phase 2.1 in
// `lib/trips/anlegen.ts`: Der Reisevorschlag ist ein dritter Anlass, aus dem eine
// Reise entsteht, und alle drei sollen durch dieselbe Prüfung und dieselbe
// Fehlerübersetzung laufen.

'use server'

import { allePlanpunkte } from './trip-plan-integrated/manual'
import { accountPlanSchreiben } from '@/lib/trips/trip-plan-integrated/account-write'
import { reiseLaden } from '@/lib/trips/daten'
import type { Trip } from '@/types/trips'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { ORT_SPALTEN, ortAusZeile, type OrtZeile } from '@/lib/places/abbildung'
import { reiseorteBestaetigen } from '@/lib/places/aktionen'
import { istOrtId } from '@/lib/places/domain'
import { ORT_MELDUNG, ortAusBestand } from '@/lib/places/pruefen'
import { zweiterFaktorFehlt } from '@/lib/auth/zweiter-faktor-pflicht'
import { createServerActionClient } from '@/lib/supabase/server'
import { flughafenReferenzLesen } from '@/lib/route/flughafen-lesen'
import { istManuellerFlug, manuelleFlugRouteBauen } from '@/lib/trips/flug-manuell'
import { itineraryAusMetadata } from '@/lib/route/metadata'
import {
  FLUGNUMMER_GESPERRT,
  flugnummernAnwenden,
  type Flugnummernvertrag,
} from '@/lib/trips/flugnummer-segment'
import type { Json } from '@/types/supabase'
import { createKontoTage, createZieleGraph } from '@/lib/trips/create-stages'
import { flugsegmenteBegrenzen, rohEingabeBegrenzen } from '@/lib/trips/input-resource-bounds'
import {
  NICHT_ANGEMELDET,
  konto,
  meldungAus,
  reiseAusNutzlastAnlegen,
  type Aktionsergebnis,
} from '@/lib/trips/anlegen'
import {
  ersteMeldung,
  flugRouteManuellSchema,
  neueReiseSchema,
  reiseNutzlastSchema,
  unterkunftZeitraumSchema,
  type ReiseNutzlast,
} from '@/lib/trips/schema'
import { istManuelleUnterkunft } from '@/lib/trips/unterkunft-manuell'

/**
 * Nur eine frische, lesende Auth-Entscheidung für den bestehenden Create-Weg.
 * `getSession` darf ausschliesslich das FEHLEN einer Sitzung feststellen.
 * Ein positives Konto wird zwingend durch `getUser()` am Auth-Server geprüft;
 * Netzwerk-/Refreshfehler werden niemals als Gast klassifiziert.
 * Keine Benutzer-ID, kein Token und keine Datenbankänderung verlassen die Action.
 */
export async function reiseCreateSitzungsstandLesen(): Promise<'konto' | 'gast' | 'unbekannt'> {
  try {
    const client = await createServerActionClient()
    const { data: sessionData, error: sessionError } = await client.auth.getSession()
    if (sessionError) return 'unbekannt'
    if (!sessionData.session) return 'gast'
    const { data: userData, error: userError } = await client.auth.getUser()
    if (userData.user && (await zweiterFaktorFehlt(client.auth, userData.user))) return 'unbekannt'
    return !userError && userData.user ? 'konto' : 'unbekannt'
  } catch {
    return 'unbekannt'
  }
}

/**
 * Legt eine Reise aus dem Formular unter /planen an.
 *
 * Die Tage entstehen serverseitig aus dem Zeitraum – dieselbe Aufteilung, die
 * ein Gast im Browser bekommt (`lib/trips/tage.ts`). Sie vom Client zu
 * übernehmen hiesse, ihm die Struktur der Reise zu überlassen.
 */
export async function reiseAnlegen(eingabe: unknown): Promise<Aktionsergebnis<string>> {
  const grenze = rohEingabeBegrenzen(eingabe)
  if (!grenze.ok) return { ok: false, meldung: grenze.meldung }

  const geprueft = neueReiseSchema.safeParse(eingabe)
  if (!geprueft.success) return { ok: false, meldung: ersteMeldung(geprueft.error) }

  const reise = geprueft.data
  const orte = await reiseorteBestaetigen({
    zielId: reise.destinationPlaceId,
    abreiseId: reise.originPlaceId,
    weitereZielIds: reise.weitereDestinationPlaceIds,
  })
  if (!orte.ok) return orte

  let graph
  try {
    graph = createZieleGraph(
      [orte.ziel, ...orte.weitereZiele],
      { startDate: reise.startDate, endDate: reise.endDate },
      reise.dayAllocation ?? null,
    )
  } catch (fehler) {
    return {
      ok: false,
      meldung: fehler instanceof Error ? fehler.message : 'Die Tageszuordnung ist ungültig.',
    }
  }

  return reiseAusNutzlastAnlegen({
    client_ref: reise.clientRef,
    title: graph.title,
    origin: orte.abreise.name,
    origin_place_id: orte.abreise.id,
    start_date: reise.startDate,
    end_date: reise.endDate,
    travellers: reise.travellers,
    currency: reise.currency,
    budget_amount: reise.budgetAmount,
    pace: reise.pace,
    interests: reise.interests,
    travel_wish: reise.travelWish,
    stages: graph.stages.map((etappe) => ({
      position: etappe.position,
      name: etappe.name,
      country_code: etappe.countryCode,
      arrival_date: etappe.arrivalDate,
      departure_date: etappe.departureDate,
      latitude: etappe.latitude,
      longitude: etappe.longitude,
      place_id: etappe.placeId,
    })),
    days: createKontoTage(graph, {
      startDate: reise.startDate,
      endDate: reise.endDate,
    }),
    ungeplante: [],
    day_stage_assignment_mode: graph.assignmentMode,
  })
}

/**
 * Übernimmt eine Gastreise aus dem Browser ins Konto.
 *
 * Der Aufruf darf beliebig oft geschehen: Über `trips.client_ref` ergibt
 * dieselbe Gastreise pro Konto genau eine Reise. Reload, Retry, doppelter
 * Request und ein zweiter Login liefern deshalb dieselbe Kennung zurück, und
 * der Browser räumt seinen Entwurf erst weg, wenn er sie gesehen hat.
 */
async function nutzlastOrtePruefen(nutzlast: ReiseNutzlast): Promise<Aktionsergebnis<null>> {
  const originId = nutzlast.origin_place_id
  const zielIds = nutzlast.stages
    .map((etappe) => etappe.place_id)
    .filter((id): id is string => Boolean(id))
  if (!originId && zielIds.length === 0) return { ok: true, wert: null }

  const eindeutig = [...new Set([originId, ...zielIds].filter((id): id is string => Boolean(id && istOrtId(id))))]
  if (eindeutig.length === 0) return { ok: false, meldung: ORT_MELDUNG.idUngueltig }

  const { data, error } = await (await createServerActionClient())
    .from('places')
    .select(ORT_SPALTEN)
    .in('id', eindeutig)
  if (error || !data) return { ok: false, meldung: ORT_MELDUNG.idUngueltig }

  const bestand = data
    .map((zeile) => ortAusZeile(zeile as OrtZeile))
    .filter((ort): ort is NonNullable<typeof ort> => ort !== null)

  if (originId && !ortAusBestand(bestand, originId, 'abreise')) {
    return { ok: false, meldung: ORT_MELDUNG.abreiseUnbekannt }
  }
  for (const id of zielIds) {
    if (!ortAusBestand(bestand, id, 'ziel')) {
      return { ok: false, meldung: ORT_MELDUNG.zielUnbekannt }
    }
  }
  return { ok: true, wert: null }
}

export async function gastreiseUebernehmen(nutzlast: unknown): Promise<Aktionsergebnis<string>> {
  const grenze = rohEingabeBegrenzen(nutzlast)
  if (!grenze.ok) return { ok: false, meldung: grenze.meldung }

  const geprueft = reiseNutzlastSchema.safeParse(nutzlast)
  if (!geprueft.success) return { ok: false, meldung: ersteMeldung(geprueft.error) }

  const orte = await nutzlastOrtePruefen(geprueft.data)
  if (!orte.ok) return orte

  return reiseAusNutzlastAnlegen(geprueft.data)
}

/** Hängt einen Planpunkt an einen Tag einer Reise im Konto. */
export async function planpunktAnlegen(eingabe: unknown): Promise<Aktionsergebnis<Trip>> {
  return planSchreiben('anlegen', eingabe)
}

export async function planpunktBearbeiten(eingabe: unknown): Promise<Aktionsergebnis<Trip>> {
  return planSchreiben('bearbeiten', eingabe)
}

async function planSchreiben(art: 'anlegen' | 'bearbeiten', eingabe: unknown): Promise<Aktionsergebnis<Trip>> {
  try {
    const { supabase, benutzerId } = await konto()
    if (!benutzerId) return { ok: false, meldung: NICHT_ANGEMELDET }
    const punkt = await accountPlanSchreiben(supabase, benutzerId, art, eingabe)
    const tripId = z.object({ tripId: z.string().guid() }).parse(eingabe).tripId
    const gelesen = await reiseLaden(tripId)
    const graph = gelesen.zeilen?.[0]
    const readback = graph && allePlanpunkte(graph).find(item => item.id === punkt.id)
    if (gelesen.problem || !graph || !readback || readback.rowVersion !== punkt.rowVersion ||
        JSON.stringify(readback.userStayPrice) !== JSON.stringify(punkt.userStayPrice)) {
      return { ok: false, meldung: 'Die Änderung wurde geschrieben, der aktuelle Stand konnte aber nicht bestätigt werden. Bitte lade die Reise neu; ein erneuter Versuch legt keinen zweiten Punkt an.' }
    }
    // The force-dynamic trip routes read fresh data. Return only confirmed data here;
    // the caller refreshes its current URL without replaying the action's old RSC tree.
    return { ok: true, wert: graph }
  } catch (error) {
    return { ok: false, meldung: error instanceof z.ZodError ? ersteMeldung(error)
      : error instanceof Error ? error.message : 'Der Planpunkt konnte nicht gespeichert werden.' }
  }
}

const kennungenSchema = z.object({
  tripId: z.string().guid(),
  itemId: z.string().guid(),
})

const buchungsstatusSchema = kennungenSchema.extend({
  gebucht: z.boolean(),
})

const flugRouteManuellNutzlastSchema = flugRouteManuellSchema.extend(kennungenSchema.shape)

/** Enger Manual-only-Route-Schreibweg; RLS bleibt die Ownership-Grenze. */
export async function flugRouteManuellSetzen(eingabe: unknown, flugnummernvertrag?: Flugnummernvertrag): Promise<Aktionsergebnis<null>> {
  const grenze = flugsegmenteBegrenzen(eingabe)
  if (!grenze.ok) return { ok: false, meldung: grenze.meldung }
  const geprueft = flugRouteManuellNutzlastSchema.safeParse(eingabe)
  if (!geprueft.success) return { ok: false, meldung: ersteMeldung(geprueft.error) }
  const fehlertext = 'Die Flugroute konnte nicht gespeichert werden. Bitte prüfe deine Angaben oder versuche es erneut.'
  try {
    const { supabase, benutzerId } = await konto()
    if (!benutzerId) return { ok: false, meldung: NICHT_ANGEMELDET }
    const { tripId, itemId, segments } = geprueft.data
    const { data, error: lesefehler, status: lesestatus } = await supabase
      .from('trip_items')
      .select('id, kind, provider, external_ref, booking_url, metadata')
      .eq('id', itemId)
      .eq('trip_id', tripId)
      .maybeSingle()
    if (lesefehler) return { ok: false, meldung: meldungAus({ ...lesefehler, message: fehlertext }, lesestatus) }
    if (!data) return { ok: false, meldung: 'Dieser Planpunkt ist unbekannt.' }
    if (!istManuellerFlug({ kind: data.kind, provider: data.provider, externalRef: data.external_ref, bookingUrl: data.booking_url })) {
      return { ok: false, meldung: 'Nur manuelle Flüge können hier eine Flugroute erhalten.' }
    }
    const codes = [...new Set(segments.flatMap((segment) => [segment.origin, segment.destination]))]
    const refs = await flughafenReferenzLesen(codes, supabase)
    if (codes.some((code) => !Object.hasOwn(refs, code))) {
      return { ok: false, meldung: 'Mindestens ein Flughafen konnte nicht bestätigt werden. Bitte prüfe die IATA-Codes oder versuche es später erneut.' }
    }
    const route = manuelleFlugRouteBauen(segments, refs)
    if (!route || !data.metadata || typeof data.metadata !== 'object' || Array.isArray(data.metadata)) {
      return { ok: false, meldung: fehlertext }
    }
    let routeItinerary
    try {
      routeItinerary = flugnummernAnwenden(itineraryAusMetadata(data.metadata), route.routeItinerary, segments, flugnummernvertrag)
    } catch (fehler) {
      return { ok: false, meldung: fehler instanceof Error ? fehler.message : FLUGNUMMER_GESPERRT }
    }
    const { data: geschrieben, error, status } = await supabase
      .from('trip_items')
      .update({
        metadata: { ...data.metadata, routeItinerary: routeItinerary as unknown as Json },
        starts_on: route.startsOn,
        starts_at: route.startsAt,
        ends_on: route.endsOn,
        ends_at: route.endsAt,
      })
      .eq('id', itemId)
      .eq('trip_id', tripId)
      .eq('kind', 'flight')
      .is('provider', null)
      .is('external_ref', null)
      .is('booking_url', null)
      // Keine zwischenzeitlich ergänzten, fachfremden Metadata überschreiben.
      .eq('metadata', JSON.stringify(data.metadata))
      .select('id')
      .maybeSingle()
    if (error) return { ok: false, meldung: meldungAus({ ...error, message: fehlertext }, status) }
    if (!geschrieben) return { ok: false, meldung: 'Der Flug hat sich inzwischen geändert. Bitte lade die Reise neu.' }
    revalidatePath(`/reisen/${tripId}`)
    revalidatePath('/reisen')
    return { ok: true, wert: null }
  } catch {
    return { ok: false, meldung: fehlertext }
  }
}

/** Ändert ausschliesslich die Kalendertage einer manuellen Unterkunft. */
export async function unterkunftZeitraumSetzen(eingabe: unknown): Promise<Aktionsergebnis<null>> {
  const kennungen = kennungenSchema.safeParse(eingabe)
  if (!kennungen.success) return { ok: false, meldung: 'Dieser Planpunkt ist unbekannt.' }
  const zeitraum = unterkunftZeitraumSchema.safeParse(eingabe)
  if (!zeitraum.success) return { ok: false, meldung: ersteMeldung(zeitraum.error) }

  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { ok: false, meldung: NICHT_ANGEMELDET }
  const { tripId, itemId } = kennungen.data

  const { data, error: lesefehler, status: lesestatus } = await supabase
    .from('trip_items')
    .select('id, kind, provider, external_ref, booking_url')
    .eq('id', itemId)
    .eq('trip_id', tripId)
    .maybeSingle()
  if (lesefehler) return { ok: false, meldung: meldungAus(lesefehler, lesestatus) }
  if (!data) return { ok: false, meldung: 'Dieser Planpunkt ist unbekannt.' }
  if (!istManuelleUnterkunft({
    kind: data.kind, provider: data.provider, externalRef: data.external_ref, bookingUrl: data.booking_url,
  })) return { ok: false, meldung: 'Nur manuelle Unterkünfte können hier einen Zeitraum erhalten.' }

  const { data: geschrieben, error, status } = await supabase
    .from('trip_items')
    .update({ starts_on: zeitraum.data.startsOn, ends_on: zeitraum.data.endsOn })
    .eq('id', itemId)
    .eq('trip_id', tripId)
    // Die Vorprüfung darf bei konkurrierender Änderung keine Providerdaten freigeben.
    .eq('kind', 'stay')
    .is('provider', null)
    .is('external_ref', null)
    .is('booking_url', null)
    .select('id')
    .maybeSingle()
  if (error) return { ok: false, meldung: meldungAus(error, status) }
  if (!geschrieben) return { ok: false, meldung: 'Die Unterkunft hat sich inzwischen geändert. Bitte lade die Reise neu.' }

  revalidatePath(`/reisen/${tripId}`)
  revalidatePath('/reisen')
  return { ok: true, wert: null }
}

/** Nimmt einen Planpunkt aus einer Reise im Konto. */
export async function planpunktEntfernen(eingabe: unknown): Promise<Aktionsergebnis<null>> {
  const geprueft = kennungenSchema.safeParse(eingabe)
  if (!geprueft.success) return { ok: false, meldung: 'Dieser Planpunkt ist unbekannt.' }

  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { ok: false, meldung: NICHT_ANGEMELDET }

  const { error, status } = await supabase
    .from('trip_items')
    .delete()
    .eq('id', geprueft.data.itemId)
    .eq('trip_id', geprueft.data.tripId)

  if (error) return { ok: false, meldung: meldungAus(error, status) }

  revalidatePath(`/reisen/${geprueft.data.tripId}`)
  revalidatePath('/reisen')
  return { ok: true, wert: null }
}

/**
 * Setzt oder korrigiert den manuellen Buchungsstatus eines Flug-, Stay-, Transfer- oder Mietwagen-Punkts.
 *
 * Kein Service-Role-Weg. RLS prüft das Eigentum. Die Quelle ist immer `user`;
 * der Client kann keine Provider-Bestätigung behaupten.
 */
export async function planpunktBuchungsstatusSetzen(eingabe: unknown): Promise<Aktionsergebnis<null>> {
  const geprueft = buchungsstatusSchema.safeParse(eingabe)
  if (!geprueft.success) return { ok: false, meldung: 'Dieser Planpunkt ist unbekannt.' }

  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { ok: false, meldung: NICHT_ANGEMELDET }

  const { data, error: lesefehler, status: lesestatus } = await supabase
    .from('trip_items')
    .select('id, kind')
    .eq('id', geprueft.data.itemId)
    .eq('trip_id', geprueft.data.tripId)
    .maybeSingle()

  if (lesefehler) return { ok: false, meldung: meldungAus(lesefehler, lesestatus) }
  if (!data) return { ok: false, meldung: 'Dieser Planpunkt ist unbekannt.' }
  if (data.kind !== 'flight' && data.kind !== 'stay' && data.kind !== 'transfer' && data.kind !== 'rental_car') {
    return { ok: false, meldung: 'Nur Flüge, Unterkünfte, Verbindungen und Mietwagen können als gebucht markiert werden.' }
  }

  const gebucht = geprueft.data.gebucht
  const { error, status } = await supabase
    .from('trip_items')
    .update({
      booking_status: gebucht ? 'booked' : 'unconfirmed',
      booking_source: gebucht ? 'user' : null,
      booking_confirmed_at: gebucht ? new Date().toISOString() : null,
    })
    .eq('id', geprueft.data.itemId)
    .eq('trip_id', geprueft.data.tripId)

  if (error) return { ok: false, meldung: meldungAus(error, status) }

  revalidatePath(`/reisen/${geprueft.data.tripId}`)
  revalidatePath('/reisen')
  return { ok: true, wert: null }
}

/**
 * Löscht eine Reise des angemeldeten Kontos.
 *
 * Etappen, Tage und Planpunkte gehen über `on delete cascade` mit. Das ist die
 * Erwartung an eine gelöschte Reise und nicht eine Abkürzung: Ein Reisetag ohne
 * seine Reise hat keine Bedeutung.
 */
export async function reiseLoeschen(eingabe: unknown): Promise<Aktionsergebnis<null>> {
  const geprueft = z.string().guid().safeParse(eingabe)
  if (!geprueft.success) return { ok: false, meldung: 'Diese Reise ist unbekannt.' }

  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { ok: false, meldung: NICHT_ANGEMELDET }

  const { error, status } = await supabase.from('trips').delete().eq('id', geprueft.data)

  if (error) return { ok: false, meldung: meldungAus(error, status) }

  revalidatePath('/reisen')
  return { ok: true, wert: null }
}
