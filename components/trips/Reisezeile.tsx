import type { ReactNode } from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import { Archive, History } from 'lucide-react'

import { reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { reiseWeg } from '@/lib/trips/reise-orte'
import { reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import type { TripSummary } from '@/types/trips'

/** Eine vergangene oder archivierte Reise: eine ruhige Zeile ohne Bild. Der Link spannt sich über die Zeile. */
export default function Reisezeile({ reise, archiviert, optionen }: { reise: TripSummary; archiviert: boolean; optionen?: ReactNode }) {
  const titel = reiseTitelAnzeigen(reise)
  const Symbol = archiviert ? Archive : History
  const angaben = [reisezeitraumAnzeigen(reise.startDate, reise.endDate) ?? 'Zeitraum offen', reiseWeg(reise, titel)].filter(Boolean).join(' · ')
  return (
    <li data-reise-id={reise.id} className="reisekarte relative flex min-w-0 items-center gap-3 p-3 pl-4 hover:bg-muted sm:gap-4 sm:p-4 sm:pl-5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Symbol className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-body font-semibold text-foreground [overflow-wrap:anywhere]">
          <Link href={`/reisen/${reise.id}` as Route} data-reisekarte-link className="after:absolute after:inset-0 after:z-[1]">{titel}</Link>
        </h3>
        <p className="text-meta text-muted-foreground [overflow-wrap:anywhere]">{angaben}</p>
      </div>
      {optionen}
    </li>
  )
}
