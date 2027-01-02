import 'server-only'

import { z } from 'zod'
import { ausProblem, type Ladung } from '@/lib/admin/ladezustand'
import { lese } from '@/lib/api/datenbank-lesen'
import type { AdminContext } from '@/lib/auth/admin-guard'
import { can } from '@/lib/auth/roles'
import type { AdminAnzeige, KontoAnzeige } from './ansicht'

export type Lesequelle = {
  kontoLesen(konto: string): Promise<KontoAnzeige & { konto: string }>
  adminLesen(): Promise<AdminAnzeige>
}

async function laden<T>(abfrage: () => Promise<T>): Promise<Ladung<T>> {
  const antwort = await lese(async () => ({ data: [await abfrage()], error: null }))
  if (antwort.problem) return {
    daten: null,
    fehler: ausProblem({ ...antwort.problem, message: 'Die Abo-Daten konnten nicht geladen werden.' }),
  }
  return { daten: antwort.zeilen[0], fehler: null }
}

// Keine konfigurierte Quelle bedeutet gesperrt, nie «kein Abo» oder «0 Anfragen».
export async function kontoAnzeige(
  benutzer: { id: string; is_anonymous?: boolean },
  quelle: Lesequelle | null = null,
): Promise<Ladung<KontoAnzeige> | null> {
  if (!quelle || benutzer.is_anonymous !== false || !z.string().guid().safeParse(benutzer.id).success) return null
  return laden(async () => {
    const { konto, abos, kontingent, portal } = await quelle.kontoLesen(benutzer.id)
    if (konto !== benutzer.id) throw new Error()
    return { abos, kontingent, portal }
  })
}

// Erst nach requireAdminPage und der Kontostatusprüfung. Notzugang erhält keine Daten.
export async function adminAnzeige(
  admin: AdminContext,
  quelle: Lesequelle | null = null,
): Promise<Ladung<AdminAnzeige> | null> {
  if (!quelle || admin.grant !== 'role' || !admin.role || !can(admin.role, 'betrieb-lesen')) return null
  return laden(() => quelle.adminLesen())
}
