'use server'

import type { Leseantwort } from '@/lib/api/datenbank-lesen'
import { aenderungAlsNutzlast } from '@/lib/reiseaenderung/nutzlast'
import { konto } from '@/lib/trips/anlegen'
import { accountGraphLesen } from '@/lib/trips/account-graph-read'
import { graphZeileZuReise, istKontoKennung, reiseLaden, type GraphZeile } from '@/lib/trips/daten'
import { TRIP_GRAPH_SELECT_KANONISCH, TRIP_GRAPH_SELECT_LEGACY } from '@/lib/trips/foundation-e-select'
import type { Json } from '@/types/supabase'
import type { Trip } from '@/types/trips'
import { positionenSpeichern } from './auftrag'

/** Nur im vorbereiteten Verbraucher. Jede Anfrage ermittelt ihre Sitzung neu. */
export async function kontoFolgeLesen(id: string) {
  if (typeof id !== 'string' || !istKontoKennung(id) || !(await konto()).benutzerId) return null
  const gelesen = await reiseLaden(id)
  if (gelesen.problem) throw new Error('Die Kontoreise ist gerade nicht lesbar.')
  return gelesen.zeilen[0] ?? null
}

type Punkt = { id: string; position: number; kind: string; day_id: string | null }
type Tag = { id: string; items: Punkt[] }

/** Die allgemeine RPC schreibt den ganzen Reisegraphen. Die Anzeige ergänzt
 * Etappen und kürzt Zeiten auf Minuten. Diese Werte dürfen niemals die
 * tatsächlichen Zeilen ersetzen. Unvollständige Eingaben bleiben gesperrt. */
function positionsNutzlast(zeile: GraphZeile, graph: Trip, mutation: string, revision: number): Json | null {
  const { trip_items: punkte, trip_days: tage, trip_stages: etappen } = zeile
  if (!punkte || !tage || !etappen || punkte.length >= 1000 || !zeile.interests) return null
  const original = new Map(punkte.map(p => [p.id, p]))
  const tageNachId = new Map(tage.map(t => [t.id, t]))
  const paket = aenderungAlsNutzlast(graph, mutation, revision) as {
    days: Tag[]; ungeplante: Punkt[]; interests: string[]; pace: string; stages: { id: string }[]
  }
  // SQL bildet array_agg(distinct ...) und trimmt optionale Zeichenketten.
  // Bei einem verlustbehafteten Rundlauf darf keine Sortierung schreiben.
  const verlust = (s: string | null) => s !== null && (!s || s.trim() !== s)
  if (zeile.pace !== paket.pace || JSON.stringify(zeile.interests) !== JSON.stringify([...new Set(paket.interests)].sort())
    || [zeile.origin, zeile.title, zeile.travel_wish, zeile.origin_place_id ?? null].some(verlust)
    || etappen.some(e => verlust(e.name) || verlust(e.place_id ?? null) || verlust(e.country_code)
      || (e.country_code && e.country_code !== e.country_code.toUpperCase()))
    || tage.some(t => verlust(t.title)) || punkte.some(p => verlust(p.note) || verlust(p.title))
    || original.size !== punkte.length || paket.days.length !== tage.length || paket.stages.length !== etappen.length
    || paket.days.reduce((summe, t) => summe + t.items.length, paket.ungeplante.length) !== punkte.length) return null

  // Numerische Rohwerte können PostgREST als Zeichenketten verlassen.
  Object.assign(paket, { budget_amount: zeile.budget_amount })
  for (const etappe of paket.stages) {
    const alt = etappen.find(e => e.id === etappe.id)
    if (!alt) return null
    Object.assign(etappe, { latitude: alt.latitude, longitude: alt.longitude })
  }
  for (const tag of paket.days) {
    const alt = tageNachId.get(tag.id)
    if (!alt) return null
    Object.assign(tag, { stage_id: alt.stage_id })
  }
  for (const p of [...paket.days.flatMap(t => t.items), ...paket.ungeplante]) {
    const alt = original.get(p.id)
    if (!alt || alt.kind !== p.kind || alt.day_id !== p.day_id) return null
    // reise_aendern setzt kind auch bei unverändertem Flug. Dadurch würde der
    // UPDATE OF kind-Trigger eine vorhandene Route erneut kanonisieren.
    if (alt.kind === 'flight' && (!alt.metadata || typeof alt.metadata !== 'object'
      || Array.isArray(alt.metadata) || 'routeItinerary' in alt.metadata)) return null
    // Bei gleicher Positionsnummer würde das Konto nach created_at neu sortieren.
    if (alt.position !== p.position && punkte.some(q => q.day_id === alt.day_id &&
        q.id !== alt.id && q.position === alt.position)) return null
    Object.assign(p, { stage_id: alt.stage_id, starts_on: alt.starts_on, starts_at: alt.starts_at,
      ends_on: alt.ends_on, ends_at: alt.ends_at, title: alt.title, note: alt.note })
  }
  return paket
}

export async function kontoFolgeSpeichern(wunsch: unknown) {
  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { konflikt: true }
  let original: GraphZeile | null = null
  return positionenSpeichern(wunsch, {
    async lesen(id) {
      if (!istKontoKennung(id)) return null
      // Derselbe RLS-Client für die vollständige Lesung und die Transaktion.
      const lesen = (auswahl: string) => supabase.from('trips').select(auswahl).eq('id', id).limit(1) as unknown as PromiseLike<Leseantwort<GraphZeile>>
      const gelesen = await accountGraphLesen({
        kanonisch: () => lesen(TRIP_GRAPH_SELECT_KANONISCH),
        fallback: () => lesen(TRIP_GRAPH_SELECT_LEGACY),
        mapper: zeile => zeile,
      })
      if (gelesen.problem) return null
      original = gelesen.zeilen[0] ?? null
      return original ? graphZeileZuReise(original) : null
    },
    async schreiben(graph, mutation, revision) {
      const paket = original && positionsNutzlast(original, graph, mutation, revision)
      if (!paket) return { konflikt: true, bestandGesperrt: true }
      const { error } = await supabase.rpc('reise_aendern', { _aenderung: paket })
      if (error && !['P0001', '42501', '22023'].includes(error.code)) throw new Error('Speicherantwort unklar.')
      return { konflikt: !!error }
    },
  })
}
