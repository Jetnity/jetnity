'use client'

// components/trips/KontoReiseArchivAktion.tsx
//
// AP-4-Aktionen ausserhalb des Reise-Links. Das Ergebnis steht über der Liste
// (`MyTripsCollection`), weil die Reise danach an einer anderen Stelle liegt.

import { useRef } from 'react'
import { Archive, ArchiveRestore, Ellipsis } from 'lucide-react'

import type { ArchivSteuerung } from '@/components/trips/useTripArchiveWorkflow'
import { previousStatusAusReise } from '@/lib/account/reise-archiv'
import { reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import { cn } from '@/lib/utils'
import type { TripSummary } from '@/types/trips'

export default function KontoReiseArchivAktion({
  reise,
  workflow,
  aufBild = false,
}: {
  reise: TripSummary
  workflow: ArchivSteuerung
  aufBild?: boolean
}) {
  const menue = useRef<HTMLDetailsElement>(null)
  const archiviert = reise.status === 'archived'
  const laeuft = workflow.vorgaenge.some((vorgang) => vorgang.tripId === reise.id && vorgang.write === 'pending')

  // Ohne belegten früheren Status gibt es nichts, wohin die Reise zurückkönnte (AP-4, fail closed).
  if (archiviert && !previousStatusAusReise(reise)) {
    return <span data-reisen-bleibt-archiviert="" className="shrink-0 pr-3 text-meta text-muted-foreground">Bleibt im Archiv</span>
  }

  const Symbol = archiviert ? ArchiveRestore : Archive
  return (
    <details
      ref={menue}
      name="reiseoptionen"
      data-reisen-menue=""
      className={cn('z-[2] shrink-0', aufBild ? 'absolute right-2 top-2' : 'relative')}
      onBlur={(ereignis) => {
        if (!ereignis.currentTarget.contains(ereignis.relatedTarget)) ereignis.currentTarget.removeAttribute('open')
      }}
      onKeyDown={(ereignis) => {
        if (ereignis.key !== 'Escape' || !ereignis.currentTarget.open) return
        ereignis.stopPropagation()
        ereignis.currentTarget.removeAttribute('open')
        ereignis.currentTarget.querySelector('summary')?.focus()
      }}
    >
      <summary
        aria-label={`Optionen für ${reiseTitelAnzeigen(reise)}`}
        className={cn(
          'grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full [&::-webkit-details-marker]:hidden',
          aufBild ? 'bg-card text-foreground shadow-card' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
        )}
      >
        <Ellipsis className="h-5 w-5" aria-hidden="true" />
      </summary>
      <div className="absolute right-0 top-12 w-max rounded-control border border-border bg-card p-1.5 shadow-raised">
        <button
          type="button"
          data-reisen-aktion={archiviert ? 'wiederherstellen' : 'archivieren'}
          disabled={laeuft}
          onClick={() => {
            menue.current?.removeAttribute('open')
            menue.current?.querySelector('summary')?.focus()
            workflow.ausfuehren(reise, archiviert ? 'wiederherstellen' : 'archivieren')
          }}
          className="inline-flex min-h-11 items-center gap-3 rounded-[0.625rem] px-3.5 text-sm font-semibold text-foreground hover:bg-muted disabled:cursor-wait disabled:opacity-60"
        >
          <Symbol className="h-4 w-4" aria-hidden="true" />
          {archiviert ? 'Wiederherstellen' : 'Archivieren'}
        </button>
      </div>
    </details>
  )
}
