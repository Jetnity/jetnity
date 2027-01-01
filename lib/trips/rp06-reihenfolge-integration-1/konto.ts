'use server'

import type { Leseantwort } from '@/lib/api/datenbank-lesen'
import { konto } from '@/lib/trips/anlegen'
import { accountGraphLesen } from '@/lib/trips/account-graph-read'
import { graphZeileZuReise, istKontoKennung, reiseLaden, type GraphZeile } from '@/lib/trips/daten'
import { TRIP_GRAPH_SELECT_KANONISCH, TRIP_GRAPH_SELECT_LEGACY } from '@/lib/trips/foundation-e-select'
import type { Json } from '@/types/supabase'
import { positionenSpeichern } from './auftrag'

/** Nur im vorbereiteten Verbraucher. Jede Anfrage ermittelt ihre Sitzung neu. */
export async function kontoFolgeLesen(id: string) {
  if (typeof id !== 'string' || !istKontoKennung(id) || !(await konto()).benutzerId) return null
  const gelesen = await reiseLaden(id)
  if (gelesen.problem) throw new Error('Die Kontoreise ist gerade nicht lesbar.')
  return gelesen.zeilen[0] ?? null
}

// Der SQL-Kandidat ist lokal und fehlt absichtlich im generierten Hosted-Schema.
type Positionsclient = {
  rpc(name: 'reise_tagespositionen_v1', args: { _auftrag: Json }): PromiseLike<{ error: { code: string } | null }>
}

export async function kontoFolgeSpeichern(wunsch: unknown) {
  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { konflikt: true }
  return positionenSpeichern(wunsch, {
    konto: true,
    async lesen(id) {
      if (!istKontoKennung(id)) return null
      // Derselbe RLS-Client für die vollständige Lesung und die Transaktion.
      const lesen = (auswahl: string) => supabase.from('trips').select(auswahl).eq('id', id).limit(1) as unknown as PromiseLike<Leseantwort<GraphZeile>>
      const gelesen = await accountGraphLesen({
        kanonisch: () => lesen(TRIP_GRAPH_SELECT_KANONISCH),
        fallback: () => lesen(TRIP_GRAPH_SELECT_LEGACY),
        mapper: zeile => zeile,
      })
      const original = gelesen.zeilen?.[0]
      if (!original?.trip_days || !original.trip_stages || !original.trip_items || original.trip_items.length >= 1000) return null
      return graphZeileZuReise(original)
    },
    async schreiben(paket) {
      const client = supabase as unknown as Positionsclient
      const { error } = await client.rpc('reise_tagespositionen_v1', { _auftrag: paket })
      if (error && !['P0001', '42501', '22023', '22P02', '55P03', '40001', '40P01', 'PGRST202', '42883'].includes(error.code)) {
        throw new Error('Speicherantwort unklar.')
      }
      return { konflikt: !!error }
    },
  })
}
