// app/embed/viator/route.ts
//
// Neutrale HTML-Antwort für das offizielle Viator-Widget.
// Keine Sitzung, kein Reiseabruf, kein API-Schlüssel.

import { viatorEmbedAntwort } from '@/lib/activities/viator-widget/dokument'
import { VENDOR_SCRIPT_EXECUTION_AUTHORIZED } from '@/lib/privacy/widget-consent/vertrag'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export function GET(request: Request): Response {
  if (!VENDOR_SCRIPT_EXECUTION_AUTHORIZED) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  }
  return viatorEmbedAntwort(request)
}
