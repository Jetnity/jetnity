// Serverseitige Durchsetzung des Kontostatus nach dem bestehenden Admin-Guard.
// Identität kommt weiter aus `getUser()` im Guard. Hier wird nur der eigene
// gespeicherte Status gelesen. `proxy.ts` und `lib/auth/*` bleiben unverändert.

import 'server-only'

import { redirect } from 'next/navigation'
import { NextResponse } from 'next/server'

import { createRouteHandlerClient, createServerComponentClient } from '@/lib/supabase/server'
import {
  decideAdminAccountStatus,
  loadOwnAccountStatus,
  type AccountStatusDecision,
} from '@/lib/admin/kontostatus-schutz'

async function readOwnStatus(
  userId: string,
  client: 'page' | 'api',
  grant: 'role' | 'break-glass',
): Promise<AccountStatusDecision> {
  const supabase = client === 'api'
    ? await createRouteHandlerClient()
    : await createServerComponentClient()
  const lookup = await loadOwnAccountStatus(async () =>
    supabase.from('profiles').select('status').eq('user_id', userId).maybeSingle(),
  )
  return decideAdminAccountStatus(lookup, grant)
}

export async function enforceActiveAdminAccountPage(
  userId: string,
  grant: 'role' | 'break-glass',
): Promise<void> {
  const decision = await readOwnStatus(userId, 'page', grant)
  if (decision.allowed) return
  const grund = decision.denial === 'lookup-failed' ? 'lookup-failed' : 'forbidden'
  redirect(`/unauthorized?grund=${grund}`)
}

export async function enforceActiveAdminAccountApi(
  userId: string,
  grant: 'role' | 'break-glass',
): Promise<NextResponse | null> {
  const decision = await readOwnStatus(userId, 'api', grant)
  if (decision.allowed) return null
  const status = decision.denial === 'lookup-failed' ? 503 : 403
  const response = NextResponse.json(
    {
      ok: false,
      error: decision.denial,
      message: decision.denial === 'lookup-failed'
        ? 'Berechtigung konnte derzeit nicht geprüft werden.'
        : 'Keine Berechtigung für diesen Bereich.',
    },
    { status },
  )
  response.headers.set('Cache-Control', 'no-store')
  return response
}
