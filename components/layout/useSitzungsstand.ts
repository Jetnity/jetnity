'use client'

import { useEffect, useState } from 'react'

import { standAusSitzung, type Sitzungsstand } from '@/lib/auth/oeffentliche-navigation'
import { createBrowserClient } from '@/lib/supabase/client'

/**
 * Sitzung aus derselben Cookie-Wahrheit wie Kopfzeile und Footer. `unbekannt`, bis der
 * Browser sie gelesen hat: Bis dahin behauptet die Navigation nichts über ein Konto.
 * Nur Anzeige. Jede geschützte Seite prüft den Zugriff auf dem Server.
 */
export default function useSitzungsstand(): Sitzungsstand {
  const [sitzung, setSitzung] = useState<Sitzungsstand>('unbekannt')
  useEffect(() => {
    let client: ReturnType<typeof createBrowserClient>
    try {
      client = createBrowserClient()
    } catch {
      return
    }
    let lebt = true
    void client.auth.getSession().then(({ data }) => {
      if (lebt) setSitzung(standAusSitzung(Boolean(data.session)))
    })
    const { data: beobachter } = client.auth.onAuthStateChange((_ereignis, aktuell) => {
      if (lebt) setSitzung(standAusSitzung(Boolean(aktuell)))
    })
    return () => {
      lebt = false
      beobachter.subscription.unsubscribe()
    }
  }, [])
  return sitzung
}
