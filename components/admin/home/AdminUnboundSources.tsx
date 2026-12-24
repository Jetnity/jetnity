import Link from 'next/link'
import { withoutValue, OPERATIONAL_STATE_LABEL, OPERATIONAL_STATE_MEANING, OPERATIONAL_STATES } from '@/lib/admin/operational-value'
import AdminEvidenceDetails from './AdminEvidenceDetails'
import { OperationalTiles } from './OperationalTile'

/**
 * Bereiche, nach denen auf einer Betriebsübersicht gefragt wird, für die es
 * aber keine Quelle gibt. Ohne diese Zeile sähe ihr Fehlen wie „kein Problem“
 * aus. Hier wird nichts gelesen.
 */
export default function AdminUnboundSources({ accountCountsEnabled }: { accountCountsEnabled: boolean }) {
  const items = [
    ...(accountCountsEnabled
      ? []
      : [withoutValue('Kontenzahlen', 'not-enabled', 'Die Zählung ist in dieser Umgebung ausgeschaltet.')]),
    withoutValue('Umsatz', 'not-enabled', 'Es ist kein Zahlungsanbieter verbunden.'),
    withoutValue('Wirksamkeit der Zugriffsregeln', 'not-checked', 'Gelesen wird nur, ob Regeln hinterlegt sind.'),
  ]
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Ohne Messwert</h3>
        <Link href="/admin/payments" className="-my-3 inline-flex min-h-11 items-center rounded-control px-1 text-xs underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-fine:my-0 pointer-fine:min-h-6">
          Lokale Zahlungssicht öffnen
        </Link>
      </div>
      <OperationalTiles items={items} />
      <div className="mt-3">
        <AdminEvidenceDetails label="Was die Angaben bedeuten">
          <dl className="space-y-2">
            {OPERATIONAL_STATES.map((state) => (
              <div key={state}>
                <dt className="font-medium text-foreground">{OPERATIONAL_STATE_LABEL[state]}</dt>
                <dd>{OPERATIONAL_STATE_MEANING[state]}</dd>
              </div>
            ))}
          </dl>
        </AdminEvidenceDetails>
      </div>
    </div>
  )
}
