import 'server-only'

import { createRouteHandlerClient } from '@/lib/supabase/server'

export type RoutesWegAuthFehler = {
  name?: string
  status?: number
  message?: string
} | null

export type RoutesWegSitzung =
  | { art: 'konto'; kennung: string }
  | { art: 'gast' }
  | { art: 'ungueltig' }
  | { art: 'unbestaetigt' }

function sitzungFehlt(error: RoutesWegAuthFehler): boolean {
  if (!error) return false
  if (error.name === 'AuthSessionMissingError') return true
  return (error.message ?? '').toLowerCase().includes('auth session missing')
}

function ungueltigeSitzung(error: RoutesWegAuthFehler): boolean {
  if (!error) return false
  const message = (error.message ?? '').toLowerCase()
  return error.status === 401
    || error.status === 403
    || message.includes('invalid jwt')
    || message.includes('invalid claim')
    || message.includes('jwt expired')
    || message.includes('token expired')
    || message.includes('session not found')
    || message.includes('refresh token')
}

// Gast bleibt ohne Login möglich. Nur eine klar fehlende Sitzung ist Gast.
// Eine bestätigte Kontositzung ist Konto. Jeder andere Auth-Zustand ist
// unbestätigt und darf den bezahlten Routendienst nicht öffnen.
export function routesWegSitzungAusLookup(input: {
  user: { id?: string; is_anonymous?: boolean } | null
  error: RoutesWegAuthFehler
}): RoutesWegSitzung {
  if (input.error) {
    // Nur die echte fehlende Sitzung ist Gast. HTTP 401 allein ist keine
    // Gastfreigabe: ungültige oder abgelaufene Tokens bleiben fail-closed.
    if (sitzungFehlt(input.error)) return { art: 'gast' }
    if (ungueltigeSitzung(input.error)) return { art: 'ungueltig' }
    return { art: 'unbestaetigt' }
  }
  const user = input.user
  if (user?.id && user.is_anonymous !== true) return { art: 'konto', kennung: `user:${user.id}` }
  return { art: 'gast' }
}

export async function routesWegSitzungLesen(): Promise<RoutesWegSitzung> {
  try {
    const client = await createRouteHandlerClient()
    const { data, error } = await client.auth.getUser()
    return routesWegSitzungAusLookup({
      user: data.user,
      error: error ? { name: error.name, status: error.status, message: error.message } : null,
    })
  } catch {
    return { art: 'unbestaetigt' }
  }
}
