'use client'

import type { Ref } from 'react'
import { Minus, Plus } from 'lucide-react'

import { FeldFehler } from '@/components/ui/feld'
import { ariaBeschrieben, feldFehlerId } from '@/lib/formular/feldfehler'

const SCHRITT =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-input bg-card text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-40'

/** Anzahl Reisende: Knöpfe für die Regel, das Feld in der Mitte für grosse Gruppen. */
export default function PersonenFeld({
  id,
  wert,
  maximum,
  fehler,
  disabled,
  inputRef,
  onChange,
}: {
  id: string
  wert: number | ''
  maximum: number
  fehler?: string
  disabled?: boolean
  inputRef?: Ref<HTMLInputElement>
  onChange: (wert: number | '') => void
}) {
  const zahl = typeof wert === 'number' && Number.isFinite(wert) ? wert : 0
  const hinweisId = `${id}-hinweis`
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <label htmlFor={id} className="text-sm font-medium text-foreground">
            Reisende<span className="sr-only"> (Pflichtfeld)</span>
          </label>
          <p id={hinweisId} className="text-meta text-muted-foreground">Kinder zählen mit.</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label="Eine Person weniger" aria-controls={id} disabled={disabled || zahl <= 1} onClick={() => onChange(Math.max(1, zahl - 1))} className={SCHRITT}>
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <input
            id={id}
            ref={inputRef}
            type="number"
            min={1}
            max={maximum}
            inputMode="numeric"
            value={wert}
            disabled={disabled}
            aria-required="true"
            aria-invalid={Boolean(fehler) || undefined}
            aria-describedby={ariaBeschrieben(fehler ? feldFehlerId(id) : undefined, hinweisId)}
            onChange={(ereignis) => onChange(ereignis.target.value === '' ? '' : Number(ereignis.target.value))}
            className="h-11 w-14 min-w-0 rounded-control border-0 bg-card p-0 text-center text-base font-semibold tabular-nums text-foreground [appearance:textfield] disabled:opacity-60 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button type="button" aria-label="Eine Person mehr" aria-controls={id} disabled={disabled || zahl >= maximum} onClick={() => onChange(Math.min(maximum, zahl + 1))} className={SCHRITT}>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {fehler ? <FeldFehler id={feldFehlerId(id)}>{fehler}</FeldFehler> : null}
    </div>
  )
}
