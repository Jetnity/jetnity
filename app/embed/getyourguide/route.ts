// app/embed/getyourguide/route.ts
//
// Neutrale HTML-Antwort ohne App-Layout, Sitzung oder Reiseabruf.

import { embedAntwort } from '@/lib/activities/getyourguide/dokument'
import { VENDOR_SCRIPT_EXECUTION_AUTHORIZED } from '@/lib/privacy/widget-consent/vertrag'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export function GET(request: Request): Response {
  if (!VENDOR_SCRIPT_EXECUTION_AUTHORIZED) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  }
  return embedAntwort(request)
}
