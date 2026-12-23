import 'server-only'

import { createRouteHandlerClient } from '@/lib/supabase/server'

export type RoutesWegSitzung =
  | { art: 'konto'; kennung: string }
  | { art: 'gast' }
  | { art: 'ungueltig' }

function sitzungFehlt(error: { name?: string; message?: string } | null): boolean {
  if (!error) return false
  if (error.name === 'AuthSessionMissingError') return true
  return (error.message ?? '').toLowerCase().includes('auth session missing')
}

export function routesWegHatAuthCookie(headers: Headers): boolean {
  const cookie = headers.get('cookie') ?? ''
  return /(?:^|;\s*)sb-[^=;\s]*auth-token(?:\.\d+)?=/.test(cookie)
}

// Gast-Workspace braucht die Routenberechnung ohne Login. Eine fehlende
// Sitzung ist deshalb Gast. Eine vorhandene, aber ungültige Sitzung wird
// abgelehnt, damit ein kaputter Token den bezahlten Dienst nicht öffnet.
export async function routesWegSitzungLesen(headers: Headers): Promise<RoutesWegSitzung> {
  try {
    const client = await createRouteHandlerClient()
    const { data, error } = await client.auth.getUser()
    if (error) {
      if (sitzungFehlt(error)) return { art: 'gast' }
      if (!routesWegHatAuthCookie(headers)) return { art: 'gast' }
      return { art: 'ungueltig' }
    }
    const user = data.user
    if (user && user.is_anonymous !== true) return { art: 'konto', kennung: `user:${user.id}` }
    return { art: 'gast' }
  } catch {
    if (routesWegHatAuthCookie(headers)) return { art: 'ungueltig' }
    return { art: 'gast' }
  }
}
