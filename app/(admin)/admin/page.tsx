export const dynamic = 'force-dynamic'

import type { Metadata } from 'next'
import AdminAccountCounts from '@/components/admin/home/AdminAccountCounts'
import AdminStatsStrip from '@/components/admin/home/AdminStatsStrip'
import AdminTimeSeries from '@/components/admin/home/AdminTimeSeries'
import AdminLagehinweise from '@/components/admin/home/AdminLagehinweise'
import AdminModellnutzungHinweis from '@/components/admin/home/AdminModellnutzungHinweis'
import AdminNaechsteSchritte from '@/components/admin/home/AdminNaechsteSchritte'
import AdminHealthCards from '@/components/admin/home/AdminHealthCards'
import { isAdminAccountCountsRuntimeEnabled } from '@/lib/admin/account-counts-delivery/activation'
import AdminUnboundSources from '@/components/admin/home/AdminUnboundSources'
import AdminSnapshotRefresh from '@/components/admin/AdminSnapshotRefresh'
import { Seitenkopf } from '@/components/ui/seitenkopf'

export const metadata: Metadata = { title: 'Steuerzentrale – Admin' }

export default async function AdminHomePage() {
  const accountCountsLocal = isAdminAccountCountsRuntimeEnabled()

  return (
    <div className="mx-auto grid min-w-0 max-w-7xl gap-5">
      <Seitenkopf kicker="Administration" titel="Operative Lage">
        <p>Betrieb im Überblick. Nur lesend, als Momentaufnahme. Jeder Wert nennt seinen Stand; ein Strich ist keine Null.</p>
      </Seitenkopf>
      <AdminSnapshotRefresh observedAt={new Date().toISOString()} />
      <section aria-labelledby="admin-gesamtbild" className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <h2 id="admin-gesamtbild" className="sr-only">Gesamtbild</h2>
        <AdminLagehinweise />
      </section>

      <section aria-labelledby="admin-kennzahlen" className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <h2 id="admin-kennzahlen" className="text-lg font-semibold">Kennzahlen</h2>
        <div className="mt-4 grid min-w-0 gap-6 md:grid-cols-2">
          <AdminStatsStrip />
          <AdminHealthCards />
        </div>
        <div className="mt-6 min-w-0 border-t border-border pt-6">
          <AdminUnboundSources accountCountsEnabled={accountCountsLocal} />
        </div>
      </section>

      {accountCountsLocal ? (
        <section className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <AdminAccountCounts />
        </section>
      ) : null}

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <AdminTimeSeries />
        </section>
        <section className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <AdminModellnutzungHinweis />
        </section>
      </div>

      <section className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <AdminNaechsteSchritte />
      </section>
    </div>
  )
}
