// lib/auth/wiederherstellung-anfrage.ts
//
// Gemeinsamer Rand der Wiederherstellungs-Routen: Feature-Gate, Herkunft,
// Identität und eine Antwort, die nirgends zwischengespeichert wird.

import 'server-only'

import { NextResponse } from 'next/server'

import { wiederherstellungLesen } from '@/lib/auth/mfa-nachweis'
import { wiederherstellungSchalter } from '@/lib/auth/mfa-rollout'
import type { Antwort, Sitzung } from '@/lib/auth/wiederherstellung-ablauf'
import {
  NichtInstalliert,
  wiederherstellungDienst,
  type WiederherstellungDienst,
} from '@/lib/auth/wiederherstellung-dienst'
import { createRouteHandlerClient } from '@/lib/supabase/server'

const BLOCKIERT: Antwort = { status: 503, body: { ok: false, code: 'nicht_verfuegbar', stand: 'BLOCKIERT' } }

function antworten({ status, body }: Antwort): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function gleicheHerkunft(req: Request): boolean {
  const seite = req.headers.get('sec-fetch-site')
  if (seite && seite !== 'same-origin') return false
  try {
    return new URL(req.headers.get('origin') ?? '').host === (req.headers.get('host') ?? new URL(req.url).host)
  } catch {
    return false
  }
}

export async function wiederherstellungBeantworten(
  req: Request,
  vorgang: (dienst: WiederherstellungDienst, sitzung: Sitzung) => Promise<Antwort>,
): Promise<NextResponse> {
  if (!wiederherstellungSchalter(process.env)) {
    return antworten({ status: 503, body: { ok: false, code: 'nicht_verfuegbar', stand: 'PREPARED_DISABLED' } })
  }
  if (req.method !== 'GET' && !gleicheHerkunft(req)) {
    return antworten({ status: 403, body: { ok: false, code: 'herkunft' } })
  }
  try {
    const { auth } = await createRouteHandlerClient()
    const { data, error } = await auth.getUser()
    if (error || !data.user) {
      const fehlt = !error || error.name === 'AuthSessionMissingError' || error.status === 401 || error.status === 403
      return antworten(fehlt
        ? { status: 401, body: { ok: false, code: 'sitzung' } }
        : { status: 503, body: { ok: false, code: 'ausfall' } })
    }
    // Codes nie in eine Datenbank schreiben, deren Rechte vom Vertrag abweichen.
    const wiederherstellung = await wiederherstellungLesen(process.env)
    if (wiederherstellung === 'NICHT_PRUEFBAR') return antworten({ status: 503, body: { ok: false, code: 'ausfall' } })
    const dienst = wiederherstellungDienst()
    if (wiederherstellung !== 'AKTIV' || !dienst) return antworten(BLOCKIERT)
    return antworten(await vorgang(dienst, { auth, konto: data.user }))
  } catch (grund) {
    if (grund instanceof NichtInstalliert) {
      return antworten(BLOCKIERT)
    }
    console.error('[wiederherstellung]', grund instanceof Error ? grund.message : 'unbekannt')
    return antworten({ status: 503, body: { ok: false, code: 'ausfall' } })
  }
}
