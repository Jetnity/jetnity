// app/(public)/ui-audit/trip-workspace/page.tsx
//
// Nur für den lokalen Trip-Workspace-UI-Audit. Production ist unabhängig vom
// Audit-Flag immer 404. Ausserhalb von Production braucht es JETNITY_UI_AUDIT.
// Keine Fake-Reisen im Produktweg.

import '@/components/trips/reiseplan/etappen.css'
import '@/components/trips/reiseplan/etappen-tage.css'
import '@/components/trips/reiseplan/kartenauswahl.css'
import '@/components/trips/kostenkarte.css'
import 'leaflet/dist/leaflet.css'
import '@/components/trips/organisieren/omio/vergleich.css'
import '@/components/trips/organisieren/organisieren.css'
import '@/components/trips/organisieren/hotelsuche.css'
import '@/components/trips/organisieren/suchleiste/suchleiste.css'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import TripWorkspaceAuditClient from '@/components/trips/TripWorkspaceAuditClient'
import { uiAuditSeiteAktiv } from '@/lib/ui-audit/freigabe'

export const metadata: Metadata = {
  title: 'Trip-Workspace-Audit',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default function TripWorkspaceAuditSeite() {
  if (
    !uiAuditSeiteAktiv({
      VERCEL_ENV: process.env.VERCEL_ENV,
      JETNITY_UI_AUDIT: process.env.JETNITY_UI_AUDIT,
    })
  ) {
    notFound()
  }
  return <TripWorkspaceAuditClient />
}
