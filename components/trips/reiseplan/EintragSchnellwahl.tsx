'use client'

import * as React from 'react'
import { ArrowRightLeft, BedDouble, Car, Plane, StickyNote, Ticket } from 'lucide-react'

import type { TripItemKind } from '@/types/trips'
import { NEBENKNOPF } from './knoepfe'

export const SCHNELLWAHL_ID = 'rp02-p3-schnellwahl'

const ARTEN = [
  { kind: 'activity', name: 'Aktivität', Symbol: Ticket },
  { kind: 'stay', name: 'Unterkunft', Symbol: BedDouble },
  { kind: 'flight', name: 'Flug', Symbol: Plane },
  { kind: 'transfer', name: 'Verbindung', Symbol: ArrowRightLeft },
  { kind: 'rental_car', name: 'Mietwagen', Symbol: Car },
  { kind: 'note', name: 'Notiz', Symbol: StickyNote },
] as const satisfies readonly { kind: TripItemKind; name: string; Symbol: React.ComponentType<{ className?: string }> }[]

const ART_KNOPF = 'relative flex min-h-[4.25rem] min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-control border border-input bg-card px-2 py-3 text-center text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring'

/** Sechs Eintragstypen vor dem bestehenden Editor. Die Wahl speichert nichts. Nichtmodaler Inline-Bereich. */
export default function EintragSchnellwahl({ tagLabel, onWaehlen, onAbbrechen }: {
  tagLabel: string
  onWaehlen: (kind: TripItemKind) => void
  onAbbrechen: () => void
}) {
  const root = React.useRef<HTMLElement>(null)
  React.useEffect(() => {
    const erste = root.current?.querySelector<HTMLElement>('[data-rp02-p3-art]')
    erste?.focus()
    erste?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    root.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [])

  const tasten = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onAbbrechen()
      return
    }
    const knoepfe = [...(root.current?.querySelectorAll<HTMLElement>('[data-rp02-p3-art]') ?? [])]
    const index = knoepfe.indexOf(document.activeElement as HTMLElement)
    if (index < 0) return
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      knoepfe[(index + 1) % knoepfe.length]?.focus()
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      knoepfe[(index - 1 + knoepfe.length) % knoepfe.length]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      knoepfe[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      knoepfe.at(-1)?.focus()
    }
  }

  return (
    <section
      ref={root}
      id={SCHNELLWAHL_ID}
      role="region"
      aria-labelledby="rp02-p3-schnellwahl-titel"
      data-rp02-p3-schnellwahl=""
      className="mt-4 min-w-0 rounded-card border border-border bg-card p-4 sm:p-5"
      onKeyDown={tasten}
    >
      <h3 id="rp02-p3-schnellwahl-titel" className="text-subtitle text-foreground">Was möchtest du eintragen?</h3>
      <p className="mt-1 text-meta text-muted-foreground [overflow-wrap:anywhere]">{tagLabel}</p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {ARTEN.map(({ kind, name, Symbol }) => (
          <button key={kind} type="button" data-rp02-p3-art={kind} onClick={() => onWaehlen(kind)} className={ART_KNOPF}>
            <Symbol className="h-5 w-5" aria-hidden="true" />
            {name}
          </button>
        ))}
      </div>
      <div className="mt-4">
        <button type="button" data-rp02-p3-abbrechen="" onClick={onAbbrechen} className={NEBENKNOPF}>Abbrechen</button>
      </div>
    </section>
  )
}
