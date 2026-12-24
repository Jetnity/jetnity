// components/admin/home/AdminHealthCards.tsx
import { createServerComponentClient } from '@/lib/supabase/server'
import type { Database } from '@/types/supabase'
import { ADMIN_EHRLICHE_TEXTE } from '@/lib/admin/ehrliche-zustaende'
import Link from 'next/link'
import { withoutValue, type OperationalValue } from '@/lib/admin/operational-value'
import AdminEvidenceDetails from './AdminEvidenceDetails'
import { OperationalTiles } from './OperationalTile'

type Row = Database['public']['Functions']['admin_security_overview']['Returns'][number]

export default async function AdminHealthCards() {
  const supabase = await createServerComponentClient<Database>()
  const { data, error } = await supabase.rpc('admin_security_overview')

  const rows: Row[] = data ?? []
  // Ohne Zeilen lässt sich nichts aussagen. Bis Phase 1.4 zeigte die Karte in
  // genau diesem Fall „0/0 – alle Tabellen geschützt". Dasselbe gilt für eine
  // Zeile ohne lesbare Angabe.
  const lesbar =
    error === null &&
    rows.length > 0 &&
    rows.every((r) => typeof r.rls_enabled === 'boolean' && Number.isSafeInteger(Number(r.policy_count ?? NaN)))

  const ohneRls = rows.filter((r) => !r.rls_enabled).length
  const policies = rows.reduce((summe, r) => summe + Number(r.policy_count), 0)
  const grund = error
    ? 'Abfrage fehlgeschlagen'
    : rows.length === 0
      ? 'Keine Auskunft für diese Sitzung'
      : 'Antwort unvollständig'

  const karten: OperationalValue[] = lesbar
    ? [
        {
          label: 'RLS aktiv',
          value: `${rows.length - ohneRls}/${rows.length}`,
          state: 'measured',
          hint: ohneRls ? `${ohneRls} Tabellen ohne RLS` : 'Im gelesenen Katalog aktiv',
        },
        { label: 'RLS-Regeln', value: String(policies), state: 'measured', hint: 'Anzahl hinterlegter Regeln' },
      ]
    : [withoutValue('RLS aktiv', 'unavailable', grund), withoutValue('RLS-Regeln', 'unavailable', grund)]

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Security · Datenzugriff</h3>
        <Link href="/admin/security" className="-my-3 inline-flex min-h-11 items-center rounded-control px-1 text-xs underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-fine:my-0 pointer-fine:min-h-6">Security öffnen</Link>
      </div>
      <OperationalTiles items={karten} />
      <div className="mt-3">
        <AdminEvidenceDetails label="Datenqualität & Nachweis · Security">
          <p>{ADMIN_EHRLICHE_TEXTE.rlsKatalogHinweis}</p>
          <p>Aktiviertes RLS und die Anzahl der Regeln belegen nicht deren Wirksamkeit. Security-Ereignisse werden nicht vollständig erfasst; die IP-Blockliste wird derzeit nicht durchgesetzt.</p>
        </AdminEvidenceDetails>
      </div>
    </div>
  )
}
