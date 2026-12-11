import 'server-only'

import { createServerComponentClient } from '@/lib/supabase/server'

/** Gilt nur für die Darstellung. Vor jedem Anlegen wird das Schreibziel erneut geprüft. */
export async function einstiegSitzungLesen(): Promise<'konfiguration_fehlt' | 'gast' | 'konto' | 'unbekannt'> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return 'konfiguration_fehlt'
  }
  try {
    const client = await createServerComponentClient()
    const { data, error } = await client.auth.getSession()
    if (error || !data || data.session === undefined) return 'unbekannt'
    if (data.session === null) return 'gast'

    const user = await client.auth.getUser()
    return !user.error && user.data.user?.id ? 'konto' : 'unbekannt'
  } catch {
    return 'unbekannt'
  }
}
