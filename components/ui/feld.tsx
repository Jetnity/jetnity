'use client'

// Gemeinsame Feldhülle für /planen und andere V2-Formulare.
// Fehler sitzen am Feld, nicht nur in einer Meldung weiter unten.
// Rot ist nie das einzige Signal: Rahmen, Symbol und Text.

import type { ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'

import { feldFehlerId } from '@/lib/formular/feldfehler'
import { cn } from '@/lib/utils'

/** Aussehen eines Eingabefelds. Den Fehlerrahmen setzt `aria-invalid`. */
export const FELD_EINGABE =
  'block h-12 w-full min-w-0 max-w-full rounded-control border border-input bg-card px-3.5 text-base text-foreground ' +
  'placeholder:text-muted-foreground aria-[invalid=true]:border-destructive disabled:opacity-60'

type FeldProps = {
  id: string
  label: string
  fehler?: string
  optional?: boolean
  /** Kleine Schaltflächen rechts neben der Beschriftung, zum Beispiel «Entfernen». */
  aktionen?: ReactNode
  children: ReactNode
  className?: string
}

export function Feld({ id, label, fehler, optional, aktionen, children, className }: FeldProps) {
  return (
    <div className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2', className)}>
      <div className="flex min-w-0 items-center justify-between gap-3">
        <label htmlFor={id} className="min-w-0 text-sm font-medium text-foreground">
          {label}
          {optional ? (
            <span className="font-normal text-muted-foreground"> (optional)</span>
          ) : (
            <span className="sr-only"> (Pflichtfeld)</span>
          )}
        </label>
        {aktionen ? <div className="-my-2.5 -mr-3 flex shrink-0">{aktionen}</div> : null}
      </div>
      <div className="relative min-w-0">{children}</div>
      {fehler ? <FeldFehler id={feldFehlerId(id)}>{fehler}</FeldFehler> : null}
    </div>
  )
}

export function FeldFehler({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex min-w-0 items-start gap-1.5 text-sm text-destructive">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

export function FormularZusammenfassung({
  sichtbar,
  text,
  extra,
}: {
  sichtbar: boolean
  text: string
  extra?: ReactNode
}) {
  if (!sichtbar && !extra) return null

  return (
    <div role="status" aria-live="polite" className="grid gap-2 rounded-control bg-muted px-4 py-3 text-sm leading-6 text-foreground">
      {sichtbar ? <p className="font-medium">{text}</p> : null}
      {extra}
    </div>
  )
}
