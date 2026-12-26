'use client'

// components/trips/Aenderungsfortschritt.tsx
//
// Was jemand sieht, während eine Änderung entsteht.
//
// Dieselben Regeln wie beim Reisevorschlag: zeitgesteuerte Sätze, keine
// Prozente, keine Providerdaten.

import { AENDERUNGSPHASEN, aenderungsphasenindex } from '@/lib/reiseaenderung/fortschritt'
import { cn } from '@/lib/utils'

type AenderungsfortschrittProps = {
  laufzeitMs: number
}

export default function Aenderungsfortschritt({ laufzeitMs }: AenderungsfortschrittProps) {
  const aktuell = aenderungsphasenindex(laufzeitMs)

  return (
    <div
      className="rounded-card border border-border bg-muted px-4 py-4 sm:px-5"
      aria-live="polite"
      aria-busy="true"
    >
      <p className="text-xs font-semibold text-foreground">
        Jetnity arbeitet an deiner Änderung
      </p>
      <p className="mt-2 text-sm font-medium leading-6 text-foreground">
        {AENDERUNGSPHASEN[aktuell].text}
      </p>
      <ol className="mt-4 grid gap-2">
        {AENDERUNGSPHASEN.map((phase, stelle) => {
          const zustand = stelle < aktuell ? 'erledigt' : stelle === aktuell ? 'jetzt' : 'offen'
          return (
            <li key={phase.abMs} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                  zustand === 'jetzt' && 'bg-primary',
                  zustand === 'erledigt' && 'bg-status-ok',
                  zustand === 'offen' && 'bg-border',
                )}
              />
              <span
                className={cn(
                  'text-sm leading-6',
                  zustand === 'jetzt' && 'font-medium text-foreground',
                  zustand === 'erledigt' && 'text-muted-foreground',
                  zustand === 'offen' && 'text-muted-foreground',
                )}
              >
                {phase.text.replace(/ …$/, '')}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
